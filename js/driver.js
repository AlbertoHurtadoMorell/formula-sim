// Rival cars and the autopilot. Both drive to the same braking and cornering limits as the player's car.
import { G } from './track.js';
import { LIMITS, biteAt, sagAt, SPEC, TYRES, wetGrip } from './car.js';
/** Rivals run on the same tyres as the player, low-speed grip included. */
export const RIVAL = { ...LIMITS, bite: .3, flip: 9 };
/** On a straight a rival's car is the player's car: the same engine, the same air, the same rolling tyres (roll), the same heavy parts to spin up in the low gears (spin), the same tow and wing, the same rev limiter (top), the same battery and what a lap puts back into it (charge).
    What sets a level apart is how well they brake, turn and get out of a corner. Checked by tools/dragrace.mjs. */
export const PULL = { roll: .0137, spin: .115, slow: .105, tow: .27, wing: .20, flat: .12, top: 98.9, charge: 128e3 };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

/** Fuel in kilos for one lap, and what everybody starts a race with. */
export const FUEL = 4.6, tank = laps => Math.min(60, 6 + laps * FUEL);

/** Drives the real physics car round the racing line: used behind the menu and for testing. */
export function autopilot(car, prof, out, pace = .95) {
  const T = car.track, p = car.p, v = Math.max(car.vx, 5), look = 5 + v * .3, t = T.pos(p.s + look, 0), lat = T.at(T.line, p.s + look);
  const tx = t.x - t.tz * lat, tz = t.z + t.tx * lat, dx = tx - car.x, dz = tz - car.z;
  const c = Math.cos(car.yaw), s = Math.sin(car.yaw), f = -s * dx - c * dz, l = -c * dx + s * dz, k = 2 * l / (f * f + l * l);
  const need = Math.atan(3.4 * k) + k * v * v * .0021 - car.r * .012;
  out.steer = clamp(-need / car.steerLimit(), -1, 1);
  const goal = Math.min(T.at(prof.brakeLimited, p.s + v * .06) * pace, T.at(prof.v, p.s + v * .06) * 1.03) * (1 - clamp((Math.abs(p.lat - T.at(T.line, p.s)) - .7) * .06, 0, .3)), e = goal - car.vx;
  out.throttle = clamp(e * .5 + .35, 0, 1) * clamp(2.3 - Math.abs(out.steer) * 1.9, .2, 1); out.brake = clamp(-e * .22 - .08, 0, 1);
  if (out.brake > 0.02) out.throttle = 0; out.raw = true;
  return out;
}

/** Rivals are solid to each other: wheel to wheel they move apart, nose to tail the one behind lifts, and nobody ever drives through anybody. */
export function separate(cars, dt) {
  for (let n = 0; n < 2; n++) for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) {
    const a = cars[i], b = cars[j]; if (a.gone || b.gone || (a.led && b.led)) continue; const d = a.prog - b.prog, l = a.lat - b.lat, near = Math.abs(l), far = Math.abs(d); if (far > 5.8 || near > 2.1) continue;
    const back = d > 0 ? b : a, lead = d > 0 ? a : b, T = a.track;
    if (far > 4 && near < 1.5) { if (back.bad || back.led) continue; back.v = Math.min(back.v, lead.v - (5.9 - far) * 3); if (far < 5.4) { const p = Math.min(5.4 - far, 9 * dt); back.prog -= p; back.place(); } continue; }
    const sg = l === 0 ? (a.id < b.id ? 1 : -1) : Math.sign(l), push = Math.min((2.1 - near) * .5, 5.5 * dt); let made = 0;
    for (const [q, s] of [[a, sg], [b, -sg]]) { if (q.bad || q.led) continue; const w0 = T.at(T.w[0], q.prog) - 1.05 + (q.over || 0), w1 = T.at(T.w[1], q.prog) - 1.05 + (q.over || 0), was = q.lat; q.lat = clamp(q.lat + s * push, -w1, w0); q.off += q.lat - was; made += Math.abs(q.lat - was); if (q.vy * s < 0) q.vy *= .8; q.place(); }
    if (back.led) continue; if (!n) back.v -= (near < 1.6 ? 14 : 2.5) * dt; if (near < 1.5 && made < push) back.v -= 22 * dt;                                 // no road left to move over: somebody has to give in
  }
}

/** The player always gets a full car's width and more: a rival alongside eases away early, and one that is behind backs out of the fight.
    What nobody gets is a rival who can be pushed off the road. If the player keeps moving over, he gives GIVE metres and then holds his lane. */
