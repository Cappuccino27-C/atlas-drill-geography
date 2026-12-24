const fs = require('fs');
const d3 = require('d3-geo');
const topojson = require('topojson-client');
const all = require('world-countries');
const topo = require('world-atlas/countries-50m.json');

const EXTRA = ['PS', 'XK', 'TW'];
const sel = all.filter(c => c.unMember || EXTRA.includes(c.cca2));

// Region buckets used in the app
function region(c) {
  if (c.region === 'Americas') {
    if (c.subregion === 'South America') return 'South America';
    return 'North & Central America';
  }
  return c.region; // Africa, Asia, Europe, Oceania
}

const capOverride = {
  BO: ['Sucre', 'La Paz'],
  LK: ['Sri Jayawardenepura Kotte', 'Colombo'],
  SZ: ['Mbabane', 'Lobamba'],
  MN: ['Ulaanbaatar'],
  ZA: ['Pretoria', 'Cape Town', 'Bloemfontein'],
  KI: ['South Tarawa'],
  IS: ['Reykjavík'],
  GD: ["St. George's"],
  SM: ['San Marino'],
  PS: ['Ramallah', 'East Jerusalem'],
  US: ['Washington, D.C.'],
  MY: ['Kuala Lumpur'],
};
// Extra accepted spellings (not shown)
const capAlias = {
  UA: ['Kiev'], MN: ['Ulan Bator'], US: ['Washington', 'Washington DC'], KI: ['Tarawa'],
  AG: ["St. John's", 'St Johns'], GD: ["Saint George's"], SM: ['City of San Marino'],
  VC: [], KN: [], MV: ['Male'], MM: ['Nay Pyi Taw', 'Naypyitaw', 'Nay Pyi Daw'],
  TL: ['Dili'], CV: ['Praia'], KZ: ['Nur-Sultan'], IN: ['Delhi'], PW: ['Melekeok'],
  TO: ['Nukualofa'], YE: ['Sanaa', 'Sana'], TD: ['Ndjamena'], CZ: ['Praha'],
  PT: ['Lisboa'], VA: ['Vatican'], SG: ['Singapore City'], LU: ['Luxembourg City'],
  MC: ['Monaco-Ville'], DJ: ['Djibouti City'], KW: ['Kuwait'], PA: ['Panama'],
  GT: ['Guatemala'], MX: ['Ciudad de Mexico'], TT: ['Port-of-Spain'], CI: [],
  PS: ['Jerusalem'], BI: ['Gitega'], LK: ['Kotte'], FM: [], GW: [], BN: ['Bandar Seri Begawan'],
};

