// The calendar and the championship. Everything about a round that is not the road itself.
import { DRIVERS, TEAMS, ME, POINTS } from './field.js';

/** ref: a perfect lap in the player's car, dry, in rain, in a downpour; then how much of it a good pair of human hands loses here. wings: downforce and drag. bumpy: how rough the road is. rain: how likely. drs: metres where the flap may open. */
export const CIRCUITS = {
  southlake: { name: 'Southlake', place: tr('Bass Strait'), when: 'Afternoon', look: 'lake', ref: [78.6, 85.3, 88.6, 1.042], wings: [5.6, 1.18], bumpy: 1.2, rain: .25, turns: 14, line: tr('Round the lake, between the trees and the wall.'), drs: L => [[L - 340, L], [0, 350], [620, 1080]] },
  jiangnan: { name: 'Jiangnan', place: tr('Yangtze delta'), when: 'Afternoon', look: 'delta', ref: [88.2, 96.2, 100.0, 1.047], wings: [5.6, 1.18], bumpy: .9, rain: .28, turns: 16, line: tr('A corner that keeps tightening, then a straight that never ends.'), drs: L => [[L - 360, L], [0, 300], [3460, 4560]] },
  isebay: { name: 'Ise Bay', place: tr('Pacific hills'), when: 'Afternoon', look: 'pines', ref: [87.6, 95.4, 99.0, 1.046], wings: [5.9, 1.24], bumpy: 1, rain: .35, turns: 18, line: tr('A figure of eight. Find the rhythm in the esses.'), drs: L => [[L - 190, L], [0, 470]] },
  mojave: { name: 'Mojave', place: tr('Desert city'), when: 'Night', look: 'neon', ref: [86.1, 92.9, 96.1, 1.037], wings: [4.6, .96], bumpy: 1.6, rain: .06, turns: 17, line: tr('Cold tyres, bright lights, 340 on the boulevard.'), drs: L => [[2130, 2480], [3260, 4830]] },
  redhill: { name: 'Red Hill', place: tr('Southern plains'), when: 'Afternoon', look: 'plains', ref: [89.9, 99.1, 103.3, 1.072], wings: [5.7, 1.2], bumpy: 1.5, rain: .18, turns: 20, line: tr('Up the red hill, blind, and down through the esses.'), drs: L => [[L - 290, L], [0, 350], [2470, 3510]] },
  altiplano: { name: 'Altiplano', place: tr('High plateau'), when: 'Afternoon', look: 'altiplano', ref: [73.0, 80.4, 83.6, 1.075], wings: [5, 1.02], bumpy: 1, rain: .15, turns: 17, line: tr('Over a kilometre flat out, then a stadium full of noise.'), drs: L => [[L - 270, L], [0, 890], [1270, 1720]] },
  palms: { name: 'Palm Gardens', place: tr('Atlantic coast'), when: 'Afternoon', look: 'tropic', ref: [81.2, 88.1, 91.4, 1.049], wings: [5.1, 1.06], bumpy: 1.1, rain: .2, turns: 19, line: tr('Round the bowl. Fast, then very slow, then fast.'), drs: L => [[L - 150, L], [0, 190], [2490, 2910], [3490, 4650]] },
  ileverte: { name: 'Île Verte', place: tr('Great river'), when: 'Afternoon', look: 'island', ref: [71.3, 78.3, 81.5, 1.083], wings: [4.7, .99], bumpy: 1.4, rain: .35, turns: 14, line: tr('Big brakes, close walls. The last one ends many races.'), drs: L => [[L - 270, L], [0, 95], [3350, 3930]] },
  represa: { name: 'Represa', place: tr('Between two lakes'), when: 'Afternoon', look: 'paulista', ref: [68.6, 74.5, 77.4, 1.046], wings: [5.9, 1.28], bumpy: 1.5, rain: .45, turns: 15, line: tr('Short, steep and bumpy. Clouds build fast here.'), drs: L => [[L - 480, L], [0, 210], [760, 1290]] },
  meseta: { name: 'Meseta', place: tr('Castile'), when: 'Afternoon', look: 'meseta', ref: [87.9, 97.6, 102.0, 1.093], wings: [5.7, 1.2], bumpy: 1, rain: .1, turns: 22, line: tr('City walls first, then one enormous bend.'), drs: L => [[L - 330, L], [0, 140]] },
  valles: { name: 'Vallès', place: tr('Catalan hills'), when: 'Afternoon', look: 'coast', ref: [71, 77.2, 80.4, 1.037], wings: [6, 1.3], bumpy: 1, rain: .15, turns: 14, line: tr('Long fast corners. Kind to nobody’s front tyres.'), drs: L => [[L - 230, L], [0, 620], [3040, 3330]] },
  riviera: { name: 'Riviera', place: tr('Côte d’Azur'), when: 'Afternoon', look: 'coast', ref: [68.6, 76.4, 79.9, 1.078], wings: [6.5, 1.48], bumpy: 1.5, rain: .22, turns: 19, line: tr('Walls on both sides. Qualifying is half the race.'), drs: L => [[L - 205, L], [0, 115]] },
  brianza: { name: 'Brianza', place: tr('Royal park'), when: 'Afternoon', look: 'brianza', ref: [81.8, 87.3, 89.9, 1.035], wings: [4.3, .92], bumpy: 1.1, rain: .25, turns: 11, line: tr('Flat out for most of the lap. Stay in the tow.'), drs: L => [[L - 420, L], [0, 640], [3080, 3800]] },
  murtal: { name: 'Murtal', place: tr('Eastern Alps'), when: 'Afternoon', look: 'alps', ref: [64.6, 69.6, 72.0, 1.039], wings: [5.4, 1.13], bumpy: .9, rain: .32, turns: 10, line: tr('Uphill, downhill, ten corners and no time to breathe.'), drs: L => [[L - 200, L], [0, 360], [1640, 2100], [3280, 3660]] },
  danubia: { name: 'Danubia', place: tr('Dust valley'), when: 'Afternoon', look: 'valley', ref: [75.3, 82.3, 85.6, 1.05], wings: [6.3, 1.4], bumpy: 1.2, rain: .2, turns: 14, line: tr('One corner runs into the next. Passing takes patience.'), drs: L => [[L - 230, L], [0, 460]] },
  ardennes: { name: 'Ardennes', place: tr('Forest hills'), when: 'Afternoon', look: 'ardennes', ref: [102.4, 110.6, 114.4, 1.052], wings: [5.2, 1.08], bumpy: .9, rain: .5, turns: 19, line: tr('Seven kilometres through the forest. The weather decides.'), drs: L => [[L - 170, L], [0, 200], [1480, 2260]] },
  dunes: { name: 'North Dunes', place: tr('North Sea coast'), when: 'Afternoon', look: 'dunes', ref: [69.5, 75.4, 78.6, 1.043], wings: [6.2, 1.36], bumpy: 1, rain: .32, turns: 14, line: tr('Narrow road, deep sand, blind crests.'), drs: L => [[L - 280, L], [0, 310]] },
  midlands: { name: 'Midlands', place: tr('Old airfield'), when: 'Afternoon', look: 'airfield', ref: [85.4, 93.2, 96.8, 1.048], wings: [5.7, 1.18], bumpy: .9, rain: .38, turns: 18, line: tr('Flat-out bends at 280. Trust the front of the car.'), drs: L => [[1260, 1800], [4200, 4860]] },
  caspian: { name: 'Caspian', place: tr('Windy coast'), when: 'Afternoon', look: 'caspian', ref: [100.1, 109.6, 113.7, 1.06], wings: [4.7, .98], bumpy: 1.3, rain: .08, turns: 20, line: tr('Seven metres wide at the castle, two kilometres flat out after it.'), drs: L => [[L - 900, L], [0, 150], [610, 1330]] },
  straits: { name: 'Straits', place: tr('Equator'), when: 'Night', look: 'harbour', ref: [83.5, 90.9, 94.5, 1.051], wings: [6.4, 1.42], bumpy: 1.5, rain: .32, turns: 19, line: tr('Hot, humid and long. The walls wait for tired hands.'), drs: L => [[L - 190, L], [0, 230], [2980, 3340]] },
  sahra: { name: 'Al Sahra', place: tr('Desert bowl'), when: 'Night', look: 'desert', ref: [87.8, 96.2, 99.9, 1.055], wings: [5.6, 1.2], bumpy: 1, rain: 0, turns: 15, line: tr('Night race in the desert. Hard braking, long exits.'), drs: L => [[L - 330, L], [0, 570], [900, 1420], [2830, 3330]] },
  pearl: { name: 'Pearl Coast', place: tr('The Gulf'), when: 'Night', look: 'pearl', ref: [80.9, 88.5, 91.9, 1.047], wings: [5.7, 1.2], bumpy: .7, rain: 0, turns: 16, line: tr('Fast bend after fast bend, under the lamps.'), drs: L => [[L - 550, L], [0, 430]] },
  marsa: { name: 'Al Marsa', place: tr('Island harbour'), when: 'Dusk', look: 'dusk', ref: [82.8, 90.5, 94.2, 1.047], wings: [5.7, 1.2], bumpy: .7, rain: 0, turns: 16, line: tr('The last round. Sunset at the start, floodlights at the flag.'), drs: L => [[1440, 2420], [2780, 3480]] } };
