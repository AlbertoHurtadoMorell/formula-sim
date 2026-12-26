// The rest of the calendar: fifteen more places built from map data, each with its own ground, light and landmarks.
import * as THREE from '../lib/three.module.min.js';
import { World, HAZE, aged, WOODS } from './world.js';
import { Venue } from './venue.js';
import { STYLE } from './city.js';
import { MeshBuilder, canvasTex, rand, merge, tint, at, strut } from './geo.js';

export const flat = (o = {}) => new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, ...o }), shine = (r, g, b, o = {}) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), side: THREE.DoubleSide, ...o });
const GRASS = (a, b, d1, d2, dry) => `float leafy=1.; vec3 green=mix(vec3(${a}),vec3(${b}),n1.g), dry=mix(vec3(${d1}),vec3(${d2}),n2.g); vec3 c=mix(green,dry,clamp(smoothstep(.5,.88,n0.g+n1.b*.32-.12)*${dry},0.,1.));`;
/** Bare ground with planted green on it. */
const SAND = (a, b, g1, g2) => `float leafy=smoothstep(.46,.54,sp.b); vec3 sand=mix(vec3(${a}),vec3(${b}),n1.g)*(.74+.48*n2.b)*(.86+.28*n3.r); vec3 c=mix(sand,mix(vec3(${g1}),vec3(${g2}),n1.g),leafy);`;
export const PAVE = `float leafy=smoothstep(.46,.54,sp.b); vec2 sq=p*mat2(.96,.28,-.28,.96)/1.4, sf=abs(fract(sq)-.5), sw2=fwidth(sq)*.7+.006; float jt=1.-(1.-smoothstep(.5-sw2.x-.01,.5-.004,sf.x))*(1.-smoothstep(.5-sw2.y-.01,.5-.004,sf.y)); jt*=1.-smoothstep(.12,.5,max(sw2.x,sw2.y)); vec3 pave=mix(vec3(.30,.285,.26),vec3(.21,.205,.20),n1.g)*(.8+.4*n2.b)*(.86+.28*n3.r)*(1.-.45*jt); vec3 c=mix(pave,mix(vec3(.038,.082,.018),vec3(.080,.122,.032),n1.g),leafy);`;

/** What every one of them shares: gear, bridges and stands placed by rule instead of by hand. */
export class Place extends Venue {
  fenced(side, i) { return this.built[side].has(i) || (side === this.ps && this.track.pit[i]) || Math.sin(Math.floor(i * this.track.h / 190) * 12.99 + side * 47.3) * 43758.5 % 1 > -.1; }
  calm(s, r = 45) { const T = this.track; let m = 0; for (let d = -r; d <= r; d += 6) m = Math.max(m, Math.abs(T.at(T.k, s + d))); return m; }
  get places() {
    if (this._pl) return this._pl; const T = this.track, r = rand(41), gear = [], bridges = []; for (let s = 380, k = 0; s < T.length - 260; s += 300 + r() * 170, k++) { let side = r() < .5 ? 0 : 1; if (this.built[side].has(Math.round(s / T.h))) side = 1 - side; if (!(side === this.ps && T.pit[Math.round(s / T.h)])) gear.push([s, side, k % 3]); }
    for (let q = 0; q < 3; q++) { let best = 0, bv = 1; for (let s = T.length * (.12 + q * .28); s < T.length * (.34 + q * .28); s += 20) { const v = this.calm(s, 60) + r() * .0004; if (v < bv) { bv = v; best = s; } } if (bv < .004) bridges.push([best, q * 2]); } return this._pl = { bridges, gear };
  }
  /** Extra stands: [from, to, side, depth, top, roof]; a side left out means the outside of the bend. */
  get seats() { return []; }
  pickStands(l) {
    const T = this.track, near = (s, side) => l.some(q => { if (q.side !== side) return false; const h = T.h * 2, a = q.i[0] * h, b = q.i.at(-1) * h; return a <= b ? s > a - 40 && s < b + 40 : s > a - 40 || s < b + 40; }), out = [...l];
    for (const [a, b, sd, depth = 12, top = 9, roof = 0] of this.seats) { const m = (a + b) / 2, side = sd ?? (T.at(T.k, m) > 0 ? 0 : 1); if (near(m, side)) continue; const s = this.st('Stand', side, a, b, depth, top, roof); if (s.i.length > 3) out.push(s); } return out;
  }
  /** Where something at x east, y north stands on the ground. */
  spot(x, y) { const T = this.track, b = T.bounds; return [x, x > b[0] && x < b[2] && y > b[1] && y < b[3] ? T.gridY(x, -y) : this.farY(x, -y), -y]; }
  put(geo, mat, p, o = {}) { const m = this.add(geo, mat, o); m.position.set(...p); m.rotation.y = o.turn || 0; m.updateMatrix(); m.frustumCulled = o.cull ?? true; return m; }
  /** A big observation wheel. */
  ferris([x, y, z], R, turn, col = 0xe9ebee, lit = null) {
    const o = [new THREE.TorusGeometry(R, R * .012, 6, 90), new THREE.TorusGeometry(R * .94, R * .007, 6, 90)].map(g => tint(g, col)); for (let k = 0; k < 28; k++) { const a = k / 28 * 6.2832, c = Math.cos(a), s = Math.sin(a); o.push(tint(strut([0, 0, 0], [c * R, s * R, 0], R * .0022, 1, 4), 0xb8bcc0), tint(new THREE.CapsuleGeometry(R * .035, R * .03, 3, 8), lit ? 0xffffff : k % 2 ? 0xd8403a : 0x2f6fc0, at(c * R * 1.055, s * R * 1.055, 0))); }
    const n = R * .3; for (const e of [-1, 1]) for (const f of [-1, 1]) o.push(tint(strut([0, 0, e * 3], [f * R * .42, -R * 1.12, e * n], R * .014, R * .02, 6), 0xd4d7da)); o.push(tint(new THREE.CylinderGeometry(R * .03, R * .03, 9, 12).rotateX(Math.PI / 2), 0xc4c8cc));
    this.put(merge(o), lit ? shine(...lit, { vertexColors: true }) : aged(this.u, flat()), [x, y + R * 1.12, z], { turn, cast: !lit, cull: false });
  }
  /** Towers on the horizon. list: [compass bearing, half width in degrees, height share, how many]. */
  city(R, H, list, y = -12, seed = 9) {
    const r = rand(seed), night = !!this.look.night; return this.skyline(R, H, 4096, (x, w, h) => { x.clearRect(0, 0, w, h); for (const [b, half, top, n] of list) for (let i = 0; i < n; i++) { const d = (r() + r() + r()) / 1.5 - 1, X = (((.5 - (b + d * half) / 360) % 1) + 1) % 1 * w, W = 4 + r() * 11, t = h * top * (.18 + .82 * (1 - d * d) * r() ** 1.3);
      if (night) { x.fillStyle = 'rgb(20,18,26)'; x.fillRect(X, h - t, W, t); for (let q = h - t + 3; q < h - 2; q += 4) for (let k = 1; k < W - 2; k += 3) if (r() < .42) { x.fillStyle = r() < .6 ? 'rgba(255,205,135,.9)' : 'rgba(180,210,255,.85)'; x.fillRect(X + k, q, 1.5, 1.6); } } else { const l = 168 + r() * 70 | 0; x.fillStyle = `rgba(${l},${l + 3},${l + 9},.72)`; x.fillRect(X, h - t, W, t); x.fillStyle = 'rgba(96,112,132,.34)'; for (let q = h - t + 3; q < h; q += 4) x.fillRect(X + 1, q, W - 2, 1.4); x.fillRect(X + W * .6, h - t, W * .4, t); } } }, y);
  }
}

