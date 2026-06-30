/**
 * @module modules/catalog/labels
 * Pure presentation helpers — human-readable labels for catalog enums. No I/O.
 */
import type { ClassLevel } from '@/contracts';

const CLASS_LABELS: Record<ClassLevel, string> = {
  '5th': '5th Class',
  '4th': '4th Class',
  '3rd': '3rd Class',
  '2nd': '2nd Class',
  '1st': '1st Class',
  refrigeration: 'Refrigeration',
  compressor: 'Compressor',
  special_boiler: 'Special Boiler',
};

/** Display label for a class level (e.g. "3rd" -> "3rd Class"). */
export function classLevelLabel(level: ClassLevel): string {
  return CLASS_LABELS[level] ?? level;
}

/** Short pill label for a class level (e.g. "3rd" -> "3rd", "refrigeration" -> "Refrig."). */
export function classLevelShort(level: ClassLevel): string {
  switch (level) {
    case 'refrigeration':
      return 'Refrig.';
    case 'compressor':
      return 'Compr.';
    case 'special_boiler':
      return 'Sp. Boiler';
    default:
      return level;
  }
}

/** "12 h" / "—" study-hours label. */
export function studyHoursLabel(hours: number | null | undefined): string {
  if (hours == null || hours <= 0) return '—';
  return `${hours} h`;
}

/** "45 questions" / null. */
export function examQuestionsLabel(count: number | null | undefined): string | null {
  if (count == null || count <= 0) return null;
  return `${count} question${count === 1 ? '' : 's'}`;
}

/**
 * Canonical user-facing vocabulary for the content tiers under a paper
 * (CLAUDE.md §8 / Phase 8 §B.1). The DB has exactly two content tiers under a
 * paper — Chapter (top-level topics) and Objective (child topics). "topic" and
 * "unit" are retired from the UI; engine internals keep `section`/`SectionNode`.
 */
export const TIER_LABELS = {
  class: { one: 'Class', many: 'Classes' },
  paper: { one: 'Paper', many: 'Papers' },
  chapter: { one: 'Chapter', many: 'Chapters' },
  objective: { one: 'Objective', many: 'Objectives' },
  lesson: { one: 'Lesson', many: 'Lessons' },
} as const;

/** "Paper 4A1: Boilers" when a code exists, else the bare title. */
export function paperLabel(code: string | null, title: string): string {
  return code ? `Paper ${code}: ${title}` : title;
}

/** "3 of 6 chapters" chapter-completion rollup. */
export function chapterRollupLabel(done: number, total: number): string {
  return `${done} of ${total} chapters`;
}

export type { BreadcrumbItem } from '@/components/ui/breadcrumb';
import type { BreadcrumbItem } from '@/components/ui/breadcrumb';

/**
 * Builds the breadcrumb trail for a lesson/objective page (spec Part 2.3).
 *
 * Desktop (full): Class home › [Paper code] › Section/Chapter › Objective
 * Mobile (compact): just the parent chapter label (rendered by Breadcrumb with variant="compact")
 *
 * Returns the full trail; the Breadcrumb component handles truncation.
 */
export function buildBreadcrumb(objective: {
  id: string;
  title: string;
  sectionTitle: string;
  sectionId?: string | null;
  paperCode?: string | null;
  classLevel?: ClassLevel | null;
}): BreadcrumbItem[] {
  const items: BreadcrumbItem[] = [];

  // Class home is always the root.
  items.push({ label: 'Class home', href: '/learn' });

  // Paper level (if we have a paper code). No href: there is no paper-scoped
  // page, and /learn is already the root "Class home" crumb above — a second
  // link to it read as a redundant/dead crumb.
  if (objective.paperCode) {
    items.push({ label: `Paper ${objective.paperCode}` });
  }

  // Chapter / section level. NO href: /learn/chapter/[id] is the graded CHAPTER
  // EXAM, not a chapter overview, and a breadcrumb must never launch a timed
  // assessment when the user clicks an ancestor to go "up". Plain-text crumb.
  if (objective.sectionTitle) {
    items.push({ label: objective.sectionTitle });
  }

  // Objective (current page — no href).
  items.push({ label: objective.title });

  return items;
}
