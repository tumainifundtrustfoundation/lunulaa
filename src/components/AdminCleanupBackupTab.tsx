import React, { useState } from 'react';
import {
  Database,
  Download,
  ShieldCheck,
  Search,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  FileJson,
  Lock,
} from 'lucide-react';
import {
  BACKUPABLE_CONTENT_COLLECTIONS,
  BackupableCollectionName,
  CollectionSnapshot,
  deleteConfirmedContentRecord,
  exportContentCollectionsSnapshot,
} from '../firebase';
import { detectSuspiciousRecord, SuspiciousRecordReport } from '../utils/pdfUpload';
import { UserProfile } from '../types';

interface AdminCleanupBackupTabProps {
  userProfile: UserProfile;
  onLogAction: (action: string, targetId: string, targetName: string, details: string) => Promise<void>;
  onRefreshDashboard?: () => void;
}

interface FlaggedEntry extends SuspiciousRecordReport {
  collection: BackupableCollectionName;
  storagePath?: string;
}

export default function AdminCleanupBackupTab({
  userProfile,
  onLogAction,
  onRefreshDashboard,
}: AdminCleanupBackupTabProps) {
  const [snapshots, setSnapshots] = useState<CollectionSnapshot[] | null>(null);
  const [flaggedRecords, setFlaggedRecords] = useState<FlaggedEntry[]>([]);
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
  const [scanning, setScanning] = useState(false);
  const [backupDownloadedAt, setBackupDownloadedAt] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);

  const makeKey = (col: string, id: string) => `${col}::${id}`;

  const handleScanDatabase = async () => {
    setScanning(true);
    setStatusMessage(null);
    setConfirmingDelete(false);
    try {
      const results = await exportContentCollectionsSnapshot();
      setSnapshots(results);

      const detected: FlaggedEntry[] = [];
      for (const snap of results) {
        for (const rec of snap.records) {
          const report = detectSuspiciousRecord(snap.collection, rec.id, rec.data);
          if (report) {
            detected.push({
              ...report,
              collection: snap.collection,
              storagePath: typeof rec.data.storagePath === 'string' ? rec.data.storagePath : undefined,
            });
          }
        }
      }

      setFlaggedRecords(detected);
      setSelectedKeys(new Set(detected.map((item) => makeKey(item.collection, item.id))));

      const totalCount = results.reduce((sum, s) => sum + s.records.length, 0);
      setStatusMessage({
        type: detected.length === 0 ? 'success' : 'info',
        text:
          detected.length === 0
            ? `Scanned ${totalCount} live Firestore records across ${results.length} content collections. No verified demo/fake records were detected.`
            : `Scanned ${totalCount} live records. Found ${detected.length} verified demo/placeholder record(s). Export a JSON backup before deleting any records.`,
      });
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: err?.message || 'Failed to scan Firestore content collections.',
      });
    } finally {
      setScanning(false);
    }
  };

  const handleDownloadBackup = () => {
    if (!snapshots) return;
    const timestamp = new Date().toISOString();
    const payload = {
      exportedAt: timestamp,
      exportedBy: {
        uid: userProfile.uid,
        email: userProfile.email,
        name: userProfile.name,
      },
      protectedCollectionsExcluded: ['users', 'system_configs', 'audit_logs'],
      collections: snapshots.reduce<Record<string, any>>((acc, snap) => {
        acc[snap.collection] = {
          count: snap.records.length,
          error: snap.error || null,
          records: snap.records,
        };
        return acc;
      }, {}),
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lupanulla-firestore-backup-${timestamp.slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    setBackupDownloadedAt(new Date().toLocaleTimeString());
    setStatusMessage({
      type: 'success',
      text: 'JSON backup downloaded successfully. You may now safely review and remove verified demo records below.',
    });
  };

  const toggleSelection = (key: string) => {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleToggleAll = () => {
    if (selectedKeys.size === flaggedRecords.length) {
      setSelectedKeys(new Set());
    } else {
      setSelectedKeys(new Set(flaggedRecords.map((item) => makeKey(item.collection, item.id))));
    }
  };

  const handleExecuteConfirmedCleanup = async () => {
    const targets = flaggedRecords.filter((item) => selectedKeys.has(makeKey(item.collection, item.id)));
    if (targets.length === 0) return;

    setDeleting(true);
    setStatusMessage(null);
    let deletedCount = 0;
    const failures: string[] = [];

    for (const item of targets) {
      try {
        await deleteConfirmedContentRecord(item.collection, item.id, item.storagePath);
        deletedCount += 1;
      } catch (err: any) {
        failures.push(`${item.collection}/${item.id}: ${err?.message || 'Permission or network error'}`);
      }
    }

    try {
      await onLogAction(
        'production_db_cleanup',
        'content_collections',
        `${deletedCount} demo records removed`,
        `Admin confirmed deletion of ${deletedCount}/${targets.length} verified demo/placeholder records.`
      );
    } catch {
      // Non-blocking audit log error
    }

    setConfirmingDelete(false);
    setDeleting(false);

    if (failures.length > 0) {
      setStatusMessage({
        type: 'error',
        text: `Deleted ${deletedCount} record(s), but ${failures.length} failed: ${failures[0]}`,
      });
    } else {
      setStatusMessage({
        type: 'success',
        text: `Successfully deleted ${deletedCount} confirmed demo/placeholder record(s). All user accounts and real content remain intact.`,
      });
    }

    await handleScanDatabase();
    onRefreshDashboard?.();
  };

  const totalScannedRecords = snapshots ? snapshots.reduce((sum, s) => sum + s.records.length, 0) : 0;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-[#0F3D75] to-[#164E96] rounded-3xl p-6 text-white shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest bg-white/15 px-3 py-1 rounded-full">
              <Database size={12} /> Production Launch Safety Tool
            </span>
            <h2 className="text-xl sm:text-2xl font-display font-black tracking-tight">
              Live Database Backup &amp; Verified Demo Cleanup
            </h2>
            <p className="text-xs sm:text-sm text-blue-100 max-w-2xl">
              Inspect your live Firestore content collections, download a full JSON safety backup, and remove only
              verified demo/placeholder records after explicit confirmation.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleScanDatabase}
              disabled={scanning}
              className="px-4 py-2.5 bg-white text-[#0F3D75] hover:bg-blue-50 font-extrabold text-xs rounded-xl flex items-center gap-2 shadow-sm cursor-pointer disabled:opacity-60"
            >
              <RefreshCw size={14} className={scanning ? 'animate-spin' : ''} />
              {scanning ? 'Scanning Live Database...' : 'Scan Live Collections'}
            </button>
            {snapshots && (
              <button
                type="button"
                onClick={handleDownloadBackup}
                className="px-4 py-2.5 bg-[#16803C] hover:bg-emerald-700 text-white font-extrabold text-xs rounded-xl flex items-center gap-2 shadow-sm cursor-pointer"
              >
                <Download size={14} />
                Export JSON Backup
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/15 text-[11px] text-blue-100">
          <Lock size={13} className="text-emerald-300 shrink-0" />
          <span>
            <strong>Protected Collections (Never Deleted Here):</strong> Firebase Auth accounts,{' '}
            <code className="bg-white/10 px-1.5 py-0.5 rounded">users</code>,{' '}
            <code className="bg-white/10 px-1.5 py-0.5 rounded">system_configs</code>, and{' '}
            <code className="bg-white/10 px-1.5 py-0.5 rounded">audit_logs</code>.
          </span>
        </div>
      </div>

      {/* Status Notice */}
      {statusMessage && (
        <div
          className={`p-4 rounded-2xl border text-xs font-bold flex items-start gap-2.5 ${
            statusMessage.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : statusMessage.type === 'error'
              ? 'bg-red-50 border-red-200 text-red-800'
              : 'bg-blue-50 border-blue-200 text-[#0F3D75]'
          }`}
        >
          {statusMessage.type === 'success' ? (
            <CheckCircle2 size={16} className="shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle size={16} className="shrink-0 mt-0.5" />
          )}
          <span>{statusMessage.text}</span>
        </div>
      )}

      {/* Collection Overview Grid */}
      {snapshots && (
        <div className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider flex items-center gap-2">
                <FileJson size={16} className="text-[#0F3D75]" />
                Content Collections Snapshot ({totalScannedRecords} Total Records)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {backupDownloadedAt
                  ? `Backup JSON exported at ${backupDownloadedAt}.`
                  : 'Download a JSON backup before performing any deletions.'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {snapshots.map((snap) => (
              <div
                key={snap.collection}
                className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-1"
              >
                <p className="text-[10px] font-black uppercase tracking-wider text-slate-500 truncate">
                  {snap.collection}
                </p>
                <p className="text-xl font-display font-black text-slate-900">{snap.records.length}</p>
                {snap.error ? (
                  <p className="text-[10px] text-red-600 font-semibold truncate">{snap.error}</p>
                ) : (
                  <p className="text-[10px] text-emerald-700 font-semibold">Ready for backup</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Flagged Fake/Demo Records Table */}
      <div className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider flex items-center gap-2">
              <Search size={16} className="text-amber-600" />
              Proposed Cleanup Report ({flaggedRecords.length} Flagged)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Only records matching verified development/test signatures (e.g., placeholder PDF URLs, seed student
              results, or demo IDs) are listed. Unknown or genuine records are never flagged.
            </p>
          </div>

          {flaggedRecords.length > 0 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleToggleAll}
                className="px-3 py-2 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl cursor-pointer"
              >
                {selectedKeys.size === flaggedRecords.length ? 'Deselect All' : 'Select All'}
              </button>
              <button
                type="button"
                disabled={selectedKeys.size === 0 || deleting}
                onClick={() => setConfirmingDelete(true)}
                className="px-4 py-2 text-xs font-extrabold text-white bg-red-600 hover:bg-red-700 disabled:opacity-50 rounded-xl flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 size={14} />
                Delete Selected ({selectedKeys.size})
              </button>
            </div>
          )}
        </div>

        {/* Inline Deletion Confirmation Bar */}
        {confirmingDelete && selectedKeys.size > 0 && (
          <div className="p-4 rounded-2xl bg-red-50 border border-red-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs font-black text-red-900 uppercase tracking-wider flex items-center gap-1.5">
                <AlertTriangle size={14} /> Confirm Permanent Removal
              </p>
              <p className="text-xs text-red-800">
                You are about to delete <strong>{selectedKeys.size}</strong> verified demo/placeholder record(s) from
                Firestore.{' '}
                {!backupDownloadedAt && (
                  <strong>Recommended: click &quot;Export JSON Backup&quot; first before confirming.</strong>
                )}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setConfirmingDelete(false)}
                disabled={deleting}
                className="px-3.5 py-2 text-xs font-bold bg-white border border-red-200 text-slate-700 rounded-xl hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleExecuteConfirmedCleanup}
                disabled={deleting}
                className="px-4 py-2 text-xs font-extrabold bg-red-600 hover:bg-red-700 text-white rounded-xl cursor-pointer disabled:opacity-60"
              >
                {deleting ? 'Deleting...' : `Confirm Delete (${selectedKeys.size})`}
              </button>
            </div>
          </div>
        )}

        {!snapshots ? (
          <div className="text-center py-12 border-2 border-dashed border-slate-200 rounded-2xl space-y-2">
            <Database size={32} className="mx-auto text-slate-300" />
            <p className="text-sm font-bold text-slate-700">No scan run yet</p>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Click <strong>Scan Live Collections</strong> above to inspect your {BACKUPABLE_CONTENT_COLLECTIONS.length}{' '}
              Firestore content collections and generate a safe backup + cleanup report.
            </p>
          </div>
        ) : flaggedRecords.length === 0 ? (
          <div className="text-center py-12 bg-emerald-50/50 border border-emerald-200 rounded-2xl space-y-2">
            <ShieldCheck size={34} className="mx-auto text-[#16803C]" />
            <p className="text-sm font-black text-emerald-900">Live Database Looks Clean</p>
            <p className="text-xs text-emerald-800 max-w-md mx-auto">
              No verified test, seed, or placeholder PDF records were found in your Firestore content collections.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-200 rounded-2xl">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 text-slate-500 uppercase tracking-wider text-[10px] font-extrabold border-b border-slate-200">
                  <th className="py-3 px-4 w-10">Select</th>
                  <th className="py-3 px-4">Database Path</th>
                  <th className="py-3 px-4">Record Title / Label</th>
                  <th className="py-3 px-4">Why Considered Test/Demo</th>
                  <th className="py-3 px-4">Safety</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {flaggedRecords.map((item) => {
                  const key = makeKey(item.collection, item.id);
                  const checked = selectedKeys.has(key);
                  return (
                    <tr key={key} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSelection(key)}
                          className="w-4 h-4 rounded border-slate-300 accent-[#0F3D75] cursor-pointer"
                        />
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-[#0F3D75] font-bold">
                        {item.collection}/{item.id}
                      </td>
                      <td className="py-3 px-4 font-bold text-slate-900 max-w-[260px] truncate">{item.label}</td>
                      <td className="py-3 px-4 text-slate-600">{item.reason}</td>
                      <td className="py-3 px-4">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-800">
                          Safe to delete
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
