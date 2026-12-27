// Four-wheel vehicle model: combined-slip tyres, aero load, 8-speed gearbox, limited-slip differential.
// Body axes: vx forward, vy left, r yaw rate (left positive). Heading 0 looks along -z.
import { tr } from './lang.js';
import { G } from './track.js';
import { shapeA } from './feel.js';

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const RHO = .6125, R = .36, WB = 3.4, A = 1.836, B = WB - A, TW = 1.6, CG = .3;
export const RATIOS = [16, 11.63, 9.15, 7.61, 6.51, 5.71, 5.12, 4.65];
export const LIMIT = 12300, SHIFT_AT = 11800, IDLE = 4200;
const TC_SHAPE = 1.5, TB = Math.tan(Math.PI / (2 * TC_SHAPE));
const grip = q => Math.sin(TC_SHAPE * Math.atan(TB * q));           // 1 at peak slip, fades when sliding

const ICE = 655e3;
export const SPEC = { mass: 808, inertia: 1080, cl: 6.0, cd: 1.3, mu: 1.86, ice: 655e3, ers: 165e3, battery: 4.4e6, stop: 1 };
/** Grip of each tyre against the amount of water on the road (0 dry, .5 rain, 1 downpour), how fast it wears and where it likes to be warm. */
export const TYRES = {
  soft: { name: tr('Soft@tyre'), key: 'S', col: '#ff3b30', mu: 1.028, wear: 1.95, win: 98, rain: [1, .70, .52] }, medium: { name: tr('Medium@tyre'), key: 'M', col: '#ffd23a', mu: 1, wear: 1, win: 100, rain: [1, .69, .50] }, hard: { name: tr('Hard@tyre'), key: 'H', col: '#f4f2ed', mu: .987, wear: .42, win: 104, rain: [1, .66, .48] },
  inter: { name: tr('Intermediate'), key: 'I', col: '#25d471', mu: 1, wear: 1, win: 80, rain: [.90, .82, .69] }, wet: { name: tr('Wet'), key: 'W', col: '#45a8ff', mu: 1, wear: .7, win: 74, rain: [.83, .795, .755] } };
/** A long race is harder on tyres than a short one: soft wins over three laps, medium and hard over eight or more. */
export const wearOver = laps => 1 + .42 * (1 - Math.exp(-(Math.max(3, laps) - 3) / 3.2));
export const wetGrip = (tyre, water) => { const r = TYRES[tyre].rain; return water < .5 ? r[0] + (r[1] - r[0]) * water * 2 : r[1] + (r[2] - r[1]) * (water * 2 - 1); };
/** What the lap simulator and the rivals need to know. */
/** Extra grip at low speed, so hairpins can be taken as tightly as the hands ask. k: how much. */
export const biteAt = (v, k) => { const t = Math.min(1, Math.max(0, (v - 18) / 47)); return 1 + k * (1 - t * t * (3 - 2 * t)); };
/** Each circuit runs its own wings: thin for Brianza, everything they have for Riviera. */
export function trim(cl, cd) { SPEC.cl = cl; SPEC.cd = cd; LIMITS.lift = RHO * cl; LIMITS.drag = RHO * cd; }
/** The player's car against the standard one of this circuit: downforce, drag and power as factors. The rivals never feel it. */
export function build({ down = 1, drag = 1, power = 1, stop = 1, pack = 1 } = {}) { SPEC.cl = LIMITS.lift / RHO * down; SPEC.cd = LIMITS.drag / RHO * drag; SPEC.ice = ICE * power; SPEC.stop = stop; SPEC.battery = 4.4e6 * pack; }
export const LIMITS = { flip: 6.5, mass: SPEC.mass, mu: SPEC.mu * .95, lift: RHO * SPEC.cl, drag: RHO * SPEC.cd, power: SPEC.ice * .93, vmax: 93, sag: .00214 };
/** Tyres pressed hard onto the road by the wings give less grip per newton: what is left of the sideways grip at speed v. */
export const sagAt = v => 1 - LIMITS.sag * Math.max(0, v - 33);

const crank = rpm => {                                                // Nm at the crank
  const x = rpm / 1000, p = x < 10.5 ? Math.max(.12, 1 - ((10.5 - x) / 9.4) ** 2 * .98) : 1 - (x - 10.5) ** 2 * .022;
  return SPEC.ice * p / (Math.max(rpm, 5200) * Math.PI / 30);
};

