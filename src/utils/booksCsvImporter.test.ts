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

// 5. Error report CSV serialization
const errorCsv = serializeBooksErrorReportCsv([
  {
    rowNumber: 8,
    title: 'Missing Year Book',
    sourceType: 'Direct PDF URL',
    driveFileId: '',
    url: 'https://school.example.tz/no-year.pdf',
    outcome: 'invalid',
    reason: 'Academic Year is required and must be between 1990 and 2035.',
  },
]);
assert.ok(errorCsv.includes('Row Number,Outcome,Title'));
assert.ok(errorCsv.includes('Missing Year Book'));

console.log('booksCsvImporter tests passed (including 154-record batch & default book cover).');
