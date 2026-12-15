import { DocumentMetadata, EducationalResource } from '../types';
import { extractPlainText } from './richText';

export type WeeklyDayKey = 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday';

export interface WeeklyOperationTask {
  key: WeeklyDayKey;
  dayIndex: number; // 1 = Monday ... 5 = Friday
  dayLabel: string;
  swDayLabel: string;
  task: string;
  category: string;
}

export const WEEKLY_OPERATIONS_TASKS: WeeklyOperationTask[] = [
  {
    key: 'monday',
    dayIndex: 1,
    dayLabel: 'Monday',
    swDayLabel: 'Jumatatu',
    task: 'Upload 3–5 new NECTA or Mock exams with clear titles and 150+ word descriptions.',
    category: 'Content & SEO',
  },
  {
    key: 'tuesday',
    dayIndex: 2,
    dayLabel: 'Tuesday',
    swDayLabel: 'Jumanne',
    task: 'Open Google Search Console and request indexing for newly uploaded exam URLs.',
    category: 'Search Indexing',
  },
  {
    key: 'wednesday',
    dayIndex: 3,
    dayLabel: 'Wednesday',
    swDayLabel: 'Jumatano',
    task: 'Share new exam links on WhatsApp groups, Facebook, and Instagram.',
    category: 'Social Distribution',
  },
  {
    key: 'thursday',
    dayIndex: 4,
    dayLabel: 'Thursday',
    swDayLabel: 'Alhamisi',
    task: 'Test PDF download buttons on mobile (Incognito mode) and check ad placements.',
    category: 'QA & Monetization',
  },
  {
    key: 'friday',
    dayIndex: 5,
    dayLabel: 'Friday',
    swDayLabel: 'Ijumaa',
    task: 'Review Google Search Console (Clicks, Impressions, Position) and ad revenue.',
    category: 'Analytics & Revenue',
  },
];

export const WEEKLY_CHECKLIST_STORAGE_KEY = 'lupanulla_admin_weekly_ops_v1';
export const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;
export const MIN_SEO_DESCRIPTION_LENGTH = 100;

export interface WeeklyChecklistState {
  weekStart: string; // YYYY-MM-DD (Monday of the week)
  completedDays: Record<WeeklyDayKey, boolean>;
  updatedAt: number;
}

export type ContentIssueKind = 'missing_description' | 'short_description' | 'missing_url';

export interface ContentHealthItem {
  id: string;
  title: string;
  itemType: 'exam' | 'document' | 'resource';
  issues: ContentIssueKind[];
  descriptionLength: number;
  missingUrl: boolean;
  createdAt?: number;
  document?: DocumentMetadata;
  resource?: EducationalResource;
}

export interface ContentAndSeoHealthReport {
  totalCheckedExams: number;
  totalCheckedDocuments: number;
  totalCheckedResources: number;
  examIssues: ContentHealthItem[];
  otherIssues: ContentHealthItem[];
  allIssues: ContentHealthItem[];
  examsMissingOrShortDescCount: number;
  examsMissingDescCount: number;
  examsShortDescCount: number;
  examsMissingUrlCount: number;
  resourcesMissingOrShortDescCount: number;
  resourcesMissingUrlCount: number;
  latestExamCreatedAt: number | null;
  daysSinceLastExamUpload: number | null;
  needsFreshExamUpload: boolean;
}

export function isExamDocument(docItem: Partial<DocumentMetadata>): boolean {
  const combinedMeta = `${docItem.type || ''} ${docItem.category || ''} ${docItem.resourceType || ''} ${docItem.documentType || ''} ${docItem.examinationType || ''} ${(docItem.tags || []).join(' ')}`.toLowerCase();
  return (
    combinedMeta.includes('necta') ||
    combinedMeta.includes('past paper') ||
    combinedMeta.includes('mock') ||
    combinedMeta.includes('terminal') ||
    combinedMeta.includes('exam') ||
    combinedMeta.includes('mtihani') ||
    combinedMeta.includes('marking') ||
    combinedMeta.includes('majaribio') ||
    combinedMeta.includes('psle') ||
    combinedMeta.includes('ftsee') ||
    combinedMeta.includes('csee') ||
    combinedMeta.includes('acsee') ||
    combinedMeta.includes('ftna')
  );
}

function resolveDocumentPlainDescription(docItem: DocumentMetadata): string {
  const raw = (docItem.description || '').trim();
  const fromRaw = extractPlainText(raw);
  if (fromRaw) return fromRaw;
  if (docItem.descriptionHtml) {
    return extractPlainText(docItem.descriptionHtml);
  }
  return '';
}

