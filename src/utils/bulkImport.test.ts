import test from 'node:test';
import assert from 'node:assert/strict';
import {
  autoMapCsvHeaders,
  buildDocumentFromDriveFile,
  buildSafeDocumentId,
  chunkArray,
  createDuplicateIndex,
  detectCsvDelimiter,
  extractGoogleDriveFileId,
  inferMetadataFromDrivePath,
  isValidDriveFolderId,
  normalizeCsvRowToDocument,
  parseCsvRecords,
} from './bulkImport';

test('detectCsvDelimiter identifies comma, semicolon, and tab delimiters', () => {
  assert.equal(detectCsvDelimiter('title,subject,year\nMath,Mathematics,2025'), ',');
  assert.equal(detectCsvDelimiter('title;subject;year\nMath;Mathematics;2025'), ';');
  assert.equal(detectCsvDelimiter('title\tsubject\tyear\nMath\tMathematics\t2025'), '\t');
});

test('parseCsvRecords handles quoted commas, escaped quotes, UTF-8 BOM, and CRLF', () => {
  const csv = [
    '\uFEFF"Exam Title","Google Drive Link","Subject","Year","Search Tags"',
    '"Physics, Paper 1 ""NECTA""","https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWx/view","Physics","2025","physics, csee, 2025"',
    '"Chemistry Paper 2","https://drive.google.com/open?id=2BcDeFgHiJkLmNoPqRsTuVwXy","Chemistry","2024","chemistry, form 4"',
    '',
  ].join('\r\n');

  const parsed = parseCsvRecords(csv);
  assert.equal(parsed.totalRows, 2);
  assert.deepEqual(parsed.headers, [
    'Exam Title',
    'Google Drive Link',
    'Subject',
    'Year',
    'Search Tags',
  ]);
  assert.equal(parsed.rows[0]['Exam Title'], 'Physics, Paper 1 "NECTA"');
  assert.equal(parsed.rows[1]['Year'], '2024');
});

test('autoMapCsvHeaders maps arbitrary real-world headers cleanly', () => {
  const headers = [
    'Exam Title',
    'Form / Class',
    'Google Drive Link',
    'File ID',
    'Meta Desc',
    'Keywords',
    'Copyright',
    'Source',
  ];
  const mapping = autoMapCsvHeaders(headers);
  assert.equal(mapping.title, 'Exam Title');
  assert.equal(mapping.classOrForm, 'Form / Class');
  assert.equal(mapping.driveUrl, 'Google Drive Link');
  assert.equal(mapping.driveFileId, 'File ID');
  assert.equal(mapping.metaDescription, 'Meta Desc');
  assert.equal(mapping.tags, 'Keywords');
  assert.equal(mapping.copyrightAttribution, 'Copyright');
  assert.equal(mapping.sourceName, 'Source');
});

test('extractGoogleDriveFileId extracts IDs from all Drive URL formats and raw IDs', () => {
  assert.equal(
    extractGoogleDriveFileId('https://drive.google.com/file/d/18lozhxEwEKhCTIngPnPfyMWXw0FXW8YK/view?usp=sharing'),
    '18lozhxEwEKhCTIngPnPfyMWXw0FXW8YK'
  );
  assert.equal(
    extractGoogleDriveFileId('https://drive.google.com/open?id=1AbCdEfGhIjKlMnOpQrStUvWx'),
    '1AbCdEfGhIjKlMnOpQrStUvWx'
  );
  assert.equal(
    extractGoogleDriveFileId('https://drive.google.com/uc?export=download&id=1ZyXwVuTsRqPoNmLkJiHgFeDc'),
    '1ZyXwVuTsRqPoNmLkJiHgFeDc'
  );
  assert.equal(
    extractGoogleDriveFileId('18lozhxEwEKhCTIngPnPfyMWXw0FXW8YK'),
    '18lozhxEwEKhCTIngPnPfyMWXw0FXW8YK'
  );
  assert.equal(extractGoogleDriveFileId('not-a-valid-url'), null);
});

test('isValidDriveFolderId validates Drive folder IDs safely', () => {
  assert.equal(isValidDriveFolderId('18lozhxEwEKhCTIngPnPfyMWXw0FXW8YK'), true);
  assert.equal(isValidDriveFolderId('../etc/passwd'), false);
  assert.equal(isValidDriveFolderId('short'), false);
});

