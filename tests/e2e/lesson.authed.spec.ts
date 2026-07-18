import { test, expect } from '@playwright/test';

/**
 * Flow regression (Phase 2 guided lesson): a learner opens an objective and is
 * TAUGHT and LED — ORIENT -> teach chunks with check-as-you-go -> guided
 * practice / mastery — instead of being dropped into a wall of text or an
 * "ask me a question" box. Walks the real flow and asserts it reaches a later
 * phase (not stuck on the orient screen).
 */
test('guided lesson: orient -> chunks + checks -> practice/mastery', async ({ page }) => {
  // Drive this walk with reduced motion: the lesson runner is reduced-motion-safe,
  // so its chunk cross-fades resolve to the instant final state — the walk steps
  // through phases deterministically instead of racing in-flight transitions.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/learn', { waitUntil: 'domcontentloaded' });
  const link = page
    .locator('a[href^="/learn/"]')
    .filter({ hasNotText: 'Mock' })
    .first();
  // Pick the first objective lesson link (a uuid route, not /learn/mock).
  const hrefs = await page
    .locator('a[href^="/learn/"]')
    .evaluateAll((as) => as.map((a) => a.getAttribute('href')).filter((h): h is string => !!h && /\/learn\/[0-9a-f]{8}-/.test(h)));
  expect(hrefs.length).toBeGreaterThan(0);

  await page.goto(hrefs[0]!, { waitUntil: 'domcontentloaded' });

  // ORIENT screen.
  await expect(page.getByRole('button', { name: /start the lesson/i })).toBeVisible();
  const start = page.getByRole('button', { name: /start the lesson/i });
  await expect(start).toBeVisible();
  await start.click();

  // Walk teach chunks + checks until we leave the teach phase.
  let reachedLater = false;
  for (let i = 0; i < 20; i++) {
    // The redesign cross-fades between chunks (AnimatePresence mode="wait"), so a
    // transition has a brief no-button window. Wait for the next settled state — an
    // action button or a later-phase marker — before acting, so the walk doesn't
    // bail into that transient gap.
    await page
      .waitForFunction(
        () => {
          const t = document.body.innerText.toLowerCase();
          if (/guided practice|mastery check|mastered|almost there|nicely done/.test(t)) return true;
          return Array.from(document.querySelectorAll('button')).some((b) =>
            /^(continue|check|check answer|got it)\b/i.test((b.textContent || '').trim()),
          );
        },
        { timeout: 6000 },
      )
      .catch(() => {});
    const cont = page.getByRole('button', { name: /^continue$/i });
    const check = page.getByRole('button', { name: /^check$/i });
    const checkAns = page.getByRole('button', { name: /check answer/i });
    const body = (await page.locator('body').innerText()).toLowerCase();
    if (/guided practice|mastery check|mastered|almost there|nicely done/.test(body)) {
      reachedLater = true;
      break;
    }
    if (await cont.count()) {
      await cont.first().click();
    } else if (await check.count()) {
      const opt = page.getByRole('radio').first();
      if (await opt.count()) await opt.click();
      await check.first().click();
      const got = page.getByRole('button', { name: /got it|keep going|continue/i });
      if (await got.count()) await got.first().click();
    } else if (await checkAns.count()) {
      const opt = page.getByRole('radio').first();
      if (await opt.count()) await opt.click();
      await checkAns.first().click();
      const nx = page.getByRole('button', { name: /next|mastery|see result/i });
      if (await nx.count()) await nx.first().click();
    } else {
      break;
    }
    await page.waitForTimeout(200);
  }
  expect(reachedLater).toBe(true);
  void link;
});

test('tutor slide-over: "Ask the Chief" opens in-context without leaving the lesson', async ({
  page,
}) => {
  await page.goto('/learn', { waitUntil: 'domcontentloaded' });
  const hrefs = await page
    .locator('a[href^="/learn/"]')
    .evaluateAll((as) =>
      as.map((a) => a.getAttribute('href')).filter((h): h is string => !!h && /\/learn\/[0-9a-f]{8}-/.test(h)),
    );
  expect(hrefs.length).toBeGreaterThan(0);
  await page.goto(hrefs[0]!, { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('button', { name: /start the lesson/i })).toBeVisible();

  const lessonUrl = page.url();
  await page.getByRole('button', { name: /ask the chief/i }).first().click();

  // A centered overlay pops over the lesson (NOT a navigation to /tutor): the
  // embedded Chief chat is there, and the URL is unchanged — the lesson stays
  // mounted behind it.
  const sheet = page.getByRole('dialog');
  await expect(sheet).toBeVisible();
  await expect(sheet.getByPlaceholder(/ask a question/i)).toBeVisible();
  expect(page.url()).toBe(lessonUrl);

  // Closes back to the lesson — the learner never lost their place.
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /start the lesson/i })).toBeVisible();
});
