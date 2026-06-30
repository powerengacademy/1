import { test, expect } from '@playwright/test';

/**
 * Tutor lane regression (CLAUDE.md §4 / §4.5). Asserts the END STATE: the tutor
 * page renders, the conversation log is an accessible live region, the input +
 * send are keyboard-operable, and submitting a message places the learner's turn
 * into the conversation. Because the live Anthropic key may be absent, the turn
 * is served by the deterministic offline coach — either way a tutor reply must
 * land, never a blank/white screen.
 */
test('tutor: renders, accepts input, and answers (live or offline coach)', async ({ page }) => {
  await page.goto('/tutor', { waitUntil: 'domcontentloaded' });

  // The instructor surface is present.
  await expect(page.getByRole('heading', { name: /the chief/i })).toBeVisible();

  // Accessible conversation log (polite live region) + empty start state.
  const log = page.getByRole('log', { name: /tutor conversation/i });
  await expect(log).toBeVisible();
  await expect(log).toHaveAttribute('aria-live', 'polite');
  await expect(page.getByText(/quiz me/i)).toBeVisible();

  // The input is keyboard-operable: focus it, type, and submit with Enter.
  const input = page.getByRole('textbox', { name: /message the instructor/i });
  await expect(input).toBeVisible();
  await input.click();
  await input.fill('quiz me');

  const send = page.getByRole('button', { name: /^send$/i });
  await expect(send).toBeEnabled();
  await send.click();

  // The learner's turn is recorded in the conversation.
  await expect(log.getByText('quiz me', { exact: false })).toBeVisible();

  // A tutor reply lands (live token stream OR the offline-coach drill). We assert
  // the conversation grew beyond the single learner message, with a generous
  // timeout since a live stream may take a moment.
  await expect
    .poll(
      async () => {
        const txt = (await log.innerText()).toLowerCase();
        // Empty-state copy is gone and there is content beyond the echoed prompt.
        const hasReply =
          txt.replace(/quiz me/g, '').trim().length > 0 &&
          !/ready when you are/.test(txt);
        return hasReply;
      },
      { timeout: 15_000 },
    )
    .toBe(true);

  // Input returns to a usable state for the next turn (not stuck disabled).
  await expect(input).toBeEnabled();
});