const surf = [                                                        // grip, rolling drag, bump height, and plough: soft ground holds a wheel back more the faster it goes
  { mu: 1, roll: .012, bump: 0, wet: 1 }, { mu: .96, roll: .014, bump: .35, wet: .76 }, { mu: .38, roll: .07, bump: .55, wet: .66, plough: 21 }, { mu: .56, roll: .34, bump: 1, wet: .9, plough: 52 }];
// Springs and dampers between the wheels and the body, about five and a half beats a second.
const SPRING = 235e3, DAMP = 4200, IP = 1000, IR = 230;

/** Hand to corner: a calm, steady middle that gets gradually sharper all the way to full lock. No sudden steps anywhere. */
export const shape = (h, v) => { const a = shapeA(v); return a * h + (1 - a) * h * h; };

export class Car {
  constructor(track) {
    this.track = track;
    // guide: how much the car follows the road by itself. brake: share of full brake force. ease: brakes build up with time.
    // trail: shares the front tyres' grip between braking and turning, like a good foot does. save: catches a slide before it becomes a spin.
    // bite: extra grip in slow corners. tuck: slows and tightens while the wheel is held right over. yaw: how firmly the car turns at the rate the hands ask for.
    this.assist = { abs: true, tc: true, stability: true, auto: false, guide: 0, brake: 1, ease: false, bite: 0, tuck: 0, yaw: 0, trail: 0, save: 0, limit: 0, air: 1 };
    this.tyre = 'medium'; this.water = 0; this.wearK = 0; this.fuel = 0; this.burn = 0;
    this.wheels = [[A, TW / 2], [A, -TW / 2], [-B, TW / 2], [-B, -TW / 2]].map(([x, y], i) => ({ x, y, front: i < 2, w: 0, a: 0, fz: 2000, slip: 0, kappa: 0, surf: 0, temp: 82, skin: 82, wear: 0, mu: 1, h: 0, h0: 0, h1: 0, dyn: 0, lock: 0, sx: 0, sy: 0 }));
    this.sus = { z: 0, p: 0, r: 0, vz: 0, vp: 0, vr: 0 };
    this.p = track.proj(); this.wp = track.proj(); this.events = [];
    this.place(0, 0, 0);
  }
  place(s, lat, speed = 0, gear = 1) {
    const q = this.track.pos(s, lat);
    Object.assign(this, { x: q.x, z: q.z, yaw: q.yaw, vx: speed, vy: 0, r: 0, ax: 0, ay: 0, gear, steer: 0, thr: 0, brk: 0, shiftT: 0, rpm: IDLE, battery: SPEC.battery, drs: false, boosting: false, tcCut: 0, impact: 0, clutch: 1, limiter: 0, pitch: 0, roll: 0, bump: 0, deployed: 0, rough: 0, since: 9, ask: 0, hand: 0, kf: 0, want: null, tuck: 0, wide: 0, kick: 0, jolt: 0, heave: 0, air: 1, draft: 0, dirty: 0, squeal: 0, spin: 0, plough: 0, slide: 0, shock: 0, scrape: 0, float: 0, hurt: 0 }); for (const k in this.sus) this.sus[k] = 0;
    for (const w of this.wheels) { w.w = speed / R; w.lock = 0; w.absT = 1; w.h = w.h0 = w.h1 = 0; w.fresh = 1; }
    this.track.project(this.x, this.z, q.i, this.p); this.y = this.p.y; this.hint = this.p.i; this.events.length = 0;
    { const T = this.track, h = i => T.y[(i + T.N) % T.N], i = this.p.i, a = {}, b = {}; this.slopePitch = Math.atan((h(i + 1) - h(i - 1)) / (2 * T.h)); T.pos(s, lat - 1, a); T.pos(s, lat + 1, b); this.slopeRoll = Math.atan((b.y - a.y) / 2); }
    this.vert = 0;
  }
  /** New tyres, warmed in their blankets. */
  fit(name, water = 0) { this.tyre = name; this.water = water; this.dry = 0; for (const w of this.wheels) { w.temp = w.skin = TYRES[name].win - 10; w.wear = 0; } }
  get speed() { return Math.hypot(this.vx, this.vy); }
  get kmh() { return this.speed * 3.6; }
  wheelRpm(g = this.gear) { return g > 0 ? Math.abs(this.wheels[2].w + this.wheels[3].w) / 2 * RATIOS[g - 1] * 30 / Math.PI : g < 0 ? Math.abs(this.wheels[2].w) * 15 * 30 / Math.PI : 0; }

