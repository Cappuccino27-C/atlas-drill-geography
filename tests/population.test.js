// v1.3.0, the Population Expansion: optional, off by default, and it never touches the progress made without it.
const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { chromium } = require('playwright');
const { openPage, playLearn, BY_NAME, BY_CODE } = require('./helpers');

const root = path.join(__dirname, '..');
const SOURCE = JSON.parse(fs.readFileSync(path.join(root, 'populations.json'), 'utf8'));
const FIXTURES = ['1.0.0', '1.1.0', '1.2.0'].map(v => { const file = path.join(__dirname, 'fixtures', `progress-v${v}.json`); return { v, file, store: JSON.parse(fs.readFileSync(file, 'utf8')).store }; });
const SIZES = [{ width: 1280, height: 900 }, { width: 390, height: 844 }];
const DAY = 864e5;
const LINE = /2025 data · UN|Dados de 2025 · ONU/g;
const clone = o => JSON.parse(JSON.stringify(o));

// The app's own functions, without a browser
const GEO = { W: 1, H: 1, countries: clone([...BY_CODE.values()]), bg: [], regionBoxes: {}, popYear: SOURCE.year };
const app = (() => {
  const src = path.join(root, 'src'), code = fs.readdirSync(src).filter(f => /^(00-|01-core|03-population)/.test(f)).sort().map(f => fs.readFileSync(path.join(src, f), 'utf8').replace(/^import .*$/gm, '')).join('\n');
  return vm.runInNewContext(`${code}\n;({ popFmt, parsePopulation, judgePopulation, popOptions, comparePairs, popRatio, pool, BY, CONTINENTS, GROUPS, lang: l => { LANG = l; } })`,
    { document: { getElementById: () => ({ textContent: JSON.stringify(GEO) }) }, navigator: { language: 'en' }, P: {} });
})();
const spaces = s => s.replace(/\s/g, ' ');
const values = text => { const p = app.parsePopulation(text); return p && [...p.values]; };

let browser;
before(async () => { browser = await chromium.launch(); });
after(async () => { await browser.close(); });

const readStore = page => page.evaluate(() => JSON.parse(localStorage.getItem('atlas-drill-v1') || 'null'));
const progressOf = s => { const c = clone(s); delete c.updated; delete c.prefs; return c; };
const noOverflow = page => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
const clean = (errors, requests) => { assert.deepEqual(errors, []); assert.deepEqual(requests, []); };
const toggle = (page, skill = 'pop') => page.click(`label.switch:has(#${skill}Chk)`);
const tab = (page, name) => page.click(`[data-tab="${name}"]`);
const top = page => page.evaluate(() => window.scrollTo(0, 0));
const due = (extra = {}) => ({ n: 1, k: 1, t: Date.now() - 2 * DAY, iv: 1, due: Date.now() - DAY, lapses: 0, ...extra });
const oneCard = (code, prefs = {}) => ({ stats: { ['pop:' + code]: due() }, prefs: { v2: true, population: true, lang: 'en', ...prefs } });
const inPractice = (prefs = {}) => ({ stats: {}, prefs: { v2: true, population: true, lang: 'en', tab: 'practice', subject: 'pop', region: 'Europe', ...prefs } });
async function openCard(page, store) {
  await page.evaluate(s => localStorage.setItem('atlas-drill-v1', JSON.stringify(s)), store);
  await page.reload(); await page.click('#revBtn'); await page.waitForSelector('#qcard #typeIn');
}
const send = async (page, text) => { await page.fill('#typeIn', text); await page.press('#typeIn', 'Enter'); };
const asked = async page => BY_NAME.get((await page.textContent('#qcard .big')).trim());
// the source line is on screen, and only once
const oneSource = async (page, what) => assert.equal(((await page.innerText('#view')).match(LINE) || []).length, 1, 'one source line: ' + what);

