import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';
import { google } from 'googleapis';
import dotenv from 'dotenv';
import nodemailer from 'nodemailer';
import multer from 'multer';
import { generateDynamicSitemapXml } from './src/utils/sitemapXml';
import { injectSeoIntoHtml } from './src/utils/serverSeoHtml';
import { CANONICAL_ORIGIN, getViewHref, resolveRouteFromLocation } from './src/utils/seoRoutes';
import {
  DEFAULT_DRIVE_FOLDER_ID,
  autoMapCsvHeaders,
  buildDocumentFromDriveFile,
  createDuplicateIndex,
  isValidDriveFolderId,
  normalizeCsvRowToDocument,
  parseCsvRecords,
  type CsvColumnMapping,
  type DriveFileCandidate,
  type ImportDefaults,
} from './src/utils/bulkImport';

// Load environment variables
dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(self), geolocation=()');
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '').toLowerCase();
  if (process.env.NODE_ENV === 'production' || req.secure || forwardedProto === 'https') {
    res.setHeader('Strict-Transport-Security', 'max-age=63072000; includeSubDomains; preload');
  }
  next();
});

function readFirebaseAppletConfig(): { projectId?: string; firestoreDatabaseId?: string; apiKey?: string } {
  try {
    const raw = fs.readFileSync(path.resolve(process.cwd(), 'firebase-applet-config.json'), 'utf8');
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

// Helper to fetch the system integrations SMTP configuration from Firestore via ADC
async function getSystemConfig(): Promise<any> {
  try {
    const fbConfig = readFirebaseAppletConfig();
    const projectId = fbConfig.projectId;
    const databaseId = fbConfig.firestoreDatabaseId || '(default)';
    if (!projectId) {
      return null;
    }

    const authHelper = new google.auth.GoogleAuth({
      scopes: ['https://www.googleapis.com/auth/cloud-platform']
    });
    const accessToken = await authHelper.getAccessToken();

    const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/${databaseId}/documents/system_configs/integrations`;
    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${accessToken}`
      }
    });
    
    if (!response.ok) {
      console.warn(`Firestore REST API returned non-ok status: ${response.status} ${response.statusText}`);
      return null;
    }
    
    const data = await response.json();
    const fields = data.fields || {};
    const config: any = {};
    for (const key of Object.keys(fields)) {
      const valObj = fields[key];
      if ('stringValue' in valObj) {
        config[key] = valObj.stringValue;
      } else if ('integerValue' in valObj) {
        config[key] = parseInt(valObj.integerValue);
      } else if ('booleanValue' in valObj) {
        config[key] = valObj.booleanValue;
      }
    }
    return config;
  } catch (error) {
    console.error('Error fetching system config via Service Account:', error);
    return null;
  }
}

app.post('/api/auth/send-otp', async (req, res) => {
  const { email, code, name } = req.body;
  if (!email || !code) {
    return res.status(400).json({ error: 'Missing email or code' });
  }

  console.log(`[AUTH OTP] Code for ${email}: ${code}`);

  try {
    const config = await getSystemConfig();
    const host = config?.emailSmtpHost || process.env.EMAIL_SMTP_HOST;
    const port = parseInt(config?.emailSmtpPort || process.env.EMAIL_SMTP_PORT || '587');
    const user = config?.emailSmtpUser || process.env.EMAIL_SMTP_USER;
    const pass = config?.emailSmtpPass || process.env.EMAIL_SMTP_PASS;
    const from = config?.emailSmtpUser || 'no-reply@lupanulla.co.tz';

    if (host && user && pass) {
      const transporter = nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: { user, pass }
      });

      const mailOptions = {
        from: `"Lupanulla Elimu Hub" <${from}>`,
        to: email,
        subject: `Uthibitisho wa Barua Pepe - Lupanulla Elimu Hub [${code}]`,
        html: `
          <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff;">
            <div style="text-align: center; margin-bottom: 24px;">
              <h2 style="color: #0f172a; margin: 0; text-transform: uppercase; font-size: 20px; letter-spacing: 1px;">Lupanulla Elimu Hub</h2>
              <p style="color: #64748b; font-size: 13px; margin: 4px 0 0 0;">Ukurasa Namba Moja wa Elimu Tanzania</p>
            </div>
            <div style="border-top: 1px solid #f1f5f9; padding-top: 24px; color: #334155;">
              <p style="font-size: 15px; margin: 0 0 16px 0;">Habari <strong>${name || 'Mtumiaji'}</strong>,</p>
              <p style="font-size: 14px; line-height: 1.6; margin: 0 0 24px 0;">
                Asante kwa kujiandikisha na Lupanulla Elimu Hub. Ili kukamilisha usajili wa akaunti yako na kuanza kupata notisi, vitabu, mitihani na huduma zote, tafadhali tumia nambari ya siri ya uthibitisho (OTP) iliyo hapa chini:
              </p>
              <div style="text-align: center; margin: 30px 0; padding: 15px; background-color: #f8fafc; border-radius: 12px; border: 1px dashed #cbd5e1;">
                <span style="font-family: monospace; font-size: 32px; font-weight: bold; letter-spacing: 6px; color: #0284c7;">${code}</span>
              </div>
              <p style="font-size: 13px; color: #64748b; margin: 0 0 24px 0;">
                Nambari hii ya siri itatumika mara moja tu. Tafadhali usimshirikishe mtu yeyote nambari hii kwa usalama wa akaunti yako.
              </p>
            </div>
            <div style="border-top: 1px solid #f1f5f9; padding-top: 20px; text-align: center; font-size: 12px; color: #94a3b8;">
              <p style="margin: 0 0 4px 0;">&copy; 2026 <a href="https://www.lupanulla.co.tz" style="color: #0284c7; text-decoration: none;">Lupanulla Elimu Hub</a> (www.lupanulla.co.tz). Haki zote zimehifadhiwa.</p>
              <p style="margin: 0;">Msaada: <a href="mailto:lupanulla.co.tz@hotmail.com" style="color: #0284c7; text-decoration: none;">lupanulla.co.tz@hotmail.com</a></p>
            </div>
          </div>
        `
      };

      await transporter.sendMail(mailOptions);
      console.log(`[AUTH OTP] Email successfully sent to ${email}`);
      return res.json({ success: true, method: 'smtp' });
    } else {
      console.warn(`[AUTH OTP] SMTP is not configured in Firestore/Env. Printing code: ${code}`);
      return res.json({ 
        success: true, 
        method: 'simulation',
        message: 'SMTP haijasanidiwa. Tumia nambari hii inayojionyesha kwa majaribio.',
        code: code 
      });
    }
  } catch (err: any) {
    console.error('[AUTH OTP] Error sending email:', err);
    return res.json({ 
      success: true, 
      method: 'fallback_logs', 
      message: 'Imeshindwa kutuma barua pepe kupitia SMTP, lakini siri imeandikwa kwenye kumbukumbu za mfumo au hapa chini kwa majaribio.',
      code: code
    });
  }
});

// Helper to get OAuth2 client from request header
function getOAuth2Client(req: express.Request) {
  const token = req.headers['x-oauth-token'] as string;
  if (!token) return null;
  
  const oauth2Client = new google.auth.OAuth2();
  oauth2Client.setCredentials({ access_token: token });
  return oauth2Client;
}

