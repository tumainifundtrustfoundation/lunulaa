import assert from 'node:assert/strict';
import {
  parseCsv,
  autoDetectColumnMapping,
  prepareCsvImportDataset,
  isRedistributionVerified,
  makeFirestoreDocIdFromDriveId,
  classifyMatchStatus,
} from './teteaCsvImporter';

const sampleCsv = [
  'drive_file_id,match_status,title,education_level,class,subject,year,examination_type,resource_type,seo_title,meta_description,search_tags,resource_description,learning_instructions,source_url,copyright_attribution,redistribution_status',
  '1AbCdEfGhIjKlMnOpQrStUv1,matched,"CSEE Physics 2023 Paper 1",Secondary Education (O-Level),Form 4,Physics,2023,CSEE,NECTA Past Papers,"NECTA CSEE Physics 2023 Paper 1 PDF","Download Physics 2023","physics,csee,2023","Full Physics paper, with diagrams","Attempt in 3 hours",https://maktaba.tetea.org/exam1,"Credit: TETEA",unverified',
  '1AbCdEfGhIjKlMnOpQrStUv2,matched,"ACSEE Chemistry 2022 Paper 2",Advanced Level,Form 6,Chemistry,2022,ACSEE,NECTA Past Papers,"Chemistry 2022","Meta","chemistry,acsee","Chemistry paper","Practice equations",https://maktaba.tetea.org/exam2,"Credit: TETEA",verified_allowed',
  '1AbCdEfGhIjKlMnOpQrStUv1,matched,"Duplicate Physics 2023",Secondary Education (O-Level),Form 4,Physics,2023,CSEE,NECTA Past Papers,"Dup","Dup","dup","Dup","Dup",https://maktaba.tetea.org/exam1,"Credit: TETEA",verified',
  '1AbCdEfGhIjKlMnOpQrStUv3,ambiguous,"Ambiguous Exam",Secondary,Form 4,Biology,2021,CSEE,Past Papers,"","","","Needs review","",https://maktaba.tetea.org/exam3,"Credit: TETEA",unverified',
  ',unmatched,"Unmatched Exam",Primary,Standard 7,Math,2020,PSLE,Past Papers,"","","","No Drive file","",https://maktaba.tetea.org/exam4,"Credit: TETEA",unverified',
].join('\n');

const parsed = parseCsv(sampleCsv);
assert.equal(parsed.rows.length, 5);

const mapping = autoDetectColumnMapping(parsed.headers);
assert.equal(mapping.driveFileId, 'drive_file_id');
assert.equal(mapping.matchStatus, 'match_status');
assert.equal(mapping.redistributionStatus, 'redistribution_status');
assert.equal(mapping.copyrightAttribution, 'copyright_attribution');

const dataset = prepareCsvImportDataset({
  headers: parsed.headers,
  rows: parsed.rows,
  mapping,
  adminUid: 'admin-1',
  adminName: 'Test Admin',
  batchId: 'batch-1',
  autoPublishVerified: true,
});

assert.equal(dataset.counts.total, 5);
assert.equal(dataset.counts.matchedReady, 2);
assert.equal(dataset.counts.duplicatesInCsv, 1);
assert.equal(dataset.counts.ambiguous, 1);
assert.equal(dataset.counts.unmatched, 1);
assert.equal(dataset.counts.verifiedRedistribution, 1);
assert.equal(dataset.counts.unverifiedRedistribution, 1);

const unverifiedDoc = dataset.readyDocs[0];
assert.equal(unverifiedDoc.id, makeFirestoreDocIdFromDriveId('1AbCdEfGhIjKlMnOpQrStUv1'));
assert.equal(unverifiedDoc.status, 'pending');
assert.equal(unverifiedDoc.isHidden, true);
assert.equal(unverifiedDoc.views, 0);
assert.equal(unverifiedDoc.copyrightAttribution, 'Credit: TETEA');

const verifiedDoc = dataset.readyDocs[1];
assert.equal(verifiedDoc.status, 'approved');
assert.equal(verifiedDoc.isHidden, false);

assert.equal(isRedistributionVerified('unverified'), false);
assert.equal(isRedistributionVerified('not_verified'), false);
assert.equal(isRedistributionVerified('pending review'), false);
assert.equal(isRedistributionVerified('verified'), true);
assert.equal(isRedistributionVerified('Public Domain'), true);
assert.equal(classifyMatchStatus('ambiguous', '1234567890abcdef'), 'ambiguous');
assert.equal(classifyMatchStatus('matched', null), 'unmatched');

console.log('teteaCsvImporter tests passed.');
