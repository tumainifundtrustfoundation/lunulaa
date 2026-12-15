import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeContentAndSeoHealth,
  getCurrentMondayKey,
  getTodayOperationDayKey,
  loadWeeklyChecklistState,
  toggleWeeklyTask,
  WEEKLY_CHECKLIST_STORAGE_KEY,
} from './adminOperationsAlerts';
import { DocumentMetadata, EducationalResource } from '../types';

function makeMockStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, val: string) => {
      map.set(key, val);
    },
  };
}

function makeDoc(overrides: Partial<DocumentMetadata>): DocumentMetadata {
  return {
    id: 'doc-1',
    title: 'Sample Document',
    description: 'A'.repeat(120),
    category: 'Notes',
    tags: [],
    fileId: 'file-1',
    driveUrl: 'https://example.com/file.pdf',
    uploadedBy: 'admin-1',
    uploadedByName: 'Admin',
    createdAt: Date.now(),
    views: 0,
    status: 'approved',
    ...overrides,
  };
}

function makeResource(overrides: Partial<EducationalResource>): EducationalResource {
  return {
    id: 'res-1',
    title: 'Sample Resource',
    description: 'B'.repeat(130),
    url: 'https://necta.go.tz',
    category: 'Official Portal',
    isVerified: true,
    clicksCount: 0,
    recommendationsCount: 0,
    recommendedByUsers: [],
    createdAt: Date.now(),
    createdBy: 'admin-1',
    createdByName: 'Admin',
    ...overrides,
  };
}

test('analyzeContentAndSeoHealth flags missing descriptions, short descriptions (<100 chars), and missing PDF URLs', () => {
  const now = new Date('2026-12-15T12:00:00Z').getTime();
  const oneDayAgo = now - 24 * 60 * 60 * 1000;

  const docs: DocumentMetadata[] = [
    makeDoc({
      id: 'exam-missing-desc',
      title: 'NECTA Physics Form 4 2024',
      type: 'NECTA',
      category: 'NECTA',
      description: '',
      createdAt: oneDayAgo,
    }),
    makeDoc({
      id: 'exam-short-desc',
      title: 'Mock Chemistry Form 4 2025',
      type: 'Mock',
      category: 'Mock Exams',
      description: 'Short description under 100 chars.',
      createdAt: oneDayAgo - 1000,
    }),
    makeDoc({
      id: 'exam-missing-url',
      title: 'NECTA Biology Form 6 2024',
      type: 'NECTA',
      category: 'NECTA',
      description: 'X'.repeat(150),
      driveUrl: '',
      downloadUrl: '',
      storagePath: '',
      createdAt: oneDayAgo - 2000,
    }),
    makeDoc({
      id: 'exam-healthy',
      title: 'NECTA Mathematics Form 4 2025',
      type: 'NECTA',
      category: 'NECTA',
      description: 'M'.repeat(160),
      driveUrl: 'https://example.com/math.pdf',
      createdAt: oneDayAgo,
    }),
    makeDoc({
      id: 'doc-rejected-ignored',
      title: 'Rejected Exam',
      type: 'NECTA',
      description: '',
      status: 'rejected',
      createdAt: now,
    }),
  ];

  const resources: EducationalResource[] = [
    makeResource({
      id: 'res-short',
      title: 'TIE Library',
      description: 'Too short',
      url: '',
    }),
  ];

  const report = analyzeContentAndSeoHealth(docs, resources, now);

  assert.equal(report.totalCheckedExams, 4);
  assert.equal(report.examsMissingDescCount, 1);
  assert.equal(report.examsShortDescCount, 1);
  assert.equal(report.examsMissingOrShortDescCount, 2);
  assert.equal(report.examsMissingUrlCount, 1);
  assert.equal(report.examIssues.length, 3);
  assert.equal(report.otherIssues.length, 1);
  assert.equal(report.resourcesMissingOrShortDescCount, 1);
  assert.equal(report.resourcesMissingUrlCount, 1);
  assert.equal(report.needsFreshExamUpload, false);
  assert.equal(report.daysSinceLastExamUpload, 1);
});

test('analyzeContentAndSeoHealth triggers 3+ day upload reminder when latest exam is older than 3 days', () => {
  const now = new Date('2026-12-15T12:00:00Z').getTime();
  const fourDaysAgo = now - 4 * 24 * 60 * 60 * 1000;

  const docs: DocumentMetadata[] = [
    makeDoc({
      id: 'old-exam',
      title: 'NECTA Geography Form 4 2023',
      type: 'NECTA',
      category: 'NECTA',
      createdAt: fourDaysAgo,
    }),
  ];

  const report = analyzeContentAndSeoHealth(docs, [], now);
  assert.equal(report.needsFreshExamUpload, true);
  assert.equal(report.daysSinceLastExamUpload, 4);

  const emptyReport = analyzeContentAndSeoHealth([], [], now);
  assert.equal(emptyReport.needsFreshExamUpload, true);
  assert.equal(emptyReport.daysSinceLastExamUpload, null);
});

test('weekly operations checklist detects current weekday and auto-resets every Monday', () => {
  const tuesday = new Date(2026, 11, 15, 10, 0, 0); // Dec 15, 2026 is Tuesday
  const sunday = new Date(2026, 11, 20, 10, 0, 0); // Dec 20, 2026 is Sunday (same week)
  const nextMonday = new Date(2026, 11, 21, 9, 0, 0); // Dec 21, 2026 is next Monday

  assert.equal(getCurrentMondayKey(tuesday), '2026-12-14');
  assert.equal(getCurrentMondayKey(sunday), '2026-12-14');
  assert.equal(getCurrentMondayKey(nextMonday), '2026-12-21');

  assert.equal(getTodayOperationDayKey(tuesday), 'tuesday');
  assert.equal(getTodayOperationDayKey(sunday), null);
  assert.equal(getTodayOperationDayKey(nextMonday), 'monday');

  const storage = makeMockStorage();
  let state = loadWeeklyChecklistState(storage, tuesday);
  assert.equal(state.weekStart, '2026-12-14');
  assert.equal(state.completedDays.tuesday, false);

  state = toggleWeeklyTask(state, 'tuesday', tuesday);
  storage.setItem(WEEKLY_CHECKLIST_STORAGE_KEY, JSON.stringify(state));

  // Same week (Sunday): completion status persists
  const sundayLoaded = loadWeeklyChecklistState(storage, sunday);
  assert.equal(sundayLoaded.completedDays.tuesday, true);

  // New week (Monday): automatically resets
  const mondayLoaded = loadWeeklyChecklistState(storage, nextMonday);
  assert.equal(mondayLoaded.weekStart, '2026-12-21');
  assert.equal(mondayLoaded.completedDays.tuesday, false);
  assert.equal(mondayLoaded.completedDays.monday, false);
});
