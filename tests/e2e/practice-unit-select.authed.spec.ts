import { test, expect } from '@playwright/test';

/**
 * QA #5 — adaptive practice must let the student OPTIONALLY narrow drilling to a
 * SPECIFIC unit/topic, not only the auto-selected adaptive pool. This walks the
 * picker: open it, choose the first concrete unit, and assert practice actually
 * scopes to it — the URL gains `?topic=<id>` AND the heading becomes
 * "Practice: <unit>". The default ("All topics / adaptive") stays the baseline.
 *
 * Data-agnostic: the available units depend on whether the verified bank or the
 * demo set is serving, so we read the unit name from the picker itself rather
 * than hard-coding it.
 */
test('practice: student can pick a specific unit and practice scopes to it', async ({ page }) => {
  await page.goto('/practice', { waitUntil: 'domcontentloaded' });

  // Default state: the adaptive pool, no topic scoping in the URL.
  await expect(page.getByRole('heading', { name: /adaptive practice/i })).toBeVisible();
  expect(new URL(page.url()).searchParams.has('topic')).toBe(false);

  // The optional objective picker (Radix Select, exposed as a combobox).
  const picker = page.getByRole('combobox', { name: /choose an objective to practice/i });
  await expect(picker).toBeVisible();
  await picker.click();

  // Options: "All objectives (adaptive)" plus one per servable objective. Grab the
  // first concrete objective (skip the default) and remember its label.
  const allOption = page.getByRole('option', { name: /all objectives/i });
  await expect(allOption).toBeVisible();

  const unitOption = page.getByRole('option').filter({ hasNotText: /all objectives/i }).first();
  const unitName = (await unitOption.textContent())?.trim() ?? '';
  expect(unitName.length).toBeGreaterThan(0);
  await unitOption.click();

  // Practice scoped to that unit: URL carries ?topic= and the heading names it.
  await expect.poll(() => new URL(page.url()).searchParams.has('topic')).toBe(true);
  await expect(page.getByRole('heading', { name: new RegExp(`Practice: ${escapeRegExp(unitName)}`, 'i') })).toBeVisible();

  // The picker reflects the active unit as its current value (not the default).
  await expect(page.getByRole('combobox', { name: /choose an objective to practice/i })).toContainText(
    unitName,
  );
});

/** Escape a unit title so it is safe to embed in a RegExp. */
function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