/** Every circuit, in the order of the journey: once round the world, from the southern lake to the island harbour. */
export const ALL = Object.keys(CIRCUITS);
/** The two championships, and the first one the game had, for seasons saved before the calendar grew. */
export const CALENDARS = { short: ['southlake', 'isebay', 'riviera', 'brianza', 'ardennes', 'midlands', 'straits', 'marsa'], full: [...ALL] };
const FIRST = ['sahra', 'riviera', 'valles', 'ardennes', 'brianza', 'represa', 'mojave', 'marsa'];
export const rounds = S => S?.rounds || FIRST, venueOf = S => rounds(S)[Math.min(S.round, rounds(S).length - 1)], skyOf = S => S.sky[Math.min(S.round, rounds(S).length - 1)];
/** water: how much lies on the road when it starts. dull: cloud without rain. live: the weather turns during the race. */
export const SKY = { dry: { name: tr('Sunny'), water: 0 }, cloud: { name: tr('Overcast'), water: 0, dull: 1 }, drizzle: { name: tr('Light rain'), water: .25 }, rain: { name: tr('Rain'), water: .5 }, storm: { name: tr('Heavy rain'), water: 1 }, dries: { short: tr('Drying'), name: tr('Drying track'), water: .5, live: 'dries' }, turns: { short: tr('Rain later'), name: tr('Rain on the way'), water: 0, live: 'turns' } };

