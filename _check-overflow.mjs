import { chromium } from '@playwright/test';

const PAGES = ['/', '/pricing', '/courses', '/science', '/tools', '/onboarding', '/login'];
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2 });

for (const path of PAGES) {
  await page.goto(`http://localhost:3000${path}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1800);
  // Scroll through so lazy/reveal content mounts before measuring.
  const h = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < h; y += 600) { await page.evaluate((yy) => window.scrollTo(0, yy), y); await page.waitForTimeout(100); }
  const { scrollW, clientW, offenders } = await page.evaluate(() => {
    const clientW = document.documentElement.clientWidth;
    const scrollW = document.documentElement.scrollWidth;
    const offenders = [];
    if (scrollW > clientW) {
      for (const el of document.querySelectorAll('body *')) {
        const r = el.getBoundingClientRect();
        if (r.right > clientW + 1 && r.width > 40) {
          offenders.push(`${el.tagName.toLowerCase()}.${String(el.className).slice(0, 60)} right=${Math.round(r.right)}`);
          if (offenders.length >= 5) break;
        }
      }
    }
    return { scrollW, clientW, offenders };
  });
  console.log(`${path}: scrollW=${scrollW} clientW=${clientW} ${scrollW > clientW ? 'OVERFLOW! ' + offenders.join(' | ') : 'ok'}`);
}
await browser.close();