test('all 197 countries have a population, all from 2025, and the app carries the same values', () => {
  assert.equal(SOURCE.year, 2025);
  assert.deepEqual(Object.keys(SOURCE.countries).sort(), [...BY_CODE.keys()].sort());
  assert.equal(BY_CODE.size, 197);
  for (const [code, n] of Object.entries(SOURCE.countries)) { assert.ok(Number.isInteger(n) && n > 0, code); assert.equal(BY_CODE.get(code).pop, n, code); }
  assert.match(SOURCE.source, /World Population Prospects 2024/); assert.match(SOURCE.license, /CC BY 3\.0 IGO/);
  for (const code of ['XK', 'TW', 'PS', 'VA']) assert.ok(SOURCE.countries[code], code);
});

test('values show up to 3 significant digits, in the words of each language', () => {
  const cases = [[10411834, '10,4 milhões', '10.4 million'], [1416096094, '1,42 mil milhões', '1.42 billion'], [9492, '9,49 mil', '9.49 thousand'], [501, '501', '501'], [1e6, '1 milhão', '1 million'], [999950, '1 milhão', '1 million'], [2e6, '2 milhões', '2 million'], [347275808, '347 milhões', '347 million']];
  for (const [n, pt, en] of cases) { app.lang('pt'); assert.equal(spaces(app.popFmt(n)), pt); app.lang('en'); assert.equal(spaces(app.popFmt(n)), en); }
});

const READ = [
  ...['100000', '100 000', '100.000', '100,000'].map(x => [x, 1e5]),
  ...['10 mil', '10mil', '10k', '10K', '10 thousand'].map(x => [x, 1e4]),
  ...['1 milhão', '1 milhao', '1m', '1M', '1 mi', '1 million'].map(x => [x, 1e6]), ...['2 milhões', '2 milhoes'].map(x => [x, 2e6]),
  ...['1,4 mil milhões', '1400 milhões', '1.4 billion', '1.4bn', '1.4b', '1,4 bilhões'].map(x => [x, 1.4e9]),
  ...['10,5 milhões', '10.5M', '  10,5   MILHÕES ', '10 500 000', '10.500.000', '10,500,000'].map(x => [x, 10.5e6]),
];
test('every way of writing a number is read', () => {
  for (const [text, n] of READ) assert.deepEqual(values(text), [n], text);
  assert.deepEqual(values('1.416 milhões'), [1416000, 1.416e9], 'both readings');
  assert.deepEqual(values('1,416 million'), [1416000, 1.416e9]);
  for (const text of ['abc', 'milhões', '10 bananas', '1.2.3', '10,,5', '1 00 000', '-5', '']) assert.equal(values(text), null, text);
});

test('either reading of a dot or a comma is accepted, in China and in a country of 1.4 million', () => {
  const { BY } = app;
  assert.equal(app.judgePopulation('1.416 milhões', BY.CN, true).ok, true);
  assert.equal(app.judgePopulation('1.416 milhões', { pop: 1420000 }, true).ok, true);
  assert.equal(app.judgePopulation('1.416 milhões', BY.PT, false).ok, false);
});

test('the limits: 15%, 25% below 1 million, 10% for all in Extreme', () => {
  const c = pop => ({ pop }), ok = (v, pop, x) => app.judgePopulation(String(v), c(pop), x).ok;
  const limits = [[10e6, false, 0.15], [1e6, false, 0.15], [999999, false, 0.25], [40000, false, 0.25], [10e6, true, 0.1], [40000, true, 0.1]];
  for (const [pop, extreme, lim] of limits) for (const side of [1, -1]) {
    const edge = pop * lim, at = side > 0 ? Math.floor(pop + edge + 1e-6) : Math.ceil(pop - edge - 1e-6);
    assert.equal(ok(at, pop, extreme), true, `${pop} at the limit ${side * lim} ${extreme}`);
    assert.equal(ok(at + side, pop, extreme), false, `${pop} just past ${side * lim} ${extreme}`);
  }
});

