import { DocumentMetadata, DocumentStatus } from '../types';
import {
  EDUCATION_CATEGORIES,
  EducationCategorySlug,
  EXAMINATION_TYPES,
  RESOURCE_TYPES,
  ResourceType,
  TANZANIA_REGIONS,
} from '../data/educationPortalData';
import { formatGoogleDriveUrls, resolveDirectImageUrl } from './linkAutoDetector';
import { extractPlainText, sanitizeRichHtml } from './richText';

export const DEFAULT_BOOK_COVER_URL =
  'https://tk9rw7hjwx6mslhx.public.blob.vercel-storage.com/e4182b4c-abe8-4bcf-8222-27dbeaab2413.png';

export type BookFileSourceType = 'google_drive' | 'vercel_blob' | 'direct_pdf';

export type BooksCsvFieldKey =
  | 'title'
  | 'fileSourceType'
  | 'driveFileId'
  | 'resourceUrl'
  | 'educationLevel'
  | 'classLevel'
  | 'subject'
  | 'resourceCategory'
  | 'examinationType'
  | 'region'
  | 'academicYear'
  | 'publisher'
  | 'searchTags'
  | 'description'
  | 'learningInstructions'
  | 'thumbnailUrl'
  | 'publishStatus';

export type BooksCsvColumnMapping = Partial<Record<BooksCsvFieldKey, string>>;

export interface BooksCsvFieldSpec {
  key: BooksCsvFieldKey;
  label: string;
  required?: boolean;
  helper?: string;
  aliases: string[];
}

export const BOOKS_CLASS_OPTIONS_BY_CATEGORY: Record<EducationCategorySlug, string[]> = {
  nursery: ['Baby Class', 'Middle Class', 'Pre-Primary (Pre-Unit)'],
  primary: [
    'Standard I',
    'Standard II',
    'Standard III',
    'Standard IV (SFNA)',
    'Standard V',
    'Standard VI',
    'Standard VII (PSLE)',
  ],
  secondary: ['Form I', 'Form II (FTNA)', 'Form III', 'Form IV (CSEE)'],
  advanced: ['Form V', 'Form VI (ACSEE)', 'Form V & VI'],
  colleges: [
    'NTA Level 4 (Basic Cert)',
    'NTA Level 5 (Technician)',
    'NTA Level 6 (Ordinary Diploma)',
    'DSEE / GATCE',
  ],
  universities: [
    'Year 1 Undergraduate',
    'Year 2 Undergraduate',
    'Year 3–4 Undergraduate',
    'Postgraduate / Research',
  ],
  technical: [
    'VETA Level I',
    'VETA Level II',
    'VETA Level III',
    'Full Technician Certificate',
  ],
  professional: [
    'Foundation Level',
    'Intermediate Level',
    'Final / Board Level',
    'Executive Short Courses',
  ],
};

export const BOOKS_CSV_FIELD_SPECS: BooksCsvFieldSpec[] = [
  {
    key: 'title',
    label: 'Resource Title',
    required: true,
    helper: 'Max 200 chars',
    aliases: [
      'title',
      'resource_title',
      'resource title',
      'book_title',
      'book title',
      'name',
      'document_title',
      'file_name',
      'filename',
    ],
  },
  {
    key: 'fileSourceType',
    label: 'File Source Type',
    helper: 'Google Drive, Vercel Blob, or Direct PDF URL',
    aliases: [
      'file_source',
      'file source',
      'source_type',
      'source type',
      'file_source_type',
      'upload_source',
      'storage_type',
      'host_type',
    ],
  },
  {
    key: 'driveFileId',
    label: 'Google Drive File ID',
    helper: 'Auto-extracted from Drive URL if omitted',
    aliases: [
      'drive_file_id',
      'drive file id',
      'google_drive_file_id',
      'google drive file id',
      'gdrive_file_id',
      'gdrive_id',
      'file_id',
      'file id',
      'driveid',
    ],
  },
  {
    key: 'resourceUrl',
    label: 'PDF URL (Drive / Blob / Direct)',
    required: true,
    helper: 'HTTPS URL or valid Google Drive link',
    aliases: [
      'resource_url',
      'resource url',
      'pdf_url',
      'pdf url',
      'drive_url',
      'drive url',
      'google_drive_url',
      'google drive url',
      'gdrive_url',
      'blob_url',
      'vercel_blob_url',
      'download_url',
      'download url',
      'file_url',
      'file url',
      'direct_pdf_url',
      'web_view_link',
      'view_url',
      'url',
      'link',
    ],
  },
  {
    key: 'educationLevel',
    label: 'Education Level',
    required: true,
    aliases: [
      'education_level',
      'education level',
      'level',
      'academic_level',
      'category_slug',
      'school_level',
    ],
  },
  {
    key: 'classLevel',
    label: 'Class / Form / Program',
    aliases: [
      'class_or_form',
      'class or form',
      'class_level',
      'class level',
      'class',
      'form',
      'grade',
      'program',
      'darasa',
      'kidato',
    ],
  },
  {
    key: 'subject',
    label: 'Subject',
    required: true,
    helper: 'Auto-detects Subject, Subject Name, Somo, Jina la Somo; clear titles suggested if blank',
    aliases: [
      'subject',
      'subject_name',
      'subject name',
      'subject_title',
      'subject title',
      'somo',
      'jina_la_somo',
      'jina la somo',
      'masomo',
      'academic_subject',
      'academic subject',
      'course_name',
      'course name',
      'course',
      'discipline',
      'topic_subject',
      'topic subject',
      'learning_area',
      'learning area',
      'module',
      'field_of_study',
      'field of study',
    ],
  },
  {
    key: 'resourceCategory',
    label: 'Resource Category',
    helper: 'Defaults to Textbooks',
    aliases: [
      'resource_category',
      'resource category',
      'resource_type',
      'resource type',
      'document_type',
      'doc_type',
      'category',
      'material_type',
      'type',
    ],
  },
  {
    key: 'examinationType',
    label: 'Examination Type',
    aliases: ['examination_type', 'examination type', 'exam_type', 'exam type'],
  },
  {
    key: 'region',
    label: 'Region',
    aliases: ['region', 'mkoa', 'location'],
  },
  {
    key: 'academicYear',
    label: 'Academic Year',
    required: true,
    helper: 'Required (1990–2035)',
    aliases: [
      'academic_year',
      'academic year',
      'year',
      'publication_year',
      'publication year',
      'edition_year',
      'mwaka',
    ],
  },
  {
    key: 'publisher',
    label: 'Publisher / School / Source',
    aliases: [
      'publisher',
      'source_name',
      'source name',
      'school',
      'school_name',
      'author',
      'institution',
      'source',
      'credit',
    ],
  },
  {
    key: 'searchTags',
    label: 'Search Tags (comma-separated)',
    aliases: ['search_tags', 'search tags', 'tags', 'keywords', 'seo_tags'],
  },
  {
    key: 'description',
    label: 'Resource Description',
    aliases: [
      'resource_description',
      'resource description',
      'description',
      'summary',
      'overview',
      'details',
      'meta_description',
    ],
  },
  {
    key: 'learningInstructions',
    label: 'Learning Instructions',
    aliases: [
      'learning_instructions',
      'learning instructions',
      'study_instructions',
      'instructions',
      'how_to_use',
      'study_guide',
      'notes',
    ],
  },
  {
    key: 'thumbnailUrl',
    label: 'Cover / Thumbnail URL',
    helper: 'Uses default book cover if blank',
    aliases: [
      'thumbnail_url',
      'thumbnail url',
      'cover_url',
      'cover url',
      'cover_image',
      'image_url',
      'thumbnail',
    ],
  },
  {
    key: 'publishStatus',
    label: 'Publication Status',
    helper: 'approved, pending, or hidden',
    aliases: ['publication_status', 'publish_status', 'status', 'visibility'],
  },
];

