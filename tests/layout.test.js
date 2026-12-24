// The v1.1.0 layout: four tabs, one main action, the practice setup, and progress made in v1.0.0.
const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { chromium } = require('playwright');
const { openPage, BY_NAME, BY_FLAG, BY_CODE } = require('./helpers');

// exported by the real v1.0.0 build after playing it (Learn, Flags, Name them all, Mega with the map step)
const V1_FILE = path.join(__dirname, 'fixtures', 'progress-v1.0.0.json');
const V1 = JSON.parse(fs.readFileSync(V1_FILE, 'utf8')).store;
const SIZES = [{ width: 1280, height: 900 }, { width: 390, height: 844 }];
const MODES = { map: ['find', 'name', 'all'], flags: ['f2c', 'c2f'], caps: ['c2cap', 'cap2c'], mega: [null] };
const clone = o => JSON.parse(JSON.stringify(o));

let browser;
before(async () => { browser = await chromium.launch(); });
after(async () => { await browser.close(); });

const readStore = page => page.evaluate(() => JSON.parse(localStorage.getItem('atlas-drill-v1') || 'null'));
const progressOf = s => { const c = clone(s); delete c.updated; delete c.prefs; return c; };
const noOverflow = page => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
const inViewport = async (page, selector) => { // fully on screen, without scrolling
  const b = await page.locator(selector).boundingBox(), v = page.viewportSize();
  return !!b && await page.evaluate(() => window.scrollY === 0) && b.x >= 0 && b.y >= 0 && b.x + b.width <= v.width && b.y + b.height <= v.height;
};
const clean = (errors, requests) => { assert.deepEqual(errors, []); assert.deepEqual(requests, []); };
const seg = (page, id, v) => page.click(`${id} [data-v="${v}"]`);
async function setSwitch(page, id, on) { if (await page.isChecked(id) !== on) await page.click(`label.switch:has(${id})`); }

test('every text exists in English and in Portuguese, and every text the code asks for exists', () => {
  const src = path.join(__dirname, '..', 'src'), files = fs.readdirSync(src).filter(f => f.endsWith('.js'));
  const I18N = { en: {}, pt: {} };
  for (const f of files.filter(f => f.startsWith('00-lang'))) vm.runInNewContext(fs.readFileSync(path.join(src, f), 'utf8'), { I18N });
  assert.deepEqual(Object.keys(I18N.en).sort(), Object.keys(I18N.pt).sort());
  const code = files.map(f => fs.readFileSync(path.join(src, f), 'utf8')).join('\n') + fs.readFileSync(path.join(src, '..', 'template.html'), 'utf8').replace(/data-i18n="([^"]+)"/g, "t('$1')");
  const missing = [...code.matchAll(/\bt\('([a-z0-9.]+)'[,)]/gi)].map(m => m[1]).filter(k => I18N.en[k] === undefined);
  assert.deepEqual(missing, []);
});