// ---------- Southlake: a parkland lake with the city behind it ----------
export class Southlake extends Place {
  get fronts() { return [[STYLE.plain], [STYLE.modern, STYLE.glass, STYLE.plain, STYLE.shed], [STYLE.glass, STYLE.modern, STYLE.glass]]; }
  get wild() { return .05; } get banks() { return .5; } get sign() { return 'SOUTHLAKE'; } get wood() { return WOODS.med; } kind(k, r) { const q = r(); return k === 0 ? 1 : k === 1 ? 3 : q < .5 ? 0 : 2; }
  get waterCol() { return [[.030, .060, .062], [.048, .080, .070]]; }
  get soil() { return GRASS('.070,.105,.022', '.135,.160,.040', '.240,.215,.095', '.180,.175,.065', '.55'); }
  get country() { return [[.17, .165, .085], [.11, .135, .05], [.035, .050, .022], .45]; }
  get walls() { return [[0xe2d8c8, 0xb8785a, 0xd9cfc0, 0x9c6a52, 0xeae6dc], [0xe6e4de, 0xcfd2d2, 0xb9bec2, 0xd8c9b0, 0x9aa6ae], [0xb9c6cf, 0x8fa3b3, 0xdfe2e4, 0xa6b0b8]]; }
  get roofs() { return [0x9c5236, 0x6e7276, 0x8a8d90, 0xa85c40]; }
  get seats() { return [[5060, 5240, 1, 15, 13, 1], [330, 430, , 12, 9], [1080, 1170], [1440, 1530], [3400, 3510], [4090, 4200], [4640, 4730], [4800, 4890, , 13, 10]]; }
  ridges() { this.ridge(5200, 10, 34, .82, 12, .2, [.09, .10, .06], [.04, .055, .03]); }
  marks() { this.over(640, { width: 3.4, ad: 1 }); this.finish(); this.city(3500, 330, [[8, 15, .92, 110], [350, 40, .30, 150], [40, 60, .16, 120]]); }
}

// ---------- Jiangnan: two glass galleries over the main straight ----------
export class Jiangnan extends Place {
  get fronts() { return [[STYLE.modern], [STYLE.shed, STYLE.modern, STYLE.shed, STYLE.glass], [STYLE.modern, STYLE.glass]]; }
  get wild() { return .04; } get banks() { return .2; } get sign() { return 'JIANGNAN'; } get wood() { return WOODS.park; } kind(k, r) { const q = r(); return k === 1 ? 1 : q < .5 ? 2 : 3; }
  get waterCol() { return [[.045, .062, .046], [.062, .076, .055]]; } get bankCol() { return 0x9a9484; }
  get soil() { return GRASS('.062,.095,.024', '.115,.140,.040', '.185,.175,.080', '.150,.155,.066', '.45'); }
  get country() { return [[.125, .145, .065], [.10, .125, .055], [.040, .058, .026], .4]; }
  get walls() { return [[0xe6e2d8], [0xdedcd6, 0xc9ccd0, 0xb4bcc2, 0xe8e4da], [0xdfe2e4, 0xb8c6cf]]; }
  get seats() { return [[440, 560, , 13, 10], [1340, 1420], [2150, 2250], [2480, 2580]]; }
  ridges() {}
  marks() {
    const T = this.track, pb = this.data.PIT_BUILDING, o = [], mat = aged(this.u, flat());
    for (const j of [pb.i0 * 2 + 12, pb.i1 * 2 - 12]) { const i = (j + T.N) % T.N, a = this.P(i, 0), len = 74, turn = Math.atan2(-T.tx[i], -T.tz[i]), g = merge([tint(new THREE.BoxGeometry(len * 1.5, 1.1, 17), 0xe4e7e9, at(0, 3.2, 0)), tint(new THREE.BoxGeometry(len * 1.5, 1.3, 17), 0xe4e7e9, at(0, -2.6, 0))]), band = new THREE.BoxGeometry(len * 1.46, 4.9, 15.4);
      this.put(merge([g, tint(band, 0x2c4356)]), mat, [a[0], a[1] + 27, a[2]], { turn, cast: true, receive: true }); for (const e of [-42, -30, 34, 46]) for (const f of [-5, 5]) { const c = this.Q(i, e), d = [T.tx[i], T.tz[i]]; o.push([c, d, f]); } }
    const m = this.mb = new MeshBuilder(); for (const [c, d, f] of o) m.box([c[0] + d[0] * f, c[2] + d[1] * f], d, 1.4, 1.4, c[1] - 1, c[1] + 25, 0xd9dcde); this.over(4080, { width: 5, ad: 2 }); this.finish(); this.city(3400, 200, [[120, 60, .7, 260], [20, 120, .34, 260]]);
  }
}