const capPt = {"PT": ["Lisboa"], "GB": ["Londres"], "CN": ["Pequim"], "RU": ["Moscovo", "Moscou"], "PL": ["Varsóvia"], "BE": ["Bruxelas"], "DK": ["Copenhaga", "Copenhague"], "SE": ["Estocolmo"], "GR": ["Atenas"], "CH": ["Berna"], "AT": ["Viena"], "CZ": ["Praga"], "RO": ["Bucareste"], "RS": ["Belgrado"], "HU": ["Budapeste"], "NL": ["Amesterdão", "Amsterdã"], "DE": ["Berlim"], "IE": ["Dublim"], "FI": ["Helsínquia", "Helsinque"], "IS": ["Reiquiavique"], "EE": ["Talim"], "LT": ["Vílnius"], "UA": ["Kiev", "Quieve"], "MD": ["Quixinau"], "BG": ["Sófia"], "MK": ["Escópia"], "HR": ["Zagrebe"], "SI": ["Liubliana"], "CY": ["Nicósia"], "MT": ["Valeta"], "AD": ["Andorra-a-Velha"], "SM": ["São Marinho"], "LU": ["Luxemburgo"], "VA": ["Cidade do Vaticano"], "TR": ["Ancara"], "JP": ["Tóquio"], "KR": ["Seul"], "KP": ["Pyongyang", "Pionguiangue"], "TW": ["Taipé"], "VN": ["Hanói"], "TH": ["Banguecoque"], "IN": ["Nova Deli", "Nova Délhi"], "PK": ["Islamabade"], "AF": ["Cabul"], "IR": ["Teerão", "Teerã"], "IQ": ["Bagdade", "Bagdá"], "SY": ["Damasco"], "LB": ["Beirute"], "JO": ["Amã"], "SA": ["Riade"], "QA": ["Doa"], "AE": ["Abu Dabi"], "OM": ["Mascate"], "YE": ["Saná"], "IL": ["Jerusalém"], "PS": ["Ramala"], "EG": ["Cairo", "O Cairo"], "DZ": ["Argel"], "TN": ["Tunes"], "LY": ["Trípoli"], "SD": ["Cartum"], "ET": ["Adis Abeba"], "KE": ["Nairóbi"], "UG": ["Campala"], "RW": ["Quigali"], "ZM": ["Lusaca"], "ZA": ["Pretória", "Cidade do Cabo"], "NA": ["Vinduque"], "MU": ["Porto Luís"], "SC": ["Vitória"], "SN": ["Dacar"], "ML": ["Bamaco"], "BF": ["Uagadugu"], "NE": ["Niamei"], "GN": ["Conacri"], "LR": ["Monróvia"], "MR": ["Nuaquechote"], "TD": ["Jamena", "N'Djamena"], "CD": ["Quinxassa"], "SO": ["Mogadíscio"], "DJ": ["Jibuti"], "CM": ["Iaundé"], "BJ": ["Porto Novo"], "MX": ["Cidade do México"], "CA": ["Otava"], "US": ["Washington"], "DO": ["São Domingos"], "HT": ["Porto Príncipe"], "PY": ["Assunção"], "UY": ["Montevidéu", "Montevideu"], "GT": ["Cidade da Guatemala"], "SV": ["São Salvador"], "NI": ["Manágua"], "CR": ["São José"], "PA": ["Cidade do Panamá"], "AU": ["Camberra"], "PG": ["Porto Moresby"], "KZ": ["Astana"], "UZ": ["Tasquente"], "KG": ["Bisqueque"], "TJ": ["Duchambé"], "TM": ["Asgabate"], "MN": ["Ulã Bator"], "NP": ["Catmandu"], "BT": ["Timbu"], "BD": ["Daca"], "MV": ["Malé"], "MM": ["Naipidó"], "LA": ["Vienciana"], "KH": ["Pnom Pene"], "SG": ["Singapura"], "ID": ["Jacarta"], "TL": ["Díli"], "GE": ["Tbilíssi", "Tbilissi"], "AM": ["Erevã", "Ierevan"], "AZ": ["Bacu"], "CU": ["Havana"], "KW": ["Cidade do Kuwait"], "BH": ["Manama"], "LS": ["Maseru"], "GW": ["Bissau"], "ST": ["São Tomé"], "CV": ["Praia"], "SS": ["Juba"], "TZ": ["Dodoma"], "MZ": ["Maputo"], "AO": ["Luanda"], "KN": ["Basseterre"], "AG": ["São João"], "LC": ["Castries"], "GD": ["São Jorge"], "VC": ["Kingstown"], "TT": ["Porto de Espanha"], "BS": ["Nassau"], "JM": ["Kingston"], "WS": ["Ápia"], "KI": ["Taraua"]};
const nameOverride = {
  CI: "Côte d'Ivoire", CD: 'DR Congo', CG: 'Republic of the Congo', MK: 'North Macedonia',
  TR: 'Türkiye', CZ: 'Czechia', VA: 'Vatican City', FM: 'Micronesia', ST: 'São Tomé and Príncipe',
  CV: 'Cabo Verde', SZ: 'Eswatini', MM: 'Myanmar', TL: 'Timor-Leste', PS: 'Palestine',
};
const nameAlias = {
  CI: ['Ivory Coast', "Cote d'Ivoire"],
  CD: ['Democratic Republic of the Congo', 'DRC', 'Congo-Kinshasa', 'Congo Kinshasa', 'Democratic Republic of Congo', 'DR Congo'],
  CG: ['Congo', 'Congo-Brazzaville', 'Congo Brazzaville', 'Republic of Congo', 'Congo Republic'],
  MK: ['Macedonia'], TR: ['Turkey', 'Turkiye'], CZ: ['Czech Republic'], VA: ['Vatican', 'Holy See'],
  FM: ['Federated States of Micronesia'], ST: ['Sao Tome', 'Sao Tome and Principe'],
  CV: ['Cape Verde'], SZ: ['Swaziland'], MM: ['Burma'], TL: ['East Timor'],
  US: ['USA', 'United States of America', 'America', 'US'], GB: ['UK', 'Britain', 'Great Britain', 'England'],
  AE: ['UAE', 'Emirates'], KR: ['Korea', 'Republic of Korea'], KP: ['DPRK'],
  RU: ['Russian Federation'], LA: ["Lao PDR"], GM: ['The Gambia'], BS: ['The Bahamas'],
  KN: ['St Kitts and Nevis', 'Saint Kitts', 'St Kitts'], LC: ['St Lucia'],
  VC: ['St Vincent and the Grenadines', 'Saint Vincent', 'St Vincent'],
  BA: ['Bosnia', 'Bosnia-Herzegovina'], TT: ['Trinidad'], AG: ['Antigua'], PG: ['PNG'],
  CF: ['CAR'], PS: ['State of Palestine', 'Palestinian Territories'], TW: ['Republic of China'],
  VN: ['Viet Nam'], BN: ['Brunei Darussalam'], SY: ['Syrian Arab Republic'], IR: ['Persia'],
  NL: ['Holland', 'The Netherlands'], PH: ['The Philippines'], MV: ['The Maldives'],
  SB: ['Solomons'], MH: ['Marshalls'], GQ: ['Eq Guinea'], XK: ['Kosova'], KG: ['Kyrgyz Republic', 'Kirghizia'],
  MD: ['Republic of Moldova'], TZ: ['United Republic of Tanzania'], BO: [], VE: [], DO: ['DR'],
};

