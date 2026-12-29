import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Upload,
  FileSpreadsheet,
  FolderSync,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Play,
  Pause,
  Square,
  RotateCcw,
  RefreshCw,
  ShieldCheck,
  Clock,
  ExternalLink,
  Search,
  ListChecks,
  CalendarClock,
  Eye,
  LogOut,
  FileWarning,
  ArrowRight,
  Link2,
} from 'lucide-react';
import type {
  DocumentMetadata,
  DocumentStatus,
  ImportJob,
  ImportJobError,
  SyncSchedule,
  SyncScheduleFrequency,
  UserProfile,
} from '../types';
import {
  DEFAULT_DRIVE_FOLDER_ID,
  CSV_FIELD_SPECS,
  type CsvColumnMapping,
  type CsvMappableField,
  parseCsvRecords,
  autoMapCsvHeaders,
  createDuplicateIndex,
  normalizeCsvRowToDocument,
  normalizeTitleDuplicateKey,
  extractGoogleDriveFileId,
  isValidDriveFolderId,
  chunkArray,
} from '../utils/bulkImport';
import {
  auth,
  connectGoogleDriveForSync,
  getDriveAccessToken,
  clearDriveAccessToken,
  fetchExistingDocumentIdentifiers,
  batchSaveImportedDocuments,
  createImportJob,
  updateImportJob,
  fetchImportJobs,
  recordImportJobErrors,
  fetchImportJobErrors,
  markImportJobErrorResolved,
  saveSyncSchedule,
  fetchSyncSchedules,
  type ExistingDocumentIdentifier,
} from '../firebase';

interface AdminBulkImportSyncTabProps {
  userProfile: UserProfile;
  onLogAction: (
    action: string,
    targetId: string,
    targetName: string,
    details: string
  ) => Promise<void>;
  onRefreshDashboard?: () => void;
}

interface LogEntry {
  time: string;
  level: 'info' | 'success' | 'warn' | 'error';
  message: string;
}

interface FailedRowMemory {
  rowIndex: number;
  title?: string;
  driveFileId?: string;
  reason: string;
  rawRow?: Record<string, string>;
}

const DEFAULT_SCHEDULE_ID = 'primary_drive_sync';

