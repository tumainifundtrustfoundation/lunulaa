import { PortalResource } from '../data/educationPortalData';

export interface ResourceFilterCriteria {
  query?: string;
  educationLevel?: string;
  categorySlug?: string;
  classOrForm?: string;
  subject?: string;
  year?: string;
  region?: string;
  examinationType?: string;
  resourceType?: string;
  sourceName?: string;
}

/**
 * Pure multi-facet search & filter engine for the Tanzanian Educational Resource Library.
 * Supports searching across title, subject, class/form, school, year, region, examination type, and resource type.
 */
export function filterPortalResources(
  resources: PortalResource[],
  criteria: ResourceFilterCriteria
): PortalResource[] {
  const q = (criteria.query || '').trim().toLowerCase();

  return resources.filter((item) => {
    if (criteria.categorySlug && criteria.categorySlug !== 'All' && item.categorySlug !== criteria.categorySlug) {
      return false;
    }
    if (criteria.educationLevel && criteria.educationLevel !== 'All' && item.educationLevel !== criteria.educationLevel) {
      return false;
    }
    if (criteria.classOrForm && criteria.classOrForm !== 'All' && item.classOrForm !== criteria.classOrForm) {
      return false;
    }
    if (criteria.subject && criteria.subject !== 'All' && item.subject !== criteria.subject) {
      return false;
    }
    if (criteria.year && criteria.year !== 'All' && String(item.year) !== String(criteria.year)) {
      return false;
    }
    if (criteria.region && criteria.region !== 'All' && item.region !== criteria.region) {
      return false;
    }
    if (criteria.examinationType && criteria.examinationType !== 'All' && item.examinationType !== criteria.examinationType) {
      return false;
    }
    if (criteria.resourceType && criteria.resourceType !== 'All' && item.resourceType !== criteria.resourceType) {
      return false;
    }
    if (criteria.sourceName && criteria.sourceName !== 'All' && (item.sourceName || '') !== criteria.sourceName) {
      return false;
    }

    if (!q) return true;

    const haystack = [
      item.title,
      item.seoTitle || '',
      item.metaDescription || '',
      item.subject,
      item.educationLevel,
      item.classOrForm,
      item.school,
      item.sourceName || '',
      item.copyrightAttribution || '',
      String(item.year),
      item.region,
      item.examinationType,
      item.resourceType,
      item.summary,
      ...(Array.isArray(item.tags) ? item.tags : []),
    ]
      .join(' ')
      .toLowerCase();

    // Support multi-word queries where every token must match somewhere in the metadata
    const tokens = q.split(/\s+/).filter(Boolean);
    return tokens.every((token) => haystack.includes(token));
  });
}

export interface TimetableSession {
  id: string;
  day: string;
  timeSlot: string;
  subject: string;
  focusMode: 'Concept Revision' | 'Past Paper Practice' | 'Active Recall & Summary' | 'Weak Topic Drill';
  durationMinutes: number;
  isPriority: boolean;
}

export interface TimetableConfig {
  level: string;
  subjects: string[];
  prioritySubjects: string[];
  hoursPerDay: number;
  startHour: number;
  includeWeekend: boolean;
}

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const FULL_WEEK = [...WEEKDAYS, 'Saturday', 'Sunday'];
const FOCUS_MODES: TimetableSession['focusMode'][] = [
  'Concept Revision',
  'Past Paper Practice',
  'Active Recall & Summary',
  'Weak Topic Drill',
];

function formatHour(hourDecimal: number): string {
  const whole = Math.floor(hourDecimal) % 24;
  const mins = Math.round((hourDecimal - Math.floor(hourDecimal)) * 60);
  const hh = String(whole).padStart(2, '0');
  const mm = String(mins).padStart(2, '0');
  return `${hh}:${mm}`;
}

/**
 * Pure deterministic study timetable generator prioritizing weak/core subjects
 * while rotating study methods (Concept Revision, Past Papers, Active Recall).
 */
export function generateStudyTimetable(config: TimetableConfig): TimetableSession[] {
  const cleanSubjects = config.subjects.map((s) => s.trim()).filter(Boolean);
  if (cleanSubjects.length === 0) return [];

  const prioritySet = new Set(config.prioritySubjects.map((s) => s.trim().toLowerCase()));
  const weightedQueue: string[] = [];
  for (const subj of cleanSubjects) {
    weightedQueue.push(subj);
    if (prioritySet.has(subj.toLowerCase())) {
      // Priority subjects receive double frequency in the weekly cycle
      weightedQueue.push(subj);
    }
  }

  const days = config.includeWeekend ? FULL_WEEK : WEEKDAYS;
  const clampedHours = Math.max(1, Math.min(8, Math.round(config.hoursPerDay)));
  const sessionsPerDay = Math.max(1, Math.min(6, clampedHours));
  const sessionDuration = 50; // 50 min focused study + 10 min break per hour

  const sessions: TimetableSession[] = [];
  let cursor = 0;

  days.forEach((day, dayIndex) => {
    for (let slot = 0; slot < sessionsPerDay; slot++) {
      const subject = weightedQueue[cursor % weightedQueue.length];
      const isPriority = prioritySet.has(subject.toLowerCase());
      const startTime = config.startHour + slot;
      const endTime = startTime + sessionDuration / 60;
      const focusMode = isPriority && slot % 2 === 1
        ? 'Weak Topic Drill'
        : FOCUS_MODES[(dayIndex + slot) % 3];

      sessions.push({
        id: `${day.toLowerCase()}-${slot}`,
        day,
        timeSlot: `${formatHour(startTime)} – ${formatHour(endTime)}`,
        subject,
        focusMode,
        durationMinutes: sessionDuration,
        isPriority,
      });
      cursor++;
    }
  });

  return sessions;
}
