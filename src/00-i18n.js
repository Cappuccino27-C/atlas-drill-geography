/* ---------- interface languages: English and European Portuguese ----------
   The dictionaries live in 00-lang-*.js. t(key, params) looks the text up in the active language
   (falling back to English), fills {placeholders}, and uses key + '_1' when params.n === 1.
   Texts that contain markup are returned as-is: callers pass already-escaped values. */
const I18N = { en: {}, pt: {} };
let LANG = 'en';
const LOCALES = { en: 'en-GB', pt: 'pt-PT' };
const locale = () => LOCALES[LANG];
const hasT = k => Object.prototype.hasOwnProperty.call(I18N.en, k);
function t(key, p) {
  const pick = k => (I18N[LANG][k] !== undefined ? I18N[LANG][k] : I18N.en[k]);
  let s = p && p.n === 1 && pick(key + '_1') !== undefined ? pick(key + '_1') : pick(key);
  if (s === undefined) return key;
  if (p) s = s.replace(/\{(\w+)\}/g, (m, k) => (p[k] !== undefined ? p[k] : m));
  return s;
}
const detectLang = () => String(navigator.language || 'en').toLowerCase().startsWith('pt') ? 'pt' : 'en';
