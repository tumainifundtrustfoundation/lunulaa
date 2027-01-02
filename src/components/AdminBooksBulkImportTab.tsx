import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Database,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Globe,
  HardDrive,
  Info,
  Link2,
  Loader2,
  RotateCcw,
  SearchCheck,
  ShieldCheck,
  Upload,
  XCircle,
} from 'lucide-react';
import { DocumentMetadata, DocumentStatus, UserProfile } from '../types';
import {
  EDUCATION_CATEGORIES,
  EducationCategorySlug,
  EXAMINATION_TYPES,
  RESOURCE_TYPES,
  ResourceType,
  TANZANIA_REGIONS,
} from '../data/educationPortalData';
import {
  auth,
  countBooksDocuments,
  findExistingResourceMatches,
  writeDocumentsBatch,
} from '../firebase';
import { resolveDirectImageUrl } from '../utils/linkAutoDetector';
import {
  BOOKS_CLASS_OPTIONS_BY_CATEGORY,
  BOOKS_CSV_FIELD_SPECS,
  BookFileSourceType,
  BooksCsvColumnMapping,
  BooksCsvFieldKey,
  BooksDatasetSummary,
  BooksImportDefaults,
  BooksImportReportRow,
  COMMON_BOOK_SUBJECTS,
  DEFAULT_BOOK_COVER_URL,
  ExistingResourceIndex,
  ParsedBookRow,
  SubjectResolutionSource,
  autoDetectBooksColumnMapping,
  buildBooksSampleCsvTemplate,
  extractBookDriveFileId,
  normalizeResourceUrl,
  normalizeTitleForComparison,
  parseAndValidateBooksDataset,
  parseBooksCsv,
  parseSafeHttpUrl,
  serializeBooksErrorReportCsv,
} from '../utils/booksCsvImporter';

interface AdminBooksBulkImportTabProps {
  userProfile: UserProfile;
  onLogAction?: (
    action: string,
    targetId: string,
    targetName: string,
    details?: string
  ) => Promise<void>;
  onRefreshDashboard?: () => void;
}

type ImportStep = 1 | 2 | 3 | 4 | 5 | 6;
type PreviewFilter = 'all' | 'ready' | 'title_review' | 'duplicate' | 'invalid';

const STEPS: { id: ImportStep; label: string }[] = [
  { id: 1, label: 'Upload CSV' },
  { id: 2, label: 'Preview' },
  { id: 3, label: 'Validate' },
  { id: 4, label: 'Duplicates' },
  { id: 5, label: 'Confirm & Import' },
  { id: 6, label: 'Final Report' },
];