// ---------- IseBay: a figure of eight in wooded hills, with a fairground at its side ----------
export class IseBay extends Place {
  get fronts() { return [[STYLE.plain], [STYLE.modern, STYLE.shed, STYLE.plain], [STYLE.modern]]; }
  get wild() { return .12; } get banks() { return .55; } get sign() { return 'ISE BAY'; } get wood() { return WOODS.forest; } kind(k, r) { return k === 0 ? r() < .6 ? 3 : 0 : k === 1 ? 2 : 3; } get under() { return 2; }
  /** Nobody stands on the slopes of the crossover. */
  empty(side, j) { const C = this.track.data.DATA.cross; return !!C && C.some(i => Math.abs(j - i * 2) < 60); }
  get waterCol() { return [[.032, .052, .038], [.050, .068, .046]]; }
  get soil() { return GRASS('.062,.098,.020', '.118,.150,.036', '.215,.200,.080', '.165,.168,.058', '.5'); }
  get country() { return [[.11, .13, .055], [.09, .12, .045], [.022, .040, .016], .85]; }
  get walls() { return [[0xe9e6de, 0xd6d0c4, 0xbfc4c6, 0xe4d8c2], [0xe6e4de, 0xcfd2d2, 0xd8cdb9], [0xdfe2e4]]; } get roofs() { return [0x4a4f58, 0x5c5f66, 0x3f4349, 0x7a5a48]; }
  get seats() { return [[5560, 5790, 1, 18, 15, 1], [14, 180, 1, 17, 13, 1], [520, 660, , 13, 10], [1040, 1180, , 12, 9], [1300, 1420, , 12, 9], [1560, 1660], [2290, 2350], [2720, 2820, , 13, 10], [3640, 3760, , 13, 10], [5230, 5330, , 14, 11]]; }
  ridges() { this.ridge(4700, 90, 330, .86, 14, .9, [.10, .115, .08], [.035, .055, .03], 4.4); this.ridge(2900, 30, 80, .55, 10, .3, [.05, .065, .032], [.02, .036, .016], 4.4); }
  marks() {
    const T = this.track, C = T.data.DATA.cross, m = this.mb = new MeshBuilder();
    if (C) { const lo = C[0] * 2, hi = C[1] * 2, n = 19, E = (i, sg) => sg * ((sg > 0 ? T.bar[0][i] : T.bar[1][i]) + .5); for (let k = -n; k < n; k++) { const i = (hi + k + T.N) % T.N, j = (i + 1) % T.N, A = this.P(i, E(i, -1)), B = this.P(j, E(j, -1)), c = this.P(j, E(j, 1)), D = this.P(i, E(i, 1)), y = (p, h) => [p[0], p[1] + h, p[2]]; m.quad(y(A, -1.25), y(B, -1.25), y(c, -1.25), y(D, -1.25), undefined, 0x8e8c85); for (const [p, q] of [[A, B], [D, c]]) { m.quad(y(p, -1.35), y(q, -1.35), y(q, .95), y(p, .95), undefined, 0xc6c3ba); } m.quad(y(A, -.05), y(B, -.05), y(c, -.05), y(D, -.05), undefined, 0x55554f); }
      const d = [T.tx[lo], T.tz[lo]], top = T.y[hi] - 1.2; for (const sg of [-1, 1]) for (let e = -9; e <= 9; e += 6) { const i = (lo + Math.round(e / T.h) + T.N) % T.N, p = this.P(i, sg * (T.bar[sg > 0 ? 0 : 1][i] + 1.5)); m.box([p[0], p[2]], [T.tx[i], T.tz[i]], 6.2, 2, p[1] - 2, top, 0xb3b0a6); } }
    this.over(5450, { width: 4, ad: 0 }); this.finish(); const i = Math.round(480 / T.h), x = T.x[i] + T.tx[i] * 260 + T.tz[i] * 40, z = T.z[i] + T.tz[i] * 260 - T.tx[i] * 40; this.ferris([x, T.gridY(x, z), z], 27, Math.atan2(-T.tx[i], -T.tz[i]) + .5);
  }
}

