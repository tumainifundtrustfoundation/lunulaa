import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_PDF_SIZE_BYTES,
  validatePdfFileMeta,
  hasPdfMagicBytes,
  sanitizeStorageFilename,
  buildResourceStoragePath,
  formatFileSizeLabel,
  findDuplicateDocument,
  inferCategorySlug,
  inferResourceType,
  mapDocumentToPortalResource,
  detectSuspiciousRecord,
  getDocumentSection,
  isNotisiDocument,
  isBookDocument,
  isPastPaperDocument,
  isTeacherResourceDocument,
} from './pdfUpload';
import { resolveDirectDownloadUrl, resolvePdfPreviewUrl } from './resourceDownload';
import { DocumentMetadata } from '../types';

test('validatePdfFileMeta accepts valid PDF files and rejects invalid types, empty files, and oversized files', () => {
  assert.equal(
    validatePdfFileMeta({ name: 'Biology_Form4_Notes.pdf', type: 'application/pdf', size: 1024 * 500 }).valid,
    true
  );

  const wrongExt = validatePdfFileMeta({ name: 'notes.docx', type: 'application/pdf', size: 1024 });
  assert.equal(wrongExt.valid, false);

  const wrongMime = validatePdfFileMeta({ name: 'fake.pdf', type: 'image/png', size: 1024 });
  assert.equal(wrongMime.valid, false);

  const emptyFile = validatePdfFileMeta({ name: 'empty.pdf', type: 'application/pdf', size: 0 });
  assert.equal(emptyFile.valid, false);

  const tooLarge = validatePdfFileMeta({
    name: 'huge.pdf',
    type: 'application/pdf',
    size: MAX_PDF_SIZE_BYTES + 1,
  });
  assert.equal(tooLarge.valid, false);
});

test('hasPdfMagicBytes distinguishes real %PDF- signatures from spoofed files', () => {
  const realPdf = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]); // %PDF-1.7
  assert.equal(hasPdfMagicBytes(realPdf), true);

  const bomPdf = new Uint8Array([0xef, 0xbb, 0xbf, 0x25, 0x50, 0x44, 0x46, 0x2d]);
  assert.equal(hasPdfMagicBytes(bomPdf), true);

  const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  assert.equal(hasPdfMagicBytes(pngBytes), false);

  assert.equal(hasPdfMagicBytes(new Uint8Array([0x25, 0x50])), false);
});

test('sanitizeStorageFilename and buildResourceStoragePath strip traversal and unsafe characters', () => {
  assert.equal(sanitizeStorageFilename('../../Evil Script (2025)!.PDF'), 'evil-script-2025.pdf');
  assert.equal(
    buildResourceStoragePath('secondary', 'Form 4 Physics Notes.pdf', 1700000000000),
    'resources/secondary/1700000000000_form-4-physics-notes.pdf'
  );
  assert.equal(formatFileSizeLabel(2 * 1024 * 1024), '2.0 MB PDF');
  assert.equal(formatFileSizeLabel(0, 350), '350 KB PDF');
});

test('findDuplicateDocument detects matching title/subject/year and ignores rejected documents', () => {
  const existing = [
    {
      id: 'doc-1',
      title: 'NECTA Physics 2024 Paper 1',
      subject: 'Physics',
      year: 2024,
      fileId: 'resources/secondary/1700_necta-physics-2024.pdf',
      status: 'approved' as const,
    },
    {
      id: 'doc-2',
      title: 'Rejected Draft Paper',
      subject: 'Biology',
      year: 2024,
      fileId: 'resources/secondary/1701_rejected.pdf',
      status: 'rejected' as const,
    },
  ];

  const dup = findDuplicateDocument(existing, {
    title: '  necta physics   2024 paper 1 ',
    subject: 'Physics',
    year: 2024,
  });
  assert.equal(dup?.id, 'doc-1');

  const ignoredRejected = findDuplicateDocument(existing, {
    title: 'Rejected Draft Paper',
    subject: 'Biology',
    year: 2024,
  });
  assert.equal(ignoredRejected, null);

  const excludedSelf = findDuplicateDocument(existing, {
    title: 'NECTA Physics 2024 Paper 1',
    subject: 'Physics',
    year: 2024,
    excludeId: 'doc-1',
  });
  assert.equal(excludedSelf, null);
});

