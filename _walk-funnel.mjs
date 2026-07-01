import { chromium } from '@playwright/test';

const OUT = 'C:/Users/nidal/AppData/Local/Temp/claude/C--Users-nidal/50c7cdbf-b0c7-45bd-922d-335287d6e61a/scratchpad/funnel';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2 });

await page.goto('http://localhost:3000/onboarding', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1800);

let shot = 0;
const snap = async (label) => {
  shot += 1;
  await page.screenshot({ path: `${OUT}/${String(shot).padStart(2, '0')}-${label}.png`, fullPage: true });
  console.log(`snap ${shot} ${label}`);
};

// Step 1: paper select
await snap('exam-select-initial');
await page.getByRole('radio', { name: /4A/ }).first().click();
await page.waitForTimeout(500);
await page.getByLabel(/First name/i).fill('Alex');
await page.waitForTimeout(300);
await snap('exam-select-filled');
await page.getByRole('button', { name: /4A-style exam question/i }).click();
await page.waitForTimeout(1200);

// Step 2: hook question
await snap('hook-question');
// Answer WRONG on purpose (option A) to see the teaching moment
await page.getByRole('radio').first().click();
await page.waitForTimeout(900);
await snap('hook-answered');
await page.getByRole('button', { name: /baseline|continue/i }).click();
await page.waitForTimeout(1500);

// Steps 3+: walk generically until the price step (max 14 transitions)
for (let i = 0; i < 14; i++) {
  const url = page.url();
  const text = await page.evaluate(() => document.body.innerText.slice(0, 400));
  const label = text.match(/Paper Pass|price|plan/i) ? 'price-step' : `step-${i}`;
  await snap(label);
  if (label === 'price-step') break;

  // Try answering any visible radio, then advance via the most likely CTA.
  const radios = page.getByRole('radio');
  if ((await radios.count()) > 0) {
    try { await radios.first().click({ timeout: 1500 }); await page.waitForTimeout(500); } catch {}
  }
  const btn = page
    .getByRole('button', { name: /continue|next|see|reveal|build|keep going|show|start|choose|that's me|lock/i })
    .first();
  try {
    await btn.click({ timeout: 2500 });
  } catch {
    // Maybe an auto-advancing step (analyzing) — just wait.
  }
  await page.waitForTimeout(2200);
}

// Final state (price / paywall step) — also capture the viewport-only fold.
await page.evaluate(() => window.scrollTo(0, 0));
await page.waitForTimeout(300);
await page.screenshot({ path: `${OUT}/99-final-fold.png` });
console.log('WALK DONE at', page.url());
await browser.close();