function formatTimeNow(): string {
  return new Date().toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function formatDateTime(ms?: number): string {
  if (!ms) return 'Never';
  try {
    return new Date(ms).toLocaleString();
  } catch {
    return 'Unknown';
  }
}

export default function AdminBulkImportSyncTab({
  userProfile,
  onLogAction,
  onRefreshDashboard,
}: AdminBulkImportSyncTabProps) {
  const [subTab, setSubTab] = useState<'csv' | 'drive'>('csv');

  // Shared catalog index for accurate duplicate detection
  const [existingDocs, setExistingDocs] = useState<ExistingDocumentIdentifier[]>([]);
  const [loadingIndex, setLoadingIndex] = useState(false);

  // History & logs
  const [importJobs, setImportJobs] = useState<ImportJob[]>([]);
  const [loadingJobs, setLoadingJobs] = useState(false);
  const [selectedJobErrors, setSelectedJobErrors] = useState<{
    job: ImportJob;
    errors: ImportJobError[];
  } | null>(null);
  const [loadingErrors, setLoadingErrors] = useState(false);

  // ── CSV Bulk Import State ──────────────────────────────────────────────────
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [csvFileName, setCsvFileName] = useState('');
  const [csvDelimiter, setCsvDelimiter] = useState<',' | ';' | '\t'>(',');
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [csvRows, setCsvRows] = useState<Record<string, string>[]>([]);
  const [columnMapping, setColumnMapping] = useState<CsvColumnMapping>({});
  const [parsingCsv, setParsingCsv] = useState(false);
  const [csvError, setCsvError] = useState<string | null>(null);

  // Import defaults
  const [defaultStatus, setDefaultStatus] = useState<DocumentStatus>('approved');
  const [defaultSourceName, setDefaultSourceName] = useState('NECTA / Lupanulla Elimu Hub');
  const [defaultCopyright, setDefaultCopyright] = useState(
    'Shared for educational purposes. Source attribution retained.'
  );
  const [batchSize, setBatchSize] = useState<number>(250);

  // Runner state
  const [csvRunState, setCsvRunState] = useState<
    'idle' | 'running' | 'paused' | 'completed' | 'cancelled'
  >('idle');
  const pauseRequestedRef = useRef(false);
  const cancelRequestedRef = useRef(false);
  const [activeCsvJobId, setActiveCsvJobId] = useState<string | null>(null);
  const [resumeCursor, setResumeCursor] = useState<number>(0);
  const [csvStats, setCsvStats] = useState({
    total: 0,
    processed: 0,
    imported: 0,
    skipped: 0,
    failed: 0,
  });
  const [csvFailedRows, setCsvFailedRows] = useState<FailedRowMemory[]>([]);
  const [csvLogs, setCsvLogs] = useState<LogEntry[]>([]);

  // ── Google Drive Folder Sync State ─────────────────────────────────────────
  const [driveConnected, setDriveConnected] = useState<boolean>(Boolean(getDriveAccessToken()));
  const [driveAccountEmail, setDriveAccountEmail] = useState<string>('');
  const [connectingDrive, setConnectingDrive] = useState(false);
  const [driveFolderId, setDriveFolderId] = useState(DEFAULT_DRIVE_FOLDER_ID);
  const [verifiedFolder, setVerifiedFolder] = useState<{
    id: string;
    name: string;
    modifiedTime: string | null;
  } | null>(null);
  const [driveStatusMsg, setDriveStatusMsg] = useState<string | null>(null);
  const [driveError, setDriveError] = useState<string | null>(null);
  const [driveScanning, setDriveScanning] = useState(false);
  const driveCancelRef = useRef(false);
  const [scanProgress, setScanProgress] = useState({
    foldersScanned: 0,
    pdfsFound: 0,
    alreadyCataloged: 0,
    newFound: 0,
    pendingFoldersCount: 0,
  });
  const [discoveredDocs, setDiscoveredDocs] = useState<DocumentMetadata[]>([]);
  const [selectedDocIds, setSelectedDocIds] = useState<Set<string>>(new Set());
  const [driveSearchFilter, setDriveSearchFilter] = useState('');
  const [importingDriveDocs, setImportingDriveDocs] = useState(false);
  const [driveImportResult, setDriveImportResult] = useState<{
    imported: number;
    failed: number;
  } | null>(null);

  // Scheduled sync config (persisted in Firestore sync_schedules)
  const [scheduleFrequency, setScheduleFrequency] = useState<SyncScheduleFrequency>('manual');
  const [scheduleEnabled, setScheduleEnabled] = useState(false);
  const [scheduleSavedMsg, setScheduleSavedMsg] = useState<string | null>(null);
  const [savingSchedule, setSavingSchedule] = useState(false);
  const [savedSchedule, setSavedSchedule] = useState<SyncSchedule | null>(null);

  const appendLog = (level: LogEntry['level'], message: string) => {
    setCsvLogs((prev) => [{ time: formatTimeNow(), level, message }, ...prev].slice(0, 120));
  };

  const refreshExistingIndex = async (): Promise<ExistingDocumentIdentifier[]> => {
    setLoadingIndex(true);
    try {
      const list = await fetchExistingDocumentIdentifiers();
      setExistingDocs(list);
      return list;
    } finally {
      setLoadingIndex(false);
    }
  };

  const refreshHistory = async () => {
    setLoadingJobs(true);
    try {
      const jobs = await fetchImportJobs(25);
      setImportJobs(jobs);
    } finally {
      setLoadingJobs(false);
    }
  };

  const loadSchedule = async () => {
    const schedules = await fetchSyncSchedules();
    const match = schedules.find((s) => s.id === DEFAULT_SCHEDULE_ID) || schedules[0];
    if (match) {
      setSavedSchedule(match);
      setDriveFolderId(match.folderId || DEFAULT_DRIVE_FOLDER_ID);
      setScheduleFrequency(match.frequency || 'manual');
      setScheduleEnabled(Boolean(match.enabled));
      if (match.defaultSourceName) setDefaultSourceName(match.defaultSourceName);
      if (match.defaultCopyright) setDefaultCopyright(match.defaultCopyright);
      if (match.defaultStatus) setDefaultStatus(match.defaultStatus);
    }
  };

  useEffect(() => {
    refreshExistingIndex();
    refreshHistory();
    loadSchedule();
  }, []);

  const duplicateIndex = useMemo(() => createDuplicateIndex(existingDocs), [existingDocs]);

  const previewOutcomes = useMemo(() => {
    if (csvRows.length === 0 || csvHeaders.length === 0) return [];
    const seenIds = new Set<string>();
    const seenTitleKeys = new Set<string>();
    const defaults = {
      defaultStatus,
      defaultSourceName,
      defaultCopyright,
      uploadedBy: userProfile.uid,
      uploadedByName: userProfile.name || userProfile.email || 'Admin',
    };
    return csvRows.slice(0, 15).map((row, idx) =>
      normalizeCsvRowToDocument(
        row,
        idx,
        columnMapping,
        defaults,
        duplicateIndex,
        seenIds,
        seenTitleKeys
      )
    );
  }, [
    csvRows,
    csvHeaders,
    columnMapping,
    defaultStatus,
    defaultSourceName,
    defaultCopyright,
    duplicateIndex,
    userProfile,
  ]);

  const getFirebaseIdToken = async (): Promise<string> => {
    const token = await auth.currentUser?.getIdToken();
    if (!token) {
      throw new Error('Your admin session expired. Please sign in again.');
    }
    return token;
  };

  const handleCsvFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setCsvError(null);
    setParsingCsv(true);
    setCsvRunState('idle');
    setResumeCursor(0);
    setCsvFailedRows([]);
    setCsvStats({ total: 0, processed: 0, imported: 0, skipped: 0, failed: 0 });
    setActiveCsvJobId(null);

    try {
      if (!file.name.toLowerCase().endsWith('.csv') && file.type !== 'text/csv') {
        throw new Error('Please select a valid .csv file.');
      }

      const idToken = await getFirebaseIdToken();
      const formData = new FormData();
      formData.append('file', file);

      // Parse server-side to validate UTF-8, inspect real headers, and get suggested mapping
      const resp = await fetch('/api/bulk-import/parse-csv', {
        method: 'POST',
        headers: { Authorization: `Bearer ${idToken}` },
        body: formData,
      });
      const payload = await resp.json();
      if (!resp.ok) {
        throw new Error(payload?.error || 'Failed to parse CSV file on server.');
      }

      // Also parse locally so 7,294+ rows can be streamed in bounded chunks without keeping server RAM state
      const fileText = await file.text();
      const localParsed = parseCsvRecords(fileText, payload.delimiter);
      const headers = Array.isArray(payload.headers) && payload.headers.length > 0
        ? payload.headers
        : localParsed.headers;

      setCsvFileName(payload.fileName || file.name);
      setCsvDelimiter(payload.delimiter || localParsed.delimiter);
      setCsvHeaders(headers);
      setCsvRows(localParsed.rows);
      setColumnMapping(payload.suggestedMapping || autoMapCsvHeaders(headers));
      setCsvStats({
        total: localParsed.totalRows,
        processed: 0,
        imported: 0,
        skipped: 0,
        failed: 0,
      });
      appendLog(
        'info',
        `Loaded "${file.name}" (${localParsed.totalRows.toLocaleString()} rows, ${headers.length} columns detected).`
      );
      await refreshExistingIndex();
    } catch (err: any) {
      setCsvError(err?.message || 'Could not read CSV file.');
      appendLog('error', err?.message || 'Failed to load CSV file.');
    } finally {
      setParsingCsv(false);
    }
  };

  const updateMappingField = (field: CsvMappableField, header: string) => {
    setColumnMapping((prev) => {
      const next = { ...prev };
      if (!header) {
        delete next[field];
      } else {
        next[field] = header;
      }
      return next;
    });
  };

  const buildMatchingExistingSubset = (
    chunk: Record<string, string>[],
    fullExisting: ExistingDocumentIdentifier[]
  ): ExistingDocumentIdentifier[] => {
    const candidateDriveIds = new Set<string>();
    const candidateTitles = new Set<string>();

    const driveIdHeader = columnMapping.driveFileId;
    const driveUrlHeader = columnMapping.driveUrl;
    const downloadUrlHeader = columnMapping.downloadUrl;
    const titleHeader = columnMapping.title;

    for (const row of chunk) {
      const id1 = driveIdHeader ? extractGoogleDriveFileId(row[driveIdHeader]) : null;
      const id2 = driveUrlHeader ? extractGoogleDriveFileId(row[driveUrlHeader]) : null;
      const id3 = downloadUrlHeader ? extractGoogleDriveFileId(row[downloadUrlHeader]) : null;
      if (id1) candidateDriveIds.add(id1);
      if (id2) candidateDriveIds.add(id2);
      if (id3) candidateDriveIds.add(id3);
      if (titleHeader && row[titleHeader]) {
        candidateTitles.add(
          row[titleHeader].toLowerCase().replace(/\.pdf$/i, '').replace(/[^a-z0-9]+/g, ' ').trim()
        );
      }
    }

    return fullExisting.filter((ex) => {
      if (ex.driveFileId && candidateDriveIds.has(ex.driveFileId)) return true;
      if (ex.fileId && candidateDriveIds.has(ex.fileId)) return true;
      const normTitle = ex.title
        .toLowerCase()
        .replace(/\.pdf$/i, '')
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();
      return candidateTitles.has(normTitle);
    });
  };

  const runCsvImportRows = async (
    rowsToProcess: Record<string, string>[],
    options: {
      startIndex: number;
      jobId?: string | null;
      isRetry?: boolean;
      retryErrorMap?: Map<number, string>;
    }
  ) => {
    if (rowsToProcess.length === 0) return;

    if (!columnMapping.title) {
      setCsvError('Please map the required "Title" column before starting the import.');
      return;
    }

    setCsvError(null);
    pauseRequestedRef.current = false;
    cancelRequestedRef.current = false;
    setCsvRunState('running');

    let latestExisting = existingDocs;
    if (latestExisting.length === 0) {
      latestExisting = await refreshExistingIndex();
    }

    let jobId = options.jobId || activeCsvJobId;
    if (!jobId) {
      jobId = `csv_${Date.now()}`;
      setActiveCsvJobId(jobId);
      try {
        await createImportJob({
          id: jobId,
          type: 'csv_bulk_import',
          status: 'running',
          sourceLabel: csvFileName || 'catalog.csv',
          totalRows: rowsToProcess.length,
          processedCount: 0,
          importedCount: 0,
          skippedCount: 0,
          failedCount: 0,
          lastCursor: 0,
          defaultStatus,
        });
      } catch (err: any) {
        appendLog('warn', `Job tracking unavailable (${err?.message || 'Firestore rules'}). Continuing import.`);
      }
    } else {
      await updateImportJob(jobId, { status: 'running' });
    }

    const totalTarget = options.isRetry ? rowsToProcess.length : csvRows.length;
    let processed = options.isRetry ? 0 : options.startIndex;
    let imported = options.isRetry ? 0 : csvStats.imported;
    let skipped = options.isRetry ? 0 : csvStats.skipped;
    let failed = options.isRetry ? 0 : csvStats.failed;

    const batchSeenIds = new Set<string>();
    const batchSeenTitleKeys = new Set<string>();
    const newlyFailed: FailedRowMemory[] = options.isRetry ? [] : [...csvFailedRows];
    const effectiveBatchSize = Math.max(50, Math.min(400, batchSize));

    try {
      for (let cursor = options.isRetry ? 0 : options.startIndex; cursor < rowsToProcess.length; cursor += effectiveBatchSize) {
        if (cancelRequestedRef.current) {
          setCsvRunState('cancelled');
          setResumeCursor(cursor);
          await updateImportJob(jobId, {
            status: 'cancelled',
            processedCount: processed,
            importedCount: imported,
            skippedCount: skipped,
            failedCount: failed,
            lastCursor: cursor,
            completedAt: Date.now(),
          });
          appendLog('warn', `Import cancelled at row ${cursor.toLocaleString()}.`);
          break;
        }

        if (pauseRequestedRef.current) {
          setCsvRunState('paused');
          setResumeCursor(cursor);
          await updateImportJob(jobId, {
            status: 'paused',
            processedCount: processed,
            importedCount: imported,
            skippedCount: skipped,
            failedCount: failed,
            lastCursor: cursor,
          });
          appendLog('warn', `Import paused at row ${cursor.toLocaleString()}. Click Resume to continue.`);
          break;
        }

        const chunk = rowsToProcess.slice(cursor, cursor + effectiveBatchSize);
        const idToken = await getFirebaseIdToken();
        const existingSubset = buildMatchingExistingSubset(chunk, latestExisting);

        // Pass only seen keys relevant to this chunk to keep HTTP payloads small
        const relevantSeenIds = Array.from(batchSeenIds).slice(-2000);
        const relevantSeenTitles = Array.from(batchSeenTitleKeys).slice(-2000);

        const prepareResp = await fetch('/api/bulk-import/prepare-batch', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            rows: chunk,
            startIndex: cursor,
            mapping: columnMapping,
            defaults: {
              defaultStatus,
              defaultSourceName,
              defaultCopyright,
              importJobId: jobId,
            },
            existing: existingSubset,
            batchSeenIds: relevantSeenIds,
            batchSeenTitleKeys: relevantSeenTitles,
          }),
        });

        const prepared = await prepareResp.json();
        if (!prepareResp.ok) {
          throw new Error(prepared?.error || `Batch preparation failed at row ${cursor + 1}.`);
        }

        const readyItems: Array<{ rowIndex: number; docId: string; driveFileId?: string; doc: DocumentMetadata }> =
          Array.isArray(prepared.ready) ? prepared.ready : [];
        const skippedItems: Array<{ rowIndex: number; title?: string; reason: string }> =
          Array.isArray(prepared.skipped) ? prepared.skipped : [];
        const prepErrors: FailedRowMemory[] = Array.isArray(prepared.errors) ? prepared.errors : [];

        for (const id of prepared.seenIdsDelta || []) batchSeenIds.add(String(id));
        for (const key of prepared.seenTitleKeysDelta || []) batchSeenTitleKeys.add(String(key));

        let committedCount = 0;
        let commitErrors: FailedRowMemory[] = [];

        if (readyItems.length > 0) {
          const docsToCommit = readyItems.map((r) => r.doc);
          const commitRes = await batchSaveImportedDocuments(docsToCommit);
          committedCount = commitRes.committed;

          // Update local existing index so subsequent chunks skip these newly added records
          for (const d of docsToCommit) {
            latestExisting = latestExisting.concat({
              id: d.id,
              fileId: d.fileId,
              driveFileId: d.driveFileId,
              title: d.title,
              subject: d.subject,
              year: d.year,
            });
            if (d.driveFileId) batchSeenIds.add(d.driveFileId);
            batchSeenTitleKeys.add(normalizeTitleDuplicateKey(d.title, d.subject, d.year));
          }

          commitErrors = commitRes.failed.map((f, idx) => ({
            rowIndex: readyItems[idx]?.rowIndex ?? cursor + idx,
            title: f.doc.title,
            driveFileId: f.doc.driveFileId,
            reason: f.reason,
          }));
        }

        const batchErrors = [...prepErrors, ...commitErrors];
        if (batchErrors.length > 0 && jobId) {
          try {
            await recordImportJobErrors(jobId, batchErrors);
          } catch {
            // Non-blocking log failure
          }
          newlyFailed.push(...batchErrors);
        }

        // Resolve retried error logs if they succeeded
        if (options.isRetry && options.retryErrorMap && committedCount > 0 && jobId) {
          for (const r of readyItems) {
            const errId = options.retryErrorMap.get(r.rowIndex);
            if (errId) {
              await markImportJobErrorResolved(jobId, errId);
            }
          }
        }

        processed += chunk.length;
        imported += committedCount;
        skipped += skippedItems.length;
        failed += batchErrors.length;

        setCsvStats({
          total: totalTarget,
          processed,
          imported,
          skipped,
          failed,
        });
        setCsvFailedRows([...newlyFailed]);
        setResumeCursor(cursor + chunk.length);

        await updateImportJob(jobId, {
          status: 'running',
          processedCount: processed,
          importedCount: imported,
          skippedCount: skipped,
          failedCount: failed,
          lastCursor: cursor + chunk.length,
        });

        appendLog(
          batchErrors.length > 0 ? 'warn' : 'success',
          `Batch ${Math.min(cursor + chunk.length, rowsToProcess.length).toLocaleString()}/${rowsToProcess.length.toLocaleString()}: +${committedCount} imported, ${skippedItems.length} skipped, ${batchErrors.length} errors.`
        );
      }

      if (!pauseRequestedRef.current && !cancelRequestedRef.current) {
        setCsvRunState('completed');
        setExistingDocs(latestExisting);
        await updateImportJob(jobId, {
          status: 'completed',
          processedCount: processed,
          importedCount: imported,
          skippedCount: skipped,
          failedCount: failed,
          lastCursor: rowsToProcess.length,
          completedAt: Date.now(),
        });
        await onLogAction(
          'bulk_csv_import',
          jobId,
          csvFileName || 'CSV Catalog',
          `Imported ${imported} records, skipped ${skipped} duplicates, ${failed} errors.`
        );
        if (onRefreshDashboard) onRefreshDashboard();
        await refreshHistory();
        appendLog(
          'success',
          `CSV import complete! ${imported.toLocaleString()} imported, ${skipped.toLocaleString()} skipped, ${failed.toLocaleString()} errors.`
        );
      }
    } catch (err: any) {
      setCsvRunState('paused');
      setCsvError(err?.message || 'Batch import interrupted. You can click Resume to continue.');
      appendLog('error', err?.message || 'Batch import failed.');
      if (jobId) {
        await updateImportJob(jobId, {
          status: 'paused',
          processedCount: processed,
          importedCount: imported,
          skippedCount: skipped,
          failedCount: failed,
          summaryMessage: String(err?.message || 'Interrupted').slice(0, 500),
        });
      }
    }
  };

  const handleStartCsvImport = () => {
    runCsvImportRows(csvRows, { startIndex: 0, jobId: null, isRetry: false });
  };

  const handleResumeCsvImport = () => {
    runCsvImportRows(csvRows, {
      startIndex: resumeCursor,
      jobId: activeCsvJobId,
      isRetry: false,
    });
  };

  const handleRetryFailedRows = () => {
    const retryable = csvFailedRows.filter((f) => f.rawRow).map((f) => f.rawRow!);
    if (retryable.length === 0) {
      appendLog('info', 'No failed rows with recoverable raw CSV data to retry.');
      return;
    }
    appendLog('info', `Retrying ${retryable.length} failed row(s)...`);
    runCsvImportRows(retryable, { startIndex: 0, jobId: activeCsvJobId, isRetry: true });
  };

  const handleInspectJobErrors = async (job: ImportJob) => {
    setLoadingErrors(true);
    setSelectedJobErrors({ job, errors: [] });
    try {
      const errs = await fetchImportJobErrors(job.id, 200);
      setSelectedJobErrors({ job, errors: errs });
    } finally {
      setLoadingErrors(false);
    }
  };

  const handleRetryPersistedErrors = async () => {
    if (!selectedJobErrors) return;
    const retryable: Record<string, string>[] = [];
    const retryErrorMap = new Map<number, string>();
    for (const err of selectedJobErrors.errors) {
      if (err.resolved || !err.rawRowJson) continue;
      try {
        const parsed = JSON.parse(err.rawRowJson);
        if (parsed && typeof parsed === 'object') {
          retryErrorMap.set(retryable.length, err.id);
          retryable.push(parsed);
        }
      } catch {
        // Ignore unparseable snapshot
      }
    }
    if (retryable.length === 0) {
      setCsvError('No unresolved retryable rows were found for this job.');
      return;
    }
    setSelectedJobErrors(null);
    await runCsvImportRows(retryable, {
      startIndex: 0,
      jobId: selectedJobErrors.job.id,
      isRetry: true,
      retryErrorMap,
    });
  };

  // ── Google Drive Sync Handlers ─────────────────────────────────────────────
  const handleConnectDrive = async () => {
    setConnectingDrive(true);
    setDriveError(null);
    setDriveStatusMsg(null);
    try {
      const res = await connectGoogleDriveForSync();
      setDriveConnected(true);
      setDriveAccountEmail(res.user.email || '');
      setDriveStatusMsg(
        `Connected read-only as ${res.user.email || 'Google account'}. Existing Drive permissions are preserved.`
      );
    } catch (err: any) {
      setDriveError(err?.message || 'Google Drive connection failed or was cancelled.');
    } finally {
      setConnectingDrive(false);
    }
  };

  const handleDisconnectDrive = () => {
    clearDriveAccessToken();
    setDriveConnected(false);
    setDriveAccountEmail('');
    setVerifiedFolder(null);
    setDriveStatusMsg('Disconnected Google Drive read-only session from memory.');
  };

  const handleVerifyFolder = async () => {
    const token = getDriveAccessToken();
    if (!token) {
      setDriveError('Please connect Google Drive first.');
      return;
    }
    const cleanId = driveFolderId.trim();
    if (!isValidDriveFolderId(cleanId)) {
      setDriveError('Please enter a valid Google Drive Folder ID.');
      return;
    }
    setDriveError(null);
    setDriveStatusMsg('Verifying folder access (read-only)...');
    try {
      const resp = await fetch(
        `/api/drive-sync/folder-info?folderId=${encodeURIComponent(cleanId)}`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      const payload = await resp.json();
      if (!resp.ok) {
        if (resp.status === 401) {
          clearDriveAccessToken();
          setDriveConnected(false);
        }
        throw new Error(payload?.error || 'Could not verify Google Drive folder.');
      }
      setVerifiedFolder(payload.folder);
      setDriveStatusMsg(`Folder verified (read-only): "${payload.folder.name}"`);
    } catch (err: any) {
      setDriveError(err?.message || 'Folder verification failed.');
      setDriveStatusMsg(null);
    }
  };

  const handleStartDriveScan = async () => {
    const token = getDriveAccessToken();
    if (!token) {
      setDriveError('Please connect Google Drive first.');
      return;
    }
    const cleanId = driveFolderId.trim();
    if (!isValidDriveFolderId(cleanId)) {
      setDriveError('Please enter a valid Google Drive Folder ID.');
      return;
    }

    setDriveError(null);
    setDriveImportResult(null);
    setDriveScanning(true);
    driveCancelRef.current = false;
    setDiscoveredDocs([]);
    setSelectedDocIds(new Set());
    setScanProgress({
      foldersScanned: 0,
      pdfsFound: 0,
      alreadyCataloged: 0,
      newFound: 0,
      pendingFoldersCount: 1,
    });

    try {
      const latestExisting = await refreshExistingIndex();
      const existingFileIds = new Set<string>();
      for (const ex of latestExisting) {
        if (ex.driveFileId) existingFileIds.add(ex.driveFileId);
        if (ex.fileId) existingFileIds.add(ex.fileId);
      }

      let pendingFolders: Array<{ id: string; path: string; pageToken?: string }> = [
        { id: cleanId, path: '' },
      ];
      let visitedFolderIds: string[] = [];
      let totalFolders = 0;
      let totalPdfs = 0;
      let totalSkipped = 0;
      const allNewDocs: DocumentMetadata[] = [];

      while (pendingFolders.length > 0 && !driveCancelRef.current) {
        const resp = await fetch('/api/drive-sync/scan', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            folderId: cleanId,
            pendingFolders,
            visitedFolderIds,
            existingFileIds: Array.from(existingFileIds),
            maxPagesPerCall: 8,
            defaults: {
              defaultStatus,
              defaultSourceName,
              defaultCopyright,
              uploadedBy: userProfile.uid,
              uploadedByName: userProfile.name || userProfile.email || 'Admin Drive Sync',
            },
          }),
        });

        const payload = await resp.json();
        if (!resp.ok) {
          if (resp.status === 401) {
            clearDriveAccessToken();
            setDriveConnected(false);
          }
          throw new Error(payload?.error || 'Google Drive scan failed.');
        }

        pendingFolders = Array.isArray(payload.pendingFolders) ? payload.pendingFolders : [];
        visitedFolderIds = Array.isArray(payload.visitedFolderIds) ? payload.visitedFolderIds : [];
        totalFolders += Number(payload.foldersScannedDelta || 0);
        totalPdfs += Number(payload.pdfsFoundCount || 0);
        totalSkipped += Number(payload.alreadyCatalogedCount || 0);

        const batchNewDocs: DocumentMetadata[] = Array.isArray(payload.newDocuments)
          ? payload.newDocuments
          : [];
        for (const doc of batchNewDocs) {
          if (doc.driveFileId) existingFileIds.add(doc.driveFileId);
          allNewDocs.push(doc);
        }

        setScanProgress({
          foldersScanned: totalFolders,
          pdfsFound: totalPdfs,
          alreadyCataloged: totalSkipped,
          newFound: allNewDocs.length,
          pendingFoldersCount: pendingFolders.length,
        });
        setDiscoveredDocs([...allNewDocs]);
        setSelectedDocIds(new Set(allNewDocs.map((d) => d.id)));
      }

      setDriveStatusMsg(
        driveCancelRef.current
          ? `Scan stopped after ${totalFolders} folder(s). ${allNewDocs.length} new PDF(s) ready for review.`
          : `Scan complete! Scanned ${totalFolders} folder(s), found ${totalPdfs} PDF(s), skipped ${totalSkipped} existing, and discovered ${allNewDocs.length} new PDF(s).`
      );
    } catch (err: any) {
      setDriveError(err?.message || 'Error scanning Google Drive folder.');
    } finally {
      setDriveScanning(false);
    }
  };

  const filteredDiscoveredDocs = useMemo(() => {
    const q = driveSearchFilter.trim().toLowerCase();
    if (!q) return discoveredDocs;
    return discoveredDocs.filter((d) =>
      `${d.title} ${d.subject} ${d.classOrForm || ''} ${d.folderPath || ''} ${d.year || ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [discoveredDocs, driveSearchFilter]);

  const toggleDocSelection = (docId: string) => {
    setSelectedDocIds((prev) => {
      const next = new Set(prev);
      if (next.has(docId)) next.delete(docId);
      else next.add(docId);
      return next;
    });
  };

  const handleImportSelectedDriveDocs = async () => {
    const selected = discoveredDocs.filter((d) => selectedDocIds.has(d.id));
    if (selected.length === 0) return;

    setImportingDriveDocs(true);
    setDriveError(null);
    setDriveImportResult(null);

    const jobId = `drv_${Date.now()}`;
    let totalCommitted = 0;
    let totalFailed = 0;

    try {
      await createImportJob({
        id: jobId,
        type: 'drive_folder_sync',
        status: 'running',
        sourceLabel: verifiedFolder?.name || driveFolderId,
        folderId: driveFolderId.trim(),
        totalRows: selected.length,
        processedCount: 0,
        importedCount: 0,
        skippedCount: scanProgress.alreadyCataloged,
        failedCount: 0,
        defaultStatus,
      });

      const chunks = chunkArray(selected, 250);
      for (const chunk of chunks) {
        const res = await batchSaveImportedDocuments(
          chunk.map((item) => ({ ...item, importJobId: jobId }))
        );
        totalCommitted += res.committed;
        totalFailed += res.failed.length;
        if (res.failed.length > 0) {
          await recordImportJobErrors(
            jobId,
            res.failed.map((f, idx) => ({
              rowIndex: idx,
              title: f.doc.title,
              driveFileId: f.doc.driveFileId,
              reason: f.reason,
            }))
          );
        }
      }

      await updateImportJob(jobId, {
        status: 'completed',
        processedCount: selected.length,
        importedCount: totalCommitted,
        skippedCount: scanProgress.alreadyCataloged,
        failedCount: totalFailed,
        completedAt: Date.now(),
      });

      await onLogAction(
        'drive_folder_sync',
        jobId,
        verifiedFolder?.name || driveFolderId,
        `Synced ${totalCommitted} new PDF(s) from Google Drive (${totalFailed} failed, ${scanProgress.alreadyCataloged} duplicates skipped).`
      );

      setDriveImportResult({ imported: totalCommitted, failed: totalFailed });
      setDiscoveredDocs((prev) => prev.filter((d) => !selectedDocIds.has(d.id)));
      setSelectedDocIds(new Set());
      await refreshExistingIndex();
      await refreshHistory();
      if (onRefreshDashboard) onRefreshDashboard();
    } catch (err: any) {
      setDriveError(err?.message || 'Failed while importing selected Drive PDFs.');
    } finally {
      setImportingDriveDocs(false);
    }
  };

  const handleSaveSchedule = async () => {
    const cleanId = driveFolderId.trim();
    if (!isValidDriveFolderId(cleanId)) {
      setDriveError('Please enter a valid Google Drive Folder ID before saving schedule.');
      return;
    }
    setSavingSchedule(true);
    setScheduleSavedMsg(null);
    setDriveError(null);
    try {
      const saved = await saveSyncSchedule({
        id: DEFAULT_SCHEDULE_ID,
        folderId: cleanId,
        folderName: verifiedFolder?.name || 'NECTA Exam Archive',
        frequency: scheduleFrequency,
        enabled: scheduleEnabled,
        defaultStatus,
        defaultSourceName,
        defaultCopyright,
      });
      setSavedSchedule(saved);
      setScheduleSavedMsg('Sync schedule preferences saved to Firestore.');
    } catch (err: any) {
      setDriveError(err?.message || 'Failed to save sync schedule.');
    } finally {
      setSavingSchedule(false);
    }
  };

  const csvPercent =
    csvStats.total > 0 ? Math.min(100, Math.round((csvStats.processed / csvStats.total) * 100)) : 0;

  return (
    <div id="admin-bulk-import-sync" className="space-y-6 font-sans text-slate-900">
      {/* Header Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5 max-w-3xl">
          <p className="text-xs font-semibold text-[#16803C] flex items-center gap-1.5">
            <ShieldCheck size={14} />
            High-Volume Catalog Ingestion · Read-Only Google Drive Protection
          </p>
          <h2 className="font-display font-extrabold text-xl sm:text-2xl text-[#0F3D75]">
            CSV Bulk Import &amp; Google Drive Folder Sync
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            Import thousands of exam PDFs (7,294+) from CSV catalogs in resumable server-validated batches, or scan your Google Drive folder recursively with strict duplicate prevention and auto-generated SEO metadata.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs">
            <span className="text-slate-500">Cataloged Records:</span>{' '}
            <strong className="text-[#0F3D75] tabular-nums">
              {loadingIndex ? '...' : existingDocs.length.toLocaleString()}
            </strong>
          </div>
          <button
            type="button"
            onClick={() => {
              refreshExistingIndex();
              refreshHistory();
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
          >
            <RefreshCw size={13} className={loadingIndex ? 'animate-spin' : ''} />
            Refresh Index
          </button>
        </div>
      </div>

      {/* Sub-Tab Selector */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-0 overflow-x-auto">
        <button
          type="button"
          onClick={() => setSubTab('csv')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-bold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
            subTab === 'csv'
              ? 'border-[#0F3D75] text-[#0F3D75] bg-blue-50/50 rounded-t-xl'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          <FileSpreadsheet size={16} />
          1. CSV Bulk Import (7,294+ Records)
        </button>
        <button
          type="button"
          onClick={() => setSubTab('drive')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-bold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
            subTab === 'drive'
              ? 'border-[#16803C] text-[#16803C] bg-emerald-50/50 rounded-t-xl'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          <FolderSync size={16} />
          2. Google Drive Folder Sync
        </button>
      </div>

      {/* Shared Defaults Panel */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <label className="space-y-1">
          <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wide">
            Default Publish Status
          </span>
          <select
            value={defaultStatus}
            onChange={(e) => setDefaultStatus(e.target.value as DocumentStatus)}
            className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 focus:outline-none focus:border-[#0F3D75]"
          >
            <option value="approved">Approved (Live in Library &amp; SEO)</option>
            <option value="pending">Pending Review</option>
            <option value="hidden">Hidden (Draft)</option>
          </select>
        </label>

        <label className="space-y-1">
          <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wide">
            Default Source Attribution
          </span>
          <input
            type="text"
            value={defaultSourceName}
            onChange={(e) => setDefaultSourceName(e.target.value)}
            placeholder="e.g. NECTA, TIE, Maktaba"
            className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-[#0F3D75]"
          />
        </label>

        <label className="space-y-1">
          <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wide">
            Default Copyright Notice
          </span>
          <input
            type="text"
            value={defaultCopyright}
            onChange={(e) => setDefaultCopyright(e.target.value)}
            placeholder="Rights & credit attribution"
            className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-[#0F3D75]"
          />
        </label>

        <label className="space-y-1">
          <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wide">
            Batch Size (Rows / Commit)
          </span>
          <select
            value={batchSize}
            onChange={(e) => setBatchSize(Number(e.target.value))}
            className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 focus:outline-none focus:border-[#0F3D75]"
          >
            <option value={200}>200 rows (Safest on slow internet)</option>
            <option value={250}>250 rows (Recommended)</option>
            <option value={300}>300 rows (Fast)</option>
            <option value={400}>400 rows (Max Firestore batch)</option>
          </select>
        </label>
      </div>

      {/* ══════════════════ SUB-TAB 1: CSV BULK IMPORT ══════════════════ */}
      {subTab === 'csv' && (
        <div className="space-y-6">
          {/* Step 1: Upload CSV */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-display font-bold text-base text-[#0F3D75]">
                  Step 1 — Upload CSV Catalog
                </h3>
                <p className="text-xs text-slate-600">
                  Actual CSV headers are detected dynamically on the server (comma, semicolon, or tab delimited, UTF-8).
                </p>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,text/csv"
                onChange={handleCsvFileChange}
                className="sr-only"
                aria-label="Upload CSV catalog file"
              />
              <button
                type="button"
                disabled={parsingCsv || csvRunState === 'running'}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F3D75] hover:bg-[#0B2D57] disabled:opacity-50 text-white text-xs font-bold transition-colors cursor-pointer shrink-0"
              >
                <Upload size={14} />
                {parsingCsv ? 'Parsing CSV Headers...' : csvFileName ? 'Replace CSV File' : 'Select CSV File'}
              </button>
            </div>

            {csvError && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-start gap-2">
                <XCircle size={15} className="shrink-0 mt-0.5" />
                <span>{csvError}</span>
              </div>
            )}

            {csvFileName && (
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold flex items-center gap-1.5">
                  <CheckCircle2 size={14} className="text-[#16803C]" />
                  {csvFileName}
                </span>
                <span className="tabular-nums text-emerald-800">
                  <strong>{csvRows.length.toLocaleString()}</strong> rows ·{' '}
                  <strong>{csvHeaders.length}</strong> columns · delimiter:{' '}
                  <code className="bg-white/70 px-1.5 py-0.5 rounded font-mono">
                    {csvDelimiter === '\t' ? 'TAB' : csvDelimiter}
                  </code>
                </span>
              </div>
            )}
          </div>

          {/* Step 2: Header Mapping */}
          {csvHeaders.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="font-display font-bold text-base text-[#0F3D75]">
                    Step 2 — Map CSV Columns
                  </h3>
                  <p className="text-xs text-slate-600">
                    Review auto-matched columns below. Unmapped SEO fields (SEO Title, Meta Description, Search Tags) are generated automatically.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setColumnMapping(autoMapCsvHeaders(csvHeaders))}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer self-start"
                >
                  <RefreshCw size={12} />
                  Re-run Auto Map
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {CSV_FIELD_SPECS.map((spec) => (
                  <label
                    key={spec.key}
                    className="p-2.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1"
                  >
                    <span className="flex items-center justify-between text-[11px] font-bold text-slate-700">
                      <span>
                        {spec.label}
                        {spec.required && <span className="text-rose-600 ml-0.5">*</span>}
                      </span>
                      {columnMapping[spec.key] && (
                        <span className="text-[10px] text-[#16803C] font-semibold">Mapped</span>
                      )}
                    </span>
                    <select
                      value={columnMapping[spec.key] || ''}
                      onChange={(e) => updateMappingField(spec.key, e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-[#0F3D75]"
                    >
                      <option value="">— Ignore / Auto-generate —</option>
                      {csvHeaders.map((header) => (
                        <option key={header} value={header}>
                          {header}
                        </option>
                      ))}
                    </select>
                    <span className="block text-[10px] text-slate-500">{spec.hint}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* Step 3: Live Preview Before Import */}
          {previewOutcomes.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="font-display font-bold text-base text-[#0F3D75]">
                    Step 3 — Preview Before Importing (First {previewOutcomes.length} Rows)
                  </h3>
                  <p className="text-xs text-slate-600">
                    Duplicates are matched by Google Drive File ID (primary) or normalized Title + Subject + Year.
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] font-bold border-b border-slate-200">
                    <tr>
                      <th className="px-3 py-2.5">#</th>
                      <th className="px-3 py-2.5">Status</th>
                      <th className="px-3 py-2.5">Title &amp; SEO Title</th>
                      <th className="px-3 py-2.5">Subject / Level / Year</th>
                      <th className="px-3 py-2.5">Drive File ID</th>
                      <th className="px-3 py-2.5">Tags / Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {previewOutcomes.map((item) => (
                      <tr key={item.rowIndex} className="hover:bg-slate-50/70">
                        <td className="px-3 py-2.5 tabular-nums text-slate-500">
                          {item.rowIndex + 1}
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          {item.status === 'ready' ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                              <CheckCircle2 size={11} /> Ready
                            </span>
                          ) : item.status === 'skipped' ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold text-[10px]">
                              <AlertTriangle size={11} /> Duplicate
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 font-bold text-[10px]">
                              <XCircle size={11} /> Error
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 max-w-[260px]">
                          <p className="font-bold text-slate-900 truncate">
                            {item.doc?.title || item.title || '—'}
                          </p>
                          {item.doc?.seoTitle && (
                            <p className="text-[10px] text-slate-500 truncate">
                              SEO: {item.doc.seoTitle}
                            </p>
                          )}
                          {item.reason && (
                            <p className="text-[10px] text-amber-700 font-medium mt-0.5">
                              {item.reason}
                            </p>
                          )}
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap text-slate-700">
                          {item.doc ? (
                            <>
                              <p className="font-semibold">{item.doc.subject}</p>
                              <p className="text-[10px] text-slate-500">
                                {item.doc.classOrForm} · {item.doc.year || 'N/A'} ·{' '}
                                {item.doc.examinationType}
                              </p>
                            </>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-[10px] text-slate-600 max-w-[140px] truncate">
                          {item.driveFileId || item.doc?.driveFileId || '—'}
                        </td>
                        <td className="px-3 py-2.5 text-[10px] text-slate-600 max-w-[200px] truncate">
                          {item.doc?.tags?.slice(0, 4).join(', ') || '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Step 4: Run & Monitor Progress */}
          {csvRows.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-5">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h3 className="font-display font-bold text-base text-[#0F3D75]">
                    Step 4 — Run Resumable Batch Import
                  </h3>
                  <p className="text-xs text-slate-600">
                    Each batch is validated on the server, deduplicated, enriched with SEO metadata, and committed safely to Firestore without timeouts.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {(csvRunState === 'idle' || csvRunState === 'completed' || csvRunState === 'cancelled') && (
                    <button
                      type="button"
                      onClick={handleStartCsvImport}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#16803C] hover:bg-[#146C33] text-white text-xs font-bold cursor-pointer"
                    >
                      <Play size={14} />
                      Start Import ({csvRows.length.toLocaleString()} Rows)
                    </button>
                  )}

                  {csvRunState === 'running' && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          pauseRequestedRef.current = true;
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold cursor-pointer"
                      >
                        <Pause size={14} />
                        Pause
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          cancelRequestedRef.current = true;
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
                      >
                        <Square size={14} />
                        Cancel
                      </button>
                    </>
                  )}

                  {csvRunState === 'paused' && (
                    <>
                      <button
                        type="button"
                        onClick={handleResumeCsvImport}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0F3D75] hover:bg-[#0B2D57] text-white text-xs font-bold cursor-pointer"
                      >
                        <Play size={14} />
                        Resume from Row {(resumeCursor + 1).toLocaleString()}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          cancelRequestedRef.current = true;
                          setCsvRunState('cancelled');
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
                      >
                        Cancel Job
                      </button>
                    </>
                  )}

                  {csvFailedRows.some((f) => f.rawRow) && csvRunState !== 'running' && (
                    <button
                      type="button"
                      onClick={handleRetryFailedRows}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-800 text-xs font-bold cursor-pointer"
                    >
                      <RotateCcw size={14} />
                      Retry Failed Rows ({csvFailedRows.filter((f) => f.rawRow).length})
                    </button>
                  )}
                </div>
              </div>

              {/* Progress Bar */}
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-semibold text-slate-700 tabular-nums">
                  <span>
                    Status: <span className="uppercase">{csvRunState}</span>
                  </span>
                  <span>
                    {csvStats.processed.toLocaleString()} / {csvStats.total.toLocaleString()} ({csvPercent}%)
                  </span>
                </div>
                <div className="w-full h-3 rounded-full bg-slate-100 overflow-hidden border border-slate-200">
                  <div
                    className="h-full bg-[#16803C] transition-all duration-300"
                    style={{ width: `${csvPercent}%` }}
                  />
                </div>
              </div>

              {/* KPI Grid */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <p className="text-[11px] font-semibold text-slate-500">Total Rows</p>
                  <p className="text-xl font-extrabold text-slate-900 tabular-nums">
                    {csvStats.total.toLocaleString()}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200">
                  <p className="text-[11px] font-semibold text-emerald-700">Successfully Imported</p>
                  <p className="text-xl font-extrabold text-emerald-900 tabular-nums">
                    {csvStats.imported.toLocaleString()}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200">
                  <p className="text-[11px] font-semibold text-amber-700">Skipped (Duplicates)</p>
                  <p className="text-xl font-extrabold text-amber-900 tabular-nums">
                    {csvStats.skipped.toLocaleString()}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200">
                  <p className="text-[11px] font-semibold text-rose-700">Errors</p>
                  <p className="text-xl font-extrabold text-rose-900 tabular-nums">
                    {csvStats.failed.toLocaleString()}
                  </p>
                </div>
              </div>

              {/* Live Log Viewer */}
              {csvLogs.length > 0 && (
                <div className="border border-slate-200 rounded-xl bg-slate-950 text-slate-100 p-3.5 max-h-48 overflow-y-auto space-y-1 font-mono text-[11px]">
                  {csvLogs.map((entry, idx) => (
                    <div
                      key={`${entry.time}-${idx}`}
                      className={
                        entry.level === 'error'
                          ? 'text-rose-300'
                          : entry.level === 'warn'
                          ? 'text-amber-300'
                          : entry.level === 'success'
                          ? 'text-emerald-300'
                          : 'text-slate-300'
                      }
                    >
                      <span className="text-slate-500 mr-2">[{entry.time}]</span>
                      {entry.message}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ══════════════════ SUB-TAB 2: GOOGLE DRIVE FOLDER SYNC ══════════════════ */}
      {subTab === 'drive' && (
        <div className="space-y-6">
          {/* Security / Read-only Notice */}
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-950 text-xs flex items-start gap-3">
            <ShieldCheck size={18} className="text-[#16803C] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-bold">Strict Read-Only Google Drive Protection</p>
              <p className="text-emerald-900 leading-relaxed">
                This sync requests only <code className="bg-white/80 px-1.5 py-0.5 rounded font-mono text-[11px]">drive.readonly</code> access. Your Google Drive access token is held strictly in memory for the current tab session (never saved to localStorage) and <strong>existing file permissions are never changed or made public automatically</strong>.
              </p>
            </div>
          </div>

          {/* Connection & Target Folder Card */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h3 className="font-display font-bold text-base text-[#0F3D75]">
                  Connect Google Drive &amp; Target Folder
                </h3>
                <p className="text-xs text-slate-600">
                  Recursively scans folders and subfolders for PDFs and skips files already present in the catalog.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {!driveConnected ? (
                  <button
                    type="button"
                    disabled={connectingDrive}
                    onClick={handleConnectDrive}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F3D75] hover:bg-[#0B2D57] disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                  >
                    <Link2 size={14} />
                    {connectingDrive ? 'Connecting...' : 'Connect Google Drive'}
                  </button>
                ) : (
                  <>
                    <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-[#16803C] text-xs font-bold">
                      <CheckCircle2 size={14} />
                      Connected {driveAccountEmail ? `(${driveAccountEmail})` : '(Read-Only)'}
                    </span>
                    <button
                      type="button"
                      onClick={handleDisconnectDrive}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
                    >
                      <LogOut size={13} />
                      Disconnect
                    </button>
                  </>
                )}
              </div>
            </div>

            <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-end">
              <label className="flex-1 space-y-1">
                <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wide">
                  Google Drive Root Folder ID
                </span>
                <input
                  type="text"
                  value={driveFolderId}
                  onChange={(e) => setDriveFolderId(e.target.value)}
                  placeholder="18lozhxEwEKhCTIngPnPfyMWXw0FXW8YK"
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 font-mono text-xs text-slate-900 focus:outline-none focus:border-[#0F3D75]"
                />
              </label>

              <button
                type="button"
                disabled={!driveConnected || driveScanning}
                onClick={handleVerifyFolder}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-800 text-xs font-bold cursor-pointer"
              >
                <Eye size={14} />
                Verify Folder Access
              </button>

              {!driveScanning ? (
                <button
                  type="button"
                  disabled={!driveConnected}
                  onClick={handleStartDriveScan}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#16803C] hover:bg-[#146C33] disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                >
                  <FolderSync size={14} />
                  Scan &amp; Sync Now
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    driveCancelRef.current = true;
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
                >
                  <Square size={14} />
                  Stop Scan
                </button>
              )}
            </div>

            {driveError && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-start gap-2">
                <XCircle size={15} className="shrink-0 mt-0.5" />
                <span>{driveError}</span>
              </div>
            )}

            {driveStatusMsg && (
              <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-[#0F3D75] text-xs font-medium flex items-start gap-2">
                <CheckCircle2 size={15} className="shrink-0 mt-0.5" />
                <span>{driveStatusMsg}</span>
              </div>
            )}

            {driveImportResult && (
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold">
                Sync import complete: {driveImportResult.imported} new PDF(s) added to the library
                {driveImportResult.failed > 0 ? `, ${driveImportResult.failed} failed.` : '.'}
              </div>
            )}

            {/* Scan Metrics */}
            {(driveScanning || scanProgress.foldersScanned > 0) && (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-2">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <p className="text-[11px] font-semibold text-slate-500">Folders Scanned</p>
                  <p className="text-lg font-extrabold text-slate-900 tabular-nums">
                    {scanProgress.foldersScanned.toLocaleString()}
                    {driveScanning && scanProgress.pendingFoldersCount > 0 && (
                      <span className="text-[11px] text-slate-500 font-medium ml-1">
                        (+{scanProgress.pendingFoldersCount} queued)
                      </span>
                    )}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-blue-50 border border-blue-200">
                  <p className="text-[11px] font-semibold text-[#0F3D75]">PDF Files Found</p>
                  <p className="text-lg font-extrabold text-[#0F3D75] tabular-nums">
                    {scanProgress.pdfsFound.toLocaleString()}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                  <p className="text-[11px] font-semibold text-amber-700">Already Cataloged</p>
                  <p className="text-lg font-extrabold text-amber-900 tabular-nums">
                    {scanProgress.alreadyCataloged.toLocaleString()}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                  <p className="text-[11px] font-semibold text-[#16803C]">New PDFs Discovered</p>
                  <p className="text-lg font-extrabold text-emerald-900 tabular-nums">
                    {discoveredDocs.length.toLocaleString()}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Review Discovered New PDFs */}
          {discoveredDocs.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div>
                  <h3 className="font-display font-bold text-base text-[#0F3D75]">
                    New PDFs Ready to Import ({discoveredDocs.length.toLocaleString()})
                  </h3>
                  <p className="text-xs text-slate-600">
                    Review auto-inferred subject, class/form, year, exam type, and SEO metadata before committing.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedDocIds(new Set(filteredDiscoveredDocs.map((d) => d.id)))}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    Select Visible
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedDocIds(new Set())}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    Deselect All
                  </button>
                  <button
                    type="button"
                    disabled={importingDriveDocs || selectedDocIds.size === 0}
                    onClick={handleImportSelectedDriveDocs}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#16803C] hover:bg-[#146C33] disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                  >
                    <ListChecks size={14} />
                    {importingDriveDocs
                      ? 'Importing...'
                      : `Import Selected (${selectedDocIds.size.toLocaleString()})`}
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 max-w-md">
                <Search size={14} className="text-slate-400" />
                <input
                  type="text"
                  value={driveSearchFilter}
                  onChange={(e) => setDriveSearchFilter(e.target.value)}
                  placeholder="Filter discovered PDFs by title, subject, folder..."
                  className="w-full bg-transparent text-xs focus:outline-none"
                />
              </div>

              <div className="overflow-x-auto border border-slate-200 rounded-xl max-h-96 overflow-y-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] font-bold border-b border-slate-200 sticky top-0">
                    <tr>
                      <th className="px-3 py-2.5 w-10">Pick</th>
                      <th className="px-3 py-2.5">Title &amp; Folder Path</th>
                      <th className="px-3 py-2.5">Subject / Class / Year</th>
                      <th className="px-3 py-2.5">SEO Title</th>
                      <th className="px-3 py-2.5">Drive Link</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredDiscoveredDocs.slice(0, 200).map((doc) => (
                      <tr key={doc.id} className="hover:bg-slate-50/70">
                        <td className="px-3 py-2.5">
                          <input
                            type="checkbox"
                            checked={selectedDocIds.has(doc.id)}
                            onChange={() => toggleDocSelection(doc.id)}
                            aria-label={`Select ${doc.title}`}
                            className="rounded border-slate-300 text-[#16803C]"
                          />
                        </td>
                        <td className="px-3 py-2.5 max-w-[260px]">
                          <p className="font-bold text-slate-900 truncate">{doc.title}</p>
                          <p className="text-[10px] text-slate-500 truncate">
                            {doc.folderPath || '/ (Root folder)'}
                          </p>
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          <p className="font-semibold text-slate-800">{doc.subject}</p>
                          <p className="text-[10px] text-slate-500">
                            {doc.classOrForm} · {doc.year || 'N/A'} · {doc.examinationType}
                          </p>
                        </td>
                        <td className="px-3 py-2.5 text-[10px] text-slate-600 max-w-[220px] truncate">
                          {doc.seoTitle}
                        </td>
                        <td className="px-3 py-2.5">
                          {doc.driveUrl && (
                            <a
                              href={doc.driveUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[#0F3D75] hover:underline font-semibold"
                            >
                              Open <ExternalLink size={11} />
                            </a>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {filteredDiscoveredDocs.length > 200 && (
                <p className="text-[11px] text-slate-500">
                  Showing first 200 of {filteredDiscoveredDocs.length.toLocaleString()} discovered PDFs in preview table. All selected items will be imported.
                </p>
              )}
            </div>
          )}

          {/* Future Scheduled Sync Preferences */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CalendarClock size={18} className="text-[#0F3D75]" />
                <div>
                  <h3 className="font-display font-bold text-base text-[#0F3D75]">
                    Scheduled Synchronization Preferences
                  </h3>
                  <p className="text-xs text-slate-600">
                    Saves your preferred sync cadence in Firestore for future automated cron execution. Manual one-click sync works immediately above.
                  </p>
                </div>
              </div>
              {savedSchedule?.updatedAt && (
                <span className="text-[11px] text-slate-500">
                  Saved: {formatDateTime(savedSchedule.updatedAt)}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
              <label className="space-y-1">
                <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wide">
                  Sync Frequency
                </span>
                <select
                  value={scheduleFrequency}
                  onChange={(e) => setScheduleFrequency(e.target.value as SyncScheduleFrequency)}
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 text-xs font-medium text-slate-800 focus:outline-none focus:border-[#0F3D75]"
                >
                  <option value="manual">Manual only</option>
                  <option value="daily">Daily (Future automated sync)</option>
                  <option value="weekly">Weekly (Future automated sync)</option>
                  <option value="monthly">Monthly (Future automated sync)</option>
                </select>
              </label>

              <label className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={scheduleEnabled}
                  onChange={(e) => setScheduleEnabled(e.target.checked)}
                  className="rounded border-slate-300 text-[#16803C]"
                />
                Enable Scheduled Sync Preference
              </label>

              <button
                type="button"
                disabled={savingSchedule}
                onClick={handleSaveSchedule}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0F3D75] hover:bg-[#0B2D57] disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
              >
                <CheckCircle2 size={14} />
                {savingSchedule ? 'Saving...' : 'Save Sync Schedule'}
              </button>
            </div>

            {scheduleSavedMsg && (
              <p className="text-xs font-semibold text-[#16803C]">{scheduleSavedMsg}</p>
            )}
          </div>
        </div>
      )}

      {/* ══════════════════ PERSISTENT IMPORT & SYNC HISTORY ══════════════════ */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Clock size={16} className="text-[#0F3D75]" />
            <h3 className="font-display font-bold text-base text-[#0F3D75]">
              Import &amp; Sync History Logs
            </h3>
          </div>
          <button
            type="button"
            onClick={refreshHistory}
            className="text-xs font-semibold text-[#0F3D75] hover:underline flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw size={12} className={loadingJobs ? 'animate-spin' : ''} />
            Refresh
          </button>
        </div>

        {importJobs.length === 0 ? (
          <p className="text-xs text-slate-500 py-6 text-center">
            No CSV bulk imports or Google Drive sync jobs have been recorded yet.
          </p>
        ) : (
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] font-bold border-b border-slate-200">
                <tr>
                  <th className="px-3 py-2.5">Date</th>
                  <th className="px-3 py-2.5">Type / Source</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5">Imported</th>
                  <th className="px-3 py-2.5">Skipped</th>
                  <th className="px-3 py-2.5">Errors</th>
                  <th className="px-3 py-2.5 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {importJobs.map((job) => (
                  <tr key={job.id} className="hover:bg-slate-50/70">
                    <td className="px-3 py-2.5 whitespace-nowrap text-slate-600">
                      {formatDateTime(job.createdAt)}
                    </td>
                    <td className="px-3 py-2.5">
                      <p className="font-bold text-slate-900">
                        {job.type === 'drive_folder_sync' ? 'Google Drive Sync' : 'CSV Bulk Import'}
                      </p>
                      <p className="text-[10px] text-slate-500 truncate max-w-[220px]">
                        {job.sourceLabel}
                      </p>
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          job.status === 'completed'
                            ? 'bg-emerald-100 text-emerald-800'
                            : job.status === 'running'
                            ? 'bg-blue-100 text-blue-800'
                            : job.status === 'paused'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {job.status}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 tabular-nums font-bold text-[#16803C]">
                      {job.importedCount.toLocaleString()}
                    </td>
                    <td className="px-3 py-2.5 tabular-nums text-amber-700 font-semibold">
                      {job.skippedCount.toLocaleString()}
                    </td>
                    <td className="px-3 py-2.5 tabular-nums text-rose-700 font-semibold">
                      {job.failedCount.toLocaleString()}
                    </td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">
                      {job.failedCount > 0 ? (
                        <button
                          type="button"
                          onClick={() => handleInspectJobErrors(job)}
                          className="inline-flex items-center gap-1 text-rose-700 hover:underline font-bold cursor-pointer"
                        >
                          <FileWarning size={12} />
                          Inspect / Retry
                        </button>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Error Inspection Modal */}
      {selectedJobErrors && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Import Job Errors"
        >
          <div className="bg-white rounded-2xl border border-slate-200 max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden shadow-xl">
            <div className="p-5 border-b border-slate-200 flex items-center justify-between gap-3">
              <div>
                <h4 className="font-display font-bold text-base text-slate-900">
                  Failed Rows — {selectedJobErrors.job.sourceLabel}
                </h4>
                <p className="text-xs text-slate-500">
                  Showing logged errors for job {selectedJobErrors.job.id}.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedJobErrors(null)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Close
              </button>
            </div>

            <div className="p-5 overflow-y-auto flex-1 space-y-2">
              {loadingErrors ? (
                <p className="text-xs text-slate-500 py-8 text-center">Loading error logs...</p>
              ) : selectedJobErrors.errors.length === 0 ? (
                <p className="text-xs text-slate-500 py-8 text-center">
                  No detailed error records found.
                </p>
              ) : (
                selectedJobErrors.errors.map((err) => (
                  <div
                    key={err.id}
                    className={`p-3 rounded-xl border text-xs ${
                      err.resolved
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : 'bg-rose-50 border-rose-200 text-rose-900'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 font-bold">
                      <span>
                        Row #{err.rowIndex + 1}
                        {err.title ? ` — ${err.title}` : ''}
                      </span>
                      {err.resolved && (
                        <span className="text-[10px] uppercase text-[#16803C]">Resolved</span>
                      )}
                    </div>
                    <p className="mt-1 text-[11px]">{err.reason}</p>
                  </div>
                ))
              )}
            </div>

            {selectedJobErrors.errors.some((e) => !e.resolved && e.rawRowJson) && (
              <div className="p-4 border-t border-slate-200 bg-slate-50 flex justify-end">
                <button
                  type="button"
                  onClick={handleRetryPersistedErrors}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F3D75] hover:bg-[#0B2D57] text-white text-xs font-bold cursor-pointer"
                >
                  <RotateCcw size={13} />
                  Retry Unresolved Rows
                  <ArrowRight size={13} />
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