// ---------- Palm Gardens: a stadium car park dressed as a beach ----------
export class Palms extends Place {
  get fronts() { return [[STYLE.plain], [STYLE.modern, STYLE.plain, STYLE.shed], [STYLE.glass, STYLE.modern]]; }
  get banks() { return .22; } get bushes() { return false; } get sign() { return 'PALM GARDENS'; } get wood() { return WOODS.palms; } kind(k, r) { const q = r(); return k === 3 || k === 2 ? q < .55 ? 0 : q < .8 ? 2 : 1 : 3; }
  get soil() { return SAND('.36,.33,.27', '.27,.26,.225', '.050,.100,.022', '.100,.145,.038'); }
  get country() { return [[.16, .175, .085], [.12, .15, .06], [.045, .070, .028], .35]; }
  get walls() { return [[0xf3ead6, 0xf0cdb4, 0xcfe4e2, 0xf6e6b8, 0xe9d3dc], [0xf0ede4, 0xe6dcc8, 0xcfd6d8, 0xf0d9c4], [0xdfe2e4]]; } get roofs() { return [0xc9b9a0, 0xb56a48, 0xd9d3c6]; }
  get seats() { return [[5150, 5330, 1, 15, 13, 1], [12, 120, 1, 13, 11, 1], [300, 400], [1470, 1560], [2480, 2620, 0, 12, 9], [2940, 3030, , 14, 11], [4680, 4780, , 15, 12, 1], [5060, 5140]]; }
  ridges() {}
  marks() {
    const T = this.track, m = this.mb = new MeshBuilder(), b = this.blocks.reduce((a, q) => { let s = 0; q.p.forEach((e, i) => { const f = q.p[(i + 1) % q.p.length]; s += e[0] * f[1] - f[0] * e[1]; }); s = Math.abs(s) / 2; return s > (a?.s || 2e4) ? { s, q } : a; }, null);
    // The bowl: a round roof on a ring of columns.
    if (b) { const p = b.q.p, cx = p.reduce((a, e) => a + e[0], 0) / p.length, cz = p.reduce((a, e) => a + e[1], 0) / p.length, y = T.gridY(cx, cz), i = Math.round(T.length * .985 / T.h), d = [T.tx[i], T.tz[i]], n = [-d[1], d[0]], at0 = (e, f) => [cx + d[0] * e + n[0] * f, cz + d[1] * e + n[1] * f], p2 = (r, k, h) => { const q = k / 40 * 6.2832, c = at0(Math.cos(q) * r, Math.sin(q) * r); return [c[0], h, c[1]]; }; for (let k = 0; k < 40; k++) { m.quad(p2(66, k, y + 38), p2(66, k + 1, y + 38), p2(118, k + 1, y + 44), p2(118, k, y + 44), undefined, 0xf4f4f1); m.quad(p2(118, k, y + 42), p2(118, k + 1, y + 42), p2(118, k + 1, y + 44), p2(118, k, y + 44), undefined, 0xd9dbdc); if (k % 4 === 0) { const c = p2(114, k, 0); m.box([c[0], c[2]], d, 3, 3, y, y + 43, 0xe4e4e0); } } }
    for (const s of T.data.BRIDGES) if (s > 3300 && s < 3480) { this.over(s, { width: 15, y: 6.6, thick: 1.4, col: 0xb9b5ab }); break; } this.over(2700, { width: 3.4, ad: 1 }); this.finish(); this.city(5200, 120, [[165, 14, .8, 60], [120, 60, .22, 120]], -6);
  }
}

// ---------- IleVerte: an island in a wide river ----------
export class IleVerte extends Place {
  get fronts() { return [[STYLE.plain], [STYLE.modern, STYLE.grand, STYLE.glass, STYLE.shed], [STYLE.glass, STYLE.modern]]; }
  get wild() { return .10; } get banks() { return .4; } get sign() { return 'ÎLE VERTE'; } get wood() { return WOODS.park; } kind(k, r) { return k === 0 ? 0 : k === 1 ? 2 : r() < .5 ? 1 : 3; } get under() { return 3; }
  get waterCol() { return [[.018, .046, .066], [.028, .064, .078]]; }
  get soil() { return GRASS('.060,.100,.022', '.118,.156,.038', '.200,.185,.075', '.155,.165,.055', '.4'); }
  get country() { return [[.13, .145, .065], [.10, .13, .05], [.030, .050, .020], .55]; }
  get walls() { return [[0xe2ded3, 0xa8674e, 0xd8c9b0], [0xe2ded3, 0xcfcac0, 0xb9bec2, 0xa8765c], [0xdfe2e4, 0x9fb0bc]]; }
  wallKind(side, i, s, room) { return side === this.ps && this.track.pit[i] === 1 ? 2 : room > 12 ? 1 : Math.floor(s / 48 + side) % 5 < 3 ? 3 : 2; }
  get seats() { return [[4180, 4345, 0, 14, 12, 1], [10, 130, 0, 13, 11, 1], [380, 480, , 14, 12], [1330, 1400], [2760, 2850, , 15, 12], [2660, 2740, 0, 12, 10]]; }
  ridges() { this.ridge(5200, 20, 130, .84, 7, 1.2, [.10, .115, .08], [.035, .055, .03], 3.7); }
  marks() {
    this.over(2500, { width: 3.4, ad: 1 }); this.over(3560, { width: 3.4, ad: 3 }); this.finish(); this.city(3300, 250, [[300, 22, .9, 90], [320, 50, .30, 130], [100, 70, .12, 120]], -10);
    // A low glasshouse on the next island.
    const p = this.spot(-390, 1079), g = new THREE.SphereGeometry(34, 20, 6, 0, 6.2832, 0, 1.5708).scale(1.5, .62, .8), w = new THREE.WireframeGeometry(new THREE.SphereGeometry(34.2, 20, 6, 0, 6.2832, 0, 1.5708).scale(1.5, .62, .8)); this.put(g, new THREE.MeshLambertMaterial({ color: 0x9fb6c4, transparent: true, opacity: .30, side: THREE.DoubleSide, depthWrite: false }), [p[0], Math.max(p[1], 2), p[2]]); const l = new THREE.LineSegments(w, new THREE.LineBasicMaterial({ color: 0xe6ecef })); l.position.set(p[0], Math.max(p[1], 2), p[2]); this.scene.add(l);
  }
}

