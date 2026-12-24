// v1.2.0, the Religion Expansion: optional, off by default, and it never touches the progress made without it.
const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const { openPage, playLearn, BY_NAME, BY_CODE } = require('./helpers');

const SOURCE = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'religions.json'), 'utf8')).countries;
const FIXTURES = ['1.0.0', '1.1.0'].map(v => { const file = path.join(__dirname, 'fixtures', `progress-v${v}.json`); return { v, file, store: JSON.parse(fs.readFileSync(file, 'utf8')).store }; });
const V11 = FIXTURES[1].store;
const CATEGORIES = ['cath', 'prot', 'orth', 'chr', 'islam', 'hindu', 'budd', 'jew', 'shinto', 'tao', 'trad'];
const WORD = { cath: 'Catholic', prot: 'Protestant', orth: 'Orthodox', chr: 'Christian', islam: 'Islam', hindu: 'Hindu', budd: 'Buddhist', jew: 'Jewish', shinto: 'Shinto', tao: 'Taoist', trad: 'folk religion' };
const SIZES = [{ width: 1280, height: 900 }, { width: 390, height: 844 }];
const DAY = 864e5;
const clone = o => JSON.parse(JSON.stringify(o));

let browser;
before(async () => { browser = await chromium.launch(); });
after(async () => { await browser.close(); });

const readStore = page => page.evaluate(() => JSON.parse(localStorage.getItem('atlas-drill-v1') || 'null'));
const progressOf = s => { const c = clone(s); delete c.updated; delete c.prefs; return c; };
const noOverflow = page => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
const clean = (errors, requests) => { assert.deepEqual(errors, []); assert.deepEqual(requests, []); };
const toggle = page => page.click('label.switch:has(#relChk)');
const tab = (page, name) => page.click(`[data-tab="${name}"]`);
const relAnswer = code => SOURCE[code].religions.map(r => WORD[r]).join(', ');
const due = (extra = {}) => ({ n: 1, k: 1, t: Date.now() - 2 * DAY, iv: 1, due: Date.now() - DAY, lapses: 0, ...extra });
// a review with a single religion card in it
const oneCard = (code, prefs = {}) => ({ stats: { ['rel:' + code]: due() }, prefs: { v2: true, religion: true, lang: 'en', ...prefs } });
async function openCard(page, store) {
  await page.evaluate(s => localStorage.setItem('atlas-drill-v1', JSON.stringify(s)), store);
  await page.reload(); await page.click('#revBtn'); await page.waitForSelector('#qcard #typeIn');
}
const send = async (page, text) => { await page.fill('#typeIn', text); await page.press('#typeIn', 'Enter'); };

test('all 197 countries have 1 to 3 known religions with a source, and the app carries the same answers', () => {
  assert.deepEqual(Object.keys(SOURCE).sort(), [...BY_CODE.keys()].sort());
  assert.equal(BY_CODE.size, 197);
  for (const [code, r] of Object.entries(SOURCE)) {
    assert.ok(r.religions.length >= 1 && r.religions.length <= 3, code);
    assert.equal(new Set(r.religions).size, r.religions.length, code);
    assert.ok(r.religions.every(x => CATEGORIES.includes(x)), code);
    assert.ok(r.file && (r.text || (r.review && r.review.source && r.review.url)), 'has a source: ' + code);
    assert.deepEqual(BY_CODE.get(code).rel.r, r.religions, code);
  }
  assert.deepEqual(SOURCE.PT.religions, ['cath']);
  assert.deepEqual([...SOURCE.JP.religions].sort(), ['budd', 'shinto']);
  assert.deepEqual([...SOURCE.DE.religions].sort(), ['cath', 'prot']);
});