export default function AdminBooksBulkImportTab({
  userProfile,
  onLogAction,
  onRefreshDashboard,
}: AdminBooksBulkImportTabProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const importingRef = useRef(false);

  const [step, setStep] = useState<ImportStep>(1);
  const [fileName, setFileName] = useState('');
  const [headers, setHeaders] = useState<string[]>([]);
  const [rawRows, setRawRows] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<BooksCsvColumnMapping>({});
  const [showMapping, setShowMapping] = useState(false);

  const [defaults, setDefaults] = useState<BooksImportDefaults>({
    defaultSourceType: 'auto',
    defaultCategorySlug: 'secondary',
    defaultClassOrForm: 'Form IV (CSEE)',
    defaultResourceType: 'Textbooks',
    defaultExaminationType: 'Curriculum / Non-Exam',
    defaultRegion: 'National (NECTA)',
    defaultAcademicYear: new Date().getFullYear(),
    defaultPublisher: '',
    defaultThumbnailUrl: DEFAULT_BOOK_COVER_URL,
    defaultStatus: 'pending',
  });

  const [parsedRows, setParsedRows] = useState<ParsedBookRow[]>([]);
  const [summary, setSummary] = useState<BooksDatasetSummary | null>(null);
  const [existingIndex, setExistingIndex] = useState<ExistingResourceIndex | undefined>(undefined);
  const [dbScanDone, setDbScanDone] = useState(false);
  const [dbScanning, setDbScanning] = useState(false);
  const [titleScanTruncated, setTitleScanTruncated] = useState(false);
  const [batchId, setBatchId] = useState('');

  const [titleReviewDecisions, setTitleReviewDecisions] = useState<Record<number, 'import' | 'skip'>>({});
  const [subjectOverrides, setSubjectOverrides] = useState<Record<number, string>>({});
  const [previewFilter, setPreviewFilter] = useState<PreviewFilter>('all');
  const [previewLimit, setPreviewLimit] = useState(50);

  const [batchSize, setBatchSize] = useState(50);
  const [copyrightConfirmed, setCopyrightConfirmed] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [progress, setProgress] = useState({
    processed: 0,
    total: 0,
    imported: 0,
    skippedDuplicate: 0,
    skippedManualReview: 0,
    failed: 0,
  });

  const [finalReport, setFinalReport] = useState<{
    batchId: string;
    fileName: string;
    completedAt: number;
    totalRows: number;
    importedCount: number;
    skippedDuplicatesCount: number;
    skippedManualReviewCount: number;
    invalidCount: number;
    failedCount: number;
    rows: BooksImportReportRow[];
  } | null>(null);

  const [dbCounts, setDbCounts] = useState<{
    totalBooks: number | null;
    approvedBooks: number | null;
    pendingBooks: number | null;
  }>({ totalBooks: null, approvedBooks: null, pendingBooks: null });

  const loadDbCounts = async () => {
    const counts = await countBooksDocuments();
    setDbCounts(counts);
  };

  useEffect(() => {
    void loadDbCounts();
  }, []);

  const recomputeDataset = (
    nextHeaders: string[],
    nextRows: string[][],
    nextMapping: BooksCsvColumnMapping,
    nextDefaults: BooksImportDefaults,
    nextExisting?: ExistingResourceIndex,
    fixedBatchId?: string,
    nextSubjectOverrides?: Record<number, string>
  ) => {
    const resolvedBatchId = fixedBatchId || `books_csv_${Date.now()}`;
    if (!fixedBatchId) setBatchId(resolvedBatchId);
    const result = parseAndValidateBooksDataset({
      headers: nextHeaders,
      rows: nextRows,
      mapping: nextMapping,
      defaults: nextDefaults,
      adminUid: userProfile.uid,
      adminName: userProfile.name || userProfile.email || 'Lupanulla Admin',
      batchId: resolvedBatchId,
      existingIndex: nextExisting,
      subjectOverrides: nextSubjectOverrides ?? subjectOverrides,
    });
    setParsedRows(result.rows);
    setSummary(result.summary);
    return result;
  };

  const handleSubjectEdit = (rowNumber: number, value: string) => {
    const nextOverrides: Record<number, string> = {
      ...subjectOverrides,
      [rowNumber]: value,
    };
    setSubjectOverrides(nextOverrides);
    if (headers.length > 0 && rawRows.length > 0) {
      recomputeDataset(headers, rawRows, mapping, defaults, existingIndex, batchId, nextOverrides);
    }
  };

  const handleDownloadTemplate = () => {
    const csv = buildBooksSampleCsvTemplate();
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'lupanulla-books-resources-template.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleFileSelected = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setFinalReport(null);
    setDbScanDone(false);
    setExistingIndex(undefined);
    setTitleReviewDecisions({});
    setSubjectOverrides({});
    setCopyrightConfirmed(false);
    setPreviewFilter('all');
    setPreviewLimit(50);
    setStatusMessage(`Reading ${file.name}...`);

    try {
      const text = await file.text();
      const parsed = parseBooksCsv(text);
      if (parsed.headers.length === 0 || parsed.rows.length === 0) {
        setErrorMsg('The uploaded CSV file appears empty or missing header/data rows.');
        setStatusMessage('');
        return;
      }

      const detected = autoDetectBooksColumnMapping(parsed.headers);
      setFileName(file.name);
      setHeaders(parsed.headers);
      setRawRows(parsed.rows);
      setMapping(detected);
      if (!detected.subject) {
        setShowMapping(true);
      }

      const newBatchId = `books_csv_${Date.now()}`;
      setBatchId(newBatchId);
      const result = recomputeDataset(parsed.headers, parsed.rows, detected, defaults, undefined, newBatchId, {});
      setStep(2);
      setStatusMessage(
        !detected.subject
          ? `Loaded ${result.summary.total.toLocaleString()} records from ${file.name}. No Subject column was auto-mapped: ${result.summary.subjectStats.suggested} suggested from clear titles and ${result.summary.subjectStats.needsReview} need manual Subject entry.`
          : `Loaded ${result.summary.total.toLocaleString()} records from ${file.name}. Review the preview and column mapping below.`
      );
    } catch (err: any) {
      setErrorMsg(`Failed to read CSV file: ${err?.message || String(err)}`);
      setStatusMessage('');
    } finally {
      if (event.target) event.target.value = '';
    }
  };

  const handleMappingChange = (key: BooksCsvFieldKey, value: string) => {
    const updated: BooksCsvColumnMapping = { ...mapping, [key]: value || undefined };
    setMapping(updated);
    setDbScanDone(false);
    setTitleScanTruncated(false);
    setTitleReviewDecisions({});
    const nextOverrides = key === 'subject' ? {} : subjectOverrides;
    if (key === 'subject') {
      setSubjectOverrides({});
    }
    if (headers.length > 0 && rawRows.length > 0) {
      recomputeDataset(headers, rawRows, updated, defaults, existingIndex, batchId, nextOverrides);
    }
  };

  const handleDefaultChange = <K extends keyof BooksImportDefaults>(
    key: K,
    value: BooksImportDefaults[K]
  ) => {
    const updated: BooksImportDefaults = { ...defaults, [key]: value };
    if (key === 'defaultCategorySlug') {
      const slug = value as EducationCategorySlug;
      updated.defaultClassOrForm = BOOKS_CLASS_OPTIONS_BY_CATEGORY[slug]?.[0] || 'All Levels';
    }
    if (key === 'defaultSourceType') {
      // Changing source type mode can change candidateDocId prefixes and duplicate classification
      setDbScanDone(false);
      setTitleReviewDecisions({});
    }
    setDefaults(updated);
    if (headers.length > 0 && rawRows.length > 0) {
      recomputeDataset(headers, rawRows, mapping, updated, existingIndex, batchId);
    }
  };

  const runDuplicateScan = async () => {
    if (parsedRows.length === 0 || dbScanning || importingRef.current) return;
    setErrorMsg(null);
    setDbScanning(true);
    setTitleScanTruncated(false);
    setStatusMessage('Scanning Firestore (read-only) for existing Drive File IDs, URLs, and titles...');

    try {
      const candidates = parsedRows.filter((r) => r.isValid);
      const found = await findExistingResourceMatches(
        {
          docIds: candidates.map((r) => r.candidateDocId),
          driveFileIds: candidates.map((r) => r.driveFileId || '').filter(Boolean),
          urls: candidates.flatMap((r) => [r.rawUrl, r.driveUrl, r.downloadUrl]).filter(Boolean),
          normalizeUrl: normalizeResourceUrl,
          normalizeTitle: normalizeTitleForComparison,
          extractDriveId: extractBookDriveFileId,
        },
        { includeTitleScan: true, failOnQueryError: true }
      );

      setTitleScanTruncated(found.titleScanTruncated);
      setExistingIndex(found);
      const result = recomputeDataset(headers, rawRows, mapping, defaults, found, batchId);

      const initialDecisions: Record<number, 'import' | 'skip'> = {};
      result.rows.forEach((r) => {
        if (r.possibleTitleDuplicate) {
          initialDecisions[r.rowNumber] = 'skip';
        }
      });
      setTitleReviewDecisions(initialDecisions);
      setDbScanDone(true);
      setStep(4);
      setStatusMessage(
        `Duplicate check complete: ${result.summary.dbDuplicates} existing in Firestore, ${result.summary.csvDuplicates} repeated in CSV, ${result.summary.possibleTitleDuplicates} possible duplicate titles flagged for manual review.${
          found.titleScanTruncated ? ' (Note: title similarity scan checked the first 1,000 Books in Firestore.)' : ''
        }`
      );
    } catch (err: any) {
      setDbScanDone(false);
      setErrorMsg(`Duplicate check failed: ${err?.message || String(err)}`);
      setStatusMessage('');
    } finally {
      setDbScanning(false);
    }
  };

  const setAllTitleDecisions = (decision: 'import' | 'skip') => {
    const next: Record<number, 'import' | 'skip'> = {};
    parsedRows.forEach((r) => {
      if (r.possibleTitleDuplicate) {
        next[r.rowNumber] = decision;
      }
    });
    setTitleReviewDecisions(next);
  };

  const rowsReadyToImport = useMemo(() => {
    return parsedRows.filter((r) => {
      if (!r.isValid || r.isHardDuplicate || !r.documentPayload) return false;
      if (!r.documentPayload.subject?.trim() || !r.documentPayload.category?.trim()) return false;
      if (r.possibleTitleDuplicate) {
        return titleReviewDecisions[r.rowNumber] === 'import';
      }
      return true;
    });
  }, [parsedRows, titleReviewDecisions]);

  const readySubjectCounts = useMemo(() => {
    let fromCsv = 0;
    let suggested = 0;
    let manual = 0;
    for (const r of rowsReadyToImport) {
      if (r.subjectSource === 'csv') fromCsv += 1;
      else if (r.subjectSource === 'suggested') suggested += 1;
      else if (r.subjectSource === 'manual') manual += 1;
    }
    return { fromCsv, suggested, manual };
  }, [rowsReadyToImport]);

  const skippedTitleReviewCount = useMemo(() => {
    return parsedRows.filter(
      (r) =>
        r.isValid &&
        !r.isHardDuplicate &&
        r.possibleTitleDuplicate &&
        titleReviewDecisions[r.rowNumber] !== 'import'
    ).length;
  }, [parsedRows, titleReviewDecisions]);

  const filteredRows = useMemo(() => {
    return parsedRows.filter((r) => {
      if (previewFilter === 'ready') {
        return r.isValid && !r.isHardDuplicate && !r.possibleTitleDuplicate;
      }
      if (previewFilter === 'title_review') {
        return r.possibleTitleDuplicate;
      }
      if (previewFilter === 'duplicate') {
        return r.isHardDuplicate;
      }
      if (previewFilter === 'invalid') {
        return !r.isValid;
      }
      return true;
    });
  }, [parsedRows, previewFilter]);

  const handleConfirmAndImport = async () => {
    if (importingRef.current) return;
    if (!auth.currentUser || auth.currentUser.uid !== userProfile.uid) {
      setErrorMsg('Admin session mismatch or expired. Please sign in again before importing.');
      return;
    }
    if (!dbScanDone) {
      setErrorMsg('Please run Step 4 (Duplicate Detection) before importing.');
      return;
    }
    if (!copyrightConfirmed) {
      setErrorMsg('Please confirm authenticity and copyright permission before importing.');
      return;
    }

    importingRef.current = true;
    setErrorMsg(null);
    setIsImporting(true);

    const activeBatchId = batchId || `books_csv_${Date.now()}`;
    const reportRows: BooksImportReportRow[] = [];

    for (const r of parsedRows) {
      if (!r.isValid) {
        reportRows.push({
          rowNumber: r.rowNumber,
          title: r.title,
          sourceType: r.sourceLabel,
          driveFileId: r.driveFileId || '',
          url: r.rawUrl,
          outcome: 'invalid',
          reason: r.validationErrors.join(' | '),
        });
      } else if (r.isHardDuplicate) {
        reportRows.push({
          rowNumber: r.rowNumber,
          title: r.title,
          sourceType: r.sourceLabel,
          driveFileId: r.driveFileId || '',
          url: r.rawUrl,
          outcome: 'skipped_duplicate',
          reason: r.duplicateReason || 'Duplicate Drive File ID or URL',
          firestoreDocId: r.matchedExistingId,
        });
      } else if (r.possibleTitleDuplicate && titleReviewDecisions[r.rowNumber] !== 'import') {
        reportRows.push({
          rowNumber: r.rowNumber,
          title: r.title,
          sourceType: r.sourceLabel,
          driveFileId: r.driveFileId || '',
          url: r.rawUrl,
          outcome: 'skipped_manual_review',
          reason: `Possible duplicate title held for manual review (${r.possibleTitleMatchTitle || 'title match'})`,
          firestoreDocId: r.possibleTitleMatchId,
        });
      }
    }

    const queue = rowsReadyToImport;
    let importedCount = 0;
    let skippedDuplicateCount = parsedRows.filter((r) => r.isHardDuplicate).length;
    const skippedManualReviewCount = skippedTitleReviewCount;
    const invalidCount = parsedRows.filter((r) => !r.isValid).length;
    let failedCount = 0;
    let nextQueueIdx = 0;
    const writtenBatchDocIds = new Set<string>();

    setProgress({
      processed: 0,
      total: queue.length,
      imported: 0,
      skippedDuplicate: skippedDuplicateCount,
      skippedManualReview: skippedManualReviewCount,
      failed: 0,
    });

    try {
      for (let i = 0; i < queue.length; i += batchSize) {
        nextQueueIdx = i;
        const chunk = queue.slice(i, i + batchSize);
        setStatusMessage(
          `Verifying & importing batch ${Math.floor(i / batchSize) + 1} (${i + 1}–${Math.min(i + batchSize, queue.length)} of ${queue.length})...`
        );

        const liveCheck = await findExistingResourceMatches(
          {
            docIds: chunk.map((r) => r.candidateDocId),
            driveFileIds: chunk.map((r) => r.driveFileId || '').filter(Boolean),
            urls: chunk.flatMap((r) => [r.rawUrl, r.driveUrl, r.downloadUrl]).filter(Boolean),
            normalizeUrl: normalizeResourceUrl,
            normalizeTitle: normalizeTitleForComparison,
            extractDriveId: extractBookDriveFileId,
          },
          { includeTitleScan: false, failOnQueryError: true }
        );

        const safeRowsToWrite: ParsedBookRow[] = [];
        for (const row of chunk) {
          const alreadyWrittenInRun = writtenBatchDocIds.has(row.candidateDocId);
          const idExists = liveCheck.existingDocIds.has(row.candidateDocId);
          const driveExists = row.driveFileId ? liveCheck.driveIdToDoc.get(row.driveFileId) : undefined;
          const urlExists = row.normalizedUrl ? liveCheck.normalizedUrlToDoc.get(row.normalizedUrl) : undefined;

          if (alreadyWrittenInRun || idExists || driveExists || urlExists) {
            skippedDuplicateCount += 1;
            reportRows.push({
              rowNumber: row.rowNumber,
              title: row.title,
              sourceType: row.sourceLabel,
              driveFileId: row.driveFileId || '',
              url: row.rawUrl,
              outcome: 'skipped_duplicate',
              reason: alreadyWrittenInRun
                ? `Skipped duplicate within current import run (${row.candidateDocId})`
                : idExists
                ? `Skipped before write: doc ID already exists (${row.candidateDocId})`
                : driveExists
                ? `Skipped before write: Drive File ID already exists ("${driveExists.title}")`
                : `Skipped before write: URL already exists ("${urlExists?.title}")`,
              firestoreDocId: idExists ? row.candidateDocId : driveExists?.id || urlExists?.id,
            });
          } else if (
            !row.documentPayload?.subject?.trim() ||
            !row.documentPayload?.category?.trim()
          ) {
            failedCount += 1;
            reportRows.push({
              rowNumber: row.rowNumber,
              title: row.title,
              sourceType: row.sourceLabel,
              driveFileId: row.driveFileId || '',
              url: row.rawUrl,
              outcome: 'invalid',
              reason: 'Blocked before write: Subject/Category is required and cannot be empty.',
              firestoreDocId: row.candidateDocId,
            });
          } else {
            writtenBatchDocIds.add(row.candidateDocId);
            safeRowsToWrite.push(row);
          }
        }

        if (safeRowsToWrite.length > 0) {
          const payloads: DocumentMetadata[] = safeRowsToWrite.map((r) => {
            const resolvedSubject = r.documentPayload!.subject.trim();
            return {
              ...r.documentPayload!,
              subject: resolvedSubject,
              category: (r.documentPayload!.category || resolvedSubject).trim().slice(0, 100),
              uploadedBy: auth.currentUser!.uid,
              importBatchId: activeBatchId,
            };
          });

          const result = await writeDocumentsBatch(payloads);
          const failedMap = new Map(result.failedDocs.map((f) => [f.id, f.error]));

          for (const row of safeRowsToWrite) {
            if (failedMap.has(row.candidateDocId)) {
              failedCount += 1;
              reportRows.push({
                rowNumber: row.rowNumber,
                title: row.title,
                sourceType: row.sourceLabel,
                driveFileId: row.driveFileId || '',
                url: row.rawUrl,
                outcome: 'failed',
                reason: failedMap.get(row.candidateDocId) || 'Firestore write failed',
                firestoreDocId: row.candidateDocId,
              });
            } else {
              importedCount += 1;
              reportRows.push({
                rowNumber: row.rowNumber,
                title: row.title,
                sourceType: row.sourceLabel,
                driveFileId: row.driveFileId || '',
                url: row.rawUrl,
                outcome: 'imported',
                reason: `Imported safely to documents (${row.status})`,
                firestoreDocId: row.candidateDocId,
              });
            }
          }
        }

        nextQueueIdx = Math.min(i + batchSize, queue.length);
        setProgress({
          processed: nextQueueIdx,
          total: queue.length,
          imported: importedCount,
          skippedDuplicate: skippedDuplicateCount,
          skippedManualReview: skippedManualReviewCount,
          failed: failedCount,
        });
      }

      setStatusMessage(
        `Import complete! ${importedCount} imported, ${skippedDuplicateCount} duplicates skipped, ${skippedManualReviewCount} held for manual review, ${invalidCount} invalid, ${failedCount} failed.`
      );
    } catch (err: any) {
      const abortMsg = err?.message || String(err);
      setErrorMsg(`Import stopped safely: ${abortMsg}`);
      for (let j = nextQueueIdx; j < queue.length; j += 1) {
        const row = queue[j];
        if (!reportRows.some((rep) => rep.rowNumber === row.rowNumber)) {
          failedCount += 1;
          reportRows.push({
            rowNumber: row.rowNumber,
            title: row.title,
            sourceType: row.sourceLabel,
            driveFileId: row.driveFileId || '',
            url: row.rawUrl,
            outcome: 'failed',
            reason: `Not attempted (aborted): ${abortMsg}`,
            firestoreDocId: row.candidateDocId,
          });
        }
      }
      setStatusMessage(
        `Import stopped after ${importedCount} saved. Review the Final Report below to inspect skipped or unattempted records.`
      );
    } finally {
      if (importedCount > 0 && typeof window !== 'undefined') {
        fetch('/api/sitemap/refresh', { method: 'POST' }).catch(() => {});
      }

      reportRows.sort((a, b) => a.rowNumber - b.rowNumber);
      setFinalReport({
        batchId: activeBatchId,
        fileName,
        completedAt: Date.now(),
        totalRows: parsedRows.length,
        importedCount,
        skippedDuplicatesCount: skippedDuplicateCount,
        skippedManualReviewCount,
        invalidCount,
        failedCount,
        rows: reportRows,
      });
      setStep(6);

      if (onLogAction) {
        try {
          await onLogAction(
            'BOOKS_CSV_BULK_IMPORT',
            activeBatchId,
            fileName,
            `Imported ${importedCount}, skipped duplicates ${skippedDuplicateCount}, manual review skipped ${skippedManualReviewCount}, invalid ${invalidCount}, failed ${failedCount}`
          );
        } catch {
          // Non-fatal audit log warning
        }
      }
      if (onRefreshDashboard) onRefreshDashboard();
      await loadDbCounts();
      importingRef.current = false;
      setIsImporting(false);
    }
  };

  const handleDownloadReport = (onlyIssues: boolean) => {
    const sourceRows: BooksImportReportRow[] = finalReport
      ? finalReport.rows
      : parsedRows.map((r) => ({
          rowNumber: r.rowNumber,
          title: r.title,
          sourceType: r.sourceLabel,
          driveFileId: r.driveFileId || '',
          url: r.rawUrl,
          outcome: !r.isValid
            ? 'invalid'
            : r.isHardDuplicate
            ? 'skipped_duplicate'
            : r.possibleTitleDuplicate && titleReviewDecisions[r.rowNumber] !== 'import'
            ? 'skipped_manual_review'
            : 'imported',
          reason: !r.isValid
            ? r.validationErrors.join(' | ')
            : r.isHardDuplicate
            ? r.duplicateReason || 'Duplicate'
            : r.possibleTitleDuplicate
            ? `Possible duplicate title (${r.possibleTitleMatchTitle || 'review'})`
            : 'Ready for import',
          firestoreDocId: r.matchedExistingId || r.candidateDocId,
        }));

    const rowsToExport = onlyIssues
      ? sourceRows.filter((r) => r.outcome !== 'imported')
      : sourceRows;

    const csv = serializeBooksErrorReportCsv(rowsToExport);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${onlyIssues ? 'books-import-error-report' : 'books-import-full-report'}-${fileName || 'batch'}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleReset = () => {
    setStep(1);
    setFileName('');
    setHeaders([]);
    setRawRows([]);
    setMapping({});
    setParsedRows([]);
    setSummary(null);
    setExistingIndex(undefined);
    setDbScanDone(false);
    setTitleScanTruncated(false);
    setTitleReviewDecisions({});
    setSubjectOverrides({});
    setCopyrightConfirmed(false);
    setFinalReport(null);
    setErrorMsg(null);
    setStatusMessage('');
    setPreviewFilter('all');
    setProgress({
      processed: 0,
      total: 0,
      imported: 0,
      skippedDuplicate: 0,
      skippedManualReview: 0,
      failed: 0,
    });
  };

  const renderSourceBadge = (sourceType: BookFileSourceType) => {
    if (sourceType === 'google_drive') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-blue-50 text-[#0F3D75] border border-blue-200 text-xs font-bold whitespace-nowrap">
          <HardDrive size={11} /> Google Drive
        </span>
      );
    }
    if (sourceType === 'vercel_blob') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-100 text-slate-800 border border-slate-300 text-xs font-bold whitespace-nowrap">
          <Globe size={11} /> Vercel Blob
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-50 text-[#16803C] border border-emerald-200 text-xs font-bold whitespace-nowrap">
        <Link2 size={11} /> Direct PDF
      </span>
    );
  };

  const renderSubjectBadge = (source: SubjectResolutionSource) => {
    if (source === 'csv') {
      return (
        <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold uppercase tracking-wide whitespace-nowrap">
          CSV
        </span>
      );
    }
    if (source === 'suggested') {
      return (
        <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-blue-50 text-[#0F3D75] border border-blue-200 text-[10px] font-bold uppercase tracking-wide whitespace-nowrap">
          Suggested
        </span>
      );
    }
    if (source === 'manual') {
      return (
        <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-indigo-50 text-indigo-800 border border-indigo-200 text-[10px] font-bold uppercase tracking-wide whitespace-nowrap">
          Manual
        </span>
      );
    }
    if (source === 'ambiguous') {
      return (
        <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-bold uppercase tracking-wide whitespace-nowrap">
          Ambiguous
        </span>
      );
    }
    return (
      <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-red-100 text-red-800 border border-red-300 text-[10px] font-bold uppercase tracking-wide whitespace-nowrap">
        Missing
      </span>
    );
  };

  const renderSubjectEditor = (r: ParsedBookRow, showNote = false) => {
    const inputValue = Object.prototype.hasOwnProperty.call(subjectOverrides, r.rowNumber)
      ? subjectOverrides[r.rowNumber]
      : r.subject;
    const needsAttention = r.subjectSource === 'missing' || r.subjectSource === 'ambiguous';

    return (
      <div className="space-y-1 min-w-[190px]">
        <div className="flex items-center gap-1.5">
          <input
            type="text"
            list="lupanulla-book-subjects"
            value={inputValue}
            disabled={isImporting}
            onChange={(e) => handleSubjectEdit(r.rowNumber, e.target.value)}
            placeholder="Select or enter Subject..."
            aria-label={`Subject for row ${r.rowNumber}`}
            className={`w-full px-2 py-1 text-xs rounded-lg border bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0F3D75]/25 ${
              needsAttention
                ? 'border-red-300 bg-red-50/40 placeholder:text-red-500'
                : r.subjectSource === 'suggested'
                ? 'border-blue-300'
                : 'border-slate-200'
            }`}
          />
          {renderSubjectBadge(r.subjectSource)}
        </div>
        {r.subjectAmbiguousCandidates && r.subjectAmbiguousCandidates.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {r.subjectAmbiguousCandidates.map((cand) => (
              <button
                key={cand}
                type="button"
                disabled={isImporting}
                onClick={() => handleSubjectEdit(r.rowNumber, cand)}
                className="px-1.5 py-0.5 rounded-md bg-amber-50 hover:bg-amber-100 border border-amber-300 text-[10px] font-bold text-amber-900 cursor-pointer"
              >
                {cand}
              </button>
            ))}
          </div>
        )}
        {showNote && r.subjectNote && (
          <div className={`text-[11px] leading-snug ${needsAttention ? 'text-red-700 font-medium' : 'text-slate-500'}`}>
            {r.subjectNote}
          </div>
        )}
      </div>
    );
  };

  const pct = progress.total > 0 ? Math.round((progress.processed / progress.total) * 100) : 0;
  const issueCount = finalReport
    ? finalReport.skippedDuplicatesCount +
      finalReport.skippedManualReviewCount +
      finalReport.invalidCount +
      finalReport.failedCount
    : (summary?.invalid || 0) + (summary?.hardDuplicates || 0) + skippedTitleReviewCount;

  return (
    <div className="space-y-6" id="books-bulk-import-tab">
      <datalist id="lupanulla-book-subjects">
        {COMMON_BOOK_SUBJECTS.map((subj) => (
          <option key={subj} value={subj} />
        ))}
      </datalist>

      {/* Header & Independent DB Counts */}
      <div className="bg-white border border-gray-100 rounded-3xl p-6 shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-xl font-extrabold text-[#0F3D75] flex items-center gap-2">
              <BookOpen size={22} className="text-[#16803C]" />
              Books &amp; Learning Resources CSV Bulk Import &amp; Deduplication
            </h2>
            <p className="text-xs text-slate-600 max-w-3xl">
              Independent bulk importer for Books, Textbooks, Study Notes, and Learning Resources saved to the existing{' '}
              <code className="px-1.5 py-0.5 rounded bg-slate-100 text-[#0F3D75] font-mono">documents</code> collection.
              Supports Google Drive, Vercel Blob, and Direct PDF URLs with strict deduplication and zero overwrites.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs shrink-0">
            <div className="px-3 py-2 rounded-2xl bg-slate-50 border border-slate-200 text-center min-w-[78px]">
              <div className="text-xs uppercase font-bold text-slate-500">Books DB</div>
              <div className="font-extrabold text-[#0F3D75]">{dbCounts.totalBooks ?? '—'}</div>
            </div>
            <div className="px-3 py-2 rounded-2xl bg-emerald-50 border border-emerald-200 text-center min-w-[78px]">
              <div className="text-xs uppercase font-bold text-emerald-700">Published</div>
              <div className="font-extrabold text-emerald-800">{dbCounts.approvedBooks ?? '—'}</div>
            </div>
            <div className="px-3 py-2 rounded-2xl bg-amber-50 border border-amber-200 text-center min-w-[78px]">
              <div className="text-xs uppercase font-bold text-amber-700">Pending</div>
              <div className="font-extrabold text-amber-800">{dbCounts.pendingBooks ?? '—'}</div>
            </div>
          </div>
        </div>

        {/* 6-Step Progress Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 pt-2">
          {STEPS.map((s) => {
            const active = step === s.id;
            const completed = step > s.id;
            return (
              <button
                key={s.id}
                type="button"
                disabled={
                  isImporting ||
                  (s.id > 1 && parsedRows.length === 0) ||
                  (s.id === 5 && !dbScanDone) ||
                  (s.id === 6 && !finalReport)
                }
                onClick={() => setStep(s.id)}
                className={`px-3 py-2 rounded-xl border text-left transition-all text-xs cursor-pointer disabled:cursor-not-allowed disabled:opacity-55 ${
                  active
                    ? 'border-[#0F3D75] bg-[#EDF4FC] text-[#0F3D75] font-extrabold'
                    : completed
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800 font-bold'
                    : 'border-slate-200 bg-slate-50 text-slate-500 font-semibold'
                }`}
              >
                <span className="block text-[11px] uppercase tracking-wider opacity-75">Step {s.id}</span>
                <span className="truncate block">{s.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-blue-50/70 border border-blue-200 text-xs text-slate-700">
          <Info size={16} className="text-[#0F3D75] shrink-0 mt-0.5" />
          <div>
            <strong>Safety Notice:</strong> Completely separate from the TETEA Exams CSV Bulk Import. This importer only
            adds brand-new validated records using the existing resource schema and skips any Drive File ID or URL that
            already exists in Firestore (including existing exams or manual uploads).
          </div>
        </div>
      </div>

      {/* Feedback Banners */}
      {errorMsg && (
        <div className="flex items-start gap-2.5 p-4 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-800 font-medium">
          <XCircle size={17} className="shrink-0 mt-0.5 text-red-600" />
          <span className="flex-1">{errorMsg}</span>
        </div>
      )}
      {statusMessage && (
        <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-700 font-medium">
          <Database size={15} className="text-[#0F3D75] shrink-0 mt-0.5" />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* Summary KPI Cards */}
      {summary && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-sm">
            <div className="text-xs font-bold uppercase text-slate-500">Total Records</div>
            <div className="text-xl font-extrabold text-slate-900">{summary.total.toLocaleString()}</div>
          </div>
          <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200">
            <div className="text-xs font-bold uppercase text-emerald-700">Valid Ready</div>
            <div className="text-xl font-extrabold text-emerald-800">{rowsReadyToImport.length.toLocaleString()}</div>
            <div className="text-[11px] text-emerald-700">
              {summary.validReady.toLocaleString()} before review holds
            </div>
          </div>
          <div className="p-3.5 rounded-2xl bg-purple-50 border border-purple-200">
            <div className="text-xs font-bold uppercase text-purple-700">Duplicates</div>
            <div className="text-xl font-extrabold text-purple-800">{summary.hardDuplicates.toLocaleString()}</div>
            <div className="text-[11px] text-purple-700">
              DB: {summary.dbDuplicates} · CSV: {summary.csvDuplicates}
            </div>
          </div>
          <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200">
            <div className="text-xs font-bold uppercase text-amber-700">Title Review</div>
            <div className="text-xl font-extrabold text-amber-800">{summary.possibleTitleDuplicates.toLocaleString()}</div>
            <div className="text-[11px] text-amber-700">{skippedTitleReviewCount} currently skipped</div>
          </div>
          <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200">
            <div className="text-xs font-bold uppercase text-red-700">Invalid</div>
            <div className="text-xl font-extrabold text-red-800">{summary.invalid.toLocaleString()}</div>
          </div>
          <div className="p-3.5 rounded-2xl bg-blue-50 border border-blue-200">
            <div className="text-xs font-bold uppercase text-blue-700">By Source</div>
            <div className="text-xs font-bold text-slate-800 mt-1 space-y-0.5">
              <div>Drive: {summary.bySource.google_drive}</div>
              <div>
                Blob: {summary.bySource.vercel_blob} · PDF: {summary.bySource.direct_pdf}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Subject Resolution Summary Strip */}
      {summary && step >= 2 && step <= 4 && (
        <div
          className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3 rounded-2xl border text-xs ${
            summary.subjectStats.needsReview > 0
              ? 'bg-amber-50 border-amber-200 text-amber-950'
              : 'bg-white border-slate-200 text-slate-700'
          }`}
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-extrabold text-[#0F3D75]">Subject Resolution:</span>
            <span className="inline-flex items-center gap-1 font-bold text-emerald-800">
              {renderSubjectBadge('csv')} {summary.subjectStats.fromCsv}
            </span>
            <span className="inline-flex items-center gap-1 font-bold text-[#0F3D75]">
              {renderSubjectBadge('suggested')} {summary.subjectStats.suggested}
            </span>
            <span className="inline-flex items-center gap-1 font-bold text-indigo-800">
              {renderSubjectBadge('manual')} {summary.subjectStats.manual}
            </span>
            <span
              className={`inline-flex items-center gap-1 font-bold ${
                summary.subjectStats.needsReview > 0 ? 'text-red-800' : 'text-slate-500'
              }`}
            >
              {renderSubjectBadge('missing')} {summary.subjectStats.needsReview} need entry
            </span>
          </div>
          {summary.subjectStats.needsReview > 0 && step !== 3 && (
            <button
              type="button"
              onClick={() => setStep(3)}
              className="px-3 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs cursor-pointer shrink-0"
            >
              Resolve Missing Subjects
            </button>
          )}
        </div>
      )}

      {/* STEP 1: UPLOAD CSV */}
      {step === 1 && (
        <div className="bg-white border border-gray-100 rounded-3xl p-6 shadow-sm space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-extrabold text-[#0F3D75]">Step 1: Upload Books &amp; Resources CSV</h3>
              <p className="text-xs text-slate-600">
                Upload your CSV containing up to hundreds or thousands of records (including the 154 Google Drive PDF records).
              </p>
            </div>
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-[#0F3D75] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <Download size={14} /> Download Sample CSV Template
            </button>
          </div>

          <div
            onClick={() => fileInputRef.current?.click()}
            className="border-2 border-dashed border-[#0F3D75]/30 bg-slate-50/50 hover:bg-blue-50/40 rounded-2xl p-10 text-center transition-colors cursor-pointer"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleFileSelected}
              className="hidden"
            />
            <Upload size={32} className="mx-auto text-[#0F3D75] mb-3" />
            <div className="font-extrabold text-sm text-slate-900">
              {fileName
                ? `Selected: ${fileName} (${rawRows.length.toLocaleString()} rows)`
                : 'Click to upload Books & Learning Resources CSV'}
            </div>
            <p className="text-xs text-slate-500 mt-1.5 max-w-lg mx-auto">
              Auto-detects Google Drive File IDs/URLs, Vercel Blob URLs, Direct PDF links, Title, Education Level,
              Class/Form, Subject, Academic Year, Description, Learning Instructions, and comma-separated Search Tags.
            </p>
          </div>

          {/* Default Fallbacks */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
              Default Fallback Values (Used Only When a CSV Cell Is Blank)
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <label className="space-y-1 block">
                <span className="font-bold text-slate-700">File Source Mode</span>
                <select
                  value={defaults.defaultSourceType}
                  onChange={(e) =>
                    handleDefaultChange('defaultSourceType', e.target.value as BookFileSourceType | 'auto')
                  }
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white"
                >
                  <option value="auto">Auto-detect from URL</option>
                  <option value="google_drive">Google Drive</option>
                  <option value="vercel_blob">Vercel Blob</option>
                  <option value="direct_pdf">Direct PDF URL</option>
                </select>
              </label>

              <label className="space-y-1 block">
                <span className="font-bold text-slate-700">Default Education Level</span>
                <select
                  value={defaults.defaultCategorySlug}
                  onChange={(e) =>
                    handleDefaultChange('defaultCategorySlug', e.target.value as EducationCategorySlug)
                  }
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white"
                >
                  {EDUCATION_CATEGORIES.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1 block">
                <span className="font-bold text-slate-700">Default Class / Form</span>
                <select
                  value={defaults.defaultClassOrForm}
                  onChange={(e) => handleDefaultChange('defaultClassOrForm', e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white"
                >
                  {(BOOKS_CLASS_OPTIONS_BY_CATEGORY[defaults.defaultCategorySlug] || ['All Levels']).map((cls) => (
                    <option key={cls} value={cls}>
                      {cls}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1 block">
                <span className="font-bold text-slate-700">Default Resource Category</span>
                <select
                  value={defaults.defaultResourceType}
                  onChange={(e) => handleDefaultChange('defaultResourceType', e.target.value as ResourceType)}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white"
                >
                  {RESOURCE_TYPES.map((rt) => (
                    <option key={rt} value={rt}>
                      {rt}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1 block">
                <span className="font-bold text-slate-700">Default Academic Year</span>
                <input
                  type="number"
                  min={1990}
                  max={2035}
                  value={defaults.defaultAcademicYear ?? ''}
                  onChange={(e) =>
                    handleDefaultChange(
                      'defaultAcademicYear',
                      e.target.value ? Number(e.target.value) : undefined
                    )
                  }
                  placeholder="Required if CSV lacks year"
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white"
                />
              </label>

              <label className="space-y-1 block">
                <span className="font-bold text-slate-700">Default Examination Type</span>
                <select
                  value={defaults.defaultExaminationType}
                  onChange={(e) => handleDefaultChange('defaultExaminationType', e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white"
                >
                  {EXAMINATION_TYPES.map((et) => (
                    <option key={et} value={et}>
                      {et}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1 block">
                <span className="font-bold text-slate-700">Default Region</span>
                <select
                  value={defaults.defaultRegion}
                  onChange={(e) => handleDefaultChange('defaultRegion', e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white"
                >
                  {TANZANIA_REGIONS.map((reg) => (
                    <option key={reg} value={reg}>
                      {reg}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1 block">
                <span className="font-bold text-slate-700">Default Publication Status</span>
                <select
                  value={defaults.defaultStatus}
                  onChange={(e) => handleDefaultChange('defaultStatus', e.target.value as DocumentStatus)}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white"
                >
                  <option value="pending">Pending Review (Recommended)</option>
                  <option value="approved">Published (Live immediately)</option>
                  <option value="hidden">Hidden (Logged-in users only)</option>
                </select>
              </label>
            </div>

            {/* Default Cover Image URL & Preview */}
            <div className="pt-3 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center gap-3">
              {parseSafeHttpUrl(defaults.defaultThumbnailUrl) && (
                <img
                  src={resolveDirectImageUrl(parseSafeHttpUrl(defaults.defaultThumbnailUrl)!.normalized)}
                  alt="Default books cover preview"
                  referrerPolicy="no-referrer"
                  className="w-28 h-16 rounded-xl object-cover border border-slate-200 bg-white shrink-0"
                />
              )}
              <div className="flex-1 space-y-1 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-700">
                    Default Book Cover / Thumbnail Image URL (Optional — applied if row has no thumbnail)
                  </span>
                  {defaults.defaultThumbnailUrl && (
                    <button
                      type="button"
                      onClick={() => handleDefaultChange('defaultThumbnailUrl', '')}
                      className="text-red-600 hover:underline font-semibold cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>
                <input
                  type="url"
                  value={defaults.defaultThumbnailUrl || ''}
                  onChange={(e) => handleDefaultChange('defaultThumbnailUrl', e.target.value)}
                  placeholder="https://...blob.vercel-storage.com/...png"
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white"
                />
                {defaults.defaultThumbnailUrl?.trim() && !parseSafeHttpUrl(defaults.defaultThumbnailUrl) && (
                  <p className="text-[11px] font-semibold text-amber-700">
                    Enter a valid HTTP/HTTPS image URL (invalid URLs are ignored during import).
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Column Mapping Panel */}
      {headers.length > 0 && step >= 2 && step <= 4 && (
        <div className="bg-white border border-gray-100 rounded-3xl p-5 shadow-sm space-y-3">
          <button
            type="button"
            onClick={() => setShowMapping((prev) => !prev)}
            className="w-full flex items-center justify-between text-left font-bold text-sm text-[#0F3D75] cursor-pointer"
          >
            <span className="flex flex-wrap items-center gap-2">
              <FileSpreadsheet size={16} className="text-[#16803C]" />
              CSV Column Mapping ({Object.values(mapping).filter(Boolean).length} / {BOOKS_CSV_FIELD_SPECS.length} fields mapped)
              {!mapping.subject && (
                <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 border border-amber-300 text-[11px] font-bold">
                  Subject unmapped
                </span>
              )}
            </span>
            {showMapping ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
          </button>

          {!mapping.subject && (
            <div className="flex items-start gap-2 p-3 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-950">
              <AlertTriangle size={15} className="text-amber-600 shrink-0 mt-0.5" />
              <span>
                No CSV column is mapped to <strong>Subject</strong>. Select a column below (e.g. <em>Subject</em>,{' '}
                <em>Subject Name</em>, <em>Somo</em>, <em>Jina la Somo</em>), or review the conservative suggestions
                and edit any missing/ambiguous Subject directly in the preview or validation table.
              </span>
            </div>
          )}

          {showMapping && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 mt-4 pt-4 border-t border-slate-100">
              {BOOKS_CSV_FIELD_SPECS.map((spec) => {
                const isUnmappedSubject = spec.key === 'subject' && !mapping.subject;
                return (
                  <label key={spec.key} className="block space-y-1">
                    <span className="text-xs font-bold text-slate-700 flex items-center justify-between gap-1">
                      <span>
                        {spec.label} {spec.required ? <span className="text-red-600">*</span> : ''}
                      </span>
                      {spec.helper && <span className="text-[11px] font-normal text-slate-400">{spec.helper}</span>}
                    </span>
                    <select
                      value={mapping[spec.key] || ''}
                      onChange={(e) => handleMappingChange(spec.key, e.target.value)}
                      disabled={isImporting}
                      className={`w-full px-2.5 py-2 text-xs rounded-xl border bg-white text-slate-800 ${
                        isUnmappedSubject ? 'border-amber-400 ring-1 ring-amber-200' : 'border-slate-200'
                      }`}
                    >
                      <option value="">— Not mapped (use default if optional) —</option>
                      {headers.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </label>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* STEP 2: PREVIEW RECORDS */}
      {step === 2 && parsedRows.length > 0 && (
        <div className="bg-white border border-gray-100 rounded-3xl p-6 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-extrabold text-[#0F3D75]">
                Step 2: Preview Parsed Records ({fileName})
              </h3>
              <p className="text-xs text-slate-600">
                Inspect mapped Google Drive File IDs, URLs, academic classifications, Academic Years, and Search Tags before validating.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 inline-flex items-center gap-1 cursor-pointer"
              >
                <ArrowLeft size={14} /> Replace CSV
              </button>
              <button
                type="button"
                onClick={() => setStep(3)}
                className="px-4 py-2 rounded-xl bg-[#0F3D75] hover:bg-[#0B2D57] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                Proceed to Validation <ArrowRight size={14} />
              </button>
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-2xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 uppercase text-[11px]">
                <tr>
                  <th className="px-3 py-2.5">Row</th>
                  <th className="px-3 py-2.5">Source</th>
                  <th className="px-3 py-2.5">Title</th>
                  <th className="px-3 py-2.5">Drive File ID / URL</th>
                  <th className="px-3 py-2.5">Level / Class</th>
                  <th className="px-3 py-2.5">Subject (Editable)</th>
                  <th className="px-3 py-2.5">Category</th>
                  <th className="px-3 py-2.5">Year</th>
                  <th className="px-3 py-2.5">Tags</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {parsedRows.slice(0, previewLimit).map((r) => (
                  <tr
                    key={r.rowNumber}
                    className={`hover:bg-slate-50/70 ${
                      r.subjectSource === 'missing' || r.subjectSource === 'ambiguous'
                        ? 'bg-amber-50/30'
                        : ''
                    }`}
                  >
                    <td className="px-3 py-2 font-mono text-slate-500">{r.rowNumber}</td>
                    <td className="px-3 py-2">{renderSourceBadge(r.sourceType)}</td>
                    <td className="px-3 py-2 font-semibold text-slate-900 max-w-[240px] truncate" title={r.title}>
                      {r.title || <span className="text-red-600 italic">Missing title</span>}
                    </td>
                    <td className="px-3 py-2 font-mono text-[11px] text-slate-600 max-w-[200px] truncate">
                      {r.driveFileId ? (
                        <span title={r.driveFileId}>{r.driveFileId}</span>
                      ) : r.rawUrl ? (
                        <span title={r.rawUrl}>{r.rawUrl}</span>
                      ) : (
                        <span className="text-red-600">Missing</span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-slate-700 whitespace-nowrap">
                      {[r.educationLevel, r.classOrForm].filter(Boolean).join(' · ') || '—'}
                    </td>
                    <td className="px-3 py-2 align-top">{renderSubjectEditor(r, r.subjectSource === 'ambiguous')}</td>
                    <td className="px-3 py-2 text-slate-700">{r.resourceType}</td>
                    <td className="px-3 py-2 font-bold text-slate-800">
                      {r.academicYear ?? <span className="text-red-600">Invalid</span>}
                    </td>
                    <td className="px-3 py-2 text-slate-500 max-w-[160px] truncate" title={r.searchTags.join(', ')}>
                      {r.searchTags.join(', ') || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {parsedRows.length > previewLimit && (
            <button
              type="button"
              onClick={() => setPreviewLimit((prev) => prev + 100)}
              className="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-[#0F3D75] cursor-pointer"
            >
              Show More ({parsedRows.length - previewLimit} remaining)
            </button>
          )}
        </div>
      )}

      {/* STEP 3: VALIDATE DATA */}
      {step === 3 && summary && (
        <div className="bg-white border border-gray-100 rounded-3xl p-6 shadow-sm space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-extrabold text-[#0F3D75]">
                Step 3: Validate Data Against Upload Form &amp; Firestore Rules
              </h3>
              <p className="text-xs text-slate-600">
                Verifies required fields (Title, File Source/URL, Subject, Academic Year 1990–2035), rejects placeholder URLs, and enforces Firestore bounds.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 inline-flex items-center gap-1 cursor-pointer"
              >
                <ArrowLeft size={14} /> Preview
              </button>
              <button
                type="button"
                onClick={() => void runDuplicateScan()}
                disabled={dbScanning || summary.total === 0}
                className="px-4 py-2 rounded-xl bg-[#16803C] hover:bg-[#146C33] text-white text-xs font-extrabold inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
              >
                {dbScanning ? <Loader2 size={14} className="animate-spin" /> : <SearchCheck size={14} />}
                {dbScanning ? 'Scanning Firestore...' : 'Run Duplicate Detection'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-1 text-xs text-emerald-900">
              <div className="font-extrabold flex items-center gap-1.5">
                <CheckCircle2 size={15} /> Validation Checks Passed
              </div>
              <p>
                {(summary.total - summary.invalid).toLocaleString()} of {summary.total.toLocaleString()} records pass all required schema checks.
              </p>
            </div>
            <div
              className={`p-4 rounded-2xl border space-y-1 text-xs ${
                summary.invalid > 0
                  ? 'bg-red-50 border-red-200 text-red-900'
                  : 'bg-slate-50 border-slate-200 text-slate-700'
              }`}
            >
              <div className="font-extrabold flex items-center gap-1.5">
                {summary.invalid > 0 ? (
                  <AlertCircle size={15} className="text-red-600" />
                ) : (
                  <CheckCircle2 size={15} className="text-emerald-600" />
                )}
                Invalid Records: {summary.invalid.toLocaleString()}
              </div>
              <p>
                {summary.invalid > 0
                  ? 'Invalid rows will be skipped automatically and listed in the downloadable error report.'
                  : 'Zero validation errors detected! Proceed to Step 4 to check Firestore duplicates.'}
              </p>
            </div>
          </div>

          {summary.invalid > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-red-700">
                  Validation Errors ({summary.invalid})
                </h4>
                <button
                  type="button"
                  onClick={() => handleDownloadReport(true)}
                  className="text-xs font-bold text-[#0F3D75] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <Download size={13} /> Download Error CSV
                </button>
              </div>
              <div className="overflow-x-auto border border-red-200 rounded-2xl max-h-96 overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-red-50 text-red-800 uppercase text-[11px] sticky top-0 z-10">
                    <tr>
                      <th className="px-3 py-2">Row</th>
                      <th className="px-3 py-2">Title</th>
                      <th className="px-3 py-2">Subject (Enter to Fix)</th>
                      <th className="px-3 py-2">Source / URL</th>
                      <th className="px-3 py-2">Validation Errors</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-red-100">
                    {parsedRows
                      .filter((r) => !r.isValid)
                      .map((r) => (
                        <tr key={r.rowNumber}>
                          <td className="px-3 py-2 font-mono align-top">{r.rowNumber}</td>
                          <td className="px-3 py-2 font-semibold align-top max-w-[220px]">{r.title || '—'}</td>
                          <td className="px-3 py-2 align-top">{renderSubjectEditor(r, true)}</td>
                          <td className="px-3 py-2 font-mono text-[11px] max-w-[180px] truncate align-top">
                            {r.rawUrl || r.driveFileId || '—'}
                          </td>
                          <td className="px-3 py-2 text-red-700 font-medium align-top">{r.validationErrors.join(' · ')}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {summary.subjectStats.suggested > 0 && (
            <div className="p-4 rounded-2xl bg-blue-50/70 border border-blue-200 text-xs text-slate-700 flex items-start gap-2.5">
              <Info size={16} className="text-[#0F3D75] shrink-0 mt-0.5" />
              <div>
                <strong>{summary.subjectStats.suggested}</strong> row(s) received a conservative Subject suggestion
                from a clear title or filename because the CSV Subject was blank. You can inspect or override any
                Subject in Step 2 (Preview) or Step 4 (Duplicates) before importing.
              </div>
            </div>
          )}
        </div>
      )}

      {/* STEP 4: DETECT DUPLICATES & MANUAL TITLE REVIEW */}
      {step === 4 && summary && (
        <div className="bg-white border border-gray-100 rounded-3xl p-6 shadow-sm space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-extrabold text-[#0F3D75]">
                Step 4: Duplicate Detection &amp; Manual Title Review
              </h3>
              <p className="text-xs text-slate-600">
                Drive File ID and URL duplicates are automatically skipped. Possible duplicate titles are held for your manual review below.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void runDuplicateScan()}
                disabled={dbScanning}
                className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-[#0F3D75] inline-flex items-center gap-1.5 cursor-pointer"
              >
                {dbScanning ? <Loader2 size={14} className="animate-spin" /> : <SearchCheck size={14} />}
                Re-scan Firestore
              </button>
              <button
                type="button"
                onClick={() => setStep(5)}
                disabled={!dbScanDone}
                className="px-4 py-2 rounded-xl bg-[#0F3D75] hover:bg-[#0B2D57] text-white text-xs font-extrabold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                Continue to Confirmation <ArrowRight size={14} />
              </button>
            </div>
          </div>

          {titleScanTruncated && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
              <AlertTriangle size={16} className="shrink-0 mt-0.5 text-amber-600" />
              <span>
                Firestore has 1,000+ Books records. Exact Drive File ID, URL, and doc ID duplicates are checked across the entire database, while fuzzy title review scanned the first 1,000 Books records.
              </span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5 text-xs">
              {(
                [
                  { id: 'all', label: `All (${parsedRows.length})` },
                  {
                    id: 'ready',
                    label: `Clean Ready (${parsedRows.filter((r) => r.isValid && !r.isHardDuplicate && !r.possibleTitleDuplicate).length})`,
                  },
                  { id: 'title_review', label: `Title Review (${summary.possibleTitleDuplicates})` },
                  { id: 'duplicate', label: `Skipped Duplicates (${summary.hardDuplicates})` },
                  { id: 'invalid', label: `Invalid (${summary.invalid})` },
                ] as { id: PreviewFilter; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setPreviewFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-xl font-bold border transition-colors cursor-pointer ${
                    previewFilter === tab.id
                      ? 'bg-[#0F3D75] text-white border-[#0F3D75]'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {summary.possibleTitleDuplicates > 0 && (
              <div className="flex items-center gap-2 text-xs">
                <span className="font-bold text-amber-800">Title Flags:</span>
                <button
                  type="button"
                  onClick={() => setAllTitleDecisions('skip')}
                  className="px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold cursor-pointer"
                >
                  Skip All
                </button>
                <button
                  type="button"
                  onClick={() => setAllTitleDecisions('import')}
                  className="px-2.5 py-1 rounded-lg bg-emerald-100 hover:bg-emerald-200 text-emerald-900 font-bold cursor-pointer"
                >
                  Approve All
                </button>
              </div>
            )}
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-2xl max-h-[420px] overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 uppercase text-[11px] sticky top-0">
                <tr>
                  <th className="px-3 py-2.5">Row</th>
                  <th className="px-3 py-2.5">Title &amp; Match</th>
                  <th className="px-3 py-2.5">Source / Drive ID</th>
                  <th className="px-3 py-2.5">Year / Subject</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRows.slice(0, 200).map((r) => (
                  <tr key={r.rowNumber} className="hover:bg-slate-50/70">
                    <td className="px-3 py-2 font-mono text-slate-500">{r.rowNumber}</td>
                    <td className="px-3 py-2 max-w-xs">
                      <div className="font-semibold text-slate-900 truncate" title={r.title}>
                        {r.title || '—'}
                      </div>
                      {r.isHardDuplicate && (
                        <div className="text-[11px] text-purple-700 font-medium">{r.duplicateReason}</div>
                      )}
                      {r.possibleTitleDuplicate && (
                        <div className="text-[11px] text-amber-800 font-medium">
                          Possible title match ({r.possibleTitleMatchSource?.toUpperCase()}): {r.possibleTitleMatchTitle}
                        </div>
                      )}
                      {!r.isValid && (
                        <div className="text-[11px] text-red-700 font-medium">{r.validationErrors.join(' · ')}</div>
                      )}
                    </td>
                    <td className="px-3 py-2 space-y-1">
                      {renderSourceBadge(r.sourceType)}
                      {r.driveFileId && (
                        <div className="font-mono text-[11px] text-slate-500 truncate max-w-[160px]">
                          {r.driveFileId}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2 text-slate-700 align-top space-y-1">
                      {renderSubjectEditor(r)}
                      <div className="text-[11px] text-slate-500">
                        {r.academicYear ?? 'No year'} · {r.classOrForm}
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      {!r.isValid ? (
                        <span className="px-2 py-0.5 rounded-lg bg-red-100 text-red-800 font-bold text-[11px]">
                          Invalid
                        </span>
                      ) : r.isHardDuplicate ? (
                        <span className="px-2 py-0.5 rounded-lg bg-purple-100 text-purple-800 font-bold text-[11px]">
                          Duplicate (Skip)
                        </span>
                      ) : r.possibleTitleDuplicate ? (
                        <span className="px-2 py-0.5 rounded-lg bg-amber-100 text-amber-900 font-bold text-[11px]">
                          Manual Review
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-lg bg-emerald-100 text-emerald-800 font-bold text-[11px]">
                          Ready
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-right">
                      {r.isValid && !r.isHardDuplicate && r.possibleTitleDuplicate ? (
                        <select
                          value={titleReviewDecisions[r.rowNumber] || 'skip'}
                          onChange={(e) =>
                            setTitleReviewDecisions((prev) => ({
                              ...prev,
                              [r.rowNumber]: e.target.value as 'import' | 'skip',
                            }))
                          }
                          className="px-2 py-1 rounded-lg border border-amber-300 bg-amber-50 text-amber-950 text-xs font-bold"
                        >
                          <option value="skip">Skip (Hold)</option>
                          <option value="import">Import Anyway</option>
                        </select>
                      ) : parseSafeHttpUrl(r.downloadUrl || r.rawUrl) ? (
                        <a
                          href={parseSafeHttpUrl(r.downloadUrl || r.rawUrl)!.normalized}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#0F3D75] hover:underline font-semibold"
                        >
                          View <ExternalLink size={11} />
                        </a>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {filteredRows.length > 200 && (
            <p className="text-xs text-slate-500">
              Showing first 200 matching rows. Use filters above or download the CSV report to inspect all {filteredRows.length} rows.
            </p>
          )}
        </div>
      )}

      {/* STEP 5: CONFIRM & IMPORT */}
      {step === 5 && summary && (
        <div className="bg-white border border-gray-100 rounded-3xl p-6 shadow-sm space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-extrabold text-[#0F3D75]">
                Step 5: Admin Confirmation &amp; Safe Batched Import
              </h3>
              <p className="text-xs text-slate-600">
                Review the final counts below. Nothing will be overwritten or deleted in Firestore.
              </p>
            </div>
            <button
              type="button"
              disabled={isImporting}
              onClick={() => setStep(4)}
              className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <ArrowLeft size={14} /> Back to Duplicates
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200">
              <div className="font-bold uppercase text-emerald-700">Will Import</div>
              <div className="text-2xl font-extrabold text-emerald-800">{rowsReadyToImport.length}</div>
            </div>
            <div className="p-4 rounded-2xl bg-purple-50 border border-purple-200">
              <div className="font-bold uppercase text-purple-700">Will Skip (Duplicates)</div>
              <div className="text-2xl font-extrabold text-purple-800">{summary.hardDuplicates}</div>
            </div>
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200">
              <div className="font-bold uppercase text-amber-700">Held (Title Review)</div>
              <div className="text-2xl font-extrabold text-amber-800">{skippedTitleReviewCount}</div>
            </div>
            <div className="p-4 rounded-2xl bg-red-50 border border-red-200">
              <div className="font-bold uppercase text-red-700">Will Skip (Invalid)</div>
              <div className="text-2xl font-extrabold text-red-800">{summary.invalid}</div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 px-4 py-3 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-700">
            <span className="font-extrabold text-[#0F3D75]">Resolved Subject Breakdown (Ready to Import):</span>
            <span className="inline-flex items-center gap-1 font-bold text-emerald-800">
              {renderSubjectBadge('csv')} {readySubjectCounts.fromCsv} from CSV
            </span>
            <span className="inline-flex items-center gap-1 font-bold text-[#0F3D75]">
              {renderSubjectBadge('suggested')} {readySubjectCounts.suggested} suggested
            </span>
            <span className="inline-flex items-center gap-1 font-bold text-indigo-800">
              {renderSubjectBadge('manual')} {readySubjectCounts.manual} manually set
            </span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs">
            <label className="flex items-start gap-2.5 cursor-pointer flex-1">
              <input
                type="checkbox"
                checked={copyrightConfirmed}
                onChange={(e) => setCopyrightConfirmed(e.target.checked)}
                disabled={isImporting}
                className="mt-0.5 accent-[#16803C]"
              />
              <span className="text-slate-700 leading-relaxed">
                <strong className="text-slate-900 inline-flex items-center gap-1">
                  <ShieldCheck size={14} className="text-[#16803C]" /> Authenticity &amp; Copyright Confirmation:
                </strong>{' '}
                I confirm that these {rowsReadyToImport.length} educational resources are genuine and authorized for educational distribution on Lupanulla Elimu Hub.
              </span>
            </label>

            <label className="flex items-center gap-2 shrink-0">
              <span className="font-bold text-slate-700">Batch Size:</span>
              <select
                value={batchSize}
                onChange={(e) => setBatchSize(Number(e.target.value))}
                disabled={isImporting}
                className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white font-bold"
              >
                <option value={25}>25 / batch</option>
                <option value={50}>50 / batch</option>
                <option value={100}>100 / batch</option>
                <option value={200}>200 / batch</option>
              </select>
            </label>
          </div>

          {isImporting && (
            <div className="space-y-2 p-4 rounded-2xl bg-[#EDF4FC] border border-[#0F3D75]/20">
              <div className="flex flex-wrap justify-between gap-2 text-xs font-bold text-[#0F3D75]">
                <span className="inline-flex items-center gap-2">
                  <Loader2 size={14} className="animate-spin" />
                  Importing: {progress.processed} / {progress.total} ({pct}%)
                </span>
                <span>
                  Imported: {progress.imported} · Skipped Dups: {progress.skippedDuplicate} · Failed: {progress.failed}
                </span>
              </div>
              <div className="w-full h-3 bg-white rounded-full overflow-hidden">
                <div className="h-full bg-[#16803C] transition-all duration-300" style={{ width: `${pct}%` }} />
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void handleConfirmAndImport()}
              disabled={isImporting || !copyrightConfirmed || rowsReadyToImport.length === 0}
              className="px-6 py-3 rounded-2xl bg-[#16803C] hover:bg-[#146C33] text-white font-extrabold text-xs uppercase tracking-wide inline-flex items-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              {isImporting ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
              {isImporting
                ? 'Importing Safely...'
                : `Confirm & Import ${rowsReadyToImport.length.toLocaleString()} Resources`}
            </button>

            {issueCount > 0 && (
              <button
                type="button"
                onClick={() => handleDownloadReport(true)}
                className="px-4 py-3 rounded-2xl bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 font-bold text-xs inline-flex items-center gap-2 cursor-pointer"
              >
                <Download size={14} /> Download Skipped / Error CSV ({issueCount})
              </button>
            )}
          </div>
        </div>
      )}

      {/* STEP 6: FINAL IMPORT REPORT */}
      {step === 6 && finalReport && (
        <div className="bg-white border-2 border-[#16803C]/30 rounded-3xl p-6 shadow-sm space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2 text-[#16803C] font-extrabold text-xs uppercase tracking-wider">
                <CheckCircle2 size={16} /> Import Operation Complete
              </div>
              <h3 className="text-xl font-extrabold text-[#0F3D75]">Step 6: Final Import Report</h3>
              <p className="text-xs text-slate-600">
                Batch <code className="font-mono bg-slate-100 px-1.5 py-0.5 rounded">{finalReport.batchId}</code> ·{' '}
                {finalReport.fileName} · {new Date(finalReport.completedAt).toLocaleString()}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleDownloadReport(true)}
                className="px-4 py-2.5 rounded-xl bg-amber-50 border border-amber-300 hover:bg-amber-100 text-amber-900 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download size={14} /> Download Error / Skipped Report CSV
              </button>
              <button
                type="button"
                onClick={() => handleDownloadReport(false)}
                className="px-4 py-2.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download size={14} /> Download Full Report CSV
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="px-4 py-2.5 rounded-xl bg-[#0F3D75] hover:bg-[#0B2D57] text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw size={14} /> Start New Import
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
              <div className="font-bold uppercase text-slate-500">Total</div>
              <div className="text-xl font-extrabold text-slate-900">{finalReport.totalRows}</div>
            </div>
            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200">
              <div className="font-bold uppercase text-emerald-700">Imported</div>
              <div className="text-xl font-extrabold text-emerald-800">{finalReport.importedCount}</div>
            </div>
            <div className="p-3.5 rounded-2xl bg-purple-50 border border-purple-200">
              <div className="font-bold uppercase text-purple-700">Duplicates Skipped</div>
              <div className="text-xl font-extrabold text-purple-800">{finalReport.skippedDuplicatesCount}</div>
            </div>
            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200">
              <div className="font-bold uppercase text-amber-700">Manual Review Held</div>
              <div className="text-xl font-extrabold text-amber-800">{finalReport.skippedManualReviewCount}</div>
            </div>
            <div className="p-3.5 rounded-2xl bg-orange-50 border border-orange-200">
              <div className="font-bold uppercase text-orange-700">Invalid</div>
              <div className="text-xl font-extrabold text-orange-800">{finalReport.invalidCount}</div>
            </div>
            <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200">
              <div className="font-bold uppercase text-red-700">Write Failed</div>
              <div className="text-xl font-extrabold text-red-800">{finalReport.failedCount}</div>
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-2xl max-h-96 overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 uppercase text-[11px] sticky top-0">
                <tr>
                  <th className="px-3 py-2">Row</th>
                  <th className="px-3 py-2">Outcome</th>
                  <th className="px-3 py-2">Title</th>
                  <th className="px-3 py-2">Source</th>
                  <th className="px-3 py-2">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {finalReport.rows.map((r) => (
                  <tr key={`${r.rowNumber}-${r.outcome}`} className="hover:bg-slate-50/70">
                    <td className="px-3 py-2 font-mono">{r.rowNumber}</td>
                    <td className="px-3 py-2">
                      <span
                        className={`px-2 py-0.5 rounded-lg text-[11px] font-bold ${
                          r.outcome === 'imported'
                            ? 'bg-emerald-100 text-emerald-800'
                            : r.outcome === 'skipped_duplicate'
                            ? 'bg-purple-100 text-purple-800'
                            : r.outcome === 'skipped_manual_review'
                            ? 'bg-amber-100 text-amber-900'
                            : 'bg-red-100 text-red-800'
                        }`}
                      >
                        {r.outcome.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="px-3 py-2 font-semibold max-w-xs truncate">{r.title}</td>
                    <td className="px-3 py-2 text-slate-600">{r.sourceType}</td>
                    <td className="px-3 py-2 text-slate-600">{r.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {finalReport.failedCount > 0 && (
            <div className="flex items-start gap-2 p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
              <AlertTriangle size={16} className="shrink-0 mt-0.5 text-amber-600" />
              <span>
                {finalReport.failedCount} record(s) failed to save. Download the error report CSV above to inspect the exact reason for each failed row.
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