  /** Sequential shift. Order: R, N, 1..8. Returns true when the gear went in. */
  shift(d) {
    if (this.shiftT > 0) return false;
    const g = this.gear + d;
    if (g > 8 || g < -1) return false;
    if (g === -1 && this.vx > 2.5) { this.events.push('refuse'); return false; }
    if (d < 0 && g > 0 && this.wheelRpm(g) > LIMIT + 250) { this.events.push('refuse'); return false; }  // would over-rev
    this.gear = g; this.since = 0; this.shiftT = d > 0 ? .035 : .06; this.events.push(d > 0 ? 'up' : 'down');
    // The box jolts the car: a shove as the next gear bites, a tug at the rear tyres as the engine spins up on the way down.
    if (g > 0) { const f = Math.min(1, this.vx / 30); if (d > 0) this.jolt = f * this.thr * (1.2 - g * .07); else { this.kick = .11; this.jolt = -f * .7; } }
    return true;
  }
  steerLimit() {                                                     // wheel angle that reaches peak front grip at this speed
    const v = Math.max(this.vx, 6), ay = SPEC.mu * .94 * (this.wheels[0].mu + this.wheels[1].mu) / 2 * (G + RHO * SPEC.cl * v * v / SPEC.mass);
    return Math.min(.36, Math.atan(WB * ay / (v * v)) + .105);
  }

  /** Extra grip the player's car gets at low speed, so hairpins can be taken as tightly as the hands ask. */
  bite(v) { return biteAt(v, this.assist.bite); }

  /** What the hands ask for is a corner, not a wheel angle: this finds the wheel angle for it, and never turns the front tyres past the point where they grip best. */
  helm(dt, hand) {
    const T = this.track, g = this.assist.guide * (1 - .5 * hand * hand), p = this.p, w = this.wheels, v = Math.max(this.vx, 4), v2 = v * v, mu = Math.min(1.03, (w[0].mu + w[1].mu) / 2) * (1 - this.dirty * .12) * this.bite(v);
    const top = LIMITS.mu * mu * (G + LIMITS.lift / SPEC.mass * v2), kMax = Math.min(top / v2, .1), h = Math.min(1, Math.abs(hand));
    let k = -Math.sign(hand) * shape(h, v) * kMax * 1.05, wide = 0;
    if (g && this.vx > 6) {
      const wrap = a => a - 2 * Math.PI * Math.round(a / (2 * Math.PI)), road = Math.atan2(-p.tx, -p.tz), kr = T.at(T.k, p.s + v * .16), err = wrap(road - this.yaw - Math.atan2(this.vy, v)), say = clamp((1.2 - Math.abs(err)) * 3, 0, 1);
      if (say > 0) {
        // Where the car will be in a moment: a hand steering it off the road loses some of its say, and the car is eased back.
        const soon = p.lat + v * Math.sin(err) * .6, out = soon > 0 ? 1 : -1, over = clamp(Math.abs(soon) - (out > 0 ? p.wR : p.wL) + 1.2, 0, 4), rail = Math.min(1, g * 1.25), k0 = k;
        if (k * out < 0) k *= 1 - rail * Math.min(1, over / 2.6);
        k += g * kr / Math.max(.5, 1 + kr * p.lat) + g * (1 - h) ** 2 * clamp(err / (v * .55), -.35 * kMax, .35 * kMax) + out * rail * Math.min(over * 7 / v2, .5 * kMax);
        k = k0 + (k - k0) * say; wide = say * Math.min(1, over / 1.8);
      }
    }
    // The corner itself is eased in and out, so the car never twitches from one path to another.
    this.kf += (clamp(k, -kMax * 1.05, kMax * 1.05) - this.kf) * (1 - Math.exp(-dt * 25)); k = clamp(this.kf, -kMax * 1.05, kMax * 1.05); this.want = clamp(k, -kMax, kMax) * v;
    this.wide += (wide * clamp((Math.abs(k) / kMax - .7) * 5, 0, 1) - this.wide) * Math.min(1, dt * 10); const need = k * v2 / top, x = clamp(need + (k * v - this.r) * .3, -.985, .985); this.ask = need;
    const push = this.assist.limit * clamp((h - .72) / .28, 0, 1) * clamp((Math.abs(need) - .7) * 4, 0, 1) * Math.sign(need), slip = .094 * (Math.tan(Math.asin(x) / TC_SHAPE) / TB + push), drift = Math.atan2(this.vy + this.r * A, v), slow = clamp((v - 5) / 6, 0, 1);
    return clamp(Math.atan(WB * k) * (1 - slow) + (drift + slip) * slow, -.46, .46);
  }

