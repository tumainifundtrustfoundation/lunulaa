/**
 * Link & File Auto-Detector Utility for Lupanulla Elimu Hub
 * Automatically extracts document/video title, subject, form level, duration, author, and year
 * from YouTube links, Google Drive links, or file names.
 */

export interface DetectedMetadata {
  title: string;
  documentType: 'Notes' | 'Books' | 'Past Papers';
  category: string; // Subject e.g. Physics, Kiswahili, etc.
  type: string;     // Level/Exam type e.g. Form 4, NECTA, Form 2, A-Level
  year: string;
  description?: string;
  duration?: string;
  youtubeId?: string;
  driveId?: string;
  thumbnailUrl?: string;
  authorName?: string;
  metadataFetched?: boolean;
}

const SUBJECT_KEYWORDS: { [key: string]: string[] } = {
  'Advanced Mathematics': ['advanced mathematics', 'advanced math', 'pure math', 'applied math', 'bam', 'differential equation', 'matrices'],
  'Kiswahili': ['kiswahili', 'swahili', 'fasihi', 'ushairi', 'sarufi', 'ngeli', 'insha'],
  'Physics': ['physics', 'fizikia', 'mechanics', 'thermodynamics', 'optics', 'electromagnetism', 'newton'],
  'Chemistry': ['chemistry', 'kemia', 'organic chemistry', 'inorganic', 'stoichiometry', 'titration', 'electrochemistry'],
  'Biology': ['biology', 'biolojia', 'botany', 'zoology', 'genetics', 'photosynthesis', 'respiration', 'mitosis'],
  'Mathematics': ['mathematics', 'maths', 'math', 'hisabati', 'algebra', 'calculus', 'geometry', 'trigonometry', 'logarithm'],
  'English': ['english', 'grammar', 'literature', 'composition', 'tenses', 'comprehension'],
  'Geography': ['geography', 'jiografia', 'map reading', 'climatology', 'photographs'],
  'History': ['history', 'historia', 'african history', 'colonialism', 'nationalism'],
  'Civics': ['civics', 'uraia', 'constitution', 'governance', 'democracy'],
  'Commerce': ['commerce', 'biashara', 'trade', 'warehousing'],
  'Book-keeping': ['book-keeping', 'book keeping', 'bookkeeping', 'utunzaji hesabu', 'accounting', 'ledger', 'trial balance'],
  'General Studies': ['general studies', 'gs'],
  'Computer Studies': ['computer', 'ict', 'tehama', 'programming']
};

const FORM_LEVEL_KEYWORDS: { [key: string]: string[] } = {
  'Form 1': ['form 1', 'form one', 'form i', 'kidato cha 1', 'kidato cha kwanza', 'f1', 'f.1'],
  'Form 2': ['form 2', 'form two', 'form ii', 'kidato cha 2', 'kidato cha pili', 'ftna', 'f2', 'f.2'],
  'Form 3': ['form 3', 'form three', 'form iii', 'kidato cha 3', 'kidato cha tatu', 'f3', 'f.3'],
  'Form 4': ['form 4', 'form four', 'form iv', 'kidato cha 4', 'kidato cha nne', 'csee', 'f4', 'f.4', 'o-level', 'o level', 'ordinary level'],
  'Form 5': ['form 5', 'form five', 'form v', 'kidato cha 5', 'kidato cha tano', 'f5', 'f.5'],
  'Form 6': ['form 6', 'form six', 'form vi', 'kidato cha 6', 'kidato cha sita', 'acsee', 'f6', 'f.6', 'a-level', 'a level', 'advanced level'],
  'University': ['university', 'chuo kikuu', 'undergraduate', 'bachelor', 'diploma'],
  'Primary': ['std 7', 'std 6', 'std 5', 'std 4', 'standard 7', 'darasa la 7', 'darasa la saba', 'shule ya msingi', 'psle', 'primary']
};

function matchesKeyword(lowerText: string, keyword: string): boolean {
  if (keyword.length <= 3 || /^[a-z0-9.]+$/i.test(keyword)) {
    const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, 'i');
    return regex.test(lowerText);
  }
  return lowerText.includes(keyword);
}

