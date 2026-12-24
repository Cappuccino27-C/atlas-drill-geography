/* ---------- Religion Expansion: the religions most people follow in each country (not the official ones) ----------
   Optional and off by default (P.religion). c.rel = { r: categories, y: year, i: sunni/shia, n: % with no religion, ny: year of n }. */
const RELIGIONS = ['cath', 'prot', 'orth', 'chr', 'islam', 'hindu', 'budd', 'jew', 'shinto', 'tao', 'trad'];
const BRANCHES = ['cath', 'prot', 'orth']; // 'chr' is the answer only where the source does not separate them
const relName = r => t('rel.' + r);
const relList = list => new Intl.ListFormat(locale(), { type: 'conjunction' }).format(list.map(relName));
const relStr = c => relList(c.rel.r);

// What people may type, in Portuguese and English (compared without accents, capitals, spaces or hyphens)
const REL_WORDS = {
  cath: 'catolicismo, católica, católico, católicos, catolicismo romano, católica romana, católico romano, igreja católica, cristianismo católico, cristã católica, catholic, catholics, catholicism, roman catholic, roman catholicism, catholic church, catholic christianity',
  prot: 'protestantismo, protestante, protestantes, cristianismo protestante, evangélica, evangélico, evangélicos, evangelismo, evangelicalismo, luterana, luterano, luteranismo, anglicana, anglicano, anglicanismo, calvinismo, calvinista, reformada, presbiteriana, metodista, batista, baptista, pentecostal, pentecostalismo, adventista, protestant, protestants, protestantism, protestant christianity, evangelical, evangelicalism, lutheran, lutheranism, anglican, anglicanism, calvinism, calvinist, reformed, presbyterian, methodist, baptist, pentecostalism, adventist',
  orth: 'cristianismo ortodoxo, ortodoxa, ortodoxo, ortodoxos, ortodoxia, igreja ortodoxa, cristã ortodoxa, cristão ortodoxo, católica ortodoxa, orthodox, orthodoxy, orthodox christianity, orthodox christian, christian orthodox, eastern orthodox, oriental orthodox, orthodox church, greek orthodox, russian orthodox',
  chr: 'cristianismo, cristã, cristão, cristãos, cristandade, christianity, christian, christians',
  islam: 'islão, islã, islam, islamismo, islâmica, islâmico, muçulmana, muçulmano, muçulmanos, sunita, sunismo, islão sunita, xiita, xiismo, islão xiita, muslim, muslims, moslem, islamic, sunni, sunni islam, sunni muslim, shia, shiite, shiism, shia islam, shia muslim, ibadi',
  hindu: 'hinduísmo, hindu, hindus, hinduísta, hinduism',
  budd: 'budismo, budista, budistas, buddhism, buddhist, buddhists',
  jew: 'judaísmo, judaica, judaico, judeu, judia, judeus, judaism, jewish, jew, jews',
  shinto: 'xintoísmo, xintoísta, xintó, shintoísmo, shintoísta, shinto, shintoism, shintoist',
  tao: 'taoísmo, taoísta, daoísmo, daoísta, taoism, taoist, daoism, daoist',
  trad: 'religiões tradicionais, religião tradicional, tradicional, tradicionais, crenças tradicionais, religiões tradicionais africanas, religião popular, religiões populares, popular, populares, religião popular chinesa, religiões indígenas, animismo, animista, vodu, traditional religions, traditional religion, traditional, traditional beliefs, african traditional religion, folk religion, folk religions, folk, chinese folk religion, indigenous religion, indigenous beliefs, indigenous, animism, animist, voodoo, vodoun',
};
const relIndex = {};
for (const [r, words] of Object.entries(REL_WORDS)) for (const w of words.split(', ')) relIndex[normRaw(w)] = r;
for (const lang of ['en', 'pt']) for (const r of RELIGIONS) relIndex[normRaw(I18N[lang]['rel.' + r])] = r;
function relCode(word) { // a category, or null when it is not recognised (or is as close to two of them)
  const n = normRaw(word); if (!n) return null;
  if (relIndex[n]) return { r: relIndex[n], close: false };
  let best = null, bestD = 99, tie = false;
  for (const [w, r] of Object.entries(relIndex)) {
    const d = lev(n, w); if (d > tol(w)) continue;
    if (d < bestD) { best = r; bestD = d; tie = false; } else if (d === bestD && r !== best) tie = true;
  }
  return best && !tie ? { r: best, close: true } : null;
}
// All of them, in any order. branch: they said "Christianity" where the branch is known, so ask for it instead of marking a mistake
function judgeReligions(codes, c, { unknown = 0, close = false } = {}) {
  const want = c.rel.r, said = [...new Set(codes)];
  const missing = want.filter(r => !said.includes(r));
  const generic = said.includes('chr') && !want.includes('chr') && want.some(r => BRANCHES.includes(r));
  if (generic && missing.some(r => BRANCHES.includes(r))) return { branch: true };
  const extra = said.filter(r => !want.includes(r) && !(generic && r === 'chr'));
  return { ok: !missing.length && !extra.length && !unknown, close, missing, extra, right: want.length - missing.length };
}
function readReligions(value, c) {
  const words = value.split(/[,;/+&\n]|\s(?:e|and)\s/i).map(w => w.trim()).filter(w => normRaw(w));
  if (!words.length) return null;
  const hits = words.map(relCode);
  return judgeReligions(hits.filter(Boolean).map(h => h.r), c, { unknown: hits.filter(h => !h).length, close: hits.some(h => h && h.close) });
}
const relBranchText = () => esc(t('rel.branch'));
const relWhy = v => [v.missing.length ? t('rel.missing', { x: relList(v.missing) }) : '', v.extra.length ? t('rel.extra', { x: relList(v.extra) }) : ''].filter(Boolean).map(esc).join(' ');
const relAsk = c => t('rel.ask', { n: c.rel.r.length });
const relPlaceholder = c => t('ph.rel', { n: c.rel.r.length });
// Shown with the answer: the largest branch of Islam, a note where most people have no religion, and what the figures are
function relInfo(c) {
  const { r, y, i, n, ny } = c.rel, out = [];
  if (i && r.includes('islam')) out.push(t('rel.' + i));
  if (n) out.push(t('rel.none', { p: n.toLocaleString(locale()) + '%' + (ny ? ` (${ny})` : '') }));
  out.push(y ? t('rel.year', { y }) : t('rel.noYear'));
  return `<span class="relinfo">${out.map(esc).join(' ')}</span>`;
}
const relRow = c => `<dt>${esc(t('kv.rel', { n: c.rel.r.length }))}</dt><dd>${esc(relStr(c))}<div class="muted small">${relInfo(c)}</div></dd>`;
const relFact = c => `<div class="c relfact">${esc(t('kv.rel', { n: c.rel.r.length }))}: <b>${esc(relStr(c))}</b><br>${relInfo(c)}</div>`;

