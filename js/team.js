// The championship as a team to run: money, parts of the car, a sponsor with a wish, a rival. Rules only, no drawing.
import { tr, many } from './lang.js';
import { DRIVERS, ME, POINTS, TEAMS } from './field.js';
import { CIRCUITS, SKY, create, drivers, eight, place, rounds } from './season.js';
import { LEVELS, levelOf } from './race.js';

/** Everything that can be made better. at: where it sits on the car. gain: what one step brings. */
export const PARTS = {
  front: { name: tr('Front wing'), at: [-.62, .30, -2.45], cost: 1, gain: { corner: 1 } },
  brakes: { name: tr('Brakes'), at: [-.95, .36, -1.836], cost: .7, gain: { brake: 2.5 } },
  floor: { name: tr('Floor'), at: [-.82, .12, .62], cost: 1.25, gain: { corner: 1.5 } },
  battery: { name: tr('Battery'), at: [-.60, .46, -.42], cost: .8, gain: { boost: 2.5 } },
  engine: { name: tr('Engine'), at: [0, .98, .78], cost: 1.3, gain: { speed: 1.3 } },
  rear: { name: tr('Rear wing'), at: [-.34, .92, 2.36], cost: .9, gain: { speed: 1.2 } } };
export const PART = Object.keys(PARTS), TOP = 4, PRICE = [700, 1200, 1900, 2800];
/** The four things a driver feels, each from 0 to 10. */
export const FEEL = [['corner', tr('Cornering')], ['speed', tr('Top speed')], ['brake', tr('Braking')], ['boost', tr('Boost')]];
export const feel = P => Object.fromEntries(FEEL.map(([k]) => [k, PART.reduce((s, p) => s + (PARTS[p].gain[k] || 0) * P[p], 0)]));
/** Factors for the car model. Two steps on every part make it equal to the standard car. */
export function spec(P) { return { down: .945 + .011 * P.front + .0165 * P.floor, drag: 1.035 - .0175 * P.rear, power: .97 + .015 * P.engine, stop: .94 + .03 * P.brakes, pack: .75 + .125 * P.battery }; }
export const price = (S, p) => S.parts[p] >= TOP ? null : Math.round(PRICE[S.parts[p]] * PARTS[p].cost * (rounds(S).length > 12 ? 2 : 1) / 50) * 50;
export const money = k => { const a = Math.abs(k) / 1000; return `${k < 0 ? '−' : ''}€${a.toFixed(a >= 10 || a * 10 % 1 < .001 ? 1 : 2)}M`; };

const PAY = [3000, 2500, 2150, 1900, 1720, 1560, 1420, 1300, 1200, 1110, 1030, 960, 900, 840, 790, 740, 700, 660, 620, 600];
/** What prizes and sponsors pay against rivals of this strength: about a tenth more for every level. */
export const worth = n => Math.max(.9, Math.min(1.4, 1 + (n - 60) * .0091)); const rateOf = S => S.rate ?? LEVELS[S.level] ?? 60;
/** What a sponsor can wish for. ok(r): was it done. */
export const WISH = {
  points: { icon: 'flag', text: tr('Finish in the top 10'), short: tr('top 10'), ok: r => r.pos <= 10 }, five: { icon: 'flag', text: tr('Finish in the top 5'), short: tr('top 5'), ok: r => r.pos <= 5 }, podium: { icon: 'cup', text: tr('Finish on the podium'), short: tr('podium'), ok: r => r.pos <= 3 },
  duel: { icon: 'duel', text: tr('Finish ahead of your rival'), short: tr('beat rival'), ok: r => r.duel }, clean: { icon: 'shield', text: tr('No contact, no penalty'), short: tr('clean race'), ok: r => r.clean }, gain: { icon: 'up', text: tr('Gain three places'), short: tr('3 places up'), ok: r => r.start - r.pos >= 3 }, fast: { icon: 'watch', text: tr('Set the fastest lap'), short: tr('fastest lap'), ok: r => r.fastest } };