/**
 * Extract YouTube ID from any YouTube URL format (watch, youtu.be, shorts, live, embed, bare ID)
 */
export function extractYouTubeId(url: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();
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

  const regExp = /(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|v\/|u\/\w\/|embed\/|shorts\/|live\/))([a-zA-Z0-9_-]{11})/;
  const match = trimmed.match(regExp);
  return match?.[1] || null;
}

/**
 * Extract Google Drive File ID from shared links
 */
export function extractGoogleDriveId(url: string): string | null {
  if (!url) return null;
  const regD = /\/d\/([a-zA-Z0-9-_]+)/;
  const matchD = url.match(regD);
  if (matchD && matchD[1]) return matchD[1];

  const regId = /[?&]id=([a-zA-Z0-9-_]+)/;
  const matchId = url.match(regId);
  if (matchId && matchId[1]) return matchId[1];

  if (/^[a-zA-Z0-9-_]{20,100}$/.test(url.trim())) {
    return url.trim();
  }
  return null;
}

/**
 * Converts any Google Drive link or ID into proper embed/preview and direct view links
 */
export function formatGoogleDriveUrls(urlOrId: string): { embedUrl: string; directUrl: string; driveId: string | null; isDrive: boolean } {
  if (!urlOrId) {
    return { embedUrl: '', directUrl: '', driveId: null, isDrive: false };
  }
  const id = extractGoogleDriveId(urlOrId);
  if (!id) {
    return {
      embedUrl: urlOrId,
      directUrl: urlOrId,
      driveId: null,
      isDrive: false
    };
  }

  return {
    embedUrl: `https://drive.google.com/file/d/${id}/preview`,
    directUrl: `https://drive.google.com/file/d/${id}/view?usp=sharing`,
    driveId: id,
    isDrive: true
  };
}

/**
 * Converts a Google Drive share link (/file/d/ID/view, open?id=ID, uc?id=ID)
 * into a direct image URL suitable for <img> tags, while leaving Vercel Blob
 * and other standard image URLs unchanged.
 */
export function resolveDirectImageUrl(rawUrl?: string | null): string {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return '';

  // Keep relative local assets intact
  if (trimmed.startsWith('/')) {
    return trimmed;
  }

  const lower = trimmed.toLowerCase();
  if (lower.includes('drive.google.com') || lower.includes('docs.google.com')) {
    if (lower.includes('/thumbnail?')) {
      return trimmed;
    }
    const driveId = extractGoogleDriveId(trimmed);
    if (driveId) {
      return `https://drive.google.com/thumbnail?id=${driveId}&sz=w1200`;
    }
  }

  return trimmed;
}

export interface YouTubeVideoInfo {
  title?: string;
  author?: string;
  duration?: string;
  description?: string;
  thumbnail?: string;
}

/**
 * Fetch YouTube video metadata via CORS-free backend proxy first,
 * falling back to YouTube oEmbed / noembed if needed.
 */
export async function fetchYouTubeVideoInfo(youtubeUrl: string): Promise<YouTubeVideoInfo | null> {
  const ytId = extractYouTubeId(youtubeUrl);
  if (!ytId) return null;

  const fallbackThumb = `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`;
  const canonicalWatch = `https://www.youtube.com/watch?v=${ytId}`;

  // 1. Try local backend proxy (bypasses browser CORS & extracts duration + description)
  if (typeof window !== 'undefined') {
    try {
      const res = await fetch(`/api/youtube-metadata?url=${encodeURIComponent(canonicalWatch)}`);
      if (res.ok) {
        const data = await res.json();
        if (data?.title || data?.author || data?.duration) {
          return {
            title: data.title || undefined,
            author: data.author || undefined,
            duration: data.duration || undefined,
            description: data.description || undefined,
            thumbnail: data.thumbnailUrl || fallbackThumb
          };
        }
      }
    } catch (err) {
      console.warn('Backend YouTube metadata proxy failed, trying direct fallback:', err);
    }
  }

  // 2. Fallback to public YouTube oEmbed endpoint
  try {
    const response = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(canonicalWatch)}&format=json`);
    if (response.ok) {
      const data = await response.json();
      if (data?.title || data?.author_name) {
        return {
          title: data.title || undefined,
          author: data.author_name || undefined,
          thumbnail: data.thumbnail_url || fallbackThumb
        };
      }
    }
  } catch (err) {
    console.warn('Could not fetch YouTube oEmbed info:', err);
  }

  // 3. Fallback to noembed.com
  try {
    const noembedRes = await fetch(`https://noembed.com/embed?url=${encodeURIComponent(canonicalWatch)}`);
    if (noembedRes.ok) {
      const data = await noembedRes.json();
      if (data?.title || data?.author_name) {
        return {
          title: data.title || undefined,
          author: data.author_name || undefined,
          thumbnail: data.thumbnail_url || fallbackThumb
        };
      }
    }
  } catch (err) {
    console.warn('Could not fetch noembed YouTube info:', err);
  }

  return {
    thumbnail: fallbackThumb
  };
}

