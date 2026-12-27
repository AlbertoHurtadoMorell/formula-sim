// What makes surfaces look used: grime, fingerprints, weave, soft focus up close, light that thins out down in the footwell. Also sculpts the gloves.
import * as THREE from '../lib/three.module.min.js';
import { WET } from './look.js';

/** Shared by every cockpit material. uInv turns world points back into the car's own space. */
export const lit = { uInv: { value: new THREE.Matrix4() }, uN: { value: null }, uWetC: WET };
/** Water standing on a lacquered surface. q: metres on the surface, second axis along the car. Gives the slope of the drops (xy) and how much of the spot they cover (z). */
export const BEADS = `vec3 beads(vec2 q, float wet, float t, float push){
  float px=max(length(dFdx(q)),length(dFdy(q))); vec3 o=vec3(0.); if(px>.004) return o;
  for(int i=0;i<2;i++){ float n=i==0?92.:210.; vec2 u=q*n; float near=1.-smoothstep(.20,.55,px*n); if(near<=0.) continue; vec2 id=floor(u), f=fract(u)-.5; vec4 h=texture2D(uN,id*vec2(.0371,.0233)+(i==0?.13:.61)); float r=i==0?mix(.16,.40,h.b*h.b):mix(.20,.38,h.b); vec2 d=(f-(h.rg-.5)*.5)/r; d.x*=1.+.22*sin(d.y*2.+h.a*9.); float e=dot(d,d); float on=step(1.-wet*(i==0?.62:.80),fract(h.a*7.3+h.r*3.1)); float k=on*near*(1.-smoothstep(.72,1.,e))*(1.-o.z); o.xy+=d*(.55+.75*e)*k; o.z=max(o.z,k); }
  // Threads that the wind drives towards the tail.
  float s1=texture2D(uN,vec2(q.x*7.,q.y*.55-t)).g, s2=texture2D(uN,vec2(q.x*7.+.012,q.y*.55-t)).g; float th=smoothstep(.60,.72,s1)*wet*(.35+.65*push)*(1.-smoothstep(.0006,.003,px)); o.x+=(s1-s2)*26.*th; o.z=max(o.z,th*.75); return o; }`;

/** Adds wear and shading to a material, on top of whatever it already does.
    dust: brown film on upward faces. wear: patchy shine. weave: twill threads per metre. soft: edges melt away like anything held close to the eye. matt: dark paint loses its gloss. */