function resolveResourcePlainDescription(resource: EducationalResource): string {
  const raw = (resource.description || '').trim();
  const fromRaw = extractPlainText(raw);
  if (fromRaw) return fromRaw;
  if (resource.descriptionHtml) {
    return extractPlainText(resource.descriptionHtml);
  }
  return '';
}

function hasValidDocumentUrl(docItem: DocumentMetadata): boolean {
  const driveUrl = (docItem.driveUrl || '').trim();
  const downloadUrl = (docItem.downloadUrl || '').trim();
  const storagePath = (docItem.storagePath || '').trim();
  return Boolean(driveUrl || downloadUrl || storagePath);
}

export function analyzeContentAndSeoHealth(
  docs: DocumentMetadata[],
  resources: EducationalResource[],
  nowMs: number = Date.now()
): ContentAndSeoHealthReport {
  const activeDocs = (docs || []).filter((d) => d && d.status !== 'rejected');
  const activeResources = (resources || []).filter(Boolean);

  const examIssues: ContentHealthItem[] = [];
  const otherIssues: ContentHealthItem[] = [];

  let totalCheckedExams = 0;
  let totalCheckedDocuments = 0;
  let examsMissingDescCount = 0;
  let examsShortDescCount = 0;
  let examsMissingUrlCount = 0;
  let resourcesMissingOrShortDescCount = 0;
  let resourcesMissingUrlCount = 0;
  let latestExamCreatedAt: number | null = null;

  for (const docItem of activeDocs) {
    const isExam = isExamDocument(docItem);
    if (isExam) {
      totalCheckedExams += 1;
      const docTs = Number(docItem.createdAt || docItem.updatedAt || 0);
      if (docTs > 0 && (latestExamCreatedAt === null || docTs > latestExamCreatedAt)) {
        latestExamCreatedAt = docTs;
      }
    } else {
      totalCheckedDocuments += 1;
    }

    const plainDesc = resolveDocumentPlainDescription(docItem);
    const descLen = plainDesc.length;
    const missingUrl = !hasValidDocumentUrl(docItem);

    const issues: ContentIssueKind[] = [];
    if (descLen === 0) {
      issues.push('missing_description');
    } else if (descLen < MIN_SEO_DESCRIPTION_LENGTH) {
      issues.push('short_description');
    }
    if (missingUrl) {
      issues.push('missing_url');
    }

    if (issues.length > 0) {
      const item: ContentHealthItem = {
        id: docItem.id,
        title: docItem.title || 'Untitled Document',
        itemType: isExam ? 'exam' : 'document',
        issues,
        descriptionLength: descLen,
        missingUrl,
        createdAt: docItem.createdAt,
        document: docItem,
      };
      if (isExam) {
        examIssues.push(item);
        if (descLen === 0) examsMissingDescCount += 1;
        else if (descLen < MIN_SEO_DESCRIPTION_LENGTH) examsShortDescCount += 1;
        if (missingUrl) examsMissingUrlCount += 1;
      } else {
        otherIssues.push(item);
        if (descLen < MIN_SEO_DESCRIPTION_LENGTH) resourcesMissingOrShortDescCount += 1;
        if (missingUrl) resourcesMissingUrlCount += 1;
      }
    }
  }

  for (const res of activeResources) {
    const plainDesc = resolveResourcePlainDescription(res);
    const descLen = plainDesc.length;
    const missingUrl = !(res.url || '').trim();

    const issues: ContentIssueKind[] = [];
    if (descLen === 0) {
      issues.push('missing_description');
    } else if (descLen < MIN_SEO_DESCRIPTION_LENGTH) {
      issues.push('short_description');
    }
    if (missingUrl) {
      issues.push('missing_url');
    }

    if (issues.length > 0) {
      otherIssues.push({
        id: res.id,
        title: res.title || 'Untitled Resource',
        itemType: 'resource',
        issues,
        descriptionLength: descLen,
        missingUrl,
        createdAt: res.createdAt,
        resource: res,
      });
      if (descLen < MIN_SEO_DESCRIPTION_LENGTH) resourcesMissingOrShortDescCount += 1;
      if (missingUrl) resourcesMissingUrlCount += 1;
    }
  }

  const daysSinceLastExamUpload =
    latestExamCreatedAt !== null
      ? Math.max(0, Math.floor((nowMs - latestExamCreatedAt) / (24 * 60 * 60 * 1000)))
      : null;

  const needsFreshExamUpload =
    latestExamCreatedAt === null || nowMs - latestExamCreatedAt >= THREE_DAYS_MS;

  return {
    totalCheckedExams,
    totalCheckedDocuments,
    totalCheckedResources: activeResources.length,
    examIssues,
    otherIssues,
    allIssues: [...examIssues, ...otherIssues],
    examsMissingOrShortDescCount: examsMissingDescCount + examsShortDescCount,
    examsMissingDescCount,
    examsShortDescCount,
    examsMissingUrlCount,
    resourcesMissingOrShortDescCount,
    resourcesMissingUrlCount,
    latestExamCreatedAt,
    daysSinceLastExamUpload,
    needsFreshExamUpload,
  };
}

