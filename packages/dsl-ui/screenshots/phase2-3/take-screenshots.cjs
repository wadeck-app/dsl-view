const path = require('node:path');

// Directory of the playwright-core package (the one bundled with agent-browser works).
const playwrightCorePath = process.env.PLAYWRIGHT_CORE_PATH;
if (!playwrightCorePath) {
  throw new Error('PLAYWRIGHT_CORE_PATH is not set: point it to the playwright-core package directory.');
}
const { chromium } = require(playwrightCorePath);

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  await page.setViewportSize({ width: 1280, height: 720 });

  // Screenshot 1: RelativeDate
  await page.goto('http://localhost:6006/iframe.html?id=display-relativedate--two-hours-ago', { waitUntil: 'networkidle' });
  await page.screenshot({ path: path.join(__dirname, 'relativedate-fixed.png') });
  console.log('relativedate done');

  // Screenshot 2: FilterBar
  await page.goto('http://localhost:6006/iframe.html?id=table-filterbar--default', { waitUntil: 'networkidle' });
  await page.screenshot({ path: path.join(__dirname, 'filterbar-fixed.png') });
  console.log('filterbar done');

  // Screenshot 3: StatTile
  await page.goto('http://localhost:6006/iframe.html?id=layout-stattile--dashboard-row', { waitUntil: 'networkidle' });
  await page.screenshot({ path: path.join(__dirname, 'stattile-fixed.png') });
  console.log('stattile done');

  await browser.close();
})().catch(e => { console.error(e.message); process.exit(1); });
