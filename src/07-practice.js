const MODES = {
  map: [{ id: 'find' }, { id: 'name' }, { id: 'all' }],
  flags: [{ id: 'f2c' }, { id: 'c2f' }],
  caps: [{ id: 'c2cap' }, { id: 'cap2c' }],
  rel: [{ id: 'c2r' }],
  pop: [{ id: 'cmp' }, { id: 'c2p' }, { id: 'p4' }],
};
const modeLabel = id => t('mode.' + id);
const modeDesc = id => t('mode.' + id + '.desc');
const modeDescX = id => t('xdesc.' + id);
const skillOf = tab => ({ map: 'map', flags: 'flag', caps: 'cap', rel: 'rel', pop: 'pop' }[tab]);
const modeKey = tab => ({ map: 'mapMode', flags: 'flagMode', caps: 'capMode', pop: 'popMode' }[tab]);
const modeOf = tab => P[modeKey(tab)] || MODES[tab][0].id; // religion has a single mode
function answerAllowed(tab, mode) { return !(mode === 'find' || mode === 'all' || mode === 'c2f' || tab === 'pop'); }
// In Population the mode itself says how to answer
function effectiveAnswer(tab, mode) { if (tab === 'pop') return mode === 'c2p' ? 'type' : 'choice'; if (!answerAllowed(tab, mode)) return null; return P.extreme ? 'type' : P.answer; }

