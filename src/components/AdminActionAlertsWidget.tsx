import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  CalendarCheck2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  FileWarning,
  Link2Off,
  Megaphone,
  RefreshCw,
  Sparkles,
  Upload,
  Wrench,
} from 'lucide-react';
import { DocumentMetadata, EducationalResource } from '../types';
import {
  analyzeContentAndSeoHealth,
  ContentHealthItem,
  getCurrentMondayKey,
  getTodayOperationDayKey,
  loadWeeklyChecklistState,
  MIN_SEO_DESCRIPTION_LENGTH,
  saveWeeklyChecklistState,
  toggleWeeklyTask,
  WEEKLY_OPERATIONS_TASKS,
  WeeklyChecklistState,
  WeeklyDayKey,
} from '../utils/adminOperationsAlerts';

interface AdminActionAlertsWidgetProps {
  documents: DocumentMetadata[];
  resources: EducationalResource[];
  isLoadingData?: boolean;
  onRefreshData?: () => void;
  onFixDocument: (docItem: DocumentMetadata) => void;
  onFixResource: (resource: EducationalResource) => void;
  onOpenExamUploader: () => void;
}

export default function AdminActionAlertsWidget({
  documents,
  resources,
  isLoadingData = false,
  onRefreshData,
  onFixDocument,
  onFixResource,
  onOpenExamUploader,
}: AdminActionAlertsWidgetProps) {
  const [now, setNow] = useState<Date>(() => new Date());
  const [checklistState, setChecklistState] = useState<WeeklyChecklistState>(() =>
    loadWeeklyChecklistState(typeof window !== 'undefined' ? window.localStorage : null, new Date())
  );
  const [showIssueDetails, setShowIssueDetails] = useState<boolean>(true);
  const [showAllIssueRows, setShowAllIssueRows] = useState<boolean>(false);

  // Keep current day & Monday-reset check live even if tab stays open overnight
  useEffect(() => {
    const syncClockAndWeek = () => {
      const current = new Date();
      setNow(current);
      setChecklistState((prev) => {
        const expectedMonday = getCurrentMondayKey(current);
        if (prev.weekStart !== expectedMonday) {
          return loadWeeklyChecklistState(window.localStorage, current);
        }
        return prev;
      });
    };

    const intervalId = window.setInterval(syncClockAndWeek, 60 * 1000);
    window.addEventListener('focus', syncClockAndWeek);
    document.addEventListener('visibilitychange', syncClockAndWeek);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', syncClockAndWeek);
      document.removeEventListener('visibilitychange', syncClockAndWeek);
    };
  }, []);

  const health = useMemo(
    () => analyzeContentAndSeoHealth(documents, resources, now.getTime()),
    [documents, resources, now]
  );

  const todayKey = useMemo(() => getTodayOperationDayKey(now), [now]);
  const todayTask = useMemo(
    () => WEEKLY_OPERATIONS_TASKS.find((t) => t.key === todayKey) || null,
    [todayKey]
  );

  const completedTasksCount = useMemo(
    () =>
      WEEKLY_OPERATIONS_TASKS.filter((t) => checklistState.completedDays[t.key]).length,
    [checklistState]
  );

  const allWeeklyTasksComplete = completedTasksCount === WEEKLY_OPERATIONS_TASKS.length;
  const isTodayTaskDone = todayKey ? Boolean(checklistState.completedDays[todayKey]) : allWeeklyTasksComplete;

  const hasUrgentHealthIssues =
    health.allIssues.length > 0 || health.needsFreshExamUpload;
  const everythingAllGreen = !hasUrgentHealthIssues && allWeeklyTasksComplete;

  const handleToggleDay = (dayKey: WeeklyDayKey) => {
    const updated = toggleWeeklyTask(checklistState, dayKey, new Date());
    setChecklistState(updated);
    saveWeeklyChecklistState(updated, window.localStorage);
  };

  const handleFixItem = (item: ContentHealthItem) => {
    if (item.document) {
      onFixDocument(item.document);
    } else if (item.resource) {
      onFixResource(item.resource);
    }
  };

  const handlePrimaryExamFix = () => {
    if (health.examIssues.length > 0 && health.examIssues[0].document) {
      onFixDocument(health.examIssues[0].document);
      return;
    }
    if (health.allIssues.length > 0) {
      handleFixItem(health.allIssues[0]);
      return;
    }
    onOpenExamUploader();
  };

  const currentDayLabel = useMemo(
    () =>
      now.toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'short',
        day: 'numeric',
      }),
    [now]
  );

  const displayedIssues = showAllIssueRows
    ? health.allIssues
    : health.allIssues.slice(0, 5);

  const totalAlertBadges =
    health.allIssues.length + (health.needsFreshExamUpload ? 1 : 0);

  return (
    <section
      aria-label="Admin Action Alerts & Weekly Operations Reminder"
      className={`rounded-3xl border shadow-sm overflow-hidden transition-all ${
        everythingAllGreen
          ? 'bg-emerald-50/60 border-emerald-200'
          : health.examsMissingUrlCount > 0 || health.examsMissingDescCount > 0
          ? 'bg-white border-rose-200'
          : 'bg-white border-amber-200'
      }`}
    >
      {/* Top Banner Header */}
      <div
        className={`px-5 sm:px-6 py-4 border-b flex flex-col md:flex-row md:items-center justify-between gap-3 ${
          everythingAllGreen
            ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white border-emerald-500/30'
            : hasUrgentHealthIssues
            ? 'bg-gradient-to-r from-slate-900 via-slate-900 to-rose-950 text-white border-slate-800'
            : 'bg-gradient-to-r from-slate-900 via-indigo-950 to-blue-950 text-white border-indigo-900/50'
        }`}
      >
        <div className="flex items-start sm:items-center gap-3">
          <div
            className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
              everythingAllGreen
                ? 'bg-white/20 text-white'
                : hasUrgentHealthIssues
                ? 'bg-rose-500/20 text-rose-300 border border-rose-400/30'
                : 'bg-blue-500/20 text-blue-300 border border-blue-400/30'
            }`}
          >
            {everythingAllGreen ? (
              <CheckCircle2 size={20} />
            ) : (
              <BellRing size={20} className={hasUrgentHealthIssues ? 'animate-pulse' : ''} />
            )}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-sans font-extrabold text-sm sm:text-base tracking-tight text-white">
                Admin Action Alerts &amp; Weekly Operations Reminder
              </h2>
              {everythingAllGreen ? (
                <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-white/20 text-white">
                  All Systems Healthy &amp; Complete
                </span>
              ) : (
                <span
                  className={`text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full ${
                    hasUrgentHealthIssues
                      ? 'bg-rose-500 text-white'
                      : 'bg-blue-500 text-white'
                  }`}
                >
                  {totalAlertBadges > 0
                    ? `${totalAlertBadges} Content/SEO Alert${totalAlertBadges === 1 ? '' : 's'}`
                    : 'SEO Healthy'}
                  {' • '}
                  {completedTasksCount}/5 Weekly Done
                </span>
              )}
            </div>
            <p className="text-xs text-slate-300 mt-0.5 font-medium">
              Automated SEO &amp; PDF integrity checks across {health.totalCheckedExams} exams,{' '}
              {health.totalCheckedDocuments} documents &amp; {health.totalCheckedResources} resources •{' '}
              <span className="text-white/90 font-semibold">{currentDayLabel}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start md:self-auto">
          {onRefreshData && (
            <button
              type="button"
              onClick={onRefreshData}
              disabled={isLoadingData}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/20 text-white border border-white/15 transition-all cursor-pointer disabled:opacity-50"
              title="Re-scan database for SEO & content alerts"
            >
              <RefreshCw size={13} className={isLoadingData ? 'animate-spin' : ''} />
              <span>{isLoadingData ? 'Scanning...' : 'Re-scan Health'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Main 2-Column Responsive Grid */}
      <div className="p-5 sm:p-6 grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN (7 cols): Automated Content & SEO Health Alerts */}
        <div className="xl:col-span-7 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
              <FileWarning size={14} className="text-rose-600" />
              1. Automated Content &amp; SEO Health Alerts
            </h3>
            {health.allIssues.length > 0 && (
              <button
                type="button"
                onClick={() => setShowIssueDetails((v) => !v)}
                className="text-[11px] font-bold text-slate-600 hover:text-slate-900 inline-flex items-center gap-1 cursor-pointer"
              >
                {showIssueDetails ? 'Hide item list' : `Inspect ${health.allIssues.length} item(s)`}
                {showIssueDetails ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              </button>
            )}
          </div>

          {/* Card A: Missing / Short SEO Descriptions & Missing PDF/Download URLs */}
          {health.allIssues.length > 0 ? (
            <div className="rounded-2xl border border-rose-200 bg-rose-50/80 p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-start gap-2">
                    <AlertTriangle size={18} className="text-rose-600 shrink-0 mt-0.5" />
                    <p className="text-sm font-extrabold text-rose-950 leading-snug">
                      {health.examsMissingOrShortDescCount > 0 ? (
                        <>
                          ⚠️ {health.examsMissingOrShortDescCount} Exam
                          {health.examsMissingOrShortDescCount === 1 ? ' is' : 's are'} missing SEO descriptions
                          {health.examsShortDescCount > 0 && health.examsMissingDescCount > 0
                            ? ` (${health.examsMissingDescCount} empty, ${health.examsShortDescCount} under ${MIN_SEO_DESCRIPTION_LENGTH} chars)`
                            : health.examsShortDescCount > 0
                            ? ` (under ${MIN_SEO_DESCRIPTION_LENGTH} chars)`
                            : ''}
                          . Click to fix
                        </>
                      ) : health.examsMissingUrlCount > 0 ? (
                        <>
                          ⚠️ {health.examsMissingUrlCount} Exam
                          {health.examsMissingUrlCount === 1 ? ' is' : 's are'} missing a PDF/download URL. Click to fix
                        </>
                      ) : (
                        <>
                          ⚠️ {health.otherIssues.length} Resource
                          {health.otherIssues.length === 1 ? ' needs' : 's need'} SEO description or URL fixes. Click to fix
                        </>
                      )}
                    </p>
                  </div>

                  {/* Breakdown pills */}
                  <div className="flex flex-wrap items-center gap-2 pl-6 text-[11px] font-bold">
                    {health.examsMissingUrlCount > 0 && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-rose-100 text-rose-800 border border-rose-200">
                        <Link2Off size={11} />
                        {health.examsMissingUrlCount} exam(s) missing PDF/download URL
                      </span>
                    )}
                    {health.resourcesMissingOrShortDescCount > 0 && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-100 text-amber-900 border border-amber-200">
                        <FileWarning size={11} />
                        {health.resourcesMissingOrShortDescCount} doc/resource(s) missing or short description (&lt;{MIN_SEO_DESCRIPTION_LENGTH} chars)
                      </span>
                    )}
                    {health.resourcesMissingUrlCount > 0 && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-rose-100 text-rose-800 border border-rose-200">
                        <Link2Off size={11} />
                        {health.resourcesMissingUrlCount} doc/resource(s) missing URL
                      </span>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handlePrimaryExamFix}
                  className="shrink-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs shadow-sm transition-all cursor-pointer active:scale-95"
                >
                  <Wrench size={13} />
                  <span>Click to fix</span>
                </button>
              </div>

              {/* Actionable item-by-item quick-fix list */}
              {showIssueDetails && (
                <div className="bg-white/95 border border-rose-200/80 rounded-xl divide-y divide-rose-100 overflow-hidden">
                  {displayedIssues.map((item) => (
                    <div
                      key={`${item.itemType}-${item.id}`}
                      className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-rose-50/40 transition-colors"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={`text-[9px] font-black uppercase px-1.5 py-0.5 rounded ${
                              item.itemType === 'exam'
                                ? 'bg-indigo-100 text-indigo-800'
                                : item.itemType === 'document'
                                ? 'bg-slate-100 text-slate-700'
                                : 'bg-cyan-100 text-cyan-800'
                            }`}
                          >
                            {item.itemType}
                          </span>
                          <p className="text-xs font-extrabold text-slate-900 truncate max-w-md">
                            {item.title}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                          {item.issues.includes('missing_description') && (
                            <span className="text-rose-700 bg-rose-100 px-1.5 py-0.5 rounded">
                              Missing SEO description (0 chars)
                            </span>
                          )}
                          {item.issues.includes('short_description') && (
                            <span className="text-amber-800 bg-amber-100 px-1.5 py-0.5 rounded">
                              Short description ({item.descriptionLength}/{MIN_SEO_DESCRIPTION_LENGTH} chars)
                            </span>
                          )}
                          {item.issues.includes('missing_url') && (
                            <span className="text-rose-700 bg-rose-100 px-1.5 py-0.5 rounded">
                              Missing PDF / Download URL
                            </span>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleFixItem(item)}
                        className="self-start sm:self-center shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-extrabold text-[11px] transition-all cursor-pointer"
                      >
                        <Wrench size={11} />
                        <span>Fix now</span>
                        <ExternalLink size={10} />
                      </button>
                    </div>
                  ))}

                  {health.allIssues.length > 5 && (
                    <div className="px-3.5 py-2 bg-rose-50/50 text-center">
                      <button
                        type="button"
                        onClick={() => setShowAllIssueRows((v) => !v)}
                        className="text-[11px] font-extrabold text-rose-700 hover:text-rose-900 cursor-pointer"
                      >
                        {showAllIssueRows
                          ? 'Show fewer items'
                          : `Show all ${health.allIssues.length} affected items`}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 p-4 flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                <CheckCircle2 size={18} />
              </div>
              <div>
                <p className="text-xs sm:text-sm font-extrabold text-emerald-950">
                  SEO &amp; PDF Health Check Passed
                </p>
                <p className="text-xs text-emerald-800 font-medium">
                  All uploaded exams, documents, and resources have {MIN_SEO_DESCRIPTION_LENGTH}+ character descriptions and valid PDF/download URLs.
                </p>
              </div>
            </div>
          )}

          {/* Card B: Upload Cadence / 3+ Days Freshness Reminder */}
          {health.needsFreshExamUpload ? (
            <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0 mt-0.5">
                  <Megaphone size={18} />
                </div>
                <div className="space-y-1">
                  <p className="text-xs sm:text-sm font-extrabold text-amber-950 leading-snug">
                    📢 Content Alert: It has been 3+ days since your last upload. Upload new NECTA/Mock exams to boost Google ranking.
                  </p>
                  <p className="text-[11px] font-semibold text-amber-800 flex items-center gap-1.5">
                    <Clock size={12} />
                    {health.daysSinceLastExamUpload !== null
                      ? `Last exam uploaded ${health.daysSinceLastExamUpload} day(s) ago (${new Date(
                          health.latestExamCreatedAt!
                        ).toLocaleDateString()}).`
                      : 'No uploaded NECTA/Mock exams detected in the database yet.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onOpenExamUploader}
                className="shrink-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-extrabold text-xs shadow-sm transition-all cursor-pointer active:scale-95"
              >
                <Upload size={13} />
                <span>Upload Exam</span>
              </button>
            </div>
          ) : (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />
                <div>
                  <p className="text-xs font-extrabold text-emerald-950">
                    Upload Freshness On Track
                  </p>
                  <p className="text-[11px] text-emerald-800 font-medium">
                    Most recent exam was uploaded{' '}
                    {health.daysSinceLastExamUpload === 0
                      ? 'today'
                      : `${health.daysSinceLastExamUpload} day(s) ago`}{' '}
                    (target: at least every 3 days).
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onOpenExamUploader}
                className="shrink-0 text-[11px] font-extrabold text-emerald-800 hover:text-emerald-950 bg-white border border-emerald-200 px-3 py-1.5 rounded-xl transition-all cursor-pointer"
              >
                + Upload More
              </button>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN (5 cols): Interactive Weekly Operations Checklist */}
        <div className="xl:col-span-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
              <CalendarCheck2 size={14} className="text-blue-600" />
              2. Weekly Operations Checklist
            </h3>
            <span className="text-[10px] font-bold text-slate-500">
              Week of {checklistState.weekStart} • Auto-resets Mon
            </span>
          </div>

          {/* Prominent "Today's Admin Task" Banner */}
          {todayTask ? (
            <div
              className={`rounded-2xl border p-4 transition-all ${
                isTodayTaskDone
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                  : 'bg-blue-50 border-blue-300 text-blue-950 shadow-sm'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full inline-flex items-center gap-1 ${
                        isTodayTaskDone
                          ? 'bg-emerald-600 text-white'
                          : 'bg-blue-600 text-white'
                      }`}
                    >
                      <Sparkles size={10} />
                      Today&apos;s Admin Task ({todayTask.dayLabel})
                    </span>
                    <span className="text-[10px] font-bold text-slate-500">
                      {todayTask.category}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm font-extrabold leading-snug pt-0.5">
                    {todayTask.task}
                  </p>
                </div>

                <label
                  className={`shrink-0 inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-extrabold cursor-pointer select-none transition-all ${
                    isTodayTaskDone
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-white hover:bg-blue-100/70 text-blue-800 border-blue-300'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isTodayTaskDone}
                    onChange={() => handleToggleDay(todayTask.key)}
                    className="w-4 h-4 rounded accent-emerald-600 cursor-pointer"
                  />
                  <span>{isTodayTaskDone ? 'Done' : 'Mark as Done'}</span>
                </label>
              </div>
            </div>
          ) : (
            <div
              className={`rounded-2xl border p-4 transition-all ${
                allWeeklyTasksComplete
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                  : 'bg-blue-50 border-blue-200 text-blue-950'
              }`}
            >
              <div className="flex items-center gap-2">
                <span
                  className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full ${
                    allWeeklyTasksComplete
                      ? 'bg-emerald-600 text-white'
                      : 'bg-blue-600 text-white'
                  }`}
                >
                  Weekend Review ({currentDayLabel})
                </span>
              </div>
              <p className="text-xs sm:text-sm font-extrabold mt-1.5">
                {allWeeklyTasksComplete
                  ? 'Great work! All Monday–Friday weekly operations are complete.'
                  : `Weekend catch-up: ${5 - completedTasksCount} weekly task(s) still open before Monday's automatic reset.`}
              </p>
            </div>
          )}

          {/* Full Weekly Mon–Fri Interactive Checklist */}
          <div
            className={`rounded-2xl border p-3.5 space-y-2 transition-all ${
              allWeeklyTasksComplete
                ? 'bg-emerald-50/70 border-emerald-200'
                : 'bg-slate-50/70 border-slate-200'
            }`}
          >
            <div className="flex items-center justify-between px-1 pb-1">
              <span className="text-[11px] font-extrabold text-slate-700">
                Weekly Progress: {completedTasksCount} / {WEEKLY_OPERATIONS_TASKS.length} Completed
              </span>
              <div className="w-24 h-2 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${
                    allWeeklyTasksComplete ? 'bg-emerald-500' : 'bg-blue-600'
                  }`}
                  style={{
                    width: `${(completedTasksCount / WEEKLY_OPERATIONS_TASKS.length) * 100}%`,
                  }}
                />
              </div>
            </div>

            {WEEKLY_OPERATIONS_TASKS.map((item) => {
              const isDone = Boolean(checklistState.completedDays[item.key]);
              const isToday = item.key === todayKey;

              return (
                <label
                  key={item.key}
                  className={`flex items-start gap-2.5 p-2.5 rounded-xl border transition-all cursor-pointer select-none ${
                    isDone
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : isToday
                      ? 'bg-blue-50/90 border-blue-300 text-slate-900 shadow-xs'
                      : 'bg-white border-slate-200/80 hover:border-slate-300 text-slate-800'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isDone}
                    onChange={() => handleToggleDay(item.key)}
                    aria-label={`Mark ${item.dayLabel} task as done`}
                    className="mt-0.5 w-4 h-4 rounded accent-emerald-600 cursor-pointer shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className={`text-[10px] font-black uppercase tracking-wider ${
                          isDone
                            ? 'text-emerald-700'
                            : isToday
                            ? 'text-blue-700'
                            : 'text-slate-500'
                        }`}
                      >
                        {item.dayLabel} ({item.swDayLabel})
                      </span>
                      {isToday && (
                        <span className="text-[9px] font-black uppercase px-1.5 py-0.2 rounded bg-blue-600 text-white">
                          Today
                        </span>
                      )}
                      {isDone && (
                        <span className="text-[9px] font-black uppercase px-1.5 py-0.2 rounded bg-emerald-600 text-white">
                          Done
                        </span>
                      )}
                    </div>
                    <p
                      className={`text-xs font-semibold leading-snug mt-0.5 ${
                        isDone ? 'line-through text-emerald-800/80' : 'text-slate-700'
                      }`}
                    >
                      {item.task}
                    </p>
                  </div>
                </label>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
