/* ---------- app shell ---------- */
const view = $('#view');
let session = null; // the round in progress (any tab)
let timerInt = null;

function tabButtons() {
  document.querySelectorAll('#tabs .tab').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === P.tab)));
  const due = dueItems().length; const badge = $('#dueBadge');
  if (badge) { badge.textContent = due > 99 ? '99+' : String(due); badge.hidden = !due; }
}
$('#tabs').addEventListener('click', e => {
  const b = e.target.closest('.tab'); if (!b) return;
  endSession(true); clearDataMsg(); setPref('tab', b.dataset.tab); render(); window.scrollTo(0, 0);
});
const goMega = region => goTab('practice', { subject: 'mega', region });
function goTab(tab, patch = {}) { endSession(true); clearDataMsg(); for (const [k, v] of Object.entries(patch)) setPref(k, v); setPref('tab', tab); render(); window.scrollTo(0, 0); }

/* ---------- language ---------- */
function applyLang() {
  document.documentElement.lang = LANG === 'pt' ? 'pt-PT' : 'en';
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll('#langSw button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === LANG)));
  const meta = document.querySelector('meta[name="description"]'); if (meta) meta.setAttribute('content', t('meta.desc'));
  setSync(t('saved'));
}
function setLang(l) {
  if (l === LANG || !I18N[l]) return;
  setPref('lang', l); LANG = l;
  if (session && session.phase === 'run') endSession(true); // answers are already saved; the round restarts in the new language
  applyLang(); render();
}
$('#langSw').addEventListener('click', e => { const b = e.target.closest('button[data-lang]'); if (b) setLang(b.dataset.lang); });

function render() {
  tabButtons(); clearInterval(timerInt);
  document.body.classList.toggle('playing', !!session && session.phase === 'run'); // a round shows only the game and its exit
  const tab = P.tab;
  if (tab !== 'practice') moreOpen = false;
  if (tab === 'today') return session && session.tab === 'today' ? renderCardSession() : renderToday();
  if (tab === 'practice') return renderPractice();
  if (tab === 'explore') return renderExplore();
  if (tab === 'progress') return renderProgress();
  setPref('tab', 'today'); return renderToday();
}
function endSession(silent) { session = null; clearInterval(timerInt); if (!silent) render(); }
function startClock() { clearInterval(timerInt); timerInt = setInterval(() => { const c = $('#clock'); if (c && session && session.phase === 'run') c.textContent = fmtTime(Date.now() - session.t0); }, 1000); }
function note(html, cls) { const n = $('#note'); if (n) { n.className = 'note ' + (cls || ''); n.innerHTML = html; } }
function shake(inp) { if (!inp) return; inp.classList.remove('shake'); void inp.offsetWidth; inp.classList.add('shake'); inp.select(); }
const flagImg = (c, h = 16) => `<img class="fi" src="${c.flag}" alt="" style="height:${h}px">`;
function factBox(c, extra = '') {
  const alt = altName(c);
  return `<div class="fact"><img src="${c.flag}" alt=""><div><div class="n">${esc(cn(c))}${alt.v && norm(alt.v) !== norm(cn(c)) ? ` <span class="pt">· ${esc(alt.v)}</span>` : ''}</div><div class="c">${esc(t('fact.capital'))} <b>${esc(capStr(c))}</b> · ${esc(neighboursText(c, 4))}</div>${extra}</div></div>`;
}
function versusFlags(a, b) {
  const tip = flagTip(a.code, b.code);
  return `<div class="versus"><figure>${flagImg(a, 54)}<figcaption>${esc(cn(a))}</figcaption></figure><span>${esc(t('vs'))}</span><figure>${flagImg(b, 54)}<figcaption>${esc(cn(b))}</figcaption></figure></div>${tip ? `<p class="tip2">${esc(tip)}</p>` : ''}`;
}
function missChips(list, skill) {
  return `<div class="misslist">${list.map(code => { const c = BY[code]; return `<span class="miss"><img src="${c.flag}" alt="">${esc(cn(c))}${skill === 'cap' ? ` <small>· ${esc(cap0(c))}</small>` : skill === 'rel' ? ` <small>· ${esc(relStr(c))}</small>` : ''}</span>`; }).join('')}</div>`;
}
// Hints for recall modes: a country you haven't named yet, described by its neighbours, then its first letter, then its capital
function makeHint(poolCodes, done) {
  const left = poolCodes.filter(c => !done.has(c)); if (!left.length) return null;
  const touching = left.filter(c => BY[c].nb.some(n => done.has(n)));
  const pick = shuffle(touching.length ? touching : left)[0];
  return { code: pick, lvl: 1 };
}
function hintText(h, done) {
  const c = BY[h.code];
  const named = c.nb.filter(n => done.has(n)), others = c.nb.filter(n => !done.has(n));
  const nbList = [...named, ...others].slice(0, 3).map(n => cn(BY[n]));
  const name = cn(c);
  const parts = [c.nb.length ? t('hint.borders', { list: nbList.join(', '), more: c.nb.length > 3 ? ' ' + t('nb.more', { n: c.nb.length - 3 }) : '' }) : t('hint.island', { sub: t('sub.' + c.sub) })];
  if (h.lvl >= 2) parts.push(t('hint.starts', { x: esc(name[0]), n: name.replace(/[^A-Za-zÀ-ÿ]/g, '').length }));
  if (h.lvl >= 3) parts.push(t('hint.cap', { c: esc(cap0(c)) }));
  return parts.join(' ');
}
