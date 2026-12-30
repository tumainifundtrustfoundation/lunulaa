import React, { useState, useRef, useEffect } from 'react';
import {
  Upload,
  FileSpreadsheet,
  CheckCircle2,
  AlertTriangle,
  Pause,
  Play,
  RotateCcw,
  Download,
  ShieldCheck,
  Database,
  ChevronDown,
  ChevronUp,
  Info,
  XCircle,
} from 'lucide-react';
import { UserProfile } from '../types';
import {
  checkExistingDocumentIds,
  countDocumentsByStatus,
  writeDocumentsBatch,
} from '../firebase';
import {
  CSV_FIELD_SPECS,
  CsvColumnMapping,
  ExcludedCsvRow,
  ImportCheckpoint,
  PreparedCsvDataset,
  autoDetectColumnMapping,
  buildCsvFingerprint,
  clearImportCheckpoint,
  loadImportCheckpoint,
  parseCsv,
  prepareCsvImportDataset,
  saveImportCheckpoint,
  serializeExcludedReportCsv,
} from '../utils/teteaCsvImporter';

interface AdminBulkImportTabProps {
  userProfile: UserProfile;
  onLogAction?: (action: string, targetId: string, targetName: string, details?: string) => Promise<void>;
  onRefreshDashboard?: () => void;
}