/* ---------- PRACTICE: choose a subject (or Mega), a region and a mode, then start ---------- */
let moreOpen = false; // "More options" starts folded; it stays open while the learner is changing things
const isDue = (skill, code) => { const st = stat(skill, code); return !!(st && st.n && st.due <= Date.now()); };
function renderPractice() {
  const sub = P.subject;
  if (!session || session.tab !== sub) return renderSetup(sub);
  if (sub === 'mega') return renderMega();
  if (session.mode === 'cmp') return renderCompare();
  return sub === 'map' ? renderMapRound() : renderQuizRound(sub);
}
function startRound(sub) { moreOpen = false; if (sub === 'mega') megaStart(); else { newSession(sub); render(); } window.scrollTo(0, 0); }
// The options that apply to this subject and mode: the fields for "More options" and the one-line summary
function setupOptions(sub, mode, pl) {
  const fields = [], sum = [];
  const onOff = (label, on) => t('opt.state', { x: label, v: t(on ? 'opt.on' : 'opt.off') });
  const seg = (id, label, items) => fields.push(`<div class="field"><span class="label">${esc(label)}</span><div class="seg" id="${id}">${items.map(x => `<button type="button" data-v="${x.v}" aria-pressed="${x.on}" ${x.off ? `disabled title="${esc(x.off)}"` : ''}>${esc(x.label)}</button>`).join('')}</div></div>`);
  if (sub !== 'mega') {
    const skill = skillOf(sub), ans = answerAllowed(sub, mode) && effectiveAnswer(sub, mode);
    if (ans) {
      seg('ansSeg', t('ctl.answer'), [{ v: 'choice', on: ans === 'choice', label: t('ctl.choose'), off: P.extreme ? t('ctl.typedOnly') : '' }, { v: 'type', on: ans === 'type', label: t('ctl.type') }]);
      sum.push(ans === 'type' ? t('ctl.type') : t('ctl.choose'));
    }
    if (mode !== 'all' && mode !== 'cmp') {
      const sizes = [{ v: 'all', label: t('ctl.all', { n: pl.length }) }, { v: 'weak', label: t('ctl.weakest') }, { v: 'due', label: `${t('ctl.due')} (${pl.filter(c => isDue(skill, c.code)).length})` }];
      seg('sizeSeg', t('ctl.round'), sizes.map(x => ({ ...x, on: P.size === x.v })));
      sum.push((sizes.find(x => x.v === P.size) || sizes[0]).label);
    }
  } else {
    fields.push(`<div class="field"><span class="label">${esc(t('mega.steps'))}</span><label class="switch"><input type="checkbox" id="megaMapChk" ${P.megaMap ? 'checked' : ''}><span class="knob knob-blue"></span>${esc(t('mega.alsoMap'))}</label>${P.population ? `<label class="switch"><input type="checkbox" id="megaPopChk" ${P.megaPop ? 'checked' : ''}><span class="knob knob-blue"></span>${esc(t('mega.alsoPop'))}</label>` : ''}</div>`);
    sum.push(onOff(t('mega.alsoMapShort'), P.megaMap));
    if (P.population) sum.push(onOff(t('tab.pop'), !!P.megaPop));
  }
  const hard = mode === 'all' ? t('ctl.finalTest') : t('ctl.extreme');
  fields.push(`<div class="field"><span class="label">${esc(t('ctl.difficulty'))}</span><label class="switch"><input type="checkbox" id="extremeChk" ${P.extreme ? 'checked' : ''}><span class="knob"></span>${esc(hard)}</label></div>`);
  sum.push(onOff(hard, P.extreme));
  return { fields: fields.join(''), summary: sum.join(' · ') };
}
function renderSetup(sub) {
  const mega = sub === 'mega', mode = mega ? null : modeOf(sub), oneMode = !mega && MODES[sub].length === 1, pl = pool(P.region);
  const opts = setupOptions(sub, mode, pl);
  const subject = s => `<button type="button" class="subject ${s === 'mega' ? 'wide' : ''}" data-v="${s}" aria-pressed="${s === sub}">${esc(t('tab.' + s))}${s === 'mega' ? ` <small>${esc(P.religion ? t('mega.tagRel') : t('mega.tag'))}</small>` : ''}</button>`;
  const desc = mega ? megaDesc() : `${esc(P.extreme ? modeDescX(mode) : modeDesc(mode))}${sub === 'map' || sub === 'pop' ? '' : ' ' + esc(t('quiz.after'))}`;
  const side = mega ? `${esc(t('mega.inRegion'))}: <b>${pl.length}</b>` : `${esc(t('ctl.knownHere'))}: <b>${pl.filter(c => mastered(skillOf(sub), c.code)).length} / ${pl.length}</b>`;
  view.innerHTML = `<div class="setup"><div><section class="card setupcard">
      <div class="subjects ${subjects().length > 4 ? 'many' : ''}" id="subjectSeg" role="group" aria-label="${esc(t('ctl.subject'))}">${[...subjects(), 'mega'].map(subject).join('')}</div>
      <label class="field"><span class="label">${esc(t('ctl.region'))}</span>${regionSelect('regionSel', P.region)}</label>
      ${mega || oneMode ? '' : `<div class="field"><span class="label">${esc(t('ctl.mode'))}</span><div class="seg" id="modeSeg">${MODES[sub].map(x => `<button type="button" data-v="${x.id}" aria-pressed="${x.id === mode}">${esc(modeLabel(x.id))}</button>`).join('')}</div></div>`}
      <p class="muted setupdesc">${desc}</p>
      <button class="btn primary big" id="startBtn">${esc(t('btn.start'))}</button>
      <details class="more" id="moreOpts" ${moreOpen ? 'open' : ''}><summary><span class="moretitle">${esc(t('opt.more'))}</span><span class="optsum" id="optSum">${esc(opts.summary)}</span></summary><div class="morebody">${opts.fields}</div></details>
    </section>${expansionSwitches()}</div>
    <div><div class="maphost side" id="mapHost"></div><div class="sidecap">${side}</div></div></div>`;
  const set = (k, v) => { setPref(k, v); render(); };
  const onSeg = (id, key) => { const el = $(id); if (el) el.onclick = e => { const b = e.target.closest('button'); if (b && !b.disabled) set(key, b.dataset.v); }; };
  onSeg('#subjectSeg', 'subject'); if (!mega && !oneMode) onSeg('#modeSeg', modeKey(sub)); onSeg('#ansSeg', 'answer'); onSeg('#sizeSeg', 'size');
  $('#regionSel').onchange = e => set('region', e.target.value);
  $('#extremeChk').onchange = e => set('extreme', e.target.checked);
  if (mega) $('#megaMapChk').onchange = e => set('megaMap', e.target.checked);
  if ($('#megaPopChk')) $('#megaPopChk').onchange = e => set('megaPop', e.target.checked);
  bindExpansions();
  $('#moreOpts').ontoggle = e => { moreOpen = e.target.open; };
  WM.mount($('#mapHost'), { hover: false });
  WM.setRegion(P.region); WM.clear(); WM.fitRegion();
  $('#startBtn').onclick = () => startRound(sub);
  $('#startBtn').focus({ preventScroll: true });
}

