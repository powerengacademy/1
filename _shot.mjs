import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const OUT = 'C:/Users/nidal/AppData/Local/Temp/claude/C--Users-nidal/50c7cdbf-b0c7-45bd-922d-335287d6e61a/scratchpad/shots';
mkdirSync(OUT, { recursive: true });
const BASE = process.env.SHOT_BASE || 'http://localhost:3000';

const MOBILE = { width: 375, height: 812 };
const DESKTOP = { width: 1440, height: 900 };

const EMAIL = 'e2e@powerengacademy.test';
const PASSWORD = 'Test-Passw0rd1!';

const PUBLIC_PAGES = [
  { name: '01-home', path: '/' },
  { name: '02-pricing', path: '/pricing' },
  { name: '03-courses', path: '/courses' },
  { name: '04-science', path: '/science' },
  { name: '05-onboarding-start', path: '/onboarding' },
  { name: '06-login', path: '/login' },
];

const AUTHED_PAGES = [
  { name: '10-learn', path: '/learn' },
  { name: '11-dashboard', path: '/dashboard' },
  { name: '12-practice', path: '/practice' },
  { name: '13-exam', path: '/exam' },
  { name: '14-review', path: '/review' },
  { name: '15-tutor', path: '/tutor' },
  { name: '16-account', path: '/account' },
  { name: '17-curriculum', path: '/curriculum' },
  { name: '18-bench', path: '/bench' },
  { name: '19-plant-floor', path: '/plant-floor' },
];

// Real users scroll gradually, which lets each section's Framer Motion
// `whileInView` (IntersectionObserver) fire well before it needs to be fully
// visible. A single instant `fullPage` screenshot skips that — anything below
// the original fold would still show its un-animated `initial` state (often
// opacity:0), which looks like "missing content" but isn't. Scroll down in
// steps first so every section's reveal has actually triggered, matching what
// a real visitor sees.
async function scrollThroughPage(page) {
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  const step = 700;
  for (let y = 0; y < height; y += step) {
    await page.evaluate((yy) => window.scrollTo(0, yy), y);
    await page.waitForTimeout(220);
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(400);
}

async function shootSet(page, pages, viewport, tag, fullPage) {
  await page.setViewportSize(viewport);
  for (const p of pages) {
    try {
      await page.goto(`${BASE}${p.path}`, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await page.waitForTimeout(1800);
      if (fullPage) await scrollThroughPage(page);
      await page.screenshot({
        path: `${OUT}/${p.name}-${tag}.png`,
        fullPage,
      });
      console.log(`ok  ${tag}  ${p.name}`);
    } catch (e) {
      console.log(`ERR ${tag}  ${p.name}: ${e.message.split('\n')[0]}`);
    }
  }
}

const browser = await chromium.launch();

// Default media (no reduced-motion emulation) — matches how ~99% of real
// visitors browse, and avoids a Framer-Motion/Playwright reduced-motion
// interaction where mount animations can get stuck at their initial state.
const CONTEXT_OPTS = { deviceScaleFactor: 2 };

const pub = await browser.newPage(CONTEXT_OPTS);
await shootSet(pub, PUBLIC_PAGES, MOBILE, 'm', false);
await shootSet(pub, PUBLIC_PAGES, DESKTOP, 'd', true);
await pub.close();

const authCtx = await browser.newContext(CONTEXT_OPTS);
const login = await authCtx.newPage();
await login.setViewportSize(DESKTOP);
await login.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
await login.fill('input[type=email]', EMAIL);
await login.fill('input[type=password]', PASSWORD);
await login.getByRole('button', { name: 'Sign in' }).click();
await login.waitForURL(/\/(academy|learn|dashboard)/, { timeout: 20000 });
console.log('logged in as', EMAIL);

await shootSet(login, AUTHED_PAGES, MOBILE, 'm', false);
await shootSet(login, AUTHED_PAGES, DESKTOP, 'd', true);

await browser.close();
console.log('ALL DONE');
