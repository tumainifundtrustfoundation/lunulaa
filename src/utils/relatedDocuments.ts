import { DocumentMetadata } from '../types';
import { PortalResource } from '../data/educationPortalData';

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'into',
  'kwa', 'katika', 'kutoka', 'zaidi', 'yote', 'somo', 'masomo',
  'pdf', 'doc', 'docs', 'notes', 'paper', 'papers', 'exam', 'exams',
]);

function normalizeText(value?: string | number | null): string {
  return String(value ?? '')
    .trim()
    .toLowerCase();
}

function tokenizeTitle(title?: string): Set<string> {
  const words = normalizeText(title)
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
  return new Set(words);
}

export interface RelatedDocumentsOptions {
  maxCount?: number;
  includeHidden?: boolean;
}

export function getRelatedDocuments(
  current: DocumentMetadata,
  candidates: DocumentMetadata[],
  options: RelatedDocumentsOptions = {}
): DocumentMetadata[] {
  const { maxCount = 6, includeHidden = false } = options;
  if (!current || !Array.isArray(candidates) || candidates.length === 0) {
    return [];
  }

  const currentSubject = normalizeText(current.subject || current.category);
  const currentCategory = normalizeText(current.category);
  const currentSlug = normalizeText(current.categorySlug);
  const currentClass = normalizeText(current.classOrForm || current.classLevel);
  const currentEdu = normalizeText(current.educationLevel);
  const currentType = normalizeText(current.resourceType || current.type || current.examinationType);
  const currentYear = Number(current.year || 0);
  const currentTags = new Set((current.tags || []).map((t) => normalizeText(t)).filter(Boolean));
  const currentTokens = tokenizeTitle(current.title);

  const seenIds = new Set<string>([current.id]);
  const scored: { doc: DocumentMetadata; score: number }[] = [];

  for (const candidate of candidates) {
    if (!candidate || !candidate.id || seenIds.has(candidate.id)) continue;
    seenIds.add(candidate.id);

    const isHidden = candidate.status === 'hidden' || candidate.isHidden === true;
    if (candidate.status === 'pending' || candidate.status === 'rejected') continue;
    if (isHidden && !includeHidden) continue;

    let score = 0;
    const candSubject = normalizeText(candidate.subject || candidate.category);
    const candCategory = normalizeText(candidate.category);
    const candSlug = normalizeText(candidate.categorySlug);
    const candClass = normalizeText(candidate.classOrForm || candidate.classLevel);
    const candEdu = normalizeText(candidate.educationLevel);
    const candType = normalizeText(candidate.resourceType || candidate.type || candidate.examinationType);
    const candYear = Number(candidate.year || 0);

    if (currentSubject && (candSubject === currentSubject || candCategory === currentSubject)) {
      score += 40;
    } else if (currentCategory && (candCategory === currentCategory || candSubject === currentCategory)) {
      score += 32;
    }

    if (currentSlug && candSlug === currentSlug) {
      score += 20;
    } else if (currentEdu && candEdu === currentEdu) {
      score += 18;
    }

    if (currentClass && candClass === currentClass) {
      score += 18;
    }

    if (currentType && candType === currentType) {
      score += 12;
    }

    if (currentYear > 0 && candYear === currentYear) {
      score += 6;
    }

    if (currentTags.size > 0 && Array.isArray(candidate.tags)) {
      for (const tag of candidate.tags) {
        if (currentTags.has(normalizeText(tag))) {
          score += 15;
        }
      }
    }

    if (currentTokens.size > 0) {
      const candTokens = tokenizeTitle(candidate.title);
      for (const token of candTokens) {
        if (currentTokens.has(token)) {
          score += 8;
        }
      }
    }

    scored.push({ doc: candidate, score });
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    const viewsDiff = (b.doc.views || 0) - (a.doc.views || 0);
    if (viewsDiff !== 0) return viewsDiff;
    return (b.doc.createdAt || 0) - (a.doc.createdAt || 0);
  });

  return scored.slice(0, maxCount).map((entry) => entry.doc);
}

export function getRelatedPortalResources(
  current: PortalResource,
  candidates: PortalResource[],
  maxCount = 4
): PortalResource[] {
  if (!current || !Array.isArray(candidates) || candidates.length === 0) {
    return [];
  }

  const currentSubject = normalizeText(current.subject);
  const currentSlug = normalizeText(current.categorySlug);
  const currentClass = normalizeText(current.classOrForm);
  const currentType = normalizeText(current.resourceType);
  const currentTokens = tokenizeTitle(current.title);

  const seenIds = new Set<string>([current.id]);
  const scored: { item: PortalResource; score: number }[] = [];

  for (const item of candidates) {
    if (!item || !item.id || seenIds.has(item.id)) continue;
    if (current.documentId && item.documentId === current.documentId) continue;
    seenIds.add(item.id);

    let score = 0;
    if (currentSubject && normalizeText(item.subject) === currentSubject) score += 40;
    if (currentSlug && normalizeText(item.categorySlug) === currentSlug) score += 20;
    if (currentClass && normalizeText(item.classOrForm) === currentClass) score += 18;
    if (currentType && normalizeText(item.resourceType) === currentType) score += 12;
    if (current.year && item.year === current.year) score += 6;

    const itemTokens = tokenizeTitle(item.title);
    for (const token of itemTokens) {
      if (currentTokens.has(token)) score += 8;
    }

    scored.push({ item, score });
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return (b.item.downloads || 0) - (a.item.downloads || 0);
  });

  return scored.slice(0, maxCount).map((entry) => entry.item);
}