/**
 * Analyze raw title/URL/description text to determine Subject, Form Level, Document Type, and Year
 */
export function analyzeTextForMetadata(rawText: string): Partial<DetectedMetadata> {
  const lower = rawText.toLowerCase();

  // 1. Clean up title
  let cleanTitle = rawText
    .replace(/\.[a-zA-Z0-9]+$/, '') // remove extension like .pdf
    .replace(/[_-]+/g, ' ')         // replace underscores/dashes with spaces
    .replace(/\s+/g, ' ')           // normalize spaces
    .trim();

  // Capitalize title cleanly
  if (cleanTitle) {
    cleanTitle = cleanTitle.charAt(0).toUpperCase() + cleanTitle.slice(1);
  }

  // 2. Detect Document Type
  let documentType: 'Notes' | 'Books' | 'Past Papers' = 'Notes';
  if (lower.includes('past paper') || lower.includes('necta') || lower.includes('exam') || lower.includes('mtihani') || lower.includes('mock') || lower.includes('paper 1') || lower.includes('paper 2') || lower.includes('csee') || lower.includes('acsee') || lower.includes('ftna')) {
    documentType = 'Past Papers';
  } else if (lower.includes('book') || lower.includes('kitabu') || lower.includes('textbook') || lower.includes('mwongozo') || lower.includes('guide') || lower.includes('syllabus')) {
    documentType = 'Books';
  } else if (lower.includes('notes') || lower.includes('notisi') || lower.includes('summary') || lower.includes('muhtasari')) {
    documentType = 'Notes';
  }

  // 3. Detect Subject / Category
  let category = 'Science & Technology';
  for (const [subject, keywords] of Object.entries(SUBJECT_KEYWORDS)) {
    if (keywords.some(kw => matchesKeyword(lower, kw))) {
      category = subject;
      break;
    }
  }

  // 4. Detect Form Level / Exam Type
  let type = 'Form 4'; // default fallback
  for (const [formLevel, keywords] of Object.entries(FORM_LEVEL_KEYWORDS)) {
    if (keywords.some(kw => matchesKeyword(lower, kw))) {
      type = formLevel;
      break;
    }
  }
  if (lower.includes('necta') && !type.includes('NECTA')) {
    type = `${type} NECTA`;
  }

  // 5. Detect 4-digit Year (e.g. 2024, 2023, 2022...)
  let year = new Date().getFullYear().toString();
  const yearMatch = rawText.match(/\b(19[9][0-9]|20[0-3][0-9])\b/);
  if (yearMatch) {
    year = yearMatch[1];
  }

  return {
    title: cleanTitle,
    documentType,
    category,
    type,
    year
  };
}

/**
 * Main Auto-Detection function for Google Drive or YouTube links or raw filenames
 */