  /** input: steer -1 left..1 right, throttle 0..1, brake 0..1, boost, drs */
  update(dt, input) {
    const as = this.assist, T = this.track;
    let gas = input.throttle, brk = input.brake;
    if (input.raw) { const rate = (this.vx > 40 ? 1.5 : 2.4) * dt; this.steer += clamp(-input.steer * this.steerLimit() - this.steer, -rate, rate); this.want = null; this.hand += (clamp(-this.steer * 3.4, -1, 1) - this.hand) * Math.min(1, dt * 12); }
    else {
      this.hand = input.steer; this.steer += (this.helm(dt, input.steer) - this.steer) * (1 - Math.exp(-dt * 46));
      // Holding the wheel right over means "tighter": lift off and slow down until the car can follow.
      const t = clamp((Math.abs(input.steer) - .8) / .2, 0, 1) * as.tuck * clamp((this.vx - 13) / 9, 0, 1); this.tuck += (t - this.tuck) * Math.min(1, dt * 5);
      gas *= 1 - .85 * this.tuck; // One tyre, one amount of grip: what goes into turning is taken off the brakes, and off the throttle on the way out.
      { const use = Math.min(1, Math.abs(this.ask)); if (as.trail) { brk *= 1 - as.trail * (1 - Math.sqrt(Math.max(.10, 1 - use * use))); gas *= 1 - as.trail * .5 * use ** 4 * clamp((60 - this.vx) / 30, 0, 1); } }
      // Running wide with the tyres already at their limit: only less speed helps, so ease off for the driver.
      gas *= 1 - .9 * this.wide; brk = Math.max(brk, this.wide * as.guide * .5);
      if (this.tuck > .3) brk = Math.max(brk, (this.tuck - .3) * .55);
      if (input.brake > .02) gas = 0;
    }
    this.thr += clamp(gas - this.thr, -14 * dt, 7 * dt);
    this.brk += clamp(brk - this.brk, -12 * dt, (as.ease ? this.brk < .45 ? 5 : 1.5 : 9) * dt); this.since += dt;
    if (this.shiftT > 0) this.shiftT -= dt;
    if (as.auto && this.shiftT <= 0 && this.gear > 0) {
      const spinning = this.wheels[2].kappa > .25;
      if (this.rpm > SHIFT_AT - 100 && this.gear < 8 && !spinning && this.thr > .3 && this.since > .16) this.shift(1);
      // One gear at a time, each held long enough to hear; first is only for crawling.
      else if (this.gear > (this.vx < 15 ? 1 : 2) && this.since > (this.brk > .1 ? .2 : .32) && this.wheelRpm(this.gear - 1) < (this.brk > .1 ? 10700 : 9000)) this.shift(-1);
    }
    if (as.auto && this.gear <= 0 && input.throttle > .1 && !input.reverse) this.gear = 1;

    T.project(this.x, this.z, this.hint, this.p); this.hint = this.p.i;
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    let rough = 0; this.float = 0;
    for (const w of this.wheels) {
      const px = this.x - s * w.x - c * w.y, pz = this.z - c * w.x + s * w.y;
      T.project(px, pz, this.p.i, this.wp); w.surf = T.surface(px, pz, this.wp); w.gy = T.ground(px, pz, this.wp); w.px = px; w.pz = pz; this.under(w, this.wp, dt);
      rough = Math.max(rough, surf[w.surf].bump);
    }
    this.rough += (rough - this.rough) * Math.min(1, dt * 20);
    const g = this.wheels, slopeF = ((g[2].gy + g[3].gy) - (g[0].gy + g[1].gy)) / 2 / WB, slopeL = ((g[1].gy + g[3].gy) - (g[0].gy + g[2].gy)) / 2 / TW;
    // Extra load in dips, less over crests.
    const N = T.N, i = this.p.i, h = T.h * 8, yy = (T.y[(i + 8) % N] + T.y[(i + N - 8) % N] - 2 * T.y[i]) / (h * h);
    const load = clamp(1 + yy * this.vx * this.vx / G * .8, .55, 1.6);
    const sub = Math.max(1, Math.ceil(dt * 480)), q = dt / sub;
    this.sub = 0; this.subK = 1 / sub; this.dtU = dt; for (let k = 0; k < sub; k++) this.step(q, input, slopeF * G, slopeL * G, load);
    this.walls(); this.feel(dt, load);
    const gy = (g[0].gy + g[1].gy + g[2].gy + g[3].gy) / 4;
    // It climbs as fast as the road does; smoothing alone would leave it half a metre inside a steep hill at speed. gy is the ground where this step began.
    this.y += (gy - this.y) * Math.min(1, dt * 30) - (slopeF * this.vx + slopeL * this.vy) * dt;
    this.slopePitch = Math.atan(-slopeF); this.slopeRoll = Math.atan(slopeL);
    // Sprung body attitude, only for the eye.
    this.pitch += (clamp(this.ax, -55, 25) * .00042 - this.pitch) * Math.min(1, dt * 11);
    this.roll += (clamp(this.ay, -50, 50) * -.00055 - this.roll) * Math.min(1, dt * 11);
    this.impact *= Math.exp(-dt * 5); this.jolt *= Math.exp(-dt * 13); this.heave += ((load - 1) - this.heave) * Math.min(1, dt * 9);
    if (this.kick > 0) this.kick -= dt;
    let sq = 0, sp = 0; for (const w of g) { if (w.surf < 2) sq = Math.max(sq, w.slip); if (!w.front) sp = Math.max(sp, w.kappa); w.a += w.w * dt; }
    this.squeal = sq; this.spin = sp;
  }