for (const size of SIZES) {
  describe(`at ${size.width}x${size.height}`, { concurrency: 3 }, () => {
    for (const locale of ['en-GB', 'pt-PT']) {
      test(`${locale}: four tabs fully visible, no horizontal scroll, and Start on screen in every subject and mode`, async () => {
        const { context, page, errors, requests } = await openPage(browser, { ...size, locale });
        const names = locale === 'pt-PT' ? ['Hoje', 'Praticar', 'Explorar', 'Progresso'] : ['Today', 'Practice', 'Explore', 'Progress'];
        assert.equal(await page.locator('#tabs .tab').count(), 4);
        assert.deepEqual(await page.locator('#tabs [data-i18n]').allTextContents(), names);
        for (const tab of ['today', 'practice', 'explore', 'progress']) {
          await page.click(`[data-tab="${tab}"]`);
          for (const other of ['today', 'practice', 'explore', 'progress']) assert.ok(await inViewport(page, `[data-tab="${other}"]`), `${other} tab visible from ${tab}`);
          assert.ok(await page.evaluate(() => { const n = document.querySelector('#tabs'); return n.scrollWidth <= n.clientWidth; }), 'the tab bar does not scroll');
          assert.ok(await noOverflow(page), 'no horizontal scroll in ' + tab);
        }
        const brand = await page.locator('.brand').boundingBox(), lang = await page.locator('#langSw').boundingBox();
        assert.ok(lang.y < brand.y + brand.height && brand.y < lang.y + lang.height, 'the name and the language switch share one row');
        await page.click('[data-tab="practice"]');
        const rows = await page.locator('#subjectSeg .subject').evaluateAll(els => els.map(e => { const r = e.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.width)]; }));
        assert.ok(rows[0][0] === rows[1][0] && rows[1][0] === rows[2][0], 'the subjects share one row');
        assert.ok(rows[3][0] > rows[0][0] && rows[3][1] > 2.9 * rows[0][1], 'Mega has a row of its own');
        for (const [subject, modes] of Object.entries(MODES)) for (const mode of modes) for (const extreme of [false, true]) {
          await seg(page, '#subjectSeg', subject);
          if (mode) await seg(page, '#modeSeg', mode);
          await page.click('#moreOpts summary'); await setSwitch(page, '#extremeChk', extreme); await page.click('#moreOpts summary');
          const what = [subject, mode, extreme].join(' ');
          assert.equal(await page.locator('#moreOpts').getAttribute('open'), null, 'options folded: ' + what);
          await page.evaluate(() => window.scrollTo(0, 0));
          assert.ok(await inViewport(page, '#startBtn'), 'Start visible: ' + what);
          const sum = await page.locator('#optSum').evaluate(e => ({ text: e.textContent, fits: e.scrollWidth <= e.clientWidth, h: e.clientHeight }));
          assert.ok(sum.text && sum.fits && sum.h < 24, `one-line summary (${what}): ${JSON.stringify(sum)}`);
          assert.ok(await noOverflow(page), 'no horizontal scroll: ' + what);
        }
        clean(errors, requests);
        await context.close();
      });
    }

    test('first visit: one main button, no empty cards, and the path opens from 3 to 17 groups', async () => {
      const { context, page, errors, requests } = await openPage(browser, size);
      assert.equal(await page.locator('.btn.primary:visible').count(), 1);
      assert.match(await page.textContent('.btn.primary'), /Meet 5 new countries/);
      assert.ok(await inViewport(page, '.btn.primary'));
      assert.equal(await page.locator('#revBtn, #mixBtn, .counters').count(), 0, 'nothing empty is shown');
      assert.equal(await page.locator('#view button:disabled').count(), 0);
      assert.equal(await page.locator('#path .prow').count(), 3);
      await page.click('#pathBtn');
      assert.equal(await page.locator('#path .prow').count(), 17);
      assert.equal(await page.getAttribute('#pathBtn', 'aria-expanded'), 'true');
      await page.click('#pathBtn');
      assert.equal(await page.locator('#path .prow').count(), 3);
      clean(errors, requests);
      await context.close();
    });

    test('with reviews due the review is the main button; mix-ups and the classic traps stay one click away', async () => {
      const store = clone(V1); for (const s of Object.values(store.stats)) s.due = Date.now() - 1000;
      store.prefs.tab = 'today'; store.prefs.lang = 'en';
      const { context, page, errors, requests } = await openPage(browser, { ...size, store });
      assert.equal(await page.locator('.btn.primary:visible').count(), 1);
      assert.match(await page.textContent('.btn.primary'), /Start review/);
      assert.ok(await page.isVisible('.prow.current #learnBtn'), 'learning is still offered, as a secondary button');
      for (const btn of ['#revBtn', '#mixBtn', '#trapBtn', '#learnBtn']) {
        await page.click(btn);
        await page.waitForSelector('#qcard');
        assert.ok(!(await page.isVisible('#tabs')), 'only the game and its exit are shown');
        await page.click('#endBtn'); await page.click('#homeBtn');
        assert.ok(await page.isVisible('#tabs'));
      }
      await page.click('.prow.current [data-mega]');
      assert.equal(await page.getAttribute('#subjectSeg [data-v="mega"]', 'aria-pressed'), 'true');
      assert.equal(await page.inputValue('#regionSel'), 'g:weu');
      clean(errors, requests);
      await context.close();
    });

    test('a tab saved by v1.0.0 opens on its equivalent, with progress and preferences intact', async () => {
      for (const old of ['map', 'flags', 'caps', 'mega', 'explore', 'progress', 'today']) {
        const store = clone(V1); store.prefs.tab = old;
        const { context, page, errors, requests } = await openPage(browser, { ...size, store });
        const practice = ['map', 'flags', 'caps', 'mega'].includes(old);
        assert.equal(await page.locator('.tab[aria-selected="true"]').getAttribute('data-tab'), practice ? 'practice' : old);
        if (practice) {
          assert.equal(await page.getAttribute(`#subjectSeg [data-v="${old}"]`, 'aria-pressed'), 'true');
          assert.equal(await page.inputValue('#regionSel'), V1.prefs.region);
          const mode = { map: V1.prefs.mapMode, flags: V1.prefs.flagMode, caps: V1.prefs.capMode }[old];
          if (mode) assert.equal(await page.getAttribute(`#modeSeg [data-v="${mode}"]`, 'aria-pressed'), 'true');
          if (old === 'caps') { assert.equal(await page.getAttribute('#ansSeg [data-v="choice"]', 'aria-pressed'), 'true'); assert.equal(await page.getAttribute('#sizeSeg [data-v="weak"]', 'aria-pressed'), 'true'); }
          if (old === 'mega') assert.equal(await page.isChecked('#megaMapChk'), true);
        }
        await page.click('[data-tab="practice"]'); // saves the preferences
        const saved = await readStore(page);
        assert.deepEqual(progressOf(saved), progressOf(store));
        const { tab, subject, ...prefs } = saved.prefs, { tab: oldTab, ...oldPrefs } = store.prefs;
        assert.equal(tab, 'practice'); assert.equal(subject, practice ? old : 'map');
        assert.deepEqual(prefs, oldPrefs);
        clean(errors, requests);
        await context.close();
      }
    });

    test('a file exported by v1.0.0 imports with nothing lost', async () => {
      const { context, page, errors, requests } = await openPage(browser, { ...size, locale: 'pt-PT' });
      await page.click('[data-tab="progress"]');
      await page.setInputFiles('#importFile', V1_FILE);
      await page.click('#importYes');
      await page.waitForSelector('#dataMsg.good');
      const { updated, ...now } = await readStore(page), { updated: u, ...then } = V1;
      assert.deepEqual(now, then);
      const [download] = await Promise.all([page.waitForEvent('download'), page.click('#exportBtn')]);
      const out = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
      assert.equal(out.format, 1); assert.equal(out.app, 'atlas-drill');
      assert.deepEqual(progressOf(out.store), progressOf(V1));
      clean(errors, requests);
      await context.close();
    });

    test('progress: summary first, your data last, and nothing covered or cut off', async () => {
      const { context, page } = await openPage(browser, { ...size, store: V1 });
      for (const lang of ['en', 'pt']) {
        await page.click(`#langSw [data-lang="${lang}"]`);
        await page.locator('.zoomctl').scrollIntoViewIfNeeded();
        const covered = await page.locator('.zoomctl button').evaluateAll(els => els.filter(e => { const r = e.getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) !== e; }).length);
        assert.equal(covered, 0, 'zoom buttons not covered by the legend: ' + lang);
        assert.ok(await page.locator('.tablewrap').evaluateAll(els => els.every(e => e.scrollWidth <= e.clientWidth)), 'tables fit: ' + lang);
      }
      const at = await page.evaluate(() => { const s = [...document.querySelectorAll('#view > .section')]; return { n: s.length, stats: s.findIndex(x => x.querySelector('.stats3')), exp: s.findIndex(x => x.querySelector('#exportBtn')), reset: s.findIndex(x => x.querySelector('#resetBtn')) }; });
      assert.equal(at.stats, 0); assert.equal(at.exp, at.n - 1); assert.equal(at.reset, at.n - 1);
      await context.close();
    });

    // every mode of v1.0.0: start it, answer one question right, end it, go back to the setup
    const CASES = [];
    for (const extreme of [false, true]) {
      for (const [mode, answers] of [['find', [null]], ['name', ['type', 'choice']], ['all', [null]]]) for (const a of answers) CASES.push(['map', mode, a, extreme]);
      for (const [mode, answers] of [['f2c', ['type', 'choice']], ['c2f', [null]]]) for (const a of answers) CASES.push(['flags', mode, a, extreme]);
      for (const mode of ['c2cap', 'cap2c']) for (const a of ['type', 'choice']) CASES.push(['caps', mode, a, extreme]);
    }
    const played = CASES.filter(c => !(c[3] && c[2] === 'choice')); // Extreme is typed only
    for (const subject of ['map', 'flags', 'caps']) {
      test(`${subject}: every mode, answer and round size plays through`, async () => {
        const { context, page, errors, requests } = await openPage(browser, size);
        await page.click('[data-tab="practice"]'); await seg(page, '#subjectSeg', subject);
        await page.selectOption('#regionSel', 'South America');
        const sizes = ['all', 'weak', 'due']; let k = 0;
        for (const [, mode, answer, extreme] of played.filter(c => c[0] === subject)) {
          const what = [mode, answer, extreme ? 'extreme' : ''].join(' ');
          await seg(page, '#modeSeg', mode);
          await page.click('#moreOpts summary');
          await setSwitch(page, '#extremeChk', extreme);
          assert.equal(await page.locator('#ansSeg').count(), answer ? 1 : 0, what);
          if (answer && !extreme) await seg(page, '#ansSeg', answer);
          if (extreme && answer) assert.ok(await page.isDisabled('#ansSeg [data-v="choice"]'));
          if (mode !== 'all') await seg(page, '#sizeSeg', sizes[k++ % 3]);
          await page.click('#startBtn');
          for (const hidden of ['#tabs', '#langSw']) assert.ok(!(await page.isVisible(hidden)), hidden + ' hidden during ' + what);
          assert.equal(await page.locator('#subjectSeg, #modeSeg, #regionSel, #moreOpts').count(), 0, 'controls hidden during ' + what);
          assert.ok(await noOverflow(page), 'no horizontal scroll: ' + what);
          if (mode === 'all') {
            await page.fill('#typeIn', 'Brazil');
            assert.match(await page.textContent('.counters'), /1\/12/);
            assert.equal(await page.locator('#hintBtn').count(), extreme ? 0 : 1);
            await page.click('#giveUpBtn');
            assert.match(await page.textContent('.bar .big'), /1 of 12/);
          } else {
            const big = await page.locator('.bar .big, #qcard .big').count() ? (await page.textContent('.bar .big, #qcard .big')).trim() : '';
            const c = mode === 'f2c' ? BY_FLAG.get(await page.getAttribute('img.flagbig', 'src'))
              : mode === 'cap2c' ? [...BY_CODE.values()].find(x => x.caps[0] === big)
              : mode === 'name' ? BY_CODE.get(await page.getAttribute('.mapframe .s-target', 'data-c')) : BY_NAME.get(big);
            if (mode === 'find') await page.evaluate(code => document.querySelector(`[data-c="${code}"]:not(.out)`).dispatchEvent(new MouseEvent('click', { bubbles: true })), c.code);
            else if (answer === 'type') { await page.fill('#typeIn', mode === 'c2cap' ? c.caps[0] : c.name); await page.press('#typeIn', 'Enter'); }
            else { // number keys pick an option
              const n = await page.locator('#choices .choice').evaluateAll((els, code) => els.findIndex(e => e.dataset.c === code), c.code);
              await page.keyboard.press(String(n + 1));
            }
            await page.waitForFunction(() => /^2\//.test(document.querySelector('.counters b').textContent)); // moved on by itself
            const skill = { map: 'map', flags: 'flag', caps: 'cap' }[subject];
            assert.ok((await readStore(page)).stats[skill + ':' + c.code].k > 0, 'recorded: ' + what);
            await page.click('#endBtn');
            assert.match(await page.textContent('.big'), /1 \/ 1 · 100%/, what);
          }
          assert.ok(await page.isVisible('#tabs'));
          await page.click('#againBtn'); await page.click(mode === 'all' ? '#giveUpBtn' : '#endBtn');
          if (mode === 'all') await page.click('#setupBtn'); // ending before any answer goes straight back to the setup
          assert.ok(await page.isVisible('#startBtn'));
          assert.equal(await page.locator('#moreOpts').getAttribute('open'), null, 'options folded again');
        }
        clean(errors, requests);
        await context.close();
      });
    }

    test('a wrong typed answer sent with Enter shows the right one, and waits for a second Enter', async () => {
      const { context, page, errors, requests } = await openPage(browser, size);
      await page.click('[data-tab="practice"]');
      for (const [subject, mode] of [['map', 'name'], ['flags', 'f2c'], ['caps', 'c2cap'], ['caps', 'cap2c']]) for (const extreme of [false, true]) {
        const what = [subject, mode, extreme ? 'extreme' : ''].join(' ');
        await seg(page, '#subjectSeg', subject); await page.selectOption('#regionSel', 'South America'); await seg(page, '#modeSeg', mode);
        await page.click('#moreOpts summary'); await setSwitch(page, '#extremeChk', extreme);
        if (!extreme) await seg(page, '#ansSeg', 'type');
        await page.click('#startBtn');
        const c = mode === 'name' ? BY_CODE.get(await page.getAttribute('.mapframe .s-target', 'data-c'))
          : mode === 'f2c' ? BY_FLAG.get(await page.getAttribute('img.flagbig', 'src'))
          : await page.textContent('.bar .big, #qcard .big').then(b => [...BY_CODE.values()].find(x => (mode === 'c2cap' ? x.name : x.caps[0]) === b.trim()));
        const other = BY_NAME.get(c.name === 'Brazil' ? 'Chile' : 'Brazil');
        for (let tries = extreme ? 1 : 2; tries > 0; tries--) { await page.fill('#typeIn', mode === 'c2cap' ? other.caps[0] : other.name); await page.press('#typeIn', 'Enter'); }
        await page.waitForTimeout(150);
        assert.match(await page.textContent('.counters b'), /^1\//, 'still on the same question: ' + what);
        assert.ok(await page.isVisible('#nextBtn'), 'waits for Next: ' + what);
        assert.ok((await page.textContent('#view')).includes(mode === 'c2cap' ? c.caps[0] : c.name), 'shows the right answer: ' + what);
        await page.keyboard.press('Enter');
        await page.waitForFunction(() => /^2\//.test(document.querySelector('.counters b').textContent)); // one question, not two
        await page.click('#endBtn'); await page.click('#setupBtn');
      }
      clean(errors, requests);
      await context.close();
    });

    test('mega: plays with and without the map step, and in Extreme', async () => {
      const { context, page, errors, requests } = await openPage(browser, size);
      await page.click('[data-tab="practice"]'); await seg(page, '#subjectSeg', 'mega');
      for (const [withMap, extreme] of [[false, false], [true, false], [true, true]]) {
        await page.click('#moreOpts summary');
        await setSwitch(page, '#megaMapChk', withMap); await setSwitch(page, '#extremeChk', extreme);
        await page.click('#startBtn');
        assert.ok(!(await page.isVisible('#tabs')));
        assert.equal(await page.locator('#hintBtn').count(), extreme ? 0 : 1);
        await page.fill('#typeIn', 'Portugal'); await page.press('#typeIn', 'Enter');
        await page.fill('#typeIn', 'Lisbon'); await page.press('#typeIn', 'Enter');
        const n = await page.locator('#megaFlags .choice').evaluateAll(els => els.findIndex(e => e.dataset.c === 'PT'));
        await page.keyboard.press(String(n + 1));
        if (withMap) { await page.waitForSelector('#mapSkip'); await page.evaluate(() => document.querySelector('[data-c="PT"]').dispatchEvent(new MouseEvent('click', { bubbles: true }))); }
        await page.waitForFunction(() => /^1\//.test(document.querySelector('#mCount').textContent));
        await page.click('#giveUpBtn');
        assert.match(await page.textContent('.bar .big'), /1 of 46/);
        await page.click('#setupBtn');
      }
      const s = await readStore(page);
      assert.deepEqual(Object.keys(s.stats).sort(), ['cap:PT', 'flag:PT', 'map:PT']);
      clean(errors, requests);
      await context.close();
    });
  });
}