/** Partners who are looking for a car. row: their line on the sheet of lettering the car wears. */
const HOUSES = [['Llamp Energia', 0], ['Talaia Rellotges', 10], ['Cims Esport', 11], ['Port Nou Banc', 12], ['Vent Mòbil', 13], ['Solera Solar', 14]];
const pickN = (L, n) => { const a = [...L], o = []; while (o.length < n && a.length) o.push(a.splice(Math.random() * a.length | 0, 1)[0]); return o; };
const term = S => rounds(S).length > 12 ? 5 : 4;
/** Three offers: a calm one, one in between, a bold one. */
export function offers(S) {
  const k = worth(rateOf(S)) * (rounds(S).length > 12 ? 1.25 : 1), h = pickN(HOUSES.filter(q => q[0] !== S.deal?.name), 3), hard = levelOf(rateOf(S)) !== 'medium', until = Math.min(rounds(S).length, S.round + term(S)), r = v => Math.round(v * k / 50) * 50;
  const w = [pickN(['clean', hard ? 'points' : 'gain'], 1)[0], pickN(['duel', hard ? 'gain' : 'points'], 1)[0], pickN([hard ? 'five' : 'podium', 'fast'], 1)[0]]; return [[1600, 350], [900, 750], [300, 1500]].map(([fee, bonus], i) => ({ name: h[i][0], row: h[i][1], fee: r(fee), bonus: r(bonus), wish: w[i], until }));
}
export function sign(S, d) { S.deal = d; S.money += d.fee; S.offers = null; }
export const needsDeal = S => !S.deal || S.round >= S.deal.until;