// API routes FIRST
app.get('/api/workspace/courses', async (req, res) => {
  const auth = getOAuth2Client(req);
  if (!auth) return res.status(401).json({ error: 'OAuth token missing' });

  try {
    const classroom = google.classroom({ version: 'v1', auth });
    const response = await classroom.courses.list({
      courseStates: ['ACTIVE'],
    });
    res.json(response.data);
  } catch (error: any) {
    console.error('Classroom API Error:', error);
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/workspace/files', async (req, res) => {
  const auth = getOAuth2Client(req);
  if (!auth) return res.status(401).json({ error: 'OAuth token missing' });

  try {
    const drive = google.drive({ version: 'v3', auth });
    const response = await drive.files.list({
      pageSize: 10,
      fields: 'nextPageToken, files(id, name, mimeType, webViewLink, thumbnailLink)',
      q: "mimeType != 'application/vnd.google-apps.folder' and trashed = false",
    });
    res.json(response.data);
  } catch (error: any) {
    console.error('Drive API Error:', error);
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/workspace/forms', async (req, res) => {
  const auth = getOAuth2Client(req);
  if (!auth) return res.status(401).json({ error: 'OAuth token missing' });

  try {
    const drive = google.drive({ version: 'v3', auth });
    // Search for forms in drive
    const response = await drive.files.list({
      q: "mimeType = 'application/vnd.google-apps.form' and trashed = false",
      pageSize: 10,
      fields: 'files(id, name, webViewLink)',
    });
    res.json(response.data);
  } catch (error: any) {
    console.error('Forms API Error:', error);
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/workspace/assignments', async (req, res) => {
  const auth = getOAuth2Client(req);
  if (!auth) return res.status(401).json({ error: 'OAuth token missing' });

  try {
    const classroom = google.classroom({ version: 'v1', auth });
    
    // 1. Get courses first
    const coursesRes = await classroom.courses.list({ courseStates: ['ACTIVE'] });
    const courses = coursesRes.data.courses || [];
    
    if (courses.length === 0) return res.json({ assignments: [] });

    // 2. Fetch coursework for each course in parallel
    const assignmentsPromises = courses.map(async (course) => {
      try {
        const cwRes = await classroom.courses.courseWork.list({ 
          courseId: course.id!,
          pageSize: 5 // Limit to 5 per course to avoid huge responses
        });
        const coursework = cwRes.data.courseWork || [];
        return coursework.map(cw => ({
          ...cw,
          courseName: course.name
        }));
      } catch (e) {
        console.warn(`Could not fetch assignments for course ${course.id}:`, e);
        return [];
      }
    });

    const allAssignmentsResults = await Promise.all(assignmentsPromises);
    const allAssignments = allAssignmentsResults.flat();
    
    res.json({ assignments: allAssignments });
  } catch (error: any) {
    console.error('Assignments API Error:', error);
    res.status(500).json({ error: error.message });
  }
});

// ── GMAIL ENDPOINTS ──

app.get('/api/workspace/emails', async (req, res) => {
  const auth = getOAuth2Client(req);
  if (!auth) return res.status(401).json({ error: 'OAuth token missing' });

  try {
    const gmail = google.gmail({ version: 'v1', auth });
    // List last 10 messages from the primary category/inbox
    const listRes = await gmail.users.messages.list({
      userId: 'me',
      maxResults: 10,
    });

    const messages = listRes.data.messages || [];
    if (messages.length === 0) {
      return res.json({ emails: [] });
    }

    // Fetch details for each email in parallel
    const emailDetailsPromises = messages.map(async (msg) => {
      try {
        const detail = await gmail.users.messages.get({
          userId: 'me',
          id: msg.id!
        });

        const headers = detail.data.payload?.headers || [];
        const subject = headers.find(h => h.name?.toLowerCase() === 'subject')?.value || '(No Subject)';
        const from = headers.find(h => h.name?.toLowerCase() === 'from')?.value || 'Unknown';
        const date = headers.find(h => h.name?.toLowerCase() === 'date')?.value || '';

        return {
          id: msg.id,
          threadId: msg.threadId,
          subject,
          from,
          date,
          snippet: detail.data.snippet || '',
          labelIds: detail.data.labelIds || []
        };
      } catch (err) {
        console.warn(`Error fetching email details for msg ${msg.id}:`, err);
        return null;
      }
    });

    const emailDetails = (await Promise.all(emailDetailsPromises)).filter(Boolean);
    res.json({ emails: emailDetails });
  } catch (error: any) {
    console.error('Gmail API list Error:', error);
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/workspace/emails/send', async (req, res) => {
  const auth = getOAuth2Client(req);
  if (!auth) return res.status(401).json({ error: 'OAuth token missing' });

  const { to, subject, body } = req.body;
  if (!to || !subject || !body) {
    return res.status(400).json({ error: 'Missing required fields: to, subject, body' });
  }

  try {
    const gmail = google.gmail({ version: 'v1', auth });

    // Construct MIME message
    const utf8Subject = `=?utf-8?B?${Buffer.from(subject).toString('base64')}?=`;
    const messageParts = [
      `To: ${to}`,
      'Content-Type: text/html; charset=utf-8',
      'MIME-Version: 1.0',
      `Subject: ${utf8Subject}`,
      '',
      body,
    ];
    const message = messageParts.join('\n');
    const encodedEmail = Buffer.from(message)
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');

    const sendRes = await gmail.users.messages.send({
      userId: 'me',
      requestBody: {
        raw: encodedEmail
      }
    });

    res.json({ success: true, messageId: sendRes.data.id });
  } catch (error: any) {
    console.error('Gmail API send Error:', error);
    res.status(500).json({ error: error.message });
  }
});


// ── GOOGLE DOCS ENDPOINTS ──

app.get('/api/workspace/docs', async (req, res) => {
  const auth = getOAuth2Client(req);
  if (!auth) return res.status(401).json({ error: 'OAuth token missing' });

  try {
    const drive = google.drive({ version: 'v3', auth });
    // List Google Docs only
    const response = await drive.files.list({
      q: "mimeType = 'application/vnd.google-apps.document' and trashed = false",
      pageSize: 12,
      fields: 'nextPageToken, files(id, name, webViewLink, createdTime, modifiedTime, thumbnailLink)',
      orderBy: 'modifiedTime desc'
    });
    res.json({ docs: response.data.files || [] });
  } catch (error: any) {
    console.error('Docs API Error:', error);
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/workspace/docs/create', async (req, res) => {
  const auth = getOAuth2Client(req);
  if (!auth) return res.status(401).json({ error: 'OAuth token missing' });

  const { name } = req.body;
  if (!name) {
    return res.status(400).json({ error: 'Missing document name' });
  }

  try {
    const drive = google.drive({ version: 'v3', auth });
    // Create new document file
    const fileRes = await drive.files.create({
      requestBody: {
        name: name,
        mimeType: 'application/vnd.google-apps.document'
      },
      fields: 'id, name, webViewLink'
    });

    res.json({ success: true, file: fileRes.data });
  } catch (error: any) {
    console.error('Docs Create API Error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Endpoint to return comprehensive offline study materials for dynamic caching
app.get('/api/study-materials', (req, res) => {
  const topic = req.query.topic as string;
  
  // A database of detailed notes, flashcards, quiz questions, and study guides for various topics
  const materialsDb: Record<string, any> = {
    'Chapter 1: Namba Nzima na Sehemu': {
      title: 'Chapter 1: Namba Nzima na Sehemu',
      subject: 'Hisabati (Mathematics)',
      level: 'msingi',
      content: 'Sehemu inawakilisha sehemu ya kitu kizima. Ina namba ya juu (Kiasi) na namba ya chini (Asili). Desimali ni njia nyingine ya kuandika sehemu yenye asili ya 10, 100, 1000 n.k. Mfano, 1/2 inasomeka nusu, na kwa desimali ni 0.5.',
      subtopics: [
        'Ufafanuzi wa sehemu (proper, improper and mixed fractions)',
        'Kubadili sehemu kuwa desimali na kinyume chake',
        'Kujumlisha na kutoa sehemu zenye asili tofauti',
        'Kuzidisha na kugawanya sehemu za hisabati'
      ],
      notes: 'LUPANULLA ACADEMIC NOTISI SERIES:\n\nSomo: Hisabati\nDarasa: Msingi\nMada: Sehemu na Desimali\n\n1. UTANGULIZI WA SEHEMU\nSehemu ni namba inayotaja sehemu ya kitu kizima ambacho kimegawanywa katika sehemu zilizo sawa...\n\n2. AINA ZA SEHEMU\na) Sehemu Kawaida (Proper Fraction): Kiasi ni kidogo kuliko asili. Mfano: 2/3, 4/5.\nb) Sehemu Shazari (Improper Fraction): Kiasi ni kikubwa au sawa na asili. Mfano: 5/3, 7/4.\nc) Sehemu Mseto (Mixed Fraction): Inajumuisha namba nzima na sehemu ya kawaida. Mfano: 1 1/2, 2 3/4.',
      flashcards: [
        { term: 'Sehemu ya Kawaida', definition: 'Kiasi ni kidogo kuliko asili. Mfano: 2/3.' },
        { term: 'Sehemu Shazari', definition: 'Kiasi ni kikubwa au sawa na asili. Mfano: 5/3.' },
        { term: 'Sehemu Mseto', definition: 'Namba nzima na sehemu ya kawaida. Mfano: 1 1/2.' }
      ],
      quizzes: [
        {
          question: "Ni ipi kati ya hizi ni Sehemu Shazari (Improper Fraction)?",
          options: ["3/4", "5/3", "1/2", "0.75"],
          correctAnswerIndex: 1,
          explanation: "Sehemu shazari ina kiasi kikubwa au sawa na asili (numerator >= denominator). Mfano 5/3."
        }
      ]
    },
    'Maumbo ya Jometri (Geometric Shapes)': {
      title: 'Maumbo ya Jometri (Geometric Shapes)',
      subject: 'Hisabati (Mathematics)',
      level: 'msingi',
      content: 'Jometri ni tawi la hisabati linalohusika na vipimo na sifa za mistari, pembe, na maumbo. Mstatili una pande nne, na pande zinazotazamana ziko sawa. Mraba una pande zote nne sawa na pembe zote ni nyuzi 90.',
      subtopics: [
        'Kutambua mstatili, mraba na duara',
        'Kutafuta eneo la mstatili na mraba',
        'Kutafuta mzingo wa maumbo mbalimbali'
      ],
      notes: 'LUPANULLA ACADEMIC NOTISI SERIES:\n\nSomo: Hisabati\nMada: Maumbo ya Jometri\n\n1. MSTATILI (RECTANGLE)\nMstatili ni umbo lenye pande nne ambapo pande zinazotazamana zina urefu sawa...\n\n2. MRABA (SQUARE)\nMraba ni umbo lenye pande nne zinazolingana urefu na pembe zote nne ni pembe mraba.',
      flashcards: [
        { term: 'Eneo la Mstatili', definition: 'Zao la urefu na upana. Formula: Eneo = L x W.' },
        { term: 'Mzingo', definition: 'Urefu mzima wa mpaka wa nje wa umbo lolote la kijiometri.' }
      ],
      quizzes: [
        {
          question: "Tafuta eneo la mstatili wenye urefu wa sm 10 na upana wa sm 6:",
          options: ["sm 16", "sm² 60", "sm² 32", "sm² 16"],
          correctAnswerIndex: 1,
          explanation: "Eneo la Mstatili = Urefu x Upana = 10 x 6 = 60 sm²."
        }
      ]
    },
    'Mifumo ya Mwili wa Binadamu (Human Body Systems)': {
      title: 'Mifumo ya Mwili wa Binadamu (Human Body Systems)',
      subject: 'Sayansi na Teknolojia (Science & Tech)',
      level: 'msingi',
      content: 'Mwili wa binadamu umeundwa na mifumo mbalimbali inayofanya kazi kwa ushirikiano. Mfuno wa mmeng`enyo wa chakula huanzia kinywani na kuishia sehemu ya haja kubwa.',
      subtopics: [
        'Mfumo wa mmeng`enyo wa chakula (Digestive System)',
        'Mfumo wa upumuaji na viungo vyake',
        'Usafi na afya ya viungo vya mwili'
      ],
      notes: 'LUPANULLA ACADEMIC NOTISI SERIES:\n\nSomo: Sayansi na Teknolojia\nMada: Mfumo wa Mmeng`enyo wa Chakula\n\n1. UTANGULIZI\nMmeng`enyo wa chakula ni mchakato wa kuvunja chakula katika chembechembe ndogo...',
      flashcards: [
        { term: 'Mmeng`enyo', definition: 'Mchakato wa kuvunja chakula katika chembechembe ndogo zinazoweza kufyonzwa.' }
      ],
      quizzes: [
        {
          question: "Mchakato wa mmeng'enyo wa chakula wa kemikali huanzia wapi?",
          options: ["Tumboni", "Kinywani", "Kwenye Umio", "Kwenye Utumbo Mwembamba"],
          correctAnswerIndex: 1,
          explanation: "Mmeng'enyo wa kemikali huanza kinywani pale vimeng'enya vya mate vinapovunja wanga."
        }
      ]
    },
    'Aina za Maneno (Parts of Speech)': {
      title: 'Aina za Maneno (Parts of Speech)',
      subject: 'Kiswahili',
      level: 'msingi',
      content: 'Katika lugha ya Kiswahili, kuna makundi manane ya aina za maneno yanayounda miundo ya sentensi. Kuelewa aina hizi za maneno kunamsaidia mwanafunzi kuandika na kuzungumza Kiswahili fasaha.',
      subtopics: [
        'Nomino (N) na aina zake',
        'Viwakilishi vya Nomino (W)',
        'Vitenzi (T) na uainishaji wake',
        'Vivumishi (V) na uainishaji wake'
      ],
      notes: 'LUPANULLA ACADEMIC NOTISI SERIES:\n\nSomo: Kiswahili\nMada: Aina za Maneno\n\n1. NOMINO (N)\nNomino ni neno linalotaja jina la mtu, kitu, mahali, hali au dhana.',
      flashcards: [
        { term: 'Nomino (N)', definition: 'Neno linalotaja jina la mtu, kitu, mahali, hali au dhana.' }
      ],
      quizzes: [
        {
          question: "Nomino ni neno la namna gani?",
          options: ["Linalotaja jina la kitu/mtu", "Linaloeleza tendo", "Linalounganisha sentensi", "Linaloonesha sifa"],
          correctAnswerIndex: 0,
          explanation: "Nomino hutumika kutaja jina la mtu, mahali, kitu, au dhana."
        }
      ]
    },
    'Tenses (Nyakati)': {
      title: 'Tenses (Nyakati)',
      subject: 'English Language (Kiingereza)',
      level: 'msingi',
      content: 'Tenses in English tell us when an action takes place: in the past, present, or future. Verbs change their form depending on the tense and the subject of the sentence.',
      subtopics: [
        'Present Simple Tense',
        'Past Simple Tense',
        'Future Simple Tense',
        'Present Continuous Tense'
      ],
      notes: 'LUPANULLA ACADEMIC NOTISI SERIES:\n\nSubject: English Tenses\n\n1. PRESENT SIMPLE TENSE\nUsed to express habits, general truths, and regular actions.',
      flashcards: [
        { term: 'Present Simple Tense', definition: 'Used for habits, facts, and routines. e.g., "He runs every day."' }
      ],
      quizzes: [
        {
          question: "Which sentence is in the Past Simple Tense?",
          options: ["She writes a letter.", "She has written a letter.", "She wrote a letter.", "She is writing a letter."],
          correctAnswerIndex: 2,
          explanation: "The past simple form of 'write' is 'wrote'."
        }
      ]
    }
  };

  if (!topic) {
    return res.json({
      success: true,
      message: 'Lupanulla Offline Sync Hub active.',
      availableTopics: Object.keys(materialsDb)
    });
  }

  const normalizedTopic = Object.keys(materialsDb).find(k => 
    k.toLowerCase().includes(topic.toLowerCase()) || 
    topic.toLowerCase().includes(k.toLowerCase())
  );

  const data = normalizedTopic ? materialsDb[normalizedTopic] : {
    title: topic,
    subject: 'Mada Iliyochaguliwa',
    level: 'general',
    content: `Notisi kamili za offline na mada ndogo kuhusu "${topic}". Lupanulla imehifadhi mada hii kwa ajili ya usomaji rahisi ukiwa nje ya mtandao.`,
    subtopics: ['Utangulizi', 'Ufafanuzi wa kina', 'Mifano na Maswali ya Mazoezi'],
    notes: `LUPANULLA ACADEMIC NOTISI SERIES (OFFLINE MODE)\n\nSomo: Masomo ya Tanzania\nMada: ${topic}\n\nNotisi hizi zimesawazishwa na kuhifadhiwa kwenye kifaa chako kwa matumizi ya offline. Unaweza kusoma, kurudia, na kufanya mazoezi wakati wowote hata ukiwa maeneo yasiyo na mtandao!`,
    flashcards: [
      { term: topic, definition: `Maelezo mafupi ya kukumbuka kuhusu ${topic} kwa ajili ya mtihani.` }
    ],
    quizzes: [
      {
        question: `Ni nini lengo kuu la kujifunza ${topic}?`,
        options: ["Kufaulu mtihani", "Kupata ujuzi wa vitendo", "Yote mawili", "Hakuna jibu sahihi"],
        correctAnswerIndex: 2,
        explanation: "Kujifunza husaidia kufanya vizuri kitaaluma na kupata stadi za maisha."
      }
    ]
  };

  res.json({
    success: true,
    topic: data.title,
    subject: data.subject,
    level: data.level,
    content: data.content,
    subtopics: data.subtopics,
    notes: data.notes,
    flashcards: data.flashcards,
    quizzes: data.quizzes,
    syncedAt: Date.now()
  });
});

// Gemini client is initialized lazily via getGeminiClient() so server startup stays clean
// when only GROQ_API_KEY is configured.

// Retry helper for handling transient Gemini API errors (like 503 UNAVAILABLE or 429 Rate Limit)
async function callGeminiWithRetry(fn: () => Promise<any>, retries = 3, delay = 1500) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (error: any) {
      console.warn(`Gemini call failed (attempt ${attempt}/${retries}):`, error.message || error);
      
      const isTransient = error.status === 503 || 
                          error.status === 429 || 
                          (error.message && (
                            error.message.includes('503') || 
                            error.message.includes('429') || 
                            error.message.includes('high demand') ||
                            error.message.includes('UNAVAILABLE') ||
                            error.message.includes('Resource temporarily unavailable')
                          ));
      
      if (!isTransient || attempt === retries) {
        throw error;
      }
      
      // Wait with backoff before next attempt
      await new Promise(resolve => setTimeout(resolve, delay * attempt));
    }
  }
}

// Optional AI key helpers (read process.env dynamically, never hardcoded or logged)
function isKeyConfigured(value: string | undefined, placeholder?: string): boolean {
  return Boolean(value && value.trim() !== '' && (!placeholder || value !== placeholder));
}

function getResolvedAiKeys(): { geminiKey: string | null; groqKey: string | null } {
  const rawGemini = process.env.GEMINI_API_KEY?.trim() || '';
  const rawGroq = process.env.GROQ_API_KEY?.trim() || '';

  const validGemini = isKeyConfigured(rawGemini, 'MY_GEMINI_API_KEY') ? rawGemini : '';
  const validGroq = isKeyConfigured(rawGroq) ? rawGroq : '';

  // If a Groq key (gsk_...) was saved under GEMINI_API_KEY, route it to Groq safely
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

function getGeminiClient(): GoogleGenAI {
  const { geminiKey } = getResolvedAiKeys();
  return new GoogleGenAI({
    apiKey: geminiKey || process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      }
    }
  });
}

let cachedGroqModels: { models: string[]; fetchedAt: number } | null = null;
const GROQ_MODELS_CACHE_TTL_MS = 10 * 60 * 1000;
const GROQ_EXCLUDED_MODEL_PATTERN = /(whisper|orpheus|tts|playai|guard|safeguard|prompt-guard|embed|rerank|moderation|distil-whisper|compound)/i;
const GROQ_PREFERRED_MODEL_ORDER = [
  'openai/gpt-oss-120b',
  'openai/gpt-oss-20b',
  'llama-3.3-70b-versatile',
  'qwen/qwen3.8-27b',
  'llama-3.1-8b-instant',
];

async function getGroqChatModels(groqKey: string, preferredModel?: string): Promise<string[]> {
  const fallback = preferredModel === 'lite'
    ? ['openai/gpt-oss-20b', 'openai/gpt-oss-120b', 'qwen/qwen3.8-27b', 'llama-3.3-70b-versatile']
    : [...GROQ_PREFERRED_MODEL_ORDER];

  const rankModels = (ids: string[]) => {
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

  if (cachedGroqModels && Date.now() - cachedGroqModels.fetchedAt < GROQ_MODELS_CACHE_TTL_MS && cachedGroqModels.models.length > 0) {
    return rankModels(cachedGroqModels.models);
  }

  try {
    const res = await fetch('https://api.groq.com/openai/v1/models', {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${groqKey}`,
      },
    });

    if (res.status === 401 || res.status === 403) {
      const authErr = new Error('GROQ_AUTH_FAILED') as Error & { status?: number; provider?: string };
      authErr.status = res.status;
      authErr.provider = 'groq';
      throw authErr;
    }

    if (res.ok) {
      const json = await res.json() as { data?: { id?: string; active?: boolean }[] };
      const ids = (json.data || [])
        .filter((m) => typeof m?.id === 'string' && m.active !== false)
        .map((m) => m.id as string);
      const ranked = rankModels(ids);
      if (ranked.length > 0) {
        cachedGroqModels = { models: ranked, fetchedAt: Date.now() };
        return ranked;
      }
    }
  } catch (err: any) {
    if (err?.provider === 'groq') throw err;
    console.warn('Could not fetch live Groq model list; using fallback list.');
  }

  return fallback;
}

async function callGroqChat(
  systemPrompt: string,
  messages: any[],
  preferredModel?: string,
  explicitKey?: string
): Promise<string> {
  const groqKey = explicitKey || getResolvedAiKeys().groqKey;
  if (!groqKey) {
    throw new Error('GROQ_API_KEY not configured');
  }

  const groqMessages: { role: 'system' | 'user' | 'assistant'; content: string }[] = [
    { role: 'system', content: systemPrompt }
  ];

  for (const m of messages) {
    const role: 'user' | 'assistant' = m?.role === 'assistant' ? 'assistant' : 'user';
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
        'Authorization': `Bearer ${groqKey}`,
      },
      body: JSON.stringify({
        model,
        messages: groqMessages,
        temperature: 0.7,
      }),
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      lastError = `Groq HTTP ${response.status}: ${errText.slice(0, 300)}`;
      if (response.status === 401 || response.status === 403) {
        const authErr = new Error('GROQ_AUTH_FAILED') as Error & { status?: number; provider?: string };
        authErr.status = response.status;
        authErr.provider = 'groq';
        throw authErr;
      }
      if (response.status === 404) {
        // Invalidate cache if a previously listed model is no longer available
        cachedGroqModels = null;
      }
      continue;
    }

    const data = await response.json() as {
      choices?: { message?: { content?: string } }[];
    };
    const reply = data?.choices?.[0]?.message?.content;
    if (typeof reply === 'string' && reply.trim() !== '') {
      return reply;
    }
  }

  throw new Error(lastError);
}

// Lupanulla AI endpoint (compatible with client request to /api/claude.php)
app.post('/api/claude.php', async (req, res) => {
  try {
    const { system, messages, modelChoice, thinking, grounding } = req.body;
    
    if (!messages || !Array.isArray(messages)) {
      res.status(400).json({ error: 'Invalid messages array' });
      return;
    }

    // Check which server-side AI provider key is configured
    const { geminiKey, groqKey } = getResolvedAiKeys();
    const hasGemini = Boolean(geminiKey);
    const hasGroq = Boolean(groqKey);
    
    if (!hasGemini && !hasGroq) {
      return res.status(503).json({
        error: 'AI Unavailable',
        code: 'AI_NOT_CONFIGURED',
        message: 'Samahani! Huduma ya Lupanulla AI haijawashwa kwa sasa. Tafadhali wasiliana na msimamizi wa mfumo au jaribu tena baadaye.'
      });
    }

    const defaultSystem = system || 'Wewe ni msaidizi wa masomo Tanzania unayeitwa Lupanulla AI. Unawasaidia wanafunzi wa Lupanulla kufaulu mitihani yao kwa kutoa notisi, maelezo, na majibu ya maswali ya kitaaluma.';
    const hasAnyAttachment = messages.some((m: any) => Array.isArray(m?.attachments) && m.attachments.length > 0);

    if (!hasGemini && hasGroq) {
      if (hasAnyAttachment) {
        return res.status(400).json({
          error: 'Attachments not supported with current text-only AI provider',
          message: 'Kwa sasa Lupanulla AI inajibu maswali ya maandishi pekee. Tafadhali tuma swali lako kwa maandishi.'
        });
      }
      const reply = await callGroqChat(defaultSystem, messages, modelChoice, groqKey || undefined);
      return res.json({ reply });
    }

    // Map roles & build multimodal/parts structure
    const rawContents = messages.map((m: any, idx: number) => {
      const isLast = idx === messages.length - 1;
      const role = m.role === 'assistant' ? 'model' : 'user';
      
      // If there are attachments, map them as standard GenAI parts
      if (m.attachments && m.attachments.length > 0) {
        const parts: any[] = [];
        
        m.attachments.forEach((att: any) => {
          if (att.mimeType && att.base64Data) {
            let cleanBase64 = att.base64Data;
            if (cleanBase64.includes(';base64,')) {
              cleanBase64 = cleanBase64.split(';base64,')[1];
            }
            parts.push({
              inlineData: {
                mimeType: att.mimeType,
                data: cleanBase64
              }
            });
          }
        });
        
        if (m.content) {
          parts.push({ text: m.content });
        } else {
          parts.push({ text: "Chambua faili hili la media." });
        }
        
        return { role, parts };
      }
      
      const cleanText = m.content && m.content.trim() !== "" ? m.content : "Habari";
      return { role, parts: [{ text: cleanText }] };
    });

    // Ensure strictly alternating roles (user, model, user, model...) and no adjacent matching roles
    const contents: any[] = [];
    rawContents.forEach((msg: any) => {
      if (contents.length > 0 && contents[contents.length - 1].role === msg.role) {
        // Merge parts of consecutive same role
        contents[contents.length - 1].parts.push(...msg.parts);
      } else {
        contents.push(msg);
      }
    });

    // Ensure the conversation starts with user role as expected by Gemini
    while (contents.length > 0 && contents[0].role === 'model') {
      contents.shift();
    }

    // In case we ended up with an empty array after dropping model-first messages, ensure we have at least one user part
    if (contents.length === 0) {
      contents.push({ role: 'user', parts: [{ text: "Habari" }] });
    }

    // Model selection based on features and user preference
    let selectedModel = 'gemini-3.1-flash-lite';
    if (thinking) {
      selectedModel = 'gemini-3.1-pro-preview';
    } else if (modelChoice === 'pro') {
      selectedModel = 'gemini-3.1-pro-preview';
    } else if (modelChoice === 'flash') {
      selectedModel = 'gemini-3.5-flash';
    } else if (modelChoice === 'lite') {
      selectedModel = 'gemini-3.1-flash-lite';
    }

    const config: any = {
      systemInstruction: system || 'Wewe ni msaidizi wa masomo Tanzania unayeitwa Lupanulla AI. Unawasaidia wanafunzi wa Lupanulla kufaulu mitihani yao kwa kutoa notisi, maelezo, na majibu ya maswali ya kitaaluma.',
      temperature: 0.7,
    };

    // Set search or maps grounding if selected (Forces gemini-3.5-flash as requested)
    if (grounding === 'search') {
      selectedModel = 'gemini-3.5-flash';
      config.tools = [{ googleSearch: {} }];
    } else if (grounding === 'maps') {
      selectedModel = 'gemini-3.5-flash';
      config.tools = [{ googleMaps: {} }];
    }

    // Force gemini-3.1-pro-preview if there are image or video attachments (for photo & video understanding)
    let hasMediaAttachment = false;
    if (messages && Array.isArray(messages)) {
      for (const m of messages) {
        if (m.attachments && Array.isArray(m.attachments)) {
          for (const att of m.attachments) {
            if (att.mimeType && (att.mimeType.startsWith('image/') || att.mimeType.startsWith('video/'))) {
              hasMediaAttachment = true;
              break;
            }
          }
        }
        if (hasMediaAttachment) break;
      }
    }

    if (hasMediaAttachment) {
      selectedModel = 'gemini-3.1-pro-preview';
    }

    // Set thinking level to HIGH on gemini-3.1-pro-preview if thinking is enabled
    if (thinking && selectedModel === 'gemini-3.1-pro-preview') {
      config.thinkingConfig = {
        thinkingLevel: ThinkingLevel.HIGH
      };
      // Do not set maxOutputTokens as per instructions
    }

    // Call Gemini API with automatic fallback to gemini-3.1-flash-lite, then Groq if configured
    const geminiClient = getGeminiClient();
    let response;
    try {
      response = await callGeminiWithRetry(() => geminiClient.models.generateContent({
        model: selectedModel,
        contents: contents,
        config: config
      }));
    } catch (primaryError: any) {
      console.warn(`Primary model ${selectedModel} failed. Falling back to gemini-3.1-flash-lite... Error:`, primaryError.message || primaryError);
      try {
        if (selectedModel !== 'gemini-3.1-flash-lite') {
          const fallbackConfig = { ...config };
          delete fallbackConfig.thinkingConfig;
          if (fallbackConfig.tools) {
            delete fallbackConfig.tools;
          }
          response = await callGeminiWithRetry(() => geminiClient.models.generateContent({
            model: 'gemini-3.1-flash-lite',
            contents: contents,
            config: fallbackConfig
          }));
        } else {
          throw primaryError;
        }
      } catch (geminiErr) {
        if (hasGroq && !hasAnyAttachment) {
          console.warn('Gemini failed; falling back to Groq chat.');
          const groqReply = await callGroqChat(defaultSystem, messages, modelChoice, groqKey || undefined);
          return res.json({ reply: groqReply });
        }
        throw geminiErr;
      }
    }

    const reply = response.text || 'Samahani, sikuweza kupata jibu sahihi wakati huu.';
    res.json({ reply });
  } catch (error: any) {
    console.error('Gemini API Error:', error);
    const errStr = String(error.message || error);
    const isHighDemand = error.status === 503 || errStr.includes('503') || errStr.includes('high demand') || errStr.includes('UNAVAILABLE');
    
    const isAuthError = 
      error.status === 401 ||
      error.status === 403 ||
      error.status === 400 ||
      errStr.includes('ACCESS_TOKEN_TYPE_UNSUPPORTED') ||
      errStr.includes('UNAUTHENTICATED') ||
      errStr.includes('API_KEY_INVALID') ||
      errStr.includes('API key') ||
      errStr.includes('credentials') ||
      errStr.includes('PERMISSION_DENIED');

    let friendlyMessage = '';
    if (isAuthError) {
      friendlyMessage = 'Samahani! Huduma ya Lupanulla AI haipatikani kwa sasa kutokana na hitilafu ya usanidi wa seva. Tafadhali wasiliana na msimamizi wa mfumo.';
    } else if (isHighDemand) {
      friendlyMessage = 'Lupanulla AI kwa sasa anakabiliwa na idadi kubwa sana ya wanafunzi wanaojifunza. Tafadhali subiri kidogo kisha ujaribu tena hivi punde (sekunde chache).';
    } else {
      friendlyMessage = errStr;
    }

    const reason = error?.provider === 'groq'
      ? 'GROQ_AUTH_FAILED'
      : errStr.includes('ACCESS_TOKEN_TYPE_UNSUPPORTED')
      ? 'GEMINI_INVALID_TOKEN_TYPE'
      : isAuthError
      ? 'AI_AUTH_FAILED'
      : isHighDemand
      ? 'AI_RATE_LIMITED'
      : 'AI_ERROR';

    res.status(isAuthError ? 401 : (isHighDemand ? 503 : 500)).json({ 
      error: 'Failed to process AI request', 
      code: reason,
      message: friendlyMessage 
    });
  }
});

// Audio transcription endpoint (using gemini-3.5-flash)
app.post('/api/ai/transcribe', async (req, res) => {
  try {
    const { base64Data, mimeType } = req.body;
    if (!base64Data) {
      return res.status(400).json({ error: 'Missing audio base64Data' });
    }

    const key = process.env.GEMINI_API_KEY;
    if (!key || key === 'MY_GEMINI_API_KEY' || key.trim() === '') {
      return res.status(401).json({ error: 'API key not configured' });
    }

    let cleanBase64 = base64Data;
    if (cleanBase64.includes(';base64,')) {
      cleanBase64 = cleanBase64.split(';base64,')[1];
    }

    const response = await callGeminiWithRetry(() => getGeminiClient().models.generateContent({
      model: 'gemini-3.1-flash-lite',
      contents: [
        {
          inlineData: {
            mimeType: mimeType || 'audio/webm',
            data: cleanBase64
          }
        },
        'Katika Kiswahili au Kiingereza (kulingana na lugha iliyotumika), andika maneno yanayosemwa kwenye rekodi hii ya sauti kwa usahihi wa hali ya juu bila kuongeza maelezo au maoni yoyote ya ziada. Ikiwa sauti haieleweki kabisa au haina maneno, andika tu "(Sauti haieleweki)".'
      ]
    }));

    res.json({ text: (response.text || '').trim() });
  } catch (error: any) {
    console.error('Transcription API Error:', error);
    res.status(500).json({ error: error.message || 'Shida ilitokea wakati wa kunakili sauti.' });
  }
});

// Image Generation and Aspect Ratio endpoint (using gemini-3.1-flash-image-preview or gemini-3-pro-image-preview)
app.post('/api/ai/generate-image', async (req, res) => {
  try {
    const { prompt, aspectRatio, quality } = req.body;
    if (!prompt) {
      return res.status(400).json({ error: 'Missing prompt' });
    }

    const { geminiKey, groqKey } = getResolvedAiKeys();
    if (!geminiKey) {
      return res.status(503).json({
        code: 'IMAGE_AI_NOT_CONFIGURED',
        error: groqKey
          ? 'Huduma ya kutengeneza picha inahitaji GEMINI_API_KEY yenye billing (Groq inashughulikia mazungumzo ya maandishi tu, haitengenezi picha).'
          : 'Huduma ya kutengeneza picha haijasanidiwa. Tafadhali weka GEMINI_API_KEY yenye billing ili kuwezesha kipengele hiki.',
      });
    }

    const geminiClient = getGeminiClient();
    const selectedModel = quality === 'studio' ? 'gemini-3-pro-image' : 'gemini-3.1-flash-image';

    let response;
    try {
      response = await callGeminiWithRetry(() => geminiClient.models.generateContent({
        model: selectedModel,
        contents: {
          parts: [{ text: prompt }]
        },
        config: {
          imageConfig: {
            aspectRatio: aspectRatio || '1:1',
            imageSize: '1K'
          }
        }
      }));
    } catch (primaryError: any) {
      console.warn(`Primary image generation model ${selectedModel} failed. Trying gemini-2.5-flash-image fallback... Error:`, primaryError.message || primaryError);

      try {
        response = await callGeminiWithRetry(() => geminiClient.models.generateContent({
          model: 'gemini-2.5-flash-image',
          contents: {
            parts: [{ text: prompt }]
          },
          config: {
            imageConfig: {
              aspectRatio: aspectRatio || '1:1',
              imageSize: '1K'
            }
          }
        }));
      } catch (fallbackError: any) {
        const msg = String(fallbackError?.message || '');
        const status = fallbackError?.status || (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED') ? 429 : msg.includes('403') || msg.includes('PERMISSION_DENIED') ? 403 : 502);
        console.error('All image generation models failed:', fallbackError);
        return res.status(status).json({
          code: status === 429 ? 'IMAGE_QUOTA_EXCEEDED' : 'IMAGE_GENERATION_FAILED',
          error: status === 429
            ? 'Huduma ya kutengeneza picha imefikia kikomo cha matumizi au inahitaji akaunti yenye billing ya Gemini.'
            : 'Imeshindikana kutengeneza picha. Hakikisha GEMINI_API_KEY inaruhusu kutengeneza picha na jaribu tena.',
        });
      }
    }

    let base64Data = '';
    const parts = response.candidates?.[0]?.content?.parts || [];
    for (const part of parts) {
      if (part.inlineData && part.inlineData.data) {
        base64Data = part.inlineData.data;
        break;
      }
    }

    if (!base64Data) {
      return res.status(502).json({
        error: 'Model haikurudisha picha. Tafadhali badilisha maelezo ya picha na jaribu tena.',
      });
    }

    const imageUrl = `data:image/png;base64,${base64Data}`;
    res.json({ imageUrl });
  } catch (error: any) {
    console.error('Image Generation API Error:', error);
    res.status(500).json({ error: error.message || 'Shida ilitokea wakati wa kutengeneza picha.' });
  }
});

// AI News Crawler with Search Grounding to aggregate Tanzanian educational updates
app.post('/api/ai/crawl-news', async (req, res) => {
  try {
    const key = process.env.GEMINI_API_KEY;
    if (!key || key === 'MY_GEMINI_API_KEY' || key.trim() === '') {
      return res.status(401).json({ error: 'API key not configured' });
    }

    // Use gemini-3.5-flash for Search Grounding as requested
    let response;
    try {
      response = await callGeminiWithRetry(() => getGeminiClient().models.generateContent({
        model: 'gemini-3.5-flash',
        contents: 'Tafuta habari mpya, za kuaminika na za hivi karibuni (ndani ya miezi michache iliyopita) zinazohusu sekta ya elimu Tanzania, ratiba au matangazo ya NECTA (Baraza la Mitihani la Tanzania), mtaala mpya wa TIE (Taasisi ya Elimu Tanzania), bodi ya mikopo HESLB, au habari zozote za kielimu zinazohusu Lupanulla Hub. Lengo letu ni kukusanya habari hizi na kuziweka hadharani kwa wanafunzi na walimu kwenye Lupanulla Elimu Hub. Tafadhali andika habari hizi zote kwa lugha ya Kiswahili fasaha na yenye kuvutia sana.',
        config: {
          tools: [{ googleSearch: {} }],
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            description: "Orodha ya habari za hivi karibuni za elimu nchini Tanzania",
            items: {
              type: Type.OBJECT,
              properties: {
                title: { 
                  type: Type.STRING, 
                  description: "Kichwa cha habari kirefu na rasmi (kwa Kiswahili)." 
                },
                source: { 
                  type: Type.STRING, 
                  description: "Chanzo cha habari hii, mfano: Baraza la Mitihani (NECTA), Taasisi ya Elimu (TIE), Bodi ya Mikopo (HESLB), au Lupanulla Media." 
                },
                content: { 
                  type: Type.STRING, 
                  description: "Muhtasari wa habari wa aya mbili hadi tatu kwa Kiswahili ukiwa na maelezo kamili ya kutosha." 
                },
                url: { 
                  type: Type.STRING, 
                  description: "URL halisi ya habari hiyo iliyopatikana kwenye Google Search au tovuti husika kama necta.go.tz." 
                },
                relevanceExplanation: { 
                  type: Type.STRING, 
                  description: "Maelezo mafupi kwanini habari hii ni muhimu kwa watumiaji na wanafunzi wanaosoma Lupanulla Hub." 
                }
              },
              required: ["title", "source", "content", "relevanceExplanation"]
            }
          }
        }
      }));
    } catch (primaryError: any) {
      console.warn('Primary news crawler with search grounding failed, falling back to gemini-3.1-flash-lite without tools:', primaryError.message || primaryError);
      response = await callGeminiWithRetry(() => getGeminiClient().models.generateContent({
        model: 'gemini-3.1-flash-lite',
        contents: 'Tafuta habari mpya, za kuaminika na za hivi karibuni (ndani ya miezi michache iliyopita) zinazohusu sekta ya elimu Tanzania, ratiba au matangazo ya NECTA, mtaala mpya wa TIE, bodi ya mikopo HESLB, au habari za kielimu nchini Tanzania. Tafadhali andika habari hizi zote kwa lugha ya Kiswahili fasaha.',
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            description: "Orodha ya habari za hivi karibuni za elimu nchini Tanzania",
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                source: { type: Type.STRING },
                content: { type: Type.STRING },
                url: { type: Type.STRING },
                relevanceExplanation: { type: Type.STRING }
              },
              required: ["title", "source", "content", "relevanceExplanation"]
            }
          }
        }
      }));
    }

    const text = response.text || '[]';
    let newsItems = [];
    try {
      newsItems = JSON.parse(text);
    } catch (e) {
      console.error('Failed to parse Gemini news JSON:', text);
      const match = text.match(/\[[\s\S]*\]/);
      if (match) {
        newsItems = JSON.parse(match[0]);
      }
    }

    res.json({ news: newsItems });
  } catch (error: any) {
    console.error('Crawl News API Error:', error);
    res.status(500).json({ error: error.message || 'Shida ilitokea wakati wa kukusanya habari.' });
  }
});

// AI Jobs Crawler with Search Grounding to aggregate Tanzanian educational vacancies from Google Jobs / other websites
app.post('/api/ai/crawl-jobs', async (req, res) => {
  try {
    const key = process.env.GEMINI_API_KEY;
    const isApiKeyMissing = !key || key === 'MY_GEMINI_API_KEY' || key.trim() === '';

    if (isApiKeyMissing) {
      console.warn('API key missing for jobs crawling. Returning empty jobs list.');
      return res.json({ jobs: [] });
    }

    // Use gemini-3.5-flash for Search Grounding as requested
    let response;
    try {
      response = await callGeminiWithRetry(() => getGeminiClient().models.generateContent({
        model: 'gemini-3.5-flash',
        contents: 'Tafuta nafasi za hivi karibuni kabisa za kazi za walimu (teaching jobs) na nafasi zingine za sekta ya elimu nchini Tanzania zilizopo kwenye Google Jobs, zoomtanzania, brightermonday, ajirayako, mabumbe, au tovuti za serikali. Lengo letu ni kupata kazi halisi na mpya (ndani ya siku au wiki chache zilizopita) ili walimu na wasomi wa Kitanzania wanaotumia Lupanulla Hub wapate fursa hizi moja kwa moja. Tafadhali rudisha orodha ya nafasi hizi kwa Kiswahili fasaha katika muundo wa JSON uliopitishwa.',
        config: {
          tools: [{ googleSearch: {} }],
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            description: "Orodha ya nafasi mpya za kazi za ualimu nchini Tanzania zilizokusanywa hivi karibuni",
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                title: { 
                  type: Type.STRING, 
                  description: "Kichwa cha kazi husika kwa Kiswahili (mfano: 'Mwalimu wa Physics na Mathematics' au 'Primary English Teacher')." 
                },
                school: { 
                  type: Type.STRING, 
                  description: "Jina la shule, taasisi, kampuni au shirika linaloajiri." 
                },
                location: { 
                  type: Type.STRING, 
                  description: "Eneo na mkoa kazi ilipo nchini Tanzania (mfano: 'Dar es Salaam, Masaki' au 'Dodoma')." 
                },
                salary: { 
                  type: Type.STRING, 
                  description: "Mshahara unaotolewa au makadirio, au 'Maelezo wakati wa usaili' kama haujatajwa." 
                },
                type: { 
                  type: Type.STRING, 
                  description: "Aina ya mkataba, mfano: 'Full-time', 'Part-time', 'Contract', 'Temporary'." 
                },
                subjects: { 
                  type: Type.ARRAY, 
                  items: { type: Type.STRING },
                  description: "Orodha ya masomo husika kwa kazi hiyo, mfano: ['Mathematics', 'Physics'] au ['Geography']." 
                },
                description: { 
                  type: Type.STRING, 
                  description: "Muhtasari wa maelezo ya kazi, vigezo vinavyohitajika (kama vile elimu ya Diploma/Degree, miaka ya uzoefu), na maelekezo ya namna ya kutuma maombi au barua pepe ya kuwasiliana nayo kwa Kiswahili fasaha." 
                },
                sourceUrl: { 
                  type: Type.STRING, 
                  description: "URL ya kweli ya tangazo hili kutoka Google Jobs au tovuti husika ili mwombaji aweze kupitia." 
                },
                publishedAt: {
                  type: Type.STRING,
                  description: "Muda au tarehe ya kuchapishwa (mfano: 'Masaa 12 yaliyopita', 'Siku 2 zilizopita', au tarehe rasmi kama 'July 15, 2026')."
                }
              },
              required: ["id", "title", "school", "location", "salary", "type", "subjects", "description", "sourceUrl"]
            }
          }
        }
      }));
    } catch (primaryError: any) {
      console.warn('Primary jobs crawler with search grounding failed, returning empty list:', primaryError.message || primaryError);
      return res.json({ jobs: [] });
    }

    const text = response.text || '[]';
    let jobItems = [];
    try {
      jobItems = JSON.parse(text);
    } catch (e) {
      console.error('Failed to parse Gemini jobs JSON:', text);
      const match = text.match(/\[[\s\S]*\]/);
      if (match) {
        jobItems = JSON.parse(match[0]);
      }
    }

    res.json({ jobs: Array.isArray(jobItems) ? jobItems : [] });
  } catch (error: any) {
    console.error('Crawl Jobs API Error:', error);
    res.json({ jobs: [] });
  }
});

// Helper to parse HTML candidate line for NECTA results
function parseHtmlForCandidate(
  html: string,
  schoolCode: string,
  candidateNum: string,
  examType: string,
  level: string,
  year: number,
  sourceUrl: string
): any {
  let schoolName = 'Shule ya Sekondari';
  
  // Clean HTML from multiple spaces to simplify matches
  const cleanHtml = html.replace(/\s+/g, ' ');
  
  // Try to find the school/center name
  const schoolRegex = new RegExp(`(?:${schoolCode}|${schoolCode.substring(0,1)}\\.?${schoolCode.substring(1)})\\s*[-–:]*\\s*([A-Z0-9\\s–\\-']{4,60})`, 'i');
  const schoolMatch = cleanHtml.match(schoolRegex);
  if (schoolMatch && schoolMatch[1]) {
    schoolName = schoolMatch[1].trim();
  } else {
    const headingMatch = html.match(/<h[234][^>]*>([\s\S]*?)<\/h[234]>/i);
    if (headingMatch && headingMatch[1]) {
      schoolName = headingMatch[1].replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
    }
  }
  
  schoolName = schoolName
    .replace(/\b(RESULTS|CENTRE|EXAM|EXAMINATION|PORTAL|PASSED|LIST|CONGRATULATIONS)\b/gi, '')
    .trim();
  if (!schoolName) schoolName = `${schoolCode} Secondary School`;

  // Split HTML into blocks or rows
  const rows = html.split(/<tr[^>]*>|<p[^>]*>|<li>|<br[^>]*>|\n/i);
  let candidateRow = '';
  
  const searchPattern = new RegExp(`(?:${schoolCode})?[/\\-.\\s]*${candidateNum}`, 'i');
  
  for (const r of rows) {
    const textRow = r.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    if (searchPattern.test(textRow)) {
      const hasGradesOrDiv = /DIV|DIVISION|FAIL|FL|PASS|POINTS|PTS|DISTINCTION|MERIT/i.test(textRow) || 
                            textRow.includes('-') || 
                            textRow.includes(':');
      if (hasGradesOrDiv) {
        candidateRow = textRow;
        break;
      }
    }
  }
  
  if (!candidateRow) {
    const loosePattern = new RegExp(`(?:[^\\n]*?${candidateNum}[^\\n]*?(?:DIV|DIVISION|FAIL|POINTS|PTS|PASS)[^\\n]*?)`, 'i');
    const looseMatch = cleanHtml.replace(/<[^>]*>/g, '\n').match(loosePattern);
    if (looseMatch) {
      candidateRow = looseMatch[0].replace(/\s+/g, ' ').trim();
    }
  }
  
  if (!candidateRow) return null;

  let studentName = 'Mwanafunzi';
  let gender = '';
  
  const standardLayoutRegex = new RegExp(`(?:${schoolCode})?[/\\-.\\s]*${candidateNum}\\s+([MF])\\s+([A-Z\\s–\\-']+?)(?:\\s+(?:DIV|DIVISION|FAIL|FL|COMP|ABS|INC|WDR|DISTINCTION|MERIT|PASS|CREDIT)\\b)`, 'i');
  const layoutMatch = candidateRow.match(standardLayoutRegex);
  
  if (layoutMatch) {
    gender = layoutMatch[1].toUpperCase();
    studentName = layoutMatch[2].trim();
  } else {
    const divParts = candidateRow.split(/\s+(?:DIV|DIVISION|FAIL|FL|COMP|ABS|INC|WDR|DISTINCTION|MERIT|PASS|CREDIT)\b/i);
    if (divParts.length > 0) {
      let beforeDiv = divParts[0].trim();
      beforeDiv = beforeDiv
        .replace(new RegExp(schoolCode, 'gi'), '')
        .replace(new RegExp(candidateNum, 'g'), '')
        .replace(/[\/\-\.\s]+/g, ' ')
        .trim();
      
      const words = beforeDiv.split(/\s+/);
      if (words.length > 0 && (words[0] === 'F' || words[0] === 'M')) {
        gender = words[0];
        words.shift();
      } else if (words.length > 1 && (words[words.length - 1] === 'F' || words[words.length - 1] === 'M')) {
        gender = words[words.length - 1];
        words.pop();
      }
      
      if (words.length > 0) {
        studentName = words.join(' ').trim();
      }
    }
  }
  
  studentName = studentName.toUpperCase().replace(/\s+/g, ' ').trim();
  if (studentName.length < 3 || /\d/.test(studentName)) {
    studentName = 'Mwanafunzi';
  }

  let division = 'Division IV';
  const divMatch = candidateRow.match(/(DIV\s+[I|V|0|X]+|DIVISION\s+[I|V|0|X|ONE|TWO|THREE|FOUR|ZERO]+|FAIL|FL|ABSENT|ABS|DISTINCTION|MERIT|PASS|CREDIT|I|II|III|IV|0)/i);
  if (divMatch) {
    const rawDiv = divMatch[1].trim().toUpperCase();
    if (['FL', 'FAIL', '0'].includes(rawDiv)) division = 'Division 0';
    else if (rawDiv.includes('I') && !rawDiv.includes('V') && !rawDiv.includes('X')) {
      if (rawDiv.includes('III')) division = 'Division III';
      else if (rawDiv.includes('II')) division = 'Division II';
      else division = 'Division I';
    } else if (rawDiv.includes('IV')) division = 'Division IV';
    else if (rawDiv.includes('DISTINCTION')) division = 'Distinction (Ufaulu wa Juu)';
    else if (rawDiv.includes('MERIT')) division = 'Merit (Ufaulu Bora)';
    else if (rawDiv.includes('CREDIT')) division = 'Credit (Sifa)';
    else if (rawDiv.includes('PASS')) division = 'Pass (Ufaulu)';
    else division = `Division ${rawDiv}`;
  }
  
  const pointsMatch = candidateRow.match(/(?:POINTS|PTS|PNT)\s*(\d+)/i);
  let pointsStr = '';
  if (pointsMatch) {
    pointsStr = pointsMatch[1];
    division += ` (Points: ${pointsStr})`;
  }

  const subjects: any[] = [];
  const subjectRegex = /([A-Z0-5\/\&\.\s]+)\s*[-–:]\s*'?([A-F])'?/gi;
  let subMatch;
  
  const subjectNameMap: any = {
    'CIV': 'Civics (Uraia)',
    'HIST': 'History (Historia)',
    'GEO': 'Geography (Jiografia)',
    'KISW': 'Kiswahili',
    'KIS': 'Kiswahili',
    'ENGL': 'English Language (Kiingereza)',
    'ENG': 'English Language (Kiingereza)',
    'PHY': 'Physics (Fizikia)',
    'CHEM': 'Chemistry (Kemia)',
    'CHE': 'Chemistry (Kemia)',
    'BIOL': 'Biology (Biolojia)',
    'BIO': 'Biology (Biolojia)',
    'B/MATH': 'Basic Mathematics (Hisabati)',
    'MATH': 'Basic Mathematics (Hisabati)',
    'BMT': 'Basic Mathematics (Hisabati)',
    'G/STUDIES': 'General Studies',
    'GS': 'General Studies',
    'COMM': 'Commerce (Biashara)',
    'B/KEEPING': 'Bookkeeping (Uhasibu)',
    'BK': 'Bookkeeping (Uhasibu)',
    'B/K': 'Bookkeeping (Uhasibu)',
    'LIT ENG': 'Literature in English',
    'LIT': 'Literature in English',
    'ADD MATH': 'Additional Mathematics',
    'AGRIC': 'Agricultural Science',
    'ACCTS': 'Accounting (Uhasibu)',
    'B/KEEP': 'Bookkeeping (Uhasibu)'
  };

  while ((subMatch = subjectRegex.exec(candidateRow)) !== null) {
    const rawSub = subMatch[1].trim().toUpperCase();
    const grade = subMatch[2].trim().toUpperCase();
    const subClean = rawSub.replace(/^[^A-Z0-9\/]+|[^A-Z0-9\/]+$/g, '').trim();
    
    if (subClean && subClean.length >= 2 && subClean.length <= 15) {
      if (['DIV', 'DIVISION', 'POINTS', 'PTS', 'PNT', schoolCode].includes(subClean)) {
        continue;
      }
      
      const fullSubjectName = subjectNameMap[subClean] || subClean;
      let score = 50;
      if (grade === 'A') score = 85;
      else if (grade === 'B') score = 75;
      else if (grade === 'C') score = 60;
      else if (grade === 'D') score = 45;
      else if (grade === 'E') score = 35;
      else if (grade === 'F') score = 20;

      subjects.push({
        subject: fullSubjectName,
        grade: grade,
        score: score
      });
    }
  }

  if (subjects.length === 0) {
    const alternateSubjectRegex = /\b(CIV|HIST|GEO|KISW|ENGL|PHY|CHEM|BIOL|B\/MATH|MATH|BMT|COMM|B\/KEEPING)\s+([A-F])\b/gi;
    while ((subMatch = alternateSubjectRegex.exec(candidateRow)) !== null) {
      const rawSub = subMatch[1].trim().toUpperCase();
      const grade = subMatch[2].trim().toUpperCase();
      const fullSubjectName = subjectNameMap[rawSub] || rawSub;
      
      let score = 50;
      if (grade === 'A') score = 85;
      else if (grade === 'B') score = 75;
      else if (grade === 'C') score = 60;
      else if (grade === 'D') score = 45;
      else if (grade === 'E') score = 35;
      else if (grade === 'F') score = 20;

      subjects.push({
        subject: fullSubjectName,
        grade: grade,
        score: score
      });
    }
  }

  const gpa = pointsStr ? parseInt(pointsStr, 10) : 0;

  return {
    studentName,
    candidateCode: `${schoolCode}/${candidateNum}/${year}`,
    examType,
    level,
    year,
    division,
    gpa,
    schoolName,
    sourceUrl,
    subjects
  };
}

// Scrape live NECTA / Maktaba Tetea web pages
async function scrapeNectaResults(schoolCode: string, candidateNum: string, year: number): Promise<any> {
  const schoolLower = schoolCode.toLowerCase();
  
  // Define possible exams to query
  const examPaths = [
    {
      type: 'CSEE',
      level: 'Kidato cha Nne',
      urls: [
        `https://maktaba.tetea.org/exam-results/CSEE${year}/${schoolLower}.htm`,
        `https://maktaba.tetea.org/exam-results/CSEE${year}/${schoolLower}.html`,
        `https://matokeo.necta.go.tz/csee${year}/results/${schoolLower}.htm`
      ]
    },
    {
      type: 'ACSEE',
      level: 'Kidato cha Sita',
      urls: [
        `https://maktaba.tetea.org/exam-results/ACSEE${year}/${schoolLower}.htm`,
        `https://maktaba.tetea.org/exam-results/ACSEE${year}/${schoolLower}.html`,
        `https://matokeo.necta.go.tz/acsee${year}/results/${schoolLower}.htm`
      ]
    },
    {
      type: 'FTNA',
      level: 'Kidato cha Pili',
      urls: [
        `https://maktaba.tetea.org/exam-results/FTNA${year}/${schoolLower}.htm`,
        `https://maktaba.tetea.org/exam-results/FTNA${year}/${schoolLower}.html`,
        `https://matokeo.necta.go.tz/ftna${year}/results/${schoolLower}.htm`
      ]
    },
    {
      type: 'DSEE',
      level: 'Diploma',
      urls: [
        `https://maktaba.tetea.org/exam-results/DSEE${year}/${schoolLower}.htm`,
        `https://maktaba.tetea.org/exam-results/DSEE${year}/${schoolLower}.html`,
        `https://matokeo.necta.go.tz/dsee${year}/results/${schoolLower}.htm`
      ]
    }
  ];

  for (const exam of examPaths) {
    for (const url of exam.urls) {
      try {
        console.log(`[SCRAPER] Querying url: ${url}`);
        const response = await fetch(url, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
          }
        });

        if (response.ok) {
          const html = await response.text();
          const parsed = parseHtmlForCandidate(html, schoolCode, candidateNum, exam.type, exam.level, year, url);
          if (parsed && parsed.subjects.length > 0) {
            console.log(`[SCRAPER] Successfully scraped candidate results from: ${url}`);
            return parsed;
          }
        }
      } catch (e: any) {
        console.warn(`[SCRAPER] Failed query for ${url}:`, e.message || e);
      }
    }
  }

  return null;
}

app.post('/api/check-necta', async (req, res) => {
  try {
    const { candidateCode } = req.body;
    if (!candidateCode) {
      return res.status(400).json({ error: 'Nambari ya mtihani (Candidate Code) inahitajika.' });
    }

    const code = candidateCode.trim().toUpperCase();

    // 1. Try to live parse the candidate index number and scrape NECTA/Maktaba Tetea direct school pages
    // Regex matches S0101/0001/2023 or S0101.0001.23 or S0101-0001-2023 or S0101/0001
    const indexRegex = /([SPEA-Z]\d{3,4})[\/\-\.\s]+(\d{4})(?:[\/\-\.\s]+(\d{2,4}))?/i;
    const match = code.match(indexRegex);

    if (match) {
      const schoolCode = match[1].toUpperCase();
      const candidateNum = match[2];
      let parsedYear = 2024; // default
      
      if (match[3]) {
        const yStr = match[3];
        parsedYear = parseInt(yStr, 10);
        if (yStr.length === 2) {
          parsedYear = 2000 + parsedYear;
        }
      }

      // If user specified a year, we check that year first. Otherwise, search several recent years.
      const yearsToTry = match[3] ? [parsedYear] : [2024, 2023, 2022, 2021, 2025];
      
      console.log(`[NECTA SCRAPER] Parsed school: ${schoolCode}, number: ${candidateNum}, years to try: ${yearsToTry}`);
      
      for (const y of yearsToTry) {
        const scrapedData = await scrapeNectaResults(schoolCode, candidateNum, y);
        if (scrapedData) {
          return res.json(scrapedData);
        }
      }
    }

    // 2. Fallback to Gemini Google Search Grounding if direct page scraping didn't yield results
    const key = process.env.GEMINI_API_KEY;
    const isApiKeyMissing = !key || key === 'MY_GEMINI_API_KEY' || key.trim() === '';

    const prompt = `Tafuta matokeo ya mtihani rasmi ya NECTA Tanzania kwa namba ya mtihani: ${code}.
Hii ni namba ya mtihani ya mwanafunzi (candidate code).
Kama mwaka haupo kwenye namba hiyo, jaribu kutafuta matokeo ya miaka ya karibuni kama 2024 au 2023.
Tumia utafutaji wa Google (Google Search) kupata matokeo halisi ya mwanafunzi huyu kutoka tovuti rasmi ya NECTA (necta.go.tz) au vyanzo vingine vilivyothibitishwa vinavyoweka matokeo ya NECTA (kama vile matokeo.necta.go.tz au blogu za matokeo au magazeti ya mtandaoni).

Tafadhali rudisha matokeo kwa lugha ya Kiswahili fasaha katika muundo wa JSON ufuatao:
{
  "studentName": "Jina kamili la mwanafunzi au mfaulu (kwa herufi kubwa, mfano: 'ALEX JOHN PETER', kama halipatikani weka 'Mwanafunzi')",
  "candidateCode": "Namba ya mtihani iliyoombwa (mfano: S0101/0001/2023)",
  "examType": "CSEE au ACSEE au FTSEE au PSLE",
  "level": "Kidato cha Nne au Kidato cha Sita au Kidato cha Pili au Darasa la Saba",
  "year": 2023,
  "division": "Daraja la ufaulu (mfano: Division I, Division II, Division III, Division IV, Division 0, au Daraja A/B/C/D kwa shule za msingi)",
  "gpa": 1.5,
  "schoolName": "Jina la shule au kituo cha mtihani (mfano: SEMINARI YA MAU, kama halipatikani weka 'Shule ya Sekondari')",
  "sourceUrl": "URL rasmi ya ukurasa uliopata matokeo haya",
  "subjects": [
    {
      "subject": "Jina la somo kwa Kiswahili au Kiingereza (Civics, History, Geography, Kiswahili, English Language, Physics, Chemistry, Biology, Basic Mathematics, nk.)",
      "grade": "Daraja la somo (A, B, C, D, E, F)",
      "score": 85
    }
  ]
}`;

    let response;
    let fallbackUsed = false;

    if (!isApiKeyMissing) {
      try {
        response = await callGeminiWithRetry(() => getGeminiClient().models.generateContent({
          model: 'gemini-3.5-flash',
          contents: prompt,
          config: {
            tools: [{ googleSearch: {} }],
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              description: "Taarifa kamili ya matokeo ya mtihani ya NECTA ya mwanafunzi",
              properties: {
                studentName: { type: Type.STRING },
                candidateCode: { type: Type.STRING },
                examType: { type: Type.STRING },
                level: { type: Type.STRING },
                year: { type: Type.INTEGER },
                division: { type: Type.STRING },
                gpa: { type: Type.NUMBER },
                schoolName: { type: Type.STRING },
                sourceUrl: { type: Type.STRING },
                subjects: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      subject: { type: Type.STRING },
                      grade: { type: Type.STRING },
                      score: { type: Type.INTEGER }
                    },
                    required: ["subject", "grade", "score"]
                  }
                }
              },
              required: ["studentName", "candidateCode", "examType", "level", "year", "division", "gpa", "subjects"]
            }
          }
        }));
      } catch (geminiError: any) {
        console.warn('Gemini NECTA lookup with search grounding failed:', geminiError.message || geminiError);
        fallbackUsed = true;
      }
    } else {
      fallbackUsed = true;
    }

    if (fallbackUsed || !response || !response.text) {
      return res.status(404).json({
        error: `Matokeo rasmi ya namba ${code} hayakupatikana moja kwa moja kwa sasa. Tafadhali hakiki namba yako au tembelea tovuti rasmi ya NECTA (https://matokeo.necta.go.tz/).`,
        officialPortalUrl: 'https://matokeo.necta.go.tz/'
      });
    }

    const text = response.text || '{}';
    let resultData;
    try {
      resultData = JSON.parse(text);
    } catch (e) {
      console.error('Failed to parse Gemini NECTA JSON:', text);
      const match = text.match(/\{[\s\S]*\}/);
      if (match) {
        resultData = JSON.parse(match[0]);
      } else {
        throw new Error('Haiwezekani kusoma jibu la matokeo kutoka kwa AI.');
      }
    }

    res.json(resultData);
  } catch (error: any) {
    console.error('Check NECTA API Error:', error);
    res.status(500).json({ error: error.message || 'Shida ilitokea wakati wa kukagua matokeo.' });
  }
});

app.post('/api/chat', async (req, res) => {
  try {
    const { system, messages } = req.body;

    // Check which server-side AI provider key is configured
    const { geminiKey, groqKey } = getResolvedAiKeys();
    const hasGemini = Boolean(geminiKey);
    const hasGroq = Boolean(groqKey);
    
    if (!hasGemini && !hasGroq) {
      return res.status(503).json({
        error: 'AI Unavailable',
        code: 'AI_NOT_CONFIGURED',
        message: 'Samahani! Huduma ya Lupanulla AI haijawashwa kwa sasa. Tafadhali wasiliana na msimamizi wa mfumo au jaribu tena baadaye.'
      });
    }

    if (!hasGemini && hasGroq) {
      const reply = await callGroqChat(
        system || 'Wewe ni msaidizi wa masomo Tanzania wa Lupanulla Elimu Hub.',
        Array.isArray(messages) ? messages : [],
        undefined,
        groqKey || undefined
      );
      return res.json({ reply });
    }

    const rawContents = messages.map((m: any) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content && m.content.trim() !== "" ? m.content : "Habari" }]
    }));

    // Ensure strictly alternating roles (user, model, user, model...) and no adjacent matching roles
    const contents: any[] = [];
    rawContents.forEach((msg: any) => {
      if (contents.length > 0 && contents[contents.length - 1].role === msg.role) {
        // Merge parts of consecutive same role
        contents[contents.length - 1].parts.push(...msg.parts);
      } else {
        contents.push(msg);
      }
    });

    // Ensure the conversation starts with user role as expected by Gemini
    while (contents.length > 0 && contents[0].role === 'model') {
      contents.shift();
    }

    // In case we ended up with an empty array after dropping model-first messages, ensure we have at least one user part
    if (contents.length === 0) {
      contents.push({ role: 'user', parts: [{ text: "Habari" }] });
    }

    // Use gemini-3.5-flash for general multi-turn chat with fallback to gemini-3.1-flash-lite, then Groq
    const geminiClient = getGeminiClient();
    let response;
    try {
      response = await callGeminiWithRetry(() => geminiClient.models.generateContent({
        model: 'gemini-3.5-flash',
        contents: contents,
        config: {
          systemInstruction: system,
          temperature: 0.7,
        }
      }));
    } catch (primaryError: any) {
      console.warn('Primary chat model gemini-3.5-flash failed, falling back to gemini-3.1-flash-lite:', primaryError.message || primaryError);
      try {
        response = await callGeminiWithRetry(() => geminiClient.models.generateContent({
          model: 'gemini-3.1-flash-lite',
          contents: contents,
          config: {
            systemInstruction: system,
            temperature: 0.7,
          }
        }));
      } catch (geminiErr) {
        if (hasGroq) {
          const groqReply = await callGroqChat(
            system || 'Wewe ni msaidizi wa masomo Tanzania wa Lupanulla Elimu Hub.',
            Array.isArray(messages) ? messages : [],
            undefined,
            groqKey || undefined
          );
          return res.json({ reply: groqReply });
        }
        throw geminiErr;
      }
    }

    res.json({ reply: response.text || '' });
  } catch (error: any) {
    console.error('Gemini API Error:', error);
    const errStr = String(error.message || error);
    const isHighDemand = error.status === 503 || errStr.includes('503') || errStr.includes('high demand') || errStr.includes('UNAVAILABLE');
    
    const isAuthError = 
      error.status === 401 ||
      error.status === 403 ||
      error.status === 400 ||
      errStr.includes('ACCESS_TOKEN_TYPE_UNSUPPORTED') ||
      errStr.includes('UNAUTHENTICATED') ||
      errStr.includes('API_KEY_INVALID') ||
      errStr.includes('API key') ||
      errStr.includes('credentials') ||
      errStr.includes('PERMISSION_DENIED');

    let friendlyMessage = '';
    if (isAuthError) {
      friendlyMessage = 'Samahani! Huduma ya Lupanulla AI haipatikani kwa sasa kutokana na hitilafu ya usanidi wa seva. Tafadhali wasiliana na msimamizi wa mfumo.';
    } else if (isHighDemand) {
      friendlyMessage = 'Mfumo wa AI kwa sasa una shughuli nyingi sana. Tafadhali subiri kidogo kisha ubonyeze tena.';
    } else {
      friendlyMessage = errStr;
    }

    const reason = error?.provider === 'groq'
      ? 'GROQ_AUTH_FAILED'
      : errStr.includes('ACCESS_TOKEN_TYPE_UNSUPPORTED')
      ? 'GEMINI_INVALID_TOKEN_TYPE'
      : isAuthError
      ? 'AI_AUTH_FAILED'
      : isHighDemand
      ? 'AI_RATE_LIMITED'
      : 'AI_ERROR';

    res.status(isAuthError ? 401 : (isHighDemand ? 503 : 500)).json({ 
      error: 'Failed to process AI request',
      code: reason,
      message: friendlyMessage 
    });
  }
});

// ============================================================================
// YOUTUBE METADATA EXTRACTION ENDPOINT (CORS-FREE SERVER PROXY)
// ============================================================================
function extractStrictYouTubeId(input: string): string | null {
  const trimmed = (input || '').trim();
  if (!trimmed) return null;
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
    return trimmed;
  }
  try {
    const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(withProto);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    if (host === 'youtu.be') {
      const seg = parsed.pathname.split('/').filter(Boolean)[0];
      if (seg && /^[a-zA-Z0-9_-]{11}$/.test(seg)) return seg;
    }
    if (
      host === 'youtube.com' ||
      host === 'm.youtube.com' ||
      host === 'music.youtube.com' ||
      host === 'youtube-nocookie.com'
    ) {
      const vParam = parsed.searchParams.get('v');
      if (vParam && /^[a-zA-Z0-9_-]{11}$/.test(vParam)) return vParam;
      const parts = parsed.pathname.split('/').filter(Boolean);
      if (parts.length >= 2 && ['shorts', 'live', 'embed', 'v'].includes(parts[0])) {
        if (/^[a-zA-Z0-9_-]{11}$/.test(parts[1])) return parts[1];
      }
    }
  } catch {
    // Fall back to regex below
  }
  const match = trimmed.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|live\/|embed\/|v\/))([a-zA-Z0-9_-]{11})/);
  return match?.[1] || null;
}

