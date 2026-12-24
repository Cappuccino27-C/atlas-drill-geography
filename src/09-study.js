
/* ---------- EXPLORE: browse, look things up ---------- */
let selected = null, query = '';
function renderExplore() {
  const pl = pool(P.region);
  view.innerHTML = `<div class="controls">
    <label class="field"><span class="label">${esc(t('ctl.region'))}</span>${regionSelect('regionSel2', P.region)}</label>
    <label class="field" style="flex:1 1 220px"><span class="label">${esc(t('study.search'))}</span><input class="search" id="q" value="${esc(query)}" placeholder="${esc(t('study.searchPh'))}" autocomplete="off"></label>
    <label class="field"><span class="label">${esc(t('study.selfTest'))}</span><label class="switch"><input type="checkbox" id="hideChk" ${P.hideCaps ? 'checked' : ''}><span class="knob"></span>${esc(t('study.blur'))}</label></label>
  </div>
  <div class="explore ${P.hideCaps ? 'hidecap' : ''}"><div><div class="maphost side" id="mapHost"></div><div class="sidecap">${esc(t('study.hover'))}</div></div><div class="card info" id="info"></div></div>
  <div class="section ${P.hideCaps ? 'hidecap' : ''}"><div class="grid" id="grid"></div></div>`;
  $('#regionSel2').onchange = e => { setPref('region', e.target.value); selected = null; render(); };
  $('#hideChk').onchange = e => { setPref('hideCaps', e.target.checked); render(); };
  WM.mount($('#mapHost'), { hover: true, onClick: code => selectCountry(code, false) });
  WM.setRegion(P.region); WM.clear(); WM.fitRegion();
  const drawGrid = () => {
    const q = norm(query);
    const list = pl.filter(c => !q || c._names.some(n => n.includes(q)) || c._caps.some(n => n.includes(q))).sort((a, b) => cn(a).localeCompare(cn(b), locale()));
    $('#grid').innerHTML = list.map(c => `<button class="gcard" data-c="${c.code}"><img src="${c.flag}" alt=""><span><span class="n">${esc(cn(c))}</span><br><span class="c">${esc(cap0(c))}</span></span></button>`).join('') || `<p class="muted">${esc(t('study.noMatch'))}</p>`;
  };
  $('#q').oninput = e => { query = e.target.value; drawGrid(); };
  $('#grid').onclick = e => { const b = e.target.closest('.gcard'); if (b) selectCountry(b.dataset.c, true); };
  drawGrid();
  selectCountry(selected && inRegion(BY[selected], P.region) ? selected : null, false);
}
function selectCountry(code, zoomIn) {
  const info = $('#info'); if (!info) return;
  if (selected) WM.set(selected, null);
  selected = code;
  if (!code) { info.innerHTML = `<div class="label">${esc(t('tab.explore'))}</div><div class="big">${esc(regionLabel(P.region))}</div><p class="muted">${esc(t('study.intro', { n: pool(P.region).length }))}</p>`; return; }
  const c = BY[code]; WM.set(code, 's-sel');
  if (zoomIn) { WM.focus(code, 0.3); info.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
  const row = sk => { const l = level(sk, code); const st = stat(sk, code); return `<div class="skrow"><span class="pill m${l}">${esc(skillLabel(sk))}: ${esc(levelName(l))}</span>${st && st.n ? `<span class="muted small">${esc(t('study.rightNext', { k: st.k, n: st.n, when: inDays(st.due) }))}</span>` : ''}</div>`; };
  const conf = new Set();
  for (const sk of activeSkills()) for (const o of Object.keys(store.conf[sk + ':' + code] || {})) if (BY[o]) conf.add(o);
  for (const [key, m] of Object.entries(store.conf)) if (m[code]) conf.add(key.split(':')[1]);
  conf.delete(code);
  const look = FLAG_PAIRS.filter(p => p.includes(code)).map(p => p[0] === code ? p[1] : p[0]);
  const traps = CAP_TRAPS[code];
  const link = x => `<button class="linkbtn" data-go="${x}">${esc(cn(BY[x]))}</button>`;
  const alt = altName(c);
  const subName = t('sub.' + c.sub), grpName = gname(GROUP_BY[GROUP_OF[code]]);
  const sameGroup = I18N.en['group.' + GROUP_OF[code]] === I18N.en['sub.' + c.sub]; // compare the English names so both languages show the same thing
  info.innerHTML = `<div class="label">${esc(subName)}${!sameGroup ? ' · ' + esc(t('study.group', { g: grpName })) : ''}</div><div class="big">${esc(cn(c))}</div><img class="fl" src="${c.flag}" alt="${esc(t('alt.flagOf', { c: cn(c) }))}">
    <dl class="kv"><dt>${esc(t('kv.capital'))}</dt><dd class="cap">${esc(capStr(c))}</dd>
    ${P.religion ? relRow(c) : ''}
    ${popRow(c)}
    ${alt.v && norm(alt.v) !== norm(cn(c)) ? `<dt>${esc(alt.label)}</dt><dd>${esc(alt.v)}</dd>` : ''}
    <dt>${esc(t('kv.neighbours'))}</dt><dd>${c.nb.length ? c.nb.map(link).join(', ') : esc(t('study.noLand'))}</dd>
    ${traps ? `<dt>${esc(t('kv.not'))}</dt><dd class="cap">${esc(traps.join(', '))}</dd>` : ''}
    ${look.length ? `<dt>${esc(t('kv.looksLike'))}</dt><dd>${look.map(link).join(', ')}</dd>` : ''}
    ${conf.size ? `<dt>${esc(t('kv.mixedUp'))}</dt><dd>${[...conf].map(link).join(', ')}</dd>` : ''}</dl>
    <div class="skills">${activeSkills().map(row).join('')}</div>`;
  info.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { const x = b.dataset.go; if (!inRegion(BY[x], P.region)) { setPref('region', 'World'); selected = x; render(); WM.focus(x, 0.3); } else selectCountry(x, true); });
}