/* ---------- round engine ---------- */
function buildQueue(skill, region) {
  const pl = pool(region).map(c => c.code);
  if (P.size === 'due') { const now = Date.now(); const d = pl.filter(code => { const st = stat(skill, code); return st && st.n && st.due <= now; }); return d.length ? shuffle(d) : shuffle(pl).slice(0, 20); }
  if (P.size !== 'weak') return shuffle(pl);
  const rank = code => { const st = stat(skill, code); const l = level(skill, code); return (l === 0 ? 1.5 : l) * 10 - (st ? (st.lapses || 0) : 0) + Math.random(); };
  return pl.sort((a, b) => rank(a) - rank(b)).slice(0, 20);
}
function newSession(tab, queue) {
  const mode = modeOf(tab);
  session = {
    tab, mode, skill: skillOf(tab), region: P.region, extreme: P.extreme, answer: effectiveAnswer(tab, mode),
    queue: queue || buildQueue(skillOf(tab), P.region), i: 0, right: 0, misses: [], tries: 0, t0: Date.now(), phase: 'run', locked: false,
    found: new Set(),
  };
  if (mode === 'all') session.queue = pool(P.region).map(c => c.code);
  if (mode === 'cmp') Object.assign(session, { queue: comparePairs(P.region, P.extreme), streak: 0, bestStreak: 0 }); // pairs of countries
}
function current() { return session && BY[session.queue[session.i]]; }
function counters() {
  if (!session) return '';
  if (session.mode === 'all') return `<div class="counters"><span>${esc(t('c.named'))}<b>${session.found.size}/${session.queue.length}</b></span><span>${esc(t('c.time'))}<b id="clock">${fmtTime(Date.now() - session.t0)}</b></span></div>`;
  return `<div class="counters"><span>${esc(t('c.question'))}<b>${Math.min(session.i + 1, session.queue.length)}/${session.queue.length}</b></span><span>${esc(t('c.right'))}<b>${session.right}</b></span><span>${esc(t('c.time'))}<b id="clock">${fmtTime(Date.now() - session.t0)}</b></span></div>`;
}
function finish() {
  if (session.mode !== 'all') {
    const answered = session.i + (session.locked ? 1 : 0);
    if (!answered) return endSession();
    session.queue = session.queue.slice(0, answered);
  }
  session.phase = 'done'; session.ms = Date.now() - session.t0; clearInterval(timerInt);
  if (session.mode === 'all') {
    const key = ['all', session.region, session.extreme ? 'x' : 'n'].join('|');
    const res = { n: session.found.size, total: session.queue.length, ms: session.ms, t: Date.now() };
    session.prevBest = store.best[key];
    if (!store.best[key] || better(res, store.best[key])) { store.best[key] = res; session.newBest = true; }
    save();
  }
  render();
}
function resultsHTML() {
  const s = session;
  if (s.mode === 'all') {
    const missed = s.queue.filter(c => !s.found.has(c));
    const pb = s.newBest ? `<span class="pill m3">${esc(t('pill.newBest'))}</span>` : (s.prevBest ? `<span class="muted">${esc(t('res.best', { n: s.prevBest.n, total: s.prevBest.total, time: fmtTime(s.prevBest.ms) }))}</span>` : '');
    return `<div class="big">${esc(t('res.xOfY', { x: s.found.size, y: s.queue.length }))}</div><div class="desc">${fmtTime(s.ms)} · ${esc(regionLabel(s.region))}${s.extreme ? ' · ' + esc(t('res.finalTest')) : ''}${s.hints ? ' · ' + esc(t('res.hints', { n: s.hints })) : ''} ${pb}</div>` +
      (missed.length ? `<div class="results"><h3>${esc(t('res.missedRed', { n: missed.length }))}</h3>${missChips(missed)}</div>` : `<div class="results"><h3>${esc(t('res.all'))}</h3></div>`);
  }
  const pct = Math.round(100 * s.right / s.queue.length);
  return `<div class="big">${s.right} / ${s.queue.length} · ${pct}%</div><div class="desc">${fmtTime(s.ms)} · ${esc(regionLabel(s.region))}${s.extreme ? ' · ' + esc(t('res.extreme')) : ''}</div>` +
    (s.misses.length ? `<div class="results"><h3>${esc(t('res.toReview', { n: s.misses.length }))}</h3>${missChips(s.misses, s.skill)}</div>` : `<div class="results"><h3>${esc(t('res.noMisses'))}</h3></div>`);
}
function doneButtons() {
  const retry = session.mode === 'all' ? '' : (session.misses.length ? `<button class="btn primary" id="retryBtn">${esc(t('res.retry', { n: session.misses.length }))}</button>` : '');
  return `<div class="actions">${retry}<button class="btn ${retry ? '' : 'primary'}" id="againBtn">${esc(t('res.newRound'))}</button><button class="btn" id="setupBtn">${esc(t('res.change'))}</button></div>`;
}
function bindDone(tab) {
  const r = $('#retryBtn'); if (r) r.onclick = () => { newSession(tab, shuffle(session.misses)); render(); };
  $('#againBtn').onclick = () => startRound(tab);
  $('#setupBtn').onclick = () => endSession();
}