function formatVideoDurationSeconds(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) return '';
  const sec = Math.floor(totalSeconds);
  const hours = Math.floor(sec / 3600);
  const minutes = Math.floor((sec % 3600) / 60);
  const seconds = sec % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)));
}

function decodeJsonEscapedField(raw: string): string {
  try {
    return JSON.parse(`"${raw}"`);
  } catch {
    return raw
      .replace(/\\n/g, '\n')
      .replace(/\\"/g, '"')
      .replace(/\\\\/g, '\\');
  }
}

app.get('/api/youtube-metadata', async (req, res) => {
  const rawUrl = String(req.query.url || req.query.v || '').trim();
  const ytId = extractStrictYouTubeId(rawUrl);

  if (!ytId) {
    return res.status(400).json({
      success: false,
      error: 'Kiungo cha YouTube si sahihi.'
    });
  }

  const canonicalWatchUrl = `https://www.youtube.com/watch?v=${ytId}`;
  const defaultThumbnail = `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`;

  let title = '';
  let author = '';
  let duration = '';
  let description = '';
  let thumbnailUrl = defaultThumbnail;

  const fetchWithTimeout = async (url: string, headers: Record<string, string>, ms = 6000) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), ms);
    try {
      return await fetch(url, { signal: controller.signal, headers });
    } finally {
      clearTimeout(timer);
    }
  };

  try {
    const [oembedResult, watchResult] = await Promise.allSettled([
      fetchWithTimeout(
        `https://www.youtube.com/oembed?url=${encodeURIComponent(canonicalWatchUrl)}&format=json`,
        { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0' },
        5500
      ).then(async (r) => (r.ok ? r.json() : null)),
      fetchWithTimeout(
        `${canonicalWatchUrl}&hl=en`,
        {
          Accept: 'text/html,application/xhtml+xml',
          'Accept-Language': 'en-US,en;q=0.9',
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36'
        },
        6500
      ).then(async (r) => (r.ok ? r.text() : ''))
    ]);

    if (oembedResult.status === 'fulfilled' && oembedResult.value) {
      const oe = oembedResult.value;
      if (typeof oe.title === 'string' && oe.title.trim()) title = oe.title.trim();
      if (typeof oe.author_name === 'string' && oe.author_name.trim()) author = oe.author_name.trim();
      if (typeof oe.thumbnail_url === 'string' && oe.thumbnail_url.trim()) thumbnailUrl = oe.thumbnail_url.trim();
    }

    if (watchResult.status === 'fulfilled' && watchResult.value) {
      const html = watchResult.value;

      if (!title) {
        const ogTitleMatch = html.match(/<meta\s+(?:property|name)="og:title"\s+content="([^"]+)"/i) ||
          html.match(/<meta\s+name="title"\s+content="([^"]+)"/i);
        if (ogTitleMatch?.[1]) {
          title = decodeHtmlEntities(ogTitleMatch[1]).trim();
        } else {
          const jsonTitleMatch = html.match(/"videoDetails":\{[\s\S]*?"title":"((?:\\.|[^"\\])*)"/);
          if (jsonTitleMatch?.[1]) {
            title = decodeJsonEscapedField(jsonTitleMatch[1]).trim();
          }
        }
      }

      if (!author) {
        const channelMatch =
          html.match(/"ownerChannelName":"((?:\\.|[^"\\])*)"/) ||
          html.match(/"author":"((?:\\.|[^"\\])*)"/) ||
          html.match(/<link\s+itemprop="name"\s+content="([^"]+)"/i);
        if (channelMatch?.[1]) {
          author = decodeHtmlEntities(decodeJsonEscapedField(channelMatch[1])).trim();
        }
      }

      const lengthMatch = html.match(/"lengthSeconds":"(\d+)"/);
      if (lengthMatch?.[1]) {
        duration = formatVideoDurationSeconds(Number(lengthMatch[1]));
      } else {
        const approxMatch = html.match(/"approxDurationMs":"(\d+)"/);
        if (approxMatch?.[1]) {
          duration = formatVideoDurationSeconds(Math.round(Number(approxMatch[1]) / 1000));
        }
      }

      const shortDescMatch = html.match(/"shortDescription":"((?:\\.|[^"\\])*)"/);
      if (shortDescMatch?.[1]) {
        description = decodeJsonEscapedField(shortDescMatch[1]).trim().slice(0, 1200);
      } else {
        const metaDescMatch = html.match(/<meta\s+name="description"\s+content="([^"]+)"/i);
        if (metaDescMatch?.[1]) {
          description = decodeHtmlEntities(metaDescMatch[1]).trim().slice(0, 1200);
        }
      }
    }

    // Secondary oEmbed fallback if YouTube blocked both direct calls
    if (!title) {
      try {
        const noembedRes = await fetchWithTimeout(
          `https://noembed.com/embed?url=${encodeURIComponent(canonicalWatchUrl)}`,
          { Accept: 'application/json' },
          5000
        );
        if (noembedRes.ok) {
          const ne = await noembedRes.json();
          if (typeof ne.title === 'string' && ne.title.trim()) title = ne.title.trim();
          if (!author && typeof ne.author_name === 'string' && ne.author_name.trim()) author = ne.author_name.trim();
          if (typeof ne.thumbnail_url === 'string' && ne.thumbnail_url.trim()) thumbnailUrl = ne.thumbnail_url.trim();
        }
      } catch {
        // ignore fallback error
      }
    }

    return res.json({
      success: true,
      youtubeId: ytId,
      title,
      author,
      duration,
      description,
      thumbnailUrl
    });
  } catch (err: any) {
    console.warn('YouTube metadata endpoint warning:', err?.message || err);
    return res.json({
      success: true,
      youtubeId: ytId,
      title,
      author,
      duration,
      description,
      thumbnailUrl
    });
  }
});

