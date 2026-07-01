import { chromium } from '@playwright/test';

const OUT = 'C:/Users/nidal/AppData/Local/Temp/claude/C--Users-nidal/50c7cdbf-b0c7-45bd-922d-335287d6e61a/scratchpad/versus';
const TARGETS = [
  { name: 'comp-home', url: 'https://powerengineeringpro.com' },
  { name: 'comp-pricing', url: 'https://powerengineeringpro.com/pricing' },
  { name: 'ours-home', url: 'http://localhost:3000/' },
  { name: 'ours-pricing', url: 'http://localhost:3000/pricing' },
];

const browser = await chromium.launch();

async function scrollThrough(page) {
  const h = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < h; y += 700) {
    await page.evaluate((yy) => window.scrollTo(0, yy), y);
    await page.waitForTimeout(180);
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(300);
}

for (const t of TARGETS) {
  // Mobile: viewport-only (what a phone shows on load) + full-page.
  const m = await browser.newPage({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2 });
  try {
    await m.goto(t.url, { waitUntil: 'domcontentloaded', timeout: 45000 });
    await m.waitForTimeout(2500);
    await m.screenshot({ path: `${OUT}/${t.name}-m-fold.png` });
    await scrollThrough(m);
    await m.screenshot({ path: `${OUT}/${t.name}-m-full.png`, fullPage: true });
    console.log(`ok m ${t.name}`);
  } catch (e) {
    console.log(`FAIL m ${t.name}: ${e.message}`);
  }
  await m.close();

  const d = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5 });
  try {
    await d.goto(t.url, { waitUntil: 'domcontentloaded', timeout: 45000 });
    await d.waitForTimeout(2500);
    await d.screenshot({ path: `${OUT}/${t.name}-d-fold.png` });
    await scrollThrough(d);
    await d.screenshot({ path: `${OUT}/${t.name}-d-full.png`, fullPage: true });
    console.log(`ok d ${t.name}`);
  } catch (e) {
    console.log(`FAIL d ${t.name}: ${e.message}`);
  }
  await d.close();
}

await browser.close();
console.log('VERSUS SET DONE');