// ---------- Murtal: green slopes under the Alps ----------
export class Murtal extends Place {
  get fronts() { return [[STYLE.plain], [STYLE.plain, STYLE.shed], [STYLE.modern]]; }
  get wild() { return .08; } get banks() { return .7; } get sign() { return 'MURTAL'; } get wood() { return WOODS.forest; } kind(k, r) { return k === 0 ? 0 : k === 1 ? 1 : r() < .7 ? 2 : 3; } get under() { return 2; }
  get soil() { return GRASS('.064,.115,.018', '.125,.180,.034', '.190,.205,.062', '.150,.180,.048', '.35'); }
  get country() { return [[.085, .145, .034], [.11, .155, .045], [.018, .036, .016], .75]; }
  get walls() { return [[0xf0ede4, 0xe9e0cc, 0xd9cdb8, 0xb98f73], [0xe6e4de, 0xcfcac0, 0xb0aca4], [0xdfe2e4]]; } get roofs() { return [0x8a4a34, 0x6b4a3e, 0x4a4c52, 0xa0583e]; }
  get seats() { return [[450, 540], [1300, 1380, , 13, 10], [2130, 2210, , 12, 9]]; }
  ridges() { this.ridge(6200, 420, 1150, .80, 14, 1.4, [.17, .175, .18], [.075, .095, .07], 1.2); this.ridge(4200, 200, 480, .60, 11, .8, [.075, .10, .05], [.024, .044, .02], 4.2); this.ridge(2800, 60, 150, .36, 8, .4, [.06, .09, .035], [.02, .038, .016], 2.4); }
  marks() { this.over(760, { width: 3.4, ad: 2 }); this.over(3420, { width: 3.4, ad: 0 }); const T = this.track, m = this.mb; const i = Math.round(3110 / T.h), p = this.P(i, -(T.bar[1][i] + 34)), y = T.gridY(p[0], p[2]); let was = null; for (let k = 0; k <= 26; k++) { const a = k / 26 * Math.PI, c = [p[0] + Math.cos(a) * 15, y + Math.sin(a) * 11, p[2] + Math.cos(a) * 6]; if (was) for (let q = 0; q < 1; q++) { const w = [.9, 0, 2.2], A = v => [v[0] + w[0], v[1], v[2] + w[2]], B = v => [v[0] - w[0], v[1], v[2] - w[2]]; m.quad(A(was), A(c), B(c), B(was), undefined, 0x8c7a5e); m.quad([was[0], was[1] - 1.6, was[2]], [c[0], c[1] - 1.6, c[2]], A(c), A(was), undefined, 0x5f5240); } was = c; } this.finish(); }
}

// ---------- Midlands: an airfield under a wide sky ----------
export class Midlands extends Place {
  get fronts() { return [[STYLE.plain], [STYLE.shed, STYLE.modern, STYLE.glass, STYLE.shed], [STYLE.glass]]; }
  get wild() { return .06; } get banks() { return .65; } get sign() { return 'MIDLANDS'; } get wood() { return WOODS.park; } kind(k, r) { return k === 0 ? 0 : k === 1 ? 1 : r() < .5 ? 2 : 3; } get under() { return 3; }
  get soil() { return GRASS('.066,.112,.022', '.125,.168,.040', '.215,.205,.085', '.170,.180,.060', '.45'); }
  get country() { return [[.095, .145, .040], [.19, .18, .075], [.028, .046, .018], .42]; }
  get walls() { return [[0xb9785a, 0xe2d8c8, 0xa86a4c], [0xdcdedd, 0xc9ced2, 0xb8bfc4, 0xe6e4de], [0xdfe2e4]]; } get roofs() { return [0x7a4a3a, 0x5a5552, 0x8a5a44]; }
  get seats() { return [[5740, 5870, 1, 15, 12, 1], [20, 150, 1, 15, 12, 1], [800, 880], [960, 1040, , 12, 9], [1870, 1980, , 14, 11], [5420, 5520, , 13, 10]]; }
  ridges() { this.ridge(4800, 14, 52, .84, 10, .3, [.09, .115, .05], [.035, .055, .025]); this.ridge(3000, 6, 22, .6, 7, 0, [.075, .10, .04], [.028, .046, .02]); }
  marks() {
    this.over(1500, { width: 3.4, ad: 1 }); this.over(4560, { width: 4, ad: 0 }); const T = this.track, b = this.data.PIT_BUILDING, m = this.mb, sd = this.ps ? -1 : 1, i0 = b.i0 * 2, i1 = b.i1 * 2 + (b.i1 < b.i0 ? T.N : 0);
    // The long folded roof of the pits, pitched like a blade.
    for (let i = i0; i < i1; i += 6) { const f = (i - i0) / (i1 - i0), g = Math.min(1, (i + 6 - i0) / (i1 - i0)), h = q => 14.5 + 7 * Math.abs(((q * 3) % 1) - .5) * 2 * (.6 + .4 * Math.sin(q * 3)), P = (k, a, y) => { const j = k % T.N, p = this.P(j, sd * (T.w[this.ps][j] + a)); return [p[0], p[1] + y, p[2]]; }; m.quad(P(i, b.a - 8, h(f)), P(i + 6, b.a - 8, h(g)), P(i + 6, b.b + 3, h(g) + 4.5), P(i, b.b + 3, h(f) + 4.5), undefined, 0xe9ecee); m.quad(P(i, b.a - 8, h(f) - .8), P(i + 6, b.a - 8, h(g) - .8), P(i + 6, b.a - 8, h(g)), P(i, b.a - 8, h(f)), undefined, 0x9aa3aa); } this.finish();
  }
}

