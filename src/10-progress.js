
/* ---------- PROGRESS ---------- */
let confirmReset = false;
let importPending = null; // a validated file waiting for the user's confirmation
let dataMsg = null; // { key, params, cls } shown under the export / import buttons
function clearDataMsg() { importPending = null; dataMsg = null; confirmReset = false; }
function exportProgress() {
  const name = `atlas-drill-progress-${dayKey()}.json`;
  const blob = new Blob([JSON.stringify(exportPayload(), null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = name; a.hidden = true;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  dataMsg = { key: 'data.exported', params: { file: name }, cls: 'good' }; render();
}
async function readImportFile(file) {
  importPending = null; dataMsg = null;
  try {
    const parsed = JSON.parse(await file.text());
    const clean = validateImport(parsed);
    if (clean) importPending = { data: clean, exportedAt: parsed.exportedAt };
    else dataMsg = { key: 'data.invalid', cls: 'bad' };
  } catch (e) { dataMsg = { key: 'data.invalid', cls: 'bad' }; }
  render();
}
function renderProgress() {
  const skills = [['map', t('tab.map')], ['flag', t('tab.flags')], ['cap', t('tab.caps')]].concat(activeExpansions().map(s => [s, t('tab.' + s)]));
  const counts = (skill, list) => { const r = [0, 0, 0, 0, 0]; for (const c of list) r[level(skill, c.code)]++; return r; };
  const bar = r => { const t = r.reduce((a, b) => a + b, 0) || 1; return `<div class="meter"><i class="g" style="width:${100 * (r[3] + r[4]) / t}%"></i><i class="y" style="width:${100 * r[2] / t}%"></i><i class="r" style="width:${100 * r[1] / t}%"></i></div>`; };
  const top = skills.map(([s, l]) => { const r = counts(s, ALL); return `<div class="card stat"><div class="label">${esc(l)}</div><div class="num">${r[3] + r[4]}<small> ${esc(t('prog.ofKnown', { n: ALL.length }))}</small></div>${bar(r)}<div class="sidecap">${esc(t('prog.breakdown', { a: r[4], b: r[2], c: r[1], d: r[0] }))}</div></div>`; }).join('');
  // last 14 days of activity
  const days = []; for (let i = 13; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); days.push({ k: dayKey(d.getTime()), d }); }
  const maxDay = Math.max(10, ...days.map(x => store.days[x.k] || 0));
  const dayBars = `<div class="daybars">${days.map(x => { const n = store.days[x.k] || 0; return `<div class="db" title="${esc(t('prog.dayTitle', { day: x.k, n }))}"><i style="height:${Math.round(100 * n / maxDay)}%" class="${n ? '' : 'zero'}"></i><span>${esc(x.d.toLocaleDateString(locale(), { weekday: 'narrow' }))}</span></div>`; }).join('')}</div>`;
  const rows = GROUPS.map(g => `<tr><td><b>${esc(gname(g))}</b> <span class="fr">${g.codes.length}</span></td>${skills.map(([s]) => { const r = counts(s, g.codes.map(c => BY[c])); return `<td>${bar(r)}<span class="fr">${r[3] + r[4]}/${g.codes.length}</span></td>`; }).join('')}</tr>`).join('');
  const weak = [];
  for (const [s, l] of skills) for (const c of ALL) { const st = stat(s, c.code); if (st && st.n && (st.iv === 0 || ((st.lapses || 0) >= 2 && st.iv < 7))) weak.push({ c, l, s, lapses: st.lapses || 0, iv: st.iv }); }
  weak.sort((a, b) => a.iv - b.iv || b.lapses - a.lapses);
  const mx = mixups().slice(0, 16);
  const bests = Object.entries(store.best).filter(([k]) => k.startsWith('all|') || k.startsWith('mega|')).map(([k, v]) => { const [kind, rg, x] = k.split('|'); const label = kind === 'mega' ? (x === 'x' ? t('best.megaX') : t('best.mega')) : (x === 'x' ? t('best.allX') : t('best.all')); return `<tr><td>${esc(regionLabel(rg))}</td><td>${esc(label)}</td><td class="fr">${v.n}/${v.total}${kind === 'mega' ? ` · ${esc(t('best.caps'))} ${v.cap} · ${esc(t('best.flags'))} ${v.flag}${P.religion && v.rel !== undefined ? ` · ${esc(t('best.rel'))} ${v.rel}` : ''}${P.population && v.pop !== undefined ? ` · ${esc(t('best.pop'))} ${v.pop}` : ''}` : ''}</td><td class="fr">${fmtTime(v.ms)}</td></tr>`; }).join('');
  const tookFor = x => esc(t('prog.tookFor', { skill: skillLabel(x.skill), what: x.other ? (x.skill === 'cap' ? cap0(BY[x.other]) + ' (' + cn(BY[x.other]) + ')' : cn(BY[x.other])) : x.city })) + (x.n > 1 ? ` ×${x.n}` : '');
  const st = streak();
  const importBox = importPending
    ? `<div class="confirm"><span>${esc(t('data.confirm', { items: Object.keys(importPending.data.stats).length, answers: Object.values(importPending.data.stats).reduce((a, s) => a + (s.n || 0), 0), date: importPending.exportedAt ? new Date(importPending.exportedAt).toLocaleDateString(locale(), { day: 'numeric', month: 'long', year: 'numeric' }) : '—' }))}</span><button class="btn danger" id="importYes">${esc(t('data.replace'))}</button><button class="btn" id="importNo">${esc(t('btn.cancel'))}</button></div>`
    : `<div class="confirm"><button class="btn" id="exportBtn">${esc(t('data.export'))}</button><button class="btn" id="importBtn">${esc(t('data.import'))}</button><input type="file" id="importFile" accept="application/json,.json" hidden></div>`;
  view.innerHTML = `<div class="section"><div class="stats3 ${['', 'four', 'five'][skills.length - 3]}">${top}</div>${expansionSwitches()}</div>
  <div class="section"><div class="card actcard"><div><div class="label">${esc(t('today.streak'))}</div><div class="num">${st}<small> ${esc(t('unit.days', { n: st }))}</small></div><div class="sidecap">${esc(t('prog.dueLater', { due: dueItems().length, later: dueLaterToday() }))}</div></div>${dayBars}</div></div>
  <div class="section"><h2>${esc(t('prog.mapTitle'))}</h2>
    <div class="controls" style="padding-top:0"><div class="seg" id="progSeg">${skills.map(([s, l]) => `<button type="button" data-v="${s}" aria-pressed="${P.progSkill === s}">${esc(l)}</button>`).join('')}</div></div>
    <div class="maphost full" id="mapHost"></div><p class="sync">${esc(t('prog.legend'))}</p></div>
  <div class="section"><h2>${esc(t('prog.byGroup'))}</h2><div class="card tablewrap"><table class="rtable${['', ' five', ' five six'][skills.length - 3]}"><thead><tr><th>${esc(t('prog.group'))}</th>${skills.map(([, l]) => `<th>${esc(l)}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div></div>
  <div class="section"><h2>${esc(t('prog.mixups'))}</h2>${mx.length ? `<div class="misslist">${mx.map(x => `<span class="miss">${flagImg(BY[x.code], 14)}${esc(cn(BY[x.code]))} <small>· ${tookFor(x)}</small></span>`).join('')}</div>` : `<p class="muted">${esc(t('prog.noneYet'))}</p>`}</div>
  <div class="section"><h2>${esc(t('prog.needsWork'))}</h2>${weak.length ? `<div class="misslist">${weak.slice(0, 40).map(w => `<span class="miss"><img src="${w.c.flag}" alt="">${esc(cn(w.c))} <small>· ${esc(w.l)}${itemAnswer(w.s, w.c) ? ': ' + esc(itemAnswer(w.s, w.c)) : ''}${w.lapses > 1 ? ` · ${esc(t('prog.missedN', { n: w.lapses }))}` : ''}</small></span>`).join('')}</div>${weak.slice(0, 40).some(w => w.s === 'pop') ? popSource() : ''}` : `<p class="muted">${esc(t('prog.needsEmpty'))}</p>`}</div>
  ${bests ? `<div class="section"><h2>${esc(t('prog.best'))}</h2><div class="card tablewrap"><table class="rtable"><thead><tr><th>${esc(t('ctl.region'))}</th><th>${esc(t('prog.type'))}</th><th>${esc(t('prog.result'))}</th><th>${esc(t('c.time'))}</th></tr></thead><tbody>${bests}</tbody></table></div></div>` : ''}
  <div class="section"><h2>${esc(t('data.title'))}</h2><p class="muted small">${esc(t('data.where'))}</p>${importBox}${dataMsg ? `<div class="note ${dataMsg.cls}" id="dataMsg" role="status" style="margin-top:10px">${esc(t(dataMsg.key, dataMsg.params))}</div>` : ''}
  <div class="confirm resetbox" id="resetBox">${confirmReset ? `<span>${esc(t('reset.ask'))}</span><button class="btn danger" id="resetYes">${esc(t('reset.yes'))}</button><button class="btn" id="resetNo">${esc(t('reset.no'))}</button>` : `<button class="btn danger" id="resetBtn">${esc(t('reset.btn'))}</button>`}</div></div>`;
  $('#progSeg').onclick = e => { const b = e.target.closest('button'); if (!b) return; setPref('progSkill', b.dataset.v); render(); };
  bindExpansions();
  WM.mount($('#mapHost'), { hover: true });
  WM.setRegion('World'); WM.clear();
  for (const c of ALL) { const l = level(P.progSkill, c.code); if (l) WM.set(c.code, 'p' + l); }
  WM.fitRegion(0);
  WM.legend(`<span><i style="background:var(--land)"></i>${esc(t('legend.0'))}</span><span><i class="lg1"></i>${esc(t('legend.1'))}</span><span><i class="lg2"></i>${esc(t('legend.2'))}</span><span><i class="lg3"></i>${esc(t('legend.3'))}</span><span><i style="background:var(--good)"></i>${esc(t('legend.4'))}</span>`);
  document.querySelectorAll('.lg1').forEach(e => e.style.background = 'color-mix(in srgb,var(--bad) 55%,var(--land))');
  document.querySelectorAll('.lg2').forEach(e => e.style.background = 'color-mix(in srgb,var(--ok) 65%,var(--land))');
  document.querySelectorAll('.lg3').forEach(e => e.style.background = 'color-mix(in srgb,var(--good) 55%,var(--land))');
  const eb = $('#exportBtn'); if (eb) eb.onclick = exportProgress;
  const ib = $('#importBtn'); if (ib) ib.onclick = () => $('#importFile').click();
  const fi = $('#importFile'); if (fi) fi.onchange = () => { const f = fi.files && fi.files[0]; if (f) readImportFile(f); };
  const iy = $('#importYes'); if (iy) iy.onclick = () => { replaceStore(importPending.data); importPending = null; dataMsg = { key: 'data.imported', cls: 'good' }; applyLang(); render(); };
  const inn = $('#importNo'); if (inn) inn.onclick = () => { importPending = null; dataMsg = null; render(); };
  const rb = $('#resetBtn'); if (rb) rb.onclick = () => { confirmReset = true; render(); };
  const ry = $('#resetYes'); if (ry) ry.onclick = () => { store.stats = {}; store.best = {}; store.conf = {}; store.days = {}; store.intro = {}; store.resetAt = Date.now(); confirmReset = false; save(); render(); };
  const rn = $('#resetNo'); if (rn) rn.onclick = () => { confirmReset = false; render(); };
}
applyLang();
render();
