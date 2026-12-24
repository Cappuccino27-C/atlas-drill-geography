
/* ---------- progress store with spaced repetition ----------
   Each skill of each country (map / flag / capital) is one item with an interval in days.
   Right when due: interval grows (1 → 2.5 → 6 → 16 → 39 days…). Right before it is due: nothing changes,
   so cramming the same item five times in a row does not fake mastery. Wrong: back to 0, due again in 10 min. */
const LS_KEY = 'atlas-drill-v1';
let store = { stats: {}, best: {}, prefs: {}, conf: {}, days: {}, intro: {} };
try { const raw = localStorage.getItem(LS_KEY); if (raw) store = Object.assign(store, JSON.parse(raw)); } catch (e) {}
for (const k of ['conf', 'days', 'intro', 'best', 'stats', 'prefs']) store[k] = store[k] || {};
function migrate() {
  for (const s of Object.values(store.stats)) {
    if (s.iv === undefined) { s.iv = [0, 1, 2, 4, 8, 16][Math.max(0, Math.min(5, s.b || 0))]; s.due = (s.t || Date.now()) + s.iv * DAY; s.lapses = 0; }
  }
}
migrate();
const stat = (skill, code) => store.stats[skill + ':' + code];
function level(skill, code) { // 0 unseen · 1 weak (missed last time) · 2 learning (<1 week) · 3 good (1–3 weeks) · 4 mastered (3+ weeks)
  const s = stat(skill, code); if (!s || !s.n) return 0;
  if (!s.iv) return 1; if (s.iv < 7) return 2; if (s.iv < 21) return 3; return 4;
}
const levelName = l => t('level.' + l);
const mastered = (skill, code) => level(skill, code) >= 3;
function record(skill, code, ok, opt = {}) {
  const key = skill + ':' + code; const prev = store.stats[key] ? { ...store.stats[key] } : null;
  const s = prev ? { ...prev } : { n: 0, k: 0, t: 0, iv: 0, due: 0, lapses: 0 };
  const now = Date.now(); s.n++; s.t = now;
  let confKey = null;
  if (ok) {
    s.k++;
    if (!s.iv) { s.iv = 1; s.due = now + DAY; }
    else if (now >= s.due - s.iv * DAY * 0.35) { s.iv = Math.min(365, Math.round(s.iv * ((s.lapses || 0) > 2 ? 2 : 2.5) * 10) / 10); s.due = now + s.iv * DAY; }
  } else {
    s.iv = 0; s.due = now + 10 * 60e3; s.lapses = (s.lapses || 0) + 1;
    if (opt.confused) { confKey = [key, String(opt.confused)]; const m = store.conf[key] = store.conf[key] || {}; m[opt.confused] = (m[opt.confused] || 0) + 1; }
  }
  store.stats[key] = s;
  const dk = dayKey(now); store.days[dk] = (store.days[dk] || 0) + 1;
  save();
  return { key, prev, confKey };
}
function undoRecord(r) {
  if (!r) return;
  if (r.prev) store.stats[r.key] = r.prev; else delete store.stats[r.key];
  if (r.confKey) { const m = store.conf[r.confKey[0]]; if (m && m[r.confKey[1]]) { m[r.confKey[1]]--; if (!m[r.confKey[1]]) delete m[r.confKey[1]]; } }
  save();
}
// Each expansion is one more skill ('rel', 'pop') and only counts while it is switched on. Its progress stays in the store either way.
// SKILLS (map, flag, cap) alone decide the state of a group and which group comes next.
const EXPANSIONS = [{ skill: 'rel', pref: 'religion' }, { skill: 'pop', pref: 'population' }];
const ALL_SKILLS = [...SKILLS, ...EXPANSIONS.map(x => x.skill)];
const activeExpansions = () => EXPANSIONS.filter(x => P[x.pref]).map(x => x.skill);
const activeSkills = () => [...SKILLS, ...activeExpansions()];
const activeStats = () => Object.entries(store.stats).filter(([k]) => activeSkills().includes(k.split(':')[0]));
function dueItems(limit = 999) {
  const now = Date.now(); const out = [];
  for (const [k, s] of activeStats()) { if (s.n && s.due <= now) { const [skill, code] = k.split(':'); if (BY[code]) out.push({ skill, code, s }); } }
  out.sort((a, b) => (a.s.iv ? 1 : 0) - (b.s.iv ? 1 : 0) || a.s.due - b.s.due);
  return out.slice(0, limit);
}
function dueLaterToday() { const now = Date.now(), end = endOfToday(); let n = 0; for (const [, s] of activeStats()) if (s.n && s.due > now && s.due <= end) n++; return n; }
function nextDue() { let t = Infinity; for (const [, s] of activeStats()) if (s.n && s.due < t) t = s.due; return t; }
function streak() {
  let n = 0; const d = new Date();
  if (!store.days[dayKey(d.getTime())]) d.setDate(d.getDate() - 1); // today not started yet doesn't break the streak
  while (store.days[dayKey(d.getTime())]) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
function groupStat(g) {
  let total = 0, learned = 0, seen = 0, known = 0;
  for (const code of g.codes) for (const sk of SKILLS) { total++; const l = level(sk, code); if (l) seen++; if (l >= 2) learned++; if (l >= 3) known++; }
  const intro = g.codes.filter(c => store.intro[c]).length;
  const status = known === total ? 'known' : learned === total ? 'learned' : (seen || intro) ? 'progress' : 'new';
  return { total, learned, seen, known, intro, status };
}
function skillStat(g, skill) { // same shape as groupStat, for the bar of an expansion
  const l = g.codes.map(c => level(skill, c)), at = n => l.filter(x => x >= n).length;
  return { total: l.length, seen: at(1), learned: at(2), known: at(3) };
}
const currentGroup = () => GROUPS.find(g => groupStat(g).status === 'new' || groupStat(g).status === 'progress') || GROUPS.find(g => groupStat(g).status !== 'known') || GROUPS[0];

function save() {
  store.updated = Date.now();
  try { localStorage.setItem(LS_KEY, JSON.stringify(store)); } catch (e) {}
}
const better = (a, b) => a.n > b.n || (a.n === b.n && a.ms < b.ms);
// Progress lives only in this browser (localStorage). Export / import is the backup and the way to move to another computer.
function setSync(txt) { const el = $('#syncState'); if (el) el.textContent = txt; }
const EXPORT_APP = 'atlas-drill';
const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
const isNum = v => typeof v === 'number' && isFinite(v);
function exportPayload() { return { app: EXPORT_APP, format: 1, exportedAt: new Date().toISOString(), store: JSON.parse(JSON.stringify(store)) }; }
// Checks the structure of an exported file; returns the clean state or null
function validateImport(data) {
  const st = data && data.app === EXPORT_APP && isObj(data.store) ? data.store : null;
  if (!st) return null;
  for (const k of ['stats', 'best', 'prefs', 'conf', 'days', 'intro']) if (st[k] !== undefined && !isObj(st[k])) return null;
  const out = { stats: {}, best: {}, prefs: {}, conf: {}, days: {}, intro: {} };
  for (const [k, v] of Object.entries(st.stats || {})) {
    const [skill, code] = k.split(':');
    if (!ALL_SKILLS.includes(skill) || !BY[code] || !isObj(v) || !isNum(v.n) || !isNum(v.k)) return null;
    for (const f of ['t', 'iv', 'due', 'lapses']) if (v[f] !== undefined && !isNum(v[f])) return null;
  }
  for (const [k, v] of Object.entries(st.days || {})) if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || !isNum(v)) return null;
  for (const [k, v] of Object.entries(st.intro || {})) if (!BY[k] || !isNum(v)) return null;
  for (const [k, m] of Object.entries(st.conf || {})) { if (!isObj(m)) return null; for (const n of Object.values(m)) if (!isNum(n)) return null; }
  for (const v of Object.values(st.best || {})) if (!isObj(v) || !isNum(v.n) || !isNum(v.ms)) return null;
  return Object.assign(out, JSON.parse(JSON.stringify(st)));
}
function replaceStore(next) {
  for (const k of Object.keys(store)) delete store[k];
  Object.assign(store, next);
  for (const k of ['conf', 'days', 'intro', 'best', 'stats', 'prefs']) store[k] = store[k] || {};
  migrate();
  loadPrefs();
  save();
}