/* ---------- MAP ROUNDS ---------- */
function renderMapRound() {
  const mode = P.mapMode;
  let bar = '', below = '';
  if (session.phase === 'done') {
    bar = `<div class="q">${resultsHTML()}</div>${doneButtons()}`;
  } else if (mode === 'all') {
    bar = `<div class="q"><div class="ask">${esc(P.region === 'World' ? t('all.ask') : t('all.askIn', { r: regionLabel(P.region) }))}</div><div class="note" id="note">${esc(session.extreme ? t('all.noteX') : t('all.note'))}</div></div>${counters()}<div class="actions">${session.extreme ? '' : `<button class="btn" id="hintBtn">${esc(t('btn.hint'))}</button>`}<button class="btn danger" id="giveUpBtn">${esc(t('btn.giveUp'))}</button></div>`;
    below = `<div class="typebar"><input id="typeIn" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${esc(t('ph.typeCountryTypos'))}" aria-label="${esc(t('aria.country'))}"></div><div class="hintbox" id="hintBox" hidden></div>`;
  } else {
    const c = current();
    const ask = mode === 'find' ? t('map.clickOn') : t('map.whichHighlighted');
    bar = `<div class="q"><div class="ask">${ask}</div>${mode === 'find' ? `<div class="big">${esc(cn(c))}</div>` : ''}<div class="note" id="note"></div></div>${counters()}<div class="actions"><button class="btn" id="skipBtn">${esc(t('btn.showMe'))}</button><button class="btn danger" id="endBtn">${esc(t('btn.end'))}</button></div>`;
    if (mode === 'name') below = session.answer === 'type'
      ? `<div class="typebar"><input id="typeIn" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${esc(t('ph.countryName'))}" aria-label="${esc(t('aria.country'))}"><button class="btn primary" id="submitBtn">${esc(t('btn.check'))}</button></div>`
      : `<div class="choices" id="choices"></div>`;
  }
  view.innerHTML = `<div class="bar">${bar}</div><div class="maphost full" id="mapHost"></div>${below}`;
  WM.mount($('#mapHost'), { onClick: (session && session.phase === 'run' && mode === 'find') ? onMapClick : null, hover: false });
  WM.setRegion(P.region);
  if (session.phase === 'done') {
    bindDone('map');
    if (session.mode === 'all') { for (const code of session.queue) WM.set(code, session.found.has(code) ? 's-good' : 's-bad'); }
    else paintSessionMap();
    return;
  }
  startClock();
  $('#endBtn') && ($('#endBtn').onclick = () => finish());
  if (mode === 'all') return runNameAll();
  if (session.i === 0 && session.tries === 0 && !session.started) { WM.clear(); WM.fitRegion(); session.started = true; }
  paintSessionMap();
  $('#skipBtn').onclick = () => failCurrent(true);
  if (mode === 'find') return;
  // name it
  const c = current();
  WM.set(c.code, 's-target'); WM.focus(c.code, 0.28);
  if (session.answer === 'type') {
    const inp = $('#typeIn'); inp.focus();
    const go = () => answerTyped(inp.value, c);
    inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); if (session.locked) nextQ(); else go(); } };
    $('#submitBtn').onclick = () => session.locked ? nextQ() : go();
  } else renderChoices($('#choices'), c, 'name');
}
function paintSessionMap() {
  WM.clear();
  if (!session || session.extreme) return;
  for (const [code, cls] of Object.entries(session.paint || {})) WM.set(code, cls);
}
function paintResult(code, cls) { session.paint = session.paint || {}; if (!session.extreme) { session.paint[code] = cls; WM.set(code, cls); } }