// ---------- Danubia: a dusty valley in high summer ----------
export class Danubia extends Place {
  get fronts() { return [[STYLE.plain], [STYLE.plain, STYLE.shed, STYLE.modern], [STYLE.modern]]; }
  get wild() { return .10; } get banks() { return .8; } get sign() { return 'DANUBIA'; } get wood() { return WOODS.med; } kind(k, r) { const q = r(); return k === 0 ? 1 : k === 1 ? 3 : q < .5 ? 0 : 2; }
  get soil() { return GRASS('.085,.105,.028', '.150,.160,.050', '.270,.230,.110', '.210,.185,.080', '.95'); }
  get country() { return [[.22, .19, .095], [.15, .155, .06], [.040, .056, .022], .55]; }
  get walls() { return [[0xe9d9b8, 0xe2ded3, 0xd8b98f], [0xe2ded3, 0xcfcac0, 0xd8c9b0], [0xdfe2e4]]; }
  get seats() { return [[500, 620, , 14, 11], [1030, 1110], [1690, 1770], [2280, 2360], [2820, 2900], [3420, 3500], [3680, 3760, , 13, 10], [3960, 4060, , 14, 11]]; }
  ridges() { this.ridge(4700, 80, 250, .82, 12, .8, [.13, .125, .08], [.055, .07, .035]); this.ridge(2900, 30, 95, .5, 9, .4, [.12, .115, .06], [.04, .055, .026]); }
  marks() { this.over(760, { width: 3.4, ad: 2 }); this.over(3180, { width: 3.4, ad: 1 }); this.finish(); }
}

// ---------- Dunes: between the dunes, dressed in orange ----------
export class Dunes extends Place {
  get fronts() { return [[STYLE.plain], [STYLE.modern, STYLE.plain], [STYLE.modern]]; }
  get wild() { return .16; } get banks() { return 1.1; } get sign() { return 'NORTH DUNES'; } get wood() { return { ...WOODS.med, h: WOODS.med.h.map(v => v * .34), w: WOODS.med.w.map(v => v * 1.5) }; } kind(k, r) { return r() < .7 ? 1 : 3; }
  get shirts() { return [[238, 112, 24], [246, 128, 32], [228, 96, 18], [250, 142, 48], [238, 112, 24], [220, 88, 20], [240, 236, 228], [38, 62, 128], [246, 128, 32], [200, 40, 36]]; }
  get soil() { return 'float leafy=1.; float bare=smoothstep(.56,.70,n1.b*.6+n0.g*.4+n2.g*.10-.02); vec3 green=mix(vec3(.105,.120,.042),vec3(.165,.170,.070),n1.g), sand=mix(vec3(.50,.43,.30),vec3(.42,.36,.25),n2.g)*(.86+.28*n3.r); leafy*=1.-bare; vec3 c=mix(green,sand,bare);'; }
  get country() { return [[.30, .27, .17], [.14, .155, .065], [.050, .070, .030], .35]; }
  get walls() { return [[0xb9785a, 0xe9e4d8, 0xa86a4c, 0xf0ede6, 0xd8c9b0], [0xe6e4de, 0xcfcac0, 0xc9ced2], [0xdfe2e4]]; } get roofs() { return [0xa0482e, 0x8e4a34, 0x5a5552]; }
  get seats() { return [[4090, 4225, 1, 16, 13, 1], [80, 300, 1, 15, 12, 1], [370, 480, , 16, 13], [820, 920, , 14, 11], [1690, 1790, , 13, 10], [2020, 2110], [2250, 2330], [2520, 2610], [3100, 3190], [3640, 3860, , 17, 14]]; }
  ridges() { this.ridge(3000, 10, 40, .62, 26, .3, [.30, .27, .17], [.12, .13, .06]); }
  marks() { this.over(560, { width: 3.4, ad: 0 }); this.over(3420, { width: 3.4, ad: 3 }); this.finish(); }
}

// ---------- Meseta: round the halls of the fairground and out over the hills ----------
export class Meseta extends Place {
  get fronts() { return [[STYLE.plain], [STYLE.shed, STYLE.modern, STYLE.glass, STYLE.shed, STYLE.modern], [STYLE.glass, STYLE.modern]]; }
  get banks() { return .35; } get bushes() { return false; } get sign() { return 'MESETA'; } get wood() { return WOODS.med; } kind(k, r) { const q = r(); return k === 0 ? 1 : k === 1 ? q < .5 ? 3 : 0 : 2; }
  get soil() { return SAND('.40,.325,.22', '.31,.26,.17', '.075,.100,.028', '.130,.145,.046'); }
  get country() { return [[.30, .25, .155], [.22, .20, .115], [.055, .065, .032], .30]; }
  get walls() { return [[0xd9a27a, 0xe8d9bd, 0xc98d74], [0xe9e6de, 0xdcd8ce, 0xc98d6c, 0xb9bec2, 0xd8c9b0], [0xb9c6cf, 0xdfe2e4]]; }
  wallKind(side, i, s, room) { return side === this.ps && this.track.pit[i] === 1 ? 2 : room > 16 ? 1 : Math.floor(s / 48 + side * 2) % 5 < 2 ? 3 : 2; }
  get seats() { return [[5180, 5350, 1, 16, 14, 1], [14, 130, 1, 15, 13, 1], [340, 440], [1290, 1370], [1640, 1720], [2330, 2760, 1, 17, 14], [3010, 3090], [3690, 3790, , 13, 10], [4480, 4560], [4900, 4990, , 14, 11]]; }
  ridges() { this.ridge(6200, 90, 420, .90, 12, 1, [.15, .16, .17], [.09, .10, .10], .9); }
  marks() {
    this.over(900, { width: 3.4, ad: 1 }); this.over(3340, { width: 4, ad: 2 }); this.finish(); this.city(4600, 300, [[60, 100, .09, 160], [250, 60, .16, 160]], -8);
    const m = new MeshBuilder(), q = this.spot(-4300, 1500); [[0, 249, 0x8fa8ba], [150, 250, 0xb9c6cf], [300, 236, 0x9c9a94], [450, 223, 0xa8b8c4]].forEach(([d, h, c]) => m.box([q[0] + d * .3, q[2] + d], [1, 0], 44, 44, q[1] - 20, q[1] + h * 1.1, c)); this.add(m.build(), flat(), { mirror: false });
  }
}

