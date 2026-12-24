/* ---------- Population Expansion: how many people live in each country, roughly ----------
   Optional and off by default (P.population). c.pop = people, all from the same year (DATA.popYear).
   Explore shows the population even when the expansion is off. */
// 3 significant digits, in words: "10.4 million", "1,42 mil milhões", "9.49 thousand", "501"
function popFmt(n) {
  const r = Number(n.toPrecision(3)); // round first, so 999 950 becomes "1 million" and not "1000 thousand"
  const [unit, key] = r >= 1e9 ? [1e9, 'pop.e9'] : r >= 1e6 ? [1e6, 'pop.e6'] : r >= 1e3 ? [1e3, 'pop.e3'] : [1, ''];
  const x = (r / unit).toLocaleString(locale(), { maximumSignificantDigits: 3 });
  return key ? t(key, { n: r / unit, x }) : x;
}
const popStr = c => popFmt(c.pop);
const popSource = () => `<span class="muted small popsrc">${esc(t('pop.source', { y: DATA.popYear }))}</span>`; // once per screen, wherever a population shows
const popRow = c => `<dt>${esc(t('tab.pop'))}</dt><dd>${esc(popStr(c))}<div>${popSource()}</div></dd>`;
const popFact = (c, source) => `<div class="c relfact">${esc(t('tab.pop'))}: <b>${esc(popStr(c))}</b>${source ? '<br>' + popSource() : ''}</div>`;

/* ---------- reading what was typed ---------- */
const POP_UNITS = {};
for (const [value, words] of [
  [1e3, 'mil, milhar, milhares, k, thousand, thousands'],
  [1e6, 'm, mi, milhao, milhoes, million, millions'],
  [1e9, 'mil milhoes, mil milhao, bilhao, bilhoes, billion, billions, bn, b'],
]) for (const w of words.split(', ')) POP_UNITS[w] = value;
// The one or two numbers a text can mean: "1.416" is 1.416 or 1416. Empty when it is not a number
function numberReadings(s) {
  const dec = x => Number(x.replace(',', '.'));
  if (/^\d+$/.test(s)) return [Number(s)];
  if (/^\d{1,3}( \d{3})+([.,]\d+)?$/.test(s)) return [dec(s.replace(/ /g, ''))];
  if (/^\d+[.,]\d+$/.test(s)) return /^[1-9]\d{0,2}[.,]\d{3}$/.test(s) ? [dec(s), Number(s.replace(/[.,]/, ''))] : [dec(s)];
  if (/^\d{1,3}(\.\d{3})+$/.test(s) || /^\d{1,3}(,\d{3})+$/.test(s)) return [Number(s.replace(/[.,]/g, ''))];
  if (/^\d{1,3}(\.\d{3})+,\d+$/.test(s)) return [dec(s.replace(/\./g, ''))];
  if (/^\d{1,3}(,\d{3})+\.\d+$/.test(s)) return [Number(s.replace(/,/g, ''))];
  return [];
}
// { values: possible readings, bare: no unit was written }, or null when it makes no sense
function parsePopulation(text) {
  const s = String(text).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  const m = s.match(/^(\d[\d\s.,]*?) ?([a-z][a-z ]*)?$/); if (!m) return null;
  const unit = m[2] ? POP_UNITS[m[2]] : 1; if (!unit) return null;
  let values = numberReadings(m[1].replace(/ ?([.,]) ?/g, '$1'));
  if (!values.length) return null;
  if (!m[2]) values = values.slice(-1); // nobody means 1.416 people: without a unit the separator marks the thousands
  return { values: values.map(v => Math.round(v * unit * 1000) / 1000), bare: !m[2] };
}
const popTolerance = (c, extreme) => (extreme ? 0.1 : c.pop < 1e6 ? 0.25 : 0.15);
const popWithin = (v, c, extreme) => Math.abs(v - c.pop) <= c.pop * popTolerance(c, extreme) + 1e-6;
// { ask } when the text needs fixing first (never a mistake), otherwise { ok, value }; null when nothing was typed
function judgePopulation(text, c, extreme) {
  if (!text.trim()) return null;
  const p = parsePopulation(text); if (!p) return { ask: t('pop.bad') };
  const value = p.values.reduce((a, b) => (Math.abs(b - c.pop) < Math.abs(a - c.pop) ? b : a));
  const ok = popWithin(value, c, extreme);
  if (!ok && p.bare && value < 1000) return { ask: t('pop.unit') };
  return { ok, value };
}
const popPlain = v => v.toLocaleString(locale(), { maximumFractionDigits: 3, useGrouping: 'always' });
function popReading(text) { const p = parsePopulation(text); return p ? '= ' + p.values.map(popPlain).join(` ${t('pop.or')} `) : ''; }
function popDiff(value, c) { // how far the answer was from the real value
  const d = 100 * (value - c.pop) / c.pop, a = Math.abs(d);
  if (a < 0.05) return t('pop.exact');
  return t(d > 0 ? 'pop.above' : 'pop.below', { p: a.toLocaleString(locale(), { maximumFractionDigits: a < 100 ? 1 : 0 }) });
}
const popRight = (value, c) => esc(t('pop.right', { x: popStr(c), d: popDiff(value, c) }));

