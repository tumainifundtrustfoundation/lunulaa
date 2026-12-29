import type { DocumentMetadata, DocumentStatus } from '../types';

export const DEFAULT_DRIVE_FOLDER_ID = '18lozhxEwEKhCTIngPnPfyMWXw0FXW8YK';

export type CsvMappableField =
  | 'title'
  | 'subject'
  | 'educationLevel'
  | 'classOrForm'
  | 'year'
  | 'examinationType'
  | 'resourceType'
  | 'sourceName'
  | 'sourceUrl'
  | 'copyrightAttribution'
  | 'driveUrl'
  | 'downloadUrl'
  | 'driveFileId'
  | 'seoTitle'
  | 'metaDescription'
  | 'tags'
  | 'region'
  | 'description'
  | 'status'
  | 'folderPath'
  | 'sizeBytes';

export type CsvColumnMapping = Partial<Record<CsvMappableField, string>>;

export interface CsvFieldSpec {
  key: CsvMappableField;
  label: string;
  required?: boolean;
  hint: string;
}

export const CSV_FIELD_SPECS: CsvFieldSpec[] = [
  { key: 'title', label: 'Title', required: true, hint: 'Exam or resource title' },
  { key: 'driveUrl', label: 'Google Drive URL', hint: 'Drive view/preview URL' },
  { key: 'downloadUrl', label: 'Download URL', hint: 'Direct download URL' },
  { key: 'driveFileId', label: 'Google Drive File ID', hint: 'Used to prevent duplicates' },
  { key: 'subject', label: 'Subject', hint: 'e.g. Basic Mathematics, Physics' },
  { key: 'educationLevel', label: 'Education Level', hint: 'e.g. Secondary Education (O-Level)' },
  { key: 'classOrForm', label: 'Class / Form', hint: 'e.g. Form 2, Form 4, Standard 7' },
  { key: 'year', label: 'Year', hint: 'e.g. 2025, 2024' },
  { key: 'examinationType', label: 'Exam Type', hint: 'e.g. FTNA, CSEE, ACSEE, PSLE, Mock' },
  { key: 'resourceType', label: 'Resource Type', hint: 'e.g. NECTA Past Papers, Study Notes' },
  { key: 'sourceName', label: 'Source', hint: 'e.g. NECTA, TIE, Maktaba' },
  { key: 'sourceUrl', label: 'Source URL', hint: 'Original source link if any' },
  { key: 'copyrightAttribution', label: 'Copyright Attribution', hint: 'Rights / credit notice' },
  { key: 'seoTitle', label: 'SEO Title', hint: 'Auto-generated if empty' },
  { key: 'metaDescription', label: 'Meta Description', hint: 'Auto-generated if empty' },
  { key: 'tags', label: 'Search Tags', hint: 'Comma-separated keywords' },
  { key: 'region', label: 'Region', hint: 'e.g. National (NECTA), Dar es Salaam' },
  { key: 'description', label: 'Description', hint: 'Summary displayed on card/reader' },
  { key: 'folderPath', label: 'Folder Path', hint: 'Optional subfolder path for inference' },
  { key: 'sizeBytes', label: 'File Size (Bytes)', hint: 'Optional PDF size' },
  { key: 'status', label: 'Publish Status', hint: 'approved, pending, or hidden' },
];

export interface ParsedCsvResult {
  headers: string[];
  rows: Record<string, string>[];
  delimiter: ',' | ';' | '\t';
  totalRows: number;
}

export interface ImportDefaults {
  defaultStatus: DocumentStatus;
  defaultSourceName: string;
  defaultCopyright: string;
  uploadedBy: string;
  uploadedByName: string;
  importJobId?: string;
}

export interface DuplicateIndex {
  driveFileIds: Set<string>;
  fileIds: Set<string>;
  titleKeys: Set<string>;
}

export interface PreparedRowOutcome {
  rowIndex: number;
  status: 'ready' | 'skipped' | 'error';
  docId?: string;
  driveFileId?: string;
  title?: string;
  reason?: string;
  doc?: DocumentMetadata;
  rawRow?: Record<string, string>;
}

export interface DriveFileCandidate {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes?: number;
  folderPath: string;
  webViewLink?: string;
  webContentLink?: string;
  modifiedTime?: string;
}

/**
 * Strips a leading UTF-8 BOM and detects the most likely delimiter in the header line.
 */
