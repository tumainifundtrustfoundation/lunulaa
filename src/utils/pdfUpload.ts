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

export function inferResourceType(doc: Partial<DocumentMetadata>): ResourceType {
  if (doc.resourceType && VALID_RESOURCE_TYPES.has(doc.resourceType)) {
    return doc.resourceType as ResourceType;
  }
  const combined = `${doc.type || ''} ${doc.documentType || ''} ${doc.category || ''} ${doc.title || ''}`.toLowerCase();
  if (combined.includes('marking scheme')) return 'Marking Schemes';
  if (combined.includes('pre-necta')) return 'Pre-NECTA Examinations';
  if (combined.includes('mock')) return 'Regional Mock Examinations';
  if (combined.includes('necta') || combined.includes('past paper') || combined.includes('csee') || combined.includes('acsee') || combined.includes('ftna') || combined.includes('psle') || combined.includes('sfna')) {
    return 'NECTA Past Papers';
  }
  if (combined.includes('notisi') || combined.includes('study notes') || combined.includes('lesson notes')) return 'Study Notes';
  if (combined.includes('lesson plan')) return 'Lesson Plans';
  if (combined.includes('scheme of work') || combined.includes('schemes of work')) return 'Schemes of Work';
  if (combined.includes('teaching guide') || combined.includes('teacher')) return 'Teaching Guides';
  if (combined.includes('practical')) return 'Practical Guides';
  if (combined.includes('textbook') || combined.includes('book') || combined.includes('kitabu')) return 'Textbooks';
  if (combined.includes('university') || combined.includes('college')) return 'College & University Resources';
  if (combined.includes('reference')) return 'Reference Materials';
  if (combined.includes('exam') || combined.includes('terminal') || combined.includes('mtihani') || combined.includes('paper 1') || combined.includes('paper 2')) {
    return 'School Examinations';
  }
  return 'Study Notes';
}

const NOTISI_RESOURCE_TYPES = new Set<string>([
  'study notes',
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

export function isBookDocument(doc: Partial<DocumentMetadata>): boolean {
  const docTypeLower = (doc.documentType || '').toLowerCase().trim();
  const resTypeLower = (doc.resourceType || '').toLowerCase().trim();
  const catLower = (doc.category || '').toLowerCase().trim();
  return (
    docTypeLower === 'books' ||
    docTypeLower === 'book' ||
    resTypeLower === 'textbooks' ||
    catLower === 'books' ||
    catLower === 'textbooks'
  );
}

export function isNotisiDocument(doc: Partial<DocumentMetadata>): boolean {
  if (isBookDocument(doc)) return false;

  const docTypeLower = (doc.documentType || '').toLowerCase().trim();
  const resTypeLower = (doc.resourceType || '').toLowerCase().trim();
  const catLower = (doc.category || '').toLowerCase().trim();
  const typeLower = (doc.type || '').toLowerCase().trim();
  const tagsLower = Array.isArray(doc.tags) ? doc.tags.map((t) => String(t).toLowerCase().trim()) : [];

  // Explicit Past Paper / Exam declarations stay in Past Papers
  if (
    docTypeLower.includes('past paper') ||
    docTypeLower.includes('exam') ||
    docTypeLower.includes('mtihani') ||
    EXAM_RESOURCE_TYPES.has(resTypeLower) ||
    catLower.includes('past paper') ||
    catLower.includes('mock') ||
    catLower.includes('terminal') ||
    catLower.includes('pre-necta') ||
    catLower.includes('marking scheme') ||
    catLower === 'necta'
  ) {
    return false;
  }

  // Explicit Notisi / Notes declarations
  if (
    docTypeLower === 'notes' ||
    docTypeLower === 'notisi' ||
    docTypeLower === 'study notes' ||
    NOTISI_RESOURCE_TYPES.has(resTypeLower) ||
    catLower === 'notes' ||
    catLower === 'notisi' ||
    catLower === 'study notes' ||
    catLower === 'lesson notes' ||
    catLower === 'syllabus' ||
    typeLower === 'notes' ||
    typeLower === 'notisi' ||
    tagsLower.includes('notisi') ||
    tagsLower.includes('study notes')
  ) {
    return true;
  }

  return NOTISI_RESOURCE_TYPES.has(inferResourceType(doc).toLowerCase());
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
