
/* ---------- card sessions: learn · review · mix-ups · traps ---------- */
const skillOfCard = card => card.type; // 'map' | 'flag' | 'cap' | 'rel' | 'pop' share names with skills
const cardTitle = s => s.kind === 'learn' ? t('title.learn', { g: gname(GROUP_BY[s.group]) }) : s.kind === 'review' ? t('title.review') : s.kind === 'mistakes' ? t('title.mistakes') : t('title.traps');
function startCards(kind, cards, meta = {}) {
  if (!cards.length) return;
  session = { tab: 'today', kind, cards, i: 0, right: 0, wrong: 0, answered: 0, missed: [], t0: Date.now(), phase: 'run', locked: false, ...meta };
  setPref('tab', 'today'); render(); window.scrollTo(0, 0);
}
const cardAnswerText = card => { const c = BY[card.code]; return card.type === 'cap' ? capStr(c) : card.type === 'rel' ? relStr(c) : card.type === 'pop' ? popStr(c) : cn(c); };
function buildLearn(g) {
  const skills = activeSkills();
  // countries met before an expansion was switched on: present what it adds too, five countries at a time
  const unseen = code => (store.intro[code] ? activeExpansions().filter(sk => !level(sk, code)) : []);
  const late = g.codes.filter(c => unseen(c).length);
  const fresh = g.codes.filter(c => !store.intro[c]);
  const pending = [];
  for (const code of g.codes) if (store.intro[code]) for (const sk of skills) if (level(sk, code) < 2 && !unseen(code).includes(sk)) pending.push({ type: sk, code, choice: false });
  const chunk = fresh.slice(0, 5);
  const cards = shuffle(pending);
  if (chunk.length) {
    cards.push(...chunk.map((code, i) => ({ type: 'meet', code, k: i + 1, of: chunk.length })));
    // first pass: recognise (multiple choice); second pass: recall (typed) — map is always a click
    cards.push(...shuffle(chunk.flatMap(code => skills.map(sk => ({ type: sk, code, choice: sk !== 'map' && level(sk, code) === 0 })))));
    cards.push(...shuffle(chunk.flatMap(code => skills.filter(sk => sk !== 'map').map(sk => ({ type: sk, code, choice: false })))));
  } else if (late.length) {
    const five = late.slice(0, 5);
    cards.push(...five.map((code, i) => ({ type: 'meet', adds: unseen(code), code, k: i + 1, of: five.length })));
    for (const choice of [true, false]) cards.push(...shuffle(five.flatMap(code => unseen(code).map(sk => ({ type: sk, code, choice })))));
  }
  if (!cards.length) cards.push(...shuffle(g.codes.flatMap(code => skills.map(sk => ({ type: sk, code, choice: false })))));
  return { cards, fresh: chunk.length, pending: pending.length };
}
function buildReview(limit = 40) { return dueItems(limit).map(d => ({ type: d.skill, code: d.code, choice: false })); }
function mixups() {
  const out = [];
  for (const [key, m] of Object.entries(store.conf)) {
    const [skill, code] = key.split(':'); if (!BY[code] || !activeSkills().includes(skill)) continue;
    for (const [o, n] of Object.entries(m)) if (n > 0) out.push({ skill, code, other: BY[o] ? o : null, city: BY[o] ? null : o, n });
  }
  return out.sort((a, b) => b.n - a.n);
}
function stubborn() {
  return activeStats().filter(([, s]) => (s.lapses || 0) >= 3 && s.iv < 7).map(([k]) => { const [skill, code] = k.split(':'); return { skill, code }; });
}
function buildMistakes() {
  const pairs = [], items = [], seen = new Set();
  const add = (sk, code) => { const k = sk + ':' + code; if (!seen.has(k)) { seen.add(k); items.push({ type: sk, code, choice: false }); } };
  for (const x of mixups().slice(0, 8)) {
    if (x.other) { const pk = [x.code, x.other].sort().join('-') + x.skill; if (!seen.has(pk)) { seen.add(pk); pairs.push({ type: 'pair', code: x.code, other: x.other, skill: x.skill }); } add(x.skill, x.code); add(x.skill, x.other); }
    else add(x.skill, x.code);
  }
  for (const x of stubborn().slice(0, 10)) add(x.skill, x.code);
  return [...pairs, ...shuffle(items)];
}
function buildTraps() {
  const fp = shuffle(FLAG_PAIRS).slice(0, 5);
  const caps = shuffle(Object.keys(CAP_TRAPS)).slice(0, 8);
  const items = [...fp.flatMap(([a, b]) => [{ type: 'flag', code: a, choice: false }, { type: 'flag', code: b, choice: false }]), ...caps.map(code => ({ type: 'cap', code, choice: false }))];
  return [...fp.map(([a, b]) => ({ type: 'pair', code: a, other: b, skill: 'flag' })), ...shuffle(items)];
}