test('inferCategorySlug, inferResourceType, and mapDocumentToPortalResource standardize Firestore documents', () => {
  const doc: DocumentMetadata = {
    id: 'real-doc-101',
    title: 'Form VI Physics Paper 1 NECTA 2024',
    description: 'Genuine uploaded Form VI past paper.',
    category: 'Physics',
    categorySlug: 'advanced',
    educationLevel: 'Advanced Level (A-Level)',
    classOrForm: 'Form 6',
    subject: 'Physics',
    region: 'National (NECTA)',
    examinationType: 'ACSEE',
    resourceType: 'NECTA Past Papers',
    tags: ['ACSEE', 'Physics', '2024'],
    fileId: 'resources/advanced/1700_form6-physics.pdf',
    storagePath: 'resources/advanced/1700_form6-physics.pdf',
    downloadUrl: 'https://firebasestorage.googleapis.com/v0/b/lupanulla/o/resources%2Fadvanced%2Fpaper.pdf?alt=media',
    driveUrl: 'https://firebasestorage.googleapis.com/v0/b/lupanulla/o/resources%2Fadvanced%2Fpaper.pdf?alt=media',
    uploadedBy: 'admin-uid',
    uploadedByName: 'Lupanulla Admin',
    publisher: 'NECTA Tanzania',
    year: 2024,
    sizeBytes: 1572864,
    createdAt: Date.UTC(2025, 0, 15),
    views: 12,
    downloadsCount: 4,
    status: 'approved',
  };

  assert.equal(inferCategorySlug(doc), 'advanced');
  assert.equal(inferResourceType(doc), 'NECTA Past Papers');

  const mapped = mapDocumentToPortalResource(doc);
  assert.equal(mapped.id, 'real-doc-101');
  assert.equal(mapped.categorySlug, 'advanced');
  assert.equal(mapped.resourceType, 'NECTA Past Papers');
  assert.equal(mapped.fileSize, '1.5 MB PDF');
  assert.equal(mapped.downloads, 4);
  assert.equal(mapped.uploadDate, '2025-01-15');
  assert.equal(mapped.externalUrl, doc.downloadUrl);
});

test('detectSuspiciousRecord flags known demo records and spares genuine user uploads', () => {
  const orimiFlag = detectSuspiciousRecord('documents', 'necta-1', {
    title: 'Sample Paper',
    driveUrl: 'https://docs.google.com/viewer?url=https://www.orimi.com/pdf-test.pdf&embedded=true',
  });
  assert.ok(orimiFlag);
  assert.equal(orimiFlag.safeToDelete, true);

  const seedResultFlag = detectSuspiciousRecord('exam_results', 'seed-1', {
    studentName: 'Yohana Marco Bahati',
    candidateCode: 'S0101/0001/2026',
  });
  assert.ok(seedResultFlag);

  const demoCertFlag = detectSuspiciousRecord('certificates', 'cert-1', {
    verificationCode: 'LUP-MATH-2026-9812',
  });
  assert.ok(demoCertFlag);

  const genuineUpload = detectSuspiciousRecord('documents', 'doc-real-8842', {
    title: 'Form IV Chemistry Titration Notes 2025',
    downloadUrl: 'https://firebasestorage.googleapis.com/v0/b/myproj/o/resources%2Fsecondary%2Fchem.pdf?alt=media',
    uploadedByName: 'Mwl. Hassani',
  });
  assert.equal(genuineUpload, null);
});

test('resolveDirectDownloadUrl and resolvePdfPreviewUrl handle Firebase Storage and Google Drive URLs and reject placeholders', () => {
  const storageUrl =
    'https://firebasestorage.googleapis.com/v0/b/lupanulla/o/resources%2Fprimary%2Fmath.pdf?alt=media&token=abc';
  assert.equal(resolveDirectDownloadUrl(storageUrl), storageUrl);
  assert.equal(resolvePdfPreviewUrl(storageUrl), storageUrl);

  const driveView = 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUv/view?usp=sharing';
  assert.equal(
    resolveDirectDownloadUrl(driveView),
    'https://drive.google.com/uc?export=download&id=1AbCdEfGhIjKlMnOpQrStUv'
  );
  assert.equal(
    resolvePdfPreviewUrl(driveView),
    'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUv/preview'
  );

  assert.equal(resolveDirectDownloadUrl('https://www.orimi.com/pdf-test.pdf'), null);
  assert.equal(resolvePdfPreviewUrl('https://docs.google.com/viewer?url=https://www.orimi.com/pdf-test.pdf'), null);
  assert.equal(resolveDirectDownloadUrl('#'), null);
});