export const ROOM = 3.3, GIVE = 1.3;
export function giveRoom(cars, me, dt) {
  for (const r of cars) {
    if (r.gone || r.led || r.bad || r.over > 0) continue; const L = r.track.length, d = ((r.prog - me.prog) % L + L * 1.5) % L - L / 2, ml = me.lat + clamp((me.vl || 0) * .45, -1.6, 1.6), l = r.lat - ml, near = Math.abs(l); if (Math.abs(d) > 7.5 || near > ROOM) { r.shy = 0; r.gave = Math.max(0, (r.gave || 0) - dt * .9); continue; }
    if (Math.abs(d) > 5.6 && Math.abs(r.lat - me.lat) < 1.7) continue;   // nose to tail: following distance handles it
    const T = r.track, sg = Math.sign(r.lat - me.lat) || 1, w0 = T.at(T.w[0], r.prog) - 1.05, w1 = T.at(T.w[1], r.prog) - 1.05, was = r.lat, leant = (me.vl || 0) * sg > .3, beaten = d < -2.2;
    r.shy = Math.min(1, (r.shy || 0) + dt * 6); let go = Math.min((ROOM - near) * 6, 6.5) * r.shy * dt; if (leant && !beaten) go = Math.min(go, Math.max(0, GIVE - (r.gave || 0)));
    r.lat = clamp(r.lat + sg * go, -w1, w0); r.off += r.lat - was; if (leant && !beaten) r.gave = (r.gave || 0) + Math.abs(r.lat - was); if ((r.vy || 0) * sg < 0) r.vy *= Math.exp(-dt * 25);
    if (Math.abs(r.lat - me.lat) < 2.6 && (beaten || (d < 1.5 && !leant))) r.v = Math.max(8, r.v - 14 * dt);
  }
}

/** The player's car and a rival touching. car: { x, z, yaw, vx, vy }, vl: how fast the player moves across the road, to the right. Whoever drives into the other pays for it.
    Returns null, or { tail, hard, lean, dlat }: nose to tail or side by side, how hard, whether the player was the one leaning, and how far the player was moved across the road. */
export function touch(car, r, dt, vl = 0) {
  const dx = car.x - r.x, dz = car.z - r.z; if (dx * dx + dz * dz > 32) return null; const s = Math.sin(r.yaw), c = Math.cos(r.yaw), f = -s * dx - c * dz, l = -c * dx + s * dz, pf = 5.25 - Math.abs(f), pl = 1.95 - Math.abs(l); if (pf <= 0 || pl <= 0) return null; const T = r.track;
  // Against the traffic: both stop, and it is nobody's fault but the player's.
  const pv = car.vx * Math.cos(car.yaw - r.yaw); if (pv < -2) { const hard = r.v - pv, o = f > 0 ? 1 : -1; car.x -= s * pf * o; car.z -= c * pf * o; car.vx *= -.08; car.vy *= .3; r.v = Math.min(r.v, 4); r.place(); return { tail: true, mine: true, head: true, hard, lean: false, dlat: 0 }; }
  // Nose to tail only when well lined up; everything else is a side rub.
  if (pl > .9 && pf < 2.2) {
    const hard = Math.max(0, f > 0 ? r.v - car.vx : car.vx - r.v);
    if (f > 0) { r.prog -= pf; r.v = Math.max(5, Math.min(r.v, car.vx - 2)); }                                  // the rival ran up behind: he drops back, the player keeps going
    else { if (r.bad !== 4) r.prog += pf * .8; r.v = r.bad ? r.v : Math.min(92, Math.max(r.v, r.v + hard * .55)); if (hard > 0) car.vx -= Math.min(hard * .5, 6); car.x += s * pf * .2; car.z += c * pf * .2; }
    r.place(); return { tail: true, mine: f <= 0, hard, lean: false, dlat: 0 };
  }
  // l is metres to the left, lat metres to the right. A rival who is level or ahead stays where he is when the player steers into him.
  const sg = l > 0 ? 1 : -1, lean = vl * sg > .3 && f < 2.2, w0 = T.at(T.w[0], r.prog) - 1.05, w1 = T.at(T.w[1], r.prog) - 1.05, was = r.lat; let to = clamp(r.lat + sg * Math.min(pl * (lean ? .12 : 1), (lean ? 1 : 14) * dt), -w1 - (lean ? 0 : .8), w0 + (lean ? 0 : .8));
  if (r.bad || r.over > 0) to = was;
  r.lat = to; r.off += to - was; if ((r.vy || 0) * sg < 0) r.vy = 0;
  const left = Math.min(pl - Math.abs(to - was), (lean ? 12 : 5) * dt); if (left > 0) { car.x += -c * sg * left; car.z += s * sg * left; }
  const ys = Math.sin(car.yaw), yc = Math.cos(car.yaw), into = (-yc * -c + ys * s) * sg * car.vy; if (into < 0) car.vy *= Math.exp(-dt * 6);
  if (lean) { car.vx = Math.max(8, car.vx - 11 * dt); r.v = Math.max(8, r.v - 4 * dt); } else if (f > -1) r.v = Math.max(8, r.v - 20 * dt); r.place();
  return { tail: false, mine: lean, hard: 0, lean, dlat: left > 0 ? -sg * left : 0 };
}

