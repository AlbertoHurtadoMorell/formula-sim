// The cars on the road: rivals, the ghost, the player's own car when it is seen from outside, and the shadows they all throw.
import * as THREE from '../lib/three.module.min.js';
import M, { AXLE, UNIT, mechMaterial, paintMaterial, plain, RINGS, wheelMaterial } from './model.js';
import { MIRROR } from './world.js';
import { COATS, ME, coatOf } from './field.js';
import { NOW } from './look.js';

/** The stand-in track under a car that is only on show. */
export const STILL = { h: 1, y: 0, k: 0, at: () => 0 };
/** One colour for every helmet. */
export const HATS = ['#f4f2ea', '#e2261d', '#ffd21f', '#1667d9', '#14a35c', '#ff7a1a', '#7a2fd0', '#0fb5c4', '#f05a9d', '#101216', '#b7d63a', '#c9ccd2', '#8c1220', '#0b3d91', '#e8b04a', '#3ad0a0', '#d94f2b', '#5a6b7a', '#ffffff', '#b9c43c'];
/** The player's own helmet goes with the car. */
export const helmet = () => COATS[coatOf(ME)].trim;
const EXTRA = new THREE.Matrix4().makeScale(UNIT, UNIT, UNIT), NONE = new THREE.Matrix4().makeScale(0, 0, 0);