export function detectCsvDelimiter(csvText: string): ',' | ';' | '\t' {
  const clean = (csvText || '').replace(/^\uFEFF/, '');
  const firstLine = clean.split(/\r?\n/, 1)[0] || '';
  const counts: Record<',' | ';' | '\t', number> = { ',': 0, ';': 0, '\t': 0 };
  let inQuotes = false;

  for (let i = 0; i < firstLine.length; i++) {
    const ch = firstLine[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (!inQuotes && (ch === ',' || ch === ';' || ch === '\t')) {
      counts[ch]++;
    }
  }

  if (counts['\t'] > counts[','] && counts['\t'] >= counts[';']) return '\t';
  if (counts[';'] > counts[',']) return ';';
  return ',';
}

/**
 * Full RFC-4180 CSV parser supporting quoted fields, escaped quotes (""),
 * embedded newlines, CRLF/LF endings, and auto-detected delimiters.
 */
export function parseCsvRecords(csvText: string, explicitDelimiter?: ',' | ';' | '\t'): ParsedCsvResult {
  const clean = (csvText || '').replace(/^\uFEFF/, '');
  const delimiter = explicitDelimiter || detectCsvDelimiter(clean);

  const matrix: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const next = clean[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field);
      field = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(field);
      matrix.push(row);
      row = [];
      field = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      row.push(field);
      matrix.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    matrix.push(row);
  }

  // Drop completely empty lines
  const nonEmpty = matrix.filter((r) => r.some((cell) => cell.trim() !== ''));
  if (nonEmpty.length === 0) {
    return { headers: [], rows: [], delimiter, totalRows: 0 };
  }

  // Deduplicate/sanitize header names without losing real header labels
  const seenHeaders = new Map<string, number>();
  const headers = nonEmpty[0].map((h, idx) => {
    const trimmed = h.replace(/^\uFEFF/, '').trim() || `column_${idx + 1}`;
    const count = seenHeaders.get(trimmed) || 0;
    seenHeaders.set(trimmed, count + 1);
    return count === 0 ? trimmed : `${trimmed}_${count + 1}`;
  });

  const rows: Record<string, string>[] = [];
  for (let r = 1; r < nonEmpty.length; r++) {
    const cells = nonEmpty[r];
    const record: Record<string, string> = {};
    let hasData = false;
    for (let c = 0; c < headers.length; c++) {
      const val = (cells[c] ?? '').trim();
      if (val) hasData = true;
      record[headers[c]] = val;
    }
    if (hasData) {
      rows.push(record);
    }
  }

  return {
    headers,
    rows,
    delimiter,
    totalRows: rows.length,
  };
}

const HEADER_SYNONYMS: Record<CsvMappableField, string[]> = {
  title: ['title', 'exam title', 'resource title', 'document title', 'name', 'file name', 'filename', 'paper title', 'jina'],
  driveFileId: ['drive file id', 'drive_file_id', 'google drive id', 'file id', 'file_id', 'gdrive id', 'gdrive_id', 'driveid', 'fileid'],
  driveUrl: ['drive url', 'drive_url', 'google drive url', 'google drive link', 'drive link', 'view url', 'webviewlink', 'web_view_link', 'pdf url', 'url', 'link'],
  downloadUrl: ['download url', 'download_url', 'direct download url', 'direct link', 'webcontentlink', 'pdf download'],
  subject: ['subject', 'somo', 'course', 'topic', 'category'],
  educationLevel: ['education level', 'education_level', 'level', 'ngazi', 'academic level', 'track'],
  classOrForm: ['class', 'form', 'class or form', 'class_or_form', 'classlevel', 'class_level', 'darasa', 'kidato', 'grade'],
  year: ['year', 'mwaka', 'exam year', 'exam_year', 'publication year'],
  examinationType: ['exam type', 'exam_type', 'examination type', 'examination_type', 'aina ya mtihani', 'paper type', 'assessment'],
  resourceType: ['resource type', 'resource_type', 'document type', 'document_type', 'type', 'material type', 'content type'],
  sourceName: ['source', 'source name', 'source_name', 'publisher', 'chanzo', 'origin', 'board'],
  sourceUrl: ['source url', 'source_url', 'original url', 'reference url'],
  copyrightAttribution: ['copyright', 'copyright attribution', 'copyright_attribution', 'attribution', 'license', 'rights', 'hakimiliki'],
  seoTitle: ['seo title', 'seo_title', 'meta title', 'meta_title', 'page title'],
  metaDescription: ['meta description', 'meta_description', 'seo description', 'seo_description', 'meta desc'],
  tags: ['tags', 'search tags', 'search_tags', 'keywords', 'lebo', 'labels'],
  region: ['region', 'mkoa', 'zone', 'kanda', 'location'],
  description: ['description', 'summary', 'excerpt', 'notes', 'maelezo', 'details', 'abstract'],
  status: ['status', 'publish status', 'visibility', 'hali'],
  folderPath: ['folder path', 'folder_path', 'folder', 'path', 'relative path', 'directory'],
  sizeBytes: ['size', 'size bytes', 'size_bytes', 'file size', 'filesize'],
};