export function real(mat, { dust = .25, wear = .3, weave = 0, soft = 0, matt = false, grain = 0, wet = 0 } = {}) {
  const before = mat.onBeforeCompile, key = [dust, wear, weave, soft, matt, grain, wet].join();
  mat.onBeforeCompile = (s, r) => {
    before?.call(mat, s, r); Object.assign(s.uniforms, lit);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 uInv; varying vec3 rP, rO, rN, rU;').replace('#include <fog_vertex>', '#include <fog_vertex>\nrP=(uInv*modelMatrix*vec4(transformed,1.)).xyz; rO=position; rN=normal; rU=mat3(uInv)*mat3(modelMatrix)*objectNormal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2D uN; varying vec3 rP, rO, rN, rU; float rG, rF, rW; uniform vec3 uWetC; vec3 rB;
      ${wet ? BEADS : ''}
      vec2 flatP(){ vec3 a=abs(rN); return a.x>a.y&&a.x>a.z?rO.zy:a.y>a.z?rO.xz:rO.xy; }
      vec2 wetP(){ vec3 a=abs(rN); return a.x>a.y&&a.x>a.z?rO.yz:a.y>a.z?rO.xz:rO.xy; }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        { vec2 q=flatP(); vec4 g1=texture2D(uN,q*2.3), g2=texture2D(uN,q*13.); rG=g1.g*.6+g2.b*.4; rF=g2.r; rW=0.; float lum=dot(diffuseColor.rgb,vec3(.3,.6,.1));
          ${matt ? 'rW=1.-smoothstep(.008,.05,lum); roughnessFactor=mix(roughnessFactor,.8,rW);' : ''}
          roughnessFactor=clamp(roughnessFactor+(rG-.5)*${wear.toFixed(2)}+step(.86,texture2D(uN,vec2(q.x*2.,q.y*31.)).a)*${(wear * .35).toFixed(3)},.05,1.);
          float film=smoothstep(.2,1.,normalize(rU).y)*smoothstep(.3,1.,rG)*${dust.toFixed(2)}; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.19,.165,.13),film); roughnessFactor=mix(roughnessFactor,.95,film);
          diffuseColor.rgb*=1.+(rF-.5)*${(grain || .12).toFixed(2)};
          ${wet ? `rB=vec3(0.); if(uWetC.x>.01){ float face=smoothstep(-.15,.55,normalize(rU).y)*${wet.toFixed(2)}; rB=beads(wetP(),uWetC.x*face,uWetC.y,uWetC.z); diffuseColor.rgb*=1.-.16*uWetC.x*face; roughnessFactor=mix(roughnessFactor*(1.-.45*uWetC.x*face),.04,rB.z); }` : ''} }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        ${weave ? `{ vec2 q=flatP()*${weave.toFixed(1)}; float over=step(2.,mod(floor(q.x)+floor(q.y),4.)), f=1.-smoothstep(.22,.62,max(fwidth(q.x),fwidth(q.y))); vec2 c=fract(q)-.5; vec3 tx=normalize(dFdx(-vViewPosition)+1e-6), ty=normalize(cross(normal,tx)); normal=normalize(normal+f*(over>.5?tx*c.x*.13:ty*c.y*.13)); diffuseColor.rgb*=1.+f*(over-.5)*.2; }` : ''}
        ${wet ? `if(rB.z>.001){ vec2 q=wetP(), a=dFdx(q), b=dFdy(q); vec3 pa=dFdx(-vViewPosition), pb=dFdy(-vViewPosition); float dt=a.x*b.y-b.x*a.y; dt=abs(dt)<1e-12?1e-12:dt; vec3 T=normalize((pa*b.y-pb*a.y)/dt), B=normalize((pb*a.x-pa*b.x)/dt); vec3 eye=normalize(vViewPosition), nb=normal+(T*rB.x+B*rB.y)*.85; float away=dot(normalize(nb),eye); nb=normalize(nb)+eye*max(0.,.22-away); if(away==away) normal=normalize(nb); }` : ''}`)
      .replace('#include <clearcoat_normal_fragment_maps>', '#include <clearcoat_normal_fragment_maps>' + (wet ? '\n#ifdef USE_CLEARCOAT\nif(rB.z>.001) clearcoatNormal=normal;\n#endif' : ''))
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        { vec3 up=normalize(rU); float half1=mix(.2,.35,clamp((rP.z+.7)/.9,0.,1.)), inside=(1.-smoothstep(half1-.012,half1+.03,abs(rP.x)))*smoothstep(-.8,-.74,rP.z);
          float open=mix(1.,mix(.1,1.,smoothstep(.34,.67,rP.y))*(.72+.28*up.y),inside)*(.5+.5*smoothstep(-.12,.62,rP.y+up.y*.22));
          reflectedLight.indirectDiffuse*=open; reflectedLight.indirectSpecular*=open*mix(open,1.,.3); }`)
      .replace('#include <opaque_fragment>', `${soft ? `diffuseColor.a*=smoothstep(.0,${soft.toFixed(2)},abs(dot(normalize(vNormal),normalize(vViewPosition))));` : ''}\n#include <opaque_fragment>`);
    if (matt) s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat*=1.-rW;\n#endif');
  };
  mat.customProgramCacheKey = () => 'real' + key + (before ? before.toString().length : ''); if (soft) mat.transparent = true;
  return mat;
}

/** Turns a distance function into a smooth mesh (surface nets). f returns [distance, colour index]. */
export function sculpt(f, lo, hi, step, colours) {
  const n = [0, 1, 2].map(k => Math.ceil((hi[k] - lo[k]) / step) + 1), [nx, ny, nz] = n, v = new Float32Array(nx * ny * nz), id = (i, j, k) => (k * ny + j) * nx + i;
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) v[id(i, j, k)] = f(lo[0] + i * step, lo[1] + j * step, lo[2] + k * step)[0];
  const at = new Int32Array(v.length).fill(-1), P = [], N = [], C = [], ix = [], E = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]], col = new THREE.Color();
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const c = []; let m = 0; for (let q = 0; q < 8; q++) { c[q] = v[id(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]; if (c[q] < 0) m |= 1 << q; } if (!m || m === 255) continue;
    let x = 0, y = 0, z = 0, t = 0; for (const [a, b] of E) { if ((c[a] < 0) === (c[b] < 0)) continue; const u = c[a] / (c[a] - c[b]); x += (a & 1) + ((b & 1) - (a & 1)) * u; y += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * u; z += (a >> 2) + ((b >> 2) - (a >> 2)) * u; t++; }
    x = lo[0] + (i + x / t) * step; y = lo[1] + (j + y / t) * step; z = lo[2] + (k + z / t) * step; at[id(i, j, k)] = P.length / 3; P.push(x, y, z);
    const e = step * .6, gx = f(x + e, y, z)[0] - f(x - e, y, z)[0], gy = f(x, y + e, z)[0] - f(x, y - e, z)[0], gz = f(x, y, z + e)[0] - f(x, y, z - e)[0], l = Math.hypot(gx, gy, gz) || 1; N.push(gx / l, gy / l, gz / l); col.set(colours[f(x, y, z)[1]]); C.push(col.r, col.g, col.b);
  }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? ix.push(a, c, b, a, d, c) : ix.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const s = v[id(i, j, k)] < 0;
    if (s !== v[id(i + 1, j, k)] < 0) quad(at[id(i, j - 1, k - 1)], at[id(i, j, k - 1)], at[id(i, j, k)], at[id(i, j - 1, k)], !s);
    if (s !== v[id(i, j + 1, k)] < 0) quad(at[id(i - 1, j, k - 1)], at[id(i - 1, j, k)], at[id(i, j, k)], at[id(i, j, k - 1)], !s);
    if (s !== v[id(i, j, k + 1)] < 0) quad(at[id(i - 1, j - 1, k)], at[id(i, j - 1, k)], at[id(i, j, k)], at[id(i - 1, j, k)], !s); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setIndex(ix); return g;
}