  /** What one wheel stands on: height of the road's grain, water, rubber, heat and wear, all turned into one share of grip. */
  under(w, p, dt) {
    const T = this.track, sf = surf[w.surf], C = TYRES[this.tyre], v = Math.abs(this.vx), h = T.bumps(p, w.surf); w.h0 = w.h1; w.h1 += (h - w.h1) * (1 - Math.exp(-dt / .011)); if (w.fresh) { w.h0 = w.h1 = h; w.fresh = 0; }
    let g = sf.mu; if (this.water) { const lane = (p.lat - T.at(T.line, p.s)) / 1.5, W = w.surf ? this.water : this.water * (1 - this.dry * Math.exp(-lane * lane * .55)); g *= wetGrip(this.tyre, W) * (1 + (sf.wet - 1) * Math.min(1, this.water * 1.6));
      // The polished racing line is the slippery part of a wet road, and standing water lifts the tyre at speed.
      if (w.surf < 2) { const off = lane; g *= 1 + (.05 * Math.min(1, off * off) * this.water - .02 * this.water) * (1 - this.dry); const pool = T.pool ? T.pool(w.px, w.pz, p.s) * (1 - (.35 + .6 * this.dry) * Math.exp(-off * off * .45)) : 0; w.pool = pool; const lift = pool * clamp((v - 42) / 45, 0, 1) * this.water * (this.tyre === 'wet' ? .30 : .44); g *= 1 - lift; this.float = Math.max(this.float, lift); } }
    const cold = Math.max(0, Math.abs(w.temp - C.win) - 11), hot = Math.max(0, w.skin - C.win - 32); w.mu = g * C.mu * clamp(1 - cold * .0034, .88, 1) * clamp(1 - hot * .0016, .92, 1) * (1 - .09 * Math.min(1, w.wear) - .15 * Math.min(1, Math.max(0, w.wear - 1)));
  }
  /** What the driver's body, hands and ears get from all this. */
  feel(dt, load) {
    const w = this.wheels, v = this.speed, f = Math.max(w[0].surf < 2 ? w[0].slip : 0, w[1].surf < 2 ? w[1].slip : 0), up = (k, to, r) => { this[k] += (to - this[k]) * Math.min(1, dt * r); };
    up('plough', v > 9 ? clamp((f - .82) * 2.2, 0, 1) : 0, 14); up('slide', v > 7 ? clamp((Math.abs(Math.atan2(this.vy, Math.max(this.vx, 4))) - .035) * 12, 0, 1) : 0, 12);
    const j = Math.max(...w.map(q => Math.abs(q.h1 - q.h0))) / dt; up('shock', clamp(j * .9, 0, 1), 25); up('scrape', v > 45 && (load > 1.2 || this.sus.z < -.0085) ? 1 : 0, 12);
  }

