import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';

/**
 * Flow regression: a chapter exam ASSEMBLES from the real bank (proves the
 * content-gate/service-role fix reaches exam assembly, not just practice),
 * is answerable, and GRADES to a pass/fail result. Resolves a real section id
 * at runtime so it isn't tied to a hard-coded uuid.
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

test('chapter exam: assembles real questions, grades, shows result', async ({ page }) => {
  const e = env();
  test.skip(!e.NEXT_PUBLIC_SUPABASE_URL || !e.SUPABASE_SERVICE_ROLE_KEY, 'no service creds');
  const admin = createClient(e.NEXT_PUBLIC_SUPABASE_URL!, e.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });

  const { data: course } = await admin.from('courses').select('id').eq('slug', 'fourth-class').single();
  const { data: objs } = await admin
    .from('topics')
    .select('parent_topic_id')
    .eq('course_id', (course as { id: string }).id)
    .not('parent_topic_id', 'is', null);
  const sectionId = (objs as { parent_topic_id: string }[] | null)?.find((o) => o.parent_topic_id)?.parent_topic_id;
  test.skip(!sectionId, 'no section with objectives');

  await page.goto(`/learn/chapter/${sectionId}`, { waitUntil: 'domcontentloaded' });

  // Assembly produced a real exam (questions render).
  await expect(page.getByRole('radio').first()).toBeVisible({ timeout: 15000 });

  // Answer every question (pick the first option in each group).
  const groups = page.getByRole('radiogroup');
  const gc = await groups.count();
  expect(gc).toBeGreaterThan(0);
  for (let i = 0; i < gc; i++) {
    const opt = groups.nth(i).getByRole('radio').first();
    if (await opt.count()) await opt.click();
  }

  await page.getByRole('button', { name: /submit|finish|grade/i }).first().click();

  // Graded to a result.
  await expect(page.getByText(/passed|below pass|score|%/i).first()).toBeVisible({ timeout: 15000 });
});