// ============================================================================
// PDF VERBATIM EXCERPT EXTRACTION ENDPOINT
// ============================================================================
function isSafePublicHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.startsWith('127.') ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
      host.endsWith('.local') ||
      host.endsWith('.internal')
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function resolveRemotePdfUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  const driveIdMatch =
    trimmed.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/i) ||
    trimmed.match(/drive\.google\.com\/open\?[^#]*id=([a-zA-Z0-9_-]+)/i) ||
    trimmed.match(/drive\.google\.com\/uc\?[^#]*id=([a-zA-Z0-9_-]+)/i);
  if (driveIdMatch?.[1]) {
    return `https://drive.google.com/uc?export=download&id=${driveIdMatch[1]}`;
  }
  return trimmed;
}

function normalizeVerbatimPdfText(raw: string): string {
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

async function extractPdfExcerptFromBytesNode(
  bytes: Uint8Array,
  maxChars = 480
): Promise<{ excerpt: string; pageCount: number; hasSelectableText: boolean }> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  let loadingTask: any = null;
  let pdfDoc: any = null;
  try {
    loadingTask = pdfjs.getDocument({
      data: bytes,
      verbosity: 0,
      disableFontFace: true,
    });
    pdfDoc = await loadingTask.promise;
    const pageCount = Number(pdfDoc?.numPages || 0);
    const pagesToRead = Math.min(pageCount, 3);
    const pageTexts: string[] = [];
    let collectedLength = 0;

    for (let pageNum = 1; pageNum <= pagesToRead; pageNum++) {
      const page = await pdfDoc.getPage(pageNum);
      const content = await page.getTextContent();
      const lines: string[] = [];
      let currentLine = '';
      let lastY: number | null = null;

      for (const item of content.items as any[]) {
        if (!item || typeof item.str !== 'string') continue;
        const piece = item.str;
        const currentY = Array.isArray(item.transform) ? Number(item.transform[5]) : null;

        if (lastY !== null && currentY !== null && Math.abs(currentY - lastY) > 4) {
          if (currentLine.trim()) lines.push(currentLine.trim());
          currentLine = piece;
        } else {
          if (currentLine && piece && !currentLine.endsWith(' ') && !piece.startsWith(' ')) {
            currentLine += ' ';
          }
          currentLine += piece;
        }

        if (item.hasEOL) {
          if (currentLine.trim()) lines.push(currentLine.trim());
          currentLine = '';
          lastY = null;
        } else if (currentY !== null) {
          lastY = currentY;
        }
      }

      if (currentLine.trim()) lines.push(currentLine.trim());

      const pageText = normalizeVerbatimPdfText(lines.join('\n'));
      if (pageText) {
        pageTexts.push(pageText);
        collectedLength += pageText.length;
      }
      if (collectedLength >= maxChars + 80) break;
    }

    const combined = normalizeVerbatimPdfText(pageTexts.join('\n'));
    let excerpt = combined;
    if (combined.length > maxChars) {
      const sliced = combined.slice(0, maxChars);
      const lastSpace = Math.max(sliced.lastIndexOf(' '), sliced.lastIndexOf('\n'));
      excerpt = lastSpace > Math.floor(maxChars * 0.6) ? sliced.slice(0, lastSpace).trim() : sliced.trim();
    }

    return {
      excerpt,
      pageCount,
      hasSelectableText: excerpt.length > 0,
    };
  } finally {
    try {
      if (pdfDoc && typeof pdfDoc.destroy === 'function') {
        await pdfDoc.destroy();
      } else if (loadingTask && typeof loadingTask.destroy === 'function') {
        await loadingTask.destroy();
      }
    } catch {
      // ignore cleanup errors
    }
  }
}

app.post('/api/pdf/extract-excerpt', async (req, res) => {
  try {
    const rawUrl = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
    const maxChars = Math.min(900, Math.max(120, Number(req.body?.maxChars) || 480));
    if (!rawUrl || !isSafePublicHttpUrl(rawUrl)) {
      return res.status(400).json({ error: 'Invalid PDF URL', excerpt: '', pageCount: 0, hasSelectableText: false });
    }

    const targetUrl = resolveRemotePdfUrl(rawUrl);
    if (!isSafePublicHttpUrl(targetUrl)) {
      return res.status(400).json({ error: 'Blocked PDF URL', excerpt: '', pageCount: 0, hasSelectableText: false });
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    let response: Response;
    try {
      response = await fetch(targetUrl, {
        signal: controller.signal,
        redirect: 'follow',
        headers: { 'User-Agent': 'Lupanulla-PDF-Reader/1.0' },
      });
    } finally {
      clearTimeout(timeout);
    }

    if (!response.ok) {
      return res.json({ excerpt: '', pageCount: 0, hasSelectableText: false });
    }

    const contentLength = Number(response.headers.get('content-length') || 0);
    if (contentLength > 18 * 1024 * 1024) {
      return res.json({ excerpt: '', pageCount: 0, hasSelectableText: false });
    }

    const arrayBuffer = await response.arrayBuffer();
    if (arrayBuffer.byteLength > 18 * 1024 * 1024 || arrayBuffer.byteLength < 8) {
      return res.json({ excerpt: '', pageCount: 0, hasSelectableText: false });
    }

    const bytes = new Uint8Array(arrayBuffer);
    const header = String.fromCharCode(...bytes.slice(0, 5));
    if (header !== '%PDF-') {
      return res.json({ excerpt: '', pageCount: 0, hasSelectableText: false });
    }

    const result = await extractPdfExcerptFromBytesNode(bytes, maxChars);
    return res.json(result);
  } catch (err: any) {
    console.warn('PDF excerpt endpoint error:', err?.message || err);
    return res.json({ excerpt: '', pageCount: 0, hasSelectableText: false });
  }
});

// ============================================================================
// DYNAMIC AUTO-UPDATING SITEMAP.XML
// ============================================================================
async function serveDynamicSitemap(req: express.Request, res: express.Response) {
  try {
    const rawHost =
      (req.headers['x-forwarded-host'] as string) ||
      req.get('host') ||
      '';
    const host = rawHost.split(',')[0].trim().toLowerCase();
    const baseUrl =
      process.env.CANONICAL_SITE_URL ||
      (host.includes('lupanulla.co.tz') ? `https://${host}` : 'https://www.lupanulla.co.tz');

    const xml = await generateDynamicSitemapXml(baseUrl, readFirebaseAppletConfig());

    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
    res.setHeader('CDN-Cache-Control', 'max-age=0, must-revalidate');
    res.setHeader('Vercel-CDN-Cache-Control', 'max-age=0, must-revalidate');
    return res.send(xml);
  } catch (err) {
    console.error('Dynamic sitemap error:', err);
    return res.status(500).type('text/plain').send('Unable to generate sitemap.xml');
  }
}

app.post('/api/sitemap/refresh', (_req, res) => {
  res.json({ ok: true, refreshedAt: new Date().toISOString() });
});

app.get('/api/sitemap', serveDynamicSitemap);
app.get('/sitemap.xml', serveDynamicSitemap);

// ============================================================================
// CSV BULK IMPORT & GOOGLE DRIVE FOLDER SYNC (SECURE SERVER-SIDE PROCESSING)
// ============================================================================
const csvUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 }, // 25 MB max CSV
  fileFilter: (_req, file, cb) => {
    const ok =
      file.originalname.toLowerCase().endsWith('.csv') ||
      file.mimetype === 'text/csv' ||
      file.mimetype === 'text/plain' ||
      file.mimetype === 'application/vnd.ms-excel';
    cb(null, ok);
  },
});

const AUTHORIZED_ADMIN_EMAILS = new Set([
  'lupanulla.co.tz@gmail.com',
  'tumainifundtrustfoundation@gmail.com',
]);

async function verifyAuthenticatedRequestUser(
  req: express.Request
): Promise<{ uid: string; email: string; displayName: string } | null> {
  const authHeader = String(req.headers.authorization || '').trim();
  const idToken = authHeader.toLowerCase().startsWith('bearer ')
    ? authHeader.slice(7).trim()
    : '';
  if (!idToken) return null;

  const fbConfig = readFirebaseAppletConfig();
  const apiKey = fbConfig.apiKey || process.env.FIREBASE_API_KEY || '';
  if (!apiKey) return null;

  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      users?: Array<{ localId?: string; email?: string; displayName?: string; emailVerified?: boolean }>;
    };
    const u = data.users?.[0];
    if (!u?.localId || !u.email) return null;
    // Require email verified admin or allowlisted owner account
    if (u.emailVerified === false && !AUTHORIZED_ADMIN_EMAILS.has(u.email.toLowerCase())) {
      return null;
    }
    return {
      uid: u.localId,
      email: u.email,
      displayName: u.displayName || u.email,
    };
  } catch {
    return null;
  }
}