// The typing strip, with the reading of what is typed under it
const popInput = (label, buttons = '') => `<div class="typebar"><input id="typeIn" data-pop autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${esc(t('ph.pop'))}" aria-label="${esc(t('tab.pop'))}" aria-describedby="popRead"><button class="btn primary" id="submitBtn">${esc(label)}</button>${buttons}</div><div class="popread" id="popRead"></div>`;
function bindPopInput(go) {
  const inp = $('#typeIn'); inp.focus();
  inp.oninput = () => { $('#popRead').textContent = popReading(inp.value); };
  inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); go(inp.value); } };
  $('#submitBtn').onclick = () => go(inp.value);
}
function popFix() { const inp = $('#typeIn'); shake(inp); inp.setSelectionRange(inp.value.length, inp.value.length); } // keep the text, ready to be completed

/* ---------- choosing: 4 values in order, each at least 1.5 times the one before ---------- */
function popOptions(c) {
  const STEP = 1.6, MAX = 3.5e9, right = Number(c.pop.toPrecision(3)); // 1.6 leaves room for rounding; nothing far above the largest country
  const above = shuffle([0, 1, 2, 3].filter(n => right * STEP ** n <= MAX))[0];
  const round = v => Math.round(Number(v.toPrecision(3)));
  const out = [right];
  for (let i = above; i > 0; i--) {
    const top = out[out.length - 1], most = Math.min(2.6, (MAX / top) ** (1 / i));
    out.push(round(top * (STEP + Math.random() * (most - STEP))));
  }
  while (out.length < 4) out.unshift(round(out[0] / (STEP + Math.random())));
  return out;
}
function popChoices(box, c, onPick) {
  const opts = popOptions(c), right = opts.indexOf(Number(c.pop.toPrecision(3)));
  box.innerHTML = opts.map((v, i) => `<button type="button" class="choice" data-v="${v}"><span class="k">${i + 1}</span>${esc(popFmt(v))}</button>`).join('');
  const btns = [...box.querySelectorAll('.choice')];
  box.onclick = e => {
    const b = e.target.closest('.choice'); if (!b || b.disabled || session.locked) return;
    const ok = btns.indexOf(b) === right;
    for (const x of btns) x.disabled = true;
    btns[right].classList.add('right'); if (!ok) b.classList.add('wrong');
    onPick(ok);
  };
}

/* ---------- comparing: which of two countries has more people ----------
   It never touches the spaced repetition or the levels: with two options, half of the answers are right by luck. */