  step(dt, input, gx, gy, load) {
    const S = SPEC, w = this.wheels, v2 = this.vx * this.vx + this.vy * this.vy, v = Math.sqrt(v2), as = this.assist, bite = this.bite(v), blend = 1 - as.bite;
    const M = S.mass + this.fuel, U = this.sus, foul = this.dirty * as.air, down = RHO * S.cl * v2 * (this.drs ? .88 : 1) * clamp(1 - U.z * 3, .94, 1.05), drag = RHO * S.cd * v2 * (this.drs ? .80 : 1) * (1 - this.draft * .27) * (1 + .10 * this.hurt);
    // Vertical loads: static + aero + weight transfer.
    const W = M * G * load, fA = down * (this.drs ? .47 : .425) * (1 - .25 * foul) * (1 - .34 * this.hurt), rA = down * (this.drs ? .53 : .575) * (1 - .12 * foul), long = M * this.ax * CG / WB, lat = M * this.ay * CG / TW;
    const Ff = Math.max(100, W * B / WB + fA - long), Fr = Math.max(100, W * A / WB + rA + long);
    const m = [Ff / 2 - lat * .54, Ff / 2 + lat * .54, Fr / 2 - lat * .46, Fr / 2 + lat * .46];

    // Road under the wheels: each spring pushes on its corner of the body and on its own tyre.
    this.sub = Math.min(1, (this.sub || 0) + this.subK); let Z = 0, P = 0, Q = 0;
    for (let i = 0; i < 4; i++) { const q = w[i], h = q.h0 + (q.h1 - q.h0) * this.sub, c = U.z + q.x * U.p + q.y * U.r, dc = U.vz + q.x * U.vp + q.y * U.vr, d = clamp(SPRING * (h - c) + DAMP * ((q.h1 - q.h0) / this.dtU - dc), -m[i] * .75, m[i] * .9 + 1500); q.dyn = d; Z += d; P += d * q.x; Q += d * q.y; }
    U.vz += Z / S.mass * dt; U.vp += P / IP * dt; U.vr += Q / IR * dt; U.z = clamp(U.z + U.vz * dt, -.05, .05); U.p = clamp(U.p + U.vp * dt, -.03, .03); U.r = clamp(U.r + U.vr * dt, -.05, .05);

    // Engine, clutch and gearbox.
    const ratio = this.gear > 0 ? RATIOS[this.gear - 1] : this.gear < 0 ? -15 : 0, wr = (w[2].w + w[3].w) / 2;
    const geared = Math.abs(wr * ratio) * 30 / Math.PI, launch = IDLE + this.thr * 5400;
    let drive = 0, slipClutch = false;
    if (ratio && this.shiftT <= 0) {
      slipClutch = geared < launch && this.brk < .5;
      const rpm = this.rpm = slipClutch ? this.rpm + (Math.max(launch, geared) - this.rpm) * Math.min(1, dt * 14) : Math.max(geared, IDLE * .9);
      this.limiter = rpm > LIMIT ? 1 : 0;
      let t = this.thr * (rpm > LIMIT ? 0 : crank(rpm)) * (this.launch ?? 1);
      if (as.tc) { const kr = Math.max(w[2].kappa, w[3].kappa); this.tcCut += (clamp((kr - (as.tc === 'soft' ? .1 : .075)) * 9, 0, .97) - this.tcCut) * Math.min(1, dt * 90); t *= 1 - this.tcCut; } else this.tcCut = 0;
      this.boosting = !!input.boost && this.thr > .6 && this.battery > 0 && v > 20;
      if (this.boosting) { t += S.ers / (Math.max(rpm, 6000) * Math.PI / 30) * (1 - this.tcCut); this.battery = Math.max(0, this.battery - S.ers * dt); }
      if (!slipClutch) t -= (1 - this.thr) * (62 + rpm * .0105) + (this.kick > 0 ? 70 : 0);        // engine braking
      drive = t * ratio * .95;
    } else {
      // Neutral or mid-shift: revs run to where the next gear will want them.
      const goal = ratio ? clamp(geared, IDLE, LIMIT) : IDLE + this.thr * (LIMIT - IDLE) * .97;
      this.rpm += (goal - this.rpm) * Math.min(1, dt * (ratio ? 60 : 9)); this.limiter = 0; this.boosting = false;
    }
    if (this.brk > .05 && v > 15) this.battery = Math.min(S.battery, this.battery + this.brk * 210e3 * dt);

    // Differential: preload plus torque-sensitive locking.
    const lockMax = 90 + Math.abs(drive) * .28, lock = clamp((w[2].w - w[3].w) * 130, -lockMax, lockMax);
    const engI = ratio && !slipClutch && this.shiftT <= 0 ? .032 * ratio * ratio / 2 : 0;
    const brakeT = this.brk * as.brake * SPEC.stop * (as.abs ? 11800 : 8600) * (1 + Math.min(.5, v2 / 8000));
    let Fx = 0, Fy = 0, Mz = 0;
    const cs = Math.cos(this.steer), sn = Math.sin(this.steer);
    for (let i = 0; i < 4; i++) {
      const q = w[i], sf = surf[q.surf], bx = this.vx - this.r * q.y, by = this.vy + this.r * q.x;
      const lo = q.front ? bx * cs + by * sn : bx, la = q.front ? -bx * sn + by * cs : by, ref = Math.max(Math.abs(lo), 3);
      const kp = .088, ap = q.front ? .094 : .083;
      const kappa = (q.w * R - lo) / ref, sx = kappa / kp, sy = -la / ref / ap, rho = Math.sqrt(sx * sx + sy * sy) + 1e-6;
      q.fz = Math.max(60, m[i] + q.dyn);
      const mu = bite * S.mu * (q.front ? .98 * (1 - .045 * this.hurt) : 1.075) * q.mu * clamp(1 - .035 * (m[i] - 2000) / 2000, .75, 1.08);
      const D = mu * q.fz, f = D * grip(rho) / rho, rs = Math.sqrt(sx * sx * blend * blend + sy * sy) + 1e-6, fx = f * sx / bite * (q.front ? 1 : .95), fy = as.bite ? D * grip(rs) / rs * sy : f * sy;
      // Wheel spin, solved semi-implicitly so it stays stable at low speed.
      const I = (q.front ? 1.25 : 1.6) + (q.front ? 0 : engI), K = D / bite * TB * TC_SHAPE / (kp * ref) * R * R / I;
      let tq = q.front ? 0 : drive / 2 + (i === 2 ? -lock : lock);
      let bt = brakeT * (q.front ? (as.abs ? .57 : .66) : (as.abs ? .43 : .34)) / 2;
      if (as.abs && v > 4) { q.absT = clamp((q.absT ?? 1) + (kappa < -.085 ? -60 : 26) * dt, .12, 1); bt *= q.absT; }
      let nw = q.w + dt * (tq - fx * R) / I / (1 + dt * K);
      const db = dt * bt / I / (1 + dt * K);
      nw = Math.abs(nw) <= db ? 0 : nw - Math.sign(nw) * db;
      q.w = nw; q.kappa = kappa; q.slip = v > 3 ? rho : 0; q.lock = bt > 200 && Math.abs(nw * R) < Math.abs(lo) * .4 && v > 6 ? 1 : 0;
      const work = Math.min(9e4, f * rho * .085 * v);
      // The surface heats in seconds, the body of the tyre in minutes.
      const wetF = this.water ? 1.7 : 1; q.skin += dt * (work * (q.front ? 6.6e-4 : 4.3e-4) + v * .15 - (q.skin - q.temp) * .55 - (q.skin - 28) * (.05 + v * .0040) * wetF); q.temp += dt * (q.skin - q.temp) * .045; if (this.wearK) q.wear += dt * work * this.wearK * TYRES[this.tyre].wear * (q.front ? 1.3 : 1);
      const roll = sf.roll * q.fz * clamp(lo, -1, 1) + (sf.plough ? sf.plough * lo : 0), tx = fx - roll;
      const X = q.front ? tx * cs - fy * sn : tx, Y = q.front ? tx * sn + fy * cs : fy;
      Fx += X; Fy += Y; Mz += q.x * Y - q.y * X;
    }
    Fx -= drag * (v > .1 ? this.vx / v : 0); Fy -= drag * (v > .1 ? this.vy / v : 0);
    if (as.stability && this.want !== null && v > 6) {                // the player's car: turn at the rate the hands ask for, and settle any slide smoothly
      const beta = Math.atan2(this.vy, Math.max(this.vx, 5)), on = clamp((v - 6) / 6, 0, 1), size = Math.abs(beta), away = Math.sign(beta) * (Math.max(0, size - (as.save > .9 ? .045 : .07)) * (22e3 + 20e3 * as.save) + Math.max(0, size - (as.save > .9 ? .10 : .15)) * 150e3);
      Mz += on * (clamp((this.want - this.r) * 34e3, -9e3, 9e3) * as.yaw + clamp(away + (size > .06 ? (this.r - this.want) * -7e3 * as.save : 0), -4e3 - 9e3 * as.save, 4e3 + 9e3 * as.save));
    } else if (as.stability && v > 9) {                                     // gentle yaw correction toward the steered path
      const want = clamp(this.vx * Math.tan(this.steer) / WB, -1, 1) * 1, cap = S.mu * (G + RHO * S.cl * v2 / S.mass) / v, ref = clamp(this.vx * Math.tan(this.steer) / WB, -cap, cap);
      const err = this.r - ref, over = Math.abs(this.r) > Math.abs(ref) || this.r * ref < 0;
      if (over && want !== undefined) Mz -= clamp(err * 9000, -5200, 5200);
      Mz -= clamp(Math.atan2(this.vy, Math.max(this.vx, 5)) * -14000, -5200, 5200) * (Math.abs(this.vy / Math.max(v, 1)) > .05 ? 1 : 0);
    }
    if (this.burn && this.fuel > 0) this.fuel = Math.max(0, this.fuel - this.thr * this.burn * dt);
    const ax = Fx / M + gx, ay = Fy / M + gy;
    this.ax += (Fx / M - this.ax) * Math.min(1, dt * 22); this.ay += (Fy / M - this.ay) * Math.min(1, dt * 22);
    let nvx = this.vx + (ax + this.r * this.vy) * dt, nvy = this.vy + (ay - this.r * this.vx) * dt;
    this.r += Mz / S.inertia * dt;
    if (v < 1.2 && this.thr < .02) { const f = Math.exp(-dt * (this.brk > .05 ? 40 : 3)); nvx *= f; nvy *= f; this.r *= f; if (this.brk > .05) for (const q of w) q.w *= f; }
    if (v < 4) { this.r *= Math.exp(-dt * 3); nvy *= Math.exp(-dt * 4); }
    this.vx = nvx; this.vy = nvy;
    this.yaw += this.r * dt;
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    this.x += (-s * nvx - c * nvy) * dt; this.z += (-c * nvx + s * nvy) * dt;
  }

