import assert from 'node:assert/strict';
import {
  DEFAULT_BOOK_COVER_URL,
  autoDetectBooksColumnMapping,
  buildBooksSampleCsvTemplate,
  extractBookDriveFileId,
  makeBookFirestoreDocId,
  normalizeResourceUrl,
  normalizeTitleForComparison,
  parseAndValidateBooksDataset,
  parseBooksCsv,
  serializeBooksErrorReportCsv,
  suggestSubjectFromText,
} from './booksCsvImporter';

const defaults = {
  defaultSourceType: 'auto' as const,
  defaultCategorySlug: 'secondary' as const,
  defaultClassOrForm: 'Form IV (CSEE)',
  defaultResourceType: 'Textbooks' as const,
  defaultExaminationType: 'Curriculum / Non-Exam',
  defaultRegion: 'National (NECTA)',
  defaultAcademicYear: undefined,
  defaultPublisher: 'TIE Tanzania',
  defaultThumbnailUrl: DEFAULT_BOOK_COVER_URL,
  defaultStatus: 'pending' as const,
};

// 1. Sample template round-trip check
const templateParsed = parseBooksCsv(buildBooksSampleCsvTemplate());
assert.equal(templateParsed.rows.length, 2);
const templateMapping = autoDetectBooksColumnMapping(templateParsed.headers);
assert.equal(templateMapping.title, 'title');
assert.equal(templateMapping.fileSourceType, 'file_source');
assert.equal(templateMapping.driveFileId, 'drive_file_id');
assert.equal(templateMapping.resourceUrl, 'resource_url');
assert.equal(templateMapping.subject, 'subject');
assert.equal(templateMapping.academicYear, 'academic_year');
assert.equal(templateMapping.searchTags, 'search_tags');
assert.equal(templateMapping.learningInstructions, 'learning_instructions');