// ---- geometry
const fc = topojson.feature(topo, topo.objects.countries);
const extraIdByName = { 'Kosovo': '-XK', 'Somaliland': '706', 'N. Cyprus': '196' };
const byNum = {};
for (const f of fc.features) {
  let id = f.id;
  if (!id) id = extraIdByName[f.properties.name];
  if (!id) continue;
  (byNum[id] = byNum[id] || []).push(f);
}
const W = 1000, H = 520;
const land = fc.features.filter(f => f.id !== '010');
const proj = d3.geoNaturalEarth1().rotate([-11, 0]).fitExtent([[8, 8], [W - 8, H - 8]], { type: 'FeatureCollection', features: land });
const path = d3.geoPath(proj);

function roundPath(d) {
  return d.replace(/-?\d+\.\d+/g, m => (Math.round(parseFloat(m) * 10) / 10).toString());
}

function largestPolyBBox(feats) {
  let best = null, bestA = -1;
  for (const f of feats) {
    const g = f.geometry;
    const polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
    for (const p of polys) {
      const pf = { type: 'Feature', geometry: { type: 'Polygon', coordinates: p } };
      const a = path.area(pf);
      if (a > bestA) { bestA = a; best = path.bounds(pf); }
    }
  }
  return best;
}

// dominant religions (religions.json, prepared from the archived CIA World Factbook; no network access here)
const religions = JSON.parse(fs.readFileSync('religions.json', 'utf8')).countries;
function religionOf(code) { // r: categories, y: year, i: sunni/shia, n: % with no religion when it is the largest group, ny: its year if different
  const x = religions[code];
  if (!x || !x.religions.length || x.religions.length > 3) throw new Error('religions.json: no valid answer for ' + code);
  return { r: x.religions, y: x.year || undefined, i: x.islam, n: x.noReligion, ny: x.noReligionYear };
}

// population of each country (populations.json, prepared from the UN World Population Prospects 2024; no network access here)
const populations = JSON.parse(fs.readFileSync('populations.json', 'utf8'));
function populationOf(code) {
  const n = populations.countries[code];
  if (!Number.isInteger(n) || n < 1) throw new Error('populations.json: no valid value for ' + code);
  return n;
}

