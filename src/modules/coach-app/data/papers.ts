/**
 * Which papers have learner-app content, and how to load each one's index (its own chunk).
 * Client-safe: indexes hold titles, figures and answer keys, never topic or question text
 * (that stays behind /api/coach/text; see text-files.ts).
 */
export const PAPER_LOADERS: Record<string, () => Promise<{ default: unknown }>> = {
  '3A2': () => import('./3A2/index.json'),
};
