/* PR-only browser smoke test; no analytics and no requests to external sites.
   Runs against the checked-out branch, never the production URL. */
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { related } = require('../growth-detail.js');
const root = path.resolve(__dirname, '../..');
const out = path.join(root, 'rk-smoke-artifacts');
const data = JSON.parse(fs.readFileSync(path.join(root, 'rankingking/data/daiso.json'), 'utf8'));
const history = JSON.parse(fs.readFileSync(path.join(root, 'rankingking/data/price-history/daiso.json'), 'utf8'));
const candidates = Object.values(data.products).filter(p => related(p, data.products).length &&
  ((history.series || {})[p.id] || []).some(v => typeof v === 'number' && v > 0));
const product = candidates.find(p => ((history.series || {})[p.id] || []).filter(v => typeof v === 'number' && v > 0).length >= 2) || candidates[0];
assert(product, 'No current Daiso item with price history and a related candidate');

const port = 8022;
const base = 'http://127.0.0.1:' + port;
const server = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1', '--directory', root], { stdio: 'ignore' });
async function ready() {
  for (let i = 0; i < 40; i++) {
    try { if ((await fetch(base + '/rankingking/index.html')).ok) return; } catch {}
    await new Promise(r => setTimeout(r, 250));
  }
  throw new Error('Local server did not start');
}

async function check(browser, width, height) {
  const context = await browser.newContext({ viewport: { width, height }, serviceWorkers: 'block' });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*', route => route.request().url().startsWith(base + '/') ? route.continue() : route.abort());
  try {
    await page.goto(base + '/rankingking/?notrack=1#m=daiso&p=' + encodeURIComponent(product.id), { waitUntil: 'domcontentloaded' });
    await page.locator('#growthRelatedTitle').waitFor({ timeout: 20000 });
    await page.waitForFunction(() => !document.querySelector('#growthPriceText').textContent.includes('확인 중'));
    const first = await page.locator('#sheetTitle').innerText();
    assert.equal(first, product.name);
    const rows = await page.locator('.growth-related-item').count();
    assert(rows >= 1 && rows <= 3);
    const firstCandidate = await page.locator('.growth-related-item').first().getAttribute('data-related-id');
    assert(firstCandidate && data.products[firstCandidate], 'Recommendation ID must exist');
    const metrics = await page.evaluate(() => ({
      width: document.documentElement.scrollWidth, viewport: innerWidth,
      sheet: document.getElementById('sheetBody').scrollWidth,
      sheetWidth: document.getElementById('sheetBody').clientWidth
    }));
    assert(metrics.width <= metrics.viewport + 1, 'Horizontal page overflow: ' + JSON.stringify(metrics));
    assert(metrics.sheet <= metrics.sheetWidth + 1, 'Horizontal sheet overflow: ' + JSON.stringify(metrics));
    await page.locator('#growthPriceTitle').scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(out, width + '-price-summary.png') });
    await page.locator('#growthPriceJump').click();
    assert.equal(await page.evaluate(() => document.activeElement.id), 'priceHist');
    await page.locator('#growthRelatedTitle').scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(out, width + '-related.png') });
    await page.locator('.growth-related-item').first().click();
    await page.waitForFunction(name => document.getElementById('sheetTitle').textContent === name, data.products[firstCandidate].name);
    assert.match(await page.evaluate(() => location.hash), new RegExp('p=' + encodeURIComponent(firstCandidate)));
    await page.goBack();
    await page.waitForFunction(name => document.getElementById('sheetTitle').textContent === name, first);
    await page.locator('#cmpAdd').click();
    assert.match(await page.locator('#cmpAddText').innerText(), /비교함에서 빼기/);
    await page.locator('#cmpAdd').click();
    await page.locator('#sheetFav').click();
    await page.waitForFunction(() => document.getElementById('sheetFav').getAttribute('aria-pressed') === 'true');
    await page.locator('#sheetFav').click();
    await page.waitForFunction(() => document.getElementById('sheetFav').getAttribute('aria-pressed') === 'false');
    assert(/^https?:/.test(await page.locator('#ctaLink').getAttribute('href')), 'Missing official-shop link');
    assert.equal(errors.length, 0, 'Browser errors: ' + errors.join('; '));
    console.log(width + 'px passed: ' + first + ', ' + rows + ' candidates, scroll/history/compare/favorite/link');
  } catch (e) {
    await page.screenshot({ path: path.join(out, width + '-failure.png') }).catch(() => {});
    throw e;
  } finally { await context.close(); }
}
(async () => {
  fs.mkdirSync(out, { recursive: true });
  let browser;
  try {
    await ready();
    browser = await chromium.launch({ headless: true, channel: 'chrome', args: ['--no-sandbox'] });
    await check(browser, 390, 844);
    await check(browser, 1280, 900);
  } finally {
    if (browser) await browser.close();
    server.kill();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
