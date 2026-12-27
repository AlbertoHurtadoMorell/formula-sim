// The racing car itself: a sculpted model in four levels of detail, and what it is made of. The shapes were built in Blender and come from shape-car.js.
import * as THREE from '../lib/three.module.min.js';
import { canvasTex } from './geo.js';
import { WET, NOW } from './look.js';
import { COATS } from './field.js';
import { bytes } from './raw.js';

/** Where the wheels sit: half track in front and behind, axle lines. LOW: how far a loaded tyre settles into the road. */
export const AXLE = { f: -1.836, r: 1.564, xf: .80, xr: .78, y: .356 };
/** Some of a geometry's parts by name, or with but = true everything except them. Shares the points, brings its own list of triangles. */
export function piece(g, names, but = false) {
  const src = g.index.array, P = g.userData.parts, L = Object.entries(P).filter(([k]) => names.includes(k) !== but).flatMap(q => q[1]), I = new src.constructor(L.reduce((t, q) => t + q[1], 0)); let k = 0; for (const [a, n] of L) { I.set(src.subarray(a, a + n), k); k += n; }
  const o = new THREE.BufferGeometry(); for (const a in g.attributes) o.setAttribute(a, g.attributes[a]); o.setIndex(new THREE.BufferAttribute(I, 1)); o.boundingSphere = g.boundingSphere; return o;
}
/** The triangles of a geometry whose middle passes the test (in metres), as a small geometry of its own. */
export function carve(g, names, keep) {
  const I = g.index.array, P = g.attributes.position.array, k = UNIT / 32767, seen = new Map(), ix = []; for (const n of names) for (const [a, c] of g.userData.parts[n] || []) for (let i = a; i < a + c; i += 3) { const m = [0, 1, 2].map(j => (P[I[i] * 4 + j] + P[I[i + 1] * 4 + j] + P[I[i + 2] * 4 + j]) * k / 3); if (!keep(...m)) continue; for (let j = 0; j < 3; j++) { const v = I[i + j]; if (!seen.has(v)) seen.set(v, seen.size); ix.push(seen.get(v)); } }
  const o = new THREE.BufferGeometry(), from = [...seen.keys()]; for (const a in g.attributes) { const s = g.attributes[a], n = s.itemSize, b = new s.array.constructor(from.length * n); from.forEach((v, i) => { for (let j = 0; j < n; j++) b[i * n + j] = s.array[v * n + j]; }); const q = new THREE.BufferAttribute(b, n, s.normalized); if (s.gpuType) q.gpuType = s.gpuType; o.setAttribute(a, q); }
  o.setIndex(ix); o.boundingSphere = g.boundingSphere; return o;
}
/** Drivers on their feet, in three poses and two levels of detail each: { win, trophy, stand }. */
let crew = null; export function loadPeople() {
  return crew ??= loadCar().then(() => import('./shape-people.js')).then(m => { const b = bytes(m.default); const n = new DataView(b).getUint32(4, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 8, n))), o = 8 + n, get = ([at, len], K) => new K(b, o + at, len); return Object.fromEntries(Object.entries(head).map(([k, L]) => [k, L.map(g => whole(null, { p: get(g.p, Int16Array), n: get(g.o, Int16Array), i: get(g.i, Uint16Array), a: get(g.a, Uint8Array), b: get(g.b, Uint8Array), v: g.n }))])); }).catch(e => { crew = null; throw e; });
}
/** A bar of light that runs along whatever has just been fitted: where (metres along the car), how wide, how strong. */
export const SWEEP = { value: new THREE.Vector4(0, .1, 0, 0) };
/** The size of one unit of a stored position: whoever places the model scales it by this. */
export const UNIT = 3.2;
const M = { ready: null, lod: [], lamp: null, skin: null, words: null }; export default M;

