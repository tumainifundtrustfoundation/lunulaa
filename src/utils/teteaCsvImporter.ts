import { DocumentMetadata, DocumentStatus } from '../types';
import { getDefaultExamCoverUrl } from './examCoverImages';

export type CsvFieldKey =
  | 'driveFileId'
  | 'driveUrl'
  | 'driveFolderPath'
  | 'matchStatus'
  | 'title'
  | 'seoTitle'
  | 'metaDescription'
  | 'resourceDescription'
  | 'learningInstructions'
  | 'searchTags'
  | 'educationLevel'
  | 'classLevel'
  | 'subject'
  | 'year'
  | 'examinationType'
  | 'resourceType'
  | 'sourceUrl'
  | 'sourceName'
  | 'copyrightAttribution'
  | 'redistributionStatus';

export type CsvColumnMapping = Partial<Record<CsvFieldKey, string>>;

export interface CsvFieldSpec {
  key: CsvFieldKey;
  label: string;
  required?: boolean;
  aliases: string[];
}

export const CSV_FIELD_SPECS: CsvFieldSpec[] = [
  {
    key: 'driveFileId',
    label: 'Google Drive File ID',
    aliases: ['drive_file_id', 'drive file id', 'file_id', 'file id', 'gdrive_id', 'gdrive id', 'google_drive_file_id', 'google drive file id', 'matched_file_id', 'matched file id', 'driveid'],
  },
  {
    key: 'driveUrl',
    label: 'Google Drive URL',
    aliases: ['drive_url', 'drive url', 'gdrive_url', 'file_url', 'file url', 'google_drive_url', 'google drive url', 'pdf_url', 'matched_url', 'matched_file_url', 'web_view_link', 'view_url', 'url', 'link'],
  },
  {
    key: 'driveFolderPath',
    label: 'Drive Folder Path',
    aliases: ['drive_folder_path', 'folder_path', 'folder path', 'drive_path', 'path', 'folder', 'relative_path', 'subfolder'],
  },
  {
    key: 'matchStatus',
    label: 'Match Status',
    aliases: ['match_status', 'match status', 'matching_status', 'drive_match_status', 'status_match', 'match_result', 'matched_status', 'matched', 'is_matched'],
  },
  {
    key: 'title',
    label: 'Title',
    required: true,
    aliases: ['title', 'resource_title', 'resource title', 'exam_title', 'name', 'document_title', 'file_name', 'filename'],
  },
  {
    key: 'seoTitle',
    label: 'SEO Title',
    aliases: ['seo_title', 'seo title', 'meta_title', 'meta title', 'page_title'],
  },
  {
    key: 'metaDescription',
    label: 'Meta Description',
    aliases: ['meta_description', 'meta description', 'seo_description', 'seo description'],
  },
  {
    key: 'resourceDescription',
    label: 'Resource Description',
    aliases: ['resource_description', 'resource description', 'description', 'summary', 'details'],
  },
  {
    key: 'learningInstructions',
    label: 'Learning Instructions',
    aliases: ['learning_instructions', 'learning instructions', 'study_instructions', 'instructions', 'how_to_use', 'study_guide'],
  },
  {
    key: 'searchTags',
    label: 'Search Tags',
    aliases: ['search_tags', 'search tags', 'tags', 'keywords', 'seo_tags', 'seo_keywords'],
  },
  {
    key: 'educationLevel',
    label: 'Education Level',
    aliases: ['education_level', 'education level', 'level', 'academic_level', 'school_level'],
  },
  {
    key: 'classLevel',
    label: 'Class / Form',
    aliases: ['class', 'class_level', 'class level', 'class_or_form', 'form', 'grade', 'darasa', 'kidato'],
  },
  {
    key: 'subject',
    label: 'Subject',
    aliases: ['subject', 'somo', 'course', 'topic_subject'],
  },
  {
    key: 'year',
    label: 'Year',
    aliases: ['year', 'exam_year', 'exam year', 'mwaka', 'publication_year'],
  },
  {
    key: 'examinationType',
    label: 'Examination Type',
    aliases: ['examination_type', 'examination type', 'exam_type', 'exam type', 'exam_category', 'category'],
  },
  {
    key: 'resourceType',
    label: 'Resource Type',
    aliases: ['resource_type', 'resource type', 'document_type', 'doc_type', 'type', 'material_type'],
  },
  {
    key: 'sourceUrl',
    label: 'Source URL',
    aliases: ['source_url', 'source url', 'original_url', 'tetea_url', 'reference_url', 'source_link'],
  },
  {
    key: 'sourceName',
    label: 'Source Name / Credit',
    aliases: ['source_name', 'source name', 'source', 'credit', 'publisher', 'origin'],
  },
  {
    key: 'copyrightAttribution',
    label: 'Copyright Attribution',
    aliases: ['copyright_attribution', 'copyright attribution', 'attribution', 'copyright', 'license', 'credits', 'copyright_notice'],
  },
  {
    key: 'redistributionStatus',
    label: 'Redistribution Status',
    aliases: ['redistribution_status', 'redistribution status', 'redistribution_permission', 'permission_status', 'rights_status', 'redistribution', 'license_status', 'publish_permission'],
  },
];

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
export function parseCsv(rawText: string): { headers: string[]; rows: string[][] } {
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
      if (text[i + 1] === '\n') {
        i += 1;
      }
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

  // Final record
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

export function autoDetectColumnMapping(headers: string[]): CsvColumnMapping {
  const mapping: CsvColumnMapping = {};
  const normalizedHeaders = headers.map((h) => ({ raw: h, norm: normalizeHeader(h) }));
  const usedHeaders = new Set<string>();

  // Pass 1: exact normalized alias match
  for (const spec of CSV_FIELD_SPECS) {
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

  // Pass 2: fuzzy contains match for unmapped fields
  for (const spec of CSV_FIELD_SPECS) {
    if (mapping[spec.key]) continue;
    for (const alias of spec.aliases) {
      const aliasNorm = normalizeHeader(alias);
      if (aliasNorm.length < 4) continue;
      const hit = normalizedHeaders.find(
        (h) => !usedHeaders.has(h.raw) && (h.norm.includes(aliasNorm) || aliasNorm.includes(h.norm))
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

export function extractDriveFileId(rawId?: string, rawUrl?: string): string | null {
  const candidateId = (rawId || '').trim();
  if (candidateId && /^[a-zA-Z0-9_-]{10,120}$/.test(candidateId) && !candidateId.includes('http')) {
    return candidateId;
  }

  const combined = `${candidateId} ${(rawUrl || '').trim()}`;
  const patterns = [
    /\/file\/d\/([a-zA-Z0-9_-]{10,120})/,
    /\/d\/([a-zA-Z0-9_-]{10,120})/,
    /[?&]id=([a-zA-Z0-9_-]{10,120})/,
    /\/open\?id=([a-zA-Z0-9_-]{10,120})/,
  ];
  for (const pattern of patterns) {
    const match = combined.match(pattern);
    if (match?.[1]) return match[1];
  }

  if (candidateId && /^[a-zA-Z0-9_-]{6,120}$/.test(candidateId)) {
    return candidateId;
  }
  return null;
}

export function makeFirestoreDocIdFromDriveId(driveFileId: string): string {
  const sanitized = driveFileId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 118);
  return `gdrive_${sanitized}`;
}

export function classifyMatchStatus(
  rawMatchStatus: string,
  driveFileId: string | null
): 'matched' | 'unmatched' | 'ambiguous' {
  const status = (rawMatchStatus || '').trim().toLowerCase();

  if (
    status.includes('ambig') ||
    status.includes('multiple') ||
    status.includes('conflict') ||
    status.includes('review') ||
    status.includes('duplicate_candidate')
  ) {
    return 'ambiguous';
  }

  if (
    status.includes('unmatch') ||
    status.includes('not_match') ||
    status.includes('not match') ||
    status.includes('missing') ||
    status.includes('none') ||
    status.includes('no_match') ||
    status.includes('no match') ||
    status.includes('not_found') ||
    status === 'false' ||
    status === '0' ||
    status === 'no'
  ) {
    return 'unmatched';
  }

  if (!driveFileId) {
    return 'unmatched';
  }

  return 'matched';
}

export function isRedistributionVerified(rawStatus: string): boolean {
  const normalized = (rawStatus || '').trim().toLowerCase();
  if (!normalized) return false;

  const negativeKeywords = [
    'unverified',
    'not verified',
    'not_verified',
    'unknown',
    'pending',
    'restricted',
    'denied',
    'prohibited',
    'not allowed',
    'not_allowed',
    'not permitted',
    'review',
    'requires',
    'unclear',
    'false',
    'no',
  ];
  if (negativeKeywords.some((kw) => normalized.includes(kw))) {
    return false;
  }

  const positiveKeywords = [
    'verified',
    'allowed',
    'permitted',
    'approved',
    'public domain',
    'public_domain',
    'open license',
    'open_license',
    'creative commons',
    'creative_commons',
    'cc-by',
    'cc by',
    'cc0',
    'authorized',
    'cleared',
  ];
  return positiveKeywords.some((kw) => normalized.includes(kw)) || normalized === 'true' || normalized === 'yes';
}

export function slugifySeo(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

function inferCategorySlugFromLevel(educationLevel: string, classLevel: string): string {
  const combined = `${educationLevel} ${classLevel}`.toLowerCase();
  if (combined.includes('a-level') || combined.includes('advanced') || combined.includes('acsee') || combined.includes('form 5') || combined.includes('form 6') || combined.includes('form v') || combined.includes('form vi')) {
    return 'advanced';
  }
  if (combined.includes('o-level') || combined.includes('secondary') || combined.includes('csee') || combined.includes('ftna') || combined.includes('form 1') || combined.includes('form 2') || combined.includes('form 3') || combined.includes('form 4') || combined.includes('qt')) {
    return 'secondary';
  }
  if (combined.includes('primary') || combined.includes('psle') || combined.includes('sfna') || combined.includes('std') || combined.includes('standard') || combined.includes('darasa')) {
    return 'primary';
  }
  if (combined.includes('nursery') || combined.includes('pre-primary') || combined.includes('awali')) {
    return 'nursery';
  }
  if (combined.includes('university') || combined.includes('chuo kikuu') || combined.includes('degree') || combined.includes('bachelor')) {
    return 'universities';
  }
  if (combined.includes('college') || combined.includes('nactvet') || combined.includes('diploma') || combined.includes('certificate') || combined.includes('teacher') || combined.includes('ualimu')) {
    return 'colleges';
  }
  if (combined.includes('veta') || combined.includes('technical') || combined.includes('ufundi')) {
    return 'technical';
  }
  if (combined.includes('professional')) {
    return 'professional';
  }
  return 'secondary';
}

function parseTags(rawTags: string): string[] {
  if (!rawTags || !rawTags.trim()) return [];
  return Array.from(
    new Set(
      rawTags
        .split(/[,;|]/)
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 30)
    )
  );
}

function parseYear(rawYear: string, titleFallback: string): number | undefined {
  const fromField = (rawYear || '').match(/(19[6-9]\d|20[0-3]\d)/);
  if (fromField) return Number(fromField[1]);
  const fromTitle = (titleFallback || '').match(/(19[6-9]\d|20[0-3]\d)/);
  if (fromTitle) return Number(fromTitle[1]);
  return undefined;
}

export interface ExcludedCsvRow {
  rowNumber: number;
  reason: 'unmatched' | 'ambiguous' | 'duplicate_in_csv' | 'missing_title' | 'missing_drive_id' | 'failed';
  detail: string;
  driveFileId: string;
  title: string;
  rawMatchStatus: string;
}

export interface PreparedCsvDataset {
  totalRows: number;
  readyDocs: DocumentMetadata[];
  excludedRows: ExcludedCsvRow[];
  counts: {
    total: number;
    matchedReady: number;
    unmatched: number;
    ambiguous: number;
    duplicatesInCsv: number;
    missingTitle: number;
    verifiedRedistribution: number;
    unverifiedRedistribution: number;
  };
}

export interface BuildDatasetOptions {
  headers: string[];
  rows: string[][];
  mapping: CsvColumnMapping;
  adminUid: string;
  adminName: string;
  batchId: string;
  defaultSourceName?: string;
  autoPublishVerified?: boolean;
}

export function prepareCsvImportDataset(opts: BuildDatasetOptions): PreparedCsvDataset {
  const headerIndex = new Map<string, number>();
  opts.headers.forEach((h, idx) => headerIndex.set(h, idx));

  const getCell = (row: string[], field: CsvFieldKey): string => {
    const colName = opts.mapping[field];
    if (!colName) return '';
    const idx = headerIndex.get(colName);
    if (idx === undefined) return '';
    return (row[idx] ?? '').trim();
  };

  const seenDriveIds = new Set<string>();
  const readyDocs: DocumentMetadata[] = [];
  const excludedRows: ExcludedCsvRow[] = [];
  let unmatched = 0;
  let ambiguous = 0;
  let duplicatesInCsv = 0;
  let missingTitle = 0;
  let verifiedRedistribution = 0;
  let unverifiedRedistribution = 0;

  const baseNow = Date.now();
  const sourceFallback = (opts.defaultSourceName || 'TETEA').trim() || 'TETEA';

  opts.rows.forEach((row, index) => {
    const rowNumber = index + 2; // 1-indexed including header row
    const rawFileId = getCell(row, 'driveFileId');
    const rawDriveUrl = getCell(row, 'driveUrl');
    const rawMatchStatus = getCell(row, 'matchStatus');
    const driveFileId = extractDriveFileId(rawFileId, rawDriveUrl);
    const rawTitle = getCell(row, 'title');

    const matchClass = classifyMatchStatus(rawMatchStatus, driveFileId);
    if (matchClass === 'ambiguous') {
      ambiguous += 1;
      excludedRows.push({
        rowNumber,
        reason: 'ambiguous',
        detail: rawMatchStatus || 'Ambiguous match requires manual review',
        driveFileId: driveFileId || '',
        title: rawTitle,
        rawMatchStatus,
      });
      return;
    }

    if (matchClass === 'unmatched' || !driveFileId) {
      unmatched += 1;
      excludedRows.push({
        rowNumber,
        reason: driveFileId ? 'unmatched' : 'missing_drive_id',
        detail: rawMatchStatus || 'No matched Google Drive file ID',
        driveFileId: driveFileId || '',
        title: rawTitle,
        rawMatchStatus,
      });
      return;
    }

    if (seenDriveIds.has(driveFileId)) {
      duplicatesInCsv += 1;
      excludedRows.push({
        rowNumber,
        reason: 'duplicate_in_csv',
        detail: `Duplicate Drive File ID inside CSV: ${driveFileId}`,
        driveFileId,
        title: rawTitle,
        rawMatchStatus,
      });
      return;
    }
    seenDriveIds.add(driveFileId);

    const safeTitle = rawTitle.replace(/\s+/g, ' ').trim().slice(0, 200);
    if (!safeTitle) {
      missingTitle += 1;
      excludedRows.push({
        rowNumber,
        reason: 'missing_title',
        detail: 'Missing resource title',
        driveFileId,
        title: '',
        rawMatchStatus,
      });
      return;
    }

    const educationLevel = getCell(row, 'educationLevel').slice(0, 120);
    const classLevel = getCell(row, 'classLevel').slice(0, 100);
    const subject = getCell(row, 'subject').slice(0, 120);
    const year = parseYear(getCell(row, 'year'), safeTitle);
    const examinationType = getCell(row, 'examinationType').slice(0, 100);
    const resourceType = getCell(row, 'resourceType').slice(0, 120) || 'NECTA Past Papers';
    const rawDescription = getCell(row, 'resourceDescription');
    const rawMetaDescription = getCell(row, 'metaDescription').slice(0, 320);
    const seoTitle = getCell(row, 'seoTitle').slice(0, 200) || safeTitle;
    const learningInstructions = getCell(row, 'learningInstructions').slice(0, 4000);
    const sourceUrl = getCell(row, 'sourceUrl').slice(0, 1000);
    const sourceName = (getCell(row, 'sourceName') || sourceFallback).slice(0, 200);
    const copyrightAttribution = (
      getCell(row, 'copyrightAttribution') ||
      `Original resource credit: ${sourceName}${sourceUrl ? ` (${sourceUrl})` : ''}. Shared for non-commercial educational study.`
    ).slice(0, 1000);
    const redistributionStatus = (getCell(row, 'redistributionStatus') || 'unverified').slice(0, 80);
    const driveFolderPath = getCell(row, 'driveFolderPath').slice(0, 500);
    const searchTags = parseTags(getCell(row, 'searchTags'));

    const verified = isRedistributionVerified(redistributionStatus);
    if (verified) {
      verifiedRedistribution += 1;
    } else {
      unverifiedRedistribution += 1;
    }

    // CRITICAL: Never auto-publish resources whose redistribution permission is not verified.
    const status: DocumentStatus = verified && opts.autoPublishVerified ? 'approved' : 'pending';
    const isHidden = status !== 'approved';

    const categoryRaw = examinationType || subject || educationLevel || 'Past Papers';
    const category = categoryRaw.slice(0, 100);
    const categorySlug = inferCategorySlugFromLevel(educationLevel, classLevel);

    const safeDescription = (
      rawDescription ||
      rawMetaDescription ||
      `${safeTitle}${subject ? ` — ${subject}` : ''}${year ? ` (${year})` : ''}. Credit: ${sourceName}.`
    )
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 1000);

    const docId = makeFirestoreDocIdFromDriveId(driveFileId);
    const driveUrl = rawDriveUrl && /^https?:\/\//i.test(rawDriveUrl)
      ? rawDriveUrl.slice(0, 1000)
      : `https://drive.google.com/file/d/${driveFileId}/view`;

    const isExam =
      /past|paper|exam|necta|csee|acsee|ftna|psle|sfna|mock|marking|scheme|mtihani|mitihani/i.test(
        `${resourceType} ${examinationType} ${safeTitle}`
      );

    const slug = slugifySeo(`${safeTitle}-${year || ''}-${driveFileId.slice(0, 6)}`);

    const docRecord: DocumentMetadata = {
      id: docId,
      title: safeTitle,
      description: safeDescription,
      documentExcerpt: (rawMetaDescription || safeDescription).slice(0, 1000),
      category,
      categorySlug,
      educationLevel: educationLevel || undefined,
      classOrForm: classLevel || undefined,
      classLevel: classLevel || undefined,
      examinationType: examinationType || undefined,
      resourceType,
      documentType: isExam ? 'Past Papers' : 'Notes',
      fileFormat: 'PDF',
      subject: subject || undefined,
      year,
      type: examinationType || resourceType || 'NECTA',
      tags: searchTags.length > 0 ? searchTags : [subject, examinationType, year ? String(year) : '', sourceName].filter(Boolean),
      fileId: driveFileId,
      driveFileId,
      driveUrl,
      driveFolderPath: driveFolderPath || undefined,
      thumbnailUrl: isExam
        ? getDefaultExamCoverUrl({
            categorySlug,
            educationLevel,
            classLevel,
            examinationType,
            category,
            resourceType,
            type: examinationType || resourceType || 'NECTA',
            title: safeTitle,
            tags: searchTags,
          }) || undefined
        : undefined,
      uploadedBy: opts.adminUid,
      uploadedByName: opts.adminName || 'Lupanulla Admin',
      publisher: sourceName,
      sourceName,
      sourceUrl: sourceUrl || undefined,
      copyrightAttribution,
      copyrightAccepted: verified,
      redistributionStatus,
      redistributionVerified: verified,
      matchStatus: 'matched',
      seoTitle,
      metaDescription: (rawMetaDescription || safeDescription).slice(0, 320),
      slug,
      learningInstructions: learningInstructions || undefined,
      importSource: 'tetea_csv_import',
      importBatchId: opts.batchId,
      createdAt: baseNow - index, // deterministic descending order preserved
      updatedAt: baseNow,
      views: 0,
      downloadsCount: 0,
      status,
      isHidden,
    };

    readyDocs.push(docRecord);
  });

  return {
    totalRows: opts.rows.length,
    readyDocs,
    excludedRows,
    counts: {
      total: opts.rows.length,
      matchedReady: readyDocs.length,
      unmatched,
      ambiguous,
      duplicatesInCsv,
      missingTitle,
      verifiedRedistribution,
      unverifiedRedistribution,
    },
  };
}

export interface ImportCheckpoint {
  fingerprint: string;
  fileName: string;
  batchId: string;
  totalMatched: number;
  nextIndex: number;
  importedCount: number;
  skippedExistingCount: number;
  approvedCount: number;
  pendingCount: number;
  failedCount: number;
  updatedAt: number;
}

const CHECKPOINT_STORAGE_PREFIX = 'lupanulla_csv_import_cp_';

export function buildCsvFingerprint(fileName: string, rowCount: number, firstDriveId: string, lastDriveId: string): string {
  const raw = `${fileName}|${rowCount}|${firstDriveId}|${lastDriveId}`;
  let hash = 0;
  for (let i = 0; i < raw.length; i += 1) {
    hash = (hash * 31 + raw.charCodeAt(i)) >>> 0;
  }
  return `cp_${hash.toString(16)}_${rowCount}`;
}

export function loadImportCheckpoint(fingerprint: string): ImportCheckpoint | null {
  try {
    const raw = localStorage.getItem(`${CHECKPOINT_STORAGE_PREFIX}${fingerprint}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ImportCheckpoint;
    if (parsed && parsed.fingerprint === fingerprint && typeof parsed.nextIndex === 'number') {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveImportCheckpoint(cp: ImportCheckpoint): void {
  try {
    localStorage.setItem(`${CHECKPOINT_STORAGE_PREFIX}${cp.fingerprint}`, JSON.stringify(cp));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearImportCheckpoint(fingerprint: string): void {
  try {
    localStorage.removeItem(`${CHECKPOINT_STORAGE_PREFIX}${fingerprint}`);
  } catch {
    // Ignore
  }
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function serializeExcludedReportCsv(rows: ExcludedCsvRow[]): string {
  const header = ['Row Number', 'Reason', 'Drive File ID', 'Title', 'Match Status', 'Detail'];
  const lines = [header.join(',')];
  for (const r of rows) {
    lines.push(
      [r.rowNumber, r.reason, r.driveFileId, r.title, r.rawMatchStatus, r.detail]
        .map(escapeCsvCell)
        .join(',')
    );
  }
  return lines.join('\n');
}