// ---------- Straits: a night harbour among lit towers ----------
export class Straits extends Place {
  get fronts() { return [[STYLE.classic], [STYLE.classic, STYLE.modern, STYLE.glass, STYLE.grand, STYLE.modern], [STYLE.glass, STYLE.glass, STYLE.modern]]; }
  get street() { return true; } get neon() { return 0; } get banks() { return .5; } get sign() { return 'STRAITS'; } get wood() { return WOODS.tropic; } kind(k, r) { const q = r(); return k === 3 ? 2 : q < .6 ? 0 : q < .85 ? 1 : 2; }
  get waterCol() { return [[.012, .040, .050], [.020, .060, .064]]; } get soil() { return PAVE; }
  get country() { return [[.10, .12, .06], [.08, .11, .045], [.025, .045, .018], .5]; }
  get walls() { return [[0xe9e2d2], [0xe9e2d2, 0xd8d6ce, 0xc9ccc9, 0xe4dccb], [0xb9c6cf, 0xc9ced2, 0x9fb0bc, 0xdfe2e4]]; }
  wallKind(side, i, s) { return side === this.ps && this.track.pit[i] === 1 ? 2 : Math.floor(s / 48 + side * 2) % 5 < 2 ? 3 : 2; }
  get seats() { return [[4700, 4860, 1, 16, 14, 1], [14, 210, 1, 15, 13, 1], [450, 520], [4130, 4200], [4420, 4500, 0, 12, 9], [1150, 1290, 0, 12, 9], [3540, 3640, 0, 12, 9], [3900, 4060, 1, 14, 12]]; }
  ridges() {}
  marks() {
    this.over(1380, { width: 5, ad: 2, glow: 0x3aa0ff }); this.over(3160, { width: 4, ad: 0, glow: 0xff3a7a }); this.over(3980, { width: 5, ad: 1, glow: 0xffb347 }); this.finish();
    const T = this.track, f = this.spot(596, -168); this.ferris([f[0], Math.max(2, f[1]), f[2]], 72, 1.15, 0x7fc4ff, [1.1, 1.2, 1.5]);
    // Three straight towers of different heights, each with a garden on its roof.
    const r = rand(8), win = canvasTex(256, 512, (x, w, h) => { x.fillStyle = '#0a0c12'; x.fillRect(0, 0, w, h); for (let j = 0; j < 55; j++) for (let k = 0; k < 24; k++) { const v = r(); if (v < .62) { x.fillStyle = v < .5 ? `rgba(255,${196 + r() * 40 | 0},${120 + r() * 60 | 0},${.35 + r() * .65})` : 'rgba(170,205,255,.8)'; x.fillRect(k * w / 24 + 1.5, j * h / 55 + 2, w / 24 - 3, h / 55 - 4); } } }), B = new MeshBuilder(), deck = new MeshBuilder(), C = [[242, -886], [298, -784], [330, -687]], y0 = 2, H = 193;
    C.forEach(([x, y], k) => { const n = C[Math.min(2, k + 1)], q = C[Math.max(0, k - 1)], dx = n[0] - q[0], dy = n[1] - q[1], l = Math.hypot(dx, dy), d = [dx / l, -dy / l], e = [-d[1], d[0]]; for (const sg of [-1, 1]) for (let j = 0; j < 12; j++) { const v = j / 12, w = (j + 1) / 12, off = () => sg * 5, P = (t, a, b) => [x + d[0] * a + e[0] * (off(t) + b), y0 + t * H * [.72, 1, .58][k], -y + d[1] * a + e[1] * (off(t) + b)], u = [0, v, 1, w]; for (const b of [-5, 5]) B.quad(P(v, -30, b), P(v, 30, b), P(w, 30, b), P(w, -30, b), u); for (const a of [-30, 30]) B.quad(P(v, a, -5), P(v, a, 5), P(w, a, 5), P(w, a, -5), [0, v, .2, w]); } });
    this.add(B.build(), new THREE.MeshBasicMaterial({ map: win, side: THREE.DoubleSide, color: 0xcfcfcf }), { cull: false }); C.forEach(([x, y], k) => { const n = C[Math.min(2, k + 1)], q = C[Math.max(0, k - 1)], dx = n[0] - q[0], dy = n[1] - q[1], l = Math.hypot(dx, dy), h = y0 + H * [.72, 1, .58][k]; deck.box([x, -y], [dx / l, -dy / l], 62, 22, h, h + 1.6, 0xe8e2d2); deck.box([x, -y], [dx / l, -dy / l], 54, 15, h + 1.6, h + 5, 0x2c4a34); });
    this.add(deck.build(), shine(.62, .58, .52, { vertexColors: true })); this.city(4300, 230, [[250, 60, .55, 160], [30, 70, .42, 150], [120, 50, .16, 90]], -6);
  }
}

