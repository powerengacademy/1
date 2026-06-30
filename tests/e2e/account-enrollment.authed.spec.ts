import { test, expect } from '@playwright/test';

/**
 * QA #2 / #3 — the logged-in "My Courses" + enrollment/subscription management
 * surface on /account.
 *
 * What this locks down (the END STATE, resilient to seed data):
 *  - A signed-in learner sees their account/My-Courses view, NOT the public
 *    marketing funnel ("Start free" / sign-up CTAs). This is the fix for #2.
 *  - The real management controls are present: ADD a course, the subscription
 *    (manage/cancel) surface, and — when an enrollment exists — DROP. (#3)
 *  - It is resilient if the seeded user has NO enrollment: it then asserts the
 *    empty "add a course" state instead of a course list.
 *  - The stale "target class" surface is gone from the account page.
 */

test.describe('account / My Courses (logged in)', () => {
  test('shows enrolled courses + management controls, not the marketing funnel', async ({
    page,
  }) => {
    await page.goto('/account', { waitUntil: 'domcontentloaded' });

    // The page rendered its own heading (not a redirect to login / marketing).
    await expect(page).toHaveURL(/\/account/);
    await expect(page.getByRole('heading', { name: /account & courses/i })).toBeVisible();

    // The "My courses" section heading is present.
    await expect(page.getByRole('heading', { name: /^my courses$/i })).toBeVisible();

    // ADD a course is always available (deep-links to the catalog, not the funnel).
    const addLinks = page.getByRole('link', { name: /add a course/i });
    await expect(addLinks.first()).toBeVisible();
    await expect(addLinks.first()).toHaveAttribute('href', '/courses');

    // The subscription management surface is present in SOME form: either a
    // "Manage / cancel subscription" button (has a customer/sub) or a clear
    // not-configured / no-subscription notice. Never a crash, never the funnel.
    const manageBtn = page.getByRole('button', { name: /manage \/ cancel subscription/i });
    const subHeading = page.getByRole('heading', { name: /^subscription$/i });
    const noSubNotice = page.getByText(
      /subscription management isn.t configured|don.t have a subscription to manage/i,
    );
    const hasManage = (await manageBtn.count()) > 0;
    if (hasManage) {
      await expect(subHeading).toBeVisible();
    } else {
      await expect(noSubNotice.first()).toBeVisible();
    }

    // Resilient to seed data — three valid end states: an enrollment-backed course
    // (Continue + Drop), a plan-included course (Continue, no Drop — nothing to
    // remove), or the empty "you're not enrolled" state. Every course row renders a
    // Continue entry, so that's the reliable "a course is shown" signal.
    const continueLink = page.getByRole('link', { name: /^continue$/i });
    const emptyState = page.getByText(/you.re not enrolled in a course yet/i);
    if ((await continueLink.count()) > 0) {
      await expect(continueLink.first()).toBeVisible();
    } else {
      await expect(emptyState).toBeVisible();
    }

    // This is NOT the public marketing catalog/funnel: no "Start free" CTA and no
    // unauthenticated "Log in" prompt on the account surface.
    await expect(page.getByRole('link', { name: /^start free$/i })).toHaveCount(0);
    await expect(page.getByText(/start studying free/i)).toHaveCount(0);

    // The stale "target class" surface was removed from the account page.
    await expect(page.getByLabel(/target class/i)).toHaveCount(0);
    await expect(page.getByText(/^target class$/i)).toHaveCount(0);
  });

  test('Drop course asks for confirmation before removing the enrollment', async ({ page }) => {
    await page.goto('/account', { waitUntil: 'domcontentloaded' });

    const dropBtn = page.getByRole('button', { name: /drop course|^drop /i }).first();
    if ((await dropBtn.count()) === 0) {
      // No enrollment to drop for this seeded user — nothing to confirm. The
      // empty state is covered by the first test; skip the destructive path.
      test.skip(true, 'Seeded user has no enrollment to drop.');
      return;
    }

    await dropBtn.click();

    // A confirmation dialog appears; the enrollment is NOT removed yet.
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText(/this removes your enrollment/i)).toBeVisible();

    // Backing out keeps the course (no destructive action without confirmation).
    await dialog.getByRole('button', { name: /keep course/i }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    // The course row is still there after cancelling.
    await expect(page.getByRole('button', { name: /drop course|^drop /i }).first()).toBeVisible();
  });

  test('the avatar menu points "My courses" at the account view, not the public catalog', async ({
    page,
  }) => {
    await page.goto('/learn', { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: /account menu/i }).click();

    const myCourses = page.getByRole('menuitem', { name: /my courses/i });
    await expect(myCourses).toBeVisible();
    await expect(myCourses).toHaveAttribute('href', '/account');

    // The old "Browse courses" funnel entry is gone from the menu.
    await expect(page.getByRole('menuitem', { name: /browse courses/i })).toHaveCount(0);
  });

  /**
   * Fix #7 — the legacy /billing page is retired and redirects to /account,
   * preserving any ?checkout=... query so the post-checkout acknowledgement (now
   * owned by /account) still shows. No raw courseId UUIDs anywhere.
   */
  test('/billing redirects to /account (legacy route retired)', async ({ page }) => {
    await page.goto('/billing', { waitUntil: 'domcontentloaded' });
    await expect(page).toHaveURL(/\/account(\?|$)/);
    await expect(page.getByRole('heading', { name: /account & courses/i })).toBeVisible();
  });

  test('/billing?checkout=success forwards the query → /account shows the success callout', async ({
    page,
  }) => {
    await page.goto('/billing?checkout=success', { waitUntil: 'domcontentloaded' });
    await expect(page).toHaveURL(/\/account\?checkout=success/);
    // The checkout acknowledgement (ported from the old /billing page) renders here.
    await expect(page.getByText(/payment received/i)).toBeVisible();
  });
});