/* ---------- preferences ---------- */
const P_DEFAULT = { tab: 'today', subject: 'map', region: 'Europe', mapMode: 'find', flagMode: 'f2c', capMode: 'c2cap', answer: 'type', extreme: false, size: 'all', progSkill: 'map', hideCaps: false, megaMap: false };
// P.religion, P.population (the expansions), P.popMode and P.megaPop are not listed here: missing means off or the default, so preferences saved without it stay as they are
const P = {};
const SUBJECTS = ['map', 'flags', 'caps']; // Practice also offers 'mega', which mixes them
const subjects = () => [...SUBJECTS, ...activeExpansions()]; // an expansion's subject has the name of its skill
function loadPrefs() {
  for (const k of Object.keys(P)) delete P[k];
  Object.assign(P, P_DEFAULT, store.prefs);
  if (!store.prefs.v2) { P.tab = 'today'; P.answer = 'type'; P.v2 = true; }
  // v1.0.0 had one tab per subject: open its equivalent in Practice
  if (SUBJECTS.includes(P.tab) || P.tab === 'mega') { P.subject = P.tab; P.tab = 'practice'; }
  if (!subjects().includes(P.subject) && P.subject !== 'mega') P.subject = P_DEFAULT.subject;
  if (!activeSkills().includes(P.progSkill)) P.progSkill = P_DEFAULT.progSkill;
  LANG = P.lang === 'pt' || P.lang === 'en' ? P.lang : detectLang(); // first visit: follow the browser language
}
loadPrefs();
function setPref(k, v) { P[k] = v; store.prefs = Object.assign({}, P); try { localStorage.setItem(LS_KEY, JSON.stringify(store)); } catch (e) {} }
