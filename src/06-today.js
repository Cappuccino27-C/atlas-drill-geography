/* ---------- TODAY: review, learn the next group, fix mix-ups ---------- */
function flagStrip(codes, dimFn, h = 18) {
  return `<div class="flagstrip">${codes.map(code => { const c = BY[code]; return `<img src="${c.flag}" alt="${esc(cn(c))}" title="${esc(cn(c))}" style="height:${h}px" class="${dimFn && dimFn(code) ? 'dim' : ''}">`; }).join('')}</div>`;
}
function meter3(gs) {
  const t = gs.total || 1;
  return `<div class="meter"><i class="g" style="width:${100 * gs.known / t}%"></i><i class="y" style="width:${100 * (gs.learned - gs.known) / t}%"></i><i class="r" style="width:${100 * (gs.seen - gs.learned) / t}%"></i></div>`;
}
const STATUS_CLASS = { new: 'pill', progress: 'pill m2', learned: 'pill m3', known: 'pill m4' };
const statusPill = status => `<span class="${STATUS_CLASS[status]}">${esc(t('status.' + status))}</span>`;
function renderToday() {
  const due = dueItems().length, later = dueLaterToday(), st = streak(), today = store.days[dayKey()] || 0;
  const g = currentGroup(), gs = groupStat(g);
  const fresh = g.codes.filter(c => !store.intro[c]).length;
  const mx = mixups(), stub = stubborn();
  const anyStats = Object.keys(store.stats).length > 0;
  const nd = nextDue();
  const date = new Date().toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'long' });
  const learnLabel = fresh ? t('today.meet', { n: Math.min(5, fresh) }) : gs.status === 'progress' ? t('today.finish', { g: gname(g) }) : t('today.drill', { g: gname(g) });
  const revTitle = due ? t('today.rev.due', { n: due }) : anyStats ? t('today.rev.caught') : t('today.rev.none');
  const revText = due ? t('today.rev.dueP') : anyStats ? (isFinite(nd) ? t('today.rev.next', { when: inDays(nd) }) : '') + (later ? ' ' + t('today.rev.later', { n: later }) : '') : t('today.rev.empty');
  const mixTitle = mx.length ? t('today.mix.n', { n: mx.length }) : t('today.mix.none');
  const mixText = (mx.length ? mx.slice(0, 3).map(x => `${esc(cn(BY[x.code]))} ↔ ${x.other ? esc(cn(BY[x.other])) : esc(x.city)}`).join(' · ') : t('today.mix.empty')) + (stub.length ? ' ' + t('today.mix.stubborn', { n: stub.length }) : '');
  view.innerHTML = `<div class="todayhead"><div><div class="label">${esc(date)}</div><h1 class="h1">${esc(t('today.h1'))}</h1></div>
    <div class="counters big3"><span>${esc(t('today.streak'))}<b>${esc(t('n.days', { n: st }))}</b></span><span>${esc(t('today.answers'))}<b>${today}</b></span><span>${esc(t('today.dueNow'))}<b>${due}</b></span></div></div>
  <div class="tgrid">
    <section class="card tcard ${due ? 'hot' : ''}"><div class="step">${esc(t('today.step1'))}</div>
      <h3>${esc(revTitle)}</h3>
      <p class="muted">${esc(revText)}</p>
      <div class="actions"><button class="btn primary" id="revBtn" ${due ? '' : 'disabled'}>${esc(t('today.rev.btn'))}${due > 40 ? ' (40)' : ''}</button></div></section>
    <section class="card tcard ${!due ? 'hot' : ''}"><div class="step">${esc(t('today.step2'))}</div>
      <h3>${esc(gname(g))}</h3>
      ${flagStrip(g.codes, c => !store.intro[c])}
      ${meter3(gs)}
      <p class="muted">${esc(t('today.learn.p', { a: gs.intro, b: g.codes.length, c: gs.learned, d: gs.total }))}</p>
      <div class="actions"><button class="btn ${due ? '' : 'primary'}" id="learnBtn">${esc(learnLabel)}</button><button class="btn" id="megaBtn">${esc(t('today.testMega'))}</button></div></section>
    <section class="card tcard"><div class="step">${esc(t('today.step3'))}</div>
      <h3>${esc(mixTitle)}</h3>
      <p class="muted">${mixText}</p>
      <div class="actions"><button class="btn" id="mixBtn" ${mx.length || stub.length ? '' : 'disabled'}>${esc(t('today.mix.btn'))}</button><button class="btn" id="trapBtn">${esc(t('today.traps'))}</button></div></section>
  </div>
  <div class="section"><h2>${esc(t('today.path'))}</h2><p class="muted small">${esc(t('today.path.p'))}</p>
    <div class="path">${GROUPS.map((gr, i) => { const s = groupStat(gr); return `<div class="prow ${gr.id === g.id ? 'current' : ''}"><div class="pnum">${i + 1}</div>
      <div class="pmain"><div class="pname">${esc(gname(gr))} <span class="muted small">${gr.codes.length}</span> ${statusPill(s.status)}</div>${flagStrip(gr.codes, c => !store.intro[c], 15)}${meter3(s)}</div>
      <div class="pact"><button class="btn" data-learn="${gr.id}">${esc(s.status === 'new' ? t('today.start') : s.status === 'progress' ? t('today.continue') : t('today.drillBtn'))}</button><button class="btn" data-mega="${gr.id}">${esc(t('today.mega'))}</button></div></div>`; }).join('')}</div></div>
  <details class="section howto"><summary>${esc(t('how.title'))}</summary>
    <p>${t('how.p1')}</p>
    <p>${t('how.p2')}</p>
    <p>${t('how.p3')}</p>
    <p>${t('how.p4')}</p></details>`;
  $('#revBtn').onclick = startReview;
  $('#learnBtn').onclick = () => startLearn(g);
  $('#megaBtn').onclick = () => goTab('mega', { region: 'g:' + g.id });
  $('#mixBtn').onclick = startMistakes;
  $('#trapBtn').onclick = startTraps;
  view.querySelectorAll('[data-learn]').forEach(b => b.onclick = () => startLearn(GROUP_BY[b.dataset.learn]));
  view.querySelectorAll('[data-mega]').forEach(b => b.onclick = () => goTab('mega', { region: 'g:' + b.dataset.mega }));
}
