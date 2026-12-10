import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PORTAL_RESOURCES,
  PORTAL_NEWS_UPDATES,
  EDUCATION_CATEGORIES,
  RESOURCE_TYPES,
  PortalResource,
} from '../data/educationPortalData';
import { filterPortalResources, generateStudyTimetable } from './portalSearch';

const TEST_FIXTURE_RESOURCES: PortalResource[] = [
  {
    id: 'fixture-csee-math-2025',
    title: 'NECTA Basic Mathematics Form IV 2025 Past Paper',
    subject: 'Basic Mathematics',
    educationLevel: 'Secondary Education (O-Level)',
    categorySlug: 'secondary',
    classOrForm: 'Form IV',
    school: 'NECTA Tanzania',
    year: 2025,
    region: 'National (NECTA)',
    examinationType: 'CSEE',
    resourceType: 'NECTA Past Papers',
    uploadDate: '2025-11-10',
    fileSize: '1.2 MB PDF',
    downloads: 0,
    summary: 'Verified Form IV mathematics past examination paper.',
    previewSections: [],
  },
  {
    id: 'fixture-mock-chem-2025',
    title: 'Kilimanjaro Regional Mock Chemistry Paper 1',
    subject: 'Chemistry',
    educationLevel: 'Secondary Education (O-Level)',
    categorySlug: 'secondary',
    classOrForm: 'Form IV',
    school: 'Kilimanjaro Regional Education Office',
    year: 2025,
    region: 'Kilimanjaro',
    examinationType: 'Regional Mock',
    resourceType: 'Regional Mock Examinations',
    uploadDate: '2025-08-18',
    fileSize: '950 KB PDF',
    downloads: 0,
    summary: 'Regional mock chemistry examination paper.',
    previewSections: [],
  },
  {
    id: 'fixture-ilboru-notes',
    title: 'Ilboru Secondary Physics Mechanics Study Notes',
    subject: 'Physics',
    educationLevel: 'Advanced Level (A-Level)',
    categorySlug: 'advanced',
    classOrForm: 'Form V',
    school: 'Ilboru Secondary School',
    year: 2025,
    region: 'Arusha',
    examinationType: 'General Study',
    resourceType: 'Study Notes',
    uploadDate: '2025-05-02',
    fileSize: '2.4 MB PDF',
    downloads: 0,
    summary: 'Form V mechanics study notes.',
    previewSections: [],
  },
];

test('production portal starts clean with zero hardcoded fake resources or news and all 8 categories / 13 resource types', () => {
  assert.equal(EDUCATION_CATEGORIES.length, 8);
  assert.equal(RESOURCE_TYPES.length, 13);
  assert.equal(PORTAL_RESOURCES.length, 0);
  assert.equal(PORTAL_NEWS_UPDATES.length, 0);

  for (const cat of EDUCATION_CATEGORIES) {
    assert.equal(cat.resourceCount, 0, `Category ${cat.slug} should start at 0 before live Firestore counts load`);
  }
});

test('filterPortalResources filters accurately by multi-token query, region, year, and class', () => {
  const math2025 = filterPortalResources(TEST_FIXTURE_RESOURCES, {
    query: 'Mathematics 2025',
    classOrForm: 'Form IV',
  });
  assert.equal(math2025.length, 1);
  assert.equal(math2025[0].id, 'fixture-csee-math-2025');

  const kilimanjaroMocks = filterPortalResources(TEST_FIXTURE_RESOURCES, {
    region: 'Kilimanjaro',
    resourceType: 'Regional Mock Examinations',
  });
  assert.equal(kilimanjaroMocks.length, 1);
  assert.equal(kilimanjaroMocks[0].subject, 'Chemistry');

  const schoolSearch = filterPortalResources(TEST_FIXTURE_RESOURCES, {
    query: 'Ilboru',
  });
  assert.equal(schoolSearch.length, 1);
  assert.equal(schoolSearch[0].classOrForm, 'Form V');
});

test('generateStudyTimetable creates balanced schedule giving priority subjects higher frequency', () => {
  const sessions = generateStudyTimetable({
    level: 'Form IV (O-Level)',
    subjects: ['Basic Mathematics', 'Physics', 'Chemistry', 'Biology'],
    prioritySubjects: ['Physics'],
    hoursPerDay: 3,
    startHour: 16,
    includeWeekend: false,
  });

  // 5 weekdays * 3 hours/day = 15 sessions
  assert.equal(sessions.length, 15);
  assert.equal(sessions[0].timeSlot, '16:00 – 16:50');

  const physicsCount = sessions.filter((s) => s.subject === 'Physics').length;
  const biologyCount = sessions.filter((s) => s.subject === 'Biology').length;
  assert.ok(physicsCount > biologyCount, 'Priority subject should appear more frequently than non-priority subjects');
});

test('generateStudyTimetable returns empty array when no subjects are provided', () => {
  const sessions = generateStudyTimetable({
    level: 'Form IV',
    subjects: [],
    prioritySubjects: [],
    hoursPerDay: 2,
    startHour: 17,
    includeWeekend: true,
  });
  assert.deepEqual(sessions, []);
});
