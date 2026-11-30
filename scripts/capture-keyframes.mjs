import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('C:\\nvm4w\\nodejs\\node_modules\\playwright');

const OUT_DIR = path.resolve('d:\\gemini_workspace\\tenflake\\output\\audit');
fs.mkdirSync(OUT_DIR, { recursive: true });

const BASE_URL = process.env.TENFLAKE_URL || 'http://127.0.0.1:5178';

const DESKTOP_SHOTS = [
  { name: '01_warp_0.9s.png', t: 0.9, theme: 'void', ptrX: 0, ptrY: 0, scrollP: 0 },
  { name: '02_lock_2.8s.png', t: 2.8, theme: 'void', ptrX: 0.25, ptrY: -0.15, scrollP: 0 },
  { name: '03_home_void_4.0s.png', t: 4.0, theme: 'void', ptrX: 0.35, ptrY: -0.2, scrollP: 0 },
  { name: '04_home_paper_4.0s.png', t: 4.0, theme: 'paper', ptrX: -0.35, ptrY: 0.2, scrollP: 0 },
];

async function waitForApp(page) {
  await page.evaluate(async () => {
    await Promise.race([
      Promise.all([
        document.fonts.load('700 48px "Space Grotesk"'),
        document.fonts.load('500 12px "JetBrains Mono"'),
        document.fonts.ready,
      ]),
      new Promise((r) => setTimeout(r, 3000)),
    ]);
    const start = performance.now();
    while (!window.__tenflakeReady && performance.now() - start < 8000) {
      await new Promise((r) => setTimeout(r, 40));
    }
  });
}

async function main() {
  const browser = await chromium.launch({
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: true,
    args: ['--window-size=1440,900'],
  });

  // 1. Desktop 1440x900 Keyframe Audit
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });

  await page.goto(`${BASE_URL}/?t=0.0`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await waitForApp(page);

  for (const s of DESKTOP_SHOTS) {
    await page.evaluate(
      async ({ t, theme, ptrX, ptrY, scrollP }) => {
        window.__tenflakeSeek(t, { theme, pointerX: ptrX, pointerY: ptrY, scrollP });
        await new Promise((r) => setTimeout(r, 520)); // allow CSS reveal transition to finish cleanly
        await new Promise((r) => requestAnimationFrame(r));
      },
      s
    );
    const outPath = path.join(OUT_DIR, s.name);
    await page.screenshot({ path: outPath, type: 'png' });
    console.log(`[Desktop] Saved ${s.name} (t=${s.t}s, theme=${s.theme})`);
  }

  // 1b. Desktop Scroll-to-Z Editorial Handover Check (VOID)
  await page.evaluate(async () => {
    window.scrollTo({ top: 760, behavior: 'instant' });
    window.__tenflakeSeek(4.5, { theme: 'void', pointerX: 0, pointerY: 0, scrollP: 0.75 });
    await new Promise((r) => setTimeout(r, 120));
    await new Promise((r) => requestAnimationFrame(r));
  });
  await page.screenshot({ path: path.join(OUT_DIR, '06_scrolled_works_void.png'), type: 'png' });
  console.log('[Desktop] Saved 06_scrolled_works_void.png');

  // 2. Mobile 390x844 Check (4.0s VOID)
  const mobileCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
  });
  const mobilePage = await mobileCtx.newPage();
  mobilePage.on('pageerror', (e) => errors.push(`mobile: ${e.message}`));
  await mobilePage.goto(`${BASE_URL}/?t=4.0`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await waitForApp(mobilePage);
  await mobilePage.evaluate(async () => {
    window.__tenflakeSeek(4.0, { theme: 'void', pointerX: 0.2, pointerY: -0.15, scrollP: 0 });
    await new Promise((r) => setTimeout(r, 520));
    await new Promise((r) => requestAnimationFrame(r));
  });
  await mobilePage.screenshot({ path: path.join(OUT_DIR, '05_mobile_void_4.0s.png'), type: 'png' });
  console.log('[Mobile] Saved 05_mobile_void_4.0s.png');

  await browser.close();

  if (errors.length > 0) {
    console.error('[Errors detected]', errors);
    process.exit(1);
  }
  console.log('[Audit] Zero console/page errors.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
