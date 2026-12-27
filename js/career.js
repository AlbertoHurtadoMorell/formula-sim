// What there is to drive for: lap-time medals, the team's target for a race, today's challenge and the licence that grows with all of it. Rules only, no drawing.
import { CIRCUITS, ALL, SKY, place } from './season.js';
import { tr, many } from './lang.js';
import { refLap } from './race.js';

export const MEDALS = ['', tr('Bronze'), tr('Silver'), tr('Gold')], METAL = ['', '#C98B5A', '#C9CED6', '#F0C24B'];
export const GRADES = [tr('Rookie'), tr('Test driver'), tr('Reserve driver'), tr('Race driver'), tr('Regular'), tr('Front runner'), tr('Team leader'), tr('Star driver'), tr('Legend')];
/** Points needed to reach each grade: a few races for the first, a season or so for the last ones. */
const NEED = [0, 150, 420, 850, 1500, 2400, 3600, 5200, 7500], MULT = { medium: 1, hard: 1.25, expert: 1.5, champion: 1.75 };

/** Times for bronze, silver and gold. Gold is a clean, committed lap by good human hands; [0] is empty so the index is the medal. */
export function times(id, water) { const C = CIRCUITS[id].ref, t = refLap(C, water) * C[3]; return [null, 1.07, 1.028, 1.002].map(k => k && Math.round(t * k * 10) / 10); }
export const medal = (id, water, t) => { const m = times(id, water); return !t ? 0 : t <= m[3] ? 3 : t <= m[2] ? 2 : t <= m[1] ? 1 : 0; };
/** The place the team asks for, from where the car starts. */
export function target(start, level, laps) { const f = { medium: .37, hard: .48, expert: .58, champion: .68 }[level] + (laps <= 3 ? .1 : 0); return Math.max(level === 'medium' ? 1 : 2, Math.min(start, Math.round(start * f))); }
export const targetText = n => n === 1 ? tr('Win') : tr`${place(n)} or better`;

/** The same challenge for the whole of one calendar day. */
export function daily(now = new Date()) {
  const key = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`; let h = 2166136261; for (const c of 'volta' + key) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h = (h ^ h >>> 13) >>> 0;
  const track = ALL[h % ALL.length], dry = CIRCUITS[track].rain < .1, sky = !dry && (h >>> 5) % 5 < 2 ? ((h >>> 9) % 3 ? 'rain' : 'storm') : 'dry'; return { key, track, sky, goal: times(track, SKY[sky].water)[2] };
}
export const blank = () => ({ xp: 0, races: 0, wins: 0, podiums: 0, medals: {}, day: null, past: [] });
/** Grade, how far into it, and what is missing. */
export function licence(xp) { let g = 0; while (g < NEED.length - 1 && xp >= NEED[g + 1]) g++; const a = NEED[g], b = NEED[g + 1] ?? null; return { grade: g, name: GRADES[g], part: b ? (xp - a) / (b - a) : 1, left: b ? b - xp : 0, next: GRADES[g + 1] || null }; }
/** What a race earned, item by item. o: { pos, start, laps, level, goal, clean, fastest } */
export function earned(o) {
  const m = MULT[o.level] * Math.min(2, Math.sqrt(o.laps / 3)), n = v => Math.max(1, Math.round(v * m)), l = [[tr`Finished ${place(o.pos)}`, n(10 + (20 - o.pos) * 3)]];
  if (o.pos <= o.goal) l.push([tr('Team target met'), n(35)]); if (o.start > o.pos) l.push([many(o.start - o.pos, '{0} place gained', '{0} places gained'), n((o.start - o.pos) * 4)]); if (o.clean) l.push([tr('Clean race'), n(20)]); if (o.fastest) l.push([tr('Fastest lap'), n(15)]); return l;
}
export const PRIZE = [0, 30, 60, 110], DAY = 70;
/** Things a driver is glad to know, one per loading screen. */
export const TIPS = [tr('Brake in a straight line, then let the car roll into the corner.'), tr('The tow pulls you along from two seconds back. Use it before you use the boost.'), tr('Dirty air takes grip away in fast corners. Leave a gap, then attack on the straight.'), tr('In the rain the racing line is slippery where the water stands. Darker road has more grip.'), tr('A late, slow entry with an early throttle beats a fast entry almost every time.'), tr('DRS opens within one second of the car ahead, from lap two.'), tr('Three trips over the white line are free. The fourth costs five seconds.'), tr('Made a mistake? Rewind takes you back five seconds, three times a race.'), tr('Soft tyres are quick now and tired later. Hard tyres are the other way round.'), tr('Look where you want to go: the far end of the corner, not the kerb beside you.'), tr('Boost is worth most at the start of a long straight, least at the end of it.'), tr('Fuel burns off as you race. The car gets quicker, the tyres get slower.')];
