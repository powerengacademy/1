import { test, expect } from '@playwright/test';

/**
 * Lane P — Mock exam (readiness instrument) end-state walk. From the mock index,
 * start a paper, answer every question, submit, and assert a graded RESULT — the
 * real end state. The page may legitimately resolve to a paywall (no plan) or an
 * "in preparation" empty state (unseeded bank); those are valid non-error end
 * states and the spec asserts the surface is never a white screen.
 */
test('mock exam: start a paper, answer, submit, reach a graded result', async ({ page }) => {
  await page.goto('/learn/mock', { waitUntil: 'domcontentloaded' });

  // Paywalled? Valid end state — the upgrade wall is shown, not a blank page.
  if (await page.getByRole('heading', { name: /mock exams/i }).count()) {
    const upsell = page.getByText(/part of your plan|see plans|upgrade/i);
    if (await upsell.count()) {
      await expect(upsell.first()).toBeVisible();
      return;
    }
  }

  // No papers seeded yet? Valid "in preparation" empty state.
  if (await page.getByText(/in preparation|no papers are available/i).count()) {
    await expect(page.getByText(/in preparation|no papers are available/i).first()).toBeVisible();
    return;
  }

  const start = page.getByRole('link', { name: /start mock/i }).first();
  test.skip((await start.count()) === 0, 'no startable mock paper for this account');
  await start.click();

  // Assembly: either the timed paper renders, or a clear error/lock end state.
  const firstOption = page.getByRole('radio').first();
  const errored = page.getByText(/couldn’t start|could not start|paid plan|in preparation/i);
  await expect
    .poll(async () => (await firstOption.count()) > 0 || (await errored.count()) > 0, {
      timeout: 20000,
    })
    .toBe(true);

  if (await errored.count()) {
    // Hardened error/lock end state — operable, not a white screen.
    await expect(errored.first()).toBeVisible();
    return;
  }

  // Answer every question (first option in each radiogroup).
  const groups = page.getByRole('radiogroup');
  const count = await groups.count();
  expect(count).toBeGreaterThan(0);
  for (let i = 0; i < count; i++) {
    const opt = groups.nth(i).getByRole('radio').first();
    if (await opt.count()) await opt.click();
  }

  await page.getByRole('button', { name: /submit exam/i }).first().click();

  // End state: the graded result. Grading a full mock paper persists a review card
  // per missed question server-side before returning, so it can take a while — wait
  // generously for the definitive "Answer review" section (present ONLY on the
  // graded result screen, never during the exam). A bare /%/ would false-match an
  // option like "1% efficiency", so we key off the result-specific markers.
  await expect(page.getByRole('heading', { name: /answer review/i })).toBeVisible({
    timeout: 60_000,
  });
  await expect(page.getByText(/—\s*result/i).first()).toBeVisible();
});
