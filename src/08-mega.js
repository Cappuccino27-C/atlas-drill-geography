/* ---------- MEGA ---------- */
// One country at a time, from memory: name it -> its capital -> its flag (-> its religions, with the Religion Expansion) (-> optionally its population, with the Population Expansion) (-> optionally click it on the map).
function megaStart() {
  session = {
    tab: 'mega', mode: 'mega', region: P.region, extreme: P.extreme, withMap: P.megaMap, withRel: !!P.religion, withPop: !!(P.population && P.megaPop),
    queue: pool(P.region).map(c => c.code), done: {}, order: [], cur: null, step: 'name',
    t0: Date.now(), phase: 'run', paint: {},
  };
  render();
}
function megaFind(input) { return findCountry(input, session.queue); }
function megaCounters() {
  const s = session; const done = Object.values(s.done);
  return `<div class="counters"><span>${esc(t('c.countries'))}<b id="mCount">${done.length}/${s.queue.length}</b></span><span>${esc(t('c.capitals'))}<b id="mCap">${done.filter(d => d.cap).length}</b></span><span>${esc(t('c.flags'))}<b id="mFlag">${done.filter(d => d.flag).length}</b></span>${s.withRel ? `<span>${esc(t('c.rel'))}<b id="mRel">${done.filter(d => d.rel).length}</b></span>` : ''}${s.withPop ? `<span>${esc(t('c.pop'))}<b id="mPop">${done.filter(d => d.pop).length}</b></span>` : ''}<span>${esc(t('c.time'))}<b id="clock">${fmtTime(Date.now() - s.t0)}</b></span></div>`;
}
function megaDesc() {
  const steps = [t('mega.s1'), t('mega.s2'), t('mega.s3')].concat(P.religion ? [t('mega.s5')] : [], P.population && P.megaPop ? [t('mega.s6')] : [], P.megaMap ? [t('mega.s4')] : []);
  return `${esc(t('mega.desc1'))} ${steps.map((x, i) => `<b>${i + 1}.</b> ${esc(x)}`).join(' ')}. ${esc(t('mega.desc2'))} ${esc(P.extreme ? t('mega.descX') : t('mega.descN'))}`;
}
function renderMega() {
  const s = session;
  let bar, below = '';
  if (s.phase === 'done') {
    bar = `<div class="q">${megaResults()}</div><div class="actions"><button class="btn primary" id="againBtn">${esc(t('res.newRound'))}</button><button class="btn" id="setupBtn">${esc(t('res.change'))}</button></div>`;
  } else {
    bar = `<div class="q" id="megaQ"></div>${megaCounters()}<div class="actions">${session.extreme ? '' : `<button class="btn" id="hintBtn">${esc(t('btn.hint'))}</button>`}<button class="btn danger" id="giveUpBtn">${esc(t('btn.finish'))}</button></div>`;
    below = `<div id="megaInput"></div>`;
  }
  view.innerHTML = `<div class="bar">${bar}</div><div class="maphost full" id="mapHost"></div>${below}`;
  WM.mount($('#mapHost'), { onClick: s.phase === 'run' ? megaMapClick : null });
  WM.setRegion(P.region);
  if (s.phase === 'done') {
    WM.clear();
    for (const code of s.queue) { const d = s.done[code]; WM.set(code, d ? megaClass(d) : 's-bad'); }
    $('#againBtn').onclick = () => startRound('mega'); $('#setupBtn').onclick = () => endSession(); return;
  }
  if (!s.started) { WM.clear(); WM.fitRegion(); s.started = true; }
  megaRepaint();
  startClock();
  $('#giveUpBtn').onclick = megaFinish;
  const hb = $('#hintBtn');
  if (hb) hb.onclick = () => {
    const done = new Set(Object.keys(s.done));
    if (!s.hint || s.done[s.hint.code]) s.hint = makeHint(s.queue, done); else s.hint.lvl = Math.min(3, s.hint.lvl + 1);
    s.hints = (s.hints || 0) + 1;
    if (s.step !== 'name') return;
    if (s.hint) megaNote(hintText(s.hint, done) + (s.hint.lvl < 3 ? ' <span class="muted">' + esc(t('mega.hintAgain')) + '</span>' : ''), '');
    const inp = $('#typeIn'); if (inp) inp.focus();
  };
  megaStep();
}
function megaClass(d) {
  const parts = [d.cap, d.flag].concat(d.rel === undefined ? [] : [d.rel], d.pop === undefined ? [] : [d.pop], d.map === undefined ? [] : [d.map]);
  const n = parts.filter(Boolean).length;
  return n === parts.length ? 's-good' : n === 0 ? 's-bad' : 's-ok';
}
function megaRepaint() { WM.clear(); if (session.extreme) return; for (const [code, cls] of Object.entries(session.paint)) WM.set(code, cls); }
function megaNote(html, cls) { const n = $('#mNote'); if (n) { n.className = 'note ' + (cls || ''); n.innerHTML = html; } }
function megaStep(msg, msgCls) {
  const s = session; const q = $('#megaQ'), box = $('#megaInput'); if (!q || !box) return;
  const c = s.cur && BY[s.cur.code];
  const lastLine = msg ? `<div class="note ${msgCls || ''}" id="mNote">${msg}</div>` : `<div class="note" id="mNote"></div>`;
  if (s.step === 'name') {
    q.innerHTML = `<div class="ask">${esc(s.region === 'World' ? t('mega.step1') : t('mega.step1In', { r: regionLabel(s.region) }))}</div><div class="big">${esc(t('mega.next'))}</div>${lastLine}`;
    box.innerHTML = `<div class="typebar"><input id="typeIn" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${esc(t('mega.phCountry'))}" aria-label="${esc(t('aria.country'))}"><button class="btn primary" id="submitBtn">${esc(t('btn.enter'))}</button></div>`;
    const inp = $('#typeIn'); inp.focus();
    const go = () => megaName(inp.value);
    inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); go(); } };
    $('#submitBtn').onclick = go;
  } else if (s.step === 'cap') {
    q.innerHTML = `<div class="ask">${esc(t('mega.step2'))}</div><div class="big">${esc(cn(c))}</div>${lastLine}`;
    box.innerHTML = `<div class="typebar"><input id="typeIn" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${esc(t('mega.phCap', { c: cn(c) }))}" aria-label="${esc(t('aria.capital'))}"><button class="btn primary" id="submitBtn">${esc(t('btn.enter'))}</button><button class="btn" id="capSkip">${esc(t('btn.dontKnowShort'))}</button></div>`;
    const inp = $('#typeIn'); inp.focus();
    $('#capSkip').onclick = () => megaCap('', true);
    const go = () => megaCap(inp.value);
    inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); go(); } };
    $('#submitBtn').onclick = go;
  } else if (s.step === 'flag') {
    q.innerHTML = `<div class="ask">${esc(t('mega.step3'))}</div><div class="big">${esc(cn(c))}</div>${lastLine}`;
    const opts = s.cur.flagOpts || (s.cur.flagOpts = shuffle([c, ...distractors(c, 5)]));
    box.innerHTML = `<div class="choices megaflags" id="megaFlags">${opts.map((o, i) => `<button class="choice flagopt" data-c="${o.code}" aria-label="${esc(t('aria.flagOption', { n: i + 1 }))}"><span class="k">${i + 1}</span><img src="${o.flag}" alt=""></button>`).join('')}</div>`;
    $('#megaFlags').onclick = e => { const b = e.target.closest('.choice'); if (b) megaFlag(b.dataset.c); };
  } else if (s.step === 'rel') {
    q.innerHTML = `<div class="ask">${esc(t('mega.stepRel', { n: c.rel.r.length }))}</div><div class="big">${esc(cn(c))}</div>${lastLine}`;
    box.innerHTML = `<div class="typebar"><input id="typeIn" data-rel autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${esc(relPlaceholder(c))}" aria-label="${esc(t('aria.rel'))}"><button class="btn primary" id="submitBtn">${esc(t('btn.enter'))}</button><button class="btn" id="relSkip">${esc(t('btn.dontKnowShort'))}</button></div>`;
    const inp = $('#typeIn'); inp.focus();
    $('#relSkip').onclick = () => megaRel('', true);
    const go = () => megaRel(inp.value);
    inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); go(); } };
    $('#submitBtn').onclick = go;
  } else if (s.step === 'pop') {
    q.innerHTML = `<div class="ask">${esc(t('mega.stepPop', { k: s.withRel ? 5 : 4 }))}</div><div class="big">${esc(cn(c))}</div>${lastLine}`;
    box.innerHTML = popInput(t('btn.enter'), `<button class="btn" id="popSkip">${esc(t('btn.dontKnowShort'))}</button>`);
    bindPopInput(value => megaPop(value));
    $('#popSkip').onclick = () => megaPop('', true);
  } else if (s.step === 'map') {
    q.innerHTML = `<div class="ask">${esc(t('mega.step4', { k: 4 + (s.withRel ? 1 : 0) + (s.withPop ? 1 : 0) }))}</div><div class="big">${esc(cn(c))}</div>${lastLine}`;
    box.innerHTML = `<div class="typebar"><button class="btn" id="mapSkip">${esc(t('mega.dontKnowWhere'))}</button></div>`;
    $('#mapSkip').onclick = () => megaMapClick(null);
  }
}
function megaName(value) {
  const s = session; if (!value.trim()) return;
  const inp = $('#typeIn');
  const hit = megaFind(value);
  const shakeIt = () => shake(inp);
  if (!hit) {
    shakeIt();
    const capOf = capIndex[norm(value)];
    megaNote(capOf ? t('mega.isCapital', { v: esc(value) }) : t('mega.unknown', { v: esc(value) }), 'bad');
    return;
  }
  const c = BY[hit.code];
  if (!s.queue.includes(c.code)) { shakeIt(); megaNote(t('mega.notIn', { c: esc(cn(c)), r: esc(regionLabel(s.region)) }), 'ok'); return; }
  if (s.done[c.code]) { shakeIt(); megaNote(t('mega.already', { c: esc(cn(c)) }), 'ok'); return; }
  s.cur = { code: c.code };
  s.step = 'cap'; if (s.hint && s.hint.code === c.code) s.hint = null;
  megaStep(hit.close ? t('mega.takingAs', { c: esc(cn(c)) }) : '', 'ok');
}
function megaCap(value, skip) {
  const s = session; if (!skip && !value.trim()) return;
  const c = BY[s.cur.code];
  const v = skip ? 'wrong' : judge(value, c._caps, capIndex, c.code);
  const ok = v !== 'wrong';
  const m = ok || skip ? null : capitalMistake(value, c);
  s.cur.cap = ok; s.cur.capSaid = skip ? null : value.trim(); // null = skipped (shown as a translated label)
  record('cap', c.code, ok, { confused: m ? (m.other || m.trap) : null });
  let msg;
  if (ok) msg = v === 'close' ? t('mega.capCloseOk', { x: esc(capStr(c)) }) : t('mega.capOk', { x: esc(capStr(c)) });
  else {
    msg = `${skip ? '' : esc(t('mega.capWrong')) + ' '}${m ? m.text + ' ' : ''}${t('mega.capIs', { c: esc(cn(c)), x: esc(capStr(c)) })}`;
  }
  s.step = 'flag';
  megaStep(msg, ok ? 'good' : 'bad');
}
function megaFlag(code) {
  const s = session; if (s.step !== 'flag' || s.cur.flag !== undefined) return;
  const c = BY[s.cur.code]; const ok = code === c.code;
  s.cur.flag = ok; record('flag', c.code, ok, { confused: ok ? null : code });
  const box = $('#megaFlags');
  box.querySelectorAll('.choice').forEach(b => { b.disabled = true; if (b.dataset.c === c.code) b.classList.add('right'); else if (b.dataset.c === code) b.classList.add('wrong'); });
  const msg = ok ? esc(t('mega.flagOk')) : t('mega.flagWrong', { x: esc(cn(BY[code])) });
  megaNote(ok ? msg : msg + versusFlags(c, BY[code]), ok ? 'good' : 'bad');
  setTimeout(() => {
    if (session !== s || s.phase !== 'run') return; // the round was ended meanwhile
    megaNext(msg, ok);
  }, ok ? 550 : 2200);
}
// After the flag: religion, population and map, each only when it is part of this round
function megaNext(msg, ok, lastCls) {
  const s = session, steps = ['flag', s.withRel && 'rel', s.withPop && 'pop', s.withMap && 'map'].filter(Boolean);
  const next = steps[steps.indexOf(s.step) + 1];
  if (next) { s.step = next; megaStep(msg, ok ? 'good' : 'bad'); } else megaComplete(msg, lastCls);
}
function megaPop(value, skip) {
  const s = session, c = BY[s.cur.code], v = skip ? { ok: false } : judgePopulation(value, c, s.extreme); if (!v) return;
  if (v.ask) { popFix(); megaNote(esc(v.ask), 'ok'); return; }
  s.cur.pop = v.ok; record('pop', c.code, v.ok);
  const msg = v.ok ? `${esc(t('mega.popOk'))} ${popRight(v.value, c)}` : `${skip ? '' : esc(popDiff(v.value, c)) + ' '}${t('mega.popWrong', { c: esc(cn(c)), x: esc(popStr(c)) })}`;
  megaNext(`${msg} (${popSource()})`, v.ok, 'show');
}
function megaRel(value, skip) {
  const s = session, c = BY[s.cur.code], v = skip ? { ok: false } : readReligions(value, c); if (!v) return;
  if (v.branch) { shake($('#typeIn')); megaNote(relBranchText(), 'ok'); return; }
  s.cur.rel = v.ok; record('rel', c.code, v.ok);
  const msg = `${v.ok ? t('mega.relOk', { x: esc(relStr(c)) }) : `${skip ? '' : relWhy(v) + ' '}${t('mega.relWrong', { c: esc(cn(c)), x: esc(relStr(c)) })}`} ${relInfo(c)}`;
  megaNext(msg, v.ok, 'show');
}
function megaMapClick(code) {
  const s = session; if (!s || s.phase !== 'run' || s.step !== 'map') return;
  const c = BY[s.cur.code]; const ok = code === c.code;
  s.cur.map = ok; record('map', c.code, ok, { confused: ok ? null : code });
  if (!ok) { if (code) WM.flash(code); WM.focus(c.code, 0.3); }
  megaComplete(ok ? esc(t('mega.placeOk')) : `${code ? t('ans.thatsX', { x: esc(cn(BY[code])) }) + ' ' : ''}${t('map.isHere', { c: esc(cn(c)) })}`, ok ? '' : 'bad');
}
function megaComplete(lastMsg, lastCls) {
  const s = session; const cur = s.cur; const c = BY[cur.code];
  s.done[cur.code] = { cap: cur.cap, flag: cur.flag, rel: s.withRel ? cur.rel : undefined, pop: s.withPop ? cur.pop : undefined, map: s.withMap ? cur.map : undefined, capSaid: cur.capSaid };
  s.order.push(cur.code);
  const cls = megaClass(s.done[cur.code]);
  s.paint[cur.code] = cls;
  if (!s.extreme) WM.set(cur.code, cls);
  const done = Object.values(s.done);
  $('#mCount').textContent = `${done.length}/${s.queue.length}`;
  $('#mCap').textContent = done.filter(d => d.cap).length;
  $('#mFlag').textContent = done.filter(d => d.flag).length;
  if (s.withRel) $('#mRel').textContent = done.filter(d => d.rel).length;
  if (s.withPop) $('#mPop').textContent = done.filter(d => d.pop).length;
  s.cur = null; s.step = 'name';
  if (done.length === s.queue.length) return megaFinish();
  const mark = x => x ? '✓' : '✗';
  const summary = `${esc(cn(c))}: ${esc(t('mega.sumCap'))} ${mark(cur.cap)} · ${esc(t('mega.sumFlag'))} ${mark(cur.flag)}${s.withRel ? ` · ${esc(t('mega.sumRel'))} ${mark(cur.rel)}` : ''}${s.withPop ? ` · ${esc(t('mega.sumPop'))} ${mark(cur.pop)}` : ''}${s.withMap ? ` · ${esc(t('mega.sumMap'))} ${mark(cur.map)}` : ''}`;
  megaStep(`${lastMsg && (lastCls === 'bad' || lastCls === 'show') ? lastMsg + ' ' : ''}${t('mega.doneWith', { x: summary })}`, cls === 's-good' ? 'good' : cls === 's-ok' ? 'ok' : 'bad');
}
function megaFinish() {
  const s = session; s.phase = 'done'; s.ms = Date.now() - s.t0; clearInterval(timerInt);
  const done = Object.values(s.done);
  const key = ['mega', s.region, s.extreme ? 'x' : 'n'].join('|');
  const res = { n: done.length, total: s.queue.length, cap: done.filter(d => d.cap).length, flag: done.filter(d => d.flag).length, ms: s.ms, t: Date.now() };
  if (s.withRel) res.rel = done.filter(d => d.rel).length; // shown, but not part of the score, so best runs stay comparable
  if (s.withPop) res.pop = done.filter(d => d.pop).length; // same here
  const score = r => r.n + r.cap + r.flag;
  s.prevBest = store.best[key];
  if (!s.prevBest || score(res) > score(s.prevBest) || (score(res) === score(s.prevBest) && res.ms < s.prevBest.ms)) { store.best[key] = res; s.newBest = true; }
  save(); render();
}
function megaResults() {
  const s = session; const done = Object.values(s.done);
  const missing = s.queue.filter(c => !s.done[c]);
  const capWrong = s.order.filter(c => !s.done[c].cap), flagWrong = s.order.filter(c => !s.done[c].flag);
  const mapWrong = s.withMap ? s.order.filter(c => !s.done[c].map) : [];
  const relWrong = s.withRel ? s.order.filter(c => !s.done[c].rel) : [];
  const popWrong = s.withPop ? s.order.filter(c => !s.done[c].pop) : [];
  const chips = (list, fn) => `<div class="misslist">${list.map(code => { const c = BY[code]; return `<span class="miss"><img src="${c.flag}" alt="">${esc(cn(c))}${fn ? ` <small>${fn(code)}</small>` : ''}</span>`; }).join('')}</div>`;
  const pb = s.newBest ? `<span class="pill m3">${esc(t('pill.newBest'))}</span>` : '';
  return `<div class="big">${esc(t('mega.res.big', { x: done.length, y: s.queue.length }))}</div>
    <div class="desc">${esc(t('c.capitals'))} ${done.filter(d => d.cap).length}/${done.length} · ${esc(t('c.flags'))} ${done.filter(d => d.flag).length}/${done.length}${s.withRel ? ` · ${esc(t('c.rel'))} ${done.filter(d => d.rel).length}/${done.length}` : ''}${s.withPop ? ` · ${esc(t('c.pop'))} ${done.filter(d => d.pop).length}/${done.length}` : ''}${s.withMap ? ` · ${esc(t('tab.map'))} ${done.filter(d => d.map).length}/${done.length}` : ''} · ${fmtTime(s.ms)} · ${esc(regionLabel(s.region))}${s.extreme ? ' · ' + esc(t('res.extreme')) : ''}${s.hints ? ' · ' + esc(t('res.hints', { n: s.hints })) : ''} ${pb}</div>
    ${missing.length ? `<div class="results"><h3>${esc(t('mega.res.never', { n: missing.length }))}</h3>${chips(missing, code => '· ' + esc(cap0(BY[code])))}</div>` : ''}
    ${capWrong.length ? `<div class="results"><h3>${esc(t('mega.res.capWrong', { n: capWrong.length }))}</h3>${chips(capWrong, code => '· ' + (s.done[code].capSaid === null ? esc(t('mega.res.skipped', { x: cap0(BY[code]) })) : esc(t('mega.res.said', { a: s.done[code].capSaid, x: cap0(BY[code]) }))))}</div>` : ''}
    ${flagWrong.length ? `<div class="results"><h3>${esc(t('mega.res.flagWrong', { n: flagWrong.length }))}</h3>${chips(flagWrong)}</div>` : ''}
    ${relWrong.length ? `<div class="results"><h3>${esc(t('mega.res.relWrong', { n: relWrong.length }))}</h3>${chips(relWrong, code => '· ' + esc(relStr(BY[code])))}</div>` : ''}
    ${popWrong.length ? `<div class="results"><h3>${esc(t('mega.res.popWrong', { n: popWrong.length }))}</h3>${chips(popWrong, code => '· ' + esc(popStr(BY[code])))}${popSource()}</div>` : ''}
    ${mapWrong.length ? `<div class="results"><h3>${esc(t('mega.res.mapWrong', { n: mapWrong.length }))}</h3>${chips(mapWrong)}</div>` : ''}`;
}
document.addEventListener('keydown', e => {
  if (!session || session.mode !== 'mega' || session.phase !== 'run' || session.step !== 'flag') return;
  if (/^[1-6]$/.test(e.key)) { const b = document.querySelectorAll('#megaFlags .choice')[+e.key - 1]; if (b) b.click(); }
});