function getDriveBearerClient(req: express.Request) {
  const authHeader = String(req.headers.authorization || '').trim();
  const headerToken = authHeader.toLowerCase().startsWith('bearer ')
    ? authHeader.slice(7).trim()
    : String(req.headers['x-oauth-token'] || '').trim();
  if (!headerToken) return null;

  const oauth2Client = new google.auth.OAuth2();
  oauth2Client.setCredentials({ access_token: headerToken });
  return oauth2Client;
}

// 1. Parse uploaded CSV file and return actual headers, auto-mapping, row count & preview
app.post('/api/bulk-import/parse-csv', csvUpload.single('file'), async (req, res) => {
  try {
    const caller = await verifyAuthenticatedRequestUser(req);
    if (!caller) {
      return res.status(401).json({ error: 'Authentication required. Please sign in to import CSV files.' });
    }

    let csvText = '';
    if (req.file?.buffer) {
      csvText = req.file.buffer.toString('utf8');
    } else if (typeof req.body?.csvText === 'string') {
      csvText = req.body.csvText;
    }

    if (!csvText.trim()) {
      return res.status(400).json({ error: 'No CSV content received. Please upload a valid .csv file.' });
    }

    const parsed = parseCsvRecords(csvText);
    if (parsed.headers.length === 0) {
      return res.status(400).json({ error: 'Could not detect any CSV headers in the uploaded file.' });
    }

    const suggestedMapping = autoMapCsvHeaders(parsed.headers);
    return res.json({
      success: true,
      fileName: req.file?.originalname || 'catalog.csv',
      delimiter: parsed.delimiter,
      headers: parsed.headers,
      suggestedMapping,
      totalRows: parsed.totalRows,
      previewRows: parsed.rows.slice(0, 25),
    });
  } catch (err: any) {
    console.error('CSV parse error:', err?.message || err);
    return res.status(500).json({ error: 'Failed to parse CSV file. Verify UTF-8 encoding and try again.' });
  }
});

