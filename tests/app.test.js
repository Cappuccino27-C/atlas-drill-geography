// End-to-end tests of dist/atlas-drill.html, opened from file:// exactly as a downloaded copy would be.
// Run at desktop width and at 400 px. Needs the build first (the test builds it if it is missing).
const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { chromium } = require('playwright');

const { URL, playLearn } = require('./helpers');

let browser;
before(async () => { browser = await chromium.launch(); });
after(async () => { await browser.close(); });

// A fresh page (empty localStorage) that records console errors and every request that is not file:/data:
async function openApp(width, locale = 'en-GB') {
  const context = await browser.newContext({ viewport: { width, height: 900 }, locale, acceptDownloads: true });
  const page = await context.newPage();
  const errors = [], requests = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('request', r => { const u = r.url(); if (!/^(file|data|about|blob):/.test(u)) requests.push(u); });
  await page.goto(URL);
  await page.waitForSelector('#learnBtn');
  return { context, page, errors, requests };
}
const readStore = page => page.evaluate(() => JSON.parse(localStorage.getItem('atlas-drill-v1') || 'null'));
const withoutUpdated = s => { const c = JSON.parse(JSON.stringify(s)); delete c.updated; return c; };
const noOverflow = page => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

for (const width of [1280, 400]) {
  describe(`at ${width}px`, () => {
    test('opens from file:// with no console errors and no network requests', async () => {
      const { context, page, errors, requests } = await openApp(width);
      assert.equal(await page.locator('#tabs .tab').count(), 7);
      assert.equal(await page.textContent('#syncState'), 'Saved in this browser');
      const fonts = await page.evaluate(async () => { await document.fonts.ready; return [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family.replace(/"/g, '')); });
      assert.ok(fonts.includes('Public Sans') && fonts.includes('Barlow Condensed'), 'embedded fonts load: ' + fonts);
      for (const tab of ['map', 'flags', 'caps', 'mega', 'explore', 'progress', 'today']) { await page.click(`[data-tab="${tab}"]`); await page.waitForTimeout(150); }
      assert.ok(await noOverflow(page), 'no horizontal scroll');
      assert.deepEqual(errors, []);
      assert.deepEqual(requests, []);
      await context.close();
    });

    test('picks the language from the browser and lets you switch, and the choice is kept', async () => {
      const pt = await openApp(width, 'pt-PT');
      assert.equal(await pt.page.evaluate(() => document.documentElement.lang), 'pt-PT');
      assert.equal(await pt.page.textContent('.todayhead h1'), 'Hoje');
      await pt.context.close();

      const { context, page, errors } = await openApp(width, 'en-GB');
      assert.equal(await page.evaluate(() => document.documentElement.lang), 'en');
      assert.equal(await page.textContent('.todayhead h1'), 'Today');
      await page.click('#langSw [data-lang="pt"]');
      assert.equal(await page.textContent('.todayhead h1'), 'Hoje');
      assert.equal(await page.textContent('#syncState'), 'Guardado neste browser');
      assert.equal(await page.textContent('[data-tab="progress"]'), 'Progresso');
      assert.equal(await page.evaluate(() => document.documentElement.lang), 'pt-PT');
      await page.click('[data-tab="explore"]');
      await page.waitForSelector('#grid .gcard');
      assert.ok((await page.textContent('#grid')).includes('Alemanha'), 'country names are in Portuguese');
      await page.reload(); await page.waitForSelector('#view *');
      assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('atlas-drill-v1')).prefs.lang), 'pt');
      assert.equal(await page.textContent('#syncState'), 'Guardado neste browser');
      await page.click('#langSw [data-lang="en"]');
      assert.equal(await page.textContent('#syncState'), 'Saved in this browser');
      await page.click('[data-tab="today"]');
      assert.equal(await page.textContent('.todayhead h1'), 'Today');
      assert.ok(await noOverflow(page));
      assert.deepEqual(errors, []);
      await context.close();
    });

    test('a full Learn session (Western Europe) reaches the results, and progress survives a reload', async () => {
      const { context, page, errors, requests } = await openApp(width);
      await playLearn(page, 'weu');
      const result = await page.textContent('.resultcard');
      assert.match(result, /25 right · 0 missed/, result);
      assert.ok(await noOverflow(page));
      const before = await readStore(page);
      assert.equal(Object.keys(before.stats).length, 15, 'five countries × three skills');
      assert.equal(Object.keys(before.intro).length, 5);
      await page.reload(); await page.waitForSelector('#learnBtn');
      assert.deepEqual(withoutUpdated(await readStore(page)), withoutUpdated(before));
      assert.match(await page.textContent('.counters.big3'), /Answers today\s*25/);
      assert.deepEqual(errors, []);
      assert.deepEqual(requests, []);
      await context.close();
    });

    test('export then import gives back the same state; a bad file changes nothing', async () => {
      const { context, page, errors } = await openApp(width);
      await playLearn(page, 'weu');
      await page.click('[data-tab="progress"]');
      await page.waitForSelector('#exportBtn');
      const original = await readStore(page);
      assert.ok(await page.textContent('.section:has(#exportBtn)').then(t => /only in this browser/.test(t)), 'explains where the progress lives');

      const [download] = await Promise.all([page.waitForEvent('download'), page.click('#exportBtn')]);
      assert.match(download.suggestedFilename(), /^atlas-drill-progress-\d{4}-\d{2}-\d{2}\.json$/);
      const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'atlas-')), download.suggestedFilename());
      await download.saveAs(file);
      const exported = JSON.parse(fs.readFileSync(file, 'utf8'));
      assert.equal(exported.app, 'atlas-drill');
      assert.deepEqual(withoutUpdated(exported.store), withoutUpdated(original));

      // a file that is not Atlas Drill progress is rejected and nothing changes
      await page.setInputFiles('#importFile', { name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{"hello":"world"}') });
      await page.waitForSelector('#dataMsg.bad');
      assert.deepEqual(withoutUpdated(await readStore(page)), withoutUpdated(original));

      // wipe the progress, then import the exported file (with the in-page confirmation)
      await page.click('#resetBtn'); await page.click('#resetYes');
      assert.deepEqual(Object.keys((await readStore(page)).stats), []);
      await page.setInputFiles('#importFile', file);
      await page.waitForSelector('#importYes');
      assert.deepEqual(Object.keys((await readStore(page)).stats), [], 'nothing is replaced before the user confirms');
      await page.click('#importYes');
      await page.waitForSelector('#dataMsg.good');
      assert.deepEqual(withoutUpdated(await readStore(page)), withoutUpdated(original));
      assert.ok(await noOverflow(page));
      assert.deepEqual(errors, []);
      await context.close();
    });
  });
}