  /** Impulse at a body point; n = world direction pushing the car away. */
  hit(nx, nz, px, pz, depth, fric = .35, bounce = .22, wall = 0) {
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw), S = SPEC;
    this.x += nx * depth; this.z += nz * depth;
    let wx = -s * this.vx - c * this.vy, wz = -c * this.vx + s * this.vy;
    const rx = px - this.x, rz = pz - this.z, w = this.r;             // yaw + rotates +z toward +x... velocity = w x r
    const ux = wx + w * rz, uz = wz - w * rx, vn = ux * nx + uz * nz;
    if (vn >= 0) return 0;
    const rn = rz * nx - rx * nz, j = -(1 + bounce) * vn / (1 / S.mass + rn * rn / S.inertia);
    const tx = -nz, tz = nx, vt = ux * tx + uz * tz, rt = rz * tx - rx * tz, jt = clamp(-vt / (1 / S.mass + rt * rt / S.inertia), -fric * j, fric * j);
    wx += (nx * j + tx * jt) / S.mass; wz += (nz * j + tz * jt) / S.mass;
    // Against a wall the car folds up instead of spinning like a coin: a graze scrubs, a square hit nearly stops it.
    if (wall) { const k = 1 - clamp((-vn - 9) / 26, 0, .9); wx *= k; wz *= k; }
    this.r = clamp(this.r + (rn * j + rt * jt) / S.inertia * (wall ? .38 : 1), -4, 4);
    this.vx = -s * wx - c * wz; this.vy = -c * wx + s * wz;
    this.impact = Math.min(1, Math.max(this.impact, -vn / 22));
    if (-vn > 1.2) { this.events.push('crash'); this.bang = { x: px, z: pz, nx, nz, v: -vn, along: Math.hypot(ux, uz), wall }; }
    if (-vn > 3.5) this.harm((-vn - 3) / (wall === 2 ? 13 : 30));                 // the front wing goes first
    return -vn;
  }
  /** Damage, from nothing to a car without a front wing. */
  harm(k) { const was = this.hurt; if (was < .12) this.hurtSide = this.p.lat < 0 ? -1 : 1; this.hurt = Math.min(1, this.hurt + Math.max(0, k)); if (this.hurt > .12 && this.hurt - was > .04) this.events.push('damage'); }
  walls() {
    const T = this.track, c = Math.cos(this.yaw), s = Math.sin(this.yaw), p = this.wp;
    if (Math.abs(this.p.lat) < Math.min(T.bar[0][this.p.i], T.bar[1][this.p.i]) - 3.6) return;
    for (const [bx, by] of [[2.75, .95], [2.75, -.95], [-2.1, .95], [-2.1, -.95]]) {
      const px = this.x - s * bx - c * by, pz = this.z - c * bx + s * by; T.project(px, pz, this.p.i, p);
      const side = p.lat > 0 ? 0 : 1, a = T.bar[side], lim = a[p.i] + (a[(p.i + 1) % T.N] - a[p.i]) * p.f, over = Math.abs(p.lat) - lim;
      if (over > 0) { const sg = p.lat > 0 ? 1 : -1; this.hit(p.tz * sg, -p.tx * sg, px, pz, Math.min(over, 1.5), .45, .14, bx > 0 ? 2 : 1); }
    }
  }
}