function onMapClick(code) {
  const s = session; if (!s || s.phase !== 'run' || s.locked) return;
  const c = current();
  if (code === c.code) {
    const cls = s.tries === 0 ? 's-good' : 's-ok';
    record('map', c.code, s.tries === 0, { confused: s.firstWrong });
    if (s.tries === 0) s.right++;
    else s.misses.push(c.code);
    paintResult(c.code, cls);
    if (s.extreme) WM.flash(c.code);
    s.locked = true; setTimeout(nextQ, s.extreme ? 250 : 450);
    return;
  }
  s.tries++; if (!s.firstWrong) s.firstWrong = code;
  WM.flash(code);
  if (s.extreme || s.tries >= 3) return failCurrent(false, code);
  note(t('map.triesLeft', { x: esc(cn(BY[code])), n: 3 - s.tries }), 'bad');
}
function failCurrent(gaveUp, clicked) {
  const s = session; if (s.locked) return; const c = current();
  s.locked = true; record(s.skill, c.code, false, { confused: clicked || s.firstWrong }); s.misses.push(c.code);
  if (s.mode === 'find' || s.mode === 'name') {
    paintResult(c.code, 's-bad');
    WM.set(c.code, 's-bad pulse'); WM.focus(c.code, 0.3);
  }
  const pre = clicked ? t('ans.thatsX', { x: esc(cn(BY[clicked])) }) + ' ' : '';
  note(`${pre}${s.mode === 'find' ? t('map.isHere', { c: esc(cn(c)) }) : s.skill === 'rel' || s.skill === 'pop' ? t('ans.answerIs', { x: esc(itemAnswer(s.skill, c)) }) : t('map.itsX', { c: esc(cn(c)) })} <button class="btn" id="nextBtn">${esc(t('btn.next'))}</button>`, 'bad');
  if (s.tab !== 'map') showReveal(c, false);
  const nb = $('#nextBtn'); if (nb) nb.focus();
  bindNext();
}
function bindNext() { const nb = $('#nextBtn'); if (nb) nb.onclick = nextQ; }
function nextQ() {
  const s = session; if (!s) return;
  s.i++; s.tries = 0; s.locked = false; s.firstWrong = null; s.lastConf = null; s.lastWhy = '';
  if (s.i >= s.queue.length) return finish();
  render();
}
document.addEventListener('keydown', e => {
  if (e.defaultPrevented) return; // the answer box already used this key: do not also read it as "Next"
  if (!session || session.phase !== 'run' || session.mode === 'mega' || session.tab === 'today') return;
  if (session.locked && (e.key === 'Enter' || e.key === ' ') && document.activeElement?.id !== 'typeIn') { e.preventDefault(); nextQ(); return; }
  if (!session.locked && /^[1-4]$/.test(e.key) && document.activeElement?.tagName !== 'INPUT') { const b = document.querySelectorAll('#choices .choice')[+e.key - 1]; if (b) b.click(); }
});