export default function AdminBulkImportTab({
  userProfile,
  onLogAction,
  onRefreshDashboard,
}: AdminBulkImportTabProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pauseRequestedRef = useRef(false);

  const [fileName, setFileName] = useState<string>('');
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<CsvColumnMapping>({});
  const [showMapping, setShowMapping] = useState(false);

  const [batchSize, setBatchSize] = useState<number>(200);
  const [skipExistingInFirestore, setSkipExistingInFirestore] = useState(true);
  const [autoPublishVerified, setAutoPublishVerified] = useState(false);
  const [defaultSourceName, setDefaultSourceName] = useState('TETEA');

  const [dataset, setDataset] = useState<PreparedCsvDataset | null>(null);
  const [fingerprint, setFingerprint] = useState<string>('');
  const [savedCheckpoint, setSavedCheckpoint] = useState<ImportCheckpoint | null>(null);

  const [isImporting, setIsImporting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [progress, setProgress] = useState({
    processed: 0,
    total: 0,
    imported: 0,
    skippedExisting: 0,
    approved: 0,
    pending: 0,
    failed: 0,
  });
  const [failedRows, setFailedRows] = useState<ExcludedCsvRow[]>([]);

  const [dbCounts, setDbCounts] = useState<{
    total: number | null;
    approved: number | null;
    pending: number | null;
  }>({ total: null, approved: null, pending: null });

  const loadDbCounts = async () => {
    const [total, approved, pending] = await Promise.all([
      countDocumentsByStatus(),
      countDocumentsByStatus('approved'),
      countDocumentsByStatus('pending'),
    ]);
    setDbCounts({ total, approved, pending });
  };

  useEffect(() => {
    void loadDbCounts();
  }, []);

  const recomputeDataset = (
    nextHeaders: string[],
    nextRows: string[][],
    nextMapping: CsvColumnMapping,
    nextSourceName: string,
    nextAutoPublish: boolean,
    currentFileName: string
  ) => {
    const batchId = `csv_${Date.now()}`;
    const prepared = prepareCsvImportDataset({
      headers: nextHeaders,
      rows: nextRows,
      mapping: nextMapping,
      adminUid: userProfile.uid,
      adminName: userProfile.name || userProfile.email || 'Lupanulla Admin',
      batchId,
      defaultSourceName: nextSourceName,
      autoPublishVerified: nextAutoPublish,
    });
    setDataset(prepared);
    const firstId = prepared.readyDocs[0]?.fileId || '';
    const lastId = prepared.readyDocs[prepared.readyDocs.length - 1]?.fileId || '';
    const fp = buildCsvFingerprint(currentFileName, nextRows.length, firstId, lastId);
    setFingerprint(fp);
    const existingCp = loadImportCheckpoint(fp);
    setSavedCheckpoint(existingCp);
  };

  const handleFileSelected = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setFailedRows([]);
    setStatusMessage(`Reading ${file.name}...`);

    try {
      const text = await file.text();
      const parsed = parseCsv(text);
      if (parsed.headers.length === 0 || parsed.rows.length === 0) {
        setErrorMsg('CSV file appears empty or missing header/data rows.');
        setStatusMessage('');
        return;
      }

      const detected = autoDetectColumnMapping(parsed.headers);
      setFileName(file.name);
      setHeaders(parsed.headers);
      setRows(parsed.rows);
      setMapping(detected);
      recomputeDataset(parsed.headers, parsed.rows, detected, defaultSourceName, autoPublishVerified, file.name);
      setStatusMessage(`Loaded ${parsed.rows.length.toLocaleString()} rows from ${file.name}. Review summary before importing.`);
    } catch (err: any) {
      setErrorMsg(`Failed to read CSV: ${err?.message || String(err)}`);
      setStatusMessage('');
    }
  };

  const handleMappingChange = (key: keyof CsvColumnMapping, value: string) => {
    const updated: CsvColumnMapping = { ...mapping, [key]: value || undefined };
    setMapping(updated);
    if (headers.length > 0 && rows.length > 0) {
      recomputeDataset(headers, rows, updated, defaultSourceName, autoPublishVerified, fileName);
    }
  };

  const handleOptionChange = (nextSource: string, nextAutoPublish: boolean) => {
    setDefaultSourceName(nextSource);
    setAutoPublishVerified(nextAutoPublish);
    if (headers.length > 0 && rows.length > 0) {
      recomputeDataset(headers, rows, mapping, nextSource, nextAutoPublish, fileName);
    }
  };

  const runImport = async (resumeFromCheckpoint: boolean) => {
    if (!dataset || dataset.readyDocs.length === 0) {
      setErrorMsg('No matched records available to import.');
      return;
    }

    setErrorMsg(null);
    setIsImporting(true);
    pauseRequestedRef.current = false;

    const total = dataset.readyDocs.length;
    const startIdx = resumeFromCheckpoint && savedCheckpoint ? Math.min(savedCheckpoint.nextIndex, total) : 0;
    const batchId =
      resumeFromCheckpoint && savedCheckpoint ? savedCheckpoint.batchId : `csv_${Date.now()}`;

    let imported = resumeFromCheckpoint && savedCheckpoint ? savedCheckpoint.importedCount : 0;
    let skippedExisting = resumeFromCheckpoint && savedCheckpoint ? savedCheckpoint.skippedExistingCount : 0;
    let approved = resumeFromCheckpoint && savedCheckpoint ? savedCheckpoint.approvedCount : 0;
    let pending = resumeFromCheckpoint && savedCheckpoint ? savedCheckpoint.pendingCount : 0;
    let failed = resumeFromCheckpoint && savedCheckpoint ? savedCheckpoint.failedCount : 0;
    const newFailedRows: ExcludedCsvRow[] = resumeFromCheckpoint ? [...failedRows] : [];

    setProgress({
      processed: startIdx,
      total,
      imported,
      skippedExisting,
      approved,
      pending,
      failed,
    });

    try {
      for (let i = startIdx; i < total; i += batchSize) {
        if (pauseRequestedRef.current) {
          setStatusMessage(`Paused at ${i.toLocaleString()} / ${total.toLocaleString()}. You can resume anytime.`);
          break;
        }

        const slice = dataset.readyDocs.slice(i, i + batchSize).map((d) => ({
          ...d,
          importBatchId: batchId,
        }));

        let docsToWrite = slice;
        if (skipExistingInFirestore) {
          setStatusMessage(
            `Checking duplicates for batch ${Math.floor(i / batchSize) + 1} (${(i + 1).toLocaleString()}–${Math.min(i + batchSize, total).toLocaleString()} of ${total.toLocaleString()})...`
          );
          const existingSet = await checkExistingDocumentIds(slice.map((d) => d.id));
          if (existingSet.size > 0) {
            docsToWrite = slice.filter((d) => !existingSet.has(d.id));
            skippedExisting += slice.length - docsToWrite.length;
          }
        }

        if (docsToWrite.length > 0) {
          setStatusMessage(
            `Writing ${docsToWrite.length} records to Firestore (${(i + 1).toLocaleString()}–${Math.min(i + batchSize, total).toLocaleString()} of ${total.toLocaleString()})...`
          );
          const result = await writeDocumentsBatch(docsToWrite);
          const failedIdMap = new Map(result.failedDocs.map((f) => [f.id, f.error]));

          for (const writtenDoc of docsToWrite) {
            if (failedIdMap.has(writtenDoc.id)) {
              failed += 1;
              newFailedRows.push({
                rowNumber: i + 1,
                reason: 'failed',
                detail: failedIdMap.get(writtenDoc.id) || 'Write error',
                driveFileId: writtenDoc.fileId,
                title: writtenDoc.title,
                rawMatchStatus: 'matched',
              });
            } else {
              imported += 1;
              if (writtenDoc.status === 'approved') approved += 1;
              else pending += 1;
            }
          }
        }

        const nextIndex = Math.min(i + batchSize, total);
        const cp: ImportCheckpoint = {
          fingerprint,
          fileName,
          batchId,
          totalMatched: total,
          nextIndex,
          importedCount: imported,
          skippedExistingCount: skippedExisting,
          approvedCount: approved,
          pendingCount: pending,
          failedCount: failed,
          updatedAt: Date.now(),
        };
        saveImportCheckpoint(cp);
        setSavedCheckpoint(cp);
        setFailedRows([...newFailedRows]);
        setProgress({
          processed: nextIndex,
          total,
          imported,
          skippedExisting,
          approved,
          pending,
          failed,
        });

        if (nextIndex >= total) {
          clearImportCheckpoint(fingerprint);
          setSavedCheckpoint(null);
          setStatusMessage(
            `Completed! Imported ${imported.toLocaleString()} (${approved.toLocaleString()} approved, ${pending.toLocaleString()} pending review), skipped ${skippedExisting.toLocaleString()} existing, failed ${failed.toLocaleString()}.`
          );
          if (onLogAction) {
            await onLogAction(
              'BULK_CSV_IMPORT',
              batchId,
              fileName,
              `Imported ${imported}, skipped ${skippedExisting}, approved ${approved}, pending ${pending}, failed ${failed}`
            );
          }
          if (onRefreshDashboard) onRefreshDashboard();
          await loadDbCounts();
        }
      }
    } catch (err: any) {
      setErrorMsg(`Import interrupted: ${err?.message || String(err)}. Progress is saved so you can resume.`);
    } finally {
      setIsImporting(false);
    }
  };

  const handlePause = () => {
    pauseRequestedRef.current = true;
    setStatusMessage('Pausing after current batch finishes...');
  };

  const handleResetCheckpoint = () => {
    if (fingerprint) {
      clearImportCheckpoint(fingerprint);
    }
    setSavedCheckpoint(null);
    setProgress({
      processed: 0,
      total: dataset?.readyDocs.length || 0,
      imported: 0,
      skippedExisting: 0,
      approved: 0,
      pending: 0,
      failed: 0,
    });
    setFailedRows([]);
    setStatusMessage('Checkpoint cleared. Ready to start fresh.');
  };

  const handleDownloadExcludedReport = () => {
    if (!dataset) return;
    const allIssues = [...dataset.excludedRows, ...failedRows];
    const csv = serializeExcludedReportCsv(allIssues);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `excluded-report-${fileName || 'tetea'}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const pct = progress.total > 0 ? Math.round((progress.processed / progress.total) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Header & Live DB Counts */}
      <div className="bg-white border border-gray-100 rounded-3xl p-6 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-xl font-extrabold text-[#0F3D75] flex items-center gap-2">
              <FileSpreadsheet size={22} className="text-[#16803C]" />
              TETEA CSV Bulk Import &amp; Deduplication
            </h2>
            <p className="text-xs text-slate-600 max-w-2xl">
              Upload your catalog CSV to batch-import matched Google Drive resources safely into Firestore with unique Drive File ID deduplication, copyright attribution, redistribution gating, and resumable checkpoints.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <div className="px-3 py-2 rounded-2xl bg-slate-50 border border-slate-200 text-center">
              <div className="text-[10px] uppercase font-bold text-slate-500">Total in DB</div>
              <div className="font-extrabold text-[#0F3D75]">{dbCounts.total ?? '—'}</div>
            </div>
            <div className="px-3 py-2 rounded-2xl bg-emerald-50 border border-emerald-200 text-center">
              <div className="text-[10px] uppercase font-bold text-emerald-700">Published</div>
              <div className="font-extrabold text-emerald-800">{dbCounts.approved ?? '—'}</div>
            </div>
            <div className="px-3 py-2 rounded-2xl bg-amber-50 border border-amber-200 text-center">
              <div className="text-[10px] uppercase font-bold text-amber-700">Pending Review</div>
              <div className="font-extrabold text-amber-800">{dbCounts.pending ?? '—'}</div>
            </div>
          </div>
        </div>

        {/* Info note regarding Google Drive OAuth choice */}
        <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-blue-50/70 border border-blue-200 text-xs text-slate-700">
          <Info size={16} className="text-[#0F3D75] shrink-0 mt-0.5" />
          <div>
            <strong>Google Drive Sync Status:</strong> Google Drive direct OAuth access is disabled per your preference. To add future resources without enabling Google Drive permissions, simply re-import an updated CSV—records with existing Google Drive File IDs are automatically skipped so duplicates are never created.
          </div>
        </div>
      </div>

      {/* Upload Drop Zone */}
      <div className="bg-white border border-gray-100 rounded-3xl p-6 shadow-sm space-y-4">
        <div
          onClick={() => !isImporting && fileInputRef.current?.click()}
          className={`border-2 border-dashed rounded-2xl p-8 text-center transition-colors ${
            isImporting
              ? 'border-slate-200 bg-slate-50 opacity-60 cursor-not-allowed'
              : 'border-[#0F3D75]/30 bg-slate-50/50 hover:bg-blue-50/40 cursor-pointer'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleFileSelected}
            className="hidden"
          />
          <Upload size={28} className="mx-auto text-[#0F3D75] mb-2" />
          <div className="font-bold text-sm text-slate-900">
            {fileName ? `Selected: ${fileName} (${rows.length.toLocaleString()} rows)` : 'Click to select your TETEA CSV catalog'}
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Supports UTF-8 CSV with 7,000+ rows, quoted descriptions, multiline instructions, and auto-detected columns.
          </p>
        </div>

        {errorMsg && (
          <div className="flex items-start gap-2 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
            <XCircle size={16} className="shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {statusMessage && (
          <div className="flex items-start gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 font-medium">
            <Database size={15} className="text-[#0F3D75] shrink-0 mt-0.5" />
            <span>{statusMessage}</span>
          </div>
        )}
      </div>

      {/* Column Mapping (Collapsible) */}
      {headers.length > 0 && (
        <div className="bg-white border border-gray-100 rounded-3xl p-5 shadow-sm">
          <button
            type="button"
            onClick={() => setShowMapping((prev) => !prev)}
            className="w-full flex items-center justify-between text-left font-bold text-sm text-[#0F3D75] cursor-pointer"
          >
            <span>Column Mapping ({Object.values(mapping).filter(Boolean).length} / {CSV_FIELD_SPECS.length} matched)</span>
            {showMapping ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
          </button>

          {showMapping && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 mt-4 pt-4 border-t border-slate-100">
              {CSV_FIELD_SPECS.map((spec) => (
                <label key={spec.key} className="block space-y-1">
                  <span className="text-[11px] font-bold text-slate-600">
                    {spec.label} {spec.required ? '*' : ''}
                  </span>
                  <select
                    value={mapping[spec.key] || ''}
                    onChange={(e) => handleMappingChange(spec.key, e.target.value)}
                    disabled={isImporting}
                    className="w-full px-2.5 py-2 text-xs rounded-xl border border-slate-200 bg-white text-slate-800"
                  >
                    <option value="">— Not mapped —</option>
                    {headers.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Pre-Import Summary & Controls */}
      {dataset && (
        <div className="bg-white border border-gray-100 rounded-3xl p-6 shadow-sm space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
              <div className="text-[10px] font-bold uppercase text-slate-500">Total Rows</div>
              <div className="text-lg font-extrabold text-slate-900">{dataset.counts.total.toLocaleString()}</div>
            </div>
            <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200">
              <div className="text-[10px] font-bold uppercase text-emerald-700">Matched Ready</div>
              <div className="text-lg font-extrabold text-emerald-800">{dataset.counts.matchedReady.toLocaleString()}</div>
            </div>
            <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200">
              <div className="text-[10px] font-bold uppercase text-amber-700">Unmatched Excl.</div>
              <div className="text-lg font-extrabold text-amber-800">{dataset.counts.unmatched.toLocaleString()}</div>
            </div>
            <div className="p-3 rounded-2xl bg-orange-50 border border-orange-200">
              <div className="text-[10px] font-bold uppercase text-orange-700">Ambiguous Excl.</div>
              <div className="text-lg font-extrabold text-orange-800">{dataset.counts.ambiguous.toLocaleString()}</div>
            </div>
            <div className="p-3 rounded-2xl bg-purple-50 border border-purple-200">
              <div className="text-[10px] font-bold uppercase text-purple-700">CSV Duplicates</div>
              <div className="text-lg font-extrabold text-purple-800">{dataset.counts.duplicatesInCsv.toLocaleString()}</div>
            </div>
            <div className="p-3 rounded-2xl bg-blue-50 border border-blue-200">
              <div className="text-[10px] font-bold uppercase text-blue-700">Verified Rights</div>
              <div className="text-lg font-extrabold text-blue-900">
                {dataset.counts.verifiedRedistribution.toLocaleString()}
                <span className="text-[10px] font-semibold text-slate-500 block">
                  {dataset.counts.unverifiedRedistribution.toLocaleString()} unverified (pending)
                </span>
              </div>
            </div>
          </div>

          {/* Import Safety Settings */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={skipExistingInFirestore}
                onChange={(e) => setSkipExistingInFirestore(e.target.checked)}
                disabled={isImporting}
                className="mt-0.5 accent-[#0F3D75]"
              />
              <span>
                <strong className="text-slate-900 block">Skip existing Google Drive File IDs in Firestore</strong>
                <span className="text-slate-500">Queries existing IDs in batches of 30 before writing to guarantee zero duplicates.</span>
              </span>
            </label>

            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={autoPublishVerified}
                onChange={(e) => handleOptionChange(defaultSourceName, e.target.checked)}
                disabled={isImporting}
                className="mt-0.5 accent-[#16803C]"
              />
              <span>
                <strong className="text-slate-900 block flex items-center gap-1">
                  <ShieldCheck size={14} className="text-[#16803C]" />
                  Auto-publish ONLY verified redistribution rights
                </strong>
                <span className="text-slate-500">
                  Resources with unverified or unknown rights are <strong>always</strong> saved as <code>pending</code> (hidden) regardless of this toggle.
                </span>
              </span>
            </label>

            <label className="flex items-center justify-between gap-3">
              <span className="font-bold text-slate-700">Batch Size (max 400):</span>
              <select
                value={batchSize}
                onChange={(e) => setBatchSize(Number(e.target.value))}
                disabled={isImporting}
                className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white font-bold"
              >
                <option value={100}>100 / batch</option>
                <option value={200}>200 / batch</option>
                <option value={300}>300 / batch</option>
              </select>
            </label>

            <label className="flex items-center justify-between gap-3">
              <span className="font-bold text-slate-700">Default Source Attribution:</span>
              <input
                type="text"
                value={defaultSourceName}
                onChange={(e) => handleOptionChange(e.target.value, autoPublishVerified)}
                disabled={isImporting}
                className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white font-semibold w-40"
              />
            </label>
          </div>

          {/* Resume Notice */}
          {savedCheckpoint && !isImporting && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs">
              <div className="flex items-start gap-2 text-amber-900">
                <AlertTriangle size={16} className="shrink-0 mt-0.5 text-amber-600" />
                <div>
                  <strong>Unfinished import checkpoint found:</strong> {savedCheckpoint.nextIndex.toLocaleString()} / {savedCheckpoint.totalMatched.toLocaleString()} processed ({savedCheckpoint.importedCount.toLocaleString()} imported, {savedCheckpoint.skippedExistingCount.toLocaleString()} skipped).
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void runImport(true)}
                  className="px-3 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Play size={14} /> Resume
                </button>
                <button
                  type="button"
                  onClick={handleResetCheckpoint}
                  className="px-3 py-2 rounded-xl bg-white border border-amber-300 text-amber-900 font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw size={14} /> Reset
                </button>
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-3">
            {!isImporting ? (
              <button
                type="button"
                onClick={() => void runImport(false)}
                disabled={dataset.readyDocs.length === 0}
                className="px-5 py-2.5 rounded-2xl bg-[#0F3D75] hover:bg-[#0B2D57] text-white font-extrabold text-xs uppercase tracking-wide flex items-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                <CheckCircle2 size={16} />
                Start Import ({dataset.readyDocs.length.toLocaleString()} Matched)
              </button>
            ) : (
              <button
                type="button"
                onClick={handlePause}
                className="px-5 py-2.5 rounded-2xl bg-amber-600 hover:bg-amber-700 text-white font-extrabold text-xs uppercase tracking-wide flex items-center gap-2 cursor-pointer"
              >
                <Pause size={16} />
                Pause Import
              </button>
            )}

            {(dataset.excludedRows.length > 0 || failedRows.length > 0) && (
              <button
                type="button"
                onClick={handleDownloadExcludedReport}
                className="px-4 py-2.5 rounded-2xl bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 font-bold text-xs flex items-center gap-2 cursor-pointer"
              >
                <Download size={15} />
                Download Excluded / Failed CSV ({(dataset.excludedRows.length + failedRows.length).toLocaleString()})
              </button>
            )}
          </div>

          {/* Progress Bar */}
          {progress.total > 0 && (
            <div className="space-y-2 pt-2">
              <div className="flex justify-between text-xs font-bold text-slate-700">
                <span>Progress: {progress.processed.toLocaleString()} / {progress.total.toLocaleString()} ({pct}%)</span>
                <span>
                  Imported: {progress.imported.toLocaleString()} · Skipped: {progress.skippedExisting.toLocaleString()} · Pending: {progress.pending.toLocaleString()} · Approved: {progress.approved.toLocaleString()} · Failed: {progress.failed.toLocaleString()}
                </span>
              </div>
              <div className="w-full h-3 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#16803C] transition-all duration-300"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          )}

          {/* Sample Preview Table */}
          {dataset.readyDocs.length > 0 && (
            <div className="pt-3 space-y-2">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                Preview (First 8 Matched Records)
              </h3>
              <div className="overflow-x-auto border border-slate-200 rounded-2xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 uppercase text-[10px]">
                    <tr>
                      <th className="px-3 py-2">Doc ID (Drive)</th>
                      <th className="px-3 py-2">Title</th>
                      <th className="px-3 py-2">Subject / Class</th>
                      <th className="px-3 py-2">Year</th>
                      <th className="px-3 py-2">Credit</th>
                      <th className="px-3 py-2">Rights / Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {dataset.readyDocs.slice(0, 8).map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50/70">
                        <td className="px-3 py-2 font-mono text-[10px] text-slate-500">{item.id.slice(0, 22)}...</td>
                        <td className="px-3 py-2 font-semibold text-slate-900 max-w-xs truncate">{item.title}</td>
                        <td className="px-3 py-2 text-slate-600">{[item.subject, item.classLevel].filter(Boolean).join(' · ') || '—'}</td>
                        <td className="px-3 py-2 text-slate-600">{item.year || '—'}</td>
                        <td className="px-3 py-2 text-slate-600">{item.sourceName || 'TETEA'}</td>
                        <td className="px-3 py-2">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              item.status === 'approved'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {item.redistributionStatus} → {item.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
