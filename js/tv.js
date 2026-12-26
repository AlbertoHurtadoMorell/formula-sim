// Television: cameras beside the road and in the air, and the film of the race they are pointed at.
import * as THREE from '../lib/three.module.min.js';
import { BLIND } from './blind.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = (r, dt) => 1 - Math.exp(-r * dt);
/** Height of the picture in degrees for a lens on a 24 mm tall sensor. */
export const lens = mm => 2 * Math.atan(12 / mm) * 180 / Math.PI;

export class Director {
  /** pit: the side of the road the pit lane is on, 0 right or 1 left. */
  constructor(T, pit = 0, id = '') {
    const known = BLIND[id]; this.high = known?.heli || []; this.up = 0; this.T = T; this.posts = []; const N = T.N, h = T.h, bend = i => Math.abs(T.k[(i + N) % N]), at = []; let last = -1e9;
    // One camera outside every bend, more along the straights so nobody is out of sight for long.
    for (let i = 0; i < N; i++) { const k = bend(i); if (k > .006 && k >= bend(i - 6) && k > bend(i + 6) && (i - last) * h > 130) { at.push([i, T.k[i] > 0 ? 0 : 1]); last = i; } }
    const all = [...at]; for (let q = 0; q < at.length; q++) { const a = at[q][0], b = at[(q + 1) % at.length][0] + (q + 1 >= at.length ? N : 0), gap = (b - a) * h, n = Math.floor(gap / 300); for (let k = 1; k <= n; k++) { const i = Math.round(a + (b - a) * k / (n + 1)) % N; all.push([i, T.pit[i] ? 1 - pit : T.bar[0][i] > T.bar[1][i] ? 0 : 1]); } }
    if (!all.length) for (let i = 0; i < N; i += Math.round(250 / h)) all.push([i, 0]);
    let r = 7; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647;
    for (const [i, side] of all) { if (T.pit[i] && T.bar[side][i] < 12) continue; const sg = side ? -1 : 1, bar = T.bar[side][i], lat = sg * (bar > 16 ? bar - .9 : Math.min(bar - .7, Math.max(T.w[side][i] + 1.2, bar - 1.9))), p = T.pos(i * h, lat, {}), y = Math.max(p.y, this.floor(p.x, p.z, i)) + (bar > 16 ? 3.0 + rnd() * 1.4 : 2.2 + rnd() * .5), // On a street the camera stands in front of the fence and below the part of it that leans over the road.
        win = [0, 0];
      for (const [q, dir] of [[0, -1], [1, 1]]) for (let d = 10; d <= 230; d += 10) { if (!this.clear(p, y, i, dir * d)) break; win[q] = dir * d; }
      const cut = known?.posts[Math.round(i * h)]; if (cut === 0) continue;
      // A car that passes within a few metres would only be a blur: there the picture changes just before it arrives.
      const see = cut ? [...cut] : win; if (Math.abs(lat - T.line[i]) < 10) see[1] = Math.min(see[1], -6); if (see[1] - see[0] > 75) this.posts.push({ s: i * h, x: p.x, y, z: p.z, win: see }); }
    this.p = V3(); this.t = V3(); this.v = V3(); this.want = V3(); this.reset();
  }
  /** Height of the ground at a point near sample i. */
  floor(x, z, i) { const { T } = this, o = this.o ??= T.proj(); T.project(x, z, i, o); return T.ground ? T.ground(x, z, o) ?? o.y : o.y; }
  /** Does the line from a camera at sample i to the road d metres on stay inside the barriers and above the crests? */
  clear(p, y, i, d) {
    const { T } = this, N = T.N, n = Math.round(d / T.h), g = Math.sign(n), j = (i + n + N * 4) % N, X = T.x[j], Z = T.z[j], Y = T.y[j] + .7;
    for (const f of [.15, .3, .45, .6, .75, .9]) { const x = p.x + (X - p.x) * f, z = p.z + (Z - p.z) * f; let b = 1e12, m = i; for (let q = 0; q !== n; q += g) { const c = (i + q + N * 4) % N, e = (T.x[c] - x) ** 2 + (T.z[c] - z) ** 2; if (e < b) { b = e; m = c; } } const lat = (x - T.x[m]) * -T.tz[m] + (z - T.z[m]) * T.tx[m]; if (Math.abs(lat) > T.bar[lat > 0 ? 0 : 1][m] - .2 || y + (Y - y) * f < Math.max(T.y[m], this.floor(x, z, m)) + .3) return false; }
    return true;
  }
  reset() { this.shot = null; this.age = 0; this.n = 0; this.clock = 0; this.only = null; }
  /** Stays with one kind of picture: 'heli', 'chase', or null for the director's own choice. */
  hold(kind) { this.only = kind; this.shot = null; }
  /** What a helicopter sees at this place: 0 everything, 1 only from high above the street, 2 nothing, because there is a roof. */
  sky(s) { let v = 0; for (let i = 0; i < this.high.length; i += 2) if (s >= this.high[i]) v = this.high[i + 1]; return v; }
  /** The same for a car, with a second to spare for the climb. */
  roof(c) { const L = this.T.length, at = s => this.sky((s % L + L) % L); return Math.max(at(c.s), at(c.s + (c.v || 0) * 1.1)); }
  rel(s, q) { const L = this.T.length; let d = (s - q.s) % L; if (d > L / 2) d -= L; if (d < -L / 2) d += L; return d; }
  /** The next picture. c: the car being followed { x, y, z, yaw, v, s, lat }. */
  cut(c) {
    if (this.only) { this.shot = { kind: this.only === 'heli' && this.roof(c) === 2 ? 'chase' : this.only, post: null, side: 1, len: 1e9 }; this.age = 0; this.up = this.roof(c) ? 1 : 0; return true; }
    const { T } = this, n = this.n++, L = this.posts.filter(q => { const r = this.rel(c.s, q); return q !== this.shot?.post && r >= q.win[0] - 10 && r < Math.min(q.win[1] - 40, 30); }).sort((a, b) => Math.abs(this.rel(c.s, a) + 90) - Math.abs(this.rel(c.s, b) + 90));
    const free = [T.bar[0], T.bar[1]].map((b, k) => { let m = 99; for (let q = -.1; q < 5; q += .12) m = Math.min(m, T.at(b, c.s + c.v * q) + (k ? 1 : -1) * T.at(T.line, c.s + c.v * q), q < 1 ? T.at(b, c.s + c.v * q) + (k ? c.lat : -c.lat) : 99); return m; }), move = ['heli', 'side', 'nose', 'heli', 'chase'][(n / 3 | 0) % 5], kind = (n % 3 === 2 || !L.length) ? move : 'post', side = free[0] > free[1] ? 1 : -1;
    this.up = this.roof(c) ? 1 : 0; this.shot = { kind: kind === 'heli' && this.roof(c) === 2 ? 'nose' : kind === 'side' && Math.max(...free) < 7 ? 'nose' : kind, post: kind === 'post' ? L[0] : null, side, len: kind === 'post' ? 11 : 4.2 + n % 2 }; this.age = 0; return true;
  }
  rig(dt, c, cut) { this.arm ??= new Chase(); if (cut) this.arm.set = false; return this.arm.update(dt, c); }
  update(dt, c) {
    this.clock += dt; let cut = false; const s = Math.sin(c.yaw), k = Math.cos(c.yaw), P = q => { const r = this.rel(c.s, q); return r > q.win[1] + 4 || r < q.win[0] - 30; };
    const over = this.roof(c); this.up += ((over ? 1 : 0) - this.up) * ease(1.6, dt); const roof = this.shot && ((this.shot.kind === 'heli' && over === 2) || (this.only === 'heli' && this.shot.kind !== 'heli' && over !== 2));
    const lost = this.shot && !this.shot.post && Math.hypot(this.p.x - c.x, this.p.z - c.z) > 80;
    if (!this.shot || roof || lost || (this.age > 1.8 && (this.age > this.shot.len || (this.shot.post && P(this.shot.post)))) || (this.shot.post && Math.hypot(this.shot.post.x - c.x, this.shot.post.z - c.z) > 260)) cut = this.cut(c); this.age += dt;
    const { kind, post, side } = this.shot, f = (d, r, y) => V3(c.x - s * d + k * r, c.y + y, c.z - k * d - s * r), w = this.want; let mm = 40, rate = 9;
    if (post) { this.p.set(post.x, post.y, post.z); const lead = Math.min(c.v * .10, Math.hypot(post.x - c.x, post.z - c.z) * .05); w.set(c.x - s * lead, c.y + .5, c.z - k * lead); const d = this.p.distanceTo(w); mm = clamp(12 / (3.0 / d), 32, 420); rate = clamp(c.v / Math.max(d, 4) * 5, 11, 45); }
    else if (kind === 'heli') { const u = this.up, g = f(-31 + 22 * u, side * 14 * (1 - u), 23 + 15 * u + Math.sin(this.clock * .4) * 1.2); cut ? this.p.copy(g) : this.p.lerp(g, ease(1.7, dt)); w.copy(f(5 - 3.5 * u, 0, .3)); mm = 74 - 28 * u; rate = 5; }
    else if (kind === 'side') { const g = f(-.2 + Math.sin(this.age * .5) * 1.2, side * 4.6, .62); cut ? this.p.copy(g) : this.p.lerp(g, ease(16, dt)); w.copy(f(.35, 0, .48)); mm = 30; rate = 16; }
    else if (kind === 'nose') { const g = f(7.4, side * 1.1, .75); cut ? this.p.copy(g) : this.p.lerp(g, ease(18, dt)); w.copy(f(-1, 0, .55)); mm = 35; rate = 18; }
    else { const q = this.rig(dt, c, cut); this.p.copy(q.p); this.t.copy(q.t); this.mm = 12 / Math.tan(q.fov * Math.PI / 360); return { ...q, focus: 6, f: 9, still: .8, cut }; }
    if (kind === 'side' || kind === 'nose') this.p.y = Math.max(this.p.y, this.floor(this.p.x, this.p.z, Math.floor(c.s / this.T.h) % this.T.N) + .5);
    // Moving cameras ride with the car, so its own speed is carried over and only the change is smoothed.
    if (!cut && !post) { const g = V3(-s * c.v * dt, 0, -k * c.v * dt), q = 1 - ease(kind === 'heli' ? 2.4 : 17, dt); this.p.addScaledVector(g, q); this.t.addScaledVector(g, 1 - ease(rate, dt)); } else if (!cut) this.t.add(V3(-s * c.v * dt, 0, -k * c.v * dt).multiplyScalar(1 - ease(rate, dt)));
    if (cut) { this.t.copy(w); this.mm = mm; } else { this.t.lerp(w, ease(rate, dt)); this.mm += (mm - this.mm) * ease(mm < this.mm && post ? 9 : 3, dt); }
    // A hand on the tripod: a few hundredths of a degree, less the longer the lens.
    const d = this.p.distanceTo(this.t), e = d * .0011 * Math.min(1, 60 / this.mm), q = this.clock, t = this.t.clone(); t.x += Math.sin(q * 1.7) * e; t.y += (Math.sin(q * 2.3 + 1) + Math.sin(q * 5.1) * .3) * e; t.z += Math.cos(q * 1.3) * e;
    return { p: this.p.clone(), t, fov: lens(this.mm), focus: Math.hypot(this.p.x - c.x, this.p.y - c.y - .5, this.p.z - c.z), f: kind === 'heli' ? 22 : kind === 'post' ? 5.6 : 11, still: kind === 'heli' ? .35 : kind === 'post' ? .8 : .5, cut };
  }
}