function runNameAll() {
  const s = session; const inp = $('#typeIn'); inp.focus();
  if (!s.started) { WM.clear(); WM.fitRegion(); s.started = true; }
  if (!s.extreme) for (const code of s.found) WM.set(code, 's-good'); else WM.clear();
  const inPool = new Set(s.queue);
  const accept = code => {
    if (!inPool.has(code)) { note(t('all.notIn', { c: esc(cn(BY[code])), r: esc(regionLabel(s.region)) }), 'ok'); return; }
    if (s.found.has(code)) { note(t('all.already', { c: esc(cn(BY[code])) }), 'ok'); return; }
    s.found.add(code); inp.value = '';
    if (!s.extreme) WM.set(code, 's-good');
    note(`✓ ${esc(cn(BY[code]))}`, 'good');
    const count = document.querySelector('.counters b'); if (count) count.textContent = `${s.found.size}/${s.queue.length}`;
    if (s.hint && s.hint.code === code) { s.hint = null; $('#hintBox').hidden = true; }
    if (s.found.size === s.queue.length) finish();
  };
  inp.oninput = () => { const code = nameIndex[norm(inp.value)]; if (code) accept(code); };
  inp.onkeydown = e => {
    if (e.key !== 'Enter') return; e.preventDefault();
    const hit = findCountry(inp.value, s.queue);
    if (hit) accept(hit.code);
    else { shake(inp); const cap = capIndex[norm(inp.value)]; note(cap ? t('all.isCapital', { v: esc(inp.value) }) : esc(t('all.unknown')), 'bad'); }
  };
  const hb = $('#hintBtn');
  if (hb) hb.onclick = () => {
    if (!s.hint) s.hint = makeHint(s.queue, s.found); else s.hint.lvl = Math.min(3, s.hint.lvl + 1);
    s.hints = (s.hints || 0) + 1;
    if (s.hint) { $('#hintBox').hidden = false; $('#hintBox').innerHTML = hintText(s.hint, s.found) + (s.hint.lvl < 3 ? ' <span class="muted">' + esc(t('hint.again')) + '</span>' : ''); }
    inp.focus();
  };
  $('#giveUpBtn').onclick = () => finish();
}