test('normalizeCsvRowToDocument deduplicates by Drive File ID and enriches SEO metadata', () => {
  const existingIndex = createDuplicateIndex([
    {
      id: 'drv_existing123456789012',
      fileId: 'existing123456789012',
      driveFileId: 'existing123456789012',
      title: 'Existing Exam',
      subject: 'Mathematics',
      year: 2024,
    },
  ]);
  const mapping = autoMapCsvHeaders(['Title', 'Drive URL', 'Subject', 'Year', 'Class']);
  const defaults = {
    defaultStatus: 'approved' as const,
    defaultSourceName: 'NECTA Archive',
    defaultCopyright: 'Educational archive attribution',
    uploadedBy: 'admin_1',
    uploadedByName: 'Admin',
    importJobId: 'job_1',
  };
  const seenIds = new Set<string>();
  const seenTitles = new Set<string>();

  const duplicate = normalizeCsvRowToDocument(
    {
      Title: 'Duplicate Copy',
      'Drive URL': 'https://drive.google.com/file/d/existing123456789012/view',
      Subject: 'Mathematics',
      Year: '2024',
      Class: 'Form 2',
    },
    0,
    mapping,
    defaults,
    existingIndex,
    seenIds,
    seenTitles
  );
  assert.equal(duplicate.status, 'skipped');

  const ready = normalizeCsvRowToDocument(
    {
      Title: 'Basic Mathematics FTNA 2025',
      'Drive URL': 'https://drive.google.com/file/d/newFileId_1234567890ABC/view',
      Subject: 'Basic Mathematics',
      Year: '2025',
      Class: 'Form 2',
    },
    1,
    mapping,
    defaults,
    existingIndex,
    seenIds,
    seenTitles
  );
  assert.equal(ready.status, 'ready');
  assert.equal(ready.docId, buildSafeDocumentId('newFileId_1234567890ABC'));
  assert.ok(ready.doc?.seoTitle?.includes('Lupanulla Elimu Hub'));
  assert.ok(ready.doc?.metaDescription && ready.doc.metaDescription.length > 20);
  assert.ok(Array.isArray(ready.doc?.tags) && ready.doc!.tags.includes('Basic Mathematics'));
  assert.equal(ready.doc?.downloadUrl, 'https://drive.google.com/uc?export=download&id=newFileId_1234567890ABC');
  assert.equal(ready.doc?.status, 'approved');

  const missingUrl = normalizeCsvRowToDocument(
    { Title: 'Broken Row', 'Drive URL': '', Subject: 'Physics', Year: '2025', Class: 'Form 4' },
    2,
    mapping,
    defaults,
    existingIndex,
    seenIds,
    seenTitles
  );
  assert.equal(missingUrl.status, 'error');
});

test('inferMetadataFromDrivePath and buildDocumentFromDriveFile derive Tanzanian exam metadata', () => {
  const meta = inferMetadataFromDrivePath(
    'NECTA Past Papers/Secondary O-Level/Form Two/2025',
    'Basic_Mathematics_FTNA_2025.pdf'
  );
  assert.equal(meta.categorySlug, 'secondary');
  assert.equal(meta.classOrForm, 'Form 2');
  assert.equal(meta.subject, 'Basic Mathematics');
  assert.equal(meta.year, 2025);
  assert.equal(meta.examinationType, 'FTNA');
  assert.equal(meta.resourceType, 'NECTA Past Papers');

  const doc = buildDocumentFromDriveFile(
    {
      id: 'drivePdfId_9876543210XYZ',
      name: 'Chemistry_CSEE_2024_Marking_Scheme.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 245760,
      folderPath: 'NECTA/Form 4/2024',
    },
    {
      defaultStatus: 'approved',
      defaultSourceName: 'NECTA',
      defaultCopyright: 'Educational use only',
      uploadedBy: 'admin_1',
      uploadedByName: 'Admin',
    }
  );
  assert.equal(doc.id, 'drv_drivePdfId_9876543210XYZ');
  assert.equal(doc.resourceType, 'Marking Schemes');
  assert.equal(doc.examinationType, 'CSEE');
  assert.equal(doc.sizeKB, 240);
});

test('chunkArray batches 7,294 records cleanly without dropping any item', () => {
  const rows = Array.from({ length: 7294 }, (_, i) => i);
  const batches = chunkArray(rows, 250);
  const flattened = batches.flat();
  assert.equal(flattened.length, 7294);
  assert.equal(flattened[0], 0);
  assert.equal(flattened[7293], 7293);
  assert.ok(batches.every((b) => b.length <= 250));
});
