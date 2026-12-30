import { DocumentMetadata } from '../types';

export const DEFAULT_EXAM_COVER_NURSERY =
  'https://tk9rw7hjwx6mslhx.public.blob.vercel-storage.com/Past%20Papers%20za%20Awali_%20Baby%20Class.png';

export const DEFAULT_EXAM_COVER_PRIMARY =
  'https://tk9rw7hjwx6mslhx.public.blob.vercel-storage.com/shule%20ya%20msingi.png';

export const DEFAULT_EXAM_COVER_SECONDARY =
  'https://tk9rw7hjwx6mslhx.public.blob.vercel-storage.com/Lupanulla%20Elimu%20Hub_%20Sekondary%20Success.png';

type ExamCoverCandidate = Pick<
  DocumentMetadata,
  | 'educationLevel'
  | 'classLevel'
  | 'classOrForm'
  | 'categorySlug'
  | 'category'
  | 'examinationType'
  | 'resourceType'
  | 'documentType'
  | 'type'
  | 'title'
  | 'tags'
>;

/**
 * Returns the default branded exam cover URL based on education level / class metadata:
 * - Nursery / Awali / Pre-Primary / Baby Class -> Awali Baby Class cover
 * - Primary / Shule ya Msingi / Standard 1-7 / PSLE / SFNA -> Shule ya Msingi cover
 * - Secondary / Sekondari / O-Level / A-Level / Form 1-6 / CSEE / ACSEE / FTNA -> Sekondary Success cover
 */
export function getDefaultExamCoverUrl(doc: Partial<ExamCoverCandidate>): string | null {
  const tagsText = Array.isArray(doc.tags) ? doc.tags.join(' ') : '';
  const combined = [
    doc.categorySlug,
    doc.educationLevel,
    doc.classLevel,
    doc.classOrForm,
    doc.examinationType,
    doc.category,
    doc.resourceType,
    doc.type,
    doc.title,
    tagsText,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  if (!combined) return null;

  // 1. Check Awali / Nursery / Pre-Primary first so "pre-primary" never falls into Primary
  if (
    /\b(nursery|awali|baby\s*class|middle\s*class|pre[\s-]*primary|pre[\s-]*unit|chekechea|kindergarten|kg\s*[12]?|eyfs)\b/.test(
      combined
    )
  ) {
    return DEFAULT_EXAM_COVER_NURSERY;
  }

  // 2. Match Primary (Shule ya Msingi / Standard 1-7 / Darasa la 1-7 / PSLE / SFNA)
  if (
    /\b(primary|msingi|shule\s+ya\s+msingi|standard\s*[1-7]|std\.?\s*[1-7]|darasa\s*(la\s*)?(kwanza|pili|tatu|nne|tano|sita|saba|[1-7])|psle|sfna)\b/.test(
      combined
    )
  ) {
    return DEFAULT_EXAM_COVER_PRIMARY;
  }

  // 3. Match Secondary (O-Level & A-Level / Form 1-6 / NECTA Secondary exams)
  if (
    /\b(secondary|sekondari|sekondary|o[\s-]*level|a[\s-]*level|advanced\s*level|high\s*school|form\s*[1-6]|kidato\s*(cha\s*)?(kwanza|pili|tatu|nne|tano|sita|[1-6])|csee|acsee|ftna|ftsee|cse|acse|qt)\b/.test(
      combined
    )
  ) {
    return DEFAULT_EXAM_COVER_SECONDARY;
  }

  return null;
}