function normalizeHeaderKey(header: string): string {
  return header
    .toLowerCase()
    .replace(/[_-]+/g, ' ')
    .replace(/[^a-z0-9 ]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Reads actual CSV headers and returns the best auto-suggested mapping without assuming column order.
 */
export function autoMapCsvHeaders(headers: string[]): CsvColumnMapping {
  const mapping: CsvColumnMapping = {};
  const usedHeaders = new Set<string>();
  const normalizedHeaders = headers.map((h) => ({ raw: h, norm: normalizeHeaderKey(h) }));

  // Pass 1: exact normalized synonym matches
  for (const field of Object.keys(HEADER_SYNONYMS) as CsvMappableField[]) {
    const synonyms = HEADER_SYNONYMS[field].map(normalizeHeaderKey);
    const exact = normalizedHeaders.find(
      (h) => !usedHeaders.has(h.raw) && synonyms.includes(h.norm)
    );
    if (exact) {
      mapping[field] = exact.raw;
      usedHeaders.add(exact.raw);
    }
  }

  // Pass 2: substring matches for remaining unmapped fields
  for (const field of Object.keys(HEADER_SYNONYMS) as CsvMappableField[]) {
    if (mapping[field]) continue;
    const synonyms = HEADER_SYNONYMS[field].map(normalizeHeaderKey);
    const partial = normalizedHeaders.find(
      (h) =>
        !usedHeaders.has(h.raw) &&
        h.norm.length >= 3 &&
        synonyms.some((syn) => syn.length >= 4 && (h.norm.includes(syn) || syn.includes(h.norm)))
    );
    if (partial) {
      mapping[field] = partial.raw;
      usedHeaders.add(partial.raw);
    }
  }

  return mapping;
}

/**
 * Extracts a Google Drive File ID from any common Drive URL or raw ID string.
 */
export function extractGoogleDriveFileId(input?: string | null): string | null {
  const trimmed = (input || '').trim();
  if (!trimmed) return null;

  const patterns = [
    /drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]{10,128})/i,
    /drive\.google\.com\/(?:open|uc|thumbnail)\?[^#]*\bid=([a-zA-Z0-9_-]{10,128})/i,
    /docs\.google\.com\/(?:document|spreadsheets|presentation|file)\/d\/([a-zA-Z0-9_-]{10,128})/i,
    /[?&]id=([a-zA-Z0-9_-]{10,128})/i,
  ];

  for (const regex of patterns) {
    const m = trimmed.match(regex);
    if (m?.[1]) return m[1];
  }

  // Raw Drive ID (no slashes, spaces, or dots; typical Google IDs are 18–60 chars)
  if (/^[a-zA-Z0-9_-]{18,128}$/.test(trimmed)) {
    return trimmed;
  }

  return null;
}

export function buildDriveViewUrl(fileId: string): string {
  return `https://drive.google.com/file/d/${encodeURIComponent(fileId)}/view`;
}

export function buildDriveDownloadUrl(fileId: string): string {
  return `https://drive.google.com/uc?export=download&id=${encodeURIComponent(fileId)}`;
}

export function isValidSafeHttpUrl(url?: string | null): boolean {
  const trimmed = (url || '').trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isValidDriveFolderId(folderId?: string | null): boolean {
  const trimmed = (folderId || '').trim();
  return /^[a-zA-Z0-9_-]{10,128}$/.test(trimmed);
}

/**
 * Generates a deterministic, Firestore-safe document ID (`^[a-zA-Z0-9_-]+$`, <= 128 chars)
 * so repeated/resumed imports never create duplicate records.
 */
export function buildSafeDocumentId(driveFileId?: string | null, fallbackKey?: string): string {
  if (driveFileId) {
    const safeDrive = driveFileId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 118);
    if (safeDrive.length >= 6) {
      return `drv_${safeDrive}`;
    }
  }
  const basis = (fallbackKey || `item_${Date.now()}`)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 96);

  // Simple deterministic FNV-1a 32-bit hex suffix to reduce collisions on long similar titles
  let hash = 0x811c9dc5;
  const raw = fallbackKey || basis;
  for (let i = 0; i < raw.length; i++) {
    hash ^= raw.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  const hex = (hash >>> 0).toString(16).padStart(8, '0');
  return `imp_${basis || 'res'}_${hex}`.slice(0, 128);
}

export function buildSeoSlug(title: string, year?: number): string {
  const parts = [title, year ? String(year) : '']
    .join(' ')
    .toLowerCase()
    .replace(/\.pdf$/i, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 160);
  return parts || 'educational-resource';
}

export function inferCategorySlugFromText(text: string): string {
  const lower = (text || '').toLowerCase();
  if (/(nursery|pre-primary|chekechea|baby class|middle class)/.test(lower)) return 'nursery';
  if (/(primary|standard|std\s*[1-7]|darasa|psle|sfna)/.test(lower)) return 'primary';
  if (/(a-level|a level|advanced|form\s*[56]|form\s*v\b|form\s*vi\b|acsee|kidato cha tano|kidato cha sita)/.test(lower)) return 'advanced';
  if (/(college|nactvet|diploma|certificate|nursing|teacher training|dsee)/.test(lower)) return 'colleges';
  if (/(university|chuo kikuu|degree|undergraduate|udom|udsm|sua|tcu)/.test(lower)) return 'universities';
  if (/(veta|technical|vocational|engineering trade)/.test(lower)) return 'technical';
  if (/(professional|nbaa|cpa|psptb|law school|certification)/.test(lower)) return 'professional';
  return 'secondary';
}

export function inferEducationLevelLabel(categorySlug: string): string {
  switch (categorySlug) {
    case 'nursery': return 'Nursery & Pre-Primary';
    case 'primary': return 'Primary Education';
    case 'advanced': return 'Secondary Education (A-Level)';
    case 'colleges': return 'Colleges & NACTVET';
    case 'universities': return 'Universities & Higher Learning';
    case 'technical': return 'Technical & VETA Education';
    case 'professional': return 'Professional Courses';
    default: return 'Secondary Education (O-Level)';
  }
}

export function parseTags(raw?: string | string[]): string[] {
  if (!raw) return [];
  const pieces = Array.isArray(raw) ? raw : raw.split(/[,;|]+/);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const piece of pieces) {
    const clean = piece.trim().replace(/^#+/, '').slice(0, 50);
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(clean);
      if (out.length >= 25) break;
    }
  }
  return out;
}

