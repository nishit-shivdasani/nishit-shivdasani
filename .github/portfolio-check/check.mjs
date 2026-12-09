/**
 * Nightly end-to-end checks of the portfolio site with Playwright.
 *
 * Runs a fixed set of checks, appends the result to
 * assets/portfolio-checks.json (last 30 runs kept), and redraws
 * assets/portfolio-status-{dark,light}.svg for the profile README.
 *
 * Exit code is 0 even when checks fail: a failing site is a result to
 * publish, not a broken workflow. It is non-zero only if the run itself
 * could not complete.
 */
import { chromium, devices } from 'playwright';
import { readFile, writeFile } from 'node:fs/promises';
import { renderStatus } from './render.mjs';

const SITE = process.env.SITE_URL ?? 'https://nishit-shivdasani-portfolio.vercel.app';
const HISTORY = 'assets/portfolio-checks.json';
const KEEP = 30;
const LOAD_BUDGET_MS = 3000;

const checks = [];
const check = async (name, fn) => {
  const started = Date.now();
  try {
    const detail = await fn();
    checks.push({ name, ok: true, ms: Date.now() - started, detail: detail ?? '' });
  } catch (err) {
    checks.push({ name, ok: false, ms: Date.now() - started, detail: String(err.message ?? err).slice(0, 200) });
  }
};
const assert = (cond, msg) => {
  if (!cond) throw new Error(msg);
};

const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const context = await browser.newContext();
const page = await context.newPage();
const consoleErrors = [];
page.on('console', (m) => m.type() === 'error' && consoleErrors.push(m.text()));
page.on('pageerror', (e) => consoleErrors.push(e.message));

let loadMs = null;

await check('Home page loads', async () => {
  const res = await page.goto(SITE, { waitUntil: 'load', timeout: 30000 });
  assert(res && res.ok(), `HTTP ${res?.status()}`);
  const h1 = await page.locator('h1').first().innerText();
  assert(/Nishit/i.test(h1), 'name heading missing');
  loadMs = await page.evaluate(() => {
    const [nav] = performance.getEntriesByType('navigation');
    return Math.round(nav.loadEventEnd - nav.startTime);
  });
});

await check(`Loads in under ${LOAD_BUDGET_MS / 1000} s`, async () => {
  assert(loadMs !== null, 'no timing');
  assert(loadMs < LOAD_BUDGET_MS, `${loadMs} ms`);
  return `${loadMs} ms`;
});

await check('In-page links reach their sections', async () => {
  const anchors = await page.$$eval('a[href^="#"]', (as) => [...new Set(as.map((a) => a.getAttribute('href')))]);
  const missing = await page.evaluate(
    (ids) => ids.filter((h) => h.length > 1 && !document.getElementById(decodeURIComponent(h.slice(1)))),
    anchors,
  );
  assert(missing.length === 0, `missing ${missing.join(', ')}`);
  return `${anchors.length} links`;
});

await check('No console errors', async () => {
  assert(consoleErrors.length === 0, consoleErrors[0]);
});

// Every same-site page linked from the home page must answer 200.
const origin = new URL(SITE).origin;
const internal = await page
  .$$eval('a[href]', (as) => as.map((a) => a.href))
  .then((hrefs) => [...new Set(hrefs.filter((h) => h.startsWith(origin)).map((h) => h.split('#')[0]))])
  .catch(() => []);

await check('Case studies open', async () => {
  const studies = internal.filter((u) => u.includes('/case-studies/'));
  assert(studies.length > 0, 'no case-study links found');
  for (const url of studies) {
    const res = await context.request.get(url);
    assert(res.ok(), `${new URL(url).pathname} answered ${res.status()}`);
  }
  return `${studies.length} pages`;
});

await check('Résumé PDF downloads', async () => {
  const pdf = internal.find((u) => u.toLowerCase().endsWith('.pdf'));
  assert(pdf, 'no résumé link');
  const res = await context.request.get(pdf);
  assert(res.ok(), `HTTP ${res.status()}`);
  assert((res.headers()['content-type'] ?? '').includes('pdf'), 'not a PDF');
});

await check('Contact links are valid', async () => {
  const mail = await page.$$eval('a[href^="mailto:"]', (as) => as.map((a) => a.getAttribute('href')));
  assert(mail.length > 0, 'no email link');
  assert(mail.every((m) => /^mailto:[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(m)), 'malformed email link');
});

await check('Fits a phone screen', async () => {
  const phone = await browser.newContext({ ...devices['Pixel 7'] });
  const p = await phone.newPage();
  await p.goto(SITE, { waitUntil: 'load', timeout: 30000 });
  const overflow = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  await phone.close();
  assert(overflow <= 1, `${overflow}px horizontal overflow`);
});

await browser.close();

const run = {
  at: new Date().toISOString(),
  passed: checks.filter((c) => c.ok).length,
  total: checks.length,
  loadMs,
  checks,
};

let history = [];
try {
  history = JSON.parse(await readFile(HISTORY, 'utf8'));
} catch {
  // first run
}
history = [...history, run].slice(-KEEP);
await writeFile(HISTORY, `${JSON.stringify(history, null, 2)}\n`);

for (const theme of ['dark', 'light']) {
  await writeFile(`assets/portfolio-status-${theme}.svg`, renderStatus(history, theme, SITE));
}

for (const c of checks) console.log(`${c.ok ? 'PASS' : 'FAIL'}  ${c.name}${c.detail ? `  (${c.detail})` : ''}`);
console.log(`${run.passed}/${run.total} passed`);