const CMP_ROUND = 20;
const popRatio = (a, b) => Math.max(BY[a].pop, BY[b].pop) / Math.min(BY[a].pop, BY[b].pop);
function comparePairs(region, extreme) { // pairs of codes, no pair twice
  const [lo, hi] = extreme ? [1.15, 1.5] : [1.5, 4], out = [], seen = new Set();
  for (const r of region === 'World' ? ['World'] : [region, 'World']) { // the region first, the world only if it runs out of pairs
    const codes = pool(r).map(c => c.code), fit = [], wide = [];
    codes.forEach((a, i) => { for (const b of codes.slice(i + 1)) { const x = popRatio(a, b); if (x >= lo) (x <= hi ? fit : wide).push({ a, b, x }); } });
    for (const p of [...shuffle(fit), ...wide.sort((p, q) => p.x - q.x)]) {
      if (out.length === CMP_ROUND) break;
      const key = [p.a, p.b].sort().join('-');
      if (!seen.has(key)) { seen.add(key); out.push(shuffle([p.a, p.b])); }
    }
    if (out.length === CMP_ROUND) break;
  }
  return shuffle(out);
}
function renderCompare() {
  const s = session;
  if (s.phase === 'done') {
    view.innerHTML = `<div class="quiz"><div class="card" id="qcard"><div class="big">${s.right} / ${s.queue.length} · ${Math.round(100 * s.right / s.queue.length)}%</div>
      <div class="desc">${esc(t('cmp.best', { n: s.bestStreak }))} · ${fmtTime(s.ms)} · ${esc(regionLabel(s.region))}${s.extreme ? ' · ' + esc(t('res.extreme')) : ''}</div>
      <div style="margin-top:14px">${doneButtons()}</div></div><div><div class="maphost side" id="mapHost"></div><div class="sidecap">${esc(regionLabel(s.region))}</div></div></div>`;
    WM.mount($('#mapHost'), { hover: false }); WM.setRegion(s.region); WM.clear(); WM.fitRegion();
    bindDone('pop'); return;
  }
  const pair = s.queue[s.i].map(code => BY[code]);
  const option = (c, i) => `<button type="button" class="choice cmpopt" data-c="${c.code}"><span class="k">${i + 1}</span><img src="${c.flag}" alt=""><span class="n">${esc(cn(c))}</span><span class="v"></span></button>`;
  view.innerHTML = `<div class="quiz"><div class="card" id="qcard">
      <div class="counters cmpcount"><span>${esc(t('c.question'))}<b>${s.i + 1}/${s.queue.length}</b></span><span>${esc(t('c.right'))}<b id="cmpRight">${s.right}</b></span><span>${esc(t('today.streak'))}<b id="cmpStreak">${s.streak}</b></span><span>${esc(t('c.time'))}<b id="clock">${fmtTime(Date.now() - s.t0)}</b></span></div>
      <div class="ask">${esc(t('cmp.ask'))}</div><div class="choices" id="choices">${pair.map(option).join('')}</div>
      <div class="note" id="note" role="status"></div><div class="actions" id="cmpActions"><button class="btn danger" id="endBtn">${esc(t('btn.end'))}</button></div></div>
    <div><div class="maphost side" id="mapHost"></div><div class="sidecap" id="sidecap">${esc(regionLabel(s.region))}</div></div></div>`;
  WM.mount($('#mapHost'), { hover: false }); WM.setRegion(s.region); WM.clear(); WM.fitRegion(400);
  startClock();
  $('#endBtn').onclick = () => finish();
  $('#choices').onclick = e => { const b = e.target.closest('.choice'); if (b && !s.locked) answerCompare(b.dataset.c); };
}
function answerCompare(code) {
  const s = session, [big, small] = s.queue[s.i].map(x => BY[x]).sort((a, b) => b.pop - a.pop), ok = code === big.code;
  s.locked = true;
  if (ok) { s.right++; s.streak++; s.bestStreak = Math.max(s.bestStreak, s.streak); } else s.streak = 0;
  $('#cmpRight').textContent = s.right; $('#cmpStreak').textContent = s.streak;
  for (const b of document.querySelectorAll('#choices .choice')) {
    b.disabled = true; b.querySelector('.v').textContent = popStr(BY[b.dataset.c]);
    if (b.dataset.c === big.code) b.classList.add('right'); else if (!ok) b.classList.add('wrong');
  }
  const x = popRatio(big.code, small.code).toLocaleString(locale(), { maximumFractionDigits: 1 });
  note(`${esc(t(ok ? 'ans.correct' : 'cmp.wrong'))} <span class="cmpwhy">${esc(t('cmp.ratio', { a: cn(big), b: cn(small), x }))}</span>`, ok ? 'good' : 'bad');
  $('#cmpActions').insertAdjacentHTML('afterbegin', `<button class="btn primary" id="nextBtn">${esc(t('btn.next'))}</button>`);
  $('#cmpActions').insertAdjacentHTML('afterend', `<div style="margin-top:10px">${popSource()}</div>`);
  if (![big, small].every(c => inRegion(c, s.region))) WM.setRegion('World');
  WM.set(big.code, 's-target'); WM.set(small.code, 's-alt'); WM.focusPair(big.code, small.code);
  $('#sidecap').innerHTML = [[big, 'target'], [small, 'ok']].map(([c, col]) => `<span class="mapkey"><i style="background:var(--${col})"></i>${esc(cn(c))}</span>`).join('');
  bindNext(); $('#nextBtn').focus({ preventScroll: true });
}