// 2. Drive ID extraction across URL variants
assert.equal(
  extractBookDriveFileId('', 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWx/view?usp=sharing'),
  '1AbCdEfGhIjKlMnOpQrStUvWx'
);
assert.equal(
  extractBookDriveFileId('', 'https://drive.google.com/open?id=1AbCdEfGhIjKlMnOpQrStUvWx'),
  '1AbCdEfGhIjKlMnOpQrStUvWx'
);
assert.equal(
  extractBookDriveFileId('1AbCdEfGhIjKlMnOpQrStUvWx', ''),
  '1AbCdEfGhIjKlMnOpQrStUvWx'
);

// 3. Mixed sources, validation rules, duplicates, and manual title review flags
const mixedCsv = [
  'title,file_source,drive_file_id,resource_url,education_level,class_or_form,subject,resource_category,academic_year,search_tags,resource_description,learning_instructions',
  '"Physics Form 4 Book",Google Drive,1DriveBook00000000000001,https://drive.google.com/file/d/1DriveBook00000000000001/view,Secondary Education,Form IV (CSEE),Physics,Textbooks,2025,"physics, o-level, tie","Core textbook","Read chapter by chapter"',
  '"Biology Form 2 Book",Vercel Blob,,https://abc.public.blob.vercel-storage.com/bio-f2.pdf,Secondary Education,Form II (FTNA),Biology,Textbooks,2024,"biology, ftna","Blob hosted book","Complete exercises"',
  '"Chemistry Direct Guide",Direct PDF URL,,https://school.example.tz/chem-guide.pdf,Advanced Level,Form VI (ACSEE),Chemistry,Reference Materials,2025,"chemistry, acsee","Direct PDF guide","Use for lab prep"',
  '"Duplicate Drive Row",Google Drive,1DriveBook00000000000001,https://drive.google.com/file/d/1DriveBook00000000000001/preview,Secondary Education,Form IV (CSEE),Physics,Textbooks,2025,"dup","Dup","Dup"',
  '"Duplicate Blob URL Row",Vercel Blob,,https://abc.public.blob.vercel-storage.com/bio-f2.pdf,Secondary Education,Form II (FTNA),Biology,Textbooks,2024,"dup","Dup","Dup"',
  '"Physics Form 4 Book",Google Drive,1DriveBook00000000000099,https://drive.google.com/file/d/1DriveBook00000000000099/view,Secondary Education,Form IV (CSEE),Physics,Textbooks,2025,"review","Different Drive ID, same title","Review me"',
  '"Missing Year Book",Direct PDF URL,,https://school.example.tz/no-year.pdf,Primary Education,Standard VII (PSLE),Mathematics,Textbooks,,"math","No year","Read"',
  '"Placeholder Book",Direct PDF URL,,https://example.com/fake.pdf,Primary Education,Standard VII (PSLE),English,Textbooks,2025,"fake","Bad URL","Skip"',
  '"Existing DB Drive Match",Google Drive,1ExistingRandomUploadId123,https://drive.google.com/file/d/1ExistingRandomUploadId123/view,Secondary Education,Form IV (CSEE),History,Textbooks,2023,"history","Matches manual upload","Skip"',
].join('\n');

const parsed = parseBooksCsv(mixedCsv);
const mapping = autoDetectBooksColumnMapping(parsed.headers);

const existingIndex = {
  existingDocIds: new Set(['manual_random_doc_abc']),
  driveIdToDoc: new Map([
    ['1ExistingRandomUploadId123', { id: 'manual_random_doc_abc', title: 'Manual History Book' }],
  ]),
  normalizedUrlToDoc: new Map(),
  normalizedTitleToDoc: new Map([
    [normalizeTitleForComparison('Chemistry Direct Guide'), { id: 'manual_chem_1', title: 'Chemistry Direct Guide' }],
  ]),
};

const result = parseAndValidateBooksDataset({
  headers: parsed.headers,
  rows: parsed.rows,
  mapping,
  defaults,
  adminUid: 'admin-uid-1',
  adminName: 'Admin Tester',
  batchId: 'books_test_1',
  existingIndex,
});

assert.equal(result.summary.total, 9);
assert.equal(result.summary.invalid, 2);
assert.equal(result.summary.csvDuplicates, 2);
assert.equal(result.summary.dbDuplicates, 1);
assert.equal(result.summary.hardDuplicates, 3);
assert.equal(result.summary.possibleTitleDuplicates, 2);
assert.equal(result.summary.validReady, 4);
assert.equal(result.summary.bySource.google_drive, 4);
assert.equal(result.summary.bySource.vercel_blob, 2);
assert.equal(result.summary.bySource.direct_pdf, 3);

// Validate payload shape & default book cover fallback
const firstPayload = result.rows[0].documentPayload!;
assert.equal(firstPayload.id, makeBookFirestoreDocId('google_drive', '1DriveBook00000000000001', ''));
assert.equal(firstPayload.uploadedBy, 'admin-uid-1');
assert.equal(firstPayload.views, 0);
assert.equal(firstPayload.downloadsCount, 0);
assert.equal(firstPayload.documentType, 'Books');
assert.equal(firstPayload.resourceType, 'Textbooks');
assert.equal(firstPayload.year, 2025);
assert.equal(firstPayload.thumbnailUrl, DEFAULT_BOOK_COVER_URL);
assert.equal(firstPayload.driveFileId, '1DriveBook00000000000001');
assert.ok(firstPayload.driveUrl.includes('/preview'));
assert.ok(firstPayload.downloadUrl?.includes('/view?usp=sharing'));
assert.ok(firstPayload.tags.includes('O-Level'));
assert.ok(firstPayload.tags.includes('csee'));
assert.ok(firstPayload.tags.length <= 20);
assert.equal(firstPayload.learningInstructions, 'Read chapter by chapter');
assert.ok(firstPayload.descriptionHtml?.includes('Learning Instructions'));

const blobRow = result.rows[1];
assert.equal(blobRow.sourceType, 'vercel_blob');
assert.ok(blobRow.candidateDocId.startsWith('bookblob_'));
assert.equal(blobRow.normalizedUrl, normalizeResourceUrl('https://abc.public.blob.vercel-storage.com/bio-f2.pdf'));

// 4. Bulk 154 Google Drive PDF records check
const bulkLines = [
  'title,file_source,drive_file_id,resource_url,education_level,class_or_form,subject,resource_category,academic_year,search_tags,resource_description,learning_instructions',
];
for (let i = 1; i <= 154; i += 1) {
  const driveId = `1BookDriveRecordId_${String(i).padStart(6, '0')}`;
  bulkLines.push(
    `"Book Resource #${i}",Google Drive,${driveId},https://drive.google.com/file/d/${driveId}/view,Secondary Education,Form IV (CSEE),Physics,Textbooks,2025,"book, tie, physics","Description ${i}","Study guide ${i}"`
  );
}
const bulkParsed = parseBooksCsv(bulkLines.join('\n'));
const bulkResult = parseAndValidateBooksDataset({
  headers: bulkParsed.headers,
  rows: bulkParsed.rows,
  mapping: autoDetectBooksColumnMapping(bulkParsed.headers),
  defaults,
  adminUid: 'admin-uid-1',
  adminName: 'Admin Tester',
  batchId: 'books_bulk_154',
});
assert.equal(bulkResult.summary.total, 154);
assert.equal(bulkResult.summary.validReady, 154);
assert.equal(bulkResult.summary.invalid, 0);
assert.equal(bulkResult.summary.hardDuplicates, 0);
assert.equal(bulkResult.summary.bySource.google_drive, 154);
assert.equal(bulkResult.rows[0].documentPayload?.thumbnailUrl, DEFAULT_BOOK_COVER_URL);

// 5. Error report CSV serialization & formula injection protection
const errorCsv = serializeBooksErrorReportCsv([
  {
    rowNumber: 8,
    title: '=HYPERLINK("https://evil.example","Click")',
    sourceType: 'Direct PDF URL',
    driveFileId: '',
    url: 'https://school.example.tz/no-year.pdf',
    outcome: 'invalid',
    reason: '+SUM(A1:A2) Academic Year is required.',
  },
]);
assert.ok(errorCsv.includes('Row Number,Outcome,Title'));
assert.ok(errorCsv.includes(`"'=HYPERLINK(""https://evil.example"",""Click"")"`));
assert.ok(errorCsv.includes("'+SUM(A1:A2)"));
assert.ok(errorCsv.includes('\n8,invalid,'));

// 6. Non-Google URL with ?id= or /d/ must NOT be misclassified as Google Drive
assert.equal(extractBookDriveFileId('', 'https://library.ac.tz/download.php?id=book2025001'), null);
assert.equal(extractBookDriveFileId('', 'https://cdn.school.tz/d/chemistry-notes.pdf'), null);
assert.equal(extractBookDriveFileId('', 'https://drive.google.com/drive/folders/1FolderIdAbCdEfGhIjK'), null);
assert.equal(
  normalizeResourceUrl('https://WWW.school.tz/book.pdf?utm_source=wa&b=2&a=1#page=3'),
  'https://school.tz/book.pdf?a=1&b=2'
);

// 7. Generic "id" column must NOT falsely map to driveFileId
const genericHeaders = ['id', 'title', 'resource_url', 'subject', 'academic_year'];
const genericMapping = autoDetectBooksColumnMapping(genericHeaders);
assert.equal(genericMapping.driveFileId, undefined);
assert.equal(genericMapping.title, 'title');

// 8. Reject Drive folders, credentials in URLs, javascript: links, and safely bound long descriptions
const longDesc = 'A & B <tag> '.repeat(900); // > 10k chars with special HTML characters
const edgeCsv = [
  'title,file_source,drive_file_id,resource_url,education_level,class_or_form,subject,resource_category,academic_year,resource_description,thumbnail_url',
  `"Non-Drive With ID Query",Direct PDF URL,,https://library.ac.tz/download.php?id=book2025001,Secondary Education,Form IV (CSEE),Geography,Textbooks,2025,"Valid direct PDF",""`,
  `"Drive Folder Should Fail",Google Drive,,https://drive.google.com/drive/folders/1FolderIdAbCdEfGhIjK,Secondary Education,Form IV (CSEE),Geography,Textbooks,2025,"Folder",""`,
  `"Creds URL Should Fail",Direct PDF URL,,https://admin:secret@school.tz/book.pdf,Secondary Education,Form IV (CSEE),Geography,Textbooks,2025,"Creds",""`,
  `"JS URL Should Fail",Direct PDF URL,,javascript:alert(1),Secondary Education,Form IV (CSEE),Geography,Textbooks,2025,"XSS",""`,
  `"Long Desc Safe HTML",Direct PDF URL,,https://school.tz/long-book.pdf,Secondary Education,Form IV (CSEE),History,Marking Schemes,2025,"${longDesc}","javascript:alert(2)"`,
].join('\n');
const edgeParsed = parseBooksCsv(edgeCsv);
const edgeResult = parseAndValidateBooksDataset({
  headers: edgeParsed.headers,
  rows: edgeParsed.rows,
  mapping: autoDetectBooksColumnMapping(edgeParsed.headers),
  defaults,
  adminUid: 'admin-uid-1',
  adminName: 'Admin Tester',
  batchId: 'books_edge_1',
});

assert.equal(edgeResult.rows[0].isValid, true);
assert.equal(edgeResult.rows[0].sourceType, 'direct_pdf');
assert.equal(edgeResult.rows[0].driveFileId, null);
assert.equal(edgeResult.rows[0].documentPayload?.driveUrl, 'https://library.ac.tz/download.php?id=book2025001');
assert.equal(edgeResult.rows[0].documentPayload?.sourceUrl, 'https://library.ac.tz/download.php?id=book2025001');

assert.equal(edgeResult.rows[1].isValid, false);
assert.ok(edgeResult.rows[1].validationErrors.some((e) => e.toLowerCase().includes('folder')));

assert.equal(edgeResult.rows[2].isValid, false);
assert.equal(edgeResult.rows[3].isValid, false);

const longRow = edgeResult.rows[4];
assert.equal(longRow.isValid, true);
assert.ok((longRow.documentPayload?.descriptionHtml || '').length <= 50000);
assert.ok((longRow.documentPayload?.descriptionHtml || '').endsWith('</p>'));
assert.equal(longRow.documentPayload?.thumbnailUrl, DEFAULT_BOOK_COVER_URL);
assert.ok(longRow.documentPayload?.tags.includes('Marking Scheme'));

// 9. Subject header aliases & regression check that "Subject Name" is NEVER stolen by title
const subjectHeaderCases: string[] = [
  'Subject',
  'subject',
  'Subject Name',
  'Somo',
  'Jina la Somo',
  'Subject Title',
  'Course Name',
];
for (const hdr of subjectHeaderCases) {
  const m = autoDetectBooksColumnMapping(['resource_heading', hdr, 'resource_url', 'academic_year']);
  assert.equal(m.subject, hdr, `Expected "${hdr}" to map to subject`);
  assert.notEqual(m.title, hdr, `Expected "${hdr}" NOT to be stolen by title`);
}
const mWithTitle = autoDetectBooksColumnMapping(['Title', 'Subject Name', 'Drive URL', 'Year']);
assert.equal(mWithTitle.title, 'Title');
assert.equal(mWithTitle.subject, 'Subject Name');
assert.equal(mWithTitle.resourceUrl, 'Drive URL');
assert.equal(mWithTitle.academicYear, 'Year');

// 10. Conservative filename/title subject suggestion checks
assert.deepEqual(
  { s: suggestSubjectFromText('PHYSICS_SYLLABUS').subject, st: suggestSubjectFromText('PHYSICS_SYLLABUS').status },
  { s: 'Physics', st: 'suggested' }
);
assert.deepEqual(
  { s: suggestSubjectFromText('CHEMISTRY_SYLLABUS').subject, st: suggestSubjectFromText('CHEMISTRY_SYLLABUS').status },
  { s: 'Chemistry', st: 'suggested' }
);
assert.deepEqual(
  { s: suggestSubjectFromText('GEOGRAPHY_O-Level').subject, st: suggestSubjectFromText('GEOGRAPHY_O-Level').status },
  { s: 'Geography', st: 'suggested' }
);
assert.deepEqual(
  { s: suggestSubjectFromText('KISWAHILI_SEKONDARI').subject, st: suggestSubjectFromText('KISWAHILI_SEKONDARI').status },
  { s: 'Kiswahili', st: 'suggested' }
);
assert.equal(suggestSubjectFromText('BASIC_MATHEMATICS_FORM_4').subject, 'Basic Mathematics');
assert.equal(suggestSubjectFromText('ADVANCED_MATHEMATICS_FORM_6').subject, 'Advanced Mathematics');
assert.equal(suggestSubjectFromText('CIVIC_AND_MORAL_EDUCATION_STD_6').subject, 'Civic & Moral Education');
// Filename hint fallback for non-Drive URLs
assert.equal(suggestSubjectFromText('Form Two Notes', 'biology-form-2.pdf').subject, 'Biology');

// General curriculum, teacher-training, multi-subject, and ambiguous titles must NOT auto-assign
for (const tricky of [
  'TEACHER_TRAINING_PHYSICS_HANDBOOK',
  'NATIONAL_CURRICULUM_FRAMEWORK_2025',
  'PHYSICS_AND_CHEMISTRY_PRACTICAL_GUIDE',
  'GENERAL_HANDBOOK_2025',
  'DIPLOMA_IN_EDUCATION_SYLLABUS',
  'SERA_YA_ELIMU_2025',
]) {
  const res = suggestSubjectFromText(tricky);
  assert.equal(res.subject, null, `Expected no auto-assigned subject for "${tricky}"`);
  assert.notEqual(res.status, 'suggested', `Expected "${tricky}" not to have suggested status`);
}

// 11. End-to-end missing Subject column + manual correction + clearing override
const missingSubjCsv = [
  'title,file_source,drive_file_id,resource_url,academic_year',
  'PHYSICS_SYLLABUS,Google Drive,1SubjDrive000000000001,https://drive.google.com/file/d/1SubjDrive000000000001/view,2025',
  'CHEMISTRY_SYLLABUS,Google Drive,1SubjDrive000000000002,https://drive.google.com/file/d/1SubjDrive000000000002/view,2025',
  'GEOGRAPHY_O-Level,Google Drive,1SubjDrive000000000003,https://drive.google.com/file/d/1SubjDrive000000000003/view,2025',
  'KISWAHILI_SEKONDARI,Google Drive,1SubjDrive000000000004,https://drive.google.com/file/d/1SubjDrive000000000004/view,2025',
  'Form Two Revision Pack,Direct PDF URL,,https://school.tz/files/biology-form-2.pdf,2025',
  'TEACHER_TRAINING_PHYSICS_HANDBOOK,Google Drive,1SubjDrive000000000006,https://drive.google.com/file/d/1SubjDrive000000000006/view,2025',
  'NATIONAL_CURRICULUM_FRAMEWORK_2025,Google Drive,1SubjDrive000000000007,https://drive.google.com/file/d/1SubjDrive000000000007/view,2025',
  'PHYSICS_AND_CHEMISTRY_PRACTICAL_GUIDE,Google Drive,1SubjDrive000000000008,https://drive.google.com/file/d/1SubjDrive000000000008/view,2025',
  'GENERAL_HANDBOOK_2025,Google Drive,1SubjDrive000000000009,https://drive.google.com/file/d/1SubjDrive000000000009/view,2025',
  'ARCHIVE_FILE_2025_010,Google Drive,1SubjDrive000000000010,https://drive.google.com/file/d/1SubjDrive000000000010/view,2025',
].join('\n');
const missingSubjParsed = parseBooksCsv(missingSubjCsv);
const missingSubjMap = autoDetectBooksColumnMapping(missingSubjParsed.headers);
assert.equal(missingSubjMap.subject, undefined);

const missingSubjResult = parseAndValidateBooksDataset({
  headers: missingSubjParsed.headers,
  rows: missingSubjParsed.rows,
  mapping: missingSubjMap,
  defaults,
  adminUid: 'admin-uid-1',
  adminName: 'Admin Tester',
  batchId: 'books_subj_test_1',
});

assert.equal(missingSubjResult.summary.subjectStats.suggested, 5);
assert.equal(missingSubjResult.summary.subjectStats.needsReview, 5);
assert.equal(missingSubjResult.summary.invalid, 5);
assert.equal(missingSubjResult.rows[0].subject, 'Physics');
assert.equal(missingSubjResult.rows[0].subjectSource, 'suggested');
assert.equal(missingSubjResult.rows[0].documentPayload?.subject, 'Physics');
assert.equal(missingSubjResult.rows[0].documentPayload?.category, 'Physics');
assert.equal(missingSubjResult.rows[1].subject, 'Chemistry');
assert.equal(missingSubjResult.rows[2].subject, 'Geography');
assert.equal(missingSubjResult.rows[3].subject, 'Kiswahili');
assert.equal(missingSubjResult.rows[4].subject, 'Biology');
assert.equal(missingSubjResult.rows[5].isValid, false);
assert.equal(missingSubjResult.rows[5].subjectSource, 'ambiguous');
assert.equal(missingSubjResult.rows[6].isValid, false);
assert.equal(missingSubjResult.rows[6].subjectSource, 'ambiguous');
assert.equal(missingSubjResult.rows[7].isValid, false);
assert.equal(missingSubjResult.rows[7].subjectSource, 'ambiguous');
assert.ok(missingSubjResult.rows[7].subjectAmbiguousCandidates?.includes('Physics'));
assert.ok(missingSubjResult.rows[7].subjectAmbiguousCandidates?.includes('Chemistry'));
assert.equal(missingSubjResult.rows[8].isValid, false);
assert.equal(missingSubjResult.rows[8].subjectSource, 'ambiguous');
assert.equal(missingSubjResult.rows[9].isValid, false);
assert.equal(missingSubjResult.rows[9].subjectSource, 'missing');

// Manual override fixes ambiguous/missing rows AND explicit '' clears a suggestion and fails validation
const overriddenResult = parseAndValidateBooksDataset({
  headers: missingSubjParsed.headers,
  rows: missingSubjParsed.rows,
  mapping: missingSubjMap,
  defaults,
  adminUid: 'admin-uid-1',
  adminName: 'Admin Tester',
  batchId: 'books_subj_test_2',
  subjectOverrides: {
    2: '', // rowNumber 2 is PHYSICS_SYLLABUS (1st data row after header) — cleared manually
    7: 'Education & Pedagogy',
    8: 'General Education',
    9: 'Physics',
    10: 'General Studies',
  },
});

const clearedRow = overriddenResult.rows.find((r) => r.rowNumber === 2)!;
assert.equal(clearedRow.isValid, false);
assert.equal(clearedRow.subject, '');
assert.equal(clearedRow.subjectSource, 'missing');
assert.equal(clearedRow.documentPayload, null);

const fixedTeacherRow = overriddenResult.rows.find((r) => r.rowNumber === 7)!;
assert.equal(fixedTeacherRow.isValid, true);
assert.equal(fixedTeacherRow.subject, 'Education & Pedagogy');
assert.equal(fixedTeacherRow.subjectSource, 'manual');
assert.equal(fixedTeacherRow.documentPayload?.subject, 'Education & Pedagogy');
assert.equal(fixedTeacherRow.documentPayload?.category, 'Education & Pedagogy');
assert.equal(fixedTeacherRow.driveFileId, '1SubjDrive000000000006');
assert.ok(fixedTeacherRow.driveUrl.includes('1SubjDrive000000000006'));

assert.equal(overriddenResult.summary.subjectStats.manual, 4);
assert.equal(overriddenResult.summary.subjectStats.needsReview, 2);
assert.equal(overriddenResult.summary.invalid, 2);

// 12. 154-record Google Drive PDF batch WITHOUT a subject column
const subjBulkTitles = ['PHYSICS_SYLLABUS', 'CHEMISTRY_SYLLABUS', 'GEOGRAPHY_O-Level', 'KISWAHILI_SEKONDARI'];
const subjBulkExpected = ['Physics', 'Chemistry', 'Geography', 'Kiswahili'];
const subjBulkLines = ['title,file_source,drive_file_id,resource_url,academic_year'];
for (let i = 1; i <= 154; i += 1) {
  const driveId = `1NoSubjDriveId_${String(i).padStart(6, '0')}`;
  const t =
    i <= 150
      ? `${subjBulkTitles[(i - 1) % 4]}_${i}`
      : i === 151
      ? 'NATIONAL_CURRICULUM_FRAMEWORK_2025'
      : i === 152
      ? 'TEACHER_TRAINING_PHYSICS_HANDBOOK'
      : i === 153
      ? 'PHYSICS_AND_CHEMISTRY_GUIDE'
      : 'GENERAL_HANDBOOK_2025';
  subjBulkLines.push(`${t},Google Drive,${driveId},https://drive.google.com/file/d/${driveId}/view,2025`);
}
const subjBulkParsed = parseBooksCsv(subjBulkLines.join('\n'));
const subjBulkMap = autoDetectBooksColumnMapping(subjBulkParsed.headers);
assert.equal(subjBulkMap.subject, undefined);
const subjBulkResult = parseAndValidateBooksDataset({
  headers: subjBulkParsed.headers,
  rows: subjBulkParsed.rows,
  mapping: subjBulkMap,
  defaults,
  adminUid: 'admin-uid-1',
  adminName: 'Admin Tester',
  batchId: 'books_bulk_154_no_subj',
});
assert.equal(subjBulkResult.summary.total, 154);
assert.equal(subjBulkResult.summary.subjectStats.suggested, 150);
assert.equal(subjBulkResult.summary.subjectStats.needsReview, 4);
assert.equal(subjBulkResult.summary.validReady, 150);
assert.equal(subjBulkResult.summary.invalid, 4);
for (let i = 0; i < 150; i += 1) {
  const row = subjBulkResult.rows[i];
  const expectedDriveId = `1NoSubjDriveId_${String(i + 1).padStart(6, '0')}`;
  assert.equal(row.isValid, true);
  assert.equal(row.subject, subjBulkExpected[i % 4]);
  assert.equal(row.documentPayload?.subject, subjBulkExpected[i % 4]);
  assert.equal(row.documentPayload?.category, subjBulkExpected[i % 4]);
  assert.equal(row.documentPayload?.driveFileId, expectedDriveId);
  assert.ok(row.documentPayload?.driveUrl.includes(expectedDriveId));
}

// 13. 154-record Google Drive PDF batch WITH "Subject Name" alias header
const aliasBulkLines = ['Title,Subject Name,Drive File ID,Resource URL,Academic Year'];
for (let i = 1; i <= 154; i += 1) {
  const driveId = `1AliasDriveId_${String(i).padStart(6, '0')}`;
  aliasBulkLines.push(
    `"Resource ${i}",${subjBulkExpected[(i - 1) % 4]},${driveId},https://drive.google.com/file/d/${driveId}/view,2025`
  );
}
const aliasBulkParsed = parseBooksCsv(aliasBulkLines.join('\n'));
const aliasBulkMap = autoDetectBooksColumnMapping(aliasBulkParsed.headers);
assert.equal(aliasBulkMap.title, 'Title');
assert.equal(aliasBulkMap.subject, 'Subject Name');
const aliasBulkResult = parseAndValidateBooksDataset({
  headers: aliasBulkParsed.headers,
  rows: aliasBulkParsed.rows,
  mapping: aliasBulkMap,
  defaults,
  adminUid: 'admin-uid-1',
  adminName: 'Admin Tester',
  batchId: 'books_bulk_154_alias',
});
assert.equal(aliasBulkResult.summary.total, 154);
assert.equal(aliasBulkResult.summary.validReady, 154);
assert.equal(aliasBulkResult.summary.invalid, 0);
assert.equal(aliasBulkResult.summary.subjectStats.fromCsv, 154);
assert.equal(aliasBulkResult.rows[0].documentPayload?.subject, 'Physics');
assert.equal(aliasBulkResult.rows[0].documentPayload?.category, 'Physics');

console.log('booksCsvImporter tests passed (including 154-record batches, Subject aliases, conservative suggestions, overrides & hardening).');