/** The camera that rides behind the car, on an arm with a little give: it trails into a bend, drops back under power and closes up under the brakes. */
export class Chase {
  constructor() { this.set = false; this.p = V3(); this.t = V3(); }
  update(dt, c) {
    const turn = a => Math.atan2(Math.sin(a), Math.cos(a)), v = Math.max(0, c.v), pull = clamp((v - (this.v ?? v)) / Math.max(dt, .004), -45, 16); this.v = v;
    if (!this.set || Math.hypot(c.x - this.x, c.z - this.z) > 30) { this.set = true; this.yaw = c.yaw; this.w = 0; this.y = c.y; this.rate = 0; this.g = 0; this.lag = 0; this.n = 0; this.roll = 0; } this.x = c.x; this.z = c.z; if (dt <= 0) return this.shot(c, v);
    this.g += (pull - this.g) * ease(2.6, dt); const e = turn(c.yaw - this.yaw), was = this.yaw; this.yaw = turn(this.yaw + e * ease(5.2 + v * .035, dt)); this.w += (turn(this.yaw - was) / dt - this.w) * ease(6, dt);
    // The arm hangs from a spring: long swells of the road come through, single bumps only as a tremor.
    this.rate += ((c.y - this.y) * 130 - this.rate * 19) * dt; this.y += this.rate * dt; this.y = clamp(this.y, c.y - .45, c.y + .45); this.n += dt * (1 + v * .22); this.roll += (clamp(this.w * v * .0011, -.03, .03) - this.roll) * ease(4, dt); return this.shot(c, v);
  }
  shot(c, v) {
    const s = Math.sin(this.yaw), k = Math.cos(this.yaw), d = 6.25 + this.g * .032 + v * .006, buzz = Math.min(1, v / 85) ** 2 * .007, y = this.y + 1.72 + Math.sin(this.n * 3.1) * buzz + Math.sin(this.n * 7.7) * buzz * .5, a = 9 + v * .10, w = this.w * .9, S = Math.sin(this.yaw + w * .16), K = Math.cos(this.yaw + w * .16);
    this.p.set(c.x + s * d, y, c.z + k * d); this.t.set(c.x - S * a, this.y + .06 - v * .002, c.z - K * a); return { p: this.p.clone(), t: this.t.clone(), fov: 41 + Math.min(1, v / 92) ** 1.5 * 9, roll: this.roll };
  }
}