for (const size of SIZES) {
  describe(`at ${size.width}x${size.height}`, { concurrency: 3 }, () => {
    test('off by default: nothing about religion anywhere, except the switch with its sentence', async () => {
      for (const locale of ['en-GB', 'pt-PT']) {
        const { context, page, errors, requests } = await openPage(browser, { ...size, locale });
        const mentions = () => page.evaluate(() => { // text, titles, labels and placeholders, without the switch
          const box = document.body.cloneNode(true); box.querySelectorAll('.expansions, script').forEach(e => e.remove());
          return (box.innerHTML.match(/.{0,40}(relig|catholic|católic|catolic|islam|islão|expans).{0,40}/i) || [])[0] || null;
        });
        const check = async what => assert.equal(await mentions(), null, `${locale}: ${what}`);
        await check('today');
        await page.click('[data-learn]'); await check('meeting a country'); await page.click('#endBtn'); await check('results'); await page.click('#homeBtn');
        for (const name of ['practice', 'progress']) {
          await tab(page, name);
          assert.equal(await page.locator('#relChk').count(), 1, 'the switch is in ' + name);
          assert.equal(await page.isChecked('#relChk'), false);
          assert.match(await page.textContent('.expbox:has(#relChk) p'), /\w+ .{20,}/, 'with a sentence');
          await check(name);
        }
        await tab(page, 'practice');
        assert.equal(await page.locator('#subjectSeg .subject').count(), 4);
        await page.click('#subjectSeg [data-v="mega"]'); await check('mega setup');
        await page.click('#startBtn'); await check('mega'); assert.equal(await page.locator('#mRel').count(), 0);
        await page.click('#giveUpBtn'); await check('mega results'); await page.click('#setupBtn');
        await tab(page, 'explore'); await page.click('#grid .gcard'); await check('explore');
        assert.equal(await page.locator('.skrow').count(), 3);
        clean(errors, requests); await context.close();
      }
    });

    test('typed answers: one or several, any order, synonyms in both languages, small typos', async () => {
      const { context, page, errors, requests } = await openPage(browser, size);
      const right = [
        ['PT', 'Catolicismo'], ['PT', 'católica'], ['PT', 'Catholic'], ['PT', 'roman catholicism'], ['PT', 'Catolicsmo'],
        ['EG', 'Islão'], ['EG', 'islamismo'], ['EG', 'muçulmana'], ['EG', 'Islam'], ['EG', 'Muslim'], ['EG', 'sunita'],
        ['JP', 'xintoísmo e budismo'], ['JP', 'Buddhism and Shinto'], ['JP', 'budista, xintoista'], ['JP', 'Budhism, Shintoism'],
        ['DE', 'Protestantismo, Catolicismo'], ['DE', 'Catholic and Lutheran'], ['DE', 'evangélica e católica'],
        ['GR', 'cristianismo ortodoxo'], ['GR', 'Eastern Orthodox'], ['IN', 'hindu'], ['IL', 'judaísmo'],
        ['CN', 'religiões tradicionais e populares, budismo'], ['SG', 'islão, cristianismo e budismo'],
      ];
      for (const [code, text] of right) {
        await openCard(page, oneCard(code)); await send(page, text);
        assert.ok(await page.isVisible('#note.good, #note.ok'), `${code}: "${text}" → ${await page.textContent('#note')}`);
        assert.equal((await readStore(page)).stats['rel:' + code].k, 2, code + ' ' + text);
      }
      clean(errors, requests); await context.close();
    });

    test('an incomplete or wrong answer is wrong, and says what was missing', async () => {
      const { context, page, errors, requests } = await openPage(browser, size);
      const wrong = [
        ['JP', 'Shinto', /Missing: Buddhism/], ['DE', 'católica', /Missing: Protestantism/], ['PT', 'Islam', /Missing: Catholicism/],
        ['PT', 'Catholic, Islam', /Not in the answer: Islam/], ['SG', 'Buddhism', /Missing: Christianity and Islam/], ['EG', 'cristianismo', /Missing: Islam/],
      ];
      for (const [code, text, says] of wrong) {
        await openCard(page, oneCard(code)); await send(page, text);
        assert.match(await page.textContent('#note.bad'), says, `${code}: ${text}`);
        const s = (await readStore(page)).stats['rel:' + code];
        assert.equal(s.k, 1); assert.equal(s.lapses, 1);
      }
      await page.click('#overBtn'); // "I was right" works here too
      assert.equal((await readStore(page)).stats['rel:EG'].lapses, 0);
      clean(errors, requests); await context.close();
    });

    test('"Christianity" asks for the branch, without counting a mistake', async () => {
      const { context, page, errors, requests } = await openPage(browser, size);
      for (const [code, first, then] of [['PT', 'cristianismo', 'católico'], ['PT', 'Christian', 'Catholic'], ['DE', 'cristã', 'católica e protestante'], ['RU', 'cristianismo', 'ortodoxo']]) {
        const store = oneCard(code), was = store.stats['rel:' + code];
        await openCard(page, store); await send(page, first);
        assert.match(await page.textContent('#note.ok'), /branch/);
        assert.deepEqual((await readStore(page)).stats['rel:' + code], was, 'nothing recorded');
        await send(page, then);
        const s = (await readStore(page)).stats['rel:' + code];
        assert.equal(s.k, 2, code); assert.equal(s.lapses, 0, code);
      }
      clean(errors, requests); await context.close();
    });

    test('the question says how many, and the answer shows the notes, "estimates" and the year', async () => {
      const { context, page, errors, requests } = await openPage(browser, size);
      const cases = [
        ['PT', 'en', /Main religion of/, [/Estimates/, /2021/]], ['JP', 'en', /2 main religions of/, [/2021/]], ['SG', 'pt', /3 religiões principais/, [/Estimativas/, /2020/]],
        ['EE', 'en', /2 main religions of/, [/no religion: 58\.4%/, /2021/]], ['CZ', 'pt', /Religião principal/, [/não tem religião: 47,8%/]], ['VN', 'en', /Main religion of/, [/86\.3% \(2019\)/, /2023/]],
        ['SA', 'en', /Main religion of/, [/Sunni/]], ['AZ', 'pt', /Religião principal/, [/xiita/]], ['EG', 'en', /Main religion of/, [/does not give a year/]],
      ];
      for (const [code, lang, ask, notes] of cases) {
        await openCard(page, oneCard(code, { lang }));
        const card = await page.textContent('#qcard');
        assert.match(card, ask, code);
        assert.doesNotMatch(card, /%|Sunni|xiita|Estima/, 'gives nothing away before the answer: ' + code);
        await page.click('#dkBtn');
        for (const n of notes) assert.match(await page.textContent('#reveal'), n, code);
        assert.ok(await noOverflow(page));
      }
      clean(errors, requests); await context.close();
    });

    test('choosing: every category, several at once, and a button to confirm', async () => {
      const { context, page, errors, requests } = await openPage(browser, size);
      await tab(page, 'practice'); await toggle(page);
      await page.click('#subjectSeg [data-v="rel"]');
      await page.selectOption('#regionSel', 'g:sea');
      await page.click('#moreOpts summary'); await page.click('#ansSeg [data-v="choice"]'); await page.click('#startBtn');
      let sawTwo = false, missed = null;
      for (let q = 0; q < 13; q++) {
        const c = BY_NAME.get((await page.textContent('#qcard .big')).trim()), want = SOURCE[c.code].religions;
        assert.equal(await page.locator('#relChoices [data-r]').count(), 11);
        assert.ok(await page.isDisabled('#relOk'), 'nothing chosen yet');
        const incomplete = want.length > 1 && !missed;
        for (const r of incomplete ? want.slice(0, 1) : [...want].reverse()) { await page.click(`#relChoices [data-r="${r}"]`); assert.equal(await page.getAttribute(`#relChoices [data-r="${r}"]`, 'aria-pressed'), 'true'); }
        if (want.length > 1 && !incomplete) sawTwo = true;
        await page.click('#relOk');
        const s = (await readStore(page)).stats['rel:' + c.code];
        assert.equal(s.k, incomplete ? 0 : 1, c.code);
        if (incomplete) { missed = c.code; assert.match(await page.textContent('#note.bad'), /Missing:/); }
        if (await page.locator('#nextBtn').count()) await page.click('#nextBtn');
      }
      assert.ok(sawTwo && missed);
      assert.match(await page.textContent('#qcard .big'), /12 \/ 13/);
      assert.ok(await noOverflow(page));
      clean(errors, requests); await context.close();
    });

    test('choosing "Christianity" also asks for the branch without counting a mistake', async () => {
      const { context, page, errors } = await openPage(browser, size);
      await tab(page, 'practice'); await toggle(page);
      await page.click('#subjectSeg [data-v="rel"]'); await page.selectOption('#regionSel', 'South America');
      await page.click('#moreOpts summary'); await page.click('#ansSeg [data-v="choice"]'); await page.click('#startBtn');
      await page.click('#relChoices [data-r="chr"]'); await page.click('#relOk');
      assert.match(await page.textContent('#note'), /branch/);
      assert.deepEqual(((await readStore(page)).stats) || {}, {});
      assert.ok(await page.isVisible('#relOk'), 'the question is still open');
      assert.deepEqual(errors, []); await context.close();
    });

    test('practice, typed: a second try outside Extreme, none in Extreme', async () => {
      const { context, page, errors, requests } = await openPage(browser, size);
      await tab(page, 'practice'); await toggle(page); await page.click('#subjectSeg [data-v="rel"]'); await page.selectOption('#regionSel', 'South America');
      for (const extreme of [false, true]) {
        if (extreme) { await page.click('#moreOpts summary'); await page.click('label.switch:has(#extremeChk)'); }
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.click('#startBtn');
        const c = BY_NAME.get((await page.textContent('#qcard .big')).trim());
        const before = ((await readStore(page)).stats['rel:' + c.code] || { n: 0 }).n; // the second round may draw the same country
        await send(page, 'cristianismo'); assert.match(await page.textContent('#note.ok'), /branch/);
        await send(page, 'Shinto');
        if (!extreme) { assert.equal(await page.locator('#nextBtn').count(), 0); await send(page, 'Shinto'); }
        assert.match(await page.textContent('#note.bad'), /Missing/);
        assert.match(await page.textContent('#reveal'), /Estimates/);
        assert.equal((await readStore(page)).stats['rel:' + c.code].n, before + 1);
        await page.keyboard.press('Enter');
        await page.waitForFunction(() => /^2\//.test(document.querySelector('.counters b').textContent));
        await page.click('#skipBtn'); assert.match(await page.textContent('#note'), /The answer is/);
        await page.click('#endBtn'); await page.click('#setupBtn');
      }
      clean(errors, requests); await context.close();
    });

    test('learned groups and the next group stay as they were, and religion has its own bar', async () => {
      const store = clone(V11); store.prefs = { ...store.prefs, tab: 'today', lang: 'en' };
      const weu = ['PT', 'ES', 'FR', 'BE', 'NL', 'LU', 'DE', 'CH', 'AT', 'LI', 'MC', 'AD'];
      for (const code of weu) { store.intro[code] = 1; for (const sk of ['map', 'flag', 'cap']) store.stats[sk + ':' + code] = due({ iv: 30, due: Date.now() + 20 * DAY }); }
      for (const s of Object.values(store.stats)) s.due = Date.now() + 20 * DAY;
      const { context, page, errors, requests } = await openPage(browser, { ...size, store });
      const state = async () => { await tab(page, 'today'); if (await page.getAttribute('#pathBtn', 'aria-expanded') === 'false') await page.click('#pathBtn'); return page.evaluate(() => ({ hero: document.querySelector('#hero h2').textContent, main: document.querySelector('#hero .btn.primary').textContent, pills: [...document.querySelectorAll('#path .prow .pill')].map(e => e.textContent), current: document.querySelector('.prow.current .pname').textContent })); };
      const off = await state();
      assert.equal(off.pills[0], 'Known');
      assert.equal(await page.locator('.expmeter').count(), 0);
      await tab(page, 'progress'); await toggle(page);
      assert.equal(await page.locator('.stats3 .stat').count(), 4);
      assert.deepEqual(await state(), off);
      assert.ok(await page.locator('#path .expmeter').count() === 17);
      assert.match(await page.textContent('#path .prow .expmeter'), /Religion\s*0\/12/);
      // a learned group teaches the religions of five countries at a time
      await page.click('[data-learn="weu"]');
      assert.match(await page.textContent('#qcard'), /Religion · 1 of 5/);
      clean(errors, requests); await context.close();
    });

    test('progress from v1.0.0 and v1.1.0 opens and imports with nothing lost; on, off and on again erases nothing', async () => {
      for (const { v, file, store } of FIXTURES) {
        const { context, page, errors, requests } = await openPage(browser, { ...size, store });
        assert.deepEqual(progressOf(await readStore(page)), progressOf(store), 'opens v' + v);
        await tab(page, 'progress'); await toggle(page);
        assert.deepEqual(progressOf(await readStore(page)), progressOf(store), 'on: v' + v);
        // answer one religion card, then hide it
        await tab(page, 'practice'); await page.click('#subjectSeg [data-v="rel"]'); await page.selectOption('#regionSel', 'World');
        if (await page.locator('#ansSeg [data-v="type"][aria-pressed="false"]').count()) { await page.click('#moreOpts summary'); await page.click('#ansSeg [data-v="type"]'); }
        await page.evaluate(() => window.scrollTo(0, 0)); await page.click('#startBtn');
        const c = BY_CODE.get(BY_NAME.get((await page.textContent('#qcard .big')).trim()).code);
        await page.click('#skipBtn'); await page.click('#endBtn'); await page.click('#setupBtn');
        const played = await readStore(page);
        assert.equal(played.stats['rel:' + c.code].lapses, 1);
        for (const [k, s] of Object.entries(store.stats)) assert.deepEqual(played.stats[k], s);
        await toggle(page);
        assert.equal(await page.locator('#subjectSeg [data-v="rel"]').count(), 0);
        assert.equal(await page.getAttribute('#subjectSeg [data-v="map"]', 'aria-pressed'), 'true', 'back on a subject that exists');
        assert.deepEqual(progressOf(await readStore(page)), progressOf(played), 'off keeps everything');
        const [download] = await Promise.all([page.waitForEvent('download'), (async () => { await tab(page, 'progress'); await page.click('#exportBtn'); })()]);
        const out = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
        assert.equal(out.format, 1); assert.deepEqual(progressOf(out.store), progressOf(played), 'the export has it even when off');
        await toggle(page);
        assert.deepEqual(progressOf(await readStore(page)), progressOf(played), 'on again');
        // the exported file and the original one both import
        for (const f of [await download.path(), file]) {
          await page.setInputFiles('#importFile', { name: 'p.json', mimeType: 'application/json', buffer: fs.readFileSync(f) });
          await page.click('#importYes'); await page.waitForSelector('#dataMsg.good');
          assert.deepEqual(progressOf(await readStore(page)), progressOf(JSON.parse(fs.readFileSync(f, 'utf8')).store));
        }
        clean(errors, requests); await context.close();
      }
    });

    test('off hides the religion reviews from every count; on brings them back', async () => {
      const store = oneCard('PT', { religion: false }); store.stats['rel:ES'] = due({ lapses: 4, iv: 0 }); store.stats['cap:FR'] = due({ due: Date.now() + 5 * DAY });
      const { context, page, errors, requests } = await openPage(browser, { ...size, store });
      assert.equal(await page.locator('#revBtn, #mixBtn').count(), 0);
      assert.equal(await page.isVisible('#dueBadge'), false);
      assert.match(await page.textContent('#hero'), /in 5 days/);
      await tab(page, 'progress');
      assert.match(await page.textContent('.actcard'), /0 due now/);
      await toggle(page);
      assert.match(await page.textContent('.actcard'), /2 due now/);
      assert.equal(await page.textContent('#dueBadge'), '2');
      await tab(page, 'today'); assert.match(await page.textContent('#hero h2'), /2 items/);
      clean(errors, requests); await context.close();
    });

    test('learn, with the expansion on: religion is presented, chosen, then typed', async () => {
      const { context, page, errors, requests } = await openPage(browser, { ...size, store: { prefs: { v2: true, religion: true, lang: 'en' }, stats: {} } });
      await page.click('[data-learn="weu"]');
      assert.match(await page.textContent('#qcard dl.kv'), /Religion\s*Catholicism/);
      await page.click('#endBtn'); await page.click('#homeBtn');
      await playLearn(page, 'weu', { relAnswer });
      const s = await readStore(page);
      assert.equal(Object.keys(s.stats).filter(k => k.startsWith('rel:')).length, 5);
      assert.match(await page.textContent('.resultcard'), / 0 missed/);
      assert.ok(await noOverflow(page));
      clean(errors, requests); await context.close();
    });

    test('mega gets an extra step, with and without the map; explore and progress show religion', async () => {
      const { context, page, errors, requests } = await openPage(browser, { ...size, store: { prefs: { v2: true, religion: true, lang: 'en', tab: 'practice', subject: 'mega', region: 'Europe' }, stats: {} } });
      const country = async (name, cap, code, rel, withMap) => {
        await send(page, name); await send(page, cap);
        await page.click(`#megaFlags .choice[data-c="${code}"]`);
        await page.waitForSelector('#relSkip');
        if (rel === null) await page.click('#relSkip'); else for (const x of [].concat(rel)) await send(page, x);
        if (withMap) { await page.waitForSelector('#mapSkip'); assert.match(await page.textContent('#megaQ'), /Step 5/); await page.evaluate(c => document.querySelector(`[data-c="${c}"]`).dispatchEvent(new MouseEvent('click', { bubbles: true })), code); }
      };
      for (const withMap of [false, true]) {
        if (withMap) { await page.click('#moreOpts summary'); await page.click('label.switch:has(#megaMapChk)'); await page.evaluate(() => window.scrollTo(0, 0)); }
        assert.match(await page.textContent('.setupdesc'), /religion/);
        await page.click('#startBtn');
        await country('Germany', 'Berlin', 'DE', ['Christianity', 'Protestant and Catholic'], withMap); // asks for the branches, then right
        await country('Estonia', 'Tallinn', 'EE', null, withMap);
        assert.equal(await page.textContent('#mRel'), '1');
        assert.ok(await noOverflow(page), 'no horizontal scroll in mega');
        if (!withMap) assert.match(await page.textContent('#mNote'), /58\.4%/);
        await page.click('#giveUpBtn');
        assert.match(await page.textContent('.bar .desc'), /Religion 1\/2/);
        assert.match(await page.textContent('.bar .q'), /Wrong religion \(1\)[\s\S]*Estonia[\s\S]*Orthodox Christianity and Protestantism/);
        await page.click('#setupBtn');
      }
      const s = await readStore(page);
      assert.deepEqual([s.stats['rel:DE'].k > 0, s.stats['rel:EE'].k], [true, 0]);
      await tab(page, 'explore'); await page.selectOption('#regionSel2', 'World'); await page.fill('#q', 'Japan'); await page.click('#grid .gcard[data-c="JP"]');
      assert.match(await page.textContent('#info dl.kv'), /Religions\s*Shinto and Buddhism/); assert.match(await page.textContent('#info dl.kv'), /2021/);
      assert.equal(await page.locator('.skrow').count(), 4);
      await tab(page, 'progress'); await page.click('#progSeg [data-v="rel"]');
      assert.match(await page.textContent('.rtable thead'), /Religion/);
      for (const lang of ['en', 'pt']) {
        await page.click(`#langSw [data-lang="${lang}"]`);
        for (const name of ['today', 'practice', 'explore', 'progress']) { await tab(page, name); assert.ok(await noOverflow(page), `no horizontal scroll: ${name} ${lang}`); }
        assert.ok(await page.locator('.tablewrap').evaluateAll(els => els.every(e => e.scrollWidth <= e.clientWidth)), 'tables fit: ' + lang);
        await tab(page, 'practice');
        for (const sub of ['map', 'flags', 'caps', 'rel', 'mega']) { await page.click(`#subjectSeg [data-v="${sub}"]`); const b = await page.locator('#startBtn').boundingBox(); assert.ok(b.y + b.height <= size.height, `Start on screen: ${sub} ${lang}`); }
        const tops = await page.locator('#subjectSeg .subject').evaluateAll(els => els.map(e => Math.round(e.getBoundingClientRect().top)));
        assert.equal(new Set(tops.slice(0, 4)).size, 1, 'the four subjects share a row: ' + lang);
      }
      clean(errors, requests); await context.close();
    });
  });
}