// 2. Validate, deduplicate, and SEO-enrich a bounded batch of CSV rows (max 500 per request)
app.post('/api/bulk-import/prepare-batch', async (req, res) => {
  try {
    const caller = await verifyAuthenticatedRequestUser(req);
    if (!caller) {
      return res.status(401).json({ error: 'Authentication required. Please sign in again.' });
    }

    const rows = Array.isArray(req.body?.rows) ? req.body.rows : [];
    if (rows.length === 0) {
      return res.json({ ready: [], skipped: [], errors: [] });
    }
    if (rows.length > 500) {
      return res.status(400).json({ error: 'Batch too large. Maximum 500 rows per request.' });
    }

    const startIndex = Math.max(0, Number(req.body?.startIndex) || 0);
    const mapping = (req.body?.mapping || {}) as CsvColumnMapping;
    const rawDefaults = req.body?.defaults || {};
    const defaults: ImportDefaults = {
      defaultStatus:
        rawDefaults.defaultStatus === 'pending' || rawDefaults.defaultStatus === 'hidden'
          ? rawDefaults.defaultStatus
          : 'approved',
      defaultSourceName: String(rawDefaults.defaultSourceName || 'NECTA / Lupanulla Elimu Hub').slice(0, 200),
      defaultCopyright: String(
        rawDefaults.defaultCopyright || 'Shared for educational purposes. Source attribution retained.'
      ).slice(0, 300),
      uploadedBy: caller.uid,
      uploadedByName: caller.displayName,
      importJobId: typeof rawDefaults.importJobId === 'string' ? rawDefaults.importJobId.slice(0, 128) : undefined,
    };

    const existingList = Array.isArray(req.body?.existing) ? req.body.existing : [];
    const existingIndex = createDuplicateIndex(existingList);
    const seenIds = new Set<string>(Array.isArray(req.body?.batchSeenIds) ? req.body.batchSeenIds : []);
    const seenTitleKeys = new Set<string>(Array.isArray(req.body?.batchSeenTitleKeys) ? req.body.batchSeenTitleKeys : []);

    const ready: Array<{ rowIndex: number; docId: string; driveFileId?: string; doc: any }> = [];
    const skipped: Array<{ rowIndex: number; title?: string; driveFileId?: string; reason: string }> = [];
    const errors: Array<{ rowIndex: number; title?: string; reason: string; rawRow?: Record<string, string> }> = [];
    const now = Date.now();

    rows.forEach((rawRow: Record<string, string>, offset: number) => {
      const outcome = normalizeCsvRowToDocument(
        rawRow || {},
        startIndex + offset,
        mapping,
        defaults,
        existingIndex,
        seenIds,
        seenTitleKeys,
        now
      );
      if (outcome.status === 'ready' && outcome.doc && outcome.docId) {
        ready.push({
          rowIndex: outcome.rowIndex,
          docId: outcome.docId,
          driveFileId: outcome.driveFileId,
          doc: outcome.doc,
        });
      } else if (outcome.status === 'skipped') {
        skipped.push({
          rowIndex: outcome.rowIndex,
          title: outcome.title,
          driveFileId: outcome.driveFileId,
          reason: outcome.reason || 'Duplicate record skipped.',
        });
      } else {
        errors.push({
          rowIndex: outcome.rowIndex,
          title: outcome.title,
          reason: outcome.reason || 'Invalid row data.',
          rawRow: outcome.rawRow,
        });
      }
    });

    return res.json({
      ready,
      skipped,
      errors,
      seenIdsDelta: Array.from(seenIds).slice(-600),
      seenTitleKeysDelta: Array.from(seenTitleKeys).slice(-600),
    });
  } catch (err: any) {
    console.error('prepare-batch error:', err?.message || err);
    return res.status(500).json({ error: 'Server failed while preparing CSV import batch.' });
  }
});