export function buildSeoMetadata(input: {
  title: string;
  subject?: string;
  educationLevel?: string;
  classOrForm?: string;
  year?: number;
  examinationType?: string;
  resourceType?: string;
  sourceName?: string;
  seoTitle?: string;
  metaDescription?: string;
  tags?: string[] | string;
}): {
  seoTitle: string;
  metaDescription: string;
  seoSlug: string;
  tags: string[];
} {
  const cleanTitle = input.title.trim();
  const baseSeoTitle = (input.seoTitle || '').trim() ||
    [
      cleanTitle,
      input.examinationType && !cleanTitle.toLowerCase().includes(input.examinationType.toLowerCase()) ? input.examinationType : '',
      input.year && !cleanTitle.includes(String(input.year)) ? String(input.year) : '',
      'PDF',
    ]
      .filter(Boolean)
      .join(' ')
      .slice(0, 180);

  const seoTitle = baseSeoTitle.toLowerCase().includes('lupanulla')
    ? baseSeoTitle.slice(0, 200)
    : `${baseSeoTitle} | Lupanulla Elimu Hub`.slice(0, 200);

  const metaDescription = ((input.metaDescription || '').trim() ||
    [
      `Download and read ${cleanTitle}`,
      input.subject ? `(${input.subject})` : '',
      input.classOrForm ? `for ${input.classOrForm}` : '',
      input.year ? `${input.year}` : '',
      input.sourceName ? `— Source: ${input.sourceName}.` : '—',
      'Free Tanzanian educational PDF resource on Lupanulla Elimu Hub.',
    ]
      .filter(Boolean)
      .join(' '))
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 500);

  const autoTags = [
    input.subject,
    input.classOrForm,
    input.examinationType,
    input.resourceType,
    input.year ? String(input.year) : '',
    input.sourceName,
    'PDF',
    'Tanzania',
  ].filter(Boolean) as string[];

  const providedTags = parseTags(input.tags);
  const tags = parseTags([...providedTags, ...autoTags]);

  return {
    seoTitle,
    metaDescription,
    seoSlug: buildSeoSlug(cleanTitle, input.year),
    tags,
  };
}

