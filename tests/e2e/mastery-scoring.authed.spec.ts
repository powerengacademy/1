import { test, expect } from '@playwright/test';

/**
 * Job 1 regression: the lesson completion must reflect ACTUAL mastery performance.
 * (Reported bug: answering wrong showed "1/1 100% mastered".)
 *
 * Walks a real lesson to the completion screen, tallying the mastery-check answers
 * by reading the per-question feedback, then asserts the displayed "Mastery check
 * X/Y" equals what actually happened — and that a single-question check never reads
 * as "Objective mastered".
 */
test('mastery completion shows the real score, not a fake 100%/mastered', async ({ page }) => {
  // Reduced motion -> instant chunk transitions -> a deterministic walk.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/learn', { waitUntil: 'domcontentloaded' });

  const hrefs = await page
    .locator('a[href^="/learn/"]')
    .evaluateAll((as) =>
      as.map((a) => a.getAttribute('href')).filter((h): h is string => !!h && /\/learn\/[0-9a-f]{8}-/.test(h)),
    );
  expect(hrefs.length).toBeGreaterThan(0);
  await page.goto(hrefs[0]!, { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: /start the lesson/i }).click();

  let masteryCorrect = 0;
  let masteryTotal = 0;
  let reachedDone = false;

  for (let i = 0; i < 60; i++) {
    const body = (await page.locator('body').innerText()).toLowerCase();
    if (/objective complete|objective mastered/.test(body)) {
      reachedDone = true;
      break;
    }
    const inMastery = /mastery check/.test(body) && /no hints now/.test(body);

    const radios = page.getByRole('radio');
    const checkAnswer = page.getByRole('button', { name: /check answer/i });
    const checkBtn = page.getByRole('button', { name: /^check$/i });
    const cont = page.getByRole('button', { name: /^continue$/i });

    if (await checkAnswer.count()) {
      // A practice or mastery question (the scored QuestionCard).
      if (await radios.count()) await radios.first().click();
      await checkAnswer.first().click();
      if (inMastery) {
        masteryTotal += 1;
        if (await page.getByText(/correct — well reasoned/i).count()) masteryCorrect += 1;
      }
      const next = page.getByRole('button', { name: /next|see result|to the mastery check/i });
      if (await next.count()) await next.first().click();
    } else if (await checkBtn.count()) {
      // A formative quick-check (CheckCard).
      if (await radios.count()) await radios.first().click();
      await checkBtn.first().click();
      const next = page.getByRole('button', { name: /got it|keep going|^continue$/i });
      if (await next.count()) await next.first().click();
    } else if (await cont.count()) {
      await cont.first().click();
    } else {
      break;
    }
    await page.waitForTimeout(120);
  }

  expect(reachedDone, 'walk reached the completion screen').toBe(true);
  expect(masteryTotal, 'answered at least one mastery question').toBeGreaterThan(0);

  // The completion's mastery score equals what the learner actually did.
  await expect(
    page.getByText(new RegExp(`\\b${masteryCorrect}/${masteryTotal}\\b`)).first(),
  ).toBeVisible();

  // A single-question mastery check can never declare "Objective mastered".
  if (masteryTotal < 2) {
    await expect(page.getByText(/objective mastered/i)).toHaveCount(0);
  }
  // And if not every mastery question was correct, it is never "mastered".
  if (masteryCorrect < masteryTotal) {
    await expect(page.getByText(/objective mastered/i)).toHaveCount(0);
  }
});