// 3. Verify read-only access to the target Google Drive folder (never alters permissions)
app.get('/api/drive-sync/folder-info', async (req, res) => {
  const auth = getDriveBearerClient(req);
  if (!auth) {
    return res.status(401).json({ error: 'Google Drive authorization required. Please connect Google Drive first.' });
  }

  const folderId = String(req.query.folderId || DEFAULT_DRIVE_FOLDER_ID).trim();
  if (!isValidDriveFolderId(folderId)) {
    return res.status(400).json({ error: 'Invalid Google Drive Folder ID format.' });
  }

  try {
    const drive = google.drive({ version: 'v3', auth });
    const meta = await drive.files.get({
      fileId: folderId,
      fields: 'id, name, mimeType, modifiedTime, trashed',
      supportsAllDrives: true,
    });

    if (meta.data.trashed) {
      return res.status(404).json({ error: 'This Google Drive folder is in the trash.' });
    }
    if (meta.data.mimeType !== 'application/vnd.google-apps.folder') {
      return res.status(400).json({ error: 'The provided ID does not belong to a Google Drive folder.' });
    }

    return res.json({
      success: true,
      folder: {
        id: meta.data.id,
        name: meta.data.name || 'Root Folder',
        modifiedTime: meta.data.modifiedTime || null,
      },
      readOnly: true,
    });
  } catch (err: any) {
    const status = Number(err?.code || err?.response?.status) || 500;
    console.warn('Drive folder-info warning:', status, err?.message || err);
    return res.status(status === 401 || status === 403 || status === 404 ? status : 500).json({
      error:
        status === 401
          ? 'Google Drive session expired. Please reconnect Google Drive.'
          : status === 403
          ? 'Access denied to this folder. Make sure the connected Google account has viewer access.'
          : status === 404
          ? 'Google Drive folder not found or inaccessible with this account.'
          : 'Unable to inspect Google Drive folder right now.',
    });
  }
});

