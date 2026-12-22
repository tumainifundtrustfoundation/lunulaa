// Vercel Serverless Function for Lupanulla AI (/api/chat and rewritten /api/claude.php)
// Reads GEMINI_API_KEY and/or GROQ_API_KEY strictly from server environment variables.

let cachedGroqModels = null;
const GROQ_MODELS_CACHE_TTL_MS = 10 * 60 * 1000;
const GROQ_EXCLUDED_MODEL_PATTERN = /(whisper|orpheus|tts|playai|guard|safeguard|prompt-guard|embed|rerank|moderation|distil-whisper|compound)/i;
const GROQ_PREFERRED_MODEL_ORDER = [
  'openai/gpt-oss-120b',
  'openai/gpt-oss-20b',
  'llama-3.3-70b-versatile',
  'qwen/qwen3.8-27b',
  'llama-3.1-8b-instant',
];

const DEFAULT_SYSTEM_PROMPT =
  'Wewe ni msaidizi wa masomo Tanzania unayeitwa Lupanulla AI. Unawasaidia wanafunzi wa Lupanulla Elimu Hub kufaulu mitihani yao ya NECTA na shule kwa kutoa notisi, maelezo, na majibu sahihi ya kitaaluma hatua kwa hatua.';

function isKeyConfigured(value, placeholder) {
  return Boolean(value && value.trim() !== '' && (!placeholder || value !== placeholder));
}

function getResolvedAiKeys() {
  const rawGemini = (process.env.GEMINI_API_KEY || '').trim();
  const rawGroq = (process.env.GROQ_API_KEY || '').trim();

  const validGemini = isKeyConfigured(rawGemini, 'MY_GEMINI_API_KEY') ? rawGemini : '';
  const validGroq = isKeyConfigured(rawGroq) ? rawGroq : '';

  if (validGemini.startsWith('gsk_')) {
    return {
      geminiKey: null,
      groqKey: validGroq || validGemini,
    };
  }

  return {
    geminiKey: validGemini || null,
    groqKey: validGroq || null,
  };
}

async function getGroqChatModels(groqKey, preferredModel) {
  const fallback = preferredModel === 'lite'
    ? ['openai/gpt-oss-20b', 'openai/gpt-oss-120b', 'qwen/qwen3.8-27b', 'llama-3.3-70b-versatile']
    : [...GROQ_PREFERRED_MODEL_ORDER];

  const rankModels = (ids) => {
    const unique = Array.from(new Set(ids.filter((id) => id && !GROQ_EXCLUDED_MODEL_PATTERN.test(id))));
    const priority = preferredModel === 'lite'
      ? ['openai/gpt-oss-20b', 'llama-3.1-8b-instant', 'qwen/qwen3.8-27b', 'openai/gpt-oss-120b', 'llama-3.3-70b-versatile']
      : GROQ_PREFERRED_MODEL_ORDER;
    return unique.sort((a, b) => {
      const ia = priority.indexOf(a);
      const ib = priority.indexOf(b);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.localeCompare(b);
    });
  };

  if (
    cachedGroqModels &&
    Date.now() - cachedGroqModels.fetchedAt < GROQ_MODELS_CACHE_TTL_MS &&
    cachedGroqModels.models.length > 0
  ) {
    return rankModels(cachedGroqModels.models);
  }

  try {
    const res = await fetch('https://api.groq.com/openai/v1/models', {
      method: 'GET',
      headers: { Authorization: `Bearer ${groqKey}` },
    });

    if (res.status === 401 || res.status === 403) {
      const err = new Error('GROQ_AUTH_FAILED');
      err.status = res.status;
      err.provider = 'groq';
      throw err;
    }

    if (res.ok) {
      const json = await res.json();
      const ids = (json?.data || [])
        .filter((m) => typeof m?.id === 'string' && m.active !== false)
        .map((m) => m.id);
      const ranked = rankModels(ids);
      if (ranked.length > 0) {
        cachedGroqModels = { models: ranked, fetchedAt: Date.now() };
        return ranked;
      }
    }
  } catch (err) {
    if (err?.provider === 'groq') throw err;
  }

  return fallback;
}