test('a number below 1000 without a unit asks for the unit, unless it is right as it is', () => {
  const { BY } = app;
  assert.match(app.judgePopulation('10', BY.PT, false).ask, /Thousand or million/); assert.match(app.judgePopulation('10,5', BY.PT, false).ask, /Thousand or million/);
  assert.equal(app.judgePopulation('500', BY.VA, true).ok, true);
  assert.equal(app.judgePopulation('1000', BY.PT, false).ok, false);
  assert.equal(app.judgePopulation('10 mil', BY.PT, false).ok, false, 'with a unit it is an answer');
});

test('choosing: 4 values in order, each at least 1.5 times the one before, the right one in every position', () => {
  const at = new Set();
  for (const c of app.pool('World')) for (let i = 0; i < 20; i++) {
    const o = app.popOptions(c), right = o.indexOf(Number(c.pop.toPrecision(3)));
    assert.equal(o.length, 4); assert.ok(right >= 0, c.code); if (c.code === 'PT') at.add(right);
    for (let k = 1; k < 4; k++) assert.ok(o[k] / o[k - 1] >= 1.5, `${c.code}: ${o}`);
    assert.equal(new Set(o.map(app.popFmt)).size, 4); assert.ok(o[0] >= 1);
  }
  assert.equal(at.size, 4);
});

test('compare: 20 different pairs in every region and in the 17 groups, as close as the rule allows', () => {
  const regions = [...app.CONTINENTS, ...app.GROUPS.map(g => 'g:' + g.id)];
  assert.equal(regions.length, 24);
  for (const region of regions) for (const extreme of [false, true]) for (let round = 0; round < 5; round++) {
    const [lo, hi] = extreme ? [1.15, 1.5] : [1.5, 4], codes = app.pool(region).map(c => c.code), pairs = app.comparePairs(region, extreme), where = `${region} ${extreme}`;
    assert.equal(pairs.length, 20, where);
    assert.equal(new Set(pairs.map(p => [...p].sort().join())).size, 20, 'no pair twice: ' + where);
    assert.ok(pairs.every(p => p.every(c => codes.includes(c))), 'inside the region: ' + where);
    const all = codes.flatMap((a, i) => codes.slice(i + 1).map(b => app.popRatio(a, b))).filter(x => x >= lo).sort((a, b) => a - b), got = pairs.map(p => app.popRatio(...p)).sort((a, b) => a - b);
    assert.ok(got[0] >= lo, where);
    const inside = all.filter(x => x <= hi).length;
    if (inside >= 20) assert.ok(got[19] <= hi, where); else assert.deepEqual(got, all.slice(0, 20), 'the nearest above: ' + where);
  }
});