const pic = (url, aniso) => new Promise((ok, no) => new THREE.TextureLoader().load(url, t => { t.colorSpace = THREE.NoColorSpace; t.anisotropy = aniso; ok(t); }, undefined, () => no(new Error('The car could not be loaded'))));
/** Fetches the car once. */
export function loadCar() {
  return M.ready ??= (async () => {
    const [b, skin, words, ground] = await Promise.all([import('./shape-car.js').then(m => bytes(m.default), () => { throw new Error('The car could not be loaded'); }), pic('car/car-skin.png', 8), pic('car/car-words.png', 4), pic('car/car-ground.png', 4)]); M.ground = ground; M.skin = skin; M.words = words; words.format = THREE.RedFormat; skin.wrapS = skin.wrapT = words.wrapS = words.wrapT = THREE.ClampToEdgeWrapping;
    const n = new DataView(b).getUint32(4, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 8, n))), o = 8 + n, get = ([at, len], K) => new K(b, o + at, len);
    const open = g => ({ p: get(g.p, Int16Array), n: get(g.o, Int16Array), i: get(g.i, g.w ? Uint32Array : Uint16Array), a: g.a && get(g.a, Uint8Array), b: g.b && get(g.b, Uint8Array), uv: g.uv && get(g.uv, Uint16Array), v: g.n, g: g.g || [] });
    M.lod = head.lod.map(L => ({ paint: whole(open(L['paint-half']), open(L['paint-full'])), mech: whole(open(L['mech-half']), open(L['mech-full'])), wF: whole(null, open(L.wF)), wR: whole(null, open(L.wR)) })); M.lamp = whole(null, open(head.lamp)); M.open = open; return M;
  })().catch(e => { M.ready = null; throw e; });
}
/** Puts the other side of the car on, and makes one geometry of both sides and the middle. */
function whole(h, f) {
  const nv = (h ? h.v * 2 : 0) + f.v, ni = (h ? h.i.length * 2 : 0) + f.i.length, g = new THREE.BufferGeometry(), src = h || f, P = new Int16Array(nv * 4), N = new Int16Array(nv * 4), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni), U = src.uv && new Uint16Array(nv * 2), A = src.a && new Uint8Array(nv * 4), B = src.b && new Uint8Array(nv * 4); let v = 0, k = 0;
  const add = (s, flip) => { P.set(s.p, v * 4); N.set(s.n, v * 4); if (flip) for (let i = 0; i < s.v; i++) { P[(v + i) * 4] *= -1; N[(v + i) * 4] *= -1; } if (U) U.set(s.uv, v * 2); if (A) A.set(s.a, v * 4); if (B) B.set(s.b, v * 4); const x = s.i; for (let i = 0; i < x.length; i += 3) { I[k++] = x[i] + v; I[k++] = x[flip ? i + 2 : i + 1] + v; I[k++] = x[flip ? i + 1 : i + 2] + v; } v += s.v; };
  if (h) { add(h, false); add(h, true); } add(f, false);
  const at0 = {}; for (const [q, o] of [[h, 0], [h, h ? h.i.length : 0], [f, h ? h.i.length * 2 : 0]]) for (const [name, a, n] of q?.g || []) (at0[name] ??= []).push([o + a * 3, n * 3]); g.userData.parts = at0;
  // Positions stay whole numbers on the card; the factor turns them back into metres.
  const at = new THREE.BufferAttribute(P, 4, true); at.gpuType = THREE.FloatType; g.setAttribute('position', at); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); if (U) g.setAttribute('uv', new THREE.BufferAttribute(U, 2, true)); if (A) g.setAttribute('mA', new THREE.BufferAttribute(A, 4, true)); if (B) g.setAttribute('mB', new THREE.BufferAttribute(B, 4, true)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 3.4); g.boundingBox = new THREE.Box3(new THREE.Vector3(-1, 0, -3.2), new THREE.Vector3(1, 1.2, 2.6)); return g;
}
/** A plain copy in metres, for shadows, ghosts and anything else that wants an ordinary shape. */
export function plain(L, wheels = true) {
  const src = [[M.lod[L].paint], [M.lod[L].mech], ...(wheels ? [[M.lod[L].wF, AXLE.xf, AXLE.f, 0], [M.lod[L].wF, -AXLE.xf, AXLE.f, 1], [M.lod[L].wR, AXLE.xr, AXLE.r, 0], [M.lod[L].wR, -AXLE.xr, AXLE.r, 1]] : [])], nv = src.reduce((s, [g]) => s + g.attributes.position.count, 0), ni = src.reduce((s, [g]) => s + g.index.count, 0), P = new Float32Array(nv * 3), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let v = 0, k = 0;
  for (const [g, x = 0, z = 0, turn = 0] of src) { const a = g.attributes.position.array, n = g.attributes.position.count, s = turn ? -1 : 1, y = z ? AXLE.y : 0; for (let i = 0; i < n; i++) { P[(v + i) * 3] = a[i * 4] / 32767 * UNIT * s + x; P[(v + i) * 3 + 1] = a[i * 4 + 1] / 32767 * UNIT + y; P[(v + i) * 3 + 2] = a[i * 4 + 2] / 32767 * UNIT * s + z; } for (const i of g.index.array) I[k++] = i + v; v += n; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeVertexNormals(); return g;
}

/* ---------- materials ---------- */
const NOISE = 'float h2(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); } float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }';
/** Twill: bundles of fibre that go over two and under two. Gives how bright the bundle is and where across it we are; fades out before it would shimmer. */
const TWILL = 'vec3 twill(vec3 p, vec3 n){ vec3 a=abs(n); vec2 q=(a.y>a.x&&a.y>a.z?p.xz:a.x>a.z?p.zy:p.xy)*235.; vec2 w=fwidth(q); float near=1.-smoothstep(.22,.75,max(w.x,w.y)); vec2 c=floor(q), f=fract(q)-.5; float s=step(2.,mod(c.x+c.y,4.)); return vec3(s,mix(f.x,f.y,s)*2.,near); }';
/** Lettering: t is the place inside a label, -1 to 1; h its half size in metres; a, b its columns on the sheet. */
const INK = `float ink(vec2 t, vec2 h, float a, float b, float row, float px){ if(max(abs(t.x),abs(t.y))>1.) return 0.; float tx=(b-a)/(2.*h.x), lod=log2(max(px*tx*1.0,1.)); float v=textureLod(words, vec2((a+(t.x*.5+.5)*(b-a))/2048., 1.-(row+.5-t.y*.5)/16.), max(lod-1.,0.)).r, w=clamp(px*tx/16.,.03,.45); return smoothstep(.5-w,.5+w,v); }`;
const HEAD = `attribute vec4 aI; attribute vec3 aH; varying vec3 vP, vO; flat varying vec4 vI; flat varying vec3 vH;\n`, BODY = `vec3 transformed=position; vP=position*${UNIT.toFixed(1)}; vO=normal; vI=aI; vH=aH;
  { float tk=floor(fract(aI.y+.02)*10.); vI.y=floor(aI.y+.02); if(tk>.5&&vP.z<-2.08){ float sd=tk>2.5?-1.:1., e=(mod(tk,2.)>.5?.62:.29)+.035*sin(vP.z*47.)+.022*sin(vP.y*90.); if(vP.x*sd>e){ vP.x=e*sd; transformed.x=vP.x/${UNIT.toFixed(1)}; } } }   // a broken front wing: everything outside the break is folded into it
  `;
/** What the paint of every coat is made of: metal, roughness, glitter, and the number of its pattern. */
const finish = () => COATS.map(t => new THREE.Vector4(...(t.fin || [.25, .32, .2]), t.cut));
/** All coats in one little table: main, second, trim. */
const palette = () => { const c = new THREE.Color(), a = []; for (const t of COATS) for (const k of ['base', 'second', 'trim']) { c.set(t[k]); a.push(new THREE.Vector3(c.r, c.g, c.b)); } return a; };
const DUST = 'vec3(.088,.080,.069)';
/** What the shading in the crevices does to light: daylight is held back, and the reflection of the sky with it. */
const SHADE = '#include <aomap_fragment>\n reflectedLight.indirectDiffuse*=occ*1.7; reflectedLight.indirectSpecular*=mix(.12,1.,smoothstep(0.,.75,occ)); clearcoatSpecularIndirect*=mix(.08,1.,smoothstep(.05,.8,occ)); reflectedLight.directSpecular*=mix(.4,1.,occ); reflectedLight.directDiffuse*=mix(.55,1.,occ);';

export function paintMaterial(u) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .4, metalness: .2, clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: 1 }); Object.assign(u, { skin: { value: M.skin }, words: { value: M.words }, team: { value: palette() }, fin: { value: finish() }, sweep: SWEEP, soil: u.soil || { value: 1 }, uWetC: WET });
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + HEAD + 'varying vec2 vS; attribute vec2 uv0;').replace('#include <begin_vertex>', BODY + ' vS=uv;').replace('attribute vec2 uv0;', '');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vP, vO; flat varying vec4 vI; flat varying vec3 vH; varying vec2 vS; uniform sampler2D skin, words; uniform float soil; uniform vec3 uWetC; float wetS, bead; vec2 bs; uniform vec4 sweep;  uniform vec3 team[${COATS.length * 3}]; uniform vec4 fin[${COATS.length}]; vec4 coat; float occ, bare, dirt, fib, spark; ${NOISE} ${TWILL}
      vec2 tile(float k){ float c=mod(k,3.), r=floor(k/3.+.01); vec2 q=clamp(vS,.002,.998); return vec2((c+q.x)/3., 1.-(r+1.-q.y)*.5); }
      ${INK}
      float digits(vec2 t, vec2 h, float n, float px){ if(max(abs(t.x),abs(t.y))>1.) return 0.; float d; if(n<9.5){ d=n; t.x=t.x*2.; if(abs(t.x)>1.) return 0.; } else { d=t.x<0.?floor(n/10.+.01):mod(n,10.); t.x=t.x<0.?t.x*2.+1.:t.x*2.-1.; } return ink(t*.96,vec2(h.x*.5,h.y),d*100.,d*100.+100.,15.,px); }`)
      .replace('#include <map_fragment>', `
      float px=max(length(fwidth(vP))*.75,.0004), row=vI.z; int tq=int(vI.x+.5), ti=(tq>31&&vP.z>sweep.x?tq/32-1:tq-tq/32*32)*3; coat=fin[ti/3]; float cut=coat.w;   // while a car is repainted, the old coat is still on behind the bar of light
       vec3 lay=(texture2D(skin,tile(cut)).rgb-.5)*.064, low=texture2D(skin,tile(5.)).rgb; vec3 on=smoothstep(-vec3(px),vec3(px),lay); occ=low.r; on*=1.-vec3(.40,.60,.80)*smoothstep(.022,.08,px);   // far away a car is its team's colour, not the mean of everything painted on it
      vec3 c=team[ti], c2=team[ti+1], c3=team[ti+2]; c=mix(c,c2,on.r); vec3 under=c; c=mix(c,c3,on.g); { float tail=step(2.05,vP.z)*step(.60,vP.y); on.b*=1.-tail; c=mix(c,under=team[ti],tail*step(.15,vO.z)); }   // the rear wing wears the team's colour: it is all a driver sees of the car ahead
      { float sg=vO.x<0.?1.:-1., w=0.; vec3 a=abs(vO); int kc=int(cut+.5); vec3 s1=kc==1?vec3(1.42,.735,.29):kc==4?vec3(1.12,.785,.36):vec3(1.0,.795,.385), s2=kc==0?vec3(.08,.520,.36):kc==3?vec3(-.10,.535,.27):vec3(.24,.508,.42);
        if(a.x>.48){ vec2 p=vec2(vP.z,vP.y);
          vec2 h=vec2(s1.z,s1.z*.128), d=p-vec2(s1.x,s1.y+(s1.x-p.x)*.215); w=max(w,ink(vec2(d.x*sg,d.y)/h,h,0.,1000.,row,px));
          h=vec2(s2.z,s2.z*.128); d=p-vec2(s2.x,s2.y+(s2.x-p.x)*.12); w=max(w,ink(vec2(d.x*sg,d.y)/h,h,0.,1000.,row,px));
          h=vec2(.27,.0708); d=p-vec2(-1.22,.470+(p.x+1.22)*.055); w=max(w,ink(vec2(d.x*sg,d.y)/h,h,1560.,2048.,row,px));
          h=vec2(.180,.0411); d=p-vec2(2.232,kc==0?.80:.745); w=max(w,ink(vec2(d.x*sg,d.y)/h,h,1000.,1560.,row,px));
          h=vec2(.105,.0240); d=p-vec2(-2.425,.275+(p.x+2.425)*.10); w=max(w,ink(vec2(d.x*sg,d.y)/h,h,1000.,1560.,row,px));
          h=vec2(.075,.058); d=p-vec2(1.72,.850+(1.72-p.x)*.14); w=max(w,digits(vec2(d.x*sg,d.y)/h,h,vI.w,px)); }
        else if(vO.y>0.){ vec2 h=vec2(.070,.085); w=max(w,digits(vec2(-vP.x,vP.z+2.30)/h,h,vI.w,px)); h=vec2(.27,.0617); w=max(w,ink(vec2(vP.z+1.42,vP.x)/h,h,1000.,1560.,row,px)); h=vec2(.21,.0269); w=max(w,ink(vec2(-(vP.x-.53*sign(vP.x)),vP.z+2.466-.267*(abs(vP.x)-.53))/h,h,0.,1000.,row,px)); h=vec2(.34,.0435); w=max(w,ink(vec2(-vP.x,vP.z-2.382)/h,h,0.,1000.,row,px)); }
        else if(vP.z>2.2){ vec2 h=vec2(.34,.0350); w=ink(vec2(vP.x,vP.y-.897)/h,h,0.,1000.,row,px); }
        float l=dot(under,vec3(.25,.65,.10)); c=mix(c,l>.25?vec3(.011,.012,.014):vec3(.86,.86,.84),w); }
      bare=on.b; vec3 tw=twill(vP,vO); fib=mix(0.,mix(-1.,1.,tw.x),tw.z*bare); vec3 cf=vec3(.0195,.0205,.0225)*mix(1.,mix(.55,1.55,tw.x)*(1.-.55*tw.y*tw.y),tw.z); c=mix(c,cf,bare);
      float jn=low.g*(1.-smoothstep(.004,.02,px)); c*=1.-.75*smoothstep(.55,.9,jn); dirt=soil*(low.b*(.15+.50*vn(vP.zy*vec2(6.,13.)))+.10*vn(vP.zx*70.)*vn(vP.zy*9.)); c=mix(c,${DUST},dirt*.34);
      // A colour that is too bright turns to chalk in full sun. Real paint reflects a third of the light at most, and stays a colour.
      { float l=dot(c,vec3(.25,.65,.10)), lo=min(c.r,min(c.g,c.b)); c=max(mix(vec3(l),c,1.16),0.)*mix(.86,.80,smoothstep(.0,.6,lo))*(1.+coat.x*.42); }
      // Flakes of metal in the paint: each lies a little differently, so a few flash as the light passes. Too fine to see from further off.
      spark=0.; { float near=1.-smoothstep(.0009,.0032,px); if(near>.01&&coat.z>.01){ vec2 q=(abs(vO.y)>.6?vP.xz:abs(vO.x)>.6?vP.zy:vP.xy)*620.; spark=(h2(floor(q))-.5)*near*coat.z*(1.-bare); c*=1.+spark*.55; } }
      wetS=uWetC.x*smoothstep(-.3,.6,vO.y); bead=0.; bs=vec2(0.); if(uWetC.x>.01&&px<.014){ vec2 sk=abs(vO.y)>.6?vP.xz:abs(vO.x)>.6?vP.zy:vP.xy;
        // Small beads for a close look, and among them the fat drops that can still be told apart from a few steps away. On the flanks those run down and leave a trail.
        for(int n=0;n<2;n++){ float big=float(n), lim=mix(.0045,.014,big); if(px>=lim) continue; float run=big*(1.-smoothstep(.35,.75,abs(vO.y))), wb=max(wetS,uWetC.x*.62*big*step(-.55,vO.y)); vec2 q=sk*mix(84.,31.,big)*vec2(1.,1.-.62*run), id=floor(q), f=fract(q)-.5; float h1=vn(id*1.37+.5), h2_=vn(id*2.11+7.5), h3=vn(id*.93+19.5), rr=mix(.14,.42,h3*h3)*mix(1.,.62,big); vec2 at=f-(vec2(h1,h2_)-.5)*.5, d=at/(rr*vec2(1.,1.-.45*run)); if(at.y>0.&&run>.5) d=vec2(d.x*(1.+at.y*2.),at.y*1.5); float e=dot(d,d), k=step(1.-wb*mix(.72,.60,big),fract(h1*9.7+h2_*5.3))*(1.-smoothstep(.7,1.,e))*(1.-smoothstep(lim*.4,lim,px)); if(k>bead){ bead=k; bs=d*(.5+.7*e)*k; } } }
      c*=(1.-.14*wetS)*(1.-bead*clamp(bs.y,-.9,.6)*.55); diffuseColor.rgb=c;`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{ float w=(vP.z-sweep.x)/sweep.y; totalEmissiveRadiance+=mix(vec3(1.,.80,.55),vec3(.25,.6,1.),sweep.w)*exp(-w*w)*sweep.z; }')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(coat.y-spark*.16,.42+fib*.12,bare)+dirt*.3;\n#ifndef USE_CLEARCOAT\nroughnessFactor=mix(coat.y*.55,.34,bare)+dirt*.35;\n#endif\nroughnessFactor=mix(roughnessFactor*(1.-.4*wetS),.05,bead);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=mix(coat.x,.0,bare);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif(bead>.001){ vec3 T=normalize(dFdx(-vViewPosition)), B=normalize(cross(normal,T)); normal=normalize(normal+(T*bs.x+B*bs.y)*1.05); }').replace('#include <clearcoat_normal_fragment_maps>', '\n#ifdef USE_CLEARCOAT\nif(bead>.001) clearcoatNormal=normal;\n#endif').replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat*=mix(1.,.55,bare)*(1.-dirt*.55); material.clearcoatRoughness=min(material.clearcoatRoughness+dirt*.35+bare*.06,1.);\n#endif').replace('#include <aomap_fragment>', SHADE + ' { float open=mix(1.,.46,min(soil,1.)*smoothstep(-.2,.7,vO.y)); reflectedLight.indirectSpecular*=open; clearcoatSpecularIndirect*=open; }'); }; m.customProgramCacheKey = () => 'car-paint'; return m;
}
/** Everything on the car that is not paint. What it is made of is written on every corner of the model. */
export function mechMaterial(u) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .5, metalness: 0, clearcoat: 1, clearcoatRoughness: .07, side: THREE.DoubleSide });
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + HEAD + 'attribute vec4 mA, mB; varying vec4 vA, vB; flat varying float vC;').replace('#include <begin_vertex>', BODY + ' vA=mA; vB=mB; vC=floor(mB.w*255.+.5);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vP, vO; flat varying vec4 vI; flat varying vec3 vH; varying vec4 vA, vB; flat varying float vC; uniform vec3 team[${COATS.length * 3}]; float occ, fib, dirt, gloss; uniform float soil; uniform vec4 sweep; uniform sampler2D words; vec3 glow; ${NOISE} ${TWILL} ${INK}`)
      .replace('#include <map_fragment>', `
      int tq=int(vI.x+.5), ti=(tq>31&&vP.z>sweep.x?tq/32-1:tq-tq/32*32)*3; vec3 c=max(vA.rgb*vA.rgb,vec3(.034,.035,.037)); occ=.20+.80*vA.a; glow=vec3(0.); gloss=vB.z; float px=max(length(fwidth(vP))*.75,.0004); int k=int(vC+.5);
      if(k==4){ vec3 q=vP-vec3(0.,.800,.145); float mir=step(.4,abs(vP.x)); vec3 h1=vH, h2=team[ti+2], h3=team[ti]; if(mir>.5) c=team[ti+1]; else { float a=atan(abs(q.x),-q.z); c=h1; float st=abs(q.x)-(.020+.020*smoothstep(-.1,.14,q.z)); c=mix(c,h2,smoothstep(px,-px,st)*step(0.,q.y)); c=mix(c,h3,smoothstep(px,-px,abs(st-.011)-.004)*step(0.,q.y)); float b=q.y+.072-.055*sin(a*1.6+.5); c=mix(c,h3,smoothstep(px,-px,b)); c=mix(c,h2,smoothstep(px,-px,abs(b-.007)-.0045)); } }
      else if(k==5){ vec3 b=mix(team[ti],vec3(.015),.12); float sh=smoothstep(.15,.17,abs(vP.x))*step(.5,vP.y); c=mix(b,team[ti+1],sh)*(.72+.4*vn(vP.xy*260.)*vn(vP.zy*230.)+.1); }
      else if(k==9){ // race suit of a driver on foot: a: stripe, yoke, belt
        vec3 b1=mix(team[ti],vec3(.012),.10), b2=team[ti+1], b3=team[ti+2]; float lb=dot(b1,vec3(.25,.65,.1)), ls=dot(b2,vec3(.25,.65,.1)); vec3 st=abs(lb-ls)>.12?b2:b3; c=mix(b1,st,smoothstep(.45,.55,vA.g)); c=mix(c,b3,smoothstep(.45,.55,vA.r)); c=mix(c,vec3(.02),smoothstep(.4,.6,vA.b)); float w=0.; vec2 h=vec2(.115,.0147);
        if(vO.z<-.2){ w=ink(vec2(-vP.x,vP.y-1.255)/h,h,0.,1000.,vI.z,px); h=vec2(.052,.0119); w=max(w,ink(vec2(-(vP.x+.095),vP.y-1.335)/h,h,1000.,1560.,vI.z,px)); c=mix(c,vec3(.02),smoothstep(.0035,.002,abs(vP.x))*step(.95,vP.y)*step(vP.y,1.49)*(1.-w)); } else if(vO.z>.3){ h=vec2(.145,.0186); w=ink(vec2(vP.x,vP.y-1.30)/h,h,0.,1000.,vI.z,px); }
        c=mix(c,dot(c,vec3(.25,.65,.1))>.17?vec3(.012):vec3(.84),w); c*=.86+.22*vn(vP.xy*420.)*(1.-smoothstep(.001,.004,px)); }
      else if(k==6){ glow=c*2.2; c=vec3(.01); } else if(k==7) c=mod(vI.w,2.)<.5?vec3(.012):vec3(.72,.62,.02);
      else if(k==8) c=mix(vec3(.010,.012,.018),vec3(.05,.022,.004),smoothstep(-.02,.06,vP.y-.80));
      float metal=step(.47,vB.y), weave=(1.-metal)*min(vB.y*2.55,1.); vec3 tw=twill(vP,vO); fib=mix(0.,mix(-1.,1.,tw.x),tw.z*weave); c*=mix(1.,mix(.55,1.6,tw.x)*(1.-.55*tw.y*tw.y),tw.z*weave);
      dirt=soil*(k==9?.1:1.)*(smoothstep(.40,.05,vP.y)*.5+.14)*(.25+.75*vn(vP.zy*vec2(9.,21.)+vP.x*7.))*(k==8||k==4?.15:1.); c=mix(c,${DUST},dirt*.26*(1.-metal*.5)); diffuseColor.rgb=c;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(vB.x+fib*.10+dirt*.22,.03,1.);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=metal;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{ float w=(vP.z-sweep.x)/sweep.y; totalEmissiveRadiance+=mix(vec3(1.,.80,.55),vec3(.25,.6,1.),sweep.w)*exp(-w*w)*sweep.z; } totalEmissiveRadiance+=glow;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat*=gloss*(1.-dirt*.5); material.clearcoatRoughness=min(material.clearcoatRoughness+dirt*.3,1.);\n#endif').replace('#include <aomap_fragment>', SHADE); }; m.customProgramCacheKey = () => 'car-mech'; return m;
}
/** Tyre walls as a strip that runs once round the wheel: the maker's name twice and the coloured lines. Below it the same strip as it looks at speed. Red: what takes the compound's colour. Green: the small print. Blue: the ribs of the rubber. */
export function wallTex() {
  return canvasTex(2048, 256, (x, w, h) => { x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.globalCompositeOperation = 'lighter'; const F = 'Saira,"Arial",sans-serif'; if ('fontStretch' in x) x.fontStretch = 'expanded';
    for (let k = 0; k < 2; k++) { const o = k * 1024; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#f00'; x.font = `900 84px ${F}`; x.fillText('CERÇ', o + 300, 66, 330); x.font = `800 60px ${F}`; x.fillText('PISTA', o + 640, 66, 220); x.strokeStyle = '#f00'; x.lineWidth = 11; x.beginPath(); x.moveTo(o + 790, 22); x.lineTo(o + 1010, 22); x.moveTo(o + 14, 22); x.lineTo(o + 100, 22); x.stroke(); x.fillStyle = 'rgb(0,190,0)'; x.font = `700 19px ${F}`; x.fillText('305/720 R18   FOR COMPETITION USE', o + 890, 78, 230); x.fillStyle = 'rgb(0,0,255)'; for (let i = 0; i < 128; i++) x.fillRect(o + i * 8, 112, 2.5, 14); } x.globalCompositeOperation = 'source-over';
    const d = x.getImageData(0, 0, w, 128), s = new Float64Array(128 * 3); for (let j = 0; j < 128; j++) { for (let i = 0; i < w; i++) for (let c = 0; c < 3; c++) s[j * 3 + c] += d.data[(j * w + i) * 4 + c]; x.fillStyle = `rgb(${[0, 1, 2].map(c => Math.round(s[j * 3 + c] / w)).join()})`; x.fillRect(0, 128 + j, w, 1); } }, { aniso: 8 });
}
/** The colour each compound wears, in the order of RINGS. A wheel carries its number in aS.x, on top of how fast it turns: 2 x compound + 0 to 1. */
export const RINGS = { soft: 0, medium: 1, hard: 2, inter: 3, wet: 4 };
const COLS = ['#e8281f', '#f2cf22', '#eceae4', '#3fc46c', '#4b8cf5'];
export function wheelMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .85 }), u = { wall: { value: wallTex() }, ringC: { value: COLS.map(c => new THREE.Color(c)) }, uWetC: WET };
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aS; attribute vec4 mA; varying vec3 vP; varying float vAo; flat varying float vK; flat varying vec2 vS; flat varying float vR;').replace('#include <begin_vertex>', `float kd=floor(mA.x*255.+.5); vec3 transformed=position; vP=position*${UNIT.toFixed(1)}; vAo=mA.y; vK=kd; vS=aS; vS.x=fract(aS.x*.5)*2.; vR=floor(aS.x*.5+.001); if(kd==4.&&vS.x<.5) transformed=vec3(0.);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vP; varying float vAo; flat varying float vK; flat varying vec2 vS; flat varying float vR; uniform sampler2D wall; uniform vec3 ringC[5], uWetC; float rgh, mtl, occ; vec3 glow; ${NOISE}
      vec3 ember(float h){ return vec3(4.6,.75,.07)*smoothstep(.12,1.,h)*h+vec3(3.,1.9,.5)*smoothstep(.72,1.,h); }`)
      .replace('#include <map_fragment>', `
      float r=length(vP.yz), px=max(length(fwidth(vP)),.0003); vec3 c; glow=vec3(0.); occ=.25+.75*vAo; mtl=0.; int k=int(vK+.5);
      if(k==0){ float half_=abs(vP.x), an=atan(vP.z,vP.y)/6.2831853+.5, side=step(r,.3520); float v=clamp((.342-r)/.090,0.,1.); vec2 g=vec2(fwidth(an),fwidth(v)); g.x=min(g.x,fwidth(fract(an+.25))); vec2 q=vec2(vP.x>0.?1.-an:an,1.-v*.5); vec3 a=textureGrad(wall,q,vec2(g.x,0.),vec2(0.,g.y*.5)).rgb, b=textureGrad(wall,vec2(q.x,q.y-.5),vec2(g.x,0.),vec2(0.,g.y*.5)).rgb; a=mix(a,b,smoothstep(.2,.9,vS.x)); int ri=int(vR+.5); vec3 rc=ringC[ri<0?0:ri>4?4:ri]; vec3 sw=mix(mix(vec3(.0110,.0103,.0097)+a.b*.010,rc,a.r),vec3(.72,.70,.64),a.g);
        float wear=vn(vec2(vP.x*95.,an*9.))*.5+vn(vec2(vP.x*260.,an*60.))*.5*(1.-smoothstep(.002,.008,px)); vec3 tr=vec3(.054,.052,.050)*(.72+.62*wear); tr=mix(tr,vec3(.052,.048,.043),.35*smoothstep(.45,.95,vn(vec2(vP.x*22.,3.)))); c=mix(tr,sw,side); rgh=mix(.80+.12*wear,.58,side); c=mix(c,vec3(.075,.068,.060),.22*side*smoothstep(.30,.35,r)*(1.-uWetC.x));
        // Rain: rubber turns black and carries a broken film of water round with it.
        float film=uWetC.x*(.55+.45*smoothstep(.35,.65,vn(vec2(vP.x*31.,an*46.)))); c*=1.-.45*film*(1.-side); rgh=mix(rgh,mix(.16,.24,side),film*.86); }
      else if(k==1){ c=vec3(.050,.052,.056); mtl=.85; rgh=.34; }
      else if(k==2){ c=vec3(.62,.035,.028); mtl=.9; rgh=.26; }
      else if(k==3){ c=vec3(.050,.047,.045); rgh=.5; mtl=.25; glow=ember(vS.y)*smoothstep(.075,.10,r); }
      else { float open=smoothstep(.055,.085,r)*(1.-smoothstep(.204,.214,r))*mix(.42,.68,smoothstep(.07,.2,r)); c=mix(vec3(.046,.048,.052),vec3(.010),open); mtl=mix(.7,.1,open); rgh=.42; float d=smoothstep(.080,.092,r)*(1.-smoothstep(.160,.168,r)); c+=vec3(.020,.018,.017)*d*open; glow=ember(vS.y)*d*open*.85; c=mix(c,vec3(.62,.035,.028),1.-smoothstep(.030,.033,r)); occ=mix(.85,.6,open); }
      diffuseColor.rgb=c;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor=rgh*(k==0?1.:1.-.4*uWetC.x);`).replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=mtl;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=glow;')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n reflectedLight.indirectDiffuse*=occ*2.1; reflectedLight.indirectSpecular*=mix(.15,1.,occ);'); }; m.customProgramCacheKey = () => 'car-wheel'; return m;
}