export class Grid {
  /** field: list of { team, no } for every car. fine: how many cars may wear the finest model. soil: how much of the road sticks to them. */
  constructor(scene, field, fine = 0, soil = .8) {
    const n = field.length; this.n = n; this.field = field; this.fine = fine; this.meshes = []; this.lod = []; const u = this.u = { soil: { value: soil } }, paint = paintMaterial(u), mech = mechMaterial(u), rubber = wheelMaterial(); this.paints = [paint, mech];
    const mk = (g, m, k, shade = true) => { const o = new THREE.InstancedMesh(g, m, k); o.castShadow = false; o.receiveShadow = shade; o.frustumCulled = false; o.layers.enable(MIRROR); o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(o); this.meshes.push(o); return o; };
    const share = g => { const q = new THREE.BufferGeometry(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setIndex(g.index); q.boundingSphere = g.boundingSphere; return q; };
    // The fifth set is for the cars behind the driver: only the mirrors see it, so it wears the plainest model.
    this.caps = [Math.min(1, n), Math.min(3, n), Math.min(6, n), n, n];
    this.caps.forEach((k, i) => { const src = M.lod[Math.min(i, 3)], id = new THREE.InstancedBufferAttribute(new Float32Array(k * 4), 4), hat = new THREE.InstancedBufferAttribute(new Float32Array(k * 3), 3), L = { k, id, hat }; id.setUsage(THREE.DynamicDrawUsage); hat.setUsage(THREE.DynamicDrawUsage);
      const body = g => { const q = share(g); q.setAttribute('aI', id); q.setAttribute('aH', hat); return q; }, turn = g => { const q = share(g), a = new THREE.InstancedBufferAttribute(new Float32Array(k * 4), 2); a.setUsage(THREE.DynamicDrawUsage); q.setAttribute('aS', a); return q; }; L.body = mk(body(src.paint), paint, k); L.dark = mk(body(src.mech), mech, k); L.wf = mk(turn(src.wF), rubber, k * 2); L.wr = mk(turn(src.wR), rubber, k * 2); if (i === 4) for (const o of [L.body, L.dark, L.wf, L.wr]) o.layers.set(MIRROR); this.lod.push(L); });
    // Shadows come from a lighter copy: it is drawn for the sun only, never for the eye.
    const shape = M.simple ??= plain(3), cast = Math.min(12, n), sh = this.cast = new THREE.InstancedMesh(shape, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), cast); sh.castShadow = true; sh.frustumCulled = false; sh.real = 0; sh.onBeforeShadow = () => { sh.count = sh.real; }; sh.onBeforeRender = () => { sh.count = 0; }; sh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(sh);
    this.lamp = mk(M.lamp, new THREE.MeshBasicMaterial({ color: new THREE.Color(9, .25, .12) }), n, false); const c = new THREE.Color(1, 1, 1); for (let i = 0; i < n; i++) this.lamp.setColorAt(i, c);
    // The dark under each car, where no daylight reaches the road. Measured on the model.
    { const g = new THREE.PlaneGeometry(3.2, 6.8).rotateX(-Math.PI / 2).translate(0, .012, -.25), m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -8, uniforms: { t: { value: M.ground } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 u; uniform sampler2D t; void main(){ float a=1.-texture2D(t,u).r; gl_FragColor=vec4(.005,.006,.008,a*.94); }' }); this.under = mk(g, m, n, false); this.under.renderOrder = 1; }
    this.lc = new THREE.Color(); this.hats = field.map((d, i) => new THREE.Color(d === ME ? helmet() : d.hat || HATS[(d.id ?? i) % HATS.length]));
    // The player's own car as the sun sees it, while the player sits inside.
    const own = this.own = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); own.castShadow = true; scene.add(own);
    this.ghost = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: .20, depthWrite: false })); this.ghost.visible = false; this.ghost.frustumCulled = false; scene.add(this.ghost);
    this.M = new THREE.Matrix4(); this.S = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(0, 0, 0, 'YXZ'); this.L = new THREE.Matrix4(); this.one = new THREE.Vector3(1, 1, 1); this.p = new THREE.Vector3(); this.order = Array.from({ length: n }, (_, i) => i);
  }
  /** How a car stands on the ground: its height, nose up and side up, from the ground under each of its four wheels. */
  stand(T, r) {
    if (r.far > 160 || !T.proj) { if (!T.proj) return [r.y, 0, 0]; const a = T.at(T.y, r.prog - AXLE.f), b = T.at(T.y, r.prog - AXLE.r), k = (a - b) / (AXLE.r - AXLE.f); return [b + k * AXLE.r, Math.atan(k), 0]; }
    const s = Math.sin(r.yaw), c = Math.cos(r.yaw), near = r.at ?? Math.floor((r.prog % T.length + T.length) % T.length / T.h) % T.N, o = this.spot ??= T.proj(), at = (x, z) => { const X = r.x + c * x + s * z, Z = r.z - s * x + c * z; T.project(X, Z, near, o); return T.ground(X, Z, o); };
    const a = at(-AXLE.xf, AXLE.f), b = at(AXLE.xf, AXLE.f), d = at(-AXLE.xr, AXLE.r), e = at(AXLE.xr, AXLE.r), front = (a + b) / 2, back = (d + e) / 2, k = (front - back) / (AXLE.r - AXLE.f); return [back + k * AXLE.r, Math.atan(k), Math.atan((b - a + e - d) / (2 * (AXLE.xf + AXLE.xr)))];
  }
  /** cam: where the player is, so the closest cars get the finest model. */
  update(track, rivals, on, cam) {
    for (const o of this.meshes) o.visible = on; this.cast.visible = on; if (!on) return;
    const { M, S, L, e, q, p, one, order, caps } = this, now = performance.now() / 1000, dt = Math.min(.1, now - (this.clock ?? now)); this.clock = now; for (const r of rivals) r.far = r.hide ? 1e9 : cam ? Math.hypot(r.x - cam.x, r.z - cam.z) : 50; order.sort((a, b) => rivals[a].far - rivals[b].far); const used = [0, 0, 0, 0, 0], fx = cam?.yaw != null ? -Math.sin(cam.yaw) : null, fz = cam?.yaw != null ? -Math.cos(cam.yaw) : 0, few = [1, .72, .5][this.thin || 0], reach = [(this.near || 26) * few, 48 * few, 130 * few]; let thrown = 0;
    order.forEach(i => { const r = rivals[i]; if (r.hide) { this.lamp.setMatrixAt(i, NONE); if (r.dark) { const [y, a, b] = this.stand(track, r); e.set(a, r.yaw, b); M.compose(p.set(r.x, y, r.z), q.setFromEuler(e), one); this.under.setMatrixAt(i, M); } else this.under.setMatrixAt(i, NONE); return; } const d = this.field[i], back = fx !== null && (r.x - cam.x) * fx + (r.z - cam.z) * fz < -5; let lv = back ? 4 : 3; if (!back) for (let k = 0; k < 3; k++) if (r.far < reach[k] && used[k] < (k ? caps[k] : Math.min(caps[0], this.fine))) { lv = k; break; } const W = this.lod[lv], k = used[lv]++;
      // The body dives under braking, squats on the way out, leans in corners and trembles with the road.
      const [y, slope, bank] = this.stand(track, r), dive = Math.max(-45, Math.min(18, r.ax)) * .00042, lean = Math.max(-45, Math.min(45, r.v * r.v * track.at(track.k, r.prog))) * .00045, buzz = lv < 3 ? Math.sin(now * 61 + i * 9) * .0011 * Math.min(1, r.v / 40) : 0;
      e.set(slope + dive + buzz, r.yaw, bank - lean); M.compose(p.set(r.x, y + Math.abs(buzz), r.z), q.setFromEuler(e), one); S.multiplyMatrices(M, EXTRA); W.body.setMatrixAt(k, S); W.dark.setMatrixAt(k, S); this.lamp.setMatrixAt(i, S); const n = coatOf(d), t = COATS[n], h = this.hats[i]; W.id.setXYZW(k, n + (d.was == null ? 0 : (d.was + 1) * 32), t.cut + (r.bad === 4 && !r.torn ? (i % 2 ? .2 : .4) : r.torn || 0), d.row ?? d.team, d.no); W.hat.setXYZ(k, h.r, h.g, h.b);
      const wetLamp = NOW.now > .12 ? (now * 4.3 + i * .37) % 1 < .5 ? 1.5 : .1 : 0, flash = Math.max(wetLamp, r.brake ? .7 : r.ax < -2 && (now * 8 | 0) % 2 ? 1 : .035); this.lamp.setColorAt(i, this.lc.setRGB(flash, flash, flash));
      if (r.far < 130 && thrown < this.cast.instanceMatrix.count) this.cast.setMatrixAt(thrown++, M);
      // Discs heat up under braking and cool in the wind.
      r.hot = Math.max(.02, Math.min(1, (r.hot ?? .1) + dt * (r.ax < -6 || r.brake ? .016 * Math.max(0, r.v) : -(.10 + .012 * r.v) * (r.hot ?? .1))));
      e.set(slope, r.yaw, bank); M.compose(p.set(r.x, y, r.z), q.setFromEuler(e), one); this.under.setMatrixAt(i, M);
      const kind = NOW.ring || r.tyre || 'medium', spin = 2 * RINGS[kind] + Math.min(.99, Math.max(0, (Math.abs(r.v) - 5) / 9)), wheel = (mesh, j, x, z, st) => { const c = Math.cos(-r.spinA % 6.2832), a = Math.sin(-r.spinA % 6.2832), left = x < 0 ? -1 : 1, cy = Math.cos(st), sy = Math.sin(st), u = UNIT; // steer, then roll, then face outwards
        L.set(cy * left * u, sy * a * u, sy * c * left * u, x, 0, c * u, -a * left * u, AXLE.y, -sy * left * u, cy * a * u, cy * c * left * u, z, 0, 0, 0, 1); L.premultiply(M); mesh.setMatrixAt(j, L); mesh.geometry.attributes.aS.setXY(j, spin, r.hot); };
      wheel(W.wf, k * 2, -AXLE.xf, AXLE.f, r.steer); wheel(W.wf, k * 2 + 1, AXLE.xf, AXLE.f, r.steer); wheel(W.wr, k * 2, -AXLE.xr, AXLE.r, 0); wheel(W.wr, k * 2 + 1, AXLE.xr, AXLE.r, 0);
    });
    this.lod.forEach((W, j) => { const c = used[j]; for (const o of [W.body, W.dark]) { o.count = c; o.instanceMatrix.needsUpdate = true; o.visible = c > 0; } for (const o of [W.wf, W.wr]) { o.count = c * 2; o.instanceMatrix.needsUpdate = true; o.geometry.attributes.aS.needsUpdate = true; o.visible = c > 0; } W.id.needsUpdate = W.hat.needsUpdate = true; });
    this.cast.real = thrown; this.cast.instanceMatrix.needsUpdate = true; for (const o of [this.lamp, this.under]) o.instanceMatrix.needsUpdate = true; this.lamp.instanceColor.needsUpdate = true;
  }
}
