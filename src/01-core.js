import { select } from 'd3-selection';
import { zoom, zoomIdentity } from 'd3-zoom';
import 'd3-transition';

const DATA = JSON.parse(document.getElementById('geodata').textContent);
const { W, H } = DATA;
const ALL = DATA.countries;
const BY = Object.fromEntries(ALL.map(c => [c.code, c]));
const CONTINENTS = ['World', 'Africa', 'Asia', 'Europe', 'North & Central America', 'South America', 'Oceania'];
const SKILLS = ['map', 'flag', 'cap'];
const skillLabel = s => t('skill.' + s);
// names shown to the learner follow the interface language (answers are accepted in both)
const cn = c => (LANG === 'pt' && c.namePt) || c.name;
const capList = c => (LANG === 'pt' && c.capsPt) || c.caps;
const cap0 = c => capList(c)[0];
const capStr = c => capList(c).join(' / ');
const altName = c => (LANG === 'pt' ? { label: t('kv.english'), v: c.name } : { label: t('kv.portuguese'), v: c.namePt });
const DAY = 864e5;
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const fmtTime = ms => { const s = Math.floor(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const dayKey = (t = Date.now()) => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const endOfToday = () => { const d = new Date(); d.setHours(23, 59, 59, 999); return d.getTime(); };
function inDays(when) {
  const ms = when - Date.now();
  if (ms <= 0) return t('when.now');
  if (ms < 3600e3) return t('when.min', { n: Math.max(1, Math.round(ms / 60e3)) });
  if (ms < DAY) return t('when.h', { n: Math.round(ms / 3600e3) });
  const d = Math.round(ms / DAY); return d === 1 ? t('when.tomorrow') : t('when.days', { n: d });
}

/* ---------- learning path: small groups of neighbours ---------- */
const GROUPS = [
  { id: 'weu', codes: 'PT ES FR BE NL LU DE CH AT LI MC AD' },
  { id: 'neu', codes: 'GB IE IS NO SE DK FI EE LV LT' },
  { id: 'ceu', codes: 'IT SM VA MT GR CY PL CZ SK HU SI' },
  { id: 'eeu', codes: 'HR BA RS ME XK AL MK BG RO MD UA BY RU' },
  { id: 'nam', codes: 'CA US MX GT BZ SV HN NI CR PA' },
  { id: 'car', codes: 'CU JM HT DO BS TT BB AG DM GD KN LC VC' },
  { id: 'sam', codes: 'BR AR CL CO PE VE EC BO PY UY GY SR' },
  { id: 'mde', codes: 'TR SY LB IL PS JO IQ SA KW BH QA AE OM YE' },
  { id: 'cas', codes: 'GE AM AZ IR AF KZ UZ TM KG TJ' },
  { id: 'sea', codes: 'IN PK BD NP BT LK MV CN MN KP KR JP TW' },
  { id: 'sas', codes: 'MM TH LA KH VN MY SG BN ID PH TL' },
  { id: 'naf', codes: 'MA DZ TN LY EG SD MR ML NE TD' },
  { id: 'waf', codes: 'SN GM GW GN SL LR CI GH TG BJ NG BF CV' },
  { id: 'caf', codes: 'CM CF GQ GA CG CD AO ST SS' },
  { id: 'eaf', codes: 'ER ET DJ SO KE UG RW BI TZ' },
  { id: 'saf', codes: 'ZM MW MZ ZW BW NA ZA LS SZ MG KM MU SC' },
  { id: 'oce', codes: 'AU NZ PG FJ SB VU FM PW MH NR KI TV WS TO' },
];
const GROUP_OF = {};
for (const g of GROUPS) { g.codes = g.codes.split(' '); for (const c of g.codes) GROUP_OF[c] = g.id; }
const GROUP_BY = Object.fromEntries(GROUPS.map(g => [g.id, g]));
const inRegion = (c, r) => r === 'World' || c.region === r || (r.startsWith('g:') && GROUP_OF[c.code] === r.slice(2));
const pool = r => ALL.filter(c => inRegion(c, r));
const gname = g => t('group.' + g.id);
const regionLabel = r => r.startsWith('g:') ? gname(GROUP_BY[r.slice(2)]) : t('cont.' + r);
function regionSelect(id, value) {
  const opt = r => `<option ${r === value ? 'selected' : ''} value="${esc(r)}">${esc(regionLabel(r))} (${pool(r).length})</option>`;
  return `<select class="sel" id="${id}"><optgroup label="${esc(t('opt.continents'))}">${CONTINENTS.map(opt).join('')}</optgroup><optgroup label="${esc(t('opt.groups'))}">${GROUPS.map(g => opt('g:' + g.id)).join('')}</optgroup></select>`;
}
const boxCache = {};
function regionBox(r) {
  if (DATA.regionBoxes[r]) return DATA.regionBoxes[r];
  if (boxCache[r]) return boxCache[r];
  let b = [1e9, 1e9, -1e9, -1e9];
  for (const c of pool(r)) { if (c.code === 'RU') continue; b = [Math.min(b[0], c.bbox[0]), Math.min(b[1], c.bbox[1]), Math.max(b[2], c.bbox[2]), Math.max(b[3], c.bbox[3])]; }
  if (r === 'g:oce') b = DATA.regionBoxes.Oceania;
  if (r === 'g:eeu') b = [Math.min(b[0], 470), b[1], Math.max(b[2], 600), b[3]];
  const pad = 12; return (boxCache[r] = [b[0] - pad, b[1] - pad, b[2] + pad, b[3] + pad]);
}

/* ---------- the usual traps ---------- */
const CAP_TRAPS = {
  AU: ['Sydney', 'Melbourne'], CA: ['Toronto', 'Montreal', 'Vancouver'], TR: ['Istanbul'], CH: ['Zurich', 'Geneva'],
  BR: ['Rio de Janeiro', 'São Paulo', 'Rio'], NG: ['Lagos'], NZ: ['Auckland'], MA: ['Casablanca', 'Marrakesh'], PK: ['Karachi', 'Lahore'],
  KZ: ['Almaty'], MM: ['Yangon', 'Rangoon'], CI: ['Abidjan'], TZ: ['Dar es Salaam'], US: ['New York'], IN: ['Mumbai', 'Bombay'],
  CN: ['Shanghai', 'Hong Kong'], AE: ['Dubai'], EC: ['Guayaquil'], CM: ['Douala'], BJ: ['Cotonou'], BZ: ['Belize City'],
  VN: ['Ho Chi Minh City', 'Saigon'], SA: ['Jeddah', 'Mecca'], IL: ['Tel Aviv'], ZA: ['Johannesburg', 'Durban'], ES: ['Barcelona'],
  RU: ['St Petersburg', 'Saint Petersburg'], SY: ['Aleppo'], LY: ['Benghazi'], BI: ['Bujumbura'], KE: ['Mombasa'], UG: ['Entebbe'],
  PW: ['Koror'], NL: ['The Hague', 'Den Haag', 'Rotterdam'], PT: ['Porto'], IT: ['Milan'], BO: ['Santa Cruz'], TW: ['Kaohsiung'],
  PH: ['Quezon City', 'Cebu'], GM: ['Serekunda'], MW: ['Blantyre'], NP: ['Pokhara'], SL: ['Bo'], KR: ['Busan'], GQ: ['Bata'],
};
const trapNote = code => (hasT('trap.' + code) ? t('trap.' + code) : '');
const trapIndex = {};
for (const [code, list] of Object.entries(CAP_TRAPS)) for (const city of list) trapIndex[normRaw(city)] = code;
const FLAG_PAIRS = [['TD', 'RO'], ['ID', 'MC'], ['PL', 'MC'], ['IE', 'CI'], ['SK', 'SI'], ['RU', 'SI'], ['NZ', 'AU'], ['NO', 'IS'], ['NL', 'LU'], ['SN', 'ML'], ['GN', 'ML'], ['CO', 'EC'], ['CO', 'VE'], ['HT', 'LI'], ['QA', 'BH'], ['SV', 'NI'], ['HN', 'NI'], ['NE', 'IN'], ['BE', 'DE'], ['HU', 'BG'], ['KW', 'AE'], ['SY', 'EG'], ['YE', 'EG'], ['LR', 'MY'], ['JO', 'PS'], ['AT', 'LV'], ['CM', 'SN'], ['FR', 'NL'], ['IT', 'IE'], ['DM', 'GD']];

const flagTip = (a, b) => { const k = 'tip.' + [a, b].sort().join('-'); return hasT(k) ? t(k) : ''; };

/* ---------- text matching ---------- */
function normRaw(s) {
  return String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/^(the|o|a)\s+/, '').replace(/\bsaint\b/g, 'st').replace(/\bsaint-/g, 'st').replace(/[^a-z0-9]/g, '');
}
const norm = normRaw;
const nameIndex = {};
for (const c of ALL) { c._names = [...new Set(c.aliases.map(norm).filter(Boolean))]; for (const n of c._names) nameIndex[n] = c.code; }
const capIndex = {};
for (const c of ALL) { c._caps = [...new Set([...c.caps, ...c.capAliases].map(norm).filter(Boolean))]; for (const n of c._caps) if (!capIndex[n]) capIndex[n] = c.code; }
function lev(a, b) { // Damerau (optimal string alignment): a swapped pair of letters counts as one typo
  if (Math.abs(a.length - b.length) > 3) return 9;
  const m = a.length, n = b.length; const d = [];
  for (let i = 0; i <= m; i++) d[i] = [i];
  for (let j = 0; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) {
    const cost = a[i - 1] === b[j - 1] ? 0 : 1;
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[m][n];
}
const tol = n => n.length <= 4 ? 0 : n.length <= 8 ? 1 : 2;
function judge(input, targets, index, code) {
  const n = norm(input); if (!n) return null;
  if (targets.includes(n)) return 'exact';
  if (index[n] && index[n] !== code) return 'wrong';
  if (targets.some(t => lev(n, t) <= tol(t))) return 'close';
  return 'wrong';
}
// Recognise a typed country anywhere in a pool (exact alias, or one clear closest typo match)
function findCountry(input, codes) {
  const n = norm(input); if (!n) return null;
  if (nameIndex[n]) return { code: nameIndex[n], close: false };
  let best = null, bestD = 99, tie = false;
  for (const code of codes) for (const t of BY[code]._names) {
    const d = lev(n, t); if (d > tol(t)) continue;
    if (d < bestD) { best = code; bestD = d; tie = false; } else if (d === bestD && best !== code) tie = true;
  }
  return best && !tie ? { code: best, close: true } : null;
}
// Explain a wrong capital: another country's capital, a famous non-capital city, or nothing
function capitalMistake(value, c) {
  const n = norm(value);
  const other = capIndex[n];
  if (other && other !== c.code) return { other, text: t('mist.capOf', { v: esc(value), c: esc(cn(BY[other])) }) };
  const trap = trapIndex[n];
  if (trap === c.code) return { trap: value, text: trapNote(c.code) || t('mist.bigCity', { v: esc(value), c: esc(cn(c)) }) };
  if (trap) return { trap: value, text: t('mist.cityIn', { v: esc(value), c: esc(cn(BY[trap])) }) };
  return null;
}
function neighboursText(c, limit = 6) {
  if (!c.nb.length) return t('nb.island', { sub: t('sub.' + c.sub) });
  const nb = c.code === 'FR' ? c.nb.filter(x => x !== 'BR' && x !== 'SR') : c.nb;
  const list = nb.slice(0, limit).map(x => cn(BY[x]));
  return t('nb.borders') + ' ' + list.join(', ') + (nb.length > limit ? ' ' + t('nb.more', { n: nb.length - limit }) : '') + (c.code === 'FR' ? ' ' + t('nb.fr') : '');
}
function distractors(c, n, key) {
  const pl = ALL.filter(x => x.code !== c.code && (!key || x[key]));
  const pairs = FLAG_PAIRS.filter(p => p.includes(c.code)).map(p => BY[p[0] === c.code ? p[1] : p[0]]);
  const nb = shuffle(c.nb.map(x => BY[x]));
  const same = shuffle(pl.filter(x => x.sub === c.sub)), reg = shuffle(pl.filter(x => x.region === c.region && x.sub !== c.sub)), rest = shuffle(pl);
  const out = [];
  for (const x of [...(key ? [] : pairs), ...nb.slice(0, 1), ...same.slice(0, 2), ...reg, ...same.slice(2), ...rest]) { if (out.length >= n) break; if (x && x.code !== c.code && !out.includes(x)) out.push(x); }
  return out;
}