/* ---------- answering (choice / typed) ---------- */
function renderChoices(box, c, kind) {
  let opts;
  if (kind === 'cap') opts = shuffle([c, ...distractors(c, 3, 'caps')]);
  else opts = shuffle([c, ...distractors(c, 3)]);
  box.innerHTML = opts.map((o, i) => {
    if (kind === 'flagpick') return `<button class="choice flagopt" data-c="${o.code}" aria-label="${esc(t('aria.option', { n: i + 1 }))}"><span class="k">${i + 1}</span><img src="${o.flag}" alt=""></button>`;
    const label = kind === 'cap' ? cap0(o) : cn(o);
    return `<button class="choice" data-c="${o.code}"><span class="k">${i + 1}</span>${esc(label)}</button>`;
  }).join('');
  box.onclick = e => {
    const b = e.target.closest('.choice'); if (!b || session.locked) return;
    const ok = b.dataset.c === c.code;
    box.querySelectorAll('.choice').forEach(x => { x.disabled = true; if (x.dataset.c === c.code) x.classList.add('right'); });
    if (!ok) b.classList.add('wrong');
    session.lastConf = ok ? null : b.dataset.c;
    resolve(c, ok, ok ? '' : (kind === 'flagpick' ? t('ans.youPicked', { x: esc(cn(BY[b.dataset.c])) }) : ''));
  };
}
function answerReligion(value, c) {
  const s = session, inp = $('#typeIn'), v = readReligions(value, c); if (!v) return;
  if (v.branch) { shake(inp); note(relBranchText(), 'ok'); return; }
  if (!v.ok && !s.extreme && s.tries === 0) { s.tries++; shake(inp); note(`${esc(v.right && c.rel.r.length > 1 ? t('rel.partial', { k: v.right, n: c.rel.r.length }) : t('ans.notQuite'))} ${esc(t('ans.oneMore'))}`, 'bad'); return; }
  inp.disabled = true;
  resolve(c, v.ok, v.ok ? (v.close ? t('ans.accepted', { x: esc(relStr(c)) }) : '') : relWhy(v));
}
function answerPopulation(value, c) {
  const s = session, v = judgePopulation(value, c, s.extreme); if (!v) return;
  if (v.ask) { popFix(); note(esc(v.ask), 'ok'); return; }
  if (!v.ok && !s.extreme && s.tries === 0) { s.tries++; popFix(); $('#typeIn').select(); note(`${esc(t('ans.notQuite'))} ${esc(t('ans.oneMore'))}`, 'bad'); return; }
  $('#typeIn').disabled = true;
  resolve(c, v.ok, v.ok ? popRight(v.value, c) : esc(popDiff(v.value, c)));
}
function answerTyped(value, c) {
  const s = session; if (!value.trim()) return;
  if (s.mode === 'c2r') return answerReligion(value, c);
  if (s.mode === 'c2p') return answerPopulation(value, c);
  const kind = (s.mode === 'c2cap') ? 'cap' : 'country';
  const v = kind === 'cap' ? judge(value, c._caps, capIndex, c.code) : judge(value, c._names, nameIndex, c.code);
  if (v === null) return;
  const inp = $('#typeIn');
  if (v === 'wrong') {
    const m = kind === 'cap' ? capitalMistake(value, c) : null;
    const other = kind === 'cap' ? null : findCountry(value, ALL.map(x => x.code));
    s.lastConf = kind === 'cap' ? (m ? (m.other || m.trap) : null) : (other && other.code !== c.code ? other.code : null);
    s.lastWhy = m ? m.text : '';
    if (!s.extreme && s.tries === 0) { s.tries++; shake(inp); note(`${m ? m.text + ' ' : esc(t('ans.notQuite')) + ' '}${esc(t('ans.oneMore'))}`, 'bad'); return; }
  }
  inp.disabled = true;
  const correct = kind === 'cap' ? capStr(c) : cn(c);
  resolve(c, v !== 'wrong', v === 'close' ? t('ans.accepted', { x: esc(correct) }) : '');
}
function resolve(c, ok, extra) {
  const s = session; s.locked = true;
  const firstTry = ok && s.tries === 0;
  const rec = record(s.skill, c.code, firstTry, { confused: ok ? null : s.lastConf });
  if (firstTry) s.right++; else s.misses.push(c.code);
  if (s.tab === 'map') paintResult(c.code, ok ? (firstTry ? 's-good' : 's-ok') : 's-bad');
  const answerText = s.mode === 'c2cap' ? capStr(c) : s.skill === 'rel' || s.skill === 'pop' ? itemAnswer(s.skill, c) : cn(c);
  const msg = ok ? `${esc(firstTry ? t('ans.correct') : t('ans.second'))} ${extra || ''}` : `${extra || ''} ${s.lastWhy ? s.lastWhy + ' ' : ''}${t('ans.answerIs', { x: esc(answerText) })}`;
  const typedWrong = !ok && s.answer === 'type' && s.mode !== 'c2f';
  note(`${msg} <button class="btn" id="nextBtn">${esc(t('btn.next'))}</button>${typedWrong ? ` <button class="linkbtn" id="overBtn">${esc(t('btn.iWasRight'))}</button>` : ''}`, ok ? (firstTry ? 'good' : 'ok') : 'bad');
  bindNext();
  const ob = $('#overBtn');
  if (ob) ob.onclick = () => { undoRecord(rec); record(s.skill, c.code, true); s.right++; s.misses.pop(); if (s.tab === 'map') paintResult(c.code, 's-good'); ob.remove(); const n = $('#note'); if (n) n.className = 'note ok'; };
  if (s.tab !== 'map') showReveal(c, ok);
  if (!ok && s.lastConf && BY[s.lastConf] && s.skill === 'flag') { const r = $('#reveal'); if (r) r.insertAdjacentHTML('afterbegin', versusFlags(c, BY[s.lastConf])); }
  const nb = $('#nextBtn');
  if (ok && firstTry && !extra && !(s.skill === 'rel' && c.rel.n)) { setTimeout(() => { if (session === s && s.locked && s.queue[s.i] === c.code) nextQ(); }, s.tab === 'map' ? 700 : 1100); }
  else if (nb) nb.focus();
}