/** A right hand closed round the wheel's grip, thumb resting over the front. Colours: 0 glove, 1 knuckle padding, 2 trim, 3 palm. */
export function gloveShape(colours) {
  // Chains of tapering capsules: [from, to, radius, radius, colour, how softly it melts into the rest]
  const S = [], bone = (a, b, r0, r1, c = 0, k = .008) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; S.push([...a, ...d, d[0] ** 2 + d[1] ** 2 + d[2] ** 2, r0, r1, c, k]); };
  bone([.1525, -.010, .003], [.1500, -.040, .0150], .0200, .0238, 0, .012); bone([.141, -.034, .021], [.135, -.012, .020], .0190, .0156, 0, .010);          // back of the hand and the ball of the thumb
  bone([.135, -.012, .020], [.119, -.007, .0165], .0142, .0117, 0, .006); bone([.119, -.007, .0165], [.1185, -.0068, .0166], .0126, .0126, 0, .004); bone([.119, -.007, .0165], [.1025, -.0055, .0060], .0116, .0094, 3, .004);   // thumb, hooked over the grip, a little thicker at its joint
  bone([.1560, .0035, .0035], [.1590, .0005, -.0060], .0128, .0132, 0, .006);  // knuckle of the first finger
  for (let i = 0; i < 4; i++) { const y = -.003 - i * .0200, s = [1, 1.05, 1.02, .92][i]; bone([.157, y, .000], [.1605, y, -.018], .0118 * s, .0120 * s, 0, .006); bone([.1605, y, -.018], [.147, y - .001, -.0350], .0114 * s, .0104 * s, 1, .004); bone([.147, y - .001, -.0350], [.121, y - .002, -.0355], .0102 * s, .0095 * s, 0, .004); bone([.121, y - .002, -.0355], [.107, y - .003, -.0215], .0094 * s, .0086 * s, 3, .003); }
  bone([.150, -.040, .015], [.1535, -.062, .0225], .0240, .0212, 0, .012); bone([.1535, -.062, .0225], [.1562, -.080, .0300], .0212, .0236, 0, .012);  // wrist, then the cuff; the sleeve takes over from here
  return (x, y, z) => {
    let d = 1, c = 0, near = 1; for (const s of S) { const px = x - s[0], py = y - s[1], pz = z - s[2], t = Math.min(1, Math.max(0, (px * s[3] + py * s[4] + pz * s[5]) / s[6])), q = Math.hypot(px - s[3] * t, py - s[4] * t, pz - s[5] * t) - (s[7] + (s[8] - s[7]) * t), k = s[10]; if (q < near) { near = q; c = s[9]; } const h = Math.max(k - Math.abs(d - q), 0) / k; d = Math.min(d, q) - h * h * k * .25; }
    // Creases where the leather bunches: across the thumb root, over the wrist and at each finger joint.
    d += .0007 * Math.sin(y * 240 + z * 200 + Math.sin(x * 170) * 1.8) * Math.min(1, Math.max(.2, (-.03 - y) * 30));
    return [d, c];
  };
}

/** Darkens the places a hand hides from the light: between the fingers, under the thumb. */
export function shade(g, f, reach = .009) {
  const P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color; for (let i = 0; i < P.count; i++) { let o = 0; for (const k of [.45, 1]) { const r = reach * k; o += Math.max(0, 1 - f(P.getX(i) + N.getX(i) * r, P.getY(i) + N.getY(i) * r, P.getZ(i) + N.getZ(i) * r)[0] / r); } const l = Math.max(.22, 1 - o * .62); C.setXYZ(i, C.getX(i) * l, C.getY(i) * l, C.getZ(i) * l); } return g;
}

/** The thumb of that hand leaves the grip and lands on a button. Adds two poses to the glove: halfway there, and pressing.
 *  to: where the last joint ends when the button is down. */