export interface BooksImportDefaults {
  defaultSourceType: BookFileSourceType | 'auto';
  defaultCategorySlug: EducationCategorySlug;
  defaultClassOrForm: string;
  defaultResourceType: ResourceType;
  defaultExaminationType: string;
  defaultRegion: string;
  defaultAcademicYear?: number;
  defaultPublisher: string;
  defaultThumbnailUrl?: string;
  defaultStatus: DocumentStatus;
}

export type DuplicateKind =
  | 'none'
  | 'csv_drive_id'
  | 'csv_url'
  | 'db_doc_id'
  | 'db_drive_id'
  | 'db_url';

export const COMMON_BOOK_SUBJECTS: string[] = [
  'Mathematics',
  'Basic Mathematics',
  'Advanced Mathematics',
  'Additional Mathematics',
  'Physics',
  'Chemistry',
  'Biology',
  'English Language',
  'Kiswahili',
  'Civics',
  'Civic & Moral Education',
  'History',
  'Geography',
  'Commerce',
  'Book-Keeping',
  'Economics',
  'Accountancy',
  'General Studies',
  'Science & Technology',
  'Social Studies',
  'Information & Computer Studies (ICS)',
  'Agriculture',
  'Vocational Skills',
  'Nutrition & Home Economics',
  'Business Studies',
  'Business Administration',
  'Engineering Science',
  'Engineering & Technical',
  'Education & Pedagogy',
  'Law & Governance',
  'Bible Knowledge',
  'Islamic Knowledge',
  'French',
  'Arabic',
  'Chinese',
  'Fine Art',
  'Theatre Arts',
  'Music',
  'Physical Education',
  'Health & Environment',
  'General Education',
];

export type SubjectResolutionSource = 'csv' | 'suggested' | 'manual' | 'ambiguous' | 'missing';

export interface SubjectSuggestionResult {
  subject: string | null;
  status: 'suggested' | 'ambiguous' | 'missing';
  reason: string;
  candidates: string[];
}

export interface ParsedBookRow {
  rowNumber: number;
  rawTitle: string;
  title: string;
  sourceType: BookFileSourceType;
  sourceLabel: string;
  driveFileId: string | null;
  rawUrl: string;
  driveUrl: string;
  downloadUrl: string;
  normalizedUrl: string;
  candidateDocId: string;
  categorySlug: EducationCategorySlug;
  educationLevel: string;
  classOrForm: string;
  csvSubject: string;
  subject: string;
  subjectSource: SubjectResolutionSource;
  subjectNote?: string;
  subjectAmbiguousCandidates?: string[];
  resourceType: ResourceType;
  legacyDocumentType: 'Books' | 'Notes' | 'Past Papers';
  examinationType: string;
  region: string;
  academicYear: number | null;
  publisher: string;
  searchTags: string[];
  rawDescription: string;
  learningInstructions: string;
  thumbnailUrl: string;
  status: DocumentStatus;
  validationErrors: string[];
  warnings: string[];
  duplicateKind: DuplicateKind;
  duplicateReason?: string;
  matchedExistingId?: string;
  matchedExistingTitle?: string;
  possibleTitleDuplicate: boolean;
  possibleTitleMatchId?: string;
  possibleTitleMatchTitle?: string;
  possibleTitleMatchSource?: 'csv' | 'db';
  isValid: boolean;
  isHardDuplicate: boolean;
  documentPayload: DocumentMetadata | null;
}

export interface BooksDatasetSummary {
  total: number;
  validReady: number;
  invalid: number;
  hardDuplicates: number;
  csvDuplicates: number;
  dbDuplicates: number;
  possibleTitleDuplicates: number;
  subjectStats: {
    fromCsv: number;
    suggested: number;
    manual: number;
    needsReview: number;
  };
  bySource: {
    google_drive: number;
    vercel_blob: number;
    direct_pdf: number;
  };
}

export interface ExistingResourceIndex {
  existingDocIds: Set<string>;
  driveIdToDoc: Map<string, { id: string; title: string }>;
  normalizedUrlToDoc: Map<string, { id: string; title: string }>;
  normalizedTitleToDoc: Map<string, { id: string; title: string }>;
}

export interface BooksImportReportRow {
  rowNumber: number;
  title: string;
  sourceType: string;
  driveFileId: string;
  url: string;
  outcome: 'imported' | 'skipped_duplicate' | 'skipped_manual_review' | 'invalid' | 'failed';
  reason: string;
  firestoreDocId?: string;
}

function normalizeHeader(header: string): string {
  return header
    .replace(/^\uFEFF/, '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

/**
 * RFC 4180 compliant CSV parser supporting UTF-8 BOM, CRLF/LF, quoted fields,
 * escaped double quotes (""), and multiline values.
 */
export function parseBooksCsv(rawText: string): { headers: string[]; rows: string[][] } {
  const text = rawText.replace(/^\uFEFF/, '');
  const records: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      if (text[i + 1] === '\n') i += 1;
      row.push(field);
      field = '';
      if (row.some((cell) => cell.trim() !== '')) {
        records.push(row);
      }
      row = [];
    } else if (ch === '\n') {
      row.push(field);
      field = '';
      if (row.some((cell) => cell.trim() !== '')) {
        records.push(row);
      }
      row = [];
    } else {
      field += ch;
    }
  }

  row.push(field);
  if (row.some((cell) => cell.trim() !== '')) {
    records.push(row);
  }

  if (records.length === 0) {
    return { headers: [], rows: [] };
  }

  const headers = records[0].map((h) => h.trim());
  const rows = records.slice(1);
  return { headers, rows };
}

const FUZZY_EXCLUDED_ALIASES = new Set([
  'name',
  'type',
  'link',
  'note',
  'notes',
  'file',
  'source',
  'year',
]);

export function autoDetectBooksColumnMapping(headers: string[]): BooksCsvColumnMapping {
  const mapping: BooksCsvColumnMapping = {};
  const normalizedHeaders = headers.map((h) => ({ raw: h, norm: normalizeHeader(h) }));
  const usedHeaders = new Set<string>();

  for (const spec of BOOKS_CSV_FIELD_SPECS) {
    for (const alias of spec.aliases) {
      const aliasNorm = normalizeHeader(alias);
      const hit = normalizedHeaders.find((h) => h.norm === aliasNorm && !usedHeaders.has(h.raw));
      if (hit) {
        mapping[spec.key] = hit.raw;
        usedHeaders.add(hit.raw);
        break;
      }
    }
  }

  for (const spec of BOOKS_CSV_FIELD_SPECS) {
    if (mapping[spec.key]) continue;
    for (const alias of spec.aliases) {
      const aliasNorm = normalizeHeader(alias);
      if (aliasNorm.length < 4 || FUZZY_EXCLUDED_ALIASES.has(aliasNorm)) continue;
      const hit = normalizedHeaders.find(
        (h) =>
          !usedHeaders.has(h.raw) &&
          h.norm.length >= 4 &&
          (h.norm.includes(aliasNorm) || aliasNorm.includes(h.norm))
      );
      if (hit) {
        mapping[spec.key] = hit.raw;
        usedHeaders.add(hit.raw);
        break;
      }
    }
  }

  return mapping;
}

function isGoogleDriveHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return (
    host === 'drive.google.com' ||
    host === 'docs.google.com' ||
    host === 'drive.usercontent.google.com' ||
    host === 'lh3.googleusercontent.com'
  );
}

