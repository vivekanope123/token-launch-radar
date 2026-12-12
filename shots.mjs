// Take the four token-radar screenshots with Playwright Chromium.
// Run after `npx playwright install chromium`:
//   node shots.mjs
// Reads out/dashboard/index.html (built by main.ts) and writes
// screenshots/1-board.png (board), 2-detail.png (protocol detail view),
// 3-filtered.png (filtered view), 4-evidence.png (evidence panel).
// Viewport 1440x900, the gate's caps. Full-quality PNGs: radar-6 does
// not palette-quantize, so the dossier carries readable evidence.
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const page_url = `file://${join(here, 'out/dashboard/index.html')}`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto(page_url);
await page.waitForTimeout(800);

// 1. The board, top of the page.
await page.screenshot({ path: join(here, 'screenshots/1-board.png') });

// 2. A protocol's detail view: click the first row, wait for the dialog.
await page.click('tbody tr');
await page.waitForTimeout(500);
await page.screenshot({ path: join(here, 'screenshots/2-detail.png') });
await page.keyboard.press('Escape');
await page.waitForTimeout(300);

// 3. A filtered view: category Lending, sorted by implied value.
await page.selectOption('#category', { label: 'Lending' });
await page.waitForTimeout(500);
await page.screenshot({ path: join(here, 'screenshots/3-filtered.png') });

// 4. The evidence panel: calibration, coefficients, dropped terms.
await page.goto(page_url + '#evidence=1');
await page.waitForTimeout(800);
await page.screenshot({ path: join(here, 'screenshots/4-evidence.png') });

await browser.close();
console.log('shots: 1-board.png, 2-detail.png, 3-filtered.png, 4-evidence.png written');