/** Puts a saved season in order, whatever happened to it on the way: a cut-off copy, an older game. Gives nothing back if there is nothing to save. */
export function mend(S) {
  if (!S || typeof S !== 'object' || !Array.isArray(S.results) || (S.rounds && !(Array.isArray(S.rounds) && S.rounds.length && S.rounds.every(k => CIRCUITS[k])))) return null;
  const n = rounds(S).length, ids = [...DRIVERS.keys(), 'me'], full = o => Array.isArray(o) && o.length === ids.length && ids.every(i => o.includes(i)), num = (v, d) => Number.isFinite(v) ? v : d, him = i => Number.isInteger(i) && !!DRIVERS[i], offer = d => !!d && typeof d.name === 'string' && typeof d.wish === 'string' && !!WISH[d.wish] && Number.isFinite(d.fee) && Number.isFinite(d.bonus);
  S.results = S.results.filter(r => full(r?.o)).slice(0, n); S.round = S.results.length; S.sky = Array.from({ length: n }, (_, i) => SKY[S.sky?.[i]] ? S.sky[i] : 'dry'); S.laps = Math.max(1, Math.min(50, num(+S.laps, 3) | 0)); if (!LEVELS[S.level]) S.level = 'medium'; if (!Number.isFinite(S.rate)) delete S.rate; S.rates = Array.isArray(S.rates) ? S.rates.filter(Number.isFinite).slice(-n) : []; if (S.offer && !(typeof S.offer.text === 'string' && Number.isFinite(S.offer.n))) S.offer = null; if (S.grid && !full(S.grid)) S.grid = null;
  if (S.parts && (typeof S.parts !== 'object' || Array.isArray(S.parts))) S.parts = null;
  if (!(Array.isArray(S.offers) && S.offers.length && S.offers.every(offer))) S.offers = null; if (S.deal && !(offer(S.deal) && Number.isFinite(S.deal.until))) S.deal = null;
  if (S.parts) { S.money = Math.max(0, num(S.money, 0)); if (!Array.isArray(S.form)) S.form = []; S.form = TEAMS.map((_, i) => num(S.form[i], 0)); if (!Array.isArray(S.duel) || !S.duel.every(Number.isFinite) || S.duel.length !== 2) S.duel = [0, 0]; if (!him(S.rival)) S.rival = near(S); S.since = num(S.since, 0); } return S;
}
/** Fits the championship with what it takes to run a team; seasons begun before that keep all their results and get a car that is halfway there. */
export function equip(S) {
  S = mend(S); if (!S) return null; if (S.parts) { for (const p of PART) S.parts[p] = Math.max(0, Math.min(TOP, S.parts[p] | 0)); return S; } const old = S.results.length > 0; S.v = 2; S.money = old ? S.results.reduce((t, r) => t + PAY[r.o.indexOf('me')] * .35, 0) | 0 : 600; S.parts = Object.fromEntries(PART.map(p => [p, old ? 2 : 0])); S.form = TEAMS.map(() => 0); S.duel = [0, 0]; S.deal = S.offers = null; S.rival = old ? near(S) : { medium: 9, hard: 7, champion: 5 }[S.level] ?? 9; S.since = S.round; S.fresh = !old; return S;
}
/** Whoever stands closest in the table, above if there is anybody. */
function near(S, not) { const d = drivers(S), i = d.findIndex(q => q.me), L = [d[i - 1], d[i + 1], d[i - 2], d[i + 2]].filter(q => q && q.id !== not); return (L[0] || d.find(q => !q.me)).id; }
/** Money for a race and what changes until the next one. r: { pos, start, goal, clean, hits, offs, pen, fastest, order }. Returns the lines of the statement: [icon, text, amount, done]. */
export function settle(S, r) {
  (S.rates ??= []).push(rateOf(S)); const k = worth(rateOf(S)), n = v => Math.round(v * k / 10) * 10, his = r.order.indexOf(S.rival) + 1, duel = r.pos < his, o = { ...r, duel }, L = [['flag', tr('Prize money'), n(PAY[r.pos - 1]), 1]]; if (r.pos <= r.goal) L.push(['target', tr('Team target'), n(400), 1]);
  L.push(['duel', tr`Ahead of ${DRIVERS[S.rival].name}`, duel ? n(350) : 0, duel ? 1 : 0]); if (S.deal) { const ok = WISH[S.deal.wish].ok(o); L.push([WISH[S.deal.wish].icon, tr`Sponsor: ${WISH[S.deal.wish].short}`, ok ? S.deal.bonus : 0, ok ? 1 : 0]); } if (r.spare) L.push(['rew', many(r.spare, '{0} rewind unused', '{0} rewinds unused'), n(80 * r.spare), 1]); if (r.fastest && S.deal?.wish !== 'fast') L.push(['watch', tr('Fastest lap'), n(150), 1]); const fix = Math.min(450, (r.hits || 0) * 90 + (r.offs || 0) * 30, Math.max(0, S.money + L.reduce((t, q) => t + q[2], 0))); if (fix) L.push(['fix', tr('Repairs'), -fix, 0]);
  const total = L.reduce((t, q) => t + q[2], 0), from = S.money; S.money += total; S.duel ??= [0, 0]; S.duel[duel ? 0 : 1]++; const met = { id: S.rival, won: duel, score: [...S.duel] };
  // The others spend their money too: every race three teams bring something new.
  const up = pickN(TEAMS.map((_, i) => i).filter(i => i !== ME.team), 3); for (const i of up) S.form[i] = Math.min(6, (S.form[i] || 0) + 1);
  if (S.round - (S.since || 0) >= 3 && S.round < rounds(S).length) { const next = near(S, S.rival); if (next !== S.rival) { S.rival = next; S.duel = [0, 0]; } S.since = S.round; }
  return S.last = { lines: L, total, from, to: S.money, pos: r.pos, start: r.start, met, up, round: S.round - 1, order: r.order.slice(0, 3) };
}
/** How far the field has come by now: everybody a little, and each team by what it has brought. */
export const growth = S => ({ all: -.009 + .017 * S.round / Math.max(1, rounds(S).length - 1), team: (S.form || []).map(v => v * .0011), day: weekend(S) });
/** Some weekends suit a driver and some do not: -1 (flying) to 1 (lost), the same in qualifying and in the race. */
export function weekend(S) { const roll = n => { let h = ((S.made || 1) % 2147483647) ^ (S.round * 7919 + n * 104729 + 13); h = Math.imul(h ^ (h >>> 15), 2246822519); h = Math.imul(h ^ (h >>> 13), 3266489917); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }; return DRIVERS.map((_, i) => roll(i * 2 + 1) + roll(i * 2 + 2) - 1); }
/** What the paddock says about it, if anybody stands out. */
export function talk(S) {
  if (!S.round && S.year > 1) return tr('Everybody found speed over the winter. The rivals are stronger than last year.');
  const w = weekend(S), up = w.map((v, i) => [v, i]).filter(([v, i]) => v < -.55 && i > 1 && i < 15).sort((a, b) => a[0] - b[0])[0], down = w.map((v, i) => [v, i]).filter(([v, i]) => v > .5 && i < 5).sort((a, b) => b[0] - a[0])[0];
  return down && (!up || S.round % 2) ? tr`${DRIVERS[down[1]].name} is struggling this weekend. A chance for us.` : up ? tr`${DRIVERS[up[1]].name} is flying this weekend. Keep an eye on them.` : '';
}
const TOP1 = POINTS[0];
/** What the title needs today, said before one of the last three races. */
export function stakes(S) {
  const n = rounds(S).length - S.round, d = drivers(S), me = d.find(q => q.me); if (n > 3 || n < 1 || !S.round) return ''; const r = d.find(q => !q.me), up = me.pts - r.pts;
  if (up > TOP1 * n) return tr('The title is already ours. Enjoy this one.'); if (-up > TOP1 * n) return '';
  if (n > 1) return many(n, '{0} race left.', '{0} races left.') + ' ' + (up > 0 ? tr`You lead ${r.name} by ${up}.` : up < 0 ? tr`${r.name} leads you by ${-up}.` : tr`You and ${r.name} are level.`);
  if (up > 0) { let k = 1; while (k < 11 && up + (POINTS[k] || 0) > TOP1) k++; return tr`${r.name} is ${up} behind.` + ' ' + (k > 10 ? tr('Just finish and the title is ours.') : k > 1 ? tr`${place(k)} is enough and the title is ours.` : tr('Win, and the title is ours.')); }
  if (-up >= TOP1) return ''; if (me.pos > 2) return tr`${r.name} leads you by ${-up}. We need the win, and some luck.`; let k = 2; while ((POINTS[k - 1] || 0) >= TOP1 + up) k++; return k > 2 ? tr`${r.name} leads you by ${-up}. Win, with them ${place(k)} or lower, and the title is ours.` : tr('Win, and the title is ours.');
}
/** At the flag: is it decided? pos: my place, ahead: who finished before me, in order. Nobody behind me can do better than the place after mine. */
export function decided(S, pos, ahead) {
  const left = (rounds(S).length - S.round - 1) * TOP1, d = drivers(S), me = d.find(q => q.me), them = d.filter(q => !q.me); if (them.every(q => q.pts + left + TOP1 < me.pts)) return ''; const mine = me.pts + (POINTS[pos - 1] || 0), at = q => ahead.indexOf(q.id);
  if (them.every(q => q.pts + (at(q) >= 0 ? POINTS[at(q)] || 0 : POINTS[pos] || 0) + left < mine)) return 'won'; return !left && them.some(q => at(q) >= 0 && q.pts + (POINTS[at(q)] || 0) > mine) ? 'lost' : '';
}
export function buy(S, p) { const c = price(S, p); if (c == null || c > S.money) return false; S.money -= c; S.parts[p]++; return true; }
/** How many parts stay on the car over the winter. */
export const KEEP = 2;
/** The line a finished year leaves behind. */
export function chapter(S) { const me = drivers(S).find(d => d.me); return { year: S.year || 1, pos: me.pos, pts: me.pts, wins: me.wins, podiums: me.podiums, level: levelOf(S.rates?.length ? Math.round(S.rates.reduce((a, b) => a + b) / S.rates.length) : rateOf(S)), n: rounds(S).length, made: S.made }; }
/** The money that comes along into the next year; the rest builds the new car. */
export const saved = S => 600 + Math.round(Math.min(2400, S.money * .1) / 10) * 10;
/** The year after: two parts stay as they are, the rest is built again, and a little of the money is left. Whoever did well meets stronger rivals; the last rival is waiting. rate: how strong the others were. */
export function another(S, keep, rate) {
  const me = chapter(S), N = create({ level: S.level, rate: Math.min(104, rate + (me.pos === 1 ? 3 : me.pos <= 3 ? 1 : 0)), laps: S.laps, quali: S.quali, cal: rounds(S).length > 12 ? 'full' : 'short', list: rounds(S).length > 12 ? null : eight(rounds(S)) }); equip(N); N.year = me.year + 1; N.fresh = false; for (const p of keep.slice(0, KEEP)) N.parts[p] = S.parts[p]; N.money = saved(S); if (DRIVERS[S.rival]) N.rival = S.rival; return N;
}
/** The place a round took place, for the flight to the next one: latitude, longitude. */
export const AT = { southlake: [-37.85, 144.97], jiangnan: [31.34, 121.22], isebay: [34.84, 136.54], palms: [25.96, -80.24], ileverte: [45.50, -73.52], riviera: [43.73, 7.42], valles: [41.57, 2.26], murtal: [47.22, 14.76], midlands: [52.07, -1.02], ardennes: [50.44, 5.97], danubia: [47.58, 19.25], dunes: [52.39, 4.54], brianza: [45.62, 9.29], meseta: [40.47, -3.62], caspian: [40.37, 49.85], straits: [1.29, 103.86], redhill: [30.13, -97.64], altiplano: [19.40, -99.09], represa: [-23.70, -46.70], mojave: [36.12, -115.16], pearl: [25.49, 51.45], marsa: [24.47, 54.60], sahra: [26.03, 50.51] };
/** Home of the team; the year begins here. */
export const HOME = [41.45, 2.20];
export { CIRCUITS };