export function normalizeTitleDuplicateKey(title: string, subject?: string, year?: number): string {
  const t = (title || '').toLowerCase().replace(/\.pdf$/i, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const s = (subject || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const y = year && Number.isFinite(year) ? String(year) : '';
  return `${t}|${s}|${y}`;
}

export function createDuplicateIndex(
  docs: Array<Pick<DocumentMetadata, 'id' | 'fileId' | 'driveFileId' | 'title' | 'subject' | 'year'>>
): DuplicateIndex {
  const driveFileIds = new Set<string>();
  const fileIds = new Set<string>();
  const titleKeys = new Set<string>();

  for (const d of docs) {
    if (d.driveFileId && d.driveFileId.trim()) {
      driveFileIds.add(d.driveFileId.trim());
    }
    if (d.fileId && d.fileId.trim()) {
      fileIds.add(d.fileId.trim());
      const extracted = extractGoogleDriveFileId(d.fileId);
      if (extracted) driveFileIds.add(extracted);
    }
    if (d.title) {
      titleKeys.add(normalizeTitleDuplicateKey(d.title, d.subject, d.year));
    }
  }

  return { driveFileIds, fileIds, titleKeys };
}

function parseYear(raw?: string | number): number | undefined {
  if (typeof raw === 'number' && raw >= 1960 && raw <= 2100) return Math.round(raw);
  const text = String(raw || '');
  const m = text.match(/\b(19[6-9]\d|20[0-4]\d)\b/);
  return m ? parseInt(m[1], 10) : undefined;
}

const KNOWN_SUBJECTS = [
  'Basic Mathematics',
  'Additional Mathematics',
  'Advanced Mathematics',
  'Mathematics',
  'Hisabati',
  'Physics',
  'Chemistry',
  'Biology',
  'Kiswahili',
  'English Language',
  'English',
  'Geography',
  'History',
  'Civics',
  'General Studies',
  'Commerce',
  'Book Keeping',
  'Economics',
  'Accountancy',
  'Information and Computer Studies',
  'Computer Science',
  'Bible Knowledge',
  'Islamic Knowledge',
  'Agriculture',
  'Food and Human Nutrition',
  'Literature in English',
  'French',
  'Arabic',
  'Science and Technology',
  'Social Studies',
  'Maarifa ya Jamii',
  'Uraia na Maadili',
  'Sayansi',
  'Stadi za Kazi',
];

/**
 * Infers structured Tanzanian education metadata from a Google Drive folder path + filename.
 */
export function inferMetadataFromDrivePath(folderPath: string, fileName: string): {
  title: string;
  subject: string;
  educationLevel: string;
  categorySlug: string;
  classOrForm: string;
  year?: number;
  examinationType: string;
  resourceType: string;
  region: string;
} {
  const cleanName = fileName.replace(/\.pdf$/i, '').replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim();
  const combined = `${folderPath} / ${cleanName}`;
  const lower = combined.toLowerCase();

  const categorySlug = inferCategorySlugFromText(combined);
  const educationLevel = inferEducationLevelLabel(categorySlug);

  let classOrForm = 'All Levels';
  const formMatch = lower.match(/\b(?:form|kidato cha)\s*([1-6]|one|two|three|four|five|six|i{1,3}|iv|v|vi)\b/);
  const stdMatch = lower.match(/\b(?:standard|std|darasa la)\s*([1-7]|one|two|three|four|five|six|seven)\b/);
  const wordToNum: Record<string, string> = {
    one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7',
    i: '1', ii: '2', iii: '3', iv: '4', v: '5', vi: '6',
  };
  if (formMatch?.[1]) {
    const n = wordToNum[formMatch[1]] || formMatch[1];
    classOrForm = `Form ${n}`;
  } else if (stdMatch?.[1]) {
    const n = wordToNum[stdMatch[1]] || stdMatch[1];
    classOrForm = `Standard ${n}`;
  } else if (/\bftna\b|\bftsee\b/.test(lower)) {
    classOrForm = 'Form 2';
  } else if (/\bcsee\b/.test(lower)) {
    classOrForm = 'Form 4';
  } else if (/\bacsee\b/.test(lower)) {
    classOrForm = 'Form 6';
  } else if (/\bpsle\b/.test(lower)) {
    classOrForm = 'Standard 7';
  } else if (/\bsfna\b/.test(lower)) {
    classOrForm = 'Standard 4';
  }

  let subject = 'General Education';
  for (const cand of KNOWN_SUBJECTS) {
    if (lower.includes(cand.toLowerCase())) {
      subject = cand;
      break;
    }
  }
  if (subject === 'General Education') {
    if (/\bb\/?math|\bbmath/.test(lower)) subject = 'Basic Mathematics';
    else if (/\bbam\b/.test(lower)) subject = 'Basic Applied Mathematics';
    else if (/\bchem\b/.test(lower)) subject = 'Chemistry';
    else if (/\bphys\b|\bphy\b/.test(lower)) subject = 'Physics';
    else if (/\bbio\b/.test(lower)) subject = 'Biology';
    else if (/\bgeo\b|\bgeog\b/.test(lower)) subject = 'Geography';
    else if (/\bhist\b/.test(lower)) subject = 'History';
    else if (/\bciv\b/.test(lower)) subject = 'Civics';
    else if (/\bkisw\b/.test(lower)) subject = 'Kiswahili';
    else if (/\beng\b/.test(lower)) subject = 'English Language';
    else if (/\bg\/?s\b/.test(lower)) subject = 'General Studies';
    else if (/\becon\b/.test(lower)) subject = 'Economics';
  }

  const year = parseYear(combined);

  let examinationType = 'General Study';
  if (/\bcsee\b/.test(lower)) examinationType = 'CSEE';
  else if (/\bacsee\b/.test(lower)) examinationType = 'ACSEE';
  else if (/\bftna\b|\bftsee\b/.test(lower)) examinationType = 'FTNA';
  else if (/\bpsle\b/.test(lower)) examinationType = 'PSLE';
  else if (/\bsfna\b/.test(lower)) examinationType = 'SFNA';
  else if (/\bpre[- ]?necta\b|\bprenecta\b/.test(lower)) examinationType = 'Pre-NECTA';
  else if (/\bmock\b/.test(lower)) examinationType = 'Regional Mock';
  else if (/\bterminal\b/.test(lower)) examinationType = 'Terminal Exam';
  else if (/\bannual\b/.test(lower)) examinationType = 'Annual Exam';
  else if (/\bnecta\b/.test(lower)) examinationType = 'NECTA';

  let resourceType = 'NECTA Past Papers';
  if (/marking\s*scheme|majibu|answers/.test(lower)) resourceType = 'Marking Schemes';
  else if (/pre[- ]?necta|prenecta/.test(lower)) resourceType = 'Pre-NECTA Examinations';
  else if (/mock/.test(lower)) resourceType = 'Regional Mock Examinations';
  else if (/lesson\s*plan|andalio/.test(lower)) resourceType = 'Lesson Plans';
  else if (/scheme\s*of\s*work|azimio/.test(lower)) resourceType = 'Schemes of Work';
  else if (/notes|notisi|summary|muhtasari/.test(lower)) resourceType = 'Study Notes';
  else if (/textbook|kitabu|book/.test(lower)) resourceType = 'Textbooks';
  else if (/terminal|annual|midterm|school\s*exam/.test(lower)) resourceType = 'School Examinations';

  return {
    title: cleanName || fileName,
    subject,
    educationLevel,
    categorySlug,
    classOrForm,
    year,
    examinationType,
    resourceType,
    region: 'National (NECTA)',
  };
}

function getMappedValue(row: Record<string, string>, mapping: CsvColumnMapping, field: CsvMappableField): string {
  const header = mapping[field];
  if (!header) return '';
  return String(row[header] ?? '').trim();
}

function normalizePublishStatus(raw: string, fallback: DocumentStatus): DocumentStatus {
  const lower = raw.toLowerCase().trim();
  if (lower === 'approved' || lower === 'published' || lower === 'public' || lower === 'active') return 'approved';
  if (lower === 'pending' || lower === 'draft') return 'pending';
  if (lower === 'hidden' || lower === 'private') return 'hidden';
  if (lower === 'rejected') return 'rejected';
  return fallback;
}

/**
 * Validates, deduplicates, and converts a raw CSV row into a Firestore-ready DocumentMetadata object.
 */
export function normalizeCsvRowToDocument(
  rawRow: Record<string, string>,
  rowIndex: number,
  mapping: CsvColumnMapping,
  defaults: ImportDefaults,
  existingIndex: DuplicateIndex,
  batchSeenIds: Set<string>,
  batchSeenTitleKeys: Set<string>,
  now = Date.now()
): PreparedRowOutcome {
  const rawTitle = getMappedValue(rawRow, mapping, 'title');
  const rawDriveUrl = getMappedValue(rawRow, mapping, 'driveUrl');
  const rawDownloadUrl = getMappedValue(rawRow, mapping, 'downloadUrl');
  const rawDriveFileId = getMappedValue(rawRow, mapping, 'driveFileId');
  const folderPath = getMappedValue(rawRow, mapping, 'folderPath');

  const inferred = inferMetadataFromDrivePath(folderPath, rawTitle);
  const title = (rawTitle.replace(/\.pdf$/i, '').trim() || inferred.title).slice(0, 200);

  if (!title) {
    return { rowIndex, status: 'error', reason: 'Missing required title.', rawRow };
  }

  const driveFileId =
    extractGoogleDriveFileId(rawDriveFileId) ||
    extractGoogleDriveFileId(rawDriveUrl) ||
    extractGoogleDriveFileId(rawDownloadUrl) ||
    null;

  const finalDriveUrl = rawDriveUrl && isValidSafeHttpUrl(rawDriveUrl)
    ? rawDriveUrl
    : driveFileId
    ? buildDriveViewUrl(driveFileId)
    : rawDownloadUrl && isValidSafeHttpUrl(rawDownloadUrl)
    ? rawDownloadUrl
    : '';

  const finalDownloadUrl = rawDownloadUrl && isValidSafeHttpUrl(rawDownloadUrl)
    ? rawDownloadUrl
    : driveFileId
    ? buildDriveDownloadUrl(driveFileId)
    : '';

  if (!finalDriveUrl) {
    return {
      rowIndex,
      status: 'error',
      title,
      reason: 'Missing valid Google Drive URL, Download URL, or Google Drive File ID.',
      rawRow,
    };
  }

  const subject = (getMappedValue(rawRow, mapping, 'subject') || inferred.subject).slice(0, 100);
  const year = parseYear(getMappedValue(rawRow, mapping, 'year')) || inferred.year;
  const rawLevel = getMappedValue(rawRow, mapping, 'educationLevel');
  const classOrForm = (getMappedValue(rawRow, mapping, 'classOrForm') || inferred.classOrForm).slice(0, 100);
  const categorySlug = inferCategorySlugFromText(`${rawLevel} ${classOrForm} ${folderPath} ${title}`);
  const educationLevel = (rawLevel || inferEducationLevelLabel(categorySlug)).slice(0, 120);
  const examinationType = (getMappedValue(rawRow, mapping, 'examinationType') || inferred.examinationType).slice(0, 100);
  const resourceType = (getMappedValue(rawRow, mapping, 'resourceType') || inferred.resourceType).slice(0, 100);
  const sourceName = (getMappedValue(rawRow, mapping, 'sourceName') || defaults.defaultSourceName || 'NECTA / Lupanulla Elimu Hub').slice(0, 200);
  const rawSourceUrl = getMappedValue(rawRow, mapping, 'sourceUrl');
  const sourceUrl = isValidSafeHttpUrl(rawSourceUrl) ? rawSourceUrl.slice(0, 500) : undefined;
  const copyrightAttribution = (
    getMappedValue(rawRow, mapping, 'copyrightAttribution') ||
    defaults.defaultCopyright ||
    `Shared for educational purposes. Source: ${sourceName}.`
  ).slice(0, 300);
  const region = (getMappedValue(rawRow, mapping, 'region') || inferred.region).slice(0, 100);

  const rawSize = Number(getMappedValue(rawRow, mapping, 'sizeBytes').replace(/[^0-9.]/g, ''));
  const sizeBytes = Number.isFinite(rawSize) && rawSize > 0 ? Math.round(rawSize) : undefined;
  const sizeKB = sizeBytes ? Math.max(1, Math.round(sizeBytes / 1024)) : undefined;

  // Duplicate check: Google Drive File ID first (most reliable), then normalized title+subject+year
  if (driveFileId && (existingIndex.driveFileIds.has(driveFileId) || existingIndex.fileIds.has(driveFileId) || batchSeenIds.has(driveFileId))) {
    return {
      rowIndex,
      status: 'skipped',
      title,
      driveFileId,
      reason: `Duplicate Google Drive File ID (${driveFileId})`,
    };
  }

  const titleKey = normalizeTitleDuplicateKey(title, subject, year);
  if (!driveFileId && (existingIndex.titleKeys.has(titleKey) || batchSeenTitleKeys.has(titleKey))) {
    return {
      rowIndex,
      status: 'skipped',
      title,
      reason: 'Duplicate title, subject, and year already exists in catalog.',
    };
  }

  const seo = buildSeoMetadata({
    title,
    subject,
    educationLevel,
    classOrForm,
    year,
    examinationType,
    resourceType,
    sourceName,
    seoTitle: getMappedValue(rawRow, mapping, 'seoTitle'),
    metaDescription: getMappedValue(rawRow, mapping, 'metaDescription'),
    tags: getMappedValue(rawRow, mapping, 'tags'),
  });

  const description = (
    getMappedValue(rawRow, mapping, 'description') ||
    seo.metaDescription
  ).slice(0, 1000);

  const docId = buildSafeDocumentId(driveFileId, `${title}_${subject}_${year || ''}`);
  const status = normalizePublishStatus(getMappedValue(rawRow, mapping, 'status'), defaults.defaultStatus);

  if (driveFileId) batchSeenIds.add(driveFileId);
  batchSeenTitleKeys.add(titleKey);

  const doc: DocumentMetadata = {
    id: docId,
    title,
    description,
    category: subject,
    categorySlug,
    educationLevel,
    classOrForm,
    classLevel: classOrForm,
    subject,
    region,
    examinationType,
    resourceType,
    fileFormat: 'PDF',
    mimeType: 'application/pdf',
    tags: seo.tags,
    fileId: driveFileId || docId,
    driveFileId: driveFileId || undefined,
    driveUrl: finalDriveUrl,
    downloadUrl: finalDownloadUrl || finalDriveUrl,
    sourceName,
    sourceUrl,
    publisher: sourceName,
    copyrightAttribution,
    copyrightAccepted: true,
    seoTitle: seo.seoTitle,
    metaDescription: seo.metaDescription,
    seoSlug: seo.seoSlug,
    folderPath: folderPath ? folderPath.slice(0, 500) : undefined,
    importJobId: defaults.importJobId,
    year,
    type: examinationType,
    documentType:
      resourceType.toLowerCase().includes('note') ? 'Notes'
      : resourceType.toLowerCase().includes('book') ? 'Books'
      : 'Past Papers',
    sizeBytes,
    sizeKB,
    uploadedBy: defaults.uploadedBy,
    uploadedByName: defaults.uploadedByName.slice(0, 200),
    createdAt: now,
    updatedAt: now,
    views: 0,
    downloadsCount: 0,
    rating: 5,
    status,
    isHidden: status === 'hidden',
  };

  // Strip undefined properties cleanly for Firestore writes
  for (const key of Object.keys(doc) as (keyof DocumentMetadata)[]) {
    if (doc[key] === undefined) {
      delete doc[key];
    }
  }

  return {
    rowIndex,
    status: 'ready',
    docId,
    driveFileId: driveFileId || undefined,
    title,
    doc,
  };
}

/**
 * Converts a scanned Google Drive PDF candidate into a Firestore-ready DocumentMetadata object.
 */
export function buildDocumentFromDriveFile(
  file: DriveFileCandidate,
  defaults: ImportDefaults,
  now = Date.now()
): DocumentMetadata {
  const inferred = inferMetadataFromDrivePath(file.folderPath, file.name);
  const title = inferred.title.slice(0, 200);
  const sourceName = (defaults.defaultSourceName || 'NECTA / Google Drive').slice(0, 200);
  const copyrightAttribution = (
    defaults.defaultCopyright || `Shared for educational purposes. Source: ${sourceName}.`
  ).slice(0, 300);

  const seo = buildSeoMetadata({
    title,
    subject: inferred.subject,
    educationLevel: inferred.educationLevel,
    classOrForm: inferred.classOrForm,
    year: inferred.year,
    examinationType: inferred.examinationType,
    resourceType: inferred.resourceType,
    sourceName,
  });

  const docId = buildSafeDocumentId(file.id);
  const sizeBytes = file.sizeBytes && file.sizeBytes > 0 ? Math.round(file.sizeBytes) : undefined;
  const sizeKB = sizeBytes ? Math.max(1, Math.round(sizeBytes / 1024)) : undefined;

  const doc: DocumentMetadata = {
    id: docId,
    title,
    description: seo.metaDescription.slice(0, 1000),
    category: inferred.subject.slice(0, 100),
    categorySlug: inferred.categorySlug,
    educationLevel: inferred.educationLevel,
    classOrForm: inferred.classOrForm,
    classLevel: inferred.classOrForm,
    subject: inferred.subject,
    region: inferred.region,
    examinationType: inferred.examinationType,
    resourceType: inferred.resourceType,
    fileFormat: 'PDF',
    mimeType: 'application/pdf',
    tags: seo.tags,
    fileId: file.id,
    driveFileId: file.id,
    driveUrl: file.webViewLink && isValidSafeHttpUrl(file.webViewLink) ? file.webViewLink : buildDriveViewUrl(file.id),
    downloadUrl: buildDriveDownloadUrl(file.id),
    sourceName,
    publisher: sourceName,
    copyrightAttribution,
    copyrightAccepted: true,
    seoTitle: seo.seoTitle,
    metaDescription: seo.metaDescription,
    seoSlug: seo.seoSlug,
    folderPath: file.folderPath.slice(0, 500),
    importJobId: defaults.importJobId,
    year: inferred.year,
    type: inferred.examinationType,
    documentType:
      inferred.resourceType.toLowerCase().includes('note') ? 'Notes'
      : inferred.resourceType.toLowerCase().includes('book') ? 'Books'
      : 'Past Papers',
    sizeBytes,
    sizeKB,
    uploadedBy: defaults.uploadedBy,
    uploadedByName: defaults.uploadedByName.slice(0, 200),
    createdAt: now,
    updatedAt: now,
    syncedAt: now,
    views: 0,
    downloadsCount: 0,
    rating: 5,
    status: defaults.defaultStatus,
    isHidden: defaults.defaultStatus === 'hidden',
  };

  for (const key of Object.keys(doc) as (keyof DocumentMetadata)[]) {
    if (doc[key] === undefined) {
      delete doc[key];
    }
  }

  return doc;
}

/**
 * Splits a list into bounded chunks for resumable HTTP and Firestore writeBatch commits.
 */
export function chunkArray<T>(items: T[], chunkSize = 250): T[][] {
  const safeSize = Math.max(1, Math.min(450, Math.floor(chunkSize)));
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += safeSize) {
    chunks.push(items.slice(i, i + safeSize));
  }
  return chunks;
}