export function isGoogleDriveFolderUrl(rawUrl?: string): boolean {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return isGoogleDriveHost(parsed.hostname) && /\/drive\/(?:u\/\d+\/)?folders\//i.test(parsed.pathname);
  } catch {
    return /drive\.google\.com\/.*\/folders\//i.test(trimmed);
  }
}

export function parseSafeHttpUrl(rawUrl?: string): { url: URL; normalized: string } | null {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (!parsed.hostname || parsed.username || parsed.password) return null;
    return { url: parsed, normalized: parsed.href };
  } catch {
    return null;
  }
}

export function extractBookDriveFileId(rawId?: string, rawUrl?: string): string | null {
  const candidateId = (rawId || '').trim();
  if (candidateId && /^[a-zA-Z0-9_-]{10,120}$/.test(candidateId) && !candidateId.includes('http')) {
    return candidateId;
  }

  const patterns = [
    /\/file\/d\/([a-zA-Z0-9_-]{10,120})/,
    /\/d\/([a-zA-Z0-9_-]{10,120})/,
    /[?&]id=([a-zA-Z0-9_-]{10,120})/,
    /\/open\?id=([a-zA-Z0-9_-]{10,120})/,
  ];

  // If rawId itself happens to be a Google Drive URL, extract from it only when on a Google host
  if (candidateId && /^https?:\/\//i.test(candidateId)) {
    const parsedIdUrl = parseSafeHttpUrl(candidateId);
    if (parsedIdUrl && isGoogleDriveHost(parsedIdUrl.url.hostname) && !isGoogleDriveFolderUrl(candidateId)) {
      for (const pattern of patterns) {
        const match = parsedIdUrl.normalized.match(pattern);
        if (match?.[1]) return match[1];
      }
    }
  }

  // Only extract Drive IDs from rawUrl when hostname is actually Google Drive/Docs
  const trimmedUrl = (rawUrl || '').trim();
  if (trimmedUrl) {
    const parsed = parseSafeHttpUrl(trimmedUrl);
    if (parsed && isGoogleDriveHost(parsed.url.hostname) && !isGoogleDriveFolderUrl(trimmedUrl)) {
      for (const pattern of patterns) {
        const match = parsed.normalized.match(pattern);
        if (match?.[1]) return match[1];
      }
    }
  }

  if (candidateId && /^[a-zA-Z0-9_-]{6,120}$/.test(candidateId) && !candidateId.includes('http') && !candidateId.includes('/') && !candidateId.includes('.')) {
    return candidateId;
  }
  return null;
}

export function detectBookFileSource(
  rawSourceType: string,
  rawUrl: string,
  driveFileId: string | null,
  fallback: BookFileSourceType | 'auto' = 'auto'
): BookFileSourceType {
  const sourceLower = (rawSourceType || '').trim().toLowerCase();
  const parsedUrl = parseSafeHttpUrl(rawUrl);
  const hostLower = parsedUrl?.url.hostname.toLowerCase() || '';

  if (sourceLower.includes('drive') || sourceLower.includes('gdrive') || sourceLower.includes('google')) {
    return 'google_drive';
  }
  if (sourceLower.includes('blob') || sourceLower.includes('vercel')) {
    return 'vercel_blob';
  }
  if (sourceLower.includes('direct') || sourceLower.includes('pdf url') || sourceLower.includes('http')) {
    return 'direct_pdf';
  }

  if (driveFileId || (hostLower && isGoogleDriveHost(hostLower))) {
    return 'google_drive';
  }
  if (hostLower.endsWith('.blob.vercel-storage.com') || hostLower === 'blob.vercel-storage.com') {
    return 'vercel_blob';
  }
  if (fallback !== 'auto') {
    return fallback;
  }
  return 'direct_pdf';
}

export function getBookSourceLabel(sourceType: BookFileSourceType): string {
  switch (sourceType) {
    case 'google_drive':
      return 'Google Drive';
    case 'vercel_blob':
      return 'Vercel Blob';
    default:
      return 'Direct PDF URL';
  }
}

