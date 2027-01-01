// A race as pure rules: who is where, how fast the field is, tyres, gaps, results, points. No drawing in here, so it can be tested without a screen.
import { LIMITS, wearOver, wetGrip, TYRES } from './car.js';
import { RIVAL, Rival, plan, tune, separate, giveRoom, tank } from './driver.js';
import { DRIVERS, ME, POINTS } from './field.js';

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
/** lap: the leader's pace against a good human lap in the player's own car. spread: how far back the slowest is. */
export const LEVELS = { medium: 60, hard: 70, expert: 81, champion: 93 };
/** One point of strength is .15% of a lap. The four names are signposts on this scale. The field is wide enough for a driver between two levels to have cars around: half the places lie in 2% of a lap. Around Expert the leaders are half a step quicker than the straight line says, because there a driver knows the car. */
export const field = n => { const u = clamp((n - 60) / 33, 0, 1), knee = clamp((n - 62) / 19, 0, 1) - .7 * clamp((n - 81) / 12, 0, 1); return { lap: 1.036 - (n - 60) * .0015 - .006 * knee, spread: .049 - .011 * u, ers: .5 + .5 * u }; };
export const FLOOR = 52, CEIL = 104, levelOf = n => n >= 88 ? 'champion' : n >= 76 ? 'expert' : n >= 66 ? 'hard' : 'medium';
/** What strength would have made this a race for the team target? t: the player's race time, order: everybody else's, best first. o: { tries: races driven before, was: what the race before said }; the answer of this race is left in o.lean.
    The first two races may move the rivals a long way, until they fit. After that two races in a row have to say the same, and a finish near the target says nothing. */
export function suggest(n, t, order, goal, finished = true, o = {}) {
  const early = (o.tries ?? 9) < 2, cap = early ? 12 : 4, pos = 1 + order.filter(x => x < t).length, g = pos < goal ? (goal + 1) >> 1 : goal, q = order[Math.min(order.length - 1, Math.max(0, g - 1))]; let d = !finished ? -4 : !q || !t ? 0 : Math.round((q - t) / t / .0015 * .7);
  if (finished && pos > 1 && Math.abs(pos - goal) <= 3 || Math.abs(d) < 2) d = 0; o.lean = Math.sign(d); if (!d || !early && (o.was || 0) !== o.lean) return n; return clamp(n + clamp(d, -cap, cap), FLOOR, CEIL);
}
export const SLOT = 8, CELL = 100;
export const rubber = water => water > .75 ? 'wet' : water > .2 ? 'inter' : null;

/** Reference lap for this much water, between the three measured ones. */
export const refLap = (ref, water) => water < .5 ? ref[0] + (ref[1] - ref[0]) * water * 2 : ref[1] + (ref[2] - ref[1]) * (water * 2 - 1);