/** Where the braking zones are and which way the road turns after them (+ is a left-hander; the speed profile counts the other way round). Rivals plan their attacks with this. */
export function plan(T, P) {
  const N = T.N, to = new Float32Array(N), turn = new Float32Array(N), v = P.v; let next = 0, dir = 1, found = false;
  for (let n = 2 * N; n-- > 0;) { const i = n % N, a = v[i], b = v[(i + 12) % N]; next += T.h;
    if (b < a - .8 && v[(i + N - 12) % N] <= a + .1) { let low = a, m = i; for (let q = 0; q < 400; q++) { const u = v[(i + q) % N]; if (u < low) { low = u; m = (i + q) % N; } else if (u > low + 3) break; } if (a - low > 11) { next = 0; dir = -Math.sign(P.k[(m + 8) % N]) || 1; found = true; } }
    to[i] = found ? next : 900; turn[i] = dir; }
  return { to, turn };
}

export class Rival {
  /** d: a driver from field.js. */
  constructor(track, i, d) { this.track = track; this.id = i; Object.assign(this, { name: d.name, code: d.code, team: d.team, no: d.no, d }); this.wall = .3; this.nerve = d.nerve; this.steady = d.steady; this.guard = d.guard; this.skill = 1; this.push = 1; this.ers = 0; this.q = {}; this.off = 0; this.offT = 0; this.mu = 1; this.wearLap = 0; this.water = 0; this.damp = 1; this.fuel = 0; this.reset(0, 0); }
  reset(prog, lat) {
    Object.assign(this, { prog, lat, v: 0, go: .15 + (1 - this.d.start) * .22 + Math.random() * .12, grab: .82 + this.d.start * .12 + Math.random() * .08, bump: 0, spinA: 0, done: 0, steer: 0, ax: 0, form: 0, formT: 4, slip: 0, move: 0, held: 0, drift: 0, lock: 0, brake: 0, zone: -1, cell: 1, wear: 0, since: 0, wide: 0, loss: 0, tow: 0, finT: 0, lapT: 0, best: 1e9, laps: 0, vy: 0, shy: 0, dive: 0, fate: 0, fateAt: 0, bad: 0, badT: 0, turnA: 0, dirA: 1, v0: 0, park: 0, parkLat: 0, over: 0, flagT: 0, out: 0, gone: 0, yel: 0, cool: 0, cover: 0 });
    this.off = lat - this.track.at(this.track.line, prog); this.offT = this.off; this.place(); }
  place() { const q = this.track.pos(this.prog, this.lat, this.q); this.x = q.x; this.z = q.z; this.y = q.y; this.yaw = q.yaw + (this.drift || 0); if (this.gone) { this.x = this.z = 1e5; return; }
    const T = this.track, sd = this.lat > 0 ? 0 : 1, wR = T.at(T.w[0], this.prog), wL = T.at(T.w[1], this.prog); if (Math.abs(this.lat) > (sd ? wL : wR) + 1) this.y = T.ground(this.x, this.z, { lat: this.lat, wR, wL, y: q.y }); }
  /** The way out of trouble: how far a car may stand from the middle of the road on side g (1 right, -1 left) before the barrier. */
  rim(g, s) { const T = this.track, i = g > 0 ? 0 : 1; let b = 1e9; for (const d of [-16, -8, 0, 8, 16]) b = Math.min(b, T.at(T.bar[i], s + d)); return Math.min(b - 1.7, T.at(T.w[i], s) + 3.4); }
  /** Loses the car: once round, to the outside of the corner, and there it stands for a moment. */
  spinOut(dir) { if (this.bad || this.out || this.done) return; this.bad = 1; this.badT = 0; this.v0 = Math.max(8, this.v); this.turnA = 0; this.dirA = dir || (Math.sign(this.track.at(this.track.k, this.prog)) || 1); this.fate = 0; this.flagT = 20; this.dive = this.slip = this.lock = 0; }
  /** Something breaks: the engine goes quiet and he looks for a place to leave the car. False if there is no such place ahead. */
  breakDown() {
    const T = this.track; let best = -1e9, at = 0, lat = 0; for (let d = 300; d < 1100; d += 20) for (const g of [1, -1]) { const s = this.prog + d, i = g > 0 ? 0 : 1, room = this.rim(g, s) - T.at(T.w[i], s); if (room < 1.25 || Math.abs(T.at(T.k, s)) > .006) continue; const m = room - d / 420; if (m > best) { best = m; at = s; lat = g * this.rim(g, s); } }
    if (best < -1e8) return false; this.bad = 3; this.badT = 0; this.park = at; this.parkLat = lat; this.fate = 0; this.flagT = 30; this.dive = this.slip = this.lock = 0; return true;
  }
  /** Everything a car does while it is not racing. bad: 1 spinning, 2 standing, 3 rolling to a stop, 4 parked for good. */
  trouble(dt, cars) {
    const T = this.track, L = T.length; this.badT += dt; this.flagT -= dt; this.brake = 0; this.tow = 0; this.steer *= Math.exp(-dt * 3); const was = this.lat;
    if (this.bad === 1) {
      const a = (this.v > 6 ? 11.5 : 8) * (1 - .35 * this.water); this.v = Math.max(0, this.v - a * dt); this.ax = -a; const u = 1 - this.v / this.v0; this.turnA = this.dirA * 6.2832 * u * u * (3 - 2 * u); this.drift = this.turnA; const edge = this.dirA * this.rim(this.dirA, this.prog); this.lat += clamp(edge - this.lat, -1, 1) * Math.min(8.5, this.v * .42) * dt; this.loss = .5; this.spinA += this.v * .4 * dt;
      if (this.v <= 0) { this.bad = 2; this.badT = 0; this.drift = this.turnA = 0; this.loss = 0; this.cool = .6 + Math.random() * 1.6; }
    } else if (this.bad === 2) {                        // waits until the road is clear, then goes on
      this.ax = 0; let clear = true; for (const o of cars) if (o !== this) { const d = ((o.prog - this.prog) % L + L * 1.5) % L - L / 2; if (d < 2 && d > -Math.max(45, o.v * 1.4) && o.v > 6) clear = false; }
      if ((this.badT > this.cool && clear) || this.badT > 9) { this.bad = 0; this.since = 5; this.cool = 0; this.flagT = 0; this.move = 0; this.over = Math.max(0, this.lat > 0 ? this.lat - (T.at(T.w[0], this.prog) - 1.15) : -this.lat - (T.at(T.w[1], this.prog) - 1.15)); this.off = this.offT = this.lat - T.at(T.line, this.prog); this.held = this.round = 0; }
    } else if (this.bad === 3) {
      const left = this.park - this.prog, want = Math.min(T.at(this.prof.brakeLimited, this.prog + this.v * .1) * .9, Math.sqrt(Math.max(0, left) * 7.5)), a = clamp((want - this.v) / dt, -22, -.6 - this.v * this.v * .0011); this.v = Math.max(left > 2 ? 2.4 : 0, this.v + a * dt); this.ax = a; this.loss = 0; this.drift *= Math.exp(-dt * 4);
      const k = clamp(1 - (left - 25) / 230, 0, 1), to = T.at(T.line, this.prog) * (1 - k) + this.parkLat * k, w0 = T.at(T.w[0], this.prog) - 1.1, w1 = T.at(T.w[1], this.prog) - 1.1, goal = left > 90 ? clamp(to, -w1, w0) : to; this.lat += clamp(goal - this.lat, -Math.min(3.4, this.v * .16) * dt, Math.min(3.4, this.v * .16) * dt); this.drift = clamp(-(this.lat - was) / Math.max(dt * Math.max(this.v, 6), .01), -.25, .25); this.spinA += this.v / .36 * dt;
      if (left < 1.2 || (left < 6 && this.v < .5)) { this.bad = 4; this.badT = 0; this.v = 0; this.ax = 0; if (!this.done) { this.out = 1; this.done = 1; this.finLaps = -1; this.finT = 1e6 - this.prog; } this.flagT = Math.min(this.flagT, 9); }
    } else { this.v = 0; this.ax = 0; }
    this.prog += this.v * dt; this.place();
  }
  /** A report from the device that drives this car: { t, prog, lat, v, vl, turn, brake, bad, flag, gone, wing }, t on the common race clock. One that comes too late to tell anything new is left out. */
  hear(q, now) {
    const n = this.net; if (q.t <= n.t && n.t - q.t < 5) return false; const d = q.t - n.t, a = d > .015 && d < 1 && n.at ? clamp((q.v - n.v) / d, -58, 20) : 0, k = clamp(q.v / Math.max(8, this.track.at(this.prof.v, q.prog)), .04, 1.1);
    n.a = (n.a || 0) + (a - (n.a || 0)) * (d < .06 ? .45 : .7); n.k = n.k == null || d > 2 || d < 0 ? k : n.k + (k - n.k) * Math.min(1, d * 2.5); Object.assign(n, q, { at: now, fresh: true }); return true;
  }
  /** Where a car must have got to since its last report. e: { p, v, l, vl, age }. At first it goes on as it was; then it brakes and turns as the road asks of it, at the pace its driver has shown. */
  guess(e, h) {
    const n = this.net, T = this.track; e.age += h; const w = clamp(1.5 - e.age / .2, 0, 1), lim = T.at(this.prof.v, e.p) * (n.k ?? 1), own = n.bad ? -9 : e.v > lim ? Math.max(-48, (lim - e.v) * 6) : Math.min(12 * (1 - (e.v / 105) ** 2), (lim - e.v) * 3), a = (n.a || 0) * w + own * (1 - w), v = Math.max(0, e.v + a * h);
    e.p += (e.v + v) / 2 * h; e.v = v; e.a = a; e.vl *= Math.exp(-h * 3.5); e.l += e.vl * h; if (e.age > .5 && !n.bad && e.v > 12) e.l += (T.at(T.line, e.p) - e.l) * Math.min(1, h * .7);
  }
  /** A car that is driven on another device. clock: the race clock now. It is shown where it must be by this moment, not where it was when the report left. If that was wrong by a little, the difference melts away while it drives; after a longer silence it gains or loses the distance on the road, as a car would. It only moves at once when nobody is there to see it. */
  follow(dt, clock, me) {
    const n = this.net, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)); let e = this.est; this.gone = n.gone ? 1 : 0; const snap = this.snap && n.fresh && clock - n.t < .5; if (snap) this.snap = false; // this picture stood still a while: be where the others are, at once
   
    if (!e || n.fresh) { const age = clamp(clock - dt - n.t, -.3, 3); e = this.est = { p: n.prog, v: n.v, l: n.lat, vl: n.vl, a: n.a || 0, age: 0, u: e?.u }; n.fresh = false; if (age < 0) { e.p += e.v * age; e.l += e.vl * age; } else for (let t = age; t > 1e-4; t -= .03) this.guess(e, Math.min(t, .03)); }
    let x = this.prog - e.p, y = this.lat - e.l; const L = this.track.length, off = p => me ? Math.abs(((p - me.prog) % L + L * 1.5) % L - L / 2) : 0; this.guess(e, dt);
    if (Math.abs(x) > 70 && off(this.prog) > 380 && off(e.p) > 380 || Math.abs(x) > 900 || snap) { this.prog = e.p; y = 0; e.u = e.v; }
    else { const big = Math.abs(x) > 12, cap = x > 0 ? .7 + e.v * (big ? .5 : .3) : 4 + e.v * (big ? .5 : .3), want = e.v - clamp(x * (big ? 1.6 : 5), -cap, cap), u = e.u ?? this.v; e.u = u + clamp(want - u, -95 * dt, 95 * dt); this.prog += e.u * dt; y -= clamp(y * Math.min(1, dt * 7), -6 * dt, 6 * dt); }   // it speeds up and slows down for it, but never harder than a car can
    this.lat = e.l + y; this.v += (e.v - this.v) * Math.min(1, dt * 14);
    this.ax += (e.a - this.ax) * Math.min(1, dt * 8); this.brake = e.age < .4 ? n.brake : e.a < -6 ? 1 : 0; this.drift = wrap(this.drift + wrap((e.age < .4 ? n.turn : 0) - this.drift) * Math.min(1, dt * 12)); this.steer = clamp(this.track.at(this.track.k, this.prog) * 3.4 - this.drift * .5, -.4, .4); this.spinA += (n.bad === 1 ? this.v * .4 : this.v / .36) * dt; this.since += dt; this.vy = 0;
    if (n.bad !== this.bad) { this.bad = n.bad; this.badT = 0; } this.badT += this.bad ? dt : 0; this.flagT = n.flag ? 1 : 0; this.loss = n.bad === 1 ? .5 : 0; this.go = 0; this.place();
  }
  /** The other device has fallen silent: from here on this car drives itself. */
  awake() { const T = this.track; this.est = null; Object.assign(this, { off: this.lat - T.at(T.line, this.prog), since: 5, go: 0, drift: 0, loss: 0, slip: 0, move: 0, dive: 0, vy: 0, held: 0, round: 0, cell: .5, yel: 0, over: Math.max(0, this.lat > 0 ? this.lat - (T.at(T.w[0], this.prog) - 1.15) : -this.lat - (T.at(T.w[1], this.prog) - 1.15)) }); this.offT = this.off; if (this.bad && this.bad !== 4) { this.bad = 0; this.flagT = 0; } }
  /** cars: everything on track with {prog, lat, v, me} */
  update(dt, cars, racing) {
    if (!racing) return;
    if (this.gone) return; if (this.go > 0) { this.go -= dt; return; } if (this.bad) { this.trouble(dt, cars); return; }
    const T = this.track, L = T.length, s = this.prog, v = this.v, P = this.prof, W = this.plan, ix = Math.floor((((s % L) + L) % L) / T.h) % T.N, toBrake = W.to[ix], turn = W.turn[ix]; this.since += dt;
    // Nobody is perfect: form wanders, and now and then a driver brakes too late, runs wide or steps too early on the throttle.
    if ((this.formT -= dt) < 0) { this.formT = 4 + Math.random() * 7; this.form = (Math.random() - .5) * .024 * (1.5 - this.steady); }
    const lim = T.at(P.brakeLimited, s + v * .05), k = Math.floor((((s % L) + L) % L) / 60), risk = (1.5 - this.steady) * (1 + this.water * 1.4) * (this.dive > 0 ? 2.5 : 1);
    if (k !== this.zone) { this.zone = k;
      if (this.fate && s > this.fateAt && this.since > 12 && !this.done && !this.yel) { const near = cars.some(o => o.me && Math.abs(((o.prog - s) % L + L * 1.5) % L - L / 2 + 14) < 32); if (!near) { if (this.fate === 2) { if (toBrake > 160 && v > 50 && !this.breakDown()) this.fate = 1; } else if (v > 18 && v < 48 && this.ax > 3 && Math.abs(T.at(T.k, s)) > .004) this.spinOut(); if (this.bad) return; } }
      if (this.slip <= 0 && this.since > 12) { if (v < 45 && this.ax > 4 && Math.random() < .010 * risk) this.loss = .7; } }
    this.slip -= dt; this.lock -= dt; this.loss -= dt; this.wide -= dt; this.dive -= dt; this.cool -= dt;
    // Tyres go off, fuel burns away.
    const age = 1 - .045 * Math.min(1, this.wear) - .075 * Math.min(1, Math.max(0, this.wear - 1)) + .006 * Math.min(1, this.since / 240); this.wear += this.v * dt / L * this.wearLap;
    let goal = lim * (this.skill + this.form) * this.damp * age * (this.slip > 0 ? 1.07 : 1) * (this.since < 14 ? .955 : 1), side = null, tow = 0, dirt = 0;
    goal = Math.min(goal, PULL.top); if (this.done) goal = Math.min(goal, 55); if (this.yel) goal *= .985;
    // Look at traffic ahead, alongside and behind.
    let away = false, near = 1e9, block = null, chase = 1e9, hunter = null, beside = null, you = null, youD = 0;
    for (const o of cars) { if (o === this || o.gone || (o.bad === 4 && Math.abs(o.lat - this.lat) > 2.4)) continue; const d = ((o.prog - s) % L + L * 1.5) % L - L / 2; if (o.me && (!you || Math.abs(d) < Math.abs(youD))) { you = o; youD = d; } if (d > 90 || d < -70) continue; const gap = Math.abs(o.lat - this.lat);
      if (d > 3 && d < 60 && gap < 2.3) tow = Math.max(tow, (1 - d / 62) * Math.min(1, (2.3 - gap) * 1.2)); if (d > 0 && d < 80 && gap < 2.5) dirt = Math.max(dirt, 1 - d / 80);
      if (d > -5.4 && d < 9 + Math.max(0, v - o.v) * 1.7 + v * .2 && gap < (o.me ? 4.4 : 3.2) && d < near) { near = d; block = o; }
      if (Math.abs(d) < 5.6) beside = o; else if (d < 0 && -d < 8 + v * .35 && -d < chase) { chase = -d; hunter = o; } }
    this.tow = tow; const kNow = Math.abs(T.at(T.k, s)); goal *= 1 - .014 * dirt * dirt * Math.min(1, kNow * v * v / 25);
    const w0 = T.at(T.w[0], s) - 1.15, w1 = T.at(T.w[1], s) - 1.15, line = T.at(T.line, s), straight = kNow < .0022, room4 = q => q < w0 && q > -w1;
    if (block) {
      // A car that stands or crawls is not a rival but an obstacle: everybody finds a way round it, from standing if need be.
      const o = block, still = o.v < 6 && this.since > 1.4 && lim > 14 && !this.done, room = q => Math.min(w0 - q, q + w1), free = still ? o.span || 2.35 : 0, wide = still ? Math.min(o.me ? 3.5 : 2.7, Math.max(free, Math.max(w0 - o.lat, o.lat + w1) - .1)) : o.me ? 3.6 : 2.7, a = o.lat + wide, b = o.lat - wide, pa = room(a), pb = room(b);
      // The inside of the next corner is worth most, and once out there a driver stays on that side. Side + is right; turn + is a left-hander.
      const want = q => Math.abs(q - this.lat) + (this.held && Math.sign(q - o.lat) !== this.held ? 1.8 : 0) - (toBrake < 420 && Math.sign(q - o.lat) === -turn ? 1.5 + this.nerve : 0);
      side = pa > 0 && (pb <= 0 || want(a) < want(b)) ? a : pb > 0 ? b : null;
      const overlap = Math.abs(o.lat - this.lat) < (o.me ? 2.9 : 2.1), gain = v - o.v, along = near < 5.5;
      // A move needs room before the corner. Too late for it: stay behind and line up the exit instead.
      const start = o.bad === 3 && side !== null || !this.yel && straight && toBrake > (along ? 0 : 30 + near * 2 - this.nerve * 30) && v > 30 && side !== null && (gain > -1.2 || this.wing || tow > .4);
      if (still) {
        const A = pa > -.3, B = pb > -.3; if (!this.round || (this.round > 0 ? !A : !B)) this.round = !A && !B ? 0 : !B ? 1 : !A ? -1 : Math.abs(a - this.lat) < Math.abs(b - this.lat) + (pb > pa + 1.5 ? -1.5 : 0) ? 1 : -1; side = this.round > 0 ? a : this.round < 0 ? b : null;
        const off = Math.abs(o.lat - this.lat), shut = off < Math.min(wide, 2.35) - .05; if (shut && near > 0) { const stop = near - 7.4; goal = Math.min(goal, stop > 0 ? Math.max(2.2, Math.sqrt(stop * 16)) : 0); if (near < 8.2 && v < 3) this.prog -= 1.5 * dt; } else goal = Math.min(goal, 17 + Math.max(0, off - 2.35) * 30); away = side !== null;
      } else if (o.me) {
        this.go2 = start && toBrake > (along ? 0 : 60 + near * 2); if (!this.go2 && near > 4.5) { side = null; const keep = (straight ? 7.4 : 8.2) + o.v * (straight ? .045 : .085); goal = Math.min(goal, o.v + (near - keep) * (overlap ? 1.1 : 1.5)); }
        else if (overlap && near > 0) goal = Math.min(goal, o.v + Math.max(-4, (near - 8.4) * 1.1));
      } else { if (!start && near > 5) { side = null; goal = Math.min(goal, o.v + (near - (straight ? 6.3 : 6.8) - o.v * .012) * 1.8); } else if (overlap && near > 0) goal = Math.min(goal, o.v + (near - 6.4) * (1.2 + this.nerve * .7)); }
      if (side !== null) this.held = Math.sign(side - o.lat);
      // Down the inside: the brave brake a few metres later and pay for it on the way out.
      if (along && this.held === -turn && toBrake < 60 && this.dive < -6 && this.nerve > .45 && !o.me) this.dive = 1.3; if (this.dive > 0) goal *= 1.018; if (overlap && near <= 0) goal *= .97;
    } else { this.held = this.round = 0;
      // One defensive move to the inside when somebody is about to try it, held until the corner. Against the player it takes a driver with the nerve for it, and the strength of the field decides how many have it.
      const inside = -turn, rim = inside > 0 ? w0 : w1, open = hunter && (hunter.lat - this.lat) * inside < 1.9;
      if (hunter && this.move <= 0 && this.cool <= 0 && !this.yel && straight && toBrake < Math.max(230, v * 4.2) && toBrake > 60 && hunter.v > v - 1.5 && chase > (hunter.me ? 9 : 0) && chase < (hunter.me ? 34 : 22) && open && this.guard > (hunter.me ? .74 - .21 * this.wall : .42)) { this.move = toBrake / Math.max(v, 20) + .35; this.cool = this.move + 4; this.cover = hunter.me ? line + (inside * Math.max(rim - .6, inside * line) - line) * (.38 + .55 * this.guard) : clamp(line - turn * 2.3 * this.guard, -w1, w0); }
      if (this.move > 0) { this.move -= dt; if (hunter && straight) { const alongside = hunter.me && chase < 8 && Math.abs(hunter.lat - this.lat) > 1.7; if (alongside && (hunter.lat - this.lat) * (this.cover - this.lat) > 0) this.cover = this.lat; side = this.cover; } else if (!hunter) this.move = 0; } }
    // Whatever else is going on, never arrive at the player's gearbox faster than the brakes can undo.
    if (you && !away && youD > 0 && youD < 70 && Math.abs(you.lat - this.lat) < 2.5) goal = Math.min(goal, you.v * (youD < 6.6 ? .94 : 1) + Math.sqrt(Math.max(0, youD - 6.6) * 24) * .55);
    // The player closing in fast from behind: hold a steady lane and leave the other half of the road open.
    if (you && youD < 0 && youD > -Math.max(10, (you.v - v) * 1.6) && !block && !(this.move > 0)) { const l = this.lat, sg = l >= you.lat ? 1 : -1, lane = you.lat + sg * 3.5; if (room4(lane) && Math.abs(l - you.lat) < 3.5 && you.v > v - 2) side = lane; else if (Math.abs(l - you.lat) >= 2.6) side = l; }
    // Two cars into a corner: leave the other one a lane. Off the line there is less grip and a tighter arc.
    if (beside && Math.abs(beside.lat - this.lat) > 1.7) { const sg = Math.sign(this.lat - beside.lat) || 1, lane = beside.lat + sg * (beside.me ? 3.5 : 2.5); if ((line - lane) * sg < 0) side = clamp(lane, -w1, w0); if (!straight && beside.prog > s + 1.5) goal *= .975; }
    if (this.wide > 0 && !straight && side === null) side = clamp(line + Math.sign(T.at(T.k, s)) * 2.6, -w1, w0);
    this.offT = side === null ? this.offT * Math.exp(-dt * (this.since < 9 ? .22 : .8)) : side - line;
    const reach = away ? Math.max(1.9, clamp(v * .12, .1, 4.5)) : clamp(v * .06, .1, 3.4); this.vy += (clamp((this.offT - this.off) * 1.8, -reach, reach) - this.vy) * Math.min(1, dt * 4); this.off += this.vy * dt;
    const old = this.lat; if (this.over > 0) this.over = Math.max(0, this.over - Math.min(2.6, v * .11) * dt); this.lat = clamp(line + this.off, -w1 - this.over, w0 + this.over);
    goal *= 1 - Math.min(.055, Math.abs(this.lat - line) * .009) * Math.min(1, kNow * 220);
    const cap = LIMITS, lift = cap.lift / cap.mass * v * v, grip = (G + lift) * cap.mu * this.mu * 1.03, latA = Math.abs(T.at(P.k, s)) * v * v / (biteAt(v, RIVAL.bite) * sagAt(v)), spare = Math.sqrt(Math.max(0, grip * grip - latA * latA));
    const open = this.wing && straight, roll = PULL.roll * (G + lift * (open ? 1 - PULL.flat : 1)), drag = cap.drag / cap.mass * v * v * (1 - tow * PULL.tow) * (open ? 1 - PULL.wing : 1), // The battery is for attacking and defending, never for strolling away. Braking fills it again.
      boost = this.ers && this.cell > .02 && v > 25 && goal > v + 1.5 && (tow > .25 || (chase < 16 && this.cell > .35)) ? this.ers : 0, heavy = 1 - PULL.spin - PULL.slow * clamp((62 - v) / 25, 0, 1), air = drag + roll, up = Math.min(((cap.power + boost * SPEC.ers) / (cap.mass * Math.max(v, 9)) * this.push - air) * heavy + air, (12.2 * this.mu + lift * .55) * (v < 30 ? this.grab : 1), spare * .86 + 1) * (this.loss > 0 ? .35 : 1) - air, down = grip * .92 + drag;
    const a = clamp((goal - v) / dt, -down, up / (1 + this.fuel / cap.mass)); this.fuel = Math.max(0, this.fuel - FUEL * v * dt / L); this.ax += (a - this.ax) * Math.min(1, dt * 8); { const on = this.ax < -9 ? 1 : this.ax > -3 ? 0 : this.brake; if (on && !this.brake && v > 45 && this.slip <= 0 && this.since > 12 && !this.done && Math.random() < .011 * risk) { this.slip = 1.1; this.lock = .7; this.wide = 2.4; } this.brake = on; }
    this.cell = Math.min(1, Math.max(0, this.cell + (boost ? -boost * SPEC.ers / SPEC.battery : a < -8 ? PULL.charge / SPEC.battery : 0) * dt));
    this.v = Math.max(0, v + a * dt); this.prog += this.v * dt;
    if (this.bump) { this.lat += this.bump * dt; this.off += this.bump * dt; this.bump *= Math.exp(-dt * 5); }
    const wag = this.slip > 0 && this.ax < -8 ? Math.sin(this.slip * 30) * .012 : this.loss > 0 ? Math.sin(this.loss * 13) * .07 : this.water && this.ax > 3 && v < 60 ? Math.sin(this.since * 9 + this.id) * .016 * this.water : 0;
    this.drift = clamp(-(this.lat - old) / Math.max(dt * Math.max(v, 8), .01), -.12, .12) + wag; this.spinA += (this.lock > 0 && this.ax < -8 ? this.v * .2 : this.loss > 0 ? this.v * 1.25 : this.v) / .36 * dt;
    this.steer = T.at(T.k, s) * 3.4 - wag * 1.4; this.place();
  }
}

/** One car alone for a flying lap, in seconds: used to set the field's pace for a circuit and the weather. */
export function solo(T, setup, laps = 1) {
  const r = new Rival(T, 0, { name: '', code: '', team: 0, no: 0, nerve: 0, steady: 1.5, guard: 0, start: 1 }); Object.assign(r, setup); r.reset(-500, T.at(T.line, -500)); r.go = 0; r.v = 45; r.since = 20; r.formT = 1e9; r.steady = 99; const none = [], dt = 1 / 30; let t = 0, n = 0;
  while (n < 9000 && r.prog < T.length * laps) { r.update(dt, none, true); if (r.prog >= 0) t += dt; n++; } return t / laps - (r.prog - T.length * laps) / Math.max(r.v, 1) / laps;
}
/** Finds the cornering pace that gives a lap of `goal` seconds. */
export function tune(T, setup, goal) { let a = .55, b = 1.12; for (let i = 0; i < 11; i++) { const m = (a + b) / 2; if (solo(T, { ...setup, skill: m }) > goal) a = m; else b = m; } return (a + b) / 2; }
