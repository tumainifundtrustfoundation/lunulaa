import { DocumentMetadata } from '../types';
import {
  EDUCATION_CATEGORIES,
  EducationCategorySlug,
  PortalResource,
  ResourceType,
} from '../data/educationPortalData';

export const MAX_PDF_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB
export const ALLOWED_PDF_MIME_TYPES = new Set(['application/pdf', 'application/x-pdf']);

export interface PdfValidationResult {
  valid: boolean;
  error?: string;
}

export interface FileLikeMeta {
  name: string;
  type: string;
  size: number;
}

/**
 * Validates file name, MIME type, and file size before reading/uploading a PDF.
 */
export function validatePdfFileMeta(file: FileLikeMeta | null | undefined): PdfValidationResult {
  if (!file) {
    return { valid: false, error: 'Please select a PDF document to upload.' };
  }

  const trimmedName = (file.name || '').trim();
  if (!trimmedName || !trimmedName.toLowerCase().endsWith('.pdf')) {
    return {
      valid: false,
      error: 'Only PDF files (.pdf) are allowed. Please select a valid PDF document.',
    };
  }

  const normalizedMime = (file.type || '').trim().toLowerCase();
  if (normalizedMime && !ALLOWED_PDF_MIME_TYPES.has(normalizedMime)) {
    return {
      valid: false,
      error: `Invalid file type (${file.type}). Only PDF documents (application/pdf) are accepted.`,
    };
  }

  if (!Number.isFinite(file.size) || file.size <= 0) {
    return { valid: false, error: 'The selected PDF file appears to be empty (0 bytes).' };
  }

  if (file.size > MAX_PDF_SIZE_BYTES) {
    const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
    return {
      valid: false,
      error: `File is too large (${sizeMb} MB). Maximum allowed PDF file size is 25 MB.`,
    };
  }

  return { valid: true };
}

/**
 * Verifies the actual binary %PDF- magic header bytes (0x25 0x50 0x44 0x46 0x2D)
 * so renamed non-PDF files cannot bypass upload validation.
 */