export function thumbPress(g, to) {
  const V = (...a) => new THREE.Vector3(...a), A = V(.141, -.034, .021), J = [V(.135, -.012, .020), V(.119, -.007, .0165), V(.1025, -.0055, .0060)], L1 = J[0].distanceTo(J[1]), L2 = J[1].distanceTo(J[2]);
  const pose = (root, tip, out) => { const d = tip.clone().sub(root), l = Math.min(d.length(), (L1 + L2) * .998), n = d.normalize(), c = (L1 * L1 + l * l - L2 * L2) / (2 * L1 * l), side = out.clone().addScaledVector(n, -out.dot(n)).normalize(), k = root.clone().addScaledVector(n, L1 * c).addScaledVector(side, L1 * Math.sqrt(Math.max(0, 1 - c * c))); return [root, k, root.clone().addScaledVector(n, l)]; };
  const end = pose(V(.1345, -.0095, .0235), to, V(.35, 0, 1)), mid = pose(V(.1350, -.0105, .0225), J[2].clone().lerp(to, .5).add(V(.004, .001, .012)), V(.2, 0, 1)), seg = (p, a, b) => { const ab = b.clone().sub(a), t = Math.max(0, Math.min(1, p.clone().sub(a).dot(ab) / ab.lengthSq())); return [p.distanceTo(a.clone().addScaledVector(ab, t)), t]; }, ease = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  // Everything that is not thumb: the back of the hand and the four fingers.
  const rest = [[V(.1525, -.010, .003), V(.150, -.040, .015), .022], [V(.156, .0035, .0035), V(.159, .0005, -.006), .013]]; for (let i = 0; i < 4; i++) { const y = -.003 - i * .0200; rest.push([V(.157, y, 0), V(.1605, y, -.018), .012], [V(.1605, y, -.018), V(.147, y - .001, -.035), .011], [V(.147, y - .001, -.035), V(.121, y - .002, -.0355), .010], [V(.121, y - .002, -.0355), V(.107, y - .003, -.0215), .009]); }
  const P = g.attributes.position, N = g.attributes.normal, n = P.count, base = new Float32Array(P.array), p = V(), q = V(), a = V(), b = V(), c = V(), T = [];
  const W = new Float32Array(n * 3); for (let i = 0; i < n; i++) { p.fromBufferAttribute(P, i); const [d0, t0] = seg(p, A, J[0]), [d1, t1] = seg(p, J[0], J[1]), [d2, t2] = seg(p, J[1], J[2]), th = Math.min(d0 - .0173, d1 - .0130, d2 - .0106), other = Math.min(...rest.map(([u, v, r]) => seg(p, u, v)[0] - r)), own = ease(-.004, .005, other - th); const s = d2 - .0106 <= Math.min(d1 - .0130, d0 - .0173) ? 2 + t2 : d1 - .0130 <= d0 - .0173 ? 1 + t1 : t0; const w0 = ease(.1, 1, s) * own, w1 = ease(.75, 1.35, s) * own, w2 = ease(1.7, 2.3, s) * own; W[i * 3] = w0; W[i * 3 + 1] = w1; W[i * 3 + 2] = w2; }
  const before = g.clone(); before.computeVertexNormals(); const N0 = before.attributes.normal; g.morphAttributes.position = []; g.morphAttributes.normal = [];
  for (const to3 of [mid, end]) { const q1 = new THREE.Quaternion().setFromUnitVectors(J[1].clone().sub(J[0]).normalize(), to3[1].clone().sub(to3[0]).normalize()), q2 = new THREE.Quaternion().setFromUnitVectors(J[2].clone().sub(J[1]).normalize(), to3[2].clone().sub(to3[1]).normalize()), out = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { p.fromArray(base, i * 3); const w0 = W[i * 3], w1 = W[i * 3 + 1], w2 = W[i * 3 + 2]; a.copy(p).add(to3[0]).sub(J[0]); b.copy(p).sub(J[0]).applyQuaternion(q1).add(to3[0]); c.copy(p).sub(J[1]).applyQuaternion(q2).add(to3[1]); q.copy(p).lerp(a, w0).lerp(b, w1).lerp(c, w2); q.toArray(out, i * 3); }
    const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.BufferAttribute(out, 3)); m.setIndex(g.index); m.computeVertexNormals(); const M = m.attributes.normal, dp = new Float32Array(n * 3), dn = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) { dp[i] = out[i] - base[i]; dn[i] = M.array[i] - N0.array[i]; } g.morphAttributes.position.push(new THREE.Float32BufferAttribute(dp, 3)); g.morphAttributes.normal.push(new THREE.Float32BufferAttribute(dn, 3)); }
  g.morphTargetsRelative = true; return g;
}