for (const size of SIZES) {
  describe(`at ${size.width}x${size.height}`, { concurrency: 3 }, () => {
    test('off by default: the population is only in the Explore card', async () => {
      for (const locale of ['en-GB', 'pt-PT']) {
        const { context, page, errors, requests } = await openPage(browser, { ...size, locale });
        const check = async what => assert.equal(await page.evaluate(() => {
          const box = document.body.cloneNode(true); box.querySelectorAll('.expansions, script').forEach(e => e.remove());
          return (box.innerHTML.match(/.{0,40}(populati|populaç|2025 data|Dados de 2025).{0,40}/i) || [])[0] || null;
        }), null, `${locale}: ${what}`);
        await check('today');
        await page.click('[data-learn]'); await check('meeting a country'); await page.click('#endBtn'); await check('results'); await page.click('#homeBtn');
        for (const name of ['practice', 'progress']) {
          await tab(page, name);
          assert.match(await page.textContent('.expansions h2'), /^(Expansions|Expansões)$/);
          assert.equal(await page.locator('.expansions input').count(), 2, 'both switches are in ' + name);
          assert.equal(await page.isChecked('#popChk'), false); assert.equal(await page.isChecked('#relChk'), false);
          await check(name);
        }
        await tab(page, 'practice'); await page.click('#subjectSeg [data-v="mega"]'); await page.click('#moreOpts summary'); await check('mega setup'); assert.equal(await page.locator('#megaPopChk').count(), 0);
        await tab(page, 'explore'); await page.selectOption('#regionSel2', 'World'); await page.fill('#q', 'Portugal'); await page.click('#grid .gcard[data-c="PT"]');
        assert.match(spaces(await page.textContent('#info dl.kv')), locale === 'en-GB' ? /Population\s*10\.4 million\s*2025 data · UN/ : /População\s*10,4 milhões\s*Dados de 2025 · ONU/);
        await oneSource(page, 'explore'); assert.equal(await page.locator('.skrow').count(), 3);
        clean(errors, requests); await context.close();
      }
    });

    test('while typing, the reading shows under the box, in both languages', async () => {
      const { context, page, errors, requests } = await openPage(browser, size);
      for (const [lang, sep] of [['en', ','], ['pt', ' ']]) {
        await openCard(page, oneCard('PT', { lang }));
        for (const [text, n] of READ) { await page.fill('#typeIn', text); assert.equal(spaces(await page.textContent('#popRead')), '= ' + String(n).replace(/\B(?=(\d{3})+$)/g, sep), `${lang}: ${text}`); }
        await page.fill('#typeIn', '1.416 milhões'); assert.match(await page.textContent('#popRead'), /^= .+ (or|ou) .+$/);
        await page.fill('#typeIn', 'abc'); assert.equal(await page.textContent('#popRead'), '');
      }
      clean(errors, requests); await context.close();
    });

    test('text that makes no sense, or without a unit, can be fixed and never counts as a mistake', async () => {
      const { context, page, errors, requests } = await openPage(browser, size);
      const store = oneCard('PT'); await openCard(page, store);
      for (const [text, says] of [['muita gente', /could not read/], ['10', /Thousand or million/]]) {
        await send(page, text); assert.match(await page.textContent('#note.ok'), says);
        assert.equal(await page.inputValue('#typeIn'), text, 'the text stays, to be completed');
        assert.deepEqual((await readStore(page)).stats['pop:PT'], store.stats['pop:PT']);
      }
      await page.keyboard.type('m'); await page.keyboard.press('Enter'); // 10 → 10m
      assert.match(spaces(await page.textContent('#note.good')), /10\.4 million.*4% too low/);
      await oneSource(page, 'review');
      const s = (await readStore(page)).stats['pop:PT']; assert.equal(s.k, 2); assert.equal(s.lapses, 0);
      await openCard(page, oneCard('VA')); await send(page, '500'); assert.equal((await readStore(page)).stats['pop:VA'].k, 2, 'the Vatican needs no unit');
      await openCard(page, oneCard('PT')); await send(page, '20 milhões');
      assert.match(spaces(await page.textContent('#note.bad')), /92\.1% too high.*10\.4 million/); await oneSource(page, 'a wrong answer');
      clean(errors, requests); await context.close();
    });

    test('practice, typed: 15% or 25%, a second try, and 10% with one try in Extreme', async () => {
      const { context, page, errors, requests } = await openPage(browser, { ...size, store: inPractice({ popMode: 'c2p', region: 'g:weu' }) });
      for (const extreme of [false, true]) {
        if (extreme) { await page.click('#moreOpts summary'); await page.click('label.switch:has(#extremeChk)'); await top(page); }
        await page.click('#startBtn');
        for (let q = 0; q < 6; q++) {
          const c = await asked(page), lim = extreme ? 0.1 : c.pop < 1e6 ? 0.25 : 0.15, right = q % 2 === 0;
          const was = (await readStore(page)).stats['pop:' + c.code] || { n: 0, k: 0 };
          const answer = String(right ? Math.floor(c.pop * (1 + lim)) : Math.ceil(c.pop * (1 + lim)) + 1);
          await send(page, answer);
          if (!right && !extreme) { assert.equal(await page.locator('#nextBtn').count(), 0, 'one more try'); await send(page, answer); }
          await page.waitForSelector('#nextBtn');
          assert.match(await page.textContent('#note'), /%/); await oneSource(page, 'typed');
          const s = (await readStore(page)).stats['pop:' + c.code];
          assert.deepEqual([s.n, s.k], [was.n + 1, was.k + (right ? 1 : 0)], c.code);
          await page.click('#nextBtn'); await page.waitForFunction(n => document.querySelector('.counters b').textContent.startsWith(n + '/'), q + 2);
        }
        await page.click('#endBtn'); await oneSource(page, 'results with misses'); assert.match(await page.textContent('#qcard .big'), /3 \/ 6/); await page.click('#setupBtn');
      }
      clean(errors, requests); await context.close();
    });

    test('practice, choosing: with the keyboard and with a click, and both are recorded', async () => {
      const { context, page, errors, requests } = await openPage(browser, { ...size, store: inPractice({ popMode: 'p4' }) });
      await page.click('#startBtn');
      let c = await asked(page); await oneSource(page, 'four values');
      const right = async x => page.locator('#choices .choice').evaluateAll((els, v) => els.findIndex(e => e.dataset.v === v), String(Number(x.pop.toPrecision(3))));
      let i = await right(c); await page.keyboard.press(String(i + 1));
      assert.equal(await page.locator('#choices .choice.right').count(), 1); assert.equal((await readStore(page)).stats['pop:' + c.code].k, 1);
      await page.waitForFunction(() => document.querySelector('.counters b').textContent.startsWith('2/'));
      c = await asked(page); i = await right(c); await page.locator('#choices .choice').nth((i + 1) % 4).click();
      assert.equal(await page.locator('#choices .choice.wrong').count(), 1); assert.equal((await readStore(page)).stats['pop:' + c.code].lapses, 1);
      await oneSource(page, 'after a wrong choice'); assert.ok(await noOverflow(page));
      clean(errors, requests); await context.close();
    });

    test('compare: a full round with keys and clicks, and the progress stays exactly as it was', async () => {
      const store = clone(FIXTURES[2].store); store.prefs = { ...store.prefs, ...inPractice().prefs, religion: false };
      const { context, page, errors, requests } = await openPage(browser, { ...size, store });
      assert.equal(await page.getAttribute('[data-v="cmp"]', 'aria-pressed'), 'true', 'the default mode');
      await page.click('#startBtn');
      let run = 0, best = 0, right = 0; const seen = new Set();
      for (let q = 0; q < 20; q++) {
        const codes = await page.locator('#choices .choice').evaluateAll(els => els.map(e => e.dataset.c));
        assert.equal(codes.length, 2); assert.ok(!seen.has([...codes].sort().join())); seen.add([...codes].sort().join());
        assert.equal((await page.innerText('#view')).match(LINE), null, 'nothing given away'); assert.equal((await page.textContent('#choices .v')).trim(), '');
        const pops = codes.map(c => SOURCE.countries[c]), big = pops[0] > pops[1] ? 0 : 1, ok = q % 5 !== 4, pick = ok ? big : 1 - big;
        if (q % 2) await page.keyboard.press(String(pick + 1)); else await page.locator('#choices .choice').nth(pick).click();
        run = ok ? run + 1 : 0; best = Math.max(best, run); right += ok;
        assert.equal(await page.locator('#choices .choice.right').getAttribute('data-c'), codes[big]);
        assert.equal(await page.locator('#choices .choice.wrong').count(), ok ? 0 : 1);
        if (q < 2) {
          const x = (Math.max(...pops) / Math.min(...pops)).toLocaleString('en-GB', { maximumFractionDigits: 1 });
          assert.ok((await page.textContent('#note')).includes(`${x} times`)); await oneSource(page, 'compare');
          assert.equal(await page.locator('#mapHost .s-target').first().getAttribute('data-c'), codes[big]); assert.equal(await page.locator('#mapHost .s-alt').first().getAttribute('data-c'), codes[1 - big]);
          assert.ok(await noOverflow(page));
        }
        await page.keyboard.press('Enter');
      }
      assert.match(await page.textContent('#qcard'), new RegExp(`${right} / 20[\\s\\S]*Best streak: ${best}`));
      assert.deepEqual(progressOf(await readStore(page)), progressOf(store), 'reviews, levels, days and bests are untouched');
      clean(errors, requests); await context.close();
    });

    test('compare plays in all the regions and the 17 groups', async () => {
      const { context, page, errors, requests } = await openPage(browser, { ...size, store: inPractice() });
      const regions = await page.locator('#regionSel option').evaluateAll(els => els.map(e => e.value)); assert.equal(regions.length, 24);
      for (const r of regions) {
        await page.selectOption('#regionSel', r); await page.click('#startBtn');
        assert.match(await page.textContent('.counters'), /1\/20/, r);
        await page.keyboard.press('1'); await page.waitForSelector('#nextBtn'); await page.click('#endBtn'); await page.click('#setupBtn');
      }
      assert.deepEqual((await readStore(page)).stats, {});
      clean(errors, requests); await context.close();
    });

    test('learn, with both expansions: presented, chosen, then typed; the groups do not depend on them', async () => {
      const RELIGIONS = JSON.parse(fs.readFileSync(path.join(root, 'religions.json'), 'utf8')).countries, WORD = { cath: 'Catholic', prot: 'Protestant', orth: 'Orthodox', islam: 'Islam' };
      for (const religion of [false, true]) {
        const { context, page, errors, requests } = await openPage(browser, { ...size, store: { prefs: { v2: true, population: true, religion, lang: 'en' }, stats: {} } });
        await page.click('[data-learn="weu"]');
        assert.match(spaces(await page.textContent('#qcard dl.kv')), /Population\s*10\.4 million/); await oneSource(page, 'meet');
        await page.click('#endBtn'); await page.click('#homeBtn');
        await playLearn(page, 'weu', { relAnswer: c => RELIGIONS[c].religions.map(r => WORD[r]).join(', ') });
        const keys = Object.keys((await readStore(page)).stats);
        assert.equal(keys.filter(k => k.startsWith('pop:')).length, 5); assert.equal(keys.filter(k => k.startsWith('rel:')).length, religion ? 5 : 0);
        assert.match(await page.textContent('.resultcard'), / 0 missed/); assert.ok(await noOverflow(page));
        clean(errors, requests); await context.close();
      }
      // a group learned before switching on stays learned, and what is missing is presented five countries at a time
      const store = { stats: {}, intro: {}, prefs: { v2: true, lang: 'en', tab: 'today' } };
      for (const code of ['PT', 'ES', 'FR', 'BE', 'NL', 'LU', 'DE', 'CH', 'AT', 'LI', 'MC', 'AD']) { store.intro[code] = 1; for (const sk of ['map', 'flag', 'cap']) store.stats[sk + ':' + code] = due({ iv: 30, due: Date.now() + 20 * DAY }); }
      const { context, page, errors, requests } = await openPage(browser, { ...size, store });
      const state = async () => { await tab(page, 'today'); if (await page.getAttribute('#pathBtn', 'aria-expanded') === 'false') await page.click('#pathBtn'); return page.evaluate(() => [document.querySelector('#hero h2').textContent, document.querySelector('.prow.current .pname').textContent, ...[...document.querySelectorAll('#path .prow .pill')].map(e => e.textContent)]); };
      const off = await state(); assert.equal(off[2], 'Known');
      await tab(page, 'progress'); await toggle(page); assert.deepEqual(await state(), off);
      assert.match(await page.textContent('#path .prow .expmeter'), /Population\s*0\/12/);
      await page.click('[data-learn="weu"]'); assert.match(await page.textContent('#qcard'), /Population · 1 of 5/);
      clean(errors, requests); await context.close();
    });

    test('mega: the switch is off by default, and adds one step with any other combination', async () => {
      for (const [religion, megaMap] of [[false, false], [true, true]]) {
        const { context, page, errors, requests } = await openPage(browser, { ...size, store: inPractice({ subject: 'mega', religion, megaMap }) });
        await page.click('#moreOpts summary'); assert.equal(await page.isChecked('#megaPopChk'), false);
        await page.click('label.switch:has(#megaPopChk)'); await top(page); assert.match(await page.textContent('.setupdesc'), /population/);
        await page.click('#startBtn');
        const country = async (name, cap, code, pop) => {
          await send(page, name); await send(page, cap); await page.click(`#megaFlags .choice[data-c="${code}"]`);
          if (religion) { await page.waitForSelector('#relSkip'); await page.click('#relSkip'); }
          await page.waitForSelector('#popSkip'); assert.match(await page.textContent('#megaQ'), religion ? /Step 5/ : /Step 4/);
          if (pop) { await send(page, '80'); assert.match(await page.textContent('#mNote, #note'), /Thousand or million/); await send(page, pop); } else await page.click('#popSkip');
          await oneSource(page, 'mega');
          if (megaMap) { await page.waitForSelector('#mapSkip'); assert.match(await page.textContent('#megaQ'), /Step 6/); await page.click('#mapSkip'); }
        };
        await country('Germany', 'Berlin', 'DE', '84m'); await country('Estonia', 'Tallinn', 'EE', null);
        assert.equal(await page.textContent('#mPop'), '1'); assert.ok(await noOverflow(page));
        const [bar, last] = [await page.locator('.bar').boundingBox(), await page.locator('.counters span').last().boundingBox()];
        assert.ok(last.x + last.width <= bar.x + bar.width - 8, 'the counters stay inside their card');
        await page.click('#giveUpBtn');
        assert.match(await page.textContent('.bar .desc'), /Population 1\/2/); assert.match(spaces(await page.textContent('.bar .q')), /Wrong population \(1\)[\s\S]*Estonia[\s\S]*million/); await oneSource(page, 'mega results');
        const s = (await readStore(page)).stats; assert.deepEqual([s['pop:DE'].k, s['pop:EE'].lapses], [1, 1]);
        clean(errors, requests); await context.close();
      }
    });

    test('mega: ending the round right after picking a flag is not an error', async () => {
      const { context, page, errors, requests } = await openPage(browser, { ...size, store: inPractice({ subject: 'mega' }) });
      await page.click('#startBtn'); await send(page, 'Germany'); await send(page, 'Berlin');
      await page.click('#megaFlags .choice[data-c="DE"]'); await page.click('#giveUpBtn');
      await page.waitForTimeout(800); // longer than the pause that shows the flag
      assert.equal(await page.locator('#againBtn').count(), 1);
      clean(errors, requests); await context.close();
    });

    test('progress from v1.0.0, v1.1.0 and v1.2.0 opens and imports with nothing lost; off and on again erases nothing', async () => {
      for (const { v, file, store } of FIXTURES) {
        const { context, page, errors, requests } = await openPage(browser, { ...size, store });
        assert.deepEqual(progressOf(await readStore(page)), progressOf(store), 'opens v' + v);
        await tab(page, 'progress'); assert.equal(await page.isChecked('#relChk'), v === '1.2.0', 'religion as it was'); assert.equal(await page.isChecked('#popChk'), false);
        await toggle(page); assert.deepEqual(progressOf(await readStore(page)), progressOf(store), 'on: v' + v);
        await tab(page, 'practice'); await page.click('#subjectSeg [data-v="pop"]'); await page.click('[data-v="c2p"]'); await page.selectOption('#regionSel', 'World'); await top(page); await page.click('#startBtn');
        const c = await asked(page); await page.click('#skipBtn'); await oneSource(page, 'show me'); await page.click('#endBtn'); await page.click('#setupBtn');
        const played = await readStore(page); assert.equal(played.stats['pop:' + c.code].lapses, 1);
        for (const [k, s] of Object.entries(store.stats)) assert.deepEqual(played.stats[k], s);
        await toggle(page); assert.equal(await page.locator('#subjectSeg [data-v="pop"]').count(), 0);
        assert.equal(await page.getAttribute('#subjectSeg [data-v="map"]', 'aria-pressed'), 'true');
        assert.deepEqual(progressOf(await readStore(page)), progressOf(played), 'off keeps everything');
        await tab(page, 'progress'); const [download] = await Promise.all([page.waitForEvent('download'), page.click('#exportBtn')]);
        const out = JSON.parse(fs.readFileSync(await download.path(), 'utf8')); assert.equal(out.format, 1); assert.deepEqual(progressOf(out.store), progressOf(played));
        await toggle(page); assert.deepEqual(progressOf(await readStore(page)), progressOf(played), 'on again');
        for (const f of [await download.path(), file]) {
          await page.setInputFiles('#importFile', { name: 'p.json', mimeType: 'application/json', buffer: fs.readFileSync(f) });
          await page.click('#importYes'); await page.waitForSelector('#dataMsg.good');
          assert.deepEqual(progressOf(await readStore(page)), progressOf(JSON.parse(fs.readFileSync(f, 'utf8')).store));
        }
        clean(errors, requests); await context.close();
      }
    });

    test('the two switches are independent, and each one hides only its own reviews', async () => {
      const store = oneCard('PT', { population: false }); store.stats['rel:ES'] = due(); store.stats['pop:FR'] = due();
      const { context, page, errors, requests } = await openPage(browser, { ...size, store });
      assert.equal(await page.locator('#revBtn').count(), 0); await tab(page, 'progress');
      const now = async n => assert.match(await page.textContent('.actcard'), new RegExp(`(^|\\D)${n} due now`));
      await now(0); await toggle(page); await now(2); assert.equal(await page.isChecked('#relChk'), false);
      await toggle(page, 'rel'); await now(3); assert.equal(await page.locator('.stats3 .stat').count(), 5);
      await toggle(page); await now(1); assert.equal(await page.isChecked('#relChk'), true); assert.equal(await page.locator('.stats3 .stat').count(), 4);
      clean(errors, requests); await context.close();
    });

    test('every screen fits, with only population and with both, in both languages', async () => {
      for (const religion of [false, true]) for (const lang of ['en', 'pt']) {
        const { context, page, errors, requests } = await openPage(browser, { ...size, store: { stats: { 'pop:PT': due({ iv: 0, lapses: 2 }) }, prefs: { v2: true, population: true, religion, lang } } });
        for (const name of ['today', 'practice', 'explore', 'progress']) { await tab(page, name); assert.ok(await noOverflow(page), `${name} ${lang} ${religion}`); }
        await page.click('#progSeg [data-v="pop"]'); await oneSource(page, 'progress'); assert.ok(await noOverflow(page));
        assert.ok(await page.locator('.tablewrap').evaluateAll(els => els.every(e => e.scrollWidth <= e.clientWidth)), `the table fits ${lang} ${religion}`);
        await tab(page, 'explore'); await page.selectOption('#regionSel2', 'World'); await page.fill('#q', 'Portugal'); await page.click('#grid .gcard[data-c="PT"]');
        assert.equal(await page.locator('.skrow').count(), religion ? 5 : 4); await oneSource(page, 'explore');
        await tab(page, 'practice');
        for (const sub of ['map', 'flags', 'caps', 'pop', ...(religion ? ['rel'] : []), 'mega']) { await top(page); await page.click(`#subjectSeg [data-v="${sub}"]`); const b = await page.locator('#startBtn').boundingBox(); assert.ok(b.y + b.height <= size.height, `Start on screen: ${sub} ${lang} ${religion}`); }
        clean(errors, requests); await context.close();
      }
    });
  });
}