// The list of categories with a confirm button. onDone(codes) returns true when it accepted the answer (false: the question stays open)
function relPicker(box, c, onDone) {
  const n = c.rel.r.length; let picked = [];
  box.innerHTML = `<div class="choices relopts" id="relChoices" role="group" aria-label="${esc(t('aria.rel'))}">${RELIGIONS.map(r => `<button type="button" class="choice" data-r="${r}" aria-pressed="false">${esc(relName(r))}</button>`).join('')}</div>
    <div class="relok"><button type="button" class="btn primary" id="relOk" disabled>${esc(t('btn.confirm'))}</button><span class="muted small" id="relCount" role="status"></span></div>`;
  const btns = [...box.querySelectorAll('[data-r]')], ok = $('#relOk', box);
  const draw = () => {
    for (const b of btns) b.setAttribute('aria-pressed', String(picked.includes(b.dataset.r)));
    ok.disabled = !picked.length; $('#relCount', box).textContent = t('rel.count', { k: picked.length, n });
  };
  draw();
  $('#relChoices', box).onclick = e => {
    const r = e.target.closest('[data-r]')?.dataset.r; if (!r) return;
    picked = picked.includes(r) ? picked.filter(x => x !== r) : [...picked, r].slice(-n); // one too many replaces the first choice
    draw();
  };
  ok.onclick = () => {
    if (!onDone(picked)) return;
    for (const b of btns) { const r = b.dataset.r; b.disabled = true; if (c.rel.r.includes(r)) b.classList.add('right'); else if (picked.includes(r)) b.classList.add('wrong'); }
    ok.parentElement.remove();
  };
}

/* the switch, in Practice and in Progress */
const relSwitch = () => `<div class="relbox"><label class="switch"><input type="checkbox" id="relChk" ${P.religion ? 'checked' : ''}><span class="knob knob-blue"></span>${esc(t('exp.title'))}</label><p class="muted small">${esc(t(P.religion ? 'exp.on' : 'exp.off'))}</p></div>`;
function bindRelSwitch() {
  $('#relChk').onchange = e => {
    setPref('religion', e.target.checked);
    if (!P.religion) { // nothing may keep pointing at what is now hidden; the progress itself is not touched
      if (P.subject === 'rel') setPref('subject', P_DEFAULT.subject);
      if (P.progSkill === 'rel') setPref('progSkill', P_DEFAULT.progSkill);
    }
    render(); $('#relChk').focus({ preventScroll: true });
  };
}