/** Eight circuits for another short year: five the last one did not have, three it did, in the order of the calendar, and the finale where it always is. */
export function eight(was) { const pick = (L, n) => { const a = [...L], o = []; while (o.length < n && a.length) o.push(a.splice(Math.random() * a.length | 0, 1)[0]); return o; }, all = CALENDARS.full.filter(k => k !== 'marsa'), got = new Set([...pick(all.filter(k => !was.includes(k)), 5), ...pick(all.filter(k => was.includes(k)), 2), 'marsa']); return CALENDARS.full.filter(k => got.has(k)); }
/** A new season. Rain falls where it usually falls, and at least one race is always wet. */
export function create({ level, rate, laps, quali, cal, list }) {
  const R = list || CALENDARS[cal] || CALENDARS.short, of = L => L[Math.random() * L.length | 0], sky = R.map(k => { const w = CIRCUITS[k].rain; return Math.random() < w ? of(['rain', 'rain', 'drizzle', 'storm', 'dries', 'turns']) : Math.random() < Math.min(.35, w * 1.4) ? 'cloud' : 'dry'; }); if (sky.every(s => s === 'dry' || s === 'cloud')) sky[R.indexOf(R.slice(1).sort((a, b) => CIRCUITS[b].rain - CIRCUITS[a].rain)[Math.random() * 2 | 0])] = Math.random() < .6 ? 'rain' : 'storm';
  sky[0] = 'dry';                                                       // a year opens in the sun: the first race is hard enough
  return { v: 1, rounds: [...R], level, rate, laps, quali, round: 0, sky, grid: null, results: [], made: Date.now() };
}
const who = id => id === 'me' ? ME : DRIVERS[id];
/** results: one list of ids per finished round, first to last; f: who set the fastest lap. */
export function drivers(S, upto = S.results.length) {
  const m = new Map([['me', 0], ...DRIVERS.map((_, i) => [i, 0])].map(([id]) => [id, { id, me: id === 'me', ...who(id), pts: 0, wins: 0, podiums: 0, best: 99, places: new Array(20).fill(0), last: 0 }]));
  S.results.slice(0, upto).forEach((r, n) => r.o.forEach((id, i) => { const d = m.get(id), p = POINTS[i] || 0; d.pts += p; d.places[i]++; if (!i) d.wins++; if (i < 3) d.podiums++; d.best = Math.min(d.best, i + 1); if (n === upto - 1) d.last = p; }));
  const rows = [...m.values()].sort((a, b) => { if (b.pts !== a.pts) return b.pts - a.pts; for (let i = 0; i < 20; i++) if (a.places[i] !== b.places[i]) return b.places[i] - a.places[i]; return (b.pace ?? .5) - (a.pace ?? .5); }); rows.forEach((d, i) => { d.pos = i + 1; }); return rows;
}
export function teams(S) { const t = TEAMS.map((q, i) => ({ i, name: q.name, id: q.id, pts: 0, me: i === ME.team })); for (const d of drivers(S)) t[d.team].pts += d.pts; t.sort((a, b) => b.pts - a.pts); t.forEach((d, i) => { d.pos = i + 1; }); return t; }
export const over = S => S.results.length >= rounds(S).length;
import { tr, place } from './lang.js';
export { place };