const STEP = .1, ME = 10, HIM = 5;
/** The race as it happened, ten notes a second for all twenty cars. */
export class Film {
  constructor(n) { this.n = n; this.t = []; this.a = []; this.lap = []; this.wait = 0; this.at = 0; }
  get end() { return this.t[this.t.length - 1] || 0; }
  record(dt, clock, car, prog, cars, note) {
    if ((this.wait -= dt) > 0 || this.t.length > 12000) return; this.wait = STEP; while (this.t.length && this.t[this.t.length - 1] >= clock) { this.t.pop(); this.a.pop(); this.lap.pop(); }
    const a = new Float32Array(ME + this.n * HIM); a.set([car.x, car.y, car.z, car.yaw, car.steer || 0, car.speed, prog, car.p.lat, car.rpm, car.hurt * (car.hurtSide || 1)]); cars.forEach((r, i) => a.set([r.prog, r.lat, r.v, r.brake || r.ax < -3 ? 1 : 0, r.drift || 0], ME + i * HIM)); this.t.push(clock); this.a.push(a); this.lap.push(note);
  }
  /** Puts every car where it was. Returns what the player's car was doing. */
  show(time, cars) {
    const T = this.t; let i = clamp(this.i || 0, 0, T.length - 2); while (i > 0 && T[i] > time) i--; while (i < T.length - 2 && T[i + 1] <= time) i++; this.i = i; const j = Math.min(T.length - 1, i + 1), A = this.a[i], B = this.a[j], P = this.a[Math.max(0, i - 1)], Q = this.a[Math.min(T.length - 1, j + 1)], k = clamp((time - T[i]) / Math.max(.001, T[j] - T[i]), 0, 1), L = n => A[n] + (B[n] - A[n]) * k, S = n => { const a = A[n], b = B[n], c = (b - P[n]) / 2, d = (Q[n] - a) / 2, q = k * k, w = q * k; return a * (2 * w - 3 * q + 1) + c * (w - 2 * q + k) + b * (3 * q - 2 * w) + d * (w - q); }, turn = n => A[n] + Math.atan2(Math.sin(B[n] - A[n]), Math.cos(B[n] - A[n])) * k;
    cars.forEach((r, m) => { const o = ME + m * HIM; r.prog = S(o); r.lat = S(o + 1); const v = L(o + 2); r.ax = B[o + 3] ? -12 : 2; r.brake = B[o + 3]; r.spinA += v * .1 * 0; r.v = v; r.drift = Math.abs(B[o + 4] - A[o + 4]) > 3 ? B[o + 4] : L(o + 4); r.gone = 0; r.place(); });
    return { x: S(0), y: S(1), z: S(2), yaw: turn(3), steer: L(4), v: L(5), prog: S(6), lat: L(7), rpm: L(8), hurt: A[9], lap: this.lap[i] };
  }
}
