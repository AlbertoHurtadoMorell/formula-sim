// Touch, tilt, keyboard and gamepad, all reduced to one state object.
import { tilt, smooth } from './feel.js';
const $ = i => document.getElementById(i), clamp = (v, a, b) => v < a ? a : v > b ? b : v;

export class Input {
  constructor(stage) {
    this.state = { steer: 0, throttle: 0, brake: 0, boost: false, drs: false, reverse: false };
    this.stage = stage; this.pt = new Map(); this.keys = {}; this.shifts = []; this.taps = []; this.tilt = null; this.tiltT = -1e9; this.centre = 0; this.useTilt = false; this.latch = {}; this.ksteer = 0; this.boostOn = false; this.drsOn = false; this.clicks = 0; this.sens = 1; this.gyro = [0, 1, 2].map(() => ({ xx: 0, xy: 0, x: 0 })); this.gyy = 0; this.gw = 0; this.gt = 0; this.gr = null; this.axis = -1;
    const pad = $('pads'), opt = { passive: false };
    pad.addEventListener('pointerdown', e => { e.preventDefault(); this.down(e); }, opt); addEventListener('pointermove', e => { if (this.pt.has(e.pointerId)) { e.preventDefault(); this.move(e); } }, opt);
    for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => this.up(e));
    for (const n of ['touchstart', 'touchmove', 'contextmenu', 'gesturestart']) pad.addEventListener(n, e => e.preventDefault(), opt);
    addEventListener('keydown', e => { if (!this.active) return; const k = e.key.toLowerCase(); if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault(); if (e.repeat) return; this.keys[k] = 1;
      if (k === 'e' || k === 'x' || k === 'shift') this.shifts.push(1); if (k === 'q' || k === 'z' || k === 'control') this.shifts.push(-1); if (k === ' ') this.click(0); if (k === 'f') this.click(1); if (k === 'p' || k === 'escape') this.taps.push('pause'); if (k === 'r') this.taps.push('reset'); });
    addEventListener('keyup', e => { this.keys[e.key.toLowerCase()] = 0; }); addEventListener('blur', () => { this.keys = {}; });
    this.zones = ['boost', 'drs', 'up', 'dn', 'gas', 'brk', 'pad', 'steer'].map(i => $('z-' + i)); this.knob = $('knob'); this.rail = $('rail'); this.padEl = $('z-pad');
  }
  hit(e, only) { for (const z of this.zones) { if (only && !only.includes(z.id.slice(2))) continue; const r = z.getBoundingClientRect(), m = z.id === 'z-steer' || z.id === 'z-pad' ? 0 : 5; if (r.width && e.clientX >= r.left - m && e.clientX <= r.right + m && e.clientY >= r.top - m && e.clientY <= r.bottom + m) return z.id.slice(2); } if (only) return null; let best = null, far = 34; for (const z of this.zones) { const n = z.id.slice(2); if (n !== 'gas' && n !== 'brk') continue; const r = z.getBoundingClientRect(); if (!r.width) continue; const d = Math.hypot(Math.max(r.left - e.clientX, 0, e.clientX - r.right), Math.max(r.top - e.clientY, 0, e.clientY - r.bottom)); if (d < far) { far = d; best = n; } } return best; }
  /** Screen point to stage point: the stage is turned sideways when the phone is held upright. */
  pos(e) { return this.stage.classList.contains('turned') ? [e.clientY, innerWidth - e.clientX] : [e.clientX, e.clientY]; }
  down(e) {
    const z = this.hit(e), [x, y] = this.pos(e); if (!z) return; const p = { z, x0: x, x, y, y0: y, v: 0 };
    if (z === 'steer') { if ([...this.pt.values()].some(q => q.z === 'steer')) return; this.railAt(x, y); }
    this.pt.set(e.pointerId, p);
    if (z === 'pad') { p.pad = true; p.z = null; p.dir = 0; p.low = y; p.hist = [[performance.now(), x, y]]; this.press(p); }
    else if (z === 'up' || z === 'dn') this.gear(z, p); else if (z === 'boost') this.click(0); else if (z === 'drs') this.click(1); else if (z !== 'steer') this.pedal(p); this.paint();
  }
  /** Shows how hard each pedal is pressed, whatever presses it. */
  level(gas, brk) { const f = this.feet ??= [['#z-gas .ped', '#z-pad .ped:not(.br)'], ['#z-brk .ped', '#z-pad .ped.br']].map(q => ({ n: q.map(s => this.stage.querySelector(s)), v: -1 })); [gas, brk].forEach((v, i) => { if (Math.abs(f[i].v - v) > .015 || (v === 0 && f[i].v !== 0)) { f[i].v = v; for (const n of f[i].n) n.style.setProperty('--v', v.toFixed(2)); } }); }
  /** The steering rail appears under the thumb, wherever it lands. */
  railAt(x, y) { const r = this.rail, w = r.offsetWidth, h = r.offsetHeight, W = this.stage.clientWidth, H = this.stage.clientHeight; if (x === undefined) { r.style.transform = ''; return; } r.style.transform = `translate(${clamp(x - w / 2, 8, W / 2 - w) - r.offsetLeft}px,${clamp(y - h / 2, 8, H - h - 8) - r.offsetTop}px)`; }
  gear(z, p) { this.shifts.push(z === 'up' ? 1 : -1); this.onGear?.(z === 'up' ? 1 : -1); if (p && !p.pad) p.z = z; for (const n of [$('z-' + z), $('gs')]) { n.classList.remove('hit', 'hup', 'hdn'); void n.offsetWidth; n.classList.add(n.id === 'gs' ? 'h' + z : 'hit'); } }
  /** Thumb mode: brake on the left of the pad, throttle on the right, firmer toward the outer edges. */
  press(p) {
    const n = this.padEl, L = n.offsetLeft, W = n.offsetWidth, split = L + W * .42, d = p.x - split;
    if (!p.z || (p.z === 'gas' ? d < -9 : d > 9)) { p.z = d >= 0 ? 'gas' : 'brk'; this.paint(); }
    p.v = clamp(.55 + Math.abs(d) / (W * (p.z === 'gas' ? .58 : .42)) * 1.1, .55, 1);
  }
  /** Quick vertical flick = gear change. The thumb's return stroke is ignored, and the pedal stays down throughout. */
  flick(p, now) {
    const h = p.hist, last = h[h.length - 1]; if (now - last[0] > 80) { p.dir = p.only = 0; h.length = 0; h.push([now - 1, last[1], last[2]]); }
    h.push([now, p.x, p.y]); while (h.length > 2 && now - h[0][0] > 130) h.shift();
    // Measure from the turning point of the stroke, not its start, so quick repeats all register.
    let lo = h[0], hi = h[0]; for (const q of h) { if (q[2] >= lo[2]) lo = q; if (q[2] <= hi[2]) hi = q; } const rise = lo[2] - p.y, fall = p.y - hi[2], u = p.only ? p.only > 0 : rise >= fall, up = u ? rise : -fall, side = Math.abs(p.x - (u ? lo : hi)[1]);
    if (p.dir) { // already shifted once: wait for the thumb to come back before the next one the same way
      if ((p.y - p.low) * p.dir < 0) p.low = p.y; if ((p.y - p.low) * p.dir > 14) { p.only = p.dir; p.dir = 0; h.length = 0; h.push([now, p.x, p.y]); }
      return true;
    }
    if (Math.abs(up) > 22 && Math.abs(up) > side * 1.1) { const d = Math.sign(up); if (!p.only || p.only === d) { this.gear(d > 0 ? 'up' : 'dn', p); p.dir = d; p.only = 0; p.low = p.y; } return true; }
    return Math.abs(up) > 9;
  }
  move(e) {
    const p = this.pt.get(e.pointerId), [x, y] = this.pos(e); p.x = x; p.y = y; if (p.z === 'steer') return;
    // Thumb steering: a thumb that lands on Boost or DRS and slides sideways meant to steer. The button it touched on the way takes its press back.
    if (p.z === 'boost' || p.z === 'drs') { if (!this.useTilt && Math.abs(x - p.x0) > 10 && Math.abs(x - p.x0) > Math.abs(y - p.y0) && ![...this.pt.values()].some(q => q.z === 'steer')) { this.click(p.z === 'drs' ? 1 : 0); p.z = 'steer'; this.railAt(p.x0, p.y0); this.paint(); } return; }
    if (p.pad) { if (!this.flick(p, performance.now())) this.press(p); return; }
    // Tilt mode: each thumb may slide from its pedal to the gear button above it without lifting.
    const z = this.hit(e, ['up', 'dn', 'gas', 'brk']);
    if (z && z !== p.z && (z === 'up' || z === 'dn' || p.hold)) { if (z === 'up' || z === 'dn') { if (p.z === 'gas' || p.z === 'brk') p.hold = { id: p.z, v: p.v }; this.gear(z, p); } else { p.z = z; p.y0 = y - this.travel(z, p.hold.v); p.hold = null; } this.paint(); }
    if (p.z === 'gas' || p.z === 'brk') this.pedal(p);
  }
  /** Pressure is how far the thumb has slid since it landed, so it never matters where it lands. Throttle: full at once, less by sliding down. Brake: firm at once, all of it a little higher, less by sliding down. */
  pedal(p) { const gas = p.z === 'gas', k = Math.max(.85, Math.min(1.25, this.stage.clientHeight / 390)), up = gas ? 0 : 30 * k, dn = (gas ? 58 : 62) * k; if (p.y - p.y0 < -up) p.y0 = p.y + up; if (p.y - p.y0 > dn) p.y0 = p.y - dn; const d = p.y - p.y0; p.v = gas ? 1 - .85 * Math.max(0, d - 5) / (dn - 5) : d < 0 ? .85 - .15 * d / up : .85 - .75 * d / dn; }
  travel(z, v) { const k = Math.max(.85, Math.min(1.25, this.stage.clientHeight / 390)); return z === 'gas' ? (v > .995 ? 0 : 5 + (1 - v) / .85 * (58 * k - 5)) : v > .85 ? -(v - .85) / .15 * 30 * k : (.85 - v) / .75 * 62 * k; }
  up(e) { const p = this.pt.get(e.pointerId); if (!p) return; const q = p.hold || p; if (!p.pad && (q.id || q.z) && ['gas', 'brk'].includes(q.id || q.z)) this.latch[q.id || q.z] = { t: performance.now(), v: q.v }; this.pt.delete(e.pointerId); if (p.z === 'steer') this.railAt(); this.paint(); }
  paint() { const on = new Set([...this.pt.values()].map(p => p.z)); for (const z of this.zones) z.classList.toggle('on', on.has(z.id.slice(2))); this.padEl.classList.toggle('gas', on.has('gas')); this.padEl.classList.toggle('brk', on.has('brk')); }
  /** Boost (0) or rear wing (1): the switch itself, and a note for the driver's thumb. */
  click(i) { this.onClick?.(i); if (i) this.drsOn = !this.drsOn; else this.boostOn = !this.boostOn; this.clicks |= 1 << i; }
  clear() { this.pt.clear(); this.shifts.length = this.taps.length = 0; this.boostOn = this.drsOn = false; this.ksteer = 0; this.latch = {}; this.railAt(); this.paint(); this.level(0, 0); }

  /** Looks up, before any tap, whether this view may read phone movement: 'granted', 'prompt', 'denied', 'unavailable' or null when unknown. */
  async tiltState() {
    try { this.perm ??= await Promise.race([window.claude?.use?.('permissions'), new Promise(r => setTimeout(() => r(null), 4000))]) ?? null; return this.permState = this.perm ? await this.perm.state('motion') : null; } catch { return this.permState = null; }
  }
  /** Call from a tap. Resolves to 'ok', 'again' (allowed, but needs one more tap), 'denied' or 'none'. */
  async enableTilt() {
    if (this.tiltLive()) return 'ok';
    if (!window.DeviceMotionEvent || this.permState === 'unavailable') return 'none';
    if (this.perm && this.permState !== 'granted') { try { await this.perm.request(['motion']); } catch { return 'denied'; } const s = await this.tiltState(); if (s === 'unavailable') return 'none'; if (s === 'denied') return 'denied'; }
    if (DeviceMotionEvent.requestPermission) { try { if (await DeviceMotionEvent.requestPermission() !== 'granted') return 'denied'; } catch (e) { return this.perm && this.permState === 'granted' && e?.name === 'NotAllowedError' && !this.retried ? (this.retried = true, 'again') : 'none'; } }
    if (!this.listening) { this.listening = true; addEventListener('devicemotion', e => this.motion(e)); }
    for (let i = 0; i < 12 && !this.tiltLive(); i++) await new Promise(r => setTimeout(r, 100));
    return this.tiltLive() ? 'ok' : 'none';
  }
  tiltLive() { return this.tilt !== null && performance.now() - this.tiltT < 1500; }
  /** Steering angle = how far the phone is turned like a wheel, measured from gravity. Works for either landscape side. */
  motion(e) {
    const g = e.accelerationIncludingGravity; if (!g || g.x == null || g.y == null) return; this.tiltT = performance.now();
    const now = this.tiltT, dt = clamp((now - (this.mt || now - 16)) / 1000, .002, .1), flat = Math.hypot(g.x, g.y); this.mt = now;
    if (flat < 2) { if (this.tilt === null) this.tilt = 0; return; }                              // lying flat: no usable angle
    const a = Math.atan2(g.y, g.x), wrap = v => v - 2 * Math.PI * Math.round(v / (2 * Math.PI)); if (this.base === undefined) this.base = Math.abs(a) < Math.PI / 2 ? 0 : Math.PI;
    let d = wrap(a - this.base); if (Math.abs(d) > 2) { this.base = this.base ? 0 : Math.PI; d = wrap(a - this.base); this.tilt = null; }   // turned round to the other landscape side
    const w = this.learn(e.rotationRate, d, dt);
    if (this.tilt === null) { this.tilt = d; this.rate = 0; return; }
    // A shaken phone reads more or less than 1 g: trust gravity less while that lasts.
    const shake = Math.abs(Math.hypot(g.x, g.y, g.z || 0) - 9.81), trust = 1 / (1 + (shake > 1.2 ? shake - 1.2 : 0) * .8);
    if (w !== null) { this.tilt += w * dt; this.tilt += (d - this.tilt) * (1 - Math.exp(-dt * 4 * trust)); }
    else { // No gyroscope: smooth hard while the hands are still, hardly at all while they turn.
      this.gap = (this.gap || 0) + ((d - this.tilt) - (this.gap || 0)) * .3; this.tilt += (d - this.tilt) * (1 - Math.exp(-6.283 * dt * (2.6 + 11 * Math.min(1, Math.max(0, Math.abs(this.gap) - .026) * 20)))); }
  }
  /** Phones disagree about which gyroscope axis is which, its sign and its unit, so match it to the gravity angle while driving. Returns rad/s, or null until sure. */
  learn(r, d, dt) {
    const q = r && [r.alpha, r.beta, r.gamma]; if (!q || q.some(v => v == null || !isFinite(v))) return null;
    if (this.gr === null) { this.gr = d; return null; } q.forEach((v, i) => { this.gyro[i].x += v * .0174533 * dt; });
    if ((this.gt += dt) > .2) { const y = d - this.gr, keep = .97; this.gr = d; this.gt = 0; this.gyy = this.gyy * keep + y * y; let best = this.axis, fit = .62; this.gyro.forEach((o, i) => { o.xx = o.xx * keep + o.x * o.x; o.xy = o.xy * keep + o.x * y; o.x = 0; const c = o.xy * o.xy / (o.xx * this.gyy + 1e-9), k = Math.abs(o.xy / (o.xx + 1e-9)); if (o.xx > .02 && c > fit && k > .6 && k < 1.6) { fit = c; best = i; } }); if (this.axis >= 0 && fit === .62 && this.gyro[this.axis].xx > .1) best = -1; this.axis = best; if (best >= 0) { const o = this.gyro[best]; if (o.xx > .02) this.gain = o.xy / o.xx; } }
    return this.axis < 0 ? null : q[this.axis] * .0174533 * this.gain;
  }
  /** However the phone is held now becomes straight ahead. */
  recentre() { this.onCentre?.(); this.centre = this.tilt === null ? 0 : clamp(this.tilt, -.45, .45); }

  read(dt, speed) {
    const s = this.state, now = performance.now(), k = this.keys; let steer = 0, gas = 0, brk = 0, touch = false;
    for (const p of this.pt.values()) {
      if (p.z === 'steer') { const span = Math.min(110, this.stage.clientWidth * .125) / this.sens; let d = (p.x - p.x0) / span; if (d > 1.15) p.x0 = p.x - span * 1.15; if (d < -1.15) p.x0 = p.x + span * 1.15; steer = clamp(d, -1, 1); touch = true; }
      if (p.z === 'gas') gas = Math.max(gas, p.v); if (p.z === 'brk') brk = Math.max(brk, p.v); if (p.hold) p.hold.id === 'gas' ? gas = Math.max(gas, p.hold.v) : brk = Math.max(brk, p.hold.v);
    }
    // Tilt mode: a quick tap on a gear button right after lifting off the pedal does not cut that pedal.
    if (this.latch.gas && now - this.latch.gas.t < 160 && !brk) gas = Math.max(gas, this.latch.gas.v); if (this.latch.brk && now - this.latch.brk.t < 160 && !gas) brk = Math.max(brk, this.latch.brk.v);
    if (this.useTilt && this.tilt !== null && !touch) { const t = this.tilt - (this.centre || 0); steer = tilt(t, this.sens);
      // Arms sink or drift over a race: on a straight, a small steady lean slowly becomes the new middle.
      if (this.straight && Math.abs(t) < .09) this.centre = clamp((this.centre || 0) + t * dt / 7, -.6, .6); }
    const left = k.arrowleft || k.a, right = k.arrowright || k.d, goal = (right ? 1 : 0) - (left ? 1 : 0), rate = (goal === 0 || goal * this.ksteer < 0 ? 5.5 : 2.6) * dt; this.ksteer += clamp(goal - this.ksteer, -rate, rate); if (Math.abs(this.ksteer) > .001) steer = this.ksteer;
    if (k.arrowup || k.w) gas = 1; if (k.arrowdown || k.s) brk = 1;
    const g = navigator.getGamepads?.()[0]; if (g) { const a = g.axes[0] || 0; if (Math.abs(a) > .08) steer = Math.sign(a) * ((Math.abs(a) - .08) / .92) ** 1.5; gas = Math.max(gas, g.buttons[7]?.value || 0); brk = Math.max(brk, g.buttons[6]?.value || 0); const was = this.gp || {}, b = n => !!g.buttons[n]?.pressed; if (b(0) && !was.a) this.shifts.push(1); if (b(2) && !was.x) this.shifts.push(-1); if (b(1) && !was.b) this.click(0); if (b(3) && !was.y) this.click(1); if (b(9) && !was.s) this.taps.push('pause'); this.gp = { a: b(0), x: b(2), b: b(1), y: b(3), s: b(9) }; }
    // Steady hands are smoothed a lot, quick turns hardly at all: no tremor on the straights and no delay in the corners.
    steer = smooth(this.hands ??= {}, steer, dt);
    // The phone in the player's hands, when it is only the controller. Its page has already smoothed it.
    { const f = this.far; if (f && now - f.t < (f.keep || 450)) { if (Math.abs(this.ksteer) <= .001) steer = f.steer; gas = Math.max(gas, f.gas); brk = Math.max(brk, f.brk); } }
    const boost = this.boostOn;
    this.level(gas, brk); s.steer = steer; s.throttle = gas; s.brake = brk; s.boost = boost; s.drs = this.drsOn;
    this.knob.style.transform = `translateX(${steer * 100}%)`; return s;
  }
}