export function normalizeResourceUrl(rawUrl: string, driveFileId?: string | null): string {
  const trimmed = (rawUrl || '').trim();
  const detectedDrive = driveFileId || extractBookDriveFileId('', trimmed);
  if (detectedDrive) {
    return `https://drive.google.com/file/d/${detectedDrive}`;
  }
  if (!trimmed) return '';
  const parsedInfo = parseSafeHttpUrl(trimmed);
  if (parsedInfo) {
    const parsed = parsedInfo.url;
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    const pathname = parsed.pathname.replace(/\/+$/, '');
    const filteredParams = new URLSearchParams();
    parsed.searchParams.forEach((value, key) => {
      if (!/^utm_/i.test(key) && key.toLowerCase() !== 'usp') {
        filteredParams.append(key, value);
      }
    });
    filteredParams.sort();
    const search = filteredParams.toString();
    return `${parsed.protocol.toLowerCase()}//${host}${pathname}${search ? `?${search}` : ''}`;
  }
  return trimmed.toLowerCase().replace(/#.*$/, '').replace(/\/+$/, '');
}

export function normalizeTitleForComparison(title: string): string {
  return (title || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\.pdf$/i, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function stableHash(input: string): string {
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}`;
}

/**
 * Generates a Firestore-safe deterministic document ID (<= 128 chars, ^[a-zA-Z0-9_-]+$)
 * aligned with existing `gdrive_` IDs so Drive PDFs never collide with or duplicate
 * existing records in `documents`.
 */
export function makeBookFirestoreDocId(
  sourceType: BookFileSourceType,
  driveFileId: string | null,
  normalizedUrl: string
): string {
  if (sourceType === 'google_drive' && driveFileId) {
    const sanitized = driveFileId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 118);
    return `gdrive_${sanitized}`;
  }
  const prefix = sourceType === 'vercel_blob' ? 'bookblob_' : 'bookurl_';
  return `${prefix}${stableHash(normalizedUrl || String(Date.now()))}`;
}

export function resolveCategorySlug(
  rawLevel: string,
  fallbackSlug: EducationCategorySlug = 'secondary',
  classHint?: string
): EducationCategorySlug {
  const combined = `${rawLevel || ''} ${classHint || ''}`.trim().toLowerCase();
  if (!combined) return fallbackSlug;

  const exactSlug = EDUCATION_CATEGORIES.find((c) => c.slug === rawLevel.trim().toLowerCase());
  if (exactSlug) return exactSlug.slug;

  if (combined.includes('nursery') || combined.includes('pre-primary') || combined.includes('awali') || combined.includes('chekechea')) {
    return 'nursery';
  }
  if (combined.includes('primary') || combined.includes('msingi') || combined.includes('standard') || combined.includes('std') || combined.includes('darasa') || combined.includes('psle') || combined.includes('sfna')) {
    return 'primary';
  }
  if (combined.includes('advanced') || combined.includes('a-level') || combined.includes('a level') || combined.includes('acsee') || combined.includes('form v') || combined.includes('form vi') || combined.includes('form 5') || combined.includes('form 6') || combined.includes('kidato cha 5') || combined.includes('kidato cha 6')) {
    return 'advanced';
  }
  if (combined.includes('university') || combined.includes('universities') || combined.includes('chuo kikuu') || combined.includes('vyuo vikuu') || combined.includes('undergraduate') || combined.includes('bachelor') || combined.includes('postgraduate')) {
    return 'universities';
  }
  if (combined.includes('college') || combined.includes('colleges') || combined.includes('nactvet') || combined.includes('nta level') || combined.includes('diploma') || combined.includes('vyuo vya kati') || combined.includes('teacher') || combined.includes('ualimu')) {
    return 'colleges';
  }
  if (combined.includes('veta') || combined.includes('technical') || combined.includes('vocational') || combined.includes('ufundi')) {
    return 'technical';
  }
  if (combined.includes('professional') || combined.includes('cpa') || combined.includes('nbaa') || combined.includes('executive')) {
    return 'professional';
  }
  if (combined.includes('secondary') || combined.includes('o-level') || combined.includes('o level') || combined.includes('sekondari') || combined.includes('csee') || combined.includes('ftna') || combined.includes('form 1') || combined.includes('form 2') || combined.includes('form 3') || combined.includes('form 4') || combined.includes('form i') || combined.includes('form ii') || combined.includes('form iii') || combined.includes('form iv')) {
    return 'secondary';
  }
  return fallbackSlug;
}

export function resolveBookResourceType(
  rawCategory: string,
  fallback: ResourceType = 'Textbooks'
): ResourceType {
  const trimmed = (rawCategory || '').trim();
  if (!trimmed) return fallback;

  const exact = RESOURCE_TYPES.find((rt) => rt.toLowerCase() === trimmed.toLowerCase());
  if (exact) return exact;

  const lower = trimmed.toLowerCase();
  if (lower.includes('textbook') || lower.includes('book') || lower.includes('vitabu') || lower.includes('kitabu')) return 'Textbooks';
  if (lower.includes('study note') || lower.includes('notisi') || lower.includes('note')) return 'Study Notes';
  if (lower.includes('lesson plan') || lower.includes('andalio')) return 'Lesson Plans';
  if (lower.includes('scheme of work') || lower.includes('schemes of work') || lower.includes('azimio')) return 'Schemes of Work';
  if (lower.includes('teaching guide') || lower.includes('teacher')) return 'Teaching Guides';
  if (lower.includes('practical')) return 'Practical Guides';
  if (lower.includes('college') || lower.includes('university')) return 'College & University Resources';
  if (lower.includes('reference') || lower.includes('dictionary') || lower.includes('kamusi') || lower.includes('syllabus') || lower.includes('guide')) return 'Reference Materials';
  if (lower.includes('marking')) return 'Marking Schemes';
  if (lower.includes('pre-necta')) return 'Pre-NECTA Examinations';
  if (lower.includes('mock')) return 'Regional Mock Examinations';
  if (lower.includes('school exam') || lower.includes('terminal') || lower.includes('annual')) return 'School Examinations';
  if (lower.includes('necta') || lower.includes('past paper')) return 'NECTA Past Papers';

  return fallback;
}

function getLegacyDocTypeAndShortType(resourceType: ResourceType): {
  legacyDocumentType: 'Books' | 'Notes' | 'Past Papers';
  shortType: string;
} {
  if (resourceType === 'Textbooks') {
    return { legacyDocumentType: 'Books', shortType: 'Books' };
  }
  if (resourceType === 'NECTA Past Papers' || resourceType === 'Marking Schemes') {
    return { legacyDocumentType: 'Past Papers', shortType: 'NECTA' };
  }
  if (resourceType === 'Regional Mock Examinations' || resourceType === 'Pre-NECTA Examinations') {
    return { legacyDocumentType: 'Past Papers', shortType: 'Mock' };
  }
  if (resourceType === 'School Examinations') {
    return { legacyDocumentType: 'Past Papers', shortType: 'Terminal' };
  }
  return { legacyDocumentType: 'Notes', shortType: 'Notes' };
}

function parseAcademicYear(raw: string, fallbackYear?: number): number | null {
  const cleaned = (raw || '').trim();
  if (cleaned) {
    const match = cleaned.match(/\b(19[9]\d|20[0-3]\d)\b/);
    if (match) {
      const y = Number(match[1]);
      if (y >= 1990 && y <= 2035) return y;
    }
    const numeric = Number(cleaned);
    if (Number.isInteger(numeric) && numeric >= 1990 && numeric <= 2035) {
      return numeric;
    }
    return null;
  }
  if (fallbackYear && Number.isInteger(fallbackYear) && fallbackYear >= 1990 && fallbackYear <= 2035) {
    return fallbackYear;
  }
  return null;
}

function parseCommaTags(raw: string): string[] {
  if (!raw || !raw.trim()) return [];
  return Array.from(
    new Set(
      raw
        .split(/[,;|]/)
        .map((t) => t.trim())
        .filter(Boolean)
    )
  );
}

function parsePublishStatus(raw: string, fallback: DocumentStatus): DocumentStatus {
  const lower = (raw || '').trim().toLowerCase();
  if (!lower) return fallback;
  if (lower === 'approved' || lower === 'published' || lower === 'live') return 'approved';
  if (lower === 'hidden' || lower === 'private' || lower === 'mficho') return 'hidden';
  if (lower === 'pending' || lower === 'draft' || lower === 'review') return 'pending';
  return fallback;
}

function isPlaceholderUrl(url: string): boolean {
  const lower = url.toLowerCase();
  return lower.includes('orimi.com/pdf-test.pdf') || lower.includes('example.com');
}

function escapeSimpleHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const GENERAL_OR_TEACHER_TRAINING_PATTERNS: RegExp[] = [
  /\bteacher[\s_-]*training\b/i,
  /\bteacher[\s_-]*education\b/i,
  /\bteacher[\s_-]*college\b/i,
  /\bdiploma[\s_-]*in[\s_-]*education\b/i,
  /\bcertificate[\s_-]*in[\s_-]*education\b/i,
  /\bbachelor[\s_-]*of[\s_-]*education\b/i,
  /\beducation[\s_-]*policy\b/i,
  /\bsera[\s_-]*ya[\s_-]*elimu\b/i,
  /\bcurriculum[\s_-]*(?:framework|overview|reform|review|guide)\b/i,
  /\b(?:national|competence[\s_-]*based|general)[\s_-]*curriculum\b/i,
  /\bmtaala\b/i,
  /\bassessment[\s_-]*framework\b/i,
  /\ball[\s_-]*subjects\b/i,
  /\bmasomo[\s_-]*yote\b/i,
  /\bcombined[\s_-]*subjects\b/i,
  /\bmulti[\s_-]*subject\b/i,
  /\bualimu\b/i,
  /\bpedagogy\b/i,
  /\bteaching[\s_-]*methods\b/i,
  /\bschool[\s_-]*management\b/i,
  /\bacademic[\s_-]*calendar\b/i,
  /\btimetable\b/i,
  /\borientation[\s_-]*guide\b/i,
  /\bgeneral[\s_-]*handbook\b/i,
];

interface SubjectMatchRule {
  subject: string;
  patterns: RegExp[];
  supersedes?: string[];
}

const SUBJECT_MATCH_RULES: SubjectMatchRule[] = [
  {
    subject: 'Additional Mathematics',
    patterns: [/\badditional[\s_-]*math(?:ematics)?\b/i],
    supersedes: ['Mathematics'],
  },
  {
    subject: 'Basic Mathematics',
    patterns: [/\bbasic[\s_-]*math(?:ematics)?\b/i, /\bb[\s_-]*math\b/i],
    supersedes: ['Mathematics'],
  },
  {
    subject: 'Advanced Mathematics',
    patterns: [/\badvanced[\s_-]*math(?:ematics)?\b/i],
    supersedes: ['Mathematics'],
  },
  {
    subject: 'Mathematics',
    patterns: [/\bmathematics\b/i, /\bhisabati\b/i, /\bmaths\b/i],
  },
  {
    subject: 'Physics',
    patterns: [/\bphysics\b/i, /\bfizikia\b/i],
  },
  {
    subject: 'Chemistry',
    patterns: [/\bchemistry\b/i, /\bkemia\b/i],
  },
  {
    subject: 'Biology',
    patterns: [/\bbiology\b/i, /\bbaiolojia\b/i],
  },
  {
    subject: 'English Language',
    patterns: [/\benglish(?:[\s_-]*language)?\b/i, /\bkiingereza\b/i],
  },
  {
    subject: 'Kiswahili',
    patterns: [/\bkiswahili\b/i, /\bswahili\b/i],
  },
  {
    subject: 'Civic & Moral Education',
    patterns: [/\bcivic(?:s)?[\s_-]*(?:and|&)[\s_-]*moral(?:s)?(?:[\s_-]*education)?\b/i, /\buraia[\s_-]*na[\s_-]*maadili\b/i],
    supersedes: ['Civics'],
  },
  {
    subject: 'Civics',
    patterns: [/\bcivics\b/i, /\buraia\b/i],
  },
  {
    subject: 'History',
    patterns: [/\bhistory\b/i, /\bhistoria\b/i],
  },
  {
    subject: 'Geography',
    patterns: [/\bgeography\b/i, /\bjiografia\b/i],
  },
  {
    subject: 'Commerce',
    patterns: [/\bcommerce\b/i, /\bbiashara\b/i],
  },
  {
    subject: 'Book-Keeping',
    patterns: [/\bbook[\s_-]*keeping\b/i, /\butunzaji[\s_-]*wa[\s_-]*fedha\b/i],
  },
  {
    subject: 'Economics',
    patterns: [/\beconomics\b/i, /\buchumi\b/i],
  },
  {
    subject: 'Accountancy',
    patterns: [/\baccountancy\b/i, /\baccounting\b/i, /\buhasibu\b/i],
  },
  {
    subject: 'General Studies',
    patterns: [/\bgeneral[\s_-]*studies\b/i],
  },
  {
    subject: 'Science & Technology',
    patterns: [/\bscience[\s_-]*(?:and|&)[\s_-]*technology\b/i, /\bsayansi[\s_-]*na[\s_-]*teknolojia\b/i],
  },
  {
    subject: 'Social Studies',
    patterns: [/\bsocial[\s_-]*studies\b/i, /\bmaarifa[\s_-]*ya[\s_-]*jamii\b/i],
  },
  {
    subject: 'Information & Computer Studies (ICS)',
    patterns: [
      /\binformation[\s_-]*(?:and|&)[\s_-]*computer[\s_-]*studies\b/i,
      /\bcomputer[\s_-]*studies\b/i,
      /\bcomputer[\s_-]*science\b/i,
      /\btehama\b/i,
      /\bict\b/i,
    ],
  },
  {
    subject: 'Agriculture',
    patterns: [/\bagriculture\b/i, /\bagricultural[\s_-]*science\b/i, /\bkilimo\b/i],
  },
  {
    subject: 'Vocational Skills',
    patterns: [/\bvocational[\s_-]*skills\b/i, /\bstadi[\s_-]*za[\s_-]*kazi\b/i],
  },
  {
    subject: 'Nutrition & Home Economics',
    patterns: [/\bfood[\s_-]*(?:and|&)[\s_-]*(?:human[\s_-]*)?nutrition\b/i, /\bhome[\s_-]*economics\b/i, /\blishe\b/i],
  },
  {
    subject: 'Business Studies',
    patterns: [/\bbusiness[\s_-]*studies\b/i],
  },
  {
    subject: 'Business Administration',
    patterns: [/\bbusiness[\s_-]*administration\b/i],
  },
  {
    subject: 'Engineering Science',
    patterns: [/\bengineering[\s_-]*science\b/i],
  },
  {
    subject: 'Bible Knowledge',
    patterns: [/\bbible[\s_-]*knowledge\b/i, /\belimu[\s_-]*ya[\s_-]*dini[\s_-]*ya[\s_-]*kikristo\b/i],
  },
  {
    subject: 'Islamic Knowledge',
    patterns: [/\bislamic[\s_-]*knowledge\b/i, /\belimu[\s_-]*ya[\s_-]*dini[\s_-]*ya[\s_-]*kiislamu\b/i],
  },
  {
    subject: 'French',
    patterns: [/\bfrench\b/i, /\bkifaransa\b/i],
  },
  {
    subject: 'Arabic',
    patterns: [/\barabic\b/i, /\bkiarabu\b/i],
  },
  {
    subject: 'Chinese',
    patterns: [/\bchinese\b/i, /\bkichina\b/i],
  },
  {
    subject: 'Fine Art',
    patterns: [/\bfine[\s_-]*art\b/i],
  },
  {
    subject: 'Theatre Arts',
    patterns: [/\btheatre[\s_-]*arts\b/i],
  },
  {
    subject: 'Music',
    patterns: [/\bmusic\b/i, /\bmuziki\b/i],
  },
  {
    subject: 'Physical Education',
    patterns: [/\bphysical[\s_-]*education\b/i, /\bmichezo\b/i],
  },
  {
    subject: 'Health & Environment',
    patterns: [/\bhealth[\s_-]*(?:and|&)[\s_-]*environment\b/i, /\bafya[\s_-]*na[\s_-]*mazingira\b/i],
  },
];

function findMatchedSubjects(rawText: string): string[] {
  const normalized = (rawText || '')
    .replace(/\.pdf$/i, '')
    .replace(/[_/\\]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!normalized) return [];

  const matched = new Map<string, SubjectMatchRule>();
  for (const rule of SUBJECT_MATCH_RULES) {
    if (rule.patterns.some((pat) => pat.test(normalized))) {
      matched.set(rule.subject, rule);
    }
  }

  // Remove generic subjects superseded by a more specific match (e.g. Basic Mathematics -> Mathematics)
  for (const rule of matched.values()) {
    if (rule.supersedes) {
      for (const sup of rule.supersedes) {
        matched.delete(sup);
      }
    }
  }

  return Array.from(matched.keys());
}

/**
 * Conservatively suggests a Subject from a resource title or non-Drive filename ONLY
 * when a single clear academic subject matches and the document is not general curriculum
 * or teacher-training material.
 */
export function suggestSubjectFromText(
  title: string,
  filenameHint?: string
): SubjectSuggestionResult {
  const combined = `${title || ''} ${filenameHint || ''}`.replace(/[_/\\]+/g, ' ').trim();
  if (!combined) {
    return {
      subject: null,
      status: 'missing',
      reason: 'No subject column or clear title/filename hint found — enter Subject manually.',
      candidates: [],
    };
  }

  const titleMatches = findMatchedSubjects(title || '');
  const isGeneralOrTeacherDoc = GENERAL_OR_TEACHER_TRAINING_PATTERNS.some((pat) => pat.test(combined));
  if (isGeneralOrTeacherDoc) {
    const candidates = titleMatches.length > 0 ? titleMatches : findMatchedSubjects(filenameHint || '');
    return {
      subject: null,
      status: 'ambiguous',
      reason: 'General curriculum, handbook, or teacher-training document — select Subject manually.',
      candidates,
    };
  }

  const matches = titleMatches.length > 0 ? titleMatches : findMatchedSubjects(filenameHint || '');
  if (matches.length === 1) {
    const sourceLabel = titleMatches.length > 0 ? 'title' : 'filename';
    return {
      subject: matches[0],
      status: 'suggested',
      reason: `Suggested "${matches[0]}" from clear ${sourceLabel} match.`,
      candidates: matches,
    };
  }

  if (matches.length > 1) {
    return {
      subject: null,
      status: 'ambiguous',
      reason: `Multiple subjects detected (${matches.join(', ')}) — select Subject manually.`,
      candidates: matches,
    };
  }

  return {
    subject: null,
    status: 'missing',
    reason: 'Could not determine a clear Subject from title or filename — enter Subject manually.',
    candidates: [],
  };
}

export function parseAndValidateBooksDataset(opts: {
  headers: string[];
  rows: string[][];
  mapping: BooksCsvColumnMapping;
  defaults: BooksImportDefaults;
  adminUid: string;
  adminName: string;
  batchId: string;
  existingIndex?: ExistingResourceIndex;
  subjectOverrides?: Record<number, string>;
}): { rows: ParsedBookRow[]; summary: BooksDatasetSummary } {
  const headerIndex = new Map<string, number>();
  opts.headers.forEach((h, idx) => headerIndex.set(h, idx));

  const getCell = (row: string[], key: BooksCsvFieldKey): string => {
    const col = opts.mapping[key];
    if (!col) return '';
    const idx = headerIndex.get(col);
    if (idx === undefined) return '';
    return (row[idx] ?? '').trim();
  };

  const seenDriveIds = new Set<string>();
  const seenUrls = new Set<string>();
  const seenTitles = new Map<string, { rowNumber: number; title: string }>();

  const existing = opts.existingIndex;
  const baseNow = Date.now();
  const parsedRows: ParsedBookRow[] = [];

  opts.rows.forEach((row, index) => {
    const rowNumber = index + 2;
    const validationErrors: string[] = [];
    const warnings: string[] = [];

    const rawTitle = getCell(row, 'title');
    const title = rawTitle.replace(/\s+/g, ' ').trim().slice(0, 200);
    if (!title) {
      validationErrors.push('Resource Title is required.');
    } else if (rawTitle.trim().length > 200) {
      warnings.push('Title exceeded 200 characters and was trimmed to match Firestore rules.');
    }

    const rawSourceType = getCell(row, 'fileSourceType');
    const rawFileId = getCell(row, 'driveFileId');
    const rawUrl = getCell(row, 'resourceUrl');

    const parsedRawUrl = parseSafeHttpUrl(rawUrl);
    const rawDriveFileId = extractBookDriveFileId(rawFileId, rawUrl);
    const sourceType = detectBookFileSource(rawSourceType, rawUrl, rawDriveFileId, opts.defaults.defaultSourceType);
    const sourceLabel = getBookSourceLabel(sourceType);
    // Only keep a Drive File ID when the source is actually Google Drive
    const driveFileId = sourceType === 'google_drive' ? rawDriveFileId : null;

    let driveUrl = '';
    let downloadUrl = '';

    if (sourceType === 'google_drive') {
      if (rawUrl && isGoogleDriveFolderUrl(rawUrl)) {
        validationErrors.push('Google Drive folder links are not supported — provide a direct PDF file link or File ID.');
      } else if (!driveFileId && !rawUrl) {
        validationErrors.push('Google Drive File ID or Drive URL is required.');
      } else if (driveFileId) {
        const formatted = formatGoogleDriveUrls(`https://drive.google.com/file/d/${driveFileId}/view`);
        driveUrl = formatted.embedUrl;
        downloadUrl = formatted.directUrl;
      } else if (!parsedRawUrl) {
        validationErrors.push('Invalid Google Drive link or missing valid Drive File ID.');
      } else {
        const formatted = formatGoogleDriveUrls(parsedRawUrl.normalized);
        driveUrl = formatted.embedUrl;
        downloadUrl = formatted.directUrl;
        if (parsedRawUrl.url.protocol === 'http:') {
          warnings.push('Google Drive URL used HTTP instead of HTTPS.');
        }
      }
    } else {
      if (!parsedRawUrl) {
        validationErrors.push(`Valid HTTP/HTTPS URL (no credentials) is required for ${sourceLabel}.`);
      } else {
        driveUrl = parsedRawUrl.normalized;
        downloadUrl = parsedRawUrl.normalized;
        if (parsedRawUrl.url.protocol === 'http:') {
          warnings.push(`${sourceLabel} uses insecure HTTP; HTTPS is strongly recommended.`);
        }
      }
    }

    if (rawUrl && isPlaceholderUrl(rawUrl)) {
      validationErrors.push('Placeholder/test URLs (orimi.com / example.com) are not allowed.');
    }
    if (
      sourceType === 'vercel_blob' &&
      parsedRawUrl &&
      !parsedRawUrl.url.hostname.toLowerCase().endsWith('.blob.vercel-storage.com')
    ) {
      warnings.push('Source marked as Vercel Blob, though URL does not match *.blob.vercel-storage.com.');
    }

    const normalizedUrl = normalizeResourceUrl(rawUrl || downloadUrl, driveFileId);
    const candidateDocId = makeBookFirestoreDocId(sourceType, driveFileId, normalizedUrl);

    const rawLevel = getCell(row, 'educationLevel');
    const rawClass = getCell(row, 'classLevel');
    const categorySlug = resolveCategorySlug(rawLevel, opts.defaults.defaultCategorySlug, rawClass);
    const categoryObj = EDUCATION_CATEGORIES.find((c) => c.slug === categorySlug);
    const educationLevel = categoryObj?.title || 'Secondary Education';
    const classOrForm =
      rawClass ||
      opts.defaults.defaultClassOrForm ||
      (BOOKS_CLASS_OPTIONS_BY_CATEGORY[categorySlug]?.[0] ?? 'All Levels');

    const csvSubject = getCell(row, 'subject').trim().slice(0, 100);
    const hasManualOverride =
      opts.subjectOverrides !== undefined &&
      Object.prototype.hasOwnProperty.call(opts.subjectOverrides, rowNumber);
    const manualSubjectValue = hasManualOverride
      ? (opts.subjectOverrides![rowNumber] ?? '').trim().slice(0, 100)
      : '';

    let subject = '';
    let subjectSource: SubjectResolutionSource = 'missing';
    let subjectNote: string | undefined;
    let subjectAmbiguousCandidates: string[] | undefined;

    if (hasManualOverride) {
      if (manualSubjectValue) {
        subject = manualSubjectValue;
        subjectSource = 'manual';
        subjectNote = 'Set manually by administrator.';
      } else {
        subject = '';
        subjectSource = 'missing';
        subjectNote = 'Subject cleared manually — enter a non-empty Subject before importing.';
        validationErrors.push('Subject is required (matches UploadView validation).');
      }
    } else if (csvSubject) {
      subject = csvSubject;
      subjectSource = 'csv';
    } else {
      // Extract filename hint only from non-Drive URLs so random Drive IDs never influence subject matching
      let filenameHint = '';
      if (parsedRawUrl && sourceType !== 'google_drive') {
        const lastSeg = parsedRawUrl.url.pathname.split('/').filter(Boolean).pop() || '';
        try {
          filenameHint = decodeURIComponent(lastSeg);
        } catch {
          filenameHint = lastSeg;
        }
      }
      const suggestion = suggestSubjectFromText(title || rawTitle, filenameHint);
      if (suggestion.status === 'suggested' && suggestion.subject) {
        subject = suggestion.subject.slice(0, 100);
        subjectSource = 'suggested';
        subjectNote = suggestion.reason;
        warnings.push(suggestion.reason);
      } else if (suggestion.status === 'ambiguous') {
        subject = '';
        subjectSource = 'ambiguous';
        subjectNote = suggestion.reason;
        subjectAmbiguousCandidates = suggestion.candidates;
        validationErrors.push(`Subject is required: ${suggestion.reason}`);
      } else {
        subject = '';
        subjectSource = 'missing';
        subjectNote = suggestion.reason;
        validationErrors.push('Subject is required (matches UploadView validation). Enter it manually in Preview or Validation.');
      }
    }

    const rawResourceCategory = getCell(row, 'resourceCategory');
    const resourceType = resolveBookResourceType(rawResourceCategory, opts.defaults.defaultResourceType);
    const { legacyDocumentType, shortType } = getLegacyDocTypeAndShortType(resourceType);

    const rawExamType = getCell(row, 'examinationType');
    const examinationType =
      rawExamType && EXAMINATION_TYPES.some((et) => et.toLowerCase() === rawExamType.toLowerCase())
        ? EXAMINATION_TYPES.find((et) => et.toLowerCase() === rawExamType.toLowerCase())!
        : rawExamType || opts.defaults.defaultExaminationType || 'Curriculum / Non-Exam';

    const rawRegion = getCell(row, 'region');
    const region =
      rawRegion && TANZANIA_REGIONS.some((r) => r.toLowerCase() === rawRegion.toLowerCase())
        ? TANZANIA_REGIONS.find((r) => r.toLowerCase() === rawRegion.toLowerCase())!
        : rawRegion || opts.defaults.defaultRegion || 'National (NECTA)';

    const rawYear = getCell(row, 'academicYear');
    const academicYear = parseAcademicYear(rawYear, opts.defaults.defaultAcademicYear);
    if (!academicYear) {
      validationErrors.push('Academic Year is required and must be between 1990 and 2035.');
    }

    const publisher = (
      getCell(row, 'publisher') ||
      opts.defaults.defaultPublisher ||
      opts.adminName ||
      'Lupanulla Elimu Hub'
    )
      .trim()
      .slice(0, 200);
    const userTags = parseCommaTags(getCell(row, 'searchTags'));

    const rawDescription = getCell(row, 'description');
    const learningInstructions = getCell(row, 'learningInstructions').trim().slice(0, 4000);

    const rawThumb = getCell(row, 'thumbnailUrl');
    const defaultThumb = (opts.defaults.defaultThumbnailUrl || '').trim();
    const parsedDefaultThumb = parseSafeHttpUrl(defaultThumb);
    let thumbnailUrl = '';
    if (rawThumb) {
      const parsedThumb = parseSafeHttpUrl(rawThumb);
      if (parsedThumb) {
        thumbnailUrl = resolveDirectImageUrl(parsedThumb.normalized);
      } else {
        warnings.push('Thumbnail URL was ignored because it is not a valid HTTP/HTTPS URL.');
        if (parsedDefaultThumb) {
          thumbnailUrl = resolveDirectImageUrl(parsedDefaultThumb.normalized);
        }
      }
    } else if (parsedDefaultThumb) {
      thumbnailUrl = resolveDirectImageUrl(parsedDefaultThumb.normalized);
    }

    const status = parsePublishStatus(getCell(row, 'publishStatus'), opts.defaults.defaultStatus);

    let duplicateKind: DuplicateKind = 'none';
    let duplicateReason: string | undefined;
    let matchedExistingId: string | undefined;
    let matchedExistingTitle: string | undefined;

    if (existing) {
      if (existing.existingDocIds.has(candidateDocId)) {
        duplicateKind = 'db_doc_id';
        duplicateReason = `Already exists in Firestore (doc ID: ${candidateDocId})`;
        matchedExistingId = candidateDocId;
      } else if (driveFileId && existing.driveIdToDoc.has(driveFileId)) {
        const hit = existing.driveIdToDoc.get(driveFileId)!;
        duplicateKind = 'db_drive_id';
        duplicateReason = `Google Drive File ID already exists in Firestore ("${hit.title}")`;
        matchedExistingId = hit.id;
        matchedExistingTitle = hit.title;
      } else if (normalizedUrl && existing.normalizedUrlToDoc.has(normalizedUrl)) {
        const hit = existing.normalizedUrlToDoc.get(normalizedUrl)!;
        duplicateKind = 'db_url';
        duplicateReason = `URL already exists in Firestore ("${hit.title}")`;
        matchedExistingId = hit.id;
        matchedExistingTitle = hit.title;
      }
    }

    if (duplicateKind === 'none') {
      if (driveFileId && seenDriveIds.has(driveFileId)) {
        duplicateKind = 'csv_drive_id';
        duplicateReason = `Duplicate Google Drive File ID within uploaded CSV (${driveFileId})`;
      } else if (normalizedUrl && seenUrls.has(normalizedUrl)) {
        duplicateKind = 'csv_url';
        duplicateReason = `Duplicate URL within uploaded CSV`;
      }
    }

    if (driveFileId) seenDriveIds.add(driveFileId);
    if (normalizedUrl) seenUrls.add(normalizedUrl);

    let possibleTitleDuplicate = false;
    let possibleTitleMatchId: string | undefined;
    let possibleTitleMatchTitle: string | undefined;
    let possibleTitleMatchSource: 'csv' | 'db' | undefined;

    const normTitle = normalizeTitleForComparison(title);
    if (duplicateKind === 'none' && normTitle.length >= 4) {
      if (existing?.normalizedTitleToDoc.has(normTitle)) {
        const hit = existing.normalizedTitleToDoc.get(normTitle)!;
        possibleTitleDuplicate = true;
        possibleTitleMatchId = hit.id;
        possibleTitleMatchTitle = hit.title;
        possibleTitleMatchSource = 'db';
      } else if (seenTitles.has(normTitle)) {
        const hit = seenTitles.get(normTitle)!;
        possibleTitleDuplicate = true;
        possibleTitleMatchTitle = `Row ${hit.rowNumber}: ${hit.title}`;
        possibleTitleMatchSource = 'csv';
      }
    }
    if (normTitle.length >= 4 && !seenTitles.has(normTitle)) {
      seenTitles.set(normTitle, { rowNumber, title });
    }

    const isValid = validationErrors.length === 0;
    const isHardDuplicate = duplicateKind !== 'none';

    let documentPayload: DocumentMetadata | null = null;
    if (isValid && academicYear) {
      const boundedDesc = rawDescription.trim().slice(0, 6000);
      const boundedInstructions = learningInstructions.trim().slice(0, 4000);
      if (rawDescription.trim().length > 6000) {
        warnings.push('Description exceeded 6,000 characters and was safely trimmed.');
      }
      const htmlParts: string[] = [];
      if (boundedDesc) {
        htmlParts.push(`<p>${escapeSimpleHtml(boundedDesc).replace(/\r?\n/g, '<br/>')}</p>`);
      }
      if (boundedInstructions) {
        htmlParts.push(
          `<h3>Learning Instructions</h3><p>${escapeSimpleHtml(boundedInstructions).replace(/\r?\n/g, '<br/>')}</p>`
        );
      }
      const rawSanitizedHtml = htmlParts.length > 0 ? sanitizeRichHtml(htmlParts.join('\n')) : '';
      const descriptionHtml = rawSanitizedHtml.length <= 50000 ? rawSanitizedHtml : '';
      const plainDesc = (
        boundedDesc ||
        extractPlainText(rawSanitizedHtml) ||
        `${resourceType} for ${subject} (${classOrForm}, ${academicYear}).`
      )
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 1000);

      const levelNormalizedTags: string[] = [];
      if (categorySlug === 'primary') levelNormalizedTags.push('Primary', 'psle');
      else if (categorySlug === 'advanced') levelNormalizedTags.push('A-Level', 'acsee');
      else if (categorySlug === 'secondary') {
        levelNormalizedTags.push('O-Level');
        if (classOrForm.toLowerCase().includes('form ii') || classOrForm.toLowerCase().includes('ftna')) {
          levelNormalizedTags.push('ftna', 'ftsee');
        } else {
          levelNormalizedTags.push('csee');
        }
      }

      const subjectNormalizedTags: string[] = [];
      const subjLower = subject.toLowerCase();
      if (subjLower.includes('math')) subjectNormalizedTags.push('Mathematics');
      if (subjLower.includes('english')) subjectNormalizedTags.push('English');
      if (subjLower.includes('kiswahili')) subjectNormalizedTags.push('Kiswahili');

      const examTypeNormalizedTags: string[] = [];
      if (resourceType === 'NECTA Past Papers') examTypeNormalizedTags.push('NECTA', 'Past Paper');
      else if (resourceType === 'Regional Mock Examinations') examTypeNormalizedTags.push('Mock', 'Past Paper');
      else if (resourceType === 'Pre-NECTA Examinations') examTypeNormalizedTags.push('Pre-NECTA', 'Past Paper');
      else if (resourceType === 'School Examinations') examTypeNormalizedTags.push('Terminal', 'Past Paper');
      else if (resourceType === 'Marking Schemes') examTypeNormalizedTags.push('Marking Scheme', 'NECTA');

      const tags = Array.from(
        new Set([
          educationLevel,
          classOrForm,
          subject,
          resourceType,
          String(academicYear),
          region,
          ...levelNormalizedTags,
          ...subjectNormalizedTags,
          ...examTypeNormalizedTags,
          ...userTags,
        ])
      ).slice(0, 20);

      const finalFileId = driveFileId || candidateDocId;

      documentPayload = {
        id: candidateDocId,
        title,
        description: plainDesc,
        ...(descriptionHtml ? { descriptionHtml } : {}),
        category: subject.slice(0, 100),
        categorySlug,
        educationLevel,
        classOrForm,
        classLevel: classOrForm,
        subject,
        resourceType,
        documentType: legacyDocumentType,
        type: shortType,
        examinationType,
        region,
        year: academicYear,
        publisher,
        sourceName: publisher,
        sourceUrl: downloadUrl,
        fileFormat: 'PDF',
        mimeType: 'application/pdf',
        tags,
        fileId: finalFileId,
        ...(driveFileId ? { driveFileId } : {}),
        driveUrl,
        downloadUrl,
        ...(thumbnailUrl ? { thumbnailUrl } : {}),
        ...(learningInstructions ? { learningInstructions } : {}),
        uploadedBy: opts.adminUid,
        uploadedByName: (opts.adminName || 'Lupanulla Admin').trim().slice(0, 200),
        copyrightAccepted: true,
        rating: 5,
        status,
        isHidden: status === 'hidden',
        views: 0,
        downloadsCount: 0,
        importSource: 'books_csv_import',
        importBatchId: opts.batchId,
        createdAt: baseNow - index,
        updatedAt: baseNow,
      };
    }

    parsedRows.push({
      rowNumber,
      rawTitle,
      title: title || rawTitle,
      sourceType,
      sourceLabel,
      driveFileId,
      rawUrl,
      driveUrl,
      downloadUrl,
      normalizedUrl,
      candidateDocId,
      categorySlug,
      educationLevel,
      classOrForm,
      csvSubject,
      subject,
      subjectSource,
      subjectNote,
      subjectAmbiguousCandidates,
      resourceType,
      legacyDocumentType,
      examinationType,
      region,
      academicYear,
      publisher,
      searchTags: userTags,
      rawDescription,
      learningInstructions,
      thumbnailUrl,
      status,
      validationErrors,
      warnings,
      duplicateKind,
      duplicateReason,
      matchedExistingId,
      matchedExistingTitle,
      possibleTitleDuplicate,
      possibleTitleMatchId,
      possibleTitleMatchTitle,
      possibleTitleMatchSource,
      isValid,
      isHardDuplicate,
      documentPayload,
    });
  });

  const summary: BooksDatasetSummary = {
    total: parsedRows.length,
    validReady: parsedRows.filter((r) => r.isValid && !r.isHardDuplicate).length,
    invalid: parsedRows.filter((r) => !r.isValid).length,
    hardDuplicates: parsedRows.filter((r) => r.isHardDuplicate).length,
    csvDuplicates: parsedRows.filter((r) => r.duplicateKind === 'csv_drive_id' || r.duplicateKind === 'csv_url').length,
    dbDuplicates: parsedRows.filter(
      (r) => r.duplicateKind === 'db_doc_id' || r.duplicateKind === 'db_drive_id' || r.duplicateKind === 'db_url'
    ).length,
    possibleTitleDuplicates: parsedRows.filter((r) => r.possibleTitleDuplicate).length,
    subjectStats: {
      fromCsv: parsedRows.filter((r) => r.subjectSource === 'csv').length,
      suggested: parsedRows.filter((r) => r.subjectSource === 'suggested').length,
      manual: parsedRows.filter((r) => r.subjectSource === 'manual').length,
      needsReview: parsedRows.filter((r) => r.subjectSource === 'missing' || r.subjectSource === 'ambiguous').length,
    },
    bySource: {
      google_drive: parsedRows.filter((r) => r.sourceType === 'google_drive').length,
      vercel_blob: parsedRows.filter((r) => r.sourceType === 'vercel_blob').length,
      direct_pdf: parsedRows.filter((r) => r.sourceType === 'direct_pdf').length,
    },
  };

  return { rows: parsedRows, summary };
}