export async function autoDetectLinkMetadata(inputUrlOrName: string): Promise<DetectedMetadata> {
  const trimmed = (inputUrlOrName || '').trim();
  const ytId = extractYouTubeId(trimmed);
  const driveId = extractGoogleDriveId(trimmed);
  const isBlobUrl = /blob\.vercel-storage\.com/i.test(trimmed);
  const isHttpUrl = /^https?:\/\//i.test(trimmed);

  let rawTitle = trimmed;
  let thumbnailUrl: string | undefined;
  let authorName: string | undefined;
  let duration: string | undefined;
  let ytInfo: YouTubeVideoInfo | null = null;
  let metadataFetched = false;

  if (ytId) {
    ytInfo = await fetchYouTubeVideoInfo(trimmed);
    thumbnailUrl = ytInfo?.thumbnail || `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`;
    authorName = ytInfo?.author;
    duration = ytInfo?.duration;

    if (ytInfo?.title && ytInfo.title.trim()) {
      metadataFetched = true;
      const analysisSource = `${ytInfo.title} ${ytInfo.description || ''}`.trim();
      const analyzed = analyzeTextForMetadata(analysisSource);
      return {
        title: ytInfo.title.trim(),
        documentType: analyzed.documentType || 'Notes',
        category: analyzed.category || 'Physics',
        type: analyzed.type || 'Form 4',
        year: analyzed.year || new Date().getFullYear().toString(),
        description: ytInfo.description || `Video ya masomo kutoka YouTube (${authorName || 'Lupanulla Class'}).`,
        duration,
        youtubeId: ytId,
        thumbnailUrl,
        authorName,
        metadataFetched: true
      };
    }

    // YouTube link detected, but title could not be fetched — never leak the raw URL as a fake title!
    return {
      title: '',
      documentType: 'Notes',
      category: 'Physics',
      type: 'Form 4',
      year: new Date().getFullYear().toString(),
      description: `Video ya masomo kutoka YouTube (${authorName || 'Lupanulla Class'}).`,
      duration,
      youtubeId: ytId,
      thumbnailUrl,
      authorName,
      metadataFetched: false
    };
  }

  if (driveId) {
    // If it's a Drive link, attempt to extract filename hints from URL query or path if present
    const decoded = decodeURIComponent(trimmed);
    const filenameMatch = decoded.match(/[^/]+(?=\.(pdf|doc|docx|epub|pptx|txt))/i);
    if (filenameMatch) {
      rawTitle = filenameMatch[0];
    } else {
      // Use clean Drive title
      rawTitle = `Nyenzo ya Masomo (Google Drive ID: ${driveId.substring(0, 8)}...)`;
    }
  } else if (isHttpUrl) {
    try {
      const parsed = new URL(trimmed);
      const lastSegment = parsed.pathname.split('/').filter(Boolean).pop() || '';
      let decodedName = decodeURIComponent(lastSegment);
      const isImageFile = /\.(png|jpe?g|webp|gif|avif)$/i.test(decodedName);
      if (isImageFile) {
        thumbnailUrl = trimmed;
      }
      decodedName = decodedName.replace(/\.(pdf|doc|docx|epub|pptx|txt|png|jpe?g|webp|gif|avif)$/i, '');
      // Strip Vercel Blob random suffix if present (e.g. my-exam-a1B2c3D4e5F6g7H8...)
      if (isBlobUrl) {
        decodedName = decodedName.replace(/-[A-Za-z0-9]{16,}$/, '');
      }
      if (decodedName.trim()) {
        rawTitle = decodedName;
      }
    } catch {
      // Fallback to raw trimmed string
    }
  }

  const analyzed = analyzeTextForMetadata(rawTitle);

  let description = `Nyenzo rasmi ya masomo iliyopakiwa kupitia Google Drive.`;
  if (isBlobUrl) {
    description = `Nyenzo rasmi ya masomo iliyopakiwa kupitia Vercel Blob.`;
  } else if (isHttpUrl && !driveId) {
    description = `Nyenzo rasmi ya masomo kutoka kiungo cha mtandaoni.`;
  }

  return {
    title: analyzed.title || 'Nyenzo ya Masomo',
    documentType: analyzed.documentType || 'Notes',
    category: analyzed.category || 'Science & Technology',
    type: analyzed.type || 'Form 4',
    year: analyzed.year || new Date().getFullYear().toString(),
    description,
    youtubeId: undefined,
    driveId: driveId || undefined,
    thumbnailUrl,
    authorName,
    metadataFetched
  };
}