async function callGroqChat(systemPrompt, messages, preferredModel, groqKey) {
  const groqMessages = [{ role: 'system', content: systemPrompt }];
  for (const m of messages) {
    const role = m?.role === 'assistant' ? 'assistant' : 'user';
    const text = typeof m?.content === 'string' && m.content.trim() !== '' ? m.content.trim() : 'Habari';
    groqMessages.push({ role, content: text });
  }

  const modelsToTry = await getGroqChatModels(groqKey, preferredModel);
  let lastError = 'Groq request failed';

  for (const model of modelsToTry.slice(0, 6)) {
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${groqKey}`,
      },
      body: JSON.stringify({
        model,
        messages: groqMessages,
        temperature: 0.7,
      }),
    });

    if (!response.ok) {
      lastError = `Groq HTTP ${response.status}`;
      if (response.status === 401 || response.status === 403) {
        const err = new Error('GROQ_AUTH_FAILED');
        err.status = response.status;
        err.provider = 'groq';
        throw err;
      }
      if (response.status === 404) {
        cachedGroqModels = null;
      }
      continue;
    }

    const data = await response.json();
    const reply = data?.choices?.[0]?.message?.content;
    if (typeof reply === 'string' && reply.trim() !== '') {
      return reply;
    }
  }

  throw new Error(lastError);
}

async function callGeminiRest(systemPrompt, messages, geminiKey) {
  const rawContents = messages.map((m) => {
    const role = m?.role === 'assistant' ? 'model' : 'user';
    const parts = [];
    if (Array.isArray(m?.attachments)) {
      for (const att of m.attachments) {
        if (att?.mimeType && att?.base64Data) {
          const clean = String(att.base64Data).includes(';base64,')
            ? String(att.base64Data).split(';base64,')[1]
            : String(att.base64Data);
          parts.push({ inlineData: { mimeType: att.mimeType, data: clean } });
        }
      }
    }
    const text = typeof m?.content === 'string' && m.content.trim() !== ''
      ? m.content.trim()
      : parts.length > 0
      ? 'Chambua faili hili la media.'
      : 'Habari';
    parts.push({ text });
    return { role, parts };
  });

  const contents = [];
  for (const msg of rawContents) {
    if (contents.length > 0 && contents[contents.length - 1].role === msg.role) {
      contents[contents.length - 1].parts.push(...msg.parts);
    } else {
      contents.push(msg);
    }
  }
  while (contents.length > 0 && contents[0].role === 'model') {
    contents.shift();
  }
  if (contents.length === 0) {
    contents.push({ role: 'user', parts: [{ text: 'Habari' }] });
  }

  const models = ['gemini-2.5-flash', 'gemini-2.0-flash'];
  let lastError = new Error('Gemini request failed');

  for (const model of models) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(geminiKey)}`;
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemPrompt }] },
        contents,
        generationConfig: { temperature: 0.7 },
      }),
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      const err = new Error(`Gemini HTTP ${response.status}`);
      err.status = response.status;
      if (errText.includes('ACCESS_TOKEN_TYPE_UNSUPPORTED')) {
        err.code = 'GEMINI_INVALID_TOKEN_TYPE';
      }
      lastError = err;
      if (response.status === 401 || response.status === 403) {
        throw err;
      }
      continue;
    }

    const data = await response.json();
    const parts = data?.candidates?.[0]?.content?.parts || [];
    const text = parts.map((p) => (typeof p?.text === 'string' ? p.text : '')).join('').trim();
    if (text) return text;
  }

  throw lastError;
}

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    res.setHeader('Allow', 'POST, OPTIONS');
    return res.status(204).end();
  }
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS');
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const { system, messages, modelChoice } = body;

    if (!Array.isArray(messages)) {
      return res.status(400).json({ error: 'Invalid messages array' });
    }

    const { geminiKey, groqKey } = getResolvedAiKeys();
    if (!geminiKey && !groqKey) {
      return res.status(503).json({
        error: 'AI Unavailable',
        code: 'AI_NOT_CONFIGURED',
        message: 'Samahani! Huduma ya Lupanulla AI haijawashwa kwa sasa. Tafadhali wasiliana na msimamizi wa mfumo au jaribu tena baadaye.',
      });
    }

    const systemPrompt = typeof system === 'string' && system.trim() ? system : DEFAULT_SYSTEM_PROMPT;
    const hasAnyAttachment = messages.some((m) => Array.isArray(m?.attachments) && m.attachments.length > 0);

    if (!geminiKey && groqKey) {
      if (hasAnyAttachment) {
        return res.status(400).json({
          error: 'Attachments not supported',
          message: 'Kwa sasa Lupanulla AI inajibu maswali ya maandishi pekee. Tafadhali tuma swali lako kwa maandishi.',
        });
      }
      const reply = await callGroqChat(systemPrompt, messages, modelChoice, groqKey);
      return res.status(200).json({ reply });
    }

    try {
      const reply = await callGeminiRest(systemPrompt, messages, geminiKey);
      return res.status(200).json({ reply });
    } catch (geminiErr) {
      if (groqKey && !hasAnyAttachment) {
        const reply = await callGroqChat(systemPrompt, messages, modelChoice, groqKey);
        return res.status(200).json({ reply });
      }
      throw geminiErr;
    }
  } catch (error) {
    const isAuthError = error?.status === 401 || error?.status === 403 || error?.provider === 'groq';
    const isHighDemand = error?.status === 429 || error?.status === 503;

    let message = 'Samahani! Imeshindwa kuchakata swali lako kwa sasa. Tafadhali jaribu tena.';
    if (isAuthError) {
      message = 'Samahani! Huduma ya Lupanulla AI haipatikani kwa sasa kutokana na hitilafu ya usanidi wa seva. Tafadhali wasiliana na msimamizi wa mfumo.';
    } else if (isHighDemand) {
      message = 'Lupanulla AI kwa sasa inapokea maombi mengi. Tafadhali subiri sekunde chache kisha ujaribu tena.';
    }

    const code = error?.provider === 'groq'
      ? 'GROQ_AUTH_FAILED'
      : error?.code === 'GEMINI_INVALID_TOKEN_TYPE'
      ? 'GEMINI_INVALID_TOKEN_TYPE'
      : isAuthError
      ? 'AI_AUTH_FAILED'
      : isHighDemand
      ? 'AI_RATE_LIMITED'
      : 'AI_ERROR';

    return res.status(isAuthError ? 401 : isHighDemand ? 503 : 500).json({
      error: 'Failed to process AI request',
      code,
      message,
    });
  }
}
