import { test, expect } from '@playwright/test';

/**
 * Lane P — Review (SRS) end-state walk. The due-today queue is data-dependent, so
 * this asserts the page resolves to ONE of its two valid END STATES and never a
 * white screen:
 *   - "All caught up" (EmptyState) when nothing is due, or
 *   - a workable card surface that, when ratings are applied, reaches
 *     "Review complete".
 * Either way the spaced-repetition session is operable and the per-card
 * "Report a problem" control is present when cards exist.
 */
test('review: resolves to a working queue or the caught-up empty state', async ({ page }) => {
  await page.goto('/review', { waitUntil: 'domcontentloaded' });

  // A real signed-in learner must NEVER see the demo/sample queue (the "1 of 1000
  // / not verified" bug) — only their real cards, or the caught-up empty state.
  await expect(page.getByText(/demo review queue/i)).toHaveCount(0);

  const caughtUp = page.getByText(/all caught up/i);
  const firstOption = page.getByRole('radio').first();

  // Wait until EITHER the empty state OR the first card has rendered.
  await expect
    .poll(async () => (await caughtUp.count()) > 0 || (await firstOption.count()) > 0, {
      timeout: 15000,
    })
    .toBe(true);

  if (await caughtUp.count()) {
    // Nothing-due end state — no white screen, encouraging copy shown.
    await expect(caughtUp).toBeVisible();
    return;
  }

  // There are due cards: the oversight control must be reachable per card.
  await expect(page.getByRole('button', { name: /report a problem/i }).first()).toBeVisible();

  // The queue size is data-dependent (cards accumulate), so we don't drain it —
  // we prove the session is OPERABLE and ADVANCES: rate one card and assert the
  // session moved on (next card, a re-serve of a lapsed card, a set checkpoint,
  // completion, or caught-up).
  const stemBefore = (await page.locator('section h2').first().textContent())?.trim();
  const briefing = page.locator('header[aria-label="Shift briefing"] dl');
  const progressBefore = ((await briefing.textContent()) ?? '').trim();

  await page.getByRole('radio').first().click();
  await page.getByRole('button', { name: /show answer/i }).click();

  // The rating tier mirrors the server's grade clamp: a CORRECT answer offers
  // Again/Hard/Good/Easy; a WRONG one only Again/Hard. "Again" exists in both —
  // wait for the tier to render, then prefer Good when it's offered.
  const again = page.getByRole('button', { name: /^again$/i });
  await expect(again).toBeVisible();
  const good = page.getByRole('button', { name: /^good$/i });
  if (await good.count()) {
    await good.click();
  } else {
    await page.getByRole('button', { name: /^hard$/i }).click();
  }

  await expect
    .poll(
      async () => {
        if ((await page.getByText(/review complete/i).count()) > 0) return true;
        if ((await page.getByText(/re-secured/i).count()) > 0) return true; // set checkpoint
        if ((await caughtUp.count()) > 0) return true;
        const now = (await page.locator('section h2').first().textContent())?.trim();
        if (!!now && now !== stemBefore) return true; // advanced to the next card
        // A lapsed card re-serves the SAME stem at the end of the set — the
        // briefing strip (Card x/y · Reviewed n) still proves the advance.
        const progressNow = ((await briefing.textContent()) ?? '').trim();
        return progressNow !== progressBefore;
      },
      { timeout: 10000 },
    )
    .toBe(true);
});