function renderCardSession() {
  const s = session;
  if (s.phase === 'done') return renderCardResults();
  const card = s.cards[s.i]; const c = BY[card.code];
  const pct = Math.round(100 * s.i / s.cards.length);
  const isMap = card.type === 'map';
  view.innerHTML = `<div class="bar sessionbar"><div class="q"><div class="ask">${esc(cardTitle(s))}</div><div class="progressline" aria-hidden="true"><i style="width:${pct}%"></i></div></div>
      <div class="counters"><span>${esc(t('c.left'))}<b>${s.cards.length - s.i}</b></span><span>${esc(t('c.right'))}<b>${s.right}</b></span><span>${esc(t('c.missed'))}<b>${s.wrong}</b></span><span>${esc(t('c.time'))}<b id="clock">${fmtTime(Date.now() - s.t0)}</b></span></div>
      <div class="actions"><button class="btn danger" id="endBtn">${esc(t('btn.stop'))}</button></div></div>
    <div class="quiz ${isMap ? 'mapq' : ''}"><div class="card" id="qcard"></div><div><div class="maphost side" id="mapHost"></div><div class="sidecap" id="sidecap"></div></div></div>`;
  $('#endBtn').onclick = finishCards;
  startClock();
  const region = s.region || c.region;
  WM.mount($('#mapHost'), { onClick: isMap ? code => answerMapCard(code) : null, hover: card.type === 'meet' || card.type === 'pair' });
  WM.setRegion(region); WM.clear();
  $('#sidecap').textContent = regionLabel(region);
  const q = $('#qcard');
  s.locked = false;
  if (card.type === 'meet') {
    if (!store.intro[card.code]) { store.intro[card.code] = Date.now(); save(); }
    const pairs = FLAG_PAIRS.filter(p => p.includes(c.code)).map(p => BY[p[0] === c.code ? p[1] : p[0]]);
    const traps = CAP_TRAPS[c.code];
    const alt = altName(c);
    q.innerHTML = `<div class="label">${esc(t(card.adds ? 'meet.adds' : 'meet.label', { x: (card.adds || []).map(skillLabel).join(' + '), k: card.k, of: card.of }))}</div><div class="big">${esc(cn(c))}</div>
      <img class="flagbig" src="${c.flag}" alt="${esc(t('alt.flagOf', { c: cn(c) }))}">
      <dl class="kv"><dt>${esc(t('kv.capital'))}</dt><dd class="capbig">${esc(capStr(c))}</dd>
      ${P.religion ? relRow(c) : ''}
      ${P.population ? popRow(c) : ''}
      ${alt.v && norm(alt.v) !== norm(cn(c)) ? `<dt>${esc(alt.label)}</dt><dd>${esc(alt.v)}</dd>` : ''}
      <dt>${esc(t('kv.where'))}</dt><dd>${esc(neighboursText(c))}</dd>
      ${traps ? `<dt>${esc(t('kv.careful'))}</dt><dd>${esc(trapNote(c.code) || t('careful.not', { x: traps[0], c: cap0(c) }))}</dd>` : ''}
      ${pairs.length ? `<dt>${esc(t('kv.looksLike'))}</dt><dd>${pairs.map(p => `${flagImg(p, 16)} ${esc(cn(p))}${flagTip(c.code, p.code) ? `<div class="muted small">${esc(flagTip(c.code, p.code))}</div>` : ''}`).join('')}</dd>` : ''}</dl>
      <p class="muted small">${esc(card.adds ? t('meet.addsSay') : t('meet.say', { c: cn(c) }))}</p>
      <div class="actions"><button class="btn primary big" id="nextBtn">${esc(t('btn.gotIt'))}</button></div>`;
    WM.set(c.code, 's-target'); WM.focus(c.code, 0.25);
    $('#nextBtn').onclick = nextCard; $('#nextBtn').focus();
    s.locked = true; return;
  }
  if (card.type === 'pair') {
    const o = BY[card.other];
    const col = x => `<div class="paircol"><img class="flagbig" src="${x.flag}" alt="${esc(t('alt.flagOf', { c: cn(x) }))}"><div class="n">${esc(cn(x))}</div><div class="muted">${esc(t('fact.capital'))} <b>${esc(cap0(x))}</b></div><div class="muted small">${esc(neighboursText(x, 3))}</div></div>`;
    q.innerHTML = `<div class="label">${esc(s.kind === 'traps' ? t('pair.lookalike') : t('pair.mixed'))}</div><div class="big">${esc(cn(c))} ${esc(t('vs'))} ${esc(cn(o))}</div>
      <div class="pairgrid">${col(c)}${col(o)}</div>${card.skill === 'flag' && flagTip(c.code, o.code) ? `<p class="tip2">${esc(flagTip(c.code, o.code))}</p>` : `<p class="muted small">${esc(card.skill === 'cap' ? t('pair.capHint') : card.skill === 'map' ? t('pair.mapHint') : t('pair.flagHint'))}</p>`}<p class="muted small">${esc(t('pair.colours', { a: cn(c), b: cn(o) }))}</p>
      <div class="actions"><button class="btn primary big" id="nextBtn">${esc(t('btn.next'))}</button></div>`;
    WM.setRegion('World'); WM.set(c.code, 's-target'); WM.set(o.code, 's-alt'); WM.focusPair(c.code, o.code); $('#sidecap').textContent = '';
    $('#nextBtn').onclick = nextCard; $('#nextBtn').focus();
    s.locked = true; return;
  }
  const head = card.retry ? `<span class="pill m1">${esc(t('pill.again'))}</span> ` : '';
  if (card.type === 'map') {
    q.innerHTML = `<div class="label">${head}${esc(t('card.mapClick'))}</div><div class="big">${esc(cn(c))}</div><p class="muted">${esc(t('card.mapP', { c: cn(c) }))}</p>
      <div class="note" id="note"></div><div id="reveal"></div><div class="actions"><button class="btn" id="dkBtn">${esc(t('btn.dontKnow'))}</button></div>`;
    WM.fitRegion(0);
    $('#dkBtn').onclick = () => answerMapCard(null);
    return;
  }
  const typed = !card.choice, isRel = card.type === 'rel', isPop = card.type === 'pop';
  const input = isPop ? (typed ? popInput(t('btn.check')) : `<div class="choices" id="choices" data-pop></div><div style="margin-top:8px">${popSource()}</div>`) : typed && isRel ? `<div class="typebar"><input id="typeIn" data-rel autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${esc(relPlaceholder(c))}" aria-label="${esc(t('aria.rel'))}"><button class="btn primary" id="submitBtn">${esc(t('btn.check'))}</button></div>` : isRel ? `<div id="relBox"></div>` : typed ? `<div class="typebar"><input id="typeIn" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${esc(card.type === 'cap' ? t('ph.capEnter') : t('ph.countryEnter'))}" aria-label="${esc(t('aria.answer'))}"><button class="btn primary" id="submitBtn">${esc(t('btn.check'))}</button></div>` : `<div class="choices" id="choices"></div>`;
  if (card.type === 'flag') q.innerHTML = `<div class="label">${head}${esc(t('card.flagWhich'))}</div><img class="flagbig" src="${c.flag}" alt="${esc(t('alt.flagIdentify'))}">${input}<div class="note" id="note"></div><div id="reveal"></div><div class="actions"><button class="btn" id="dkBtn">${esc(t('btn.dontKnow'))}</button></div>`;
  else q.innerHTML = `<div class="label">${head}${esc(isRel ? relAsk(c) : isPop ? t('pop.ask') : t('card.capOf'))}</div><div class="big">${esc(cn(c))} ${flagImg(c, 26)}</div>${input}<div class="note" id="note"></div><div id="reveal"></div><div class="actions"><button class="btn" id="dkBtn">${esc(t('btn.dontKnow'))}</button></div>`;
  WM.fitRegion(0);
  $('#dkBtn').onclick = () => { if (!s.locked) cardAnswer(false, {}); };
  if (isPop) {
    if (typed) bindPopInput(value => { if (s.locked) nextCard(); else checkTypedCard(value); });
    else popChoices($('#choices'), c, ok => cardAnswer(ok, { choice: true }));
  } else if (typed) {
    const inp = $('#typeIn'); inp.focus();
    const go = () => { if (s.locked) return nextCard(); checkTypedCard(inp.value); };
    inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); go(); } };
    $('#submitBtn').onclick = go;
  } else if (isRel) {
    relPicker($('#relBox'), c, codes => {
      const v = judgeReligions(codes, c);
      if (v.branch) { note(relBranchText(), 'ok'); return false; }
      cardAnswer(v.ok, { why: relWhy(v) }); return true;
    });
  } else {
    const opts = card.type === 'cap' ? shuffle([c, ...distractors(c, 3, 'caps')]) : shuffle([c, ...distractors(c, 3)]);
    const box = $('#choices');
    box.innerHTML = opts.map((o, i) => `<button class="choice" data-c="${o.code}"><span class="k">${i + 1}</span>${esc(card.type === 'cap' ? cap0(o) : cn(o))}</button>`).join('');
    box.onclick = e => {
      const b = e.target.closest('.choice'); if (!b || s.locked) return;
      const ok = b.dataset.c === c.code;
      box.querySelectorAll('.choice').forEach(x => { x.disabled = true; if (x.dataset.c === c.code) x.classList.add('right'); });
      if (!ok) b.classList.add('wrong');
      cardAnswer(ok, { confused: ok ? null : b.dataset.c, choice: true });
    };
  }
}
function checkTypedCard(value) {
  const s = session; const card = s.cards[s.i]; const c = BY[card.code];
  if (!value.trim()) return;
  if (card.type === 'rel') {
    const v = readReligions(value, c); if (!v) return;
    if (v.branch) { shake($('#typeIn')); note(relBranchText(), 'ok'); return; }
    return cardAnswer(v.ok, { typed: true, close: v.ok && v.close, why: relWhy(v) });
  }
  if (card.type === 'pop') {
    const v = judgePopulation(value, c, false);
    if (v.ask) { popFix(); note(esc(v.ask), 'ok'); return; }
    return cardAnswer(v.ok, { typed: true, right: popRight(v.value, c), why: esc(popDiff(v.value, c)) });
  }
  if (card.type === 'cap') {
    const v = judge(value, c._caps, capIndex, c.code);
    if (v !== 'wrong') return cardAnswer(true, { close: v === 'close', typed: true });
    const m = capitalMistake(value, c);
    return cardAnswer(false, { typed: true, given: value, confused: m ? (m.other || m.trap) : null, why: m ? m.text : '' });
  }
  const v = judge(value, c._names, nameIndex, c.code);
  if (v !== 'wrong') return cardAnswer(true, { close: v === 'close', typed: true });
  const other = findCountry(value, ALL.map(x => x.code));
  const capOf = capIndex[norm(value)];
  return cardAnswer(false, { typed: true, given: value, confused: other && other.code !== c.code ? other.code : null, why: capOf ? t('card.isCapital', { v: esc(value), c: esc(cn(BY[capOf])) }) : '' });
}
function answerMapCard(code) {
  const s = session; if (!s || s.locked) return;
  const card = s.cards[s.i];
  const ok = code === card.code;
  if (code && !ok) WM.flash(code);
  cardAnswer(ok, { confused: ok ? null : code, clicked: code });
}
function cardAnswer(ok, info) {
  const s = session; const card = s.cards[s.i]; const c = BY[card.code];
  s.locked = true; s.answered++;
  const rec = record(card.type, card.code, ok, { confused: info.confused });
  let requeued = null;
  if (ok) s.right++;
  else {
    s.wrong++; s.missed.push({ skill: card.type, code: card.code });
    requeued = { ...card, choice: false, retry: true };
    s.cards.splice(Math.min(s.i + 4, s.cards.length), 0, requeued);
  }
  const inp = $('#typeIn'); if (inp) inp.disabled = true;
  WM.set(c.code, ok ? 's-good' : 's-bad pulse'); WM.focus(c.code, 0.25);
  let msg = '';
  if (ok) msg = info.right ? info.right : info.close ? t('ans.rightSpelled', { x: esc(cardAnswerText(card)) }) : t('ans.right');
  else {
    const ans = cardAnswerText(card);
    msg = `${info.clicked ? t('ans.thatsX', { x: esc(cn(BY[info.clicked])) }) + ' ' : ''}${info.why ? info.why + ' ' : ''}${t('ans.answerIs', { x: esc(ans) })} ${esc(t('ans.comesBack'))}`;
  }
  let extra = '';
  if (!ok && info.confused && BY[info.confused] && (card.type === 'flag' || card.type === 'map')) {
    extra = card.type === 'flag' ? versusFlags(c, BY[info.confused]) : '';
    if (card.type === 'map') WM.set(info.confused, 's-alt');
  }
  const over = !ok && info.typed ? ` <button class="linkbtn" id="overBtn">${esc(t('btn.iWasRight'))}</button>` : '';
  note(`${msg}${over}`, ok ? (info.close ? 'ok' : 'good') : 'bad');
  $('#reveal').innerHTML = extra + factBox(c, card.type === 'rel' ? relFact(c) : card.type === 'pop' ? popFact(c, !info.choice && !$('.popsrc')) : '') + `<div class="actions" style="margin-top:10px"><button class="btn primary" id="nextBtn">${esc(t('btn.next'))}</button></div>`;
  const dk = $('#dkBtn'); if (dk) dk.hidden = true;
  $('#nextBtn').onclick = nextCard;
  const ob = $('#overBtn');
  if (ob) ob.onclick = () => {
    undoRecord(rec); record(card.type, card.code, true);
    s.wrong--; s.right++; s.missed.pop();
    const at = s.cards.indexOf(requeued); if (at > -1) s.cards.splice(at, 1);
    WM.set(c.code, 's-good'); note(esc(t('ans.counted')), 'ok');
  };
  if (ok && !info.close && !info.right && !(card.type === 'rel' && c.rel.n)) setTimeout(() => { if (session === s && s.locked && s.cards[s.i] === card) nextCard(); }, card.type === 'map' ? 900 : 1100);
  else $('#nextBtn').focus();
}
function nextCard() {
  const s = session; if (!s || s.phase !== 'run') return;
  s.i++;
  if (s.i >= s.cards.length) return finishCards();
  renderCardSession();
}
function finishCards() {
  const s = session; if (!s) return;
  s.phase = 'done'; s.ms = Date.now() - s.t0; clearInterval(timerInt);
  render();
}
function renderCardResults() {
  const s = session;
  const uniq = []; const seen = new Set();
  for (const m of s.missed) { const k = m.skill + ':' + m.code; if (!seen.has(k)) { seen.add(k); uniq.push(m); } }
  const due = dueItems().length;
  let next = '';
  if (s.kind === 'learn') {
    const g = GROUP_BY[s.group]; const fresh = g.codes.filter(c => !store.intro[c]).length;
    next = fresh ? `<button class="btn primary" id="moreBtn">${esc(t('res.nextN', { n: Math.min(5, fresh), g: gname(g) }))}</button>` : `<button class="btn primary" id="megaBtn">${esc(t('res.testMega', { g: gname(g) }))}</button><button class="btn" id="moreBtn">${esc(t('res.drillAgain', { g: gname(g) }))}</button>`;
  } else if (s.kind === 'review' && due) next = `<button class="btn primary" id="revBtn">${esc(t('res.keepReviewing', { n: due }))}</button>`;
  else if (s.kind === 'mistakes' || s.kind === 'traps') next = `<button class="btn primary" id="againBtn">${esc(t('res.goAgain'))}</button>`;
  view.innerHTML = `<div class="card resultcard"><div class="label">${esc(t('res.done', { title: cardTitle(s) }))}</div>
    <div class="big">${esc(t('res.rightMissed', { r: s.right, w: s.wrong }))}</div><div class="desc muted">${esc(t('res.summary', { n: s.answered, time: fmtTime(s.ms) }))}</div>
    ${uniq.length ? `<div class="results"><h3>${esc(t('res.missed'))}</h3><div class="misslist">${uniq.map(m => { const c = BY[m.code]; return `<span class="miss"><img src="${c.flag}" alt="">${esc(cn(c))} <small>· ${esc(skillLabel(m.skill))}${itemAnswer(m.skill, c) ? ': ' + esc(itemAnswer(m.skill, c)) : ''}</small></span>`; }).join('')}</div>${uniq.some(m => m.skill === 'pop') ? popSource() : ''}</div>` : ''}
    <div class="actions" style="margin-top:16px">${next}${s.kind !== 'review' && due ? `<button class="btn" id="revBtn">${esc(t('res.reviewDue', { n: due }))}</button>` : ''}<button class="btn" id="homeBtn">${esc(t('res.home'))}</button></div></div>`;
  const b = id => $(id);
  if (b('#moreBtn')) b('#moreBtn').onclick = () => startLearn(GROUP_BY[s.group]);
  if (b('#megaBtn')) b('#megaBtn').onclick = () => goMega('g:' + s.group);
  if (b('#revBtn')) b('#revBtn').onclick = startReview;
  if (b('#againBtn')) b('#againBtn').onclick = s.kind === 'traps' ? startTraps : startMistakes;
  b('#homeBtn').onclick = () => endSession();
}
function startLearn(g) { const L = buildLearn(g); startCards('learn', L.cards, { group: g.id, region: 'g:' + g.id }); }
function startReview() { startCards('review', buildReview()); }
function startMistakes() { startCards('mistakes', buildMistakes()); }
function startTraps() { startCards('traps', buildTraps()); }
document.addEventListener('keydown', e => {
  const s = session; if (!s || s.tab !== 'today' || s.phase !== 'run') return;
  const card = s.cards[s.i]; if (!card) return;
  const inInput = document.activeElement && document.activeElement.tagName === 'INPUT';
  if (s.locked && e.key === 'Enter' && !inInput && document.activeElement?.id !== 'nextBtn') { e.preventDefault(); nextCard(); return; }
  if (!s.locked && /^[1-4]$/.test(e.key) && !inInput) { const b = document.querySelectorAll('#choices .choice')[+e.key - 1]; if (b) b.click(); }
});