/**
 * Returns local calendar date string YYYY-MM-DD for the Monday of the week containing `now`.
 */
export function getCurrentMondayKey(now: Date = new Date()): string {
  const local = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const day = local.getDay(); // 0 (Sun) .. 6 (Sat)
  const diffToMonday = day === 0 ? -6 : 1 - day;
  local.setDate(local.getDate() + diffToMonday);
  const year = local.getFullYear();
  const month = String(local.getMonth() + 1).padStart(2, '0');
  const date = String(local.getDate()).padStart(2, '0');
  return `${year}-${month}-${date}`;
}

export function getTodayOperationDayKey(now: Date = new Date()): WeeklyDayKey | null {
  const day = now.getDay();
  const match = WEEKLY_OPERATIONS_TASKS.find((t) => t.dayIndex === day);
  return match ? match.key : null;
}

export function createEmptyWeeklyChecklistState(now: Date = new Date()): WeeklyChecklistState {
  return {
    weekStart: getCurrentMondayKey(now),
    completedDays: {
      monday: false,
      tuesday: false,
      wednesday: false,
      thursday: false,
      friday: false,
    },
    updatedAt: now.getTime(),
  };
}

export function loadWeeklyChecklistState(
  storage: Pick<Storage, 'getItem' | 'setItem'> | null = typeof window !== 'undefined' ? window.localStorage : null,
  now: Date = new Date()
): WeeklyChecklistState {
  const currentMonday = getCurrentMondayKey(now);
  if (!storage) {
    return createEmptyWeeklyChecklistState(now);
  }
  try {
    const raw = storage.getItem(WEEKLY_CHECKLIST_STORAGE_KEY);
    if (!raw) {
      const fresh = createEmptyWeeklyChecklistState(now);
      storage.setItem(WEEKLY_CHECKLIST_STORAGE_KEY, JSON.stringify(fresh));
      return fresh;
    }
    const parsed = JSON.parse(raw) as Partial<WeeklyChecklistState>;
    if (!parsed || parsed.weekStart !== currentMonday || !parsed.completedDays) {
      // Automatic weekly reset every Monday
      const resetState = createEmptyWeeklyChecklistState(now);
      storage.setItem(WEEKLY_CHECKLIST_STORAGE_KEY, JSON.stringify(resetState));
      return resetState;
    }
    return {
      weekStart: currentMonday,
      completedDays: {
        monday: Boolean(parsed.completedDays.monday),
        tuesday: Boolean(parsed.completedDays.tuesday),
        wednesday: Boolean(parsed.completedDays.wednesday),
        thursday: Boolean(parsed.completedDays.thursday),
        friday: Boolean(parsed.completedDays.friday),
      },
      updatedAt: Number(parsed.updatedAt) || now.getTime(),
    };
  } catch {
    return createEmptyWeeklyChecklistState(now);
  }
}

export function saveWeeklyChecklistState(
  state: WeeklyChecklistState,
  storage: Pick<Storage, 'setItem'> | null = typeof window !== 'undefined' ? window.localStorage : null
): void {
  if (!storage) return;
  try {
    storage.setItem(WEEKLY_CHECKLIST_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export function toggleWeeklyTask(
  currentState: WeeklyChecklistState,
  dayKey: WeeklyDayKey,
  now: Date = new Date()
): WeeklyChecklistState {
  const currentMonday = getCurrentMondayKey(now);
  const baseState =
    currentState.weekStart === currentMonday
      ? currentState
      : createEmptyWeeklyChecklistState(now);

  return {
    weekStart: currentMonday,
    completedDays: {
      ...baseState.completedDays,
      [dayKey]: !baseState.completedDays[dayKey],
    },
    updatedAt: now.getTime(),
  };
}
