import test from 'node:test';
import assert from 'node:assert/strict';
import { getRelatedDocuments, getRelatedPortalResources } from './relatedDocuments';
import { DocumentMetadata } from '../types';
import { PortalResource } from '../data/educationPortalData';

const makeDoc = (overrides: Partial<DocumentMetadata>): DocumentMetadata => ({
  id: 'doc-0',
  title: 'Sample Document',
  description: 'Description',
  category: 'Physics',
  subject: 'Physics',
  classLevel: 'Form 4',
  type: 'NECTA',
  year: 2024,
  tags: ['necta', 'physics'],
  fileId: 'f1',
  driveUrl: 'https://example.com/a.pdf',
  uploadedBy: 'u1',
  uploadedByName: 'Lupanulla Admin',
  createdAt: 1000,
  views: 10,
  status: 'approved',
  ...overrides,
});

test('getRelatedDocuments prioritizes same subject, class, and tags and excludes current/pending/rejected', () => {
  const current = makeDoc({
    id: 'curr',
    title: 'Form IV Physics Mechanics Notes',
    subject: 'Physics',
    category: 'Physics',
    classLevel: 'Form 4',
    tags: ['mechanics', 'csee'],
  });

  const candidates: DocumentMetadata[] = [
    current,
    makeDoc({
      id: 'pending-doc',
      title: 'Form IV Physics Mechanics Pending',
      status: 'pending',
    }),
    makeDoc({
      id: 'hidden-doc',
      title: 'Form IV Physics Hidden Notes',
      status: 'hidden',
      isHidden: true,
    }),
    makeDoc({
      id: 'history-doc',
      title: 'Form I History East Africa',
      subject: 'History',
      category: 'History',
      classLevel: 'Form 1',
      tags: ['history'],
      views: 500,
    }),
    makeDoc({
      id: 'physics-match',
      title: 'Form IV Physics Mechanics Past Paper',
      subject: 'Physics',
      category: 'Physics',
      classLevel: 'Form 4',
      tags: ['mechanics', 'csee'],
      views: 25,
    }),
  ];

  const publicRelated = getRelatedDocuments(current, candidates, { includeHidden: false });
  assert.equal(publicRelated.some((d) => d.id === 'curr'), false);
  assert.equal(publicRelated.some((d) => d.id === 'pending-doc'), false);
  assert.equal(publicRelated.some((d) => d.id === 'hidden-doc'), false);
  assert.equal(publicRelated[0].id, 'physics-match');
  assert.equal(publicRelated[1].id, 'history-doc');

  const memberRelated = getRelatedDocuments(current, candidates, { includeHidden: true });
  assert.equal(memberRelated.some((d) => d.id === 'hidden-doc'), true);
});

test('getRelatedPortalResources ranks matching subject and excludes active resource', () => {
  const current: PortalResource = {
    id: 'res-1',
    documentId: 'res-1',
    title: 'Chemistry Organic Reactions Guide',
    subject: 'Chemistry',
    educationLevel: 'Advanced Level',
    categorySlug: 'advanced',
    classOrForm: 'Form 6',
    school: 'Lupanulla',
    year: 2024,
    region: 'National',
    examinationType: 'ACSEE',
    resourceType: 'Study Notes',
    uploadDate: '2025-01-01',
    fileSize: '1 MB',
    downloads: 10,
    summary: 'Summary',
    previewSections: [],
  };

  const candidates: PortalResource[] = [
    current,
    {
      ...current,
      id: 'res-2',
      documentId: 'res-2',
      title: 'Chemistry Organic Synthesis Questions',
      downloads: 40,
    },
    {
      ...current,
      id: 'res-3',
      documentId: 'res-3',
      title: 'Kiswahili Fasihi Simulizi',
      subject: 'Kiswahili',
      categorySlug: 'secondary',
      classOrForm: 'Form 3',
      downloads: 100,
    },
  ];

  const related = getRelatedPortalResources(current, candidates, 3);
  assert.equal(related.length, 2);
  assert.equal(related[0].id, 'res-2');
});