// ---------- Redhill: a red hill, esses and a tower ----------
export class Redhill extends Place {
  get fronts() { return [[STYLE.plain], [STYLE.shed, STYLE.modern], [STYLE.glass]]; }
  get special() { return [26]; }   // the lookout, built below
  get wild() { return .06; } get banks() { return .7; } get sign() { return 'RED HILL'; } get wood() { return WOODS.park; } kind(k, r) { return k === 1 ? 2 : r() < .5 ? 1 : 3; }
  get soil() { return GRASS('.098,.112,.036', '.165,.165,.060', '.300,.235,.130', '.235,.195,.098', '.9'); }
  get country() { return [[.26, .22, .12], [.18, .18, .08], [.050, .062, .028], .45]; }
  get walls() { return [[0xe2ded3, 0xd8c9b0], [0xe6e4de, 0xcfcac0, 0xc9b9a0, 0xb9bec2], [0xdfe2e4]]; }
  get seats() { return [[420, 520, , 17, 14], [1350, 1440], [2340, 2430, , 15, 12], [3540, 3640, , 16, 13], [4800, 4880, , 13, 10], [5110, 5180, , 13, 10], [200, 330, 0, 13, 10]]; }
  ridges() { this.ridge(4900, 24, 90, .84, 9, .3, [.17, .155, .10], [.07, .08, .045]); this.ridge(3000, 8, 34, .55, 8, 0, [.17, .15, .08], [.05, .062, .03]); }
  marks() {
    this.over(3000, { width: 4, ad: 0 }); this.over(5320, { width: 3.4, ad: 3 }); this.finish();
    // The lookout: a stair behind a straight screen of white tubes.
    const p = this.spot(-345, -5), H = 77, o = [tint(new THREE.CylinderGeometry(2.6, 2.6, H, 14), 0xdfe2e4, at(0, H / 2, 0)), tint(new THREE.CylinderGeometry(6.5, 5, 2.6, 24), 0xf0f0ee, at(0, H * .9, 0)), tint(new THREE.CylinderGeometry(6.6, 6.6, 1.3, 24), 0x4c6a80, at(0, H * .9 + 2, 0))]; for (let k = 0; k < 18; k++) { const a = (k / 17 - .5) * 2.3, pt = t => [Math.sin(a) * 6.8, H * (.94 - .94 * t), Math.cos(a) * 6.8]; for (let j = 0; j < 9; j++) o.push(tint(strut(pt(j / 9), pt((j + 1) / 9), .22, 1, 5), 0xdfe3e6)); } this.put(merge(o), aged(this.u, flat()), p, { cast: true, turn: 2.2, cull: false });
  }
}

// ---------- Altiplano City: through the baseball stadium, two kilometres up ----------
export class Altiplano extends Place {
  get fronts() { return [[STYLE.plain], [STYLE.modern, STYLE.plain, STYLE.classic, STYLE.modern], [STYLE.glass, STYLE.modern]]; }
  get wild() { return .06; } get banks() { return .8; } get sign() { return 'ALTIPLANO'; } get wood() { return WOODS.park; } kind(k, r) { const q = r(); return k === 1 ? q < .5 ? 2 : 0 : q < .5 ? 1 : 3; } get under() { return 3; }
  get soil() { return GRASS('.072,.110,.024', '.135,.165,.042', '.240,.210,.100', '.185,.180,.068', '.6'); }
  get country() { return [[.20, .18, .11], [.16, .155, .085], [.045, .062, .028], .35]; }
  get walls() { return [[0xd97a4a, 0xe8d9bd, 0xc45a4a, 0xe4b84f, 0x5f9fb0, 0xe4e0d6, 0xc98d74], [0xe9e6de, 0xdcd8ce, 0xd8a27a, 0xc9b9a0, 0xb8c4c8], [0xe6e6e2, 0xb9c6cf]]; } get roofs() { return [0xb0a898, 0x9a9184, 0xc2bdb2, 0xa8583a]; }
  pickStands(l) { return super.pickStands(l.filter(q => Math.min(...q.a) < 36)); }   // the far tiers of the old ballpark are rebuilt closer to the road
  get seats() { return [[920, 1010, , 15, 12], [1240, 1330, , 12, 9], [1760, 1850, , 13, 10], [2320, 2400], [3400, 3560, 1, 18, 15], [3585, 3740, 0, 22, 18], [3600, 3730, 1, 20, 16], [3760, 3880, 1, 20, 16], [3775, 3900, 0, 22, 18], [4150, 4270, 1, 15, 13, 1], [20, 260, 1, 15, 13, 1]]; }
  ridges() { this.ridge(6400, 160, 760, .93, 10, 2.6, [.14, .145, .17], [.09, .10, .11], 1.4); }
  marks() {
    this.over(560, { width: 4, ad: 1 }); this.over(2120, { width: 3.4, ad: 2 }); this.finish(); this.city(3600, 210, [[280, 22, .85, 80], [0, 175, .16, 420]]);
    const p = this.spot(-1050, 280); this.put(new THREE.IcosahedronGeometry(1, 5).scale(94, 52, 94), new THREE.MeshStandardMaterial({ color: 0x8f9499, roughness: .5, metalness: .4, flatShading: true }), [p[0], p[1] - 8, p[2]], { cast: true });
  }
}

// ---------- Pearl: fast bends under lamps in the desert ----------
export class Pearl extends Place {
  get fronts() { return [[STYLE.arcade], [STYLE.modern, STYLE.shed, STYLE.arcade], [STYLE.glass, STYLE.modern]]; }
  get banks() { return .06; } get bushes() { return false; } get sign() { return 'PEARL COAST'; } get tall() { return true; } get wood() { return WOODS.palms; } kind(k, r) { const q = r(); return k === 3 || k === 2 ? q < .6 ? 0 : 1 : 3; }
  // The verges are artificial grass, laid so that the sand stays off the road.
  get soil() { return 'float leafy=smoothstep(.46,.54,sp.b); vec3 sand=mix(vec3(.47,.38,.27),vec3(.36,.29,.205),n1.g)*(.72+.5*n2.b)*(.86+.28*n3.r); vec3 c=mix(sand,mix(vec3(.030,.085,.022),vec3(.055,.120,.034),n1.g),leafy);' + (''); }
  get country() { return [[.30, .245, .175], [.25, .205, .145], [.20, .165, .12], .1]; }
  get walls() { return [[0xe6dcc8], [0xe9e2d2, 0xdccfb6, 0xe4e2dc], [0xdfe2e4]]; }
  get seats() { return [[500, 620, , 13, 10], [1040, 1120], [1900, 1990], [3480, 3560], [4680, 4760, , 14, 11]]; }
  ridges() {}
  marks() { this.over(4980, { width: 4, ad: 1, glow: 0xff3a7a }); this.over(1330, { width: 3.4, ad: 0, glow: 0x3aa0ff }); this.finish(); this.city(4200, 260, [[110, 26, .8, 90], [170, 40, .45, 110], [60, 60, .16, 80]], -6, 21); }
}