export class Race {
  /** With friends o also has: men: { id: tyre } of the cars other people drive, chief: whether this device drives the rest, alone: nobody but friends takes part.
      o: { level or rate (strength), hand, water, laps, ref, zones, grow }. hand: how much a driver gives away by doing more alone, see STYLES in main.js. grow: how much faster everybody, and each team, has become during the year. */
  constructor(track, o) {
    this.T = track; Object.assign(this, { laps: 3, water: 0, level: 'medium', clock: 0, over: false }, o); const F = this.F = field(this.rate ?? LEVELS[this.level]), g = this.grip = wetGrip(rubber(this.water) || 'medium', this.water);
    const prof = this.prof = track.speedProfile(RIVAL, g), P = this.plan = plan(track, prof), base = { prof, plan: P, mu: g, ers: F.ers, water: 0 }, goal = this.goal = refLap(o.ref, this.water) * (o.ref[3] || 1.04) * (1 + .007 * Math.min(1, this.water * 2)) * F.lap * (1 + (o.hand || 0)) * (1 - (o.grow?.all || 0)); this.base = tune(track, base, goal);
    this.cars = DRIVERS.map((d, i) => { const r = new Rival(track, i, d), luck = Math.random() + Math.random() - 1, form = o.grow?.day ? o.grow.day[i] * .013 + luck * .006 : luck * .016; r.gap = F.spread * (1 - d.pace) - (o.grow?.team[d.team] || 0) + form + (1 - d.rain) * .012 * this.water; Object.assign(r, base, { wall: clamp((( this.rate ?? LEVELS[this.level]) - 56) / 36, 0, 1), water: this.water, skill: this.base * (1 - r.gap * 2.9), push: 1.004 - (1 - d.pace) * .008 }); return r; });
    if (this.men) for (const r of this.cars) { r.me = r.id in this.men; r.net = { t: 0, prog: 0, lat: 0, v: 0, vl: 0, turn: 0, brake: 0, bad: 0, flag: 0, at: 0 }; }
    this.sort = [...this.cars];
  }
  /** The road has changed since the start: everybody's grip follows it. dry: how far the racing line has dried. */
  /** What a lap of this circuit loses with the grip: the same for the player's car and for the rivals, found from two ideal laps. */
  loss(k) { if (Math.abs(k - 1) < .002) return 1; this.lossy ??= (() => { const T = this.T, g = this.k0, lap = v => { let t = 0; for (let s = 0; s < T.length; s += 8) t += 8 / T.at(v, s); return t; }; return (lap(T.speedProfile(LIMITS, g * .8).v) / lap(T.speedProfile(LIMITS, g).v) - 1) / (.8 ** -.5 - 1); })(); return 1 / (1 + 1.45 * this.lossy * (k ** -.5 - 1)); }
  soak(water, dry) {
    const W = water * (1 - dry * .92); this.wetNow = water; for (const r of this.cars) { const k = wetGrip(r.tyre || 'medium', W) / (this.k0 ??= wetGrip(rubber(this.water) || 'medium', this.water)); r.mu0 ??= r.mu; r.mu = r.mu0 * k; r.damp = this.loss(k) * (1 + .004 * (r.d.rain - .5) * Math.min(1, water * 4)); r.water = W; }
  }
  /** Lap times for the grid. The player's own lap, if there is one, is put in afterwards. */
  qualify() { return this.cars.map(r => ({ id: r.id, code: r.code, name: r.name, team: r.team, t: this.goal * .984 * (1 + r.gap + (Math.random() - .5) * .006 * (1.6 - r.steady)) })).sort((a, b) => a.t - b.t); }
  /** order: list of rival ids and 'me' from first to last. Returns the player's slot. */
  line(order) {
    const T = this.T; let mine = order.length - 1; this.clock = 0; this.over = false; this.lead = 0; const n = Math.ceil((this.laps + 1) * T.length / CELL) + 40;
    order.forEach((id, i) => { const s = -(9 + i * SLOT), lat = this.slot(i); if (id === 'me') { mine = i; return; } const r = this.cars[id]; r.reset(s, lat); r.start = i; r.stamp = new Float32Array(n); r.cell2 = -1; r.lapT = 0; r.fuel = tank(this.laps);
      r.tyre = rubber(this.water) || (Math.random() < (.25 + r.nerve * .35) * (this.laps < 5 ? 1.35 : this.laps < 8 ? .9 : .4) ? 'soft' : Math.random() < .55 + .3 * r.d.care ? 'medium' : 'hard'); const C = TYRES[r.tyre]; if (!this.water) { r.mu = this.grip * C.mu; r.skill = this.base * (1 - r.gap * 2.9) * (1 + (C.mu - 1) * .5); } r.wearLap = C.wear * wearOver(this.laps) * (.80 - .3 * r.d.care) / Math.max(this.laps, 3); });
    this.me = { stamp: new Float32Array(n), cell2: -1, start: mine };
    if (this.men) for (const r of this.cars) { if (r.id in this.men) r.tyre = rubber(this.water) || this.men[r.id] || 'medium'; r.est = null; Object.assign(r.net, { t: 0, prog: r.prog, lat: r.lat, v: 0, a: 0, k: undefined, fresh: false }); r.led = r.me || !this.chief; if (!order.includes(r.id)) { r.none = r.gone = r.done = 1; r.finLaps = -1; r.finT = 1e6; r.start = 19; r.stamp = new Float32Array(n); r.cell2 = -1; r.place(); } }
    if (!this.men || this.chief) this.fate(); return mine;
  }
  /** What goes wrong today, and for whom. Seldom more than one thing in a short race: a spin, more likely for the wild ones and in the rain, or a car that gives up. Never on the first lap, never at the very end. */
  fate() {
    if (this.calm || this.laps < 2 || this.alone) return; const L = this.T.length, chance = clamp(.34 + .055 * this.laps + .25 * this.water, 0, .92), pick = w => { let t = 0; const A = this.cars.filter(r => !r.led); for (const r of A) t += w(r); t *= Math.random(); for (const r of A) if ((t -= w(r)) <= 0) return r; return A[0]; };
    for (let n = 0; n < (this.laps > 6 ? 3 : 2); n++) { if (Math.random() > chance * (n ? .4 : 1)) continue; const stop = Math.random() < .42, r = pick(q => q.fate ? 0 : stop ? 1 : (1.45 - q.steady) ** 2); r.fate = stop ? 2 : 1; r.fateAt = L * (1.08 + Math.random() * Math.max(.3, this.laps - 1.5)); }
  }
  /** The car that keeps the flags out at this point of the road, if any: from 350 m before it until just after it. */
  flagAt(s) { const L = this.T.length; for (const r of this.cars) if (r.flagT > 0 && r.bad) { const d = ((r.prog - s) % L + L * 1.5) % L - L / 2; if (d > -25 && d < 350) return r; } return null; }
  /** Instead of the grid: a race already under way. gaps: seconds behind the car in front, by place. Returns where the player is and how fast. */
  roll(order, gaps) {
    const T = this.T, L = T.length, V = s => T.at(this.prof.v, s) * .95, run = (c, s, t0) => { c.cell2 = Math.floor(s / CELL) + 30; let t = this.clock, q = s; for (let k = c.cell2; k >= 0; k--) { const d = q - (k - 30) * CELL; t -= d / Math.max(20, V(q)); q -= d; c.stamp[k] = t; } }; let s = -45, me = null;
    order.forEach((id, i) => { if (i) for (let t = gaps[i] ?? 1.7; t > 0; t -= .02) s -= Math.max(8, V(s)) * .02; if (id === 'me') { me = { s, v: V(s) }; run(this.me, s); return; } const r = this.cars[id]; r.prog = s; r.lat = T.at(T.line, s); r.off = r.offT = 0; r.v = V(s); r.go = 0; r.since = 20; r.wear = .3 + Math.random() * .25; r.wearLap *= .55; run(r, s); r.place(); }); return me;
  }
  slot(i) { return i % 2 ? 2.6 : -2.6; }
  /** Notes when a car passes each hundred metres, so gaps are real seconds. */
  mark(c, prog) { c.prog = prog; const k = Math.floor(prog / CELL) + 30; if (k > c.cell2 && k >= 0 && k < c.stamp.length) { for (let q = Math.max(0, c.cell2 + 1); q <= k; q++) c.stamp[q] = this.clock; c.cell2 = k; } }
  /** Seconds from car a back to car b, b being behind. */
  gapT(a, b) {
    const q = b.prog / CELL + 30, k = Math.floor(q); if (!(q >= 0) || k > a.cell2 || !(a.prog > b.prog)) return 0; const t0 = a.stamp[k], here = (k - 30) * CELL;
    const [t1, span] = k < a.cell2 ? [a.stamp[k + 1], CELL] : [this.clock, Math.max(1, a.prog - here)]; return Math.max(0, this.clock - t0 - (t1 - t0) * Math.min(1, (b.prog - here) / span));
  }
  inZone(s) { return this.zones?.some(([a, b]) => s >= a && s < b); }
  /** me: { me, prog, lat, v, vl, done }. Moves everybody one step on. */
  step(dt, me) {
    const T = this.T, L = T.length, all = me ? [...this.cars, me] : this.cars; this.clock += dt; if (me) this.mark(this.me, me.prog);
    for (const r of this.cars) { if (r.led && !r.none) { this.led(r, dt, L, me); continue; } if (r.gone) continue; const p0 = r.prog, had = r.bad, y = this.flags ? this.flagAt(r.prog) : null; r.yel = y && y !== r ? 1 : 0; r.wing = !r.yel && (this.wetNow ?? this.water) < .1 && r.prog > L && this.inZone(((r.prog % L) + L) % L) && all.some(o => o.prog > r.prog && o.prog - r.prog < r.v * 1.02); r.update(dt, all, true); if (r.bad !== had && r.bad && r.bad !== 2) this.news = { id: r.id, bad: r.bad }; if (r.bad === 4 && r.badT > 16 && (!me || Math.abs(((r.prog - me.prog) % L + L * 1.5) % L - L / 2) > 420)) { r.gone = 1; r.flagT = 0; r.place(); } if (r.bad === 4) continue; this.mark(r, r.prog); if (r.prog > 0) r.lapT += dt;
      if (p0 > 0 && Math.floor(r.prog / L) > Math.floor(p0 / L) && !r.done) { r.laps++; const late = (r.prog % L) / Math.max(5, r.v); if (r.laps > 1) r.best = Math.min(r.best, r.lapT - late); r.lapT = late; if (r.laps >= this.laps || this.over) { r.done = 1; r.finT = this.clock - late; r.finLaps = r.laps; this.over = true; } } }
    this.flags = this.cars.some(r => r.bad && r.flagT > 0); separate(this.cars, dt); if (!this.men) { if (me) giveRoom(this.cars, me, dt); return; }
    const M = this.cars.filter(r => r.me && r.led && !r.gone); if (me) M.push(me); for (const r of this.cars) if (!r.led && !r.gone) { let m = null, b = 1e9; for (const q of M) { const d = Math.abs(((r.prog - q.prog) % L + L * 1.5) % L - L / 2); if (d < b) { b = d; m = q; } } if (m) giveRoom([r], m, dt); }
  }
  /** One step of a car that somebody drives on another device. */
  led(r, dt, L, me) {
    const p0 = r.prog, had = r.bad; r.follow(dt, this.clock, me); if (r.bad !== had && r.bad && r.bad !== 2) this.news = { id: r.id, bad: r.bad }; if (r.gone) return; this.mark(r, r.prog); if (r.prog > 0) r.lapT += dt; r.wing = r.net.wing; const n = Math.max(0, Math.floor(r.prog / L)); if (p0 > 0 && n > r.laps && !r.done) r.lapT = (r.prog % L) / Math.max(5, r.v); r.laps = Math.max(r.laps, n);
  }
  /** Tow and turbulent air for the player: { draft, dirty }. */
  air(me) { const o = { draft: 0, dirty: 0 }; for (const r of this.cars) { if (r.bad) continue; const d = r.prog - me.prog; if (d < 3 || d > 80) continue; const side = clamp((2.5 - Math.abs(r.lat - me.lat)) / 1.3, 0, 1); o.dirty = Math.max(o.dirty, side * (d < 10 ? 1 : d < 30 ? 1 - (d - 10) / 20 * .52 : .48 * (80 - d) / 50)); if (d < 62) o.draft = Math.max(o.draft, side * (1 - d / 62)); } return o; }
  /** Everybody from first to last: { id, me, code, name, team, prog }. */
  table(me) {
    const rows = (this.alone ? this.cars.filter(r => !r.none) : this.cars).map(r => ({ id: r.id, r, c: r, code: r.code, name: r.name, team: r.team, no: r.no, tyre: r.tyre, out: r.out, prog: r.finT ? 1e7 * r.finLaps - r.finT : r.prog })); if (me) rows.push({ id: 'me', me: 1, c: this.me, code: ME.code, name: ME.name, team: ME.team, no: ME.no, tyre: me.tyre, prog: me.finT ? 1e7 * me.finLaps - me.finT : me.prog });
    return rows.sort((a, b) => b.prog - a.prog);
  }
  /** Lets the rest of the field reach the flag, then writes the result with real times. me: { prog, finT, finLaps, best } */
  result(me) {
    const L = this.T.length; me.done = 1; this.over = true; let n = 0; for (const r of this.cars) if (r.led && !r.done) { r.led = false; r.awake(); } const ghost = { me: true, prog: me.prog, lat: 40, v: 50, vl: 0 };
    while (this.cars.some(r => !r.done) && n++ < 30 * 400) { this.clock += 1 / 30 - 0; ghost.prog += 50 / 30; for (const r of this.cars) if (!r.done) { const p0 = r.prog; r.update(1 / 30, this.cars, true); if (Math.floor(r.prog / L) > Math.floor(p0 / L)) { r.laps++; r.done = 1; r.finT = this.clock - (r.prog % L) / Math.max(5, r.v); r.finLaps = r.laps; } } }
    const rows = this.table(me), top = rows[0], T0 = top.me ? me.finT : top.r.finT, laps0 = top.me ? me.finLaps : top.r.finLaps, best = Math.min(me.best ?? 1e9, ...this.cars.map(r => r.best));
    return rows.map((q, i) => { const t = q.me ? me.finT : q.r.finT, l = q.me ? me.finLaps : q.r.finLaps, b = q.me ? me.best ?? 1e9 : q.r.best; return { pos: i + 1, id: q.id, out: !!q.out, me: q.me, code: q.code, name: q.name, team: q.team, t, gap: l < laps0 ? null : t - T0, down: laps0 - l, best: b < 1e8 ? b : null, fastest: b === best && b < 1e8, start: (q.me ? this.me.start : q.r.start) + 1, points: POINTS[i] || 0 }; });
  }
}
