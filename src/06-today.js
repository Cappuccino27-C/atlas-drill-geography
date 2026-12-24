/* ---------- TODAY: one main action (review, or learn the next group), then the path and extra drills ---------- */
function flagStrip(codes, dimFn, h = 18) {
  return `<div class="flagstrip">${codes.map(code => { const c = BY[code]; return `<img src="${c.flag}" alt="${esc(cn(c))}" title="${esc(cn(c))}" style="height:${h}px" class="${dimFn && dimFn(code) ? 'dim' : ''}">`; }).join('')}</div>`;
}
function meter3(gs) {
  const t = gs.total || 1;
  return `<div class="meter"><i class="g" style="width:${100 * gs.known / t}%"></i><i class="y" style="width:${100 * (gs.learned - gs.known) / t}%"></i><i class="r" style="width:${100 * (gs.seen - gs.learned) / t}%"></i></div>`;
}
const expMeters = g => activeExpansions().map(sk => { const r = skillStat(g, sk); return `<div class="expmeter"><span class="muted small">${esc(t('tab.' + sk))} <b>${r.learned}/${r.total}</b></span>${meter3(r)}</div>`; }).join('');
const STATUS_CLASS = { new: 'pill', progress: 'pill m2', learned: 'pill m3', known: 'pill m4' };
const statusPill = status => `<span class="${STATUS_CLASS[status]}">${esc(t('status.' + status))}</span>`;
let pathOpen = false; // the learning path shows the current group and the next two until it is opened
const PATH_PREVIEW = 3;
function renderToday() {
  const due = dueItems().length, later = dueLaterToday(), st = streak(), today = store.days[dayKey()] || 0;
  const g = currentGroup(), gs = groupStat(g), at = GROUPS.indexOf(g);
  const fresh = g.codes.filter(c => !store.intro[c]).length;
  const mx = mixups(), stub = stubborn();
  const anyStats = activeStats().length > 0;
  const nd = nextDue();
  const date = new Date().toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'long' });
  const learnLabel = fresh ? t('today.meet', { n: Math.min(5, fresh) }) : gs.status === 'progress' ? t('today.finish', { g: gname(g) }) : t('today.drill', { g: gname(g) });
  const nextReview = anyStats && isFinite(nd) ? t('today.rev.next', { when: inDays(nd) }) + (later ? ' ' + t('today.rev.later', { n: later }) : '') : '';
  // one main action: the review when something is due, otherwise the next group
  const hero = due
    ? `<div class="step">${esc(t('today.review'))}</div><h2>${esc(t('today.rev.due', { n: due }))}</h2>
      <p class="muted">${esc(t('today.rev.dueP'))}</p>
      <div class="actions"><button class="btn primary big" id="revBtn">${esc(t('today.rev.btn'))}${due > 40 ? ' (40)' : ''}</button></div>`
    : `<div class="step">${esc(t('today.learn'))}</div><h2>${esc(gname(g))}</h2>
      ${flagStrip(g.codes, c => !store.intro[c], 22)}
      ${meter3(gs)}${expMeters(g)}
      <p class="muted">${esc(t('today.learn.p', { a: gs.intro, b: g.codes.length, c: gs.learned, d: gs.total }))}</p>
      <div class="actions"><button class="btn primary big" id="learnBtn" data-learn="${g.id}">${esc(learnLabel)}</button></div>
      ${nextReview ? `<p class="muted small">${esc(nextReview)}</p>` : ''}`;
  const pathRow = (gr, i) => {
    const s = groupStat(gr), cur = gr === g;
    const learn = cur && !due ? '' : `<button class="btn" ${cur ? 'id="learnBtn"' : ''} data-learn="${gr.id}">${esc(s.status === 'new' ? t('today.start') : s.status === 'progress' ? t('today.continue') : t('today.drillBtn'))}</button>`;
    return `<div class="prow ${cur ? 'current' : ''}" ${cur ? 'aria-current="step"' : ''}><div class="pnum">${i + 1}</div>
      <div class="pmain"><div class="pname">${esc(gname(gr))} <span class="muted small">${gr.codes.length}</span> ${statusPill(s.status)}</div>${flagStrip(gr.codes, c => !store.intro[c], 15)}${meter3(s)}${expMeters(gr)}</div>
      <div class="pact">${learn}<button class="btn" data-mega="${gr.id}">${esc(t('today.mega'))}</button></div></div>`;
  };
  const rows = GROUPS.map((gr, i) => (pathOpen || (i >= at && i < at + PATH_PREVIEW) ? pathRow(gr, i) : '')).join('');
  const extra = (id, title, text) => `<div class="xrow"><div><b>${esc(title)}</b><div class="muted small">${text}</div></div><button class="btn" id="${id}">${esc(t('today.drillBtn'))}</button></div>`;
  const pairs = mx.slice(0, 3).map(x => `${esc(cn(BY[x.code]))} ↔ ${x.other ? esc(cn(BY[x.other])) : esc(x.city)}`).join(' · ');
  const mixRow = mx.length ? extra('mixBtn', t('today.mix.n', { n: mx.length }), pairs + (stub.length ? '. ' + esc(t('today.mix.stubborn', { n: stub.length })) : ''))
    : stub.length ? extra('mixBtn', t('today.stub.n', { n: stub.length }), esc(t('today.stub.p'))) : '';
  view.innerHTML = `<div class="todayhead"><div><div class="label">${esc(date)}</div><h1 class="h1">${esc(t('today.h1'))}</h1></div>
    ${anyStats ? `<div class="counters big3"><span>${esc(t('today.streak'))}<b>${esc(t('n.days', { n: st }))}</b></span><span>${esc(t('today.answers'))}<b>${today}</b></span></div>` : ''}</div>
  <section class="card hero" id="hero">${hero}</section>
  <div class="section"><h2>${esc(t('today.path'))}</h2><p class="muted small">${esc(t('today.path.p'))}</p>
    <div class="path" id="path">${rows}</div>
    <button class="btn pathmore" id="pathBtn" aria-expanded="${pathOpen}" aria-controls="path">${esc(pathOpen ? t('today.path.less') : t('today.path.all', { n: GROUPS.length }))}</button></div>
  <div class="section"><h2>${esc(t('today.extra'))}</h2>
    <div class="path">${mixRow}${extra('trapBtn', t('today.traps'), esc(t('today.traps.p')))}</div></div>
  <details class="section howto"><summary>${esc(t('how.title'))}</summary>
    <p>${t(P.religion && P.population ? 'how.p1rp' : P.religion ? 'how.p1r' : P.population ? 'how.p1p' : 'how.p1')}</p>
    <p>${t('how.p2')}</p>
    <p>${t('how.p3')}</p>
    <p>${t('how.p4')}</p></details>`;
  if ($('#revBtn')) $('#revBtn').onclick = startReview;
  if ($('#mixBtn')) $('#mixBtn').onclick = startMistakes;
  $('#trapBtn').onclick = startTraps;
  $('#pathBtn').onclick = () => { pathOpen = !pathOpen; renderToday(); $('#pathBtn').focus({ preventScroll: true }); };
  view.querySelectorAll('[data-learn]').forEach(b => b.onclick = () => startLearn(GROUP_BY[b.dataset.learn]));
  view.querySelectorAll('[data-mega]').forEach(b => b.onclick = () => goMega('g:' + b.dataset.mega));
}