export function hasPdfMagicBytes(bytes: Uint8Array): boolean {
  if (!bytes || bytes.length < 5) return false;
  // Allow optional UTF-8 BOM or leading whitespace bytes (up to 16 bytes)
  const limit = Math.min(bytes.length - 5, 16);
  for (let i = 0; i <= limit; i++) {
    if (
      bytes[i] === 0x25 && // %
      bytes[i + 1] === 0x50 && // P
      bytes[i + 2] === 0x44 && // D
      bytes[i + 3] === 0x46 && // F
      bytes[i + 4] === 0x2d // -
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Reads the first 32 bytes of a browser File object and validates its %PDF- signature.
 */
export async function validatePdfFileFull(file: File | null | undefined): Promise<PdfValidationResult> {
  const metaCheck = validatePdfFileMeta(file);
  if (!metaCheck.valid || !file) return metaCheck;

  try {
    const headerBuffer = await file.slice(0, 32).arrayBuffer();
    const bytes = new Uint8Array(headerBuffer);
    if (!hasPdfMagicBytes(bytes)) {
      return {
        valid: false,
        error: 'The selected file is not a genuine PDF document (missing valid PDF header).',
      };
    }
    return { valid: true };
  } catch {
    return {
      valid: false,
      error: 'Unable to read the selected PDF file. Please try selecting it again.',
    };
  }
}

/**
 * Produces a safe, URL-friendly PDF filename with no path traversal or unsafe characters.
 */
export function sanitizeStorageFilename(originalName: string): string {
  const base = (originalName || 'document.pdf')
    .replace(/^.*[\\/]/, '') // strip any directory segments
    .replace(/\.pdf$/i, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 80);

  return `${base || 'educational-resource'}.pdf`;
}

/**
 * Builds the organized Firebase Storage path for uploaded PDF educational resources.
 */
export function buildResourceStoragePath(
  categorySlug: string,
  originalName: string,
  timestamp: number = Date.now()
): string {
  const safeSlug = (categorySlug || 'general')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '')
    .slice(0, 40) || 'general';
  const safeName = sanitizeStorageFilename(originalName);
  return `resources/${safeSlug}/${timestamp}_${safeName}`;
}

export function formatFileSizeLabel(sizeBytes?: number, sizeKB?: number): string {
  const bytes = sizeBytes && sizeBytes > 0 ? sizeBytes : sizeKB && sizeKB > 0 ? sizeKB * 1024 : 0;
  if (!bytes) return 'PDF';
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB PDF`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB PDF`;
}

/**
 * Checks whether a candidate upload duplicates an already-stored Firestore resource.
 */
export function findDuplicateDocument(
  existingDocs: Pick<DocumentMetadata, 'id' | 'title' | 'subject' | 'year' | 'fileId' | 'status'>[],
  candidate: { title: string; subject?: string; year?: number; fileName?: string; excludeId?: string }
): Pick<DocumentMetadata, 'id' | 'title' | 'subject' | 'year' | 'fileId' | 'status'> | null {
  const normTitle = candidate.title.trim().toLowerCase().replace(/\s+/g, ' ');
  const normSubject = (candidate.subject || '').trim().toLowerCase();
  const normFile = candidate.fileName ? sanitizeStorageFilename(candidate.fileName) : '';

  if (!normTitle) return null;

  for (const doc of existingDocs) {
    if (candidate.excludeId && doc.id === candidate.excludeId) continue;
    if (doc.status === 'rejected') continue;

    const existingTitle = (doc.title || '').trim().toLowerCase().replace(/\s+/g, ' ');
    const existingSubject = (doc.subject || '').trim().toLowerCase();

    if (existingTitle === normTitle) {
      if (!candidate.year || !doc.year || Number(candidate.year) === Number(doc.year)) {
        if (!normSubject || !existingSubject || normSubject === existingSubject) {
          return doc;
        }
      }
    }

    if (normFile && doc.fileId && doc.fileId.toLowerCase().endsWith(`_${normFile}`)) {
      return doc;
    }
  }

  return null;
}

/**
 * Infers a standardized EducationCategorySlug from legacy or structured document metadata.
 */
export function inferCategorySlug(doc: Partial<DocumentMetadata>): EducationCategorySlug {
  const direct = (doc.categorySlug || '').toLowerCase() as EducationCategorySlug;
  if (EDUCATION_CATEGORIES.some((c) => c.slug === direct)) {
    return direct;
  }

  const combined = [
    doc.educationLevel,
    doc.classOrForm,
    doc.classLevel,
    doc.category,
    doc.resourceType,
    doc.type,
    ...(doc.tags || []),
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  if (combined.includes('nursery') || combined.includes('pre-primary') || combined.includes('chekechea')) {
    return 'nursery';
  }
  if (
    combined.includes('primary') ||
    combined.includes('standard') ||
    combined.includes('darasa') ||
    combined.includes('psle') ||
    combined.includes('sfna') ||
    combined.includes('std')
  ) {
    return 'primary';
  }
  if (
    combined.includes('a-level') ||
    combined.includes('advanced') ||
    combined.includes('form 5') ||
    combined.includes('form 6') ||
    combined.includes('form v') ||
    combined.includes('form vi') ||
    combined.includes('acsee') ||
    combined.includes('kidato cha tano') ||
    combined.includes('kidato cha sita')
  ) {
    return 'advanced';
  }
  if (
    combined.includes('college') ||
    combined.includes('nactvet') ||
    combined.includes('nta level') ||
    combined.includes('diploma') ||
    combined.includes('nursing') ||
    combined.includes('clinical')
  ) {
    return 'colleges';
  }
  if (
    combined.includes('universit') ||
    combined.includes('chuo kikuu') ||
    combined.includes('tcu') ||
    combined.includes('degree') ||
    combined.includes('undergraduate')
  ) {
    return 'universities';
  }
  if (combined.includes('veta') || combined.includes('technical') || combined.includes('vocational')) {
    return 'technical';
  }
  if (
    combined.includes('professional') ||
    combined.includes('cpa') ||
    combined.includes('nbaa') ||
    combined.includes('psptb') ||
    combined.includes('law')
  ) {
    return 'professional';
  }
  return 'secondary';
}

const VALID_RESOURCE_TYPES: Set<string> = new Set<ResourceType>([
  'Study Notes',
  'NECTA Past Papers',
  'Regional Mock Examinations',
  'School Examinations',
  'Pre-NECTA Examinations',
  'Marking Schemes',
  'Textbooks',
  'Lesson Plans',
  'Schemes of Work',
  'Teaching Guides',
  'Practical Guides',
  'College & University Resources',
  'Reference Materials',
]);

export type DocumentSection = 'notisi' | 'mitihani' | 'vitabu' | 'walimu' | 'nyingine';

const TEACHER_ONLY_RESOURCE_TYPES = new Set<string>([
  'lesson plans',
  'schemes of work',
  'teaching guides',
  'practical guides',
  'reference materials',
]);

const EXAM_RESOURCE_TYPES = new Set<string>([
  'necta past papers',
  'regional mock examinations',
  'school examinations',
  'pre-necta examinations',
  'marking schemes',
]);

const EXPLICIT_EXAM_VALUES = [
  'past papers',
  'past paper',
  'necta',
  'mock exams',
  'mock exam',
  'mock',
  'pre-necta',
  'prenecta',
  'terminal exams',
  'terminal exam',
  'terminal',
  'marking schemes',
  'marking scheme',
  'school examinations',
  'regional mock examinations',
  'pre-necta examinations',
  'necta past papers',
  'revision questions',
  'majaribio',
  'mtihani',
  'mitihani',
  'exams',
  'exam',
];

const EXPLICIT_NOTES_VALUES = [
  'notes',
  'notisi',
  'study notes',
  'lesson notes',
  'revision notes',
  'topic notes',
  'summary notes',
  'syllabus',
];

const EXPLICIT_BOOK_VALUES = [
  'books',
  'book',
  'textbooks',
  'textbook',
  'vitabu',
  'kitabu',
];

const EXPLICIT_TEACHER_VALUES = [
  'lesson plans',
  'lesson plan',
  'schemes of work',
  'scheme of work',
  'teaching guides',
  'teaching guide',
  'practical guides',
  'practical guide',
  'practicals',
  'practical',
  'reference materials',
  'reference material',
  'teacher resources',
  'teachers resources',
  'mwalimu',
];

function matchesAnyExactOrPhrase(value: string, candidates: string[]): boolean {
  const norm = value.toLowerCase().trim();
  if (!norm) return false;
  return candidates.some((c) => norm === c || norm.includes(c));
}

function resolveExamResourceTypeFromText(text: string): ResourceType {
  const lower = text.toLowerCase();
  if (lower.includes('marking scheme') || lower.includes('marking')) return 'Marking Schemes';
  if (lower.includes('pre-necta') || lower.includes('prenecta')) return 'Pre-NECTA Examinations';
  if (lower.includes('mock')) return 'Regional Mock Examinations';
  if (
    lower.includes('terminal') ||
    lower.includes('school exam') ||
    lower.includes('annual') ||
    lower.includes('midterm') ||
    lower.includes('majaribio') ||
    lower.includes('revision question')
  ) {
    return 'School Examinations';
  }
  return 'NECTA Past Papers';
}

function resolveTeacherResourceTypeFromText(text: string): ResourceType {
  const lower = text.toLowerCase();
  if (lower.includes('lesson plan') || lower.includes('andalio')) return 'Lesson Plans';
  if (lower.includes('scheme of work') || lower.includes('schemes of work') || lower.includes('azimio')) {
    return 'Schemes of Work';
  }
  if (lower.includes('practical')) return 'Practical Guides';
  if (lower.includes('reference')) return 'Reference Materials';
  return 'Teaching Guides';
}

/**
 * Resolves the canonical ResourceType for a document.
 * Priority:
 * 1. Explicit validated `resourceType`
 * 2. Explicit structured `documentType` / `type` / `category` (so a Notes doc titled
 *    "NECTA Biology Revision Notes" stays Study Notes instead of becoming a Past Paper)
 * 3. Title keywords (checking Notes/Teacher/Book phrases before loose exam abbreviations)
 */
export function inferResourceType(doc: Partial<DocumentMetadata>): ResourceType {
  const titleLower = (doc.title || '').toLowerCase();
  const hasExplicitExamTitle =
    titleLower.includes('marking scheme') ||
    titleLower.includes('pre-necta') ||
    titleLower.includes('prenecta') ||
    titleLower.includes('mock') ||
    titleLower.includes('past paper') ||
    titleLower.includes('mtihani') ||
    titleLower.includes('mitihani') ||
    titleLower.includes('terminal') ||
    titleLower.includes('majaribio') ||
    titleLower.includes('annual') ||
    titleLower.includes('midterm') ||
    /\bpaper\s*[1-3]\b/.test(titleLower) ||
    /\bexam(ination)?s?\b/.test(titleLower);

  const hasStrongNotesOrSyllabusTitle =
    titleLower.includes('notisi') ||
    titleLower.includes('study notes') ||
    titleLower.includes('lesson notes') ||
    titleLower.includes('revision notes') ||
    titleLower.includes('summary notes') ||
    titleLower.includes('tie notes') ||
    titleLower.includes('notes slides') ||
    titleLower.includes('syllabus') ||
    titleLower.includes('syllubus') ||
    titleLower.includes('muhtasari') ||
    /\bnotes\b/.test(titleLower);

  const rawResType = (doc.resourceType || '').trim();
  const normalizedRawResType = rawResType.toLowerCase();

  // Imported TETEA exam records (Past Papers, Marking Schemes, Practical Instructions)
  // always belong strictly in the Mitihani category.
  if (normalizedRawResType === 'past_paper' || normalizedRawResType === 'practical_or_instructions') {
    return 'NECTA Past Papers';
  }
  if (normalizedRawResType === 'solutions_or_marking_scheme') {
    return 'Marking Schemes';
  }

  const isMislabeledExamRecord =
    hasStrongNotesOrSyllabusTitle &&
    !hasExplicitExamTitle &&
    (!rawResType || EXAM_RESOURCE_TYPES.has(normalizedRawResType));

  if (isMislabeledExamRecord) {
    return 'Study Notes';
  }

  if (rawResType && VALID_RESOURCE_TYPES.has(rawResType)) {
    return rawResType as ResourceType;
  }

  const structuredFields = [
    (doc.documentType || '').toLowerCase().trim(),
    (doc.type || '').toLowerCase().trim(),
    (doc.category || '').toLowerCase().trim(),
  ].filter(Boolean);

  // Guard against legacy uploads accidentally saved under "Past Papers" when the
  // document itself is clearly Study Notes or a Syllabus (and not an exam/marking scheme).
  if (hasStrongNotesOrSyllabusTitle && !hasExplicitExamTitle) {
    return 'Study Notes';
  }

  // Check explicit structured metadata first (strictly ordered)
  for (const field of structuredFields) {
    if (matchesAnyExactOrPhrase(field, EXPLICIT_BOOK_VALUES)) return 'Textbooks';
    if (matchesAnyExactOrPhrase(field, EXPLICIT_NOTES_VALUES)) return 'Study Notes';
    if (matchesAnyExactOrPhrase(field, EXPLICIT_TEACHER_VALUES)) return resolveTeacherResourceTypeFromText(field);
    if (matchesAnyExactOrPhrase(field, EXPLICIT_EXAM_VALUES)) return resolveExamResourceTypeFromText(field);
  }

  // Fallback to title keywords (check notes / teacher / book phrases BEFORE exam terms)
  if (
    titleLower.includes('lesson plan') ||
    titleLower.includes('scheme of work') ||
    titleLower.includes('schemes of work') ||
    titleLower.includes('teaching guide') ||
    titleLower.includes('practical guide') ||
    titleLower.includes('azimio la kazi') ||
    titleLower.includes('andalio la somo')
  ) {
    return resolveTeacherResourceTypeFromText(titleLower);
  }
  if (titleLower.includes('textbook') || titleLower.includes('kitabu') || titleLower.includes('vitabu')) {
    return 'Textbooks';
  }
  if (
    hasExplicitExamTitle ||
    /\b(necta|csee|acsee|ftna|ftsee|psle|sfna)\b/.test(titleLower)
  ) {
    return resolveExamResourceTypeFromText(titleLower);
  }

  if (
    structuredFields.some((f) => f.includes('university') || f.includes('college')) ||
    titleLower.includes('university') ||
    titleLower.includes('college')
  ) {
    return 'College & University Resources';
  }

  return 'Study Notes';
}

/**
 * Classifies every document into EXACTLY ONE primary section so documents never
 * duplicate or mix between Notes (Notisi), Exams (Mitihani), Books (Vitabu),
 * and Teachers' Resources (Walimu).
 */
export function getDocumentSection(doc: Partial<DocumentMetadata>): DocumentSection {
  const resType = inferResourceType(doc).toLowerCase();
  if (resType === 'textbooks') return 'vitabu';
  if (EXAM_RESOURCE_TYPES.has(resType)) return 'mitihani';
  if (TEACHER_ONLY_RESOURCE_TYPES.has(resType)) return 'walimu';
  if (resType === 'study notes') return 'notisi';
  return 'nyingine';
}

export function getDocumentSectionLabel(section: DocumentSection): string {
  switch (section) {
    case 'notisi':
      return 'Notisi';
    case 'mitihani':
      return 'Mitihani';
    case 'vitabu':
      return 'Vitabu';
    case 'walimu':
      return 'Walimu';
    default:
      return 'Nyingine';
  }
}

export function isBookDocument(doc: Partial<DocumentMetadata>): boolean {
  return getDocumentSection(doc) === 'vitabu';
}

export function isNotisiDocument(doc: Partial<DocumentMetadata>): boolean {
  return getDocumentSection(doc) === 'notisi';
}

export function isPastPaperDocument(doc: Partial<DocumentMetadata>): boolean {
  return getDocumentSection(doc) === 'mitihani';
}

export function isTeacherResourceDocument(doc: Partial<DocumentMetadata>): boolean {
  return getDocumentSection(doc) === 'walimu';
}

/**
 * Converts a genuine Firestore DocumentMetadata object into a standardized PortalResource
 * for rendering across the homepage, category pages, resource library, and preview modal.
 */
export function mapDocumentToPortalResource(doc: DocumentMetadata): PortalResource {
  const categorySlug = inferCategorySlug(doc);
  const categoryObj = EDUCATION_CATEGORIES.find((c) => c.slug === categorySlug);
  const uploadDate = doc.createdAt
    ? new Date(doc.createdAt).toISOString().slice(0, 10)
    : new Date().toISOString().slice(0, 10);

  return {
    id: doc.id,
    documentId: doc.id,
    title: doc.title,
    subject: doc.subject || doc.category || 'General Education',
    educationLevel: doc.educationLevel || categoryObj?.title || 'Secondary Education',
    categorySlug,
    classOrForm: doc.classOrForm || doc.classLevel || 'All Levels',
    school: doc.publisher || doc.sourceName || doc.uploadedByName || 'Lupanulla Elimu Hub',
    year: Number(doc.year) || new Date(doc.createdAt || Date.now()).getFullYear(),
    region: doc.region || 'National (NECTA)',
    examinationType: doc.examinationType || doc.type || 'General Study',
    resourceType: inferResourceType(doc),
    uploadDate,
    fileSize: formatFileSizeLabel(doc.sizeBytes, doc.sizeKB),
    downloads: doc.downloadsCount || 0,
    summary: doc.description || doc.documentExcerpt || 'Educational resource published on Lupanulla Elimu Hub.',
    ...(doc.documentExcerpt ? { documentExcerpt: doc.documentExcerpt } : {}),
    summaryHtml: doc.descriptionHtml,
    previewSections: [],
    externalUrl: doc.downloadUrl || doc.driveUrl || undefined,
    storagePath: doc.storagePath,
    fileFormat: doc.fileFormat || 'PDF',
    status: doc.status,
  };
}

export interface SuspiciousRecordReport {
  collection: string;
  id: string;
  label: string;
  reason: string;
  safeToDelete: boolean;
}

const DEMO_PATTERNS: { test: (raw: string, data: Record<string, any>) => string | null }[] = [
  {
    test: (raw) =>
      raw.includes('orimi.com/pdf-test.pdf')
        ? 'Points to placeholder test PDF (orimi.com/pdf-test.pdf)'
        : null,
  },
  {
    test: (raw) =>
      raw.includes('example.com/')
        ? 'Contains placeholder example.com URL'
        : null,
  },
  {
    test: (raw) =>
      raw.includes("you can't beat god givin")
        ? 'Known development seed book record'
        : null,
  },
  {
    test: (raw) =>
      raw.includes('yohana marco bahati') ||
      raw.includes('anna john simba') ||
      raw.includes('juma shaban mwinyi') ||
      raw.includes('s0101/0001/2026') ||
      raw.includes('s0101/0002/2026') ||
      raw.includes('s1245/0050/2026')
        ? 'Known development seed student exam result'
        : null,
  },
  {
    test: (raw) =>
      raw.includes('sample-drive-id') || raw.includes('dummy-id') || raw.includes('dqw4w9wgxcq')
        ? 'Contains placeholder sample/dummy file or video ID'
        : null,
  },
  {
    test: (_raw, data) =>
      typeof data.id === 'string' && /^(seed-|sample-|mock-|test-)/i.test(data.id)
        ? `Document ID starts with demo prefix (${data.id})`
        : null,
  },
  {
    test: (_raw, data) =>
      typeof data.verificationCode === 'string' &&
      ['LUP-MATH-2026-9812', 'LUP-PHYS-2026-3021'].includes(data.verificationCode)
        ? 'Known development demo certificate code'
        : null,
  },
];

/**
 * Inspects a live Firestore document and identifies whether it matches known fake/demo/seed patterns.
 * Never flags unknown genuine content as safe to delete.
 */
export function detectSuspiciousRecord(
  collectionName: string,
  id: string,
  data: Record<string, any>
): SuspiciousRecordReport | null {
  const serialized = JSON.stringify({ id, ...data }).toLowerCase();
  const reasons: string[] = [];

  for (const rule of DEMO_PATTERNS) {
    const match = rule.test(serialized, { id, ...data });
    if (match) reasons.push(match);
  }

  if (reasons.length === 0) return null;

  const label =
    data.title ||
    data.studentName ||
    data.name ||
    data.candidateCode ||
    data.verificationCode ||
    id;

  return {
    collection: collectionName,
    id,
    label: String(label),
    reason: reasons.join('; '),
    safeToDelete: true,
  };
}