const flagDir = 'node_modules/country-flag-icons/3x2/';
const out = [];
for (const c of sel) {
  const code = c.cca2;
  const num = code === 'XK' ? '-XK' : c.ccn3;
  const feats = byNum[num] || [];
  // Somaliland & N.Cyprus merged by id mapping above
  let d = '';
  let bbox = null;
  if (feats.length) {
    d = feats.map(f => roundPath(path(f) || '')).join('');
    bbox = largestPolyBBox(feats);
  }
  const area = c.area;
  const [lat, lng] = c.latlng;
  let marker = null;
  const pt = proj([lng, lat]);
  if (!d || area < 12000) {
    // center marker on the path's largest polygon if present, else latlng
    if (bbox && area > 300) marker = [(bbox[0][0] + bbox[1][0]) / 2, (bbox[0][1] + bbox[1][1]) / 2];
    else marker = pt;
    marker = marker.map(v => Math.round(v * 10) / 10);
  }
  if (!bbox) bbox = [[pt[0] - 2, pt[1] - 2], [pt[0] + 2, pt[1] + 2]];
  const name = nameOverride[code] || c.name.common;
  const por = (c.translations && c.translations.por) || {};
  const aliases = new Set([name, c.name.common, c.name.official, ...(nameAlias[code] || []), por.common, por.official].filter(Boolean));
  for (const a of c.altSpellings) if (a.length > 3 && !/\d/.test(a)) aliases.add(a);
  // avoid collisions: remove aliases equal to another country's primary names later
  const caps = capOverride[code] || c.capital;
  // Portuguese capital names shown in PT mode: the first (European) form of capPt when it maps cleanly onto the capitals; otherwise the original names.
  const ptCaps = capPt[code];
  const capsPt = ptCaps && caps.length === 1 ? [ptCaps[0]] : ptCaps && ptCaps.length === caps.length ? ptCaps : caps;
  const flag = fs.readFileSync(flagDir + code + '.svg', 'utf8');
  out.push({
    code, name, region: region(c), sub: c.subregion,
    aliases: [...aliases], caps, capsPt, capAliases: [...(capAlias[code] || []), ...(capPt[code] || [])], namePt: por.common || name, rel: religionOf(code), pop: populationOf(code),
    d, marker, bbox: bbox.flat().map(v => Math.round(v * 10) / 10),
    flag: 'data:image/svg+xml,' + encodeURIComponent(flag.replace(/\s+/g, ' ').trim()),
  });
}

// collision cleanup: an alias that normalizes to another country's name/alias gets dropped from the one where it isn't the primary
const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/^the\s+/, '').replace(/\bsaint\b/g, 'st').replace(/[^a-z0-9]/g, '');
const owner = {};
for (const c of out) owner[norm(c.name)] = c.code;
for (const c of out) {
  c.aliases = c.aliases.filter(a => { const n = norm(a); return n.length>1 && (!owner[n] || owner[n] === c.code); });
}
const seen = {};
for (const c of out) for (const a of c.aliases) { const n = norm(a); if (seen[n] && seen[n] !== c.code) console.log('DUP', a, seen[n], c.code); seen[n] = c.code; }

// background (non-country) land: territories etc. drawn inert
const used = new Set(out.map(c => c.code === 'XK' ? '-XK' : sel.find(s => s.cca2 === c.code).ccn3));
const bg = land.filter(f => { const id = f.id || extraIdByName[f.properties.name]; return !id || !used.has(id); })
  .map(f => roundPath(path(f) || '')).join('');

const regionBoxes = {};
for (const c of out) {
  const b = c.bbox; const r = regionBoxes[c.region] || [1e9, 1e9, -1e9, -1e9];
  if (c.code === 'RU') continue;
  regionBoxes[c.region] = [Math.min(r[0], b[0]), Math.min(r[1], b[1]), Math.max(r[2], b[2]), Math.max(r[3], b[3])];
}
function lonlatBox(x0, y0, x1, y1) { const pts = []; for (let x = x0; x <= x1; x += 2) for (let y = y0; y <= y1; y += 2) pts.push(proj([x, y])); const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)].map(v => Math.round(v)); }
regionBoxes.Europe = lonlatBox(-24, 35, 44, 70);
regionBoxes.World = [0, 0, W, H];
regionBoxes.Oceania = lonlatBox(110, -48, 190, 12);

// land neighbours from shared borders in the topology
const geoms = topo.objects.countries.geometries;
const numToCode = {}; for (const c of sel) numToCode[c.ccn3] = c.cca2;
const nameToCode = { 'Kosovo': 'XK', 'Somaliland': 'SO', 'N. Cyprus': 'CY' };
const gCode = geoms.map(g => g.id ? numToCode[g.id] : nameToCode[g.properties.name]);
const nbIdx = topojson.neighbors(geoms);
const nbs = {};
nbIdx.forEach((list, i) => { const a = gCode[i]; if (!a) return; for (const j of list) { const b = gCode[j]; if (b && b !== a) (nbs[a] = nbs[a] || new Set()).add(b); } });
for (const c of out) c.nb = [...(nbs[c.code] || [])].sort();
const data = { W, H, countries: out, bg, regionBoxes, popYear: populations.year };
fs.writeFileSync('data.json', JSON.stringify(data));
console.log(out.length, 'countries', (fs.statSync('data.json').size / 1e6).toFixed(2), 'MB');
console.log('no path:', out.filter(c => !c.d).map(c => c.code));
console.log('markers:', out.filter(c => c.marker).length);
console.log('regions', Object.entries(out.reduce((a, c) => (a[c.region] = (a[c.region] || 0) + 1, a), {})));