function escapeCsvCell(value: string | number | undefined): string {
  const raw = value ?? '';
  let str = String(raw);
  // Neutralize spreadsheet formula injection on string cells when exported CSVs open in Excel/Sheets
  if (typeof raw === 'string' && /^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function serializeBooksErrorReportCsv(rows: BooksImportReportRow[]): string {
  const header = [
    'Row Number',
    'Outcome',
    'Title',
    'File Source',
    'Drive File ID',
    'URL',
    'Firestore Doc ID',
    'Reason / Details',
  ];
  const lines = [header.join(',')];
  for (const r of rows) {
    lines.push(
      [
        r.rowNumber,
        r.outcome,
        r.title,
        r.sourceType,
        r.driveFileId,
        r.url,
        r.firestoreDocId || '',
        r.reason,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }
  return lines.join('\n');
}

export function buildBooksSampleCsvTemplate(): string {
  const headers = [
    'title',
    'file_source',
    'drive_file_id',
    'resource_url',
    'education_level',
    'class_or_form',
    'subject',
    'resource_category',
    'examination_type',
    'region',
    'academic_year',
    'publisher',
    'search_tags',
    'resource_description',
    'learning_instructions',
    'thumbnail_url',
    'publication_status',
  ];
  const sampleDrive = [
    'TIE Physics Form Four Textbook',
    'Google Drive',
    '1AbCdEfGhIjKlMnOpQrStUvWxYz123456',
    'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz123456/view?usp=sharing',
    'Secondary Education',
    'Form IV (CSEE)',
    'Physics',
    'Textbooks',
    'Curriculum / Non-Exam',
    'National (NECTA)',
    '2025',
    'TIE Tanzania',
    'Physics, Form 4, TIE, Textbook, O-Level',
    'Official Form Four Physics textbook aligned with the Tanzania syllabus.',
    'Read chapters sequentially and solve end-of-topic review exercises.',
    DEFAULT_BOOK_COVER_URL,
    'pending',
  ];
  const sampleBlob = [
    'Biology Form Two Revision Handbook',
    'Vercel Blob',
    '',
    'https://your-store.public.blob.vercel-storage.com/biology-form-2-handbook.pdf',
    'Secondary Education',
    'Form II (FTNA)',
    'Biology',
    'Textbooks',
    'Curriculum / Non-Exam',
    'National (NECTA)',
    '2025',
    'Lupanulla Elimu Hub',
    'Biology, Form 2, FTNA, Revision',
    'Comprehensive revision book covering classification, nutrition, and respiration.',
    'Use diagrams for active recall before FTNA practice papers.',
    '',
    'pending',
  ];
  return [
    headers.join(','),
    sampleDrive.map(escapeCsvCell).join(','),
    sampleBlob.map(escapeCsvCell).join(','),
  ].join('\n');
}
