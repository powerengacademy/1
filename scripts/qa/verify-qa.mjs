import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';

// Credentials come from the environment / .env.local — never hard-code them here.
const fileEnv = Object.fromEntries(
  readFileSync('.env.local', 'utf8')
    .split('\n')
    .map((l) => l.match(/^([A-Z0-9_]+)=(.*)$/))
    .filter(Boolean)
    .map((m) => [m[1], m[2].trim().replace(/^["']|["']$/g, '')]),
);
const EMAIL = process.env.E2E_EMAIL ?? fileEnv.E2E_EMAIL ?? 'e2e@powerengacademy.test';
const PASSWORD = process.env.E2E_PASSWORD ?? fileEnv.E2E_PASSWORD;
if (!PASSWORD) throw new Error('E2E_PASSWORD missing — set it in .env.local');

const OUT = 'C:/Users/nidal/AppData/Local/Temp/claude/C--Users-nidal/50c7cdbf-b0c7-45bd-922d-335287d6e61a/scratchpad/qa';
const BASE = 'http://localhost:3000';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();

// Login as the fixture user.
await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1500);
await page.getByLabel(/email/i).fill(EMAIL);
await page.getByLabel(/password/i).fill(PASSWORD);
await page.getByRole('button', { name: /sign in/i }).click();
await page.waitForURL(/academy|learn|dashboard/, { timeout: 30000 });
console.log('logged in');

// 1. /learn — readiness unit list + no sticky.
await page.goto(`${BASE}/learn`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2500);
const h = await page.evaluate(() => document.documentElement.scrollHeight);
for (let y = 0; y < h; y += 600) { await page.evaluate((yy) => window.scrollTo(0, yy), y); await page.waitForTimeout(120); }
await page.screenshot({ path: `${OUT}/learn-m-full.png`, fullPage: true });
console.log('learn ok');

// 2. /exam — paper picker screen.
await page.goto(`${BASE}/exam`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2000);
await page.screenshot({ path: `${OUT}/exam-picker-m.png` });
// Pick the first paper.
const paperBtn = page.getByRole('link', { name: /4A/ }).first();
if (await paperBtn.count()) {
  await paperBtn.click();
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${OUT}/exam-runner-top-m.png` });
  // Scroll to see question + map below it.
  await page.evaluate(() => window.scrollTo(0, 600));
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/exam-runner-map-m.png` });
}
console.log('exam ok');

// 3. /tutor — optional objective + grouped select.
await page.goto(`${BASE}/tutor`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2200);
await page.screenshot({ path: `${OUT}/tutor-general-m.png` });
console.log('tutor ok');

// 4. /practice — grouped picker (open it).
await page.goto(`${BASE}/practice`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2200);
const trigger = page.locator('#practice-topic');
if (await trigger.count()) {
  await trigger.click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${OUT}/practice-picker-open-m.png` });
}
console.log('practice ok');

await browser.close();
console.log('QA VERIFY DONE');