test('isNotisiDocument and isBookDocument cleanly separate Notisi from Past Papers and Books', () => {
  assert.equal(
    isNotisiDocument({
      title: 'Form IV Biology Genetics Notisi',
      resourceType: 'Study Notes',
      documentType: 'Notes',
      category: 'Biology',
    }),
    true
  );

  assert.equal(
    isNotisiDocument({
      title: 'NECTA Form 2 Biology Notes Summary',
      resourceType: 'Study Notes',
      documentType: 'Notes',
      type: 'Notes',
    }),
    true
  );

  assert.equal(
    isNotisiDocument({
      title: 'Form IV Physics NECTA 2024 Paper 1',
      resourceType: 'NECTA Past Papers',
      documentType: 'Past Papers',
      category: 'Past Papers',
      type: 'NECTA',
    }),
    false
  );

  assert.equal(
    isNotisiDocument({
      title: 'TIE Biology Textbook Form 3',
      resourceType: 'Textbooks',
      documentType: 'Books',
      category: 'Books',
    }),
    false
  );

  assert.equal(
    isBookDocument({
      title: 'TIE Biology Textbook Form 3',
      documentType: 'Books',
    }),
    true
  );

  // Notes mentioning NECTA / CSEE / Mock in title WITHOUT resourceType must STAY in Notisi
  const notesWithExamKeyword = {
    title: 'Form 4 CSEE NECTA Biology Revision Notes',
    documentType: 'Notes' as const,
    category: 'Notes',
    tags: ['O-Level', 'NECTA', 'CSEE'],
  };
  assert.equal(getDocumentSection(notesWithExamKeyword), 'notisi');
  assert.equal(isNotisiDocument(notesWithExamKeyword), true);
  assert.equal(isPastPaperDocument(notesWithExamKeyword), false);
  assert.equal(isBookDocument(notesWithExamKeyword), false);
  assert.equal(isTeacherResourceDocument(notesWithExamKeyword), false);

  // Title-only fallback: "NECTA Form 4 Physics Notes" goes to Notisi, not Mitihani
  const titleOnlyNotes = {
    title: 'NECTA Form 4 Physics Notes',
  };
  assert.equal(getDocumentSection(titleOnlyNotes), 'notisi');
  assert.equal(isPastPaperDocument(titleOnlyNotes), false);

  // Teacher resources stay strictly in Walimu (not mixed into Notisi or Mitihani)
  const lessonPlan = {
    title: 'Form 2 Physics Lesson Plan',
    resourceType: 'Lesson Plans',
    documentType: 'Notes' as const,
  };
  assert.equal(getDocumentSection(lessonPlan), 'walimu');
  assert.equal(isTeacherResourceDocument(lessonPlan), true);
  assert.equal(isNotisiDocument(lessonPlan), false);
  assert.equal(isPastPaperDocument(lessonPlan), false);

  // School Examinations & Marking Schemes stay strictly in Mitihani (not MwalimuHub)
  const markingScheme = {
    title: 'ACSEE 2024 Physics Paper 1 Marking Scheme',
    resourceType: 'Marking Schemes',
    documentType: 'Past Papers' as const,
    type: 'NECTA',
  };
  assert.equal(getDocumentSection(markingScheme), 'mitihani');
  assert.equal(isPastPaperDocument(markingScheme), true);
  assert.equal(isTeacherResourceDocument(markingScheme), false);
  assert.equal(isNotisiDocument(markingScheme), false);

  // Legacy mislabeled Syllabus / Notes saved under Past Papers must route to Notisi
  const mislabeledSyllabus = {
    title: 'BUSINESS STUDIES, FORM TWO NEW SYLLUBUS',
    resourceType: 'NECTA Past Papers',
    documentType: 'Past Papers' as const,
    type: 'NECTA',
    category: 'Past Papers',
  };
  assert.equal(getDocumentSection(mislabeledSyllabus), 'notisi');
  assert.equal(isNotisiDocument(mislabeledSyllabus), true);
  assert.equal(isPastPaperDocument(mislabeledSyllabus), false);

  const mislabeledNotes = {
    title: 'CHEMISTRY FORM 3 TIE NOTES',
    resourceType: 'NECTA Past Papers',
    documentType: 'Past Papers' as const,
    type: 'NECTA',
  };
  assert.equal(getDocumentSection(mislabeledNotes), 'notisi');
  assert.equal(isNotisiDocument(mislabeledNotes), true);
  assert.equal(isPastPaperDocument(mislabeledNotes), false);

  // Imported TETEA exam types (including Practical / Instructions saved as Notes) belong in Mitihani
  const teteaPractical = {
    title: 'Physics Form 3–4 2022 – Practical / Instructions',
    resourceType: 'Practical_or_Instructions',
    documentType: 'Notes' as const,
    type: 'Practical_or_Instructions',
  };
  assert.equal(getDocumentSection(teteaPractical), 'mitihani');
  assert.equal(isPastPaperDocument(teteaPractical), true);

  const teteaPastPaper = {
    title: 'Arithmetic Standard 1–4 2015 – Past Paper',
    resourceType: 'Past_Paper',
    documentType: 'Past Papers' as const,
    type: 'Past_Paper',
  };
  assert.equal(getDocumentSection(teteaPastPaper), 'mitihani');
  assert.equal(isPastPaperDocument(teteaPastPaper), true);

  const teteaSolutions = {
    title: 'Biology Form 3–4 2020 – Solutions / Marking Scheme',
    resourceType: 'Solutions_or_Marking_Scheme',
    documentType: 'Past Papers' as const,
    type: 'Solutions_or_Marking_Scheme',
  };
  assert.equal(getDocumentSection(teteaSolutions), 'mitihani');
  assert.equal(isPastPaperDocument(teteaSolutions), true);
});
