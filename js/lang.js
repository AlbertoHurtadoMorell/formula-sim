// The language of everything on the screen. The texts in the source are English; each other language is a list from the English sentence to its own (tools/lang/, built by tools/lang.mjs).
export const TONGUES = [['en', 'English'], ['es', 'Español'], ['de', 'Deutsch'], ['fr', 'Français'], ['pt', 'Português'], ['ar', 'العربية'], ['ja', '日本語'], ['zh', '中文']];
// The rules of the game are also tried out without a browser, where there is no page to speak of.
const doc = globalThis.document, nav = globalThis.navigator || {}, box = (() => { try { return globalThis.localStorage; } catch { return null; } })(), loc = globalThis.location || { search: '', hash: '' };
const has = k => TONGUES.some(q => q[0] === k), first = (doc && nav.languages?.length ? nav.languages : ['en']).map(l => l.toLowerCase().split('-')[0]).find(has) || 'en';
const kept = () => { const u = new URLSearchParams(loc.search).get('lang') || new URLSearchParams(loc.hash.slice(1)).get('l'); if (has(u)) return u; try { return JSON.parse(box?.getItem('volta.lang') ?? null); } catch { return null; } };
const said = kept();
/** What the player chose, or null for the language of the device. */
export const CHOSEN = has(said) ? said : null;
let L = CHOSEN || first, D = {}; if (L !== 'en') try { D = (await import(`./lang-${L}.js`)).default; } catch { L = 'en'; }
if (L === 'ar') { const m = s => '\u200F' + s; D = Object.fromEntries(Object.entries(D).map(([k, v]) => [k, typeof v === 'string' ? m(v) : v.map(m)])); }
export const LANG = L, RTL = L === 'ar';
if (doc) { doc.documentElement.lang = L === 'zh' ? 'zh-Hans' : L; doc.documentElement.classList.toggle('rtl', RTL); }
export function speak(k) { try { box.setItem('volta.lang', JSON.stringify(k)); } catch { /* private mode: it holds until the page closes */ } }

const keys = new WeakMap(), 
  // Arabic: a mark in front tells the browser that the line runs from right to left, and each value inside keeps its own direction.
  fill = (s, v) => s.replace(/\{(\d)\}/g, (_, i) => RTL ? `\u2068${v[i] ?? ''}\u2069` : v[i] ?? ''), rule = new Intl.PluralRules(L);
/** tr`You start ${x}.` or tr('Race'): the sentence in the player's language. A word with two meanings carries a note: 'Hard@tyre'. */
export function tr(s, ...v) { let k = s; if (typeof s !== 'string') { k = keys.get(s); if (k === undefined) { k = s.reduce((a, q, i) => a + `{${i - 1}}` + q); keys.set(s, k); } } const f = D[k] ?? k.replace(/@\w+$/, ''); return v.length ? fill(typeof f === 'string' ? f : f[f.length - 1], v) : f; }
/** A sentence that counts: many(3, '{0} lap', '{0} laps'). Arabic has five forms, the others two or one. */
const FORMS = L === 'ar' ? { one: 0, two: 1, few: 2, many: 3, other: 4, zero: 4 } : { one: 0 };
export function many(n, one, other, ...v) { const f = D[other]; return fill(f === undefined ? (n === 1 ? one : other) : typeof f === 'string' ? f : f[Math.min(f.length - 1, FORMS[rule.select(n)] ?? 1)], [n, ...v]); }
export const laps = n => many(+n, '{0} lap', '{0} laps');
/** Inside a sentence, English and its neighbours write a name of a thing small; German does not. */
export const low = s => L === 'de' ? s : s.toLowerCase();
/** A place in the order. */
export const place = { en: n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'), es: n => n + '.º', de: n => 'Platz ' + n, fr: n => n === 1 ? '1er' : n + 'e', pt: n => n + '.º', ar: n => '\u200Fالمركز ' + n, ja: n => n + '位', zh: n => '第' + n + '名' }[L];
/** The texts that stand in the page itself. */
export function page(root) { for (const n of root.querySelectorAll('[data-w]')) n.dataset.w = tr(n.dataset.w); for (const n of root.querySelectorAll('[data-t]')) n.textContent = tr(n.textContent); for (const n of root.querySelectorAll('[aria-label]')) n.setAttribute('aria-label', tr(n.getAttribute('aria-label'))); }
/** The same where there is only room for a few signs. */
export const spot = L === 'de' || L === 'ar' ? n => 'P' + n : place;
