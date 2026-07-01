import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';

/**
 * Flow regression (content gate + SRS review display): practice serves the REAL
 * verified bank (not the demo loop), and the review queue surfaces the learner's
 * REAL due cards — never the demo/sample queue (the "1 of 1000 / not verified"
 * bug). A due card is seeded directly (practice does not itself seed SRS today —
 * see docs/UX_AUDIT_FINDINGS.md), so this isolates the review-display fix.
 */
function env(): Record<string, string> {
  try {
    const t = readFileSync('.env.local', 'utf8');
    const o: Record<string, string> = {};
    for (const l of t.split('\n')) {
      const m = l.match(/^([A-Z0-9_]+)=(.*)$/);
      if (m) o[m[1]!] = m[2]!.trim().replace(/^["']|["']$/g, '');
    }
    return o;
  } catch {
    return {};
  }
}

test('practice serves real content; the review queue shows real due cards (never demo)', async ({
  page,
}) => {
  const e = env();
  test.skip(
    !e.NEXT_PUBLIC_SUPABASE_URL || !e.SUPABASE_SERVICE_ROLE_KEY,
    'needs Supabase service role',
  );
  const admin = createClient(e.NEXT_PUBLIC_SUPABASE_URL!, e.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false },
  });
  const { data: users } = await admin.auth.admin.listUsers({ perPage: 200 });
  const uid = users.users.find((u) => u.email === 'e2e@powerengacademy.test')?.id;
  test.skip(!uid, 'e2e user not found');

  // Clean slate for this user's SRS cards.
  await admin.from('srs_cards').delete().eq('user_id', uid!);

  // Practice serves the real verified bank — not the unverified demo loop.
  await page.goto('/practice', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('radio').first()).toBeVisible();
  await expect(page.getByText(/Demo questions \(not verified\)/)).toHaveCount(0);

  // Seed one REAL due card (a verified 4th-class question, due today).
  const { data: q } = await admin
    .from('questions')
    .select('id')
    .eq('class_level', '4th')
    .eq('verification_status', 'human_verified')
    .eq('status', 'published')
    .limit(1);
  const qid = (q as { id: string }[] | null)?.[0]?.id;
  test.skip(!qid, 'no verified 4th-class question to seed a card');
  await admin
    .from('srs_cards')
    .upsert({ user_id: uid!, question_id: qid! }, { onConflict: 'user_id,question_id' });

  // The review queue must surface the learner's REAL card — never the demo queue,
  // and not "all caught up" (the seeded card is due today).
  await page.goto('/review', { waitUntil: 'domcontentloaded' });
  await expect(page.getByText(/demo review queue/i)).toHaveCount(0);
  await expect(page.getByText(/all caught up/i)).toHaveCount(0);
  await expect(page.getByRole('radio').first()).toBeVisible();
});