/* ---------- FLAGS & CAPITALS ROUNDS ---------- */
function renderQuizRound(tab) {
  const mode = modeOf(tab);
  let card = '';
  if (session.phase === 'done') {
    card = resultsHTML() + `<div style="margin-top:14px">${doneButtons()}</div>`;
  } else {
    const c = current(); const typed = session.answer === 'type';
    let q = '';
    if (mode === 'f2c') q = `<div class="ask">${esc(t('quiz.whichCountry'))}</div><img class="flagbig" src="${c.flag}" alt="${esc(t('alt.flagIdentify'))}">`;
    if (mode === 'c2f') q = `<div class="ask">${esc(t('quiz.pickFlag'))}</div><div class="big">${esc(cn(c))}</div>`;
    if (mode === 'c2cap' || mode === 'c2r' || tab === 'pop') q = `<div class="ask">${esc(tab === 'pop' ? t('pop.ask') : mode === 'c2r' ? relAsk(c) : t('quiz.whatCapital'))}</div><div class="big">${esc(cn(c))}</div>${session.extreme ? '' : `<img src="${c.flag}" alt="" style="height:40px;border:1px solid var(--line);border-radius:2px">`}`;
    if (mode === 'cap2c') q = `<div class="ask">${esc(t('quiz.whichHasCap'))}</div><div class="big">${esc(cap0(c))}</div>`;
    const input = mode === 'c2f' ? `<div class="choices" id="choices"></div>` : mode === 'c2r' && !typed ? `<div id="relBox"></div>` : mode === 'c2p' ? popInput(t('btn.check')) : mode === 'p4' ? `<div class="choices" id="choices" data-pop></div><div style="margin-top:8px">${popSource()}</div>` : typed
      ? `<div class="typebar"><input id="typeIn" ${mode === 'c2r' ? 'data-rel ' : ''}autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${esc(mode === 'c2r' ? relPlaceholder(c) : mode === 'c2cap' ? t('ph.capital') : t('ph.country'))}" aria-label="${esc(t('aria.answer'))}"><button class="btn primary" id="submitBtn">${esc(t('btn.check'))}</button></div>`
      : `<div class="choices" id="choices"></div>`;
    card = `<div class="cardtop"><div></div>${counters()}</div>${q}${input}<div class="note" id="note" style="margin-top:10px"></div><div id="reveal"></div><div class="actions" style="margin-top:12px"><button class="btn" id="skipBtn">${esc(t('btn.showMe'))}</button><button class="btn danger" id="endBtn">${esc(t('btn.end'))}</button></div>`;
  }
  view.innerHTML = `<div class="quiz"><div class="card" id="qcard">${card}</div><div><div class="maphost side" id="mapHost"></div><div class="sidecap" id="sidecap">${esc(regionLabel(P.region))}</div></div></div>`;
  WM.mount($('#mapHost'), { hover: false });
  WM.setRegion(P.region); WM.clear();
  if (session.phase === 'done') {
    WM.fitRegion();
    for (const code of session.queue) WM.set(code, session.misses.includes(code) ? 's-bad' : 's-good');
    bindDone(tab); return;
  }
  startClock();
  WM.fitRegion(400);
  $('#endBtn').onclick = () => finish();
  $('#skipBtn').onclick = () => failCurrent(true);
  const c = current();
  if (mode === 'c2f') return renderChoices($('#choices'), c, 'flagpick');
  if (mode === 'c2p') return bindPopInput(value => { if (session.locked) nextQ(); else answerTyped(value, c); });
  if (mode === 'p4') return popChoices($('#choices'), c, ok => resolve(c, ok, ''));
  if (session.answer === 'type') {
    const inp = $('#typeIn'); inp.focus();
    inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); if (session.locked) nextQ(); else answerTyped(inp.value, c); } };
    $('#submitBtn').onclick = () => session.locked ? nextQ() : answerTyped(inp.value, c);
  } else if (mode === 'c2r') relPicker($('#relBox'), c, codes => {
    const v = judgeReligions(codes, c);
    if (v.branch) { note(relBranchText(), 'ok'); return false; }
    resolve(c, v.ok, relWhy(v)); return true;
  });
  else renderChoices($('#choices'), c, mode === 'c2cap' ? 'cap' : 'name');
}
function showReveal(c, ok) {
  const r = $('#reveal'); if (r) r.innerHTML = factBox(c, session.skill === 'rel' ? relFact(c) : session.skill === 'pop' ? popFact(c, !$('.popsrc')) : '');
  WM.set(c.code, ok ? 's-good' : 's-bad pulse'); WM.focus(c.code, 0.22);
  const sc = $('#sidecap'); if (sc) sc.textContent = cn(c);
  const sk = $('#skipBtn'); if (sk) sk.hidden = true;
}