interface PendingFolderNode {
  id: string;
  path: string;
  pageToken?: string;
}

// 4. Resumable recursive Google Drive folder scanner (strictly read-only, never modifies permissions)
app.post('/api/drive-sync/scan', async (req, res) => {
  const auth = getDriveBearerClient(req);
  if (!auth) {
    return res.status(401).json({ error: 'Google Drive authorization required. Please connect Google Drive first.' });
  }

  const rootFolderId = String(req.body?.folderId || DEFAULT_DRIVE_FOLDER_ID).trim();
  if (!isValidDriveFolderId(rootFolderId)) {
    return res.status(400).json({ error: 'Invalid Google Drive Folder ID format.' });
  }

  const maxPagesPerCall = Math.max(1, Math.min(20, Number(req.body?.maxPagesPerCall) || 8));
  const existingIds = new Set<string>(
    Array.isArray(req.body?.existingFileIds) ? req.body.existingFileIds.map((v: any) => String(v)) : []
  );
  const rawDefaults = req.body?.defaults || {};
  const defaults: ImportDefaults = {
    defaultStatus:
      rawDefaults.defaultStatus === 'pending' || rawDefaults.defaultStatus === 'hidden'
        ? rawDefaults.defaultStatus
        : 'approved',
    defaultSourceName: String(rawDefaults.defaultSourceName || 'NECTA / Google Drive').slice(0, 200),
    defaultCopyright: String(
      rawDefaults.defaultCopyright || 'Shared for educational purposes. Source attribution retained.'
    ).slice(0, 300),
    uploadedBy: String(rawDefaults.uploadedBy || 'drive_sync').slice(0, 128),
    uploadedByName: String(rawDefaults.uploadedByName || 'Admin Drive Sync').slice(0, 200),
    importJobId: typeof rawDefaults.importJobId === 'string' ? rawDefaults.importJobId.slice(0, 128) : undefined,
  };

  let queue: PendingFolderNode[] = [];
  if (Array.isArray(req.body?.pendingFolders) && req.body.pendingFolders.length > 0) {
    queue = req.body.pendingFolders
      .filter((n: any) => n && typeof n.id === 'string' && isValidDriveFolderId(n.id))
      .map((n: any) => ({
        id: n.id,
        path: String(n.path || '').slice(0, 450),
        pageToken: typeof n.pageToken === 'string' && n.pageToken ? n.pageToken : undefined,
      }));
  } else {
    queue = [{ id: rootFolderId, path: '' }];
  }

  const visitedFolderIds = new Set<string>(
    Array.isArray(req.body?.visitedFolderIds) ? req.body.visitedFolderIds.map((v: any) => String(v)) : []
  );

  const discoveredPdfs: DriveFileCandidate[] = [];
  const newDocuments: any[] = [];
  let alreadyCatalogedCount = 0;
  let foldersScannedDelta = 0;
  let pagesProcessed = 0;
  const now = Date.now();

  try {
    const drive = google.drive({ version: 'v3', auth });

    while (queue.length > 0 && pagesProcessed < maxPagesPerCall) {
      const current = queue.shift()!;
      if (!current.pageToken) {
        if (visitedFolderIds.has(current.id)) continue;
        visitedFolderIds.add(current.id);
        foldersScannedDelta++;
      }

      const listRes = await drive.files.list({
        q: `'${current.id}' in parents and trashed = false`,
        pageSize: 200,
        pageToken: current.pageToken,
        fields: 'nextPageToken, files(id, name, mimeType, size, webViewLink, webContentLink, modifiedTime)',
        supportsAllDrives: true,
        includeItemsFromAllDrives: true,
      });

      pagesProcessed++;
      const files = listRes.data.files || [];

      for (const file of files) {
        if (!file.id || !file.name) continue;
        if (file.mimeType === 'application/vnd.google-apps.folder') {
          if (!visitedFolderIds.has(file.id) && isValidDriveFolderId(file.id)) {
            const subPath = current.path ? `${current.path}/${file.name}` : file.name;
            queue.push({ id: file.id, path: subPath.slice(0, 450) });
          }
          continue;
        }

        const isPdf =
          file.mimeType === 'application/pdf' ||
          file.name.toLowerCase().endsWith('.pdf');
        if (!isPdf) continue;

        const candidate: DriveFileCandidate = {
          id: file.id,
          name: file.name,
          mimeType: file.mimeType || 'application/pdf',
          sizeBytes: file.size ? Number(file.size) : undefined,
          folderPath: current.path,
          webViewLink: file.webViewLink || undefined,
          webContentLink: file.webContentLink || undefined,
          modifiedTime: file.modifiedTime || undefined,
        };
        discoveredPdfs.push(candidate);

        if (existingIds.has(file.id)) {
          alreadyCatalogedCount++;
        } else {
          existingIds.add(file.id);
          newDocuments.push(buildDocumentFromDriveFile(candidate, defaults, now));
        }
      }

      if (listRes.data.nextPageToken) {
        queue.unshift({
          id: current.id,
          path: current.path,
          pageToken: listRes.data.nextPageToken,
        });
      }
    }

    return res.json({
      success: true,
      done: queue.length === 0,
      pendingFolders: queue.slice(0, 500),
      visitedFolderIds: Array.from(visitedFolderIds).slice(-2000),
      foldersScannedDelta,
      pdfsFoundCount: discoveredPdfs.length,
      alreadyCatalogedCount,
      newDocuments,
      readOnly: true,
    });
  } catch (err: any) {
    const status = Number(err?.code || err?.response?.status) || 500;
    console.warn('Drive scan warning:', status, err?.message || err);
    return res.status(status === 401 || status === 403 || status === 404 ? status : 500).json({
      error:
        status === 401
          ? 'Google Drive session expired. Please reconnect Google Drive and resume.'
          : status === 403
          ? 'Access denied or rate-limited by Google Drive. Please wait a moment and try again.'
          : 'Failed while scanning Google Drive folder.',
    });
  }
});

function resolveCanonicalBaseUrl(req: express.Request): string {
  const rawHost =
    (req.headers['x-forwarded-host'] as string) ||
    req.get('host') ||
    '';
  const host = rawHost.split(',')[0].trim().toLowerCase();
  return (
    process.env.CANONICAL_SITE_URL ||
    (host.includes('lupanulla.co.tz') ? `https://${host}` : CANONICAL_ORIGIN)
  );
}

function isHtmlPageRequest(req: express.Request): boolean {
  if (req.method !== 'GET' && req.method !== 'HEAD') return false;
  const reqPath = req.path || '/';
  if (
    reqPath.startsWith('/api/') ||
    reqPath.startsWith('/@') ||
    reqPath.startsWith('/src/') ||
    reqPath.startsWith('/node_modules/') ||
    reqPath === '/sitemap.xml' ||
    reqPath === '/robots.txt' ||
    reqPath === '/offline.html' ||
    reqPath === '/picker.html'
  ) {
    return false;
  }
  const hasFileExt = /\.[a-z0-9]{1,16}$/i.test(reqPath) && !reqPath.endsWith('.html');
  if (hasFileExt) return false;
  const accept = (req.headers.accept || '*/*').toLowerCase();
  return accept.includes('text/html') || accept.includes('*/*');
}

function getLegacyViewRedirectPath(req: express.Request): string | null {
  if (req.method !== 'GET' && req.method !== 'HEAD') return null;
  const rawView = req.query.view;
  if (typeof rawView !== 'string' || !rawView.trim()) return null;

  // Never interrupt Firebase email-link or OAuth callback params
  if (
    typeof req.query.code === 'string' ||
    typeof req.query.oobCode === 'string' ||
    typeof req.query.mode === 'string'
  ) {
    return null;
  }

  const queryIndex = req.originalUrl.indexOf('?');
  const search = queryIndex >= 0 ? req.originalUrl.slice(queryIndex) : '';
  const resolved = resolveRouteFromLocation(req.path || '/', search, '');
  if (!resolved.view || resolved.view === 'not-found') return null;

  const targetHref = getViewHref(
    resolved.view,
    resolved.documentId || resolved.adminTab || undefined
  );
  if (targetHref && targetHref !== req.originalUrl) {
    return targetHref;
  }
  return null;
}

// Setup Vite or static serving based on environment
async function startServer() {
  const fbConfig = readFirebaseAppletConfig();

  if (process.env.NODE_ENV !== 'production') {
    console.log('Starting server in DEVELOPMENT mode...');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });

    app.use(async (req, res, next) => {
      if (!isHtmlPageRequest(req)) {
        return next();
      }
      const redirectTarget = getLegacyViewRedirectPath(req);
      if (redirectTarget) {
        return res.redirect(301, redirectTarget);
      }
      const distIndexFallback = path.join(process.cwd(), 'index.html');
      try {
        const rawTemplate = fs.readFileSync(distIndexFallback, 'utf8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawTemplate);
        const { html, statusCode } = await injectSeoIntoHtml(
          transformed,
          req.originalUrl,
          fbConfig,
          resolveCanonicalBaseUrl(req)
        );
        return res.status(statusCode).set('Content-Type', 'text/html; charset=utf-8').send(html);
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        return next(err);
      }
    });

    app.use(vite.middlewares);
  } else {
    console.log('Starting server in PRODUCTION mode...');
    const distPath = path.join(process.cwd(), 'dist');
    const distIndexPath = path.join(distPath, 'index.html');
    const cachedProdHtml = fs.existsSync(distIndexPath)
      ? fs.readFileSync(distIndexPath, 'utf8')
      : '';

    app.use(
      express.static(distPath, {
        index: false,
        setHeaders: (res, filePath) => {
          if (/[/\\]sw\.js$/i.test(filePath)) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          } else if (/\.(js|css|png|jpg|jpeg|svg|webp|ico|woff2)$/i.test(filePath)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          }
        },
      })
    );
    app.get('*', async (req, res) => {
      const redirectTarget = getLegacyViewRedirectPath(req);
      if (redirectTarget) {
        return res.redirect(301, redirectTarget);
      }
      if (!cachedProdHtml) {
        return res.status(500).send('Application build index.html is missing.');
      }
      try {
        const { html, statusCode } = await injectSeoIntoHtml(
          cachedProdHtml,
          req.originalUrl,
          fbConfig,
          resolveCanonicalBaseUrl(req)
        );
        return res.status(statusCode).set('Content-Type', 'text/html; charset=utf-8').send(html);
      } catch {
        return res.sendFile(distIndexPath);
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer();
