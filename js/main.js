// The game itself: loading circuits, sessions and their rules, the championship, and one picture after another.
import * as THREE from '../lib/three.module.min.js';
import { Track } from './track.js';
import { dress } from './livery.js';
import { Car, build, LIMITS, RATIOS, SHIFT_AT, SPEC, TYRES, trim, wearOver, wetGrip } from './car.js';
import { World } from './world.js';
import { Cockpit, kitOf } from './cockpit.js';
import { Grid, helmet } from './cars.js';
import { loadCar } from './model.js';
import { loadProps } from './props.js';
import { Pace, Meter } from './pace.js';
import { autopilot, FUEL, tank, touch } from './driver.js';
import { Race, rubber, LEVELS, levelOf, suggest } from './race.js';
import { CIRCUITS, ALL, SKY, create, drivers, over, rounds, venueOf, place } from './season.js';
import { decided, equip, growth, spec, stakes, talk, worth } from './team.js';
import { Cinema } from './cinema.js';
import { Hub } from './hub.js';
import { tr, many, laps, low, page, speak, spot, CHOSEN, TONGUES, LANG } from './lang.js';
import { Remote, CAN } from './remote.js';
import { COATS, DRIVERS, LIVERIES, ME, coatOf, trait, cast, cast0, wear, wearing } from './field.js';
import { Mates, TOGETHER } from './mates.js';
import { Input } from './input.js';
import { SPORT, PRO } from './feel.js';
import { Sound } from './audio.js';
import { View, Smoke } from './view.js';
import { Rain, Spray, Sparks, Splash, Storm, Front } from './weather.js';
import { NOW, choose } from './look.js';
import { Director, Film, lens, Chase } from './tv.js';
import { Garage } from './garage.js';
import { RIBBON } from './ribbons.js';
import { UI, SETTINGS, $, fmt, text, dotColour } from './ui.js';
import { renew as modern } from './old.js'; modern();
import { app, WEB, keepOffline, renew, pack, unpack, restore } from './app.js';
import { MEDALS, METAL, PRIZE, DAY, blank, daily, earned, licence, medal, target, targetText, times } from './career.js';

const clamp = (v, a, b) => v < a ? a : v > b ? b : v, stage = $('stage'), V3 = (...a) => new THREE.Vector3(...a);
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('volta.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('volta.' + k, JSON.stringify(v)); } catch { /* private mode */ } } };
/** Where each circuit's road and scenery come from; the rest is in season.js. */
const venue = n => async () => (await import('./venue.js'))[n], FILES = { valles: [() => import('./track-valles.js'), venue('Valles')], riviera: [() => import('./track-riviera.js'), async () => (await import('./riviera.js')).Riviera], ardennes: [() => import('./track-ardennes.js'), venue('Ardennes')], sahra: [() => import('./track-sahra.js'), venue('Sahra')], brianza: [() => import('./track-brianza.js'), venue('Brianza')], represa: [() => import('./track-represa.js'), venue('Represa')], marsa: [() => import('./track-marsa.js'), venue('Marsa')], mojave: [() => import('./track-mojave.js'), venue('Mojave')] };
for (const [k, n] of Object.entries({ southlake: 'Southlake', jiangnan: 'Jiangnan', isebay: 'IseBay', palms: 'Palms', ileverte: 'IleVerte', murtal: 'Murtal', midlands: 'Midlands', danubia: 'Danubia', dunes: 'Dunes', meseta: 'Meseta', caspian: 'Caspian', straits: 'Straits', redhill: 'Redhill', altiplano: 'Altiplano', pearl: 'Pearl' })) FILES[k] = [() => import(`./track-${k}.js`), async () => (await import('./venue2.js'))[n]]; FILES.caspian[1] = async () => (await import('./caspian.js')).Caspian;
/** The two ways to drive. grip and stop: how hard the braking line expects you to corner and brake. aid: what the car does for you, see car.js. */
const STYLES = { sport: { grip: .97, stop: .60, aid: SPORT, hand: 0 }, pro: { grip: 1, stop: .8, aid: PRO, hand: .008 } };   // hand: what a lap costs by doing more yourself; the rivals' pace allows for it
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, phone = matchMedia('(pointer: coarse)').matches, LINK = location.origin + location.pathname;
const set = { cam: 'seat', style: 'pro', gears: 'auto', steer: 'tilt', line: 'on', help: 'full', gfx: 'auto', pace: 'medium', track: 'southlake', laps: '3', from: '10', sky: 'dry', tyre: 'medium', pylonS: 'on', sound: 'on', buzz: 'on', motion: calm ? 'off' : 'on', sensS: 'normal', eng: 'normal', paint: 'red', ...store.get('settings', {}) };
wear(LIVERIES.findIndex(l => l.id === set.paint)); set.paint = LIVERIES[wearing()].id;
// The sixth version: the pillar is see-through unless hidden, and the pedals answer to how the thumb slides, so the hints are shown once more.
// The eighth: Pro is how the game is meant to be driven. The gears stay as they are.
if (!store.get('v8', 0)) { set.style = 'pro'; store.set('v8', 1); }
if (!store.get('v7', 0)) { set.pylonS = 'on'; store.set('v7', 1); }
if (!store.get('v6', 0)) { if (store.get('v5', 0) === 0 && set.help === 'some') set.help = 'full'; store.set('v6', 1); store.set('seen-tilt', 0); store.set('seen-touch', 0); }
for (const [k, ok, d] of [['track', CIRCUITS, 'southlake'], ['style', STYLES, 'pro'], ['pace', LEVELS, 'medium'], ['sky', SKY, 'dry']]) if (!ok[set[k]]) set[k] = d;
for (const [k, , L] of Object.values(SETTINGS).flat()) if (!L.some(q => q[0] === set[k])) set[k] = { gfx: 'auto', help: 'full', sensS: 'normal' }[k] || L[0][0];

/** What the last visit left behind: a drive that was never finished, and whether it ended because the browser gave up. */
const left = store.get('run', null), crashed = !!left && !left.bg && Date.now() - left.t < 864e5; if (crashed) store.set('floor', clamp((left.level ?? 2) + 2, 3, 6));
const G = { mode: 'menu', state: 'run', t: 0, lap: 0, lapT: 0, last: null, best: null, prog: 0, prevS: 0, valid: true, splits: [], rec: [], recT: 0, rivals: [], clock: 0, stuck: 0, times: [] };
let S = equip(store.get('season', null)), A = { ...blank(), ...store.get('career', {}) }, T, car, world, cock, view, garage, cinema, hub, grid, input, prof, race = null, mates = null, sound = new Sound(), smoke, map, rain = null, spray = null, splash = null, storm = null, front = null, tv = null, film = null, flash = 0, sparks, shards, built = null, here = null, ui = new UI(stage, set), sess = null;
/** Lap records are kept for each circuit, and apart for a wet road; Valles keeps the names it always had. */
const rec = (k, id = here, water = sess && SKY[sess.sky]?.live ? -1 : car?.water) => (id === 'valles' ? '' : id + '-') + (water < 0 ? 'mix-' : water ? 'wet-' : '') + k;
/** The places on the grid that stay empty when you drive alone. */
const nobody = Array.from({ length: 19 }, () => ({ hide: true, x: 0, y: 0, z: 0 }));
const mine = { hide: true, prog: 0, x: 0, y: 0, z: 0, yaw: 0, ax: 0, v: 0, steer: 0, spinA: 0, brake: 0 };
window.game = { G, set, ui, get mates() { return mates; }, get cinema() { return cinema; }, get hub() { return hub; }, get car() { return car; }, get view() { return view; }, get track() { return T; }, get prof() { return prof; }, get cock() { return cock; }, get world() { return world; }, get input() { return input; }, get race() { return race; }, get grid() { return grid; }, get spray() { return spray; }, get storm() { return storm; }, get front() { return front; }, get film() { return film; }, get tv() { return tv; }, watch, get garage() { return garage; }, get season() { return S; }, sound, step: dt => step(dt), adapt: d => adapt(d), tune: () => pace, launch: o => launch(o), home: () => home(), get career() { return A; }, rewind: () => rewind() };

function layout() { const w = innerWidth, h = innerHeight, turned = h > w; stage.classList.toggle('turned', turned); const W = turned ? h : w, H = turned ? w : h; stage.style.width = W + 'px'; stage.style.height = H + 'px'; view?.resize(W, H); }
const breath = (ms = 16) => new Promise(r => setTimeout(r, ms));
/** The browser took the graphics away: keep the place on the road and start afresh, a little lighter. */
function lostPicture() {
  if (G.lost) return; G.lost = true; G.paused = true; sound.sleep(true); const drive = sess && G.mode !== 'menu' && G.state !== 'done'; if (drive || G.busy) keep(false); ui.loading(null, tr('The phone ran short of graphics memory. Starting again, a little lighter')); setTimeout(() => location.reload(), 900);
}

/* ---------- loading ---------- */
async function boot() {
  page(stage); $('padbtn').hidden = !CAN; $('p-pad').hidden = !CAN; text('langbtn', LANG.toUpperCase());
  layout(); addEventListener('resize', layout); addEventListener('orientationchange', () => setTimeout(layout, 350)); ui.loading(null, tr('Opening the garage')); await breath();
  await Promise.race([Promise.all(['700 40px Saira', '800 40px "Saira Condensed"'].map(f => document.fonts.load(f))), breath(3500)]).catch(() => {}); ui.load(.3, tr('Opening the garage')); await breath();
  $('gl').addEventListener('webglcontextlost', e => { e.preventDefault(); lostPicture(); }); view = new View($('gl')); view.onTier = tier; input = new Input(stage); if (CAN) { remote = new Remote({ stage, ui, input, view: () => ui.view, wake: () => wake(true), pause: () => pause(true), idle() { if (ui.view === 'cine') hub.tap(); else if (ui.view === 'grid') skipIntro(); }, back: () => step2(), state: () => ({ v: ui.view === 'drive' && !(G.mode === 'race' && G.state === 'done') ? 'drive' : 'menu', man: set.gears === 'manual', sport: set.style === 'sport', can: !!G.can, drs: !!car?.drs, boost: !!car?.boosting, full: car ? Math.round(car.battery / SPEC.battery * 20) / 20 : 1, rew: G.mode === 'race' && G.state === 'run' ? G.rewinds : 0, off: $('rew').classList.contains('on'), lost: $('back').classList.contains('on'), str: !!input.straight, sens: input.sens }) }); input.onCentre = () => remote.centre(); } layout(); ui.load(.6, tr('Opening the garage')); await breath(); await loadCar(); crowned(); garage = new Garage(view.r); crowned(); garage.draw(.01, view.w, view.h); cinema = new Cinema(garage); hub = new Hub(lend); if (TOGETHER) mates = new Mates(friends); ui.load(1, tr('Opening the garage')); await breath(120);
  if (crashed && set.gfx !== 'auto') { set.gfx = 'auto'; store.set('settings', set); }
  if (!A.synced) { A.synced = 1; let xp = 0; for (const id of ALL) for (const w of [0, 1]) { const m = medal(id, w ? .5 : 0, store.get(rec('best', id, w), null)); if (m) { A.medals[id + (w ? '-wet' : '')] = m; for (let i = 1; i <= m; i++) xp += PRIZE[i]; } } A.xp += xp; store.set('career', A); }
  apply(); home(); ui.loaded(); app.onchange = () => { if (ui.view === 'settings' && ui.page === 'This phone' && document.activeElement?.id !== 'o-code') ui.settings(); if (app.fresh && ui.view === 'home' && !G.busy) renew(); }; keepOffline(); if (crashed) ui.toast(tr('The last drive stopped early. Your place is kept, and the picture is lighter now.'), 6500); input.tiltState(); loop(performance.now()); invited(); setTimeout(() => { sound.prepare(); FILES[set.track][0]().catch(() => {}); }, 700);
}
/** The driver's own seat, in the colours of the car. */
function fitted() { const kit = kitOf(coatOf(ME)); if (cock && cock.kit !== kit) { strip(cock.scene); cock = null; } cock ??= new Cockpit(view.r, world.env, world.noise, kit); cock.brand(sess?.champ ? S?.deal?.name : null); cock.dress(world.env); }
/** Builds a circuit in a given weather and everything on it, clearing away the one before. */
async function raise(id, sky) {
  const key = place3(id, sky); if (built === key) return; const C = CIRCUITS[id], water = SKY[sky].water, old = view.scene, was = built, bar = async (p, t) => { ui.load(p, t); await breath(); }; built = null; const half = G.half; G.half = true; await bar(.04, tr('Travelling'));
  tv = film = null; choose(C.look, SKY[sky]); front = NOW.live ? new Front() : null; const [data, Kind] = await Promise.all([FILES[id][0](), FILES[id][1]()]); if (was || half) { world?.far?.dispose(); sweep(old); } trim(...C.wings); here = id;
  T = new Track(data); T.id = id; T.drs = C.drs(T.length); T.bumpy = C.bumpy; await T.load(); await loadProps(); dress(T, id); car = new Car(T); view.scene = new THREE.Scene(); world = new Kind(T, view.scene); view.onAim = (cam, at) => { world?.carpet?.follow(cam, at.x, at.z); world?.props?.follow(cam); }; world.small = set.gfx === 'low'; prof = T.speedProfile(LIMITS, wetGrip(rubber(water) || 'medium', water)); world.brakePoints = braking(T.speedProfile(LIMITS).v);
  await world.load(view.r); const steps = [...world.steps(view.r, prof), [tr('Casting shadows'), () => world.farShade(view.r)]]; for (let i = 0; i < steps.length; i++) { await bar(.12 + i / steps.length * .68, tr(steps[i][0])); const had = view.scene.children.length; await steps[i][1](); for (const c of view.scene.children.slice(had)) c.name ||= steps[i][0]; }
  await bar(.82, tr('Fitting the cockpit')); fitted(); rain = NOW.wet ? new Rain(view.scene, water > .75 ? 2600 : 1500) : null; spray = NOW.wet ? new Spray(view.scene, 11, world.noise) : null; splash = NOW.wet ? new Splash(view.scene) : null; storm = NOW.storm ? new Storm(view.scene, calm) : null; view.noise = world.noise; view.halo = world.haloMat; smoke = new Smoke(view.scene); sparks = new Sparks(view.scene); shards = new Sparks(view.scene, 60, true); view.sun = world.sun;
  await bar(.87, tr('Lining up twenty cars')); grid = new Grid(view.scene, [...DRIVERS, ME]);
  // Nobody close behind: leave the other cars out of the mirrors.
  view.field = c => !race || view.warm || race.cars.some(r => { const x = r.x - c.x, z = r.z - c.z, b = Math.sin(c.yaw) * x + Math.cos(c.yaw) * z; return b > 0 && b < 260; }) ? [] : grid.meshes; quality(); world.ssr.value = view.tier.post && NOW.wet ? 1 : 0;
  map = drawMap(); race = null; await bar(.90, tr('Warming the tyres')); lines(water); reset('menu'); await warm(p => ui.load(.90 + p * .09, tr('Warming the tyres'))); if (G.lost) return; slim(view.scene); T.splatImage = null; draw(1 / 60); built = key; G.half = false;
}
const place3 = (id, sky) => id + '/' + sky + cast0();
/** Lets go of the circuit altogether, so that the phone has room for something else. */
function leaveTrack() { race = null; world?.far?.dispose(); G.replay = null; film = tv = null; view.rest(); if (!built) return; sweep(view.scene); built = null; for (const t of Object.values(World.pics)) t.then(q => { if (!built && !G.busy) q.dispose(); }).catch(() => {}); }
/** Lets go of everything a finished picture holds. */
function strip(sc) { sc.traverse(o => { o.geometry?.dispose(); for (const m of [o.material].flat()) if (m) { for (const v of Object.values(m)) if (v?.isTexture && v !== World.env && v !== World.noise) v.dispose(); m.dispose(); } if (o.isLight) o.shadow?.map?.dispose(); }); sc.clear(); }
/** Speed profiles for the braking line, for this much water. */
function lines(water) { const g = (G.fit || 1) * wetGrip(rubber(water) || 'medium', water); for (const k in STYLES) STYLES[k].prof = T.speedProfile(LIMITS, STYLES[k].grip * g, STYLES[k].stop); world.paintLine(STYLES[set.style].prof); }
/** Gives a finished circuit's memory back to the phone. The scanned pictures and the sky are shared, so they stay. */
function sweep(sc) {
  const shared = new Set(); for (const v of Object.values(World.pics || {})) shared.add(v); for (const v of Object.values(World.pic || {})) shared.add(v); shared.add(World.env).add(World.noise).add(World.flood);
  const gone = new Set(), drop = o => { if (o && !gone.has(o)) { gone.add(o); o.dispose?.(); if (o.isTexture && o.image instanceof HTMLCanvasElement) o.image.width = o.image.height = 1; } };
  sc.traverse(o => { drop(o.geometry); if (o.isInstancedMesh) drop(o); if (o.isLight) o.shadow?.map?.dispose(); for (const m of [o.material, o.customDepthMaterial].flat()) if (m) { for (const v of Object.values(m)) if (v?.isTexture && !shared.has(v)) drop(v); for (const u of Object.values(view.r.properties.get(m).uniforms || {})) if (u?.value?.isTexture && !shared.has(u.value) && !gone.has(u.value)) u.value.dispose(); drop(m); } }); sc.clear(); view.r.renderLists.dispose();
}
/** Once a drawn picture is on the graphics chip, the canvas it was painted on is only a second copy. Phones have little room for those. */
function slim(sc) {
  const P = view.r.properties, shared = new Set([World.noise, World.env, World.flood]), use = new Map(), see = t => { if (!t?.isTexture || shared.has(t) || !(t.image instanceof HTMLCanvasElement)) return; const q = P.get(t), ok = q.__webglTexture && q.__version === t.version; use.set(t.image, (use.get(t.image) ?? true) && !!ok); };
  sc.traverse(o => { for (const m of [o.material, o.customDepthMaterial].flat()) if (m) { for (const v of Object.values(m)) see(v); for (const u of Object.values(m.uniforms || {})) see(u?.value); } }); for (const [c, ok] of use) if (ok) c.width = c.height = 1;
}
/** Draws absolutely everything once behind the loading screen, so no shader or mesh has to be prepared in the middle of a lap.
    A handful at a time: one picture of the whole circuit is more than a phone's graphics chip will finish before the browser loses patience. */
async function warm(tell) {
  const back = []; for (const sc of [view.scene, cock.scene]) sc.traverse(o => { if (o === view.sun || !(o.isMesh || o.isPoints || o.isGroup)) return; back.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; });
  const p = {}, row = Array.from({ length: 20 }, (_, i) => { T.pos(-20 - i * 8, i % 2 ? 2.6 : -2.6, p); return { ...mine, hide: false, x: p.x, y: p.y, z: p.z, yaw: p.yaw, prog: -20 - i * 8 }; }); grid.update(T, row, true, car); sparks.emit(car.x, car.y, car.z, 0, 0, 5); sparks.update(.001); smoke.emit(car.x, car.y, car.z, 0, 0, true, 1); smoke.update(.01, 400); world.follow(car.x, car.y, car.z, car.yaw);
  const opt = { shake: false, blur: true, pylon: 'on' }, gl = view.r.getContext(), all = back.map(b => b[0]).filter(o => !o.isGroup), size = 26; cock.update(.01, car, world, null, opt); view.warm = true;
  // The chip can prepare many shaders side by side when it is told about all of them before the first one is needed.
  if (gl.getExtension('KHR_parallel_shader_compile')) { const until = performance.now() + 12000, was = view.r.getRenderTarget(); view.r.setRenderTarget(view.rt); const jobs = [[view.scene, view.cam], [cock.scene, cock.cam]].map(([s, c]) => { try { return view.r.compileAsync(s, c); } catch { return null; } }); view.r.setRenderTarget(was); let left = jobs.length; for (const j of jobs) Promise.resolve(j).catch(() => {}).then(() => left--); while (left && performance.now() < until && !G.lost) await breath(20); }
  for (const o of all) o.visible = false;
  for (let i = 0; i < all.length && !G.lost; i += size) { const few = all.slice(i, i + size); for (const o of few) o.visible = true; if (few.includes(cock.pylon)) { cock.pylon.material = cock.ghostly; view.draw(car, cock, opt); cock.pylon.material = cock.solid; } view.draw(car, cock, opt); gl.finish(); for (const o of few) o.visible = false; tell?.(i / all.length); await breath(4); }
  view.warm = false; for (const [o, v, c] of back) { o.visible = v; o.frustumCulled = c; }
}
function braking(v) { const N = T.N, o = []; for (let i = 0; i < N; i++) { const a = v[(i + N - 1) % N], b = v[(i + 1) % N]; if (v[i] < a && v[i] <= b) { let top = 0; for (let k = 0; k < 90; k++) top = Math.max(top, v[(i - k + N) % N]); if (top - v[i] > 24 && (!o.length || i * T.h - o[o.length - 1] > 120)) o.push(i * T.h - 70); } } return o; }

/* ---------- menus ---------- */
function home() {
  cinema?.stop(); garage.off = null; garage.look('car'); garage.dressed(S?.deal?.row ?? null, S?.tyre || set.tyre); garage.rain = garage.loosely = garage.held = false; garage.onDraw = null; G.mode = 'menu'; race = null; input.active = false; sound.sleep(false); (sound.mute(set.sound === 'off'), sound.music(set.sound !== 'fx'), sound.engine(set.eng)); garage.mode = 'car'; const me = S && drivers(S).find(d => d.me);
  const d = daily(), done = A.day?.key === d.key && A.day.done, q = store.get('run', null), ok = q && Date.now() - q.t < 864e5 && CIRCUITS[q.o?.track] && SKY[q.o.sky] && ['race', 'quali', 'trial'].includes(q.o.mode) && !q.o.story && (!q.o.champ || (S && !over(S) && rounds(S)[S.round] === q.o.track)), b = store.get(rec('best', set.track, 0), null), all = Object.values(A.medals).filter(m => m === 3).length;
  ui.home({ season: !S ? tr('Build the car, take the title') : over(S) ? me.pos === 1 ? tr('Champion') : tr`You finished ${place(me.pos)}` : S.results.length ? tr`Round ${S.round + 1} of ${rounds(S).length}. You are ${place(me.pos)}` : tr`Round 1 of ${rounds(S).length}`, seasonAt: S && !over(S) ? venueOf(S) : 'southlake', race: `${CIRCUITS[set.track].name}, ${laps(+set.laps)}`, raceAt: set.track, trial: b ? `${CIRCUITS[set.track].name}, ${fmt(b)}` : all ? tr`${all} gold of ${ALL.length * 2}` : tr('You against the clock'), trialAt: set.track, mates: !mates ? '' : mates.last ? tr('Your garage is still open') : tr('One race or a championship'),
    day: done ? tr('Done. A new one tomorrow') : `${CIRCUITS[d.track].name}, ${low(SKY[d.sky].name)}`, dayAt: d.track, dayDone: done, licence: licence(A.xp), carry: ok ? { title: tr('Carry on'), text: q.snap ? tr`${CIRCUITS[q.o.track].name}, lap ${Math.max(1, q.lap)}, ${place(q.pos)}` : `${CIRCUITS[q.o.track].name}, ` + { race: tr('race'), quali: tr('qualifying'), trial: tr('time trial') }[q.o.mode] , at: q.o.track } : null }); ui.go('home');
}
const SKIES = { race: ['dry', 'cloud', 'turns', 'drizzle', 'rain', 'storm', 'dries'], trial: ['dry', 'cloud', 'drizzle', 'rain', 'storm'] }, cyc = { sky: SKIES.race, pace: ['medium', 'hard', 'expert', 'champion'], laps: ['3', '5', '8', '12'], from: ['20', '10', '1'], tyre: ['soft', 'medium', 'hard'], quali: ['on', 'off'], cal: ['short', 'full'] };
const LEVEL = { medium: tr('Medium'), hard: tr('Hard'), expert: tr('Expert'), champion: tr('Champion') };
function cells(mode) {
  cyc.sky = SKIES[mode] || SKIES.trial;   const water = SKY[set.sky].water, k = rubber(water) || set.tyre, o = [{ key: 'sky', label: tr('Weather'), value: SKY[set.sky].name, col: water ? '#8CC9D6' : null }, { key: 'tyre', label: tr('Tyres'), value: TYRES[k].name, col: TYRES[k].col }];
  if (mode === 'race') o.push({ key: 'pace', label: tr('Rivals'), value: named(set.rate ?? LEVELS[set.pace]) }, { key: 'laps', label: tr('Laps'), value: set.laps }, { key: 'from', label: tr('Start@grid'), value: place(+set.from) }); return o;
}
/** What can be chosen, and what each choice means. */
function options(k) {
  if (k === 'lang') return [{ v: 'own', name: tr('As on this device'), on: !CHOSEN }, ...TONGUES.map(([v, name]) => ({ v, name, on: CHOSEN === v }))];
  const mins = n => Math.max(1, Math.round(CIRCUITS[set.track].ref[0] * 1.08 * n / 60)), T = { sky: v => SKY[v].name, tyre: v => TYRES[v].name, pace: v => LEVEL[v], laps: v => laps(+v), from: v => place(+v), quali: v => v === 'off' ? tr('Off') : tr('On'), cal: v => v === 'full' ? tr('23 races') : tr('8 races') }[k];
  const N = { tyre: v => WEAR[v], laps: v => ui.view === 'pick' ? tr`about ${mins(+v)} min` : '', cal: v => v === 'full' ? tr('the whole year') : tr('the great ones') }[k] || (() => ''); return cyc[k].map(v => ({ v, name: T(v), note: N(v), on: String(set[k] ?? cyc[k][0]) === v }));
}
/** How strong the rivals of a race are: the exact figure, or the one its level stands for. */
const rateOf = o => o.rate ?? LEVELS[o.level] ?? 60, named = r => LEVEL[levelOf(r)];
const goalOf = (order, level, laps) => target(order.indexOf('me') + 1, level, laps);
function pick(mode, dir = 0) { G.pick = mode; if (!(SKIES[mode] || SKIES.trial).includes(set.sky)) set.sky = SKY[set.sky].water ? 'rain' : 'cloud'; ui.list(false); garage.mode = 'ring'; garage.side = 0; garage.show(set.track, CIRCUITS[set.track].drs(lengthOf(set.track)), SKY[set.sky].water ? 0x5aa9ff : CIRCUITS[set.track].when === 'Afternoon' ? 0xc9cdd4 : 0x8d9bd8, dir || 1); ui.go('pick'); ui.pick(set.track, cells(mode), store.get(rec('best', set.track, SKY[set.sky].water), null), dir, mode === 'race' ? { race: targetText(target(+set.from, set.pace, +set.laps)) } : { times: times(set.track, SKY[set.sky].water), have: A.medals[set.track + (SKY[set.sky].water ? '-wet' : '')] || 0 }); $('k-strip').lastChild.textContent = mode === 'race' ? tr('Race') : tr('Drive'); }
const lengthOf = id => RIBBON[id].length;
function turn(d, dir = d) { const i = ALL.indexOf(set.track); set.track = ALL[(i + d + ALL.length) % ALL.length]; store.set('settings', set); sound.ui('tick'); pick(G.pick, dir); clearTimeout(G.pre); G.pre = setTimeout(() => FILES[set.track][0]().catch(() => {}), 500); }
const begun = () => ({ level: set.pace, rate: set.rate ?? LEVELS[set.pace], laps: +set.laps, quali: set.quali !== 'off', cal: set.cal });
/** What the championship may use of the rest of the game. */
/** A race or a qualifying of this round that was begun and left: it goes on from there, it does not start again. */
function held() { const q = store.get('run', null); return q?.snap && q.o?.champ && S && !over(S) && q.o.made === S.made && q.o.at === S.round && rounds(S)[S.round] === q.o.track && (q.o.mode === 'quali' ? !S.grid && q.snap.times?.length : q.o.mode === 'race' && q.lap > 1) ? q : null; }
const lend = { held, get season() { return S; }, set season(v) { S = v; store.set('season', S); crowned(); }, get career() { return A; }, keep(a) { A = a; store.set('career', A); crowned(); }, rate: s => rateOf(s), get garage() { return garage; }, get cinema() { return cinema; }, sound, ui, buzz: p => buzz(p), home: () => home(), free: () => leaveTrack(), rest: () => view.rest(), done() { G.mode = 'menu'; race = null; },
  cells: () => [{ key: 'cal', label: tr('Calendar'), value: set.cal === 'full' ? tr('23 races') : tr('8 races') }, { key: 'pace', label: tr('Rivals'), value: named(set.rate ?? LEVELS[set.pace]) }, { key: 'laps', label: tr('Laps'), value: set.laps }, { key: 'quali', label: tr('Qualifying'), value: set.quali === 'off' ? tr('Off') : tr('On') }] };
function season() { G.mode = 'menu'; race = null; input.active = false; hub.open(); if (S && !over(S)) { const id = venueOf(S); clearTimeout(G.pre); G.pre = setTimeout(() => FILES[id][0]().catch(() => {}), 600); } }

/* ---------- from a menu to the road ---------- */
/** o: { mode, track, sky, laps, level, order, tyre, champ }. Must be called from a tap, because sound and movement need one. */
async function launch(o, snap = null) {
  if (G.busy && o.net) G.next = o; if (G.busy || G.lost) return; G.next = null; if (!o.net && cast0()) { cast(); crowned(); } sound.start(); G.want = o; G.wantSnap = snap; if (phone && set.steer === 'tilt') { G.busy = true; const r = await input.enableTilt(); G.busy = false; if (r !== 'ok') { gate(r); return; } }
  try { if (phone && !document.fullscreenElement) { document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })?.then(() => screen.orientation?.lock?.('landscape')).catch(() => {}); } } catch { /* not offered on this phone */ }
  G.busy = true; cinema.stop(); if (o.net) ui.loading(o.track, tr('Travelling')); try { if (built !== place3(o.track, o.sky)) { const t0 = performance.now(); if (!o.net) ui.loading(o.track, tr('Travelling')); await breath(380); await raise(o.track, o.sky); G.loadT = +((performance.now() - t0) / 1000).toFixed(1); ui.load(1, tr('Ready')); await breath(260); } else if (cock.kit !== kitOf(coatOf(ME))) { fitted(); grid.hats[19].set(helmet()); } if (o.net) await mates.green(o.net); G.busy = false; if (G.lost) return; begin(o, snap); G.tried = false; ui.loaded(); } catch (e) { G.busy = false; if (o.net && !mates.live || G.next) { const n = G.next; if (n && mates.live) { launch(n); return; } if (mates.on) mates.show(); ui.loaded(); return; } console.error(e); built = null; note('load', e); ui.failed(tr('That circuit did not load. Check your connection and try again.'), true); }
}
function begin(o, snap) {
  sound.quiet = false; sound.sleep(false);   // the screens after a race leave it silent
  sess = o; storm?.share(o.net || 0); stage.classList.toggle('net', !!o.net); $('tags').replaceChildren(); G.tape = []; G.rewinds = o.net ? 0 : 3; G.rew = null; G.keepT = 6; G.tapeT = 0; G.trouble = 0; ui.rewinding(false); ME.row = o.champ ? S?.deal?.row : undefined; { const c = o.champ && S?.parts ? spec(S.parts) : null; build(c || {}); G.fit = c ? 1 - (1 - c.down) * .55 : 1; } ui.rival = o.champ && o.mode === 'race' ? S?.rival : null; const tilt = phone && set.steer === 'tilt', water = SKY[o.sky].water; stage.classList.toggle('tilt', tilt || !phone); stage.classList.toggle('pc', !phone); { const n = store.get('runs', 0); stage.classList.toggle('new', phone && n < 3); if (n < 3) store.set('runs', n + 1); } input.useTilt = tilt; input.recentre(); setTimeout(() => input.recentre(), 700); (sound.mute(set.sound === 'off'), sound.music(set.sound !== 'fx'), sound.engine(set.eng)); sound.safe(() => water || SKY[o.sky].live ? sound.weather() : sound.dryUp()); lines(water); if (NOW.live) { front = new Front(); world.baked = null; world.turn(0); cock.dress(world.env); G.lineW = water; }
  car.fit(rubber(water) || (o.mode === 'quali' ? 'soft' : o.tyre) || 'medium', water); reset(o.mode); input.active = true; wake(true); G.goal = o.mode === 'race' && !o.net ? goalOf(o.order, o.level, o.laps) : 0; ui.racing = false; ui.clearTower();
  const key = tilt ? 'tilt' : phone ? 'touch' : ''; G.teach = key && !o.net && !store.get('seen-' + key, 0) ? key : null; if (o.net) Object.assign(G.told, { goal: 1, riv: 1 });
  if (snap && race) { G.teach = null; put(snap); mine.hide = true; G.rewinds = snap.left ?? 3; ui.racing = true; ui.go('drive'); G.hold = 3.2; G.settle = true; keep(false); radio(tr('Welcome back. Same place, same gaps.'), 3000); return; }
  if (snap?.times && o.mode === 'quali') { const q = snap.times[0]; G.teach = null; G.times = [q]; G.prog += T.length; keep(false); ui.go('drive'); G.hold = 2.4; G.settle = true; ui.say(q.ok ? tr`Your ${fmt(q.t)} stands. One more lap.` : tr('The first lap was deleted. One more lap.'), 3600); return; }
  keep(false); if (o.mode === 'race') { G.state = 'intro'; G.t = 0; mine.hide = false; ui.grid(o.order, o.track, `${CIRCUITS[o.track].name}, ${laps(o.laps)}, ${skyName(o.track, o.sky)}` + (o.round ? ', ' + tr`Round ${o.round} of ${o.of}` : ''), o.net ? '' : targetText(G.goal)); if (o.champ) { $('grid').querySelector('.faces').hidden = false; $('grid').querySelector('.plate').hidden = true; hub.faceoff(G.goal, G.pos, o.order); } choice(); ui.go('grid'); ui.replay('grid'); if (calm && !o.net) skipIntro(); if (o.net && mates.clock() + G.go > 0) skipIntro(true); }
  else { ui.go('drive'); if (G.teach) coach(0); else { G.hold = 2.4; G.settle = true; } ui.say(o.mode === 'quali' ? tr('Two flying laps. The best one counts.') : o.daily ? tr`Today's time to beat: ${fmt(o.goal)}` : tr('The clock starts at the line'), 3600); }
}
const once2 = L => L[Math.random() * L.length | 0];
/** Which tyre, asked where it matters: on the grid. */
const WEAR = { soft: tr('quick now, tired at the end'), medium: tr('good all the way'), hard: tr('slow now, strong at the end') };
function choice() { const b = $('g-tyre'), on = !!sess?.champ && G.mode === 'race' && !car.water; b.hidden = !on; if (!on) return; const s = document.createElement('span'); s.textContent = `${TYRES[car.tyre].name}, ${WEAR[car.tyre]}`; b.replaceChildren(s, ...cyc.tyre.map(k => { const n = document.createElement('button'); n.dataset.do = 'rubber'; n.dataset.i = k; n.textContent = TYRES[k].key; n.style.setProperty('--c', TYRES[k].col); n.setAttribute('aria-label', TYRES[k].name); n.setAttribute('aria-pressed', String(k === car.tyre)); return n; })); }
function skipIntro(now) { if (G.state !== 'intro' || (sess.net && !now)) return; mine.hide = true; G.state = 'grid'; G.t = 0; G.lit = -1; ui.go('drive'); if (G.teach) coach(0); else ui.say(car.water ? tr('Wet track. Brake early, be gentle.') : tr`You start ${place(G.pos)}`, 2400); }
function reset(mode) {
  Object.assign(G, { mode, state: 'run', t: 0, lap: 0, lapT: 0, last: null, valid: true, splits: [], rec: [], recT: 0, stuck: 0, clock: 0, wrong: 0, raceBest: undefined, latWas: undefined, hold: 0, coach: null, times: [], warn: 0, pen: 0, yel: 0, said: 0, debt: null, calmT: 0, aim: null, jury: null, mine: false, out: 0, back: null, lag: 0, lags: [], told: {}, finT: 0, finLaps: 0, sec: null, delta: null, flash: null, rivals: [], script: null, tick: 0, paused: false, hits: 0, offs: 0, react: null, quietT: 7, engT: 0, trouble: 0, was: null, cut: null, bog: 0, early: 0 }); input.clear(); car.brk = car.thr = 0; stage.classList.remove('coach', 'over'); G.over = 0; ui.lamps(-1); ui.hush(); car.wearK = 0; car.fuel = 8; car.burn = 0; car.tcCut = 0;
  if (mode === 'race') {
    G.replay = null; race = new Race(T, { ...(sess.net ? { men: sess.men, chief: sess.chief, alone: sess.alone } : {}), rate: rateOf(sess), hand: STYLES[set.style].hand, water: car.water, laps: sess.laps, ref: CIRCUITS[here].ref, zones: T.drs, grow: sess.champ && S ? growth(S) : null }); film = new Film(race.cars.length); const slot = race.line(sess.order); G.rivals = race.cars; G.laps = sess.laps; G.go = sess.go || 5.6 + Math.random() * 1.6; G.lit = -1; G.pos = G.from = slot + 1; car.place(-(9 + slot * 8), race.slot(slot), 0, 1); G.prog = -(9 + slot * 8); car.wearK = .62 * wearOver(G.laps) / (Math.max(3, G.laps) * T.length * 560); car.fuel = tank(G.laps); car.burn = FUEL / (.6 * CIRCUITS[here].ref[0]);
  } else { race = null; G.board = null; const s = T.length - (mode === 'menu' ? 900 : 260); const v = Math.min(mode === 'menu' ? 40 : 50, T.at(prof.v, s) * .9); car.place(s, mode === 'menu' ? T.at(T.line, s) : T.at(T.line, s) * .6, v, v > 45 ? 5 : v > 32 ? 4 : 3); G.prog = car.p.s - T.length; }
  world.lights(0); G.prevS = car.p.s; car.rpm = 9000; G.best = store.get(rec('best'), null); G.ghost = mode === 'trial' ? store.get(rec('ghost'), null) : null; G.ghostAt = -1; G.ref = mode === 'race' ? null : store.get(rec('splits'), null); hud();
}
/** First drive: each hand tries its job once while the car waits. */
const LESSON = { tilt: [[tr('Turn the phone to steer'), tr('Tip it left and right like a steering wheel.')], [tr('Right thumb: throttle'), tr('Press. Slide down to give less.')], [tr('Left thumb: brake'), tr('Press. Slide up for more, down for less.')]], touch: [[tr('Left thumb: steer'), tr('Touch anywhere on the left and slide.')], [tr('Right thumb: throttle'), tr('Press on the right half of the pad.')], [tr('Same thumb: brake'), tr('Move over to the left half of the pad.')]] };
function coach(k) {
  G.coach = k; G.done = [0, 0]; const on = k !== null && k < 3; stage.classList.toggle('coach', on); stage.dataset.teach = on ? ['steer', 'gas', 'brk'][k] : ''; if (on) { const [a, b] = LESSON[G.teach][k]; text('c-title', a); text('c-text', b); $('c-bar').firstChild.style.transform = 'scaleX(0)'; return; }
  G.coach = null; store.set('seen-' + G.teach, 1); input.clear(); input.recentre(); if (G.mode !== 'race') G.hold = 2.4; else { G.t = 0; ui.say(tr`You start ${place(G.pos)}`, 2400); }
}
function lesson(dt, inp) { const d = G.done, k = G.coach; if (k === 0) { if (inp.steer < -.3) d[0] = Math.min(1, d[0] + dt * 3); if (inp.steer > .3) d[1] = Math.min(1, d[1] + dt * 3); } else { const v = k === 1 ? inp.throttle : inp.brake; if (v > .3) d[0] = d[1] = Math.min(1, d[0] + dt * 1.6); } const f = (d[0] + d[1]) / 2; $('c-bar').firstChild.style.transform = `scaleX(${f})`; if (f >= 1) { sound.ui('go'); buzz(20); coach(k + 1); } }
let lock = null; async function wake(on) { try { if (on && !lock) { lock = await navigator.wakeLock?.request('screen'); lock?.addEventListener('release', () => { lock = null; }); } else if (!on) lock?.release(); } catch { /* the phone may dim, nothing else is lost */ } }
const buzz = p => { remote?.buzz(p); if (set.buzz === 'on' && navigator.userActivation?.hasBeenActive !== false) try { navigator.vibrate?.(p); } catch { /* not offered */ } };
/** Tilt could not start: say why and offer a way on. */
function gate(r) { const M = { again: [tr('One more tap'), tr('Movement is allowed now. Tap once more and you are driving.'), tr('Drive')], denied: [tr('Tilt is switched off'), tr('This page was refused access to your phone’s movement. Allow motion for this page in the browser’s site settings or in the page’s Permissions menu, then try again.'), tr('Try again')], none: [tr('Tilt needs your browser'), tr('This view does not pass on your phone’s movement. Copy the link and open it in Safari or Chrome.'), tr('Try again')] }[r]; text('q-title', M[0]); text('q-text', M[1]); text('q-go', M[2]); $('q-copy').hidden = r !== 'none'; text('q-copy', tr('Copy the link')); ui.go('gate'); }
function pause(on) {
  if (sess?.net && G.mode !== 'menu') { hold(on); return; } if (G.mode === 'menu' || G.state === 'done' || G.state === 'intro' || (on && ui.view !== 'drive')) return; G.paused = on; if (on) { keep(document.hidden); ran(); } ui.go(on ? 'pause' : 'drive'); input.clear(); wake(!on); ui.hush(); if (on) { ui.calm(); $('p-again').hidden = !!sess.champ && (G.mode === 'race' ? G.lap > 1 : G.times.length > 0); ui.status(G.mode === 'race' ? [[`${spot(race ? race.table(meNow()).findIndex(r => r.me) + 1 : G.pos)}`, tr('Position')], [lapAt('/'), tr('Lap')], [spot(G.goal), tr('Target')], [String(G.rewinds), tr('Rewinds')]] : [[G.best ? fmt(G.best) : tr('None'), tr('Your best')], [G.last ? fmt(G.last) : tr('None'), tr('Last lap')]], `${CIRCUITS[here].name}, ${skyName(here, sess.sky)}`); if (G.mode === 'race' && race) ui.order(race.table(meNow())); else ui.laps(G.times, Math.min(...G.times.filter(l => l.ok).map(l => l.t))); $('p-tip').hidden = !input.useTilt; } else { input.recentre(); if (G.state === 'run') { G.hold = 2.4; G.settle = true; } } sound.sleep(on);
}

/* ---------- keeping one's place: rewind, and picking up a race after the phone rang or the browser gave up ---------- */
const flat = o => { const q = {}; for (const k in o) { const v = o[k]; if (v === null || typeof v === 'number' || typeof v === 'boolean' || typeof v === 'string') q[k] = v; } return q; };
const KEEP = ['lag', 'lap', 'lapT', 'late', 'last', 'best', 'prog', 'prevS', 'valid', 'clock', 'warn', 'pen', 'out', 'raceBest', 'pos', 'laps', 'hits', 'offs'];
function shot(full) {
  const o = { car: flat(car), wheels: car.wheels.map(flat), sus: { ...car.sus }, g: {}, splits: G.splits.length, times: G.times.length }; for (const k of KEEP) o.g[k] = G[k];
  if (full) { o.left = G.rewinds; o.g.splits = [...G.splits]; o.g.times = G.times.map(t => ({ ...t })); }
  if (race) o.race = { clock: race.clock, over: race.over, cell: race.me.cell2, start: race.me.start, stamp: full && Array.from(race.me.stamp, v => +v.toFixed(2)), cars: race.cars.map(r => { const q = flat(r); if (full) q.stamp = Array.from(r.stamp, v => +v.toFixed(2)); return q; }) }; return o;
}
function put(o) {
  Object.assign(car, o.car); car.wheels.forEach((w, i) => Object.assign(w, o.wheels[i])); Object.assign(car.sus, o.sus); T.project(car.x, car.z, Number.isInteger(car.hint) && car.hint < T.N ? car.hint : -1, car.p); car.hint = car.p.i; car.events.length = 0; Object.assign(G, o.g); G.debt = G.jury = null; G.splits.length = Math.min(G.splits.length, o.splits); G.times.length = Math.min(G.times.length, o.times);
  if (race && o.race) { race.clock = o.race.clock; race.over = o.race.over; race.me.cell2 = o.race.cell; race.me.start = o.race.start; if (o.race.stamp) race.me.stamp.set(o.race.stamp); race.cars.forEach((r, i) => { const { stamp, ...q } = o.race.cars[i]; Object.assign(r, q); if (stamp) r.stamp.set(stamp); r.place(); }); }
}
/** Notes down the session, so it can be offered again. bg: the page went to the background by itself, which is no crash. */
function keep(bg) { if (!sess || sess.net || G.kept === false) return; const run = G.mode === 'race' && G.state === 'run' && race && G.clock > 6; store.set('run', { o: sess, t: Date.now(), level: G.level, bg, lap: G.lap, pos: G.pos, snap: run ? shot(true) : G.mode === 'quali' && G.times.length ? { times: G.times.map(t => ({ ...t })) } : null }); }
function forget() { try { localStorage.removeItem('volta.run'); } catch { /* private mode */ } }
function tape(dt) { if (sess.net || (G.tapeT -= dt) > 0) return; G.tapeT = .2; G.tape.push(shot(false)); if (G.tape.length > 60) G.tape.shift(); if (race && (G.keepT = (G.keepT ?? 6) - .2) < 0) { G.keepT = 12; keep(false); } }
/** Back five seconds. The film runs backwards, then a short countdown. */
function rewind() { if (G.mode !== 'race' || G.rewinds < 1 || G.tape.length < 8 || G.rew || G.state !== 'run') return; G.rewinds--; G.rew = { t: 0, from: G.tape.length - 1, to: Math.max(0, G.tape.length - 26) }; G.trouble = 0; input.clear(); sound.event('rewind'); ui.rewinding(true); }
function unwind(dt) {
  const w = G.rew; w.t += dt; const u = Math.min(1, w.t / 1.25), e = u * u * (3 - 2 * u), f = w.from + (w.to - w.from) * e, i = Math.floor(f), a = G.tape[i], b = G.tape[Math.min(i + 1, w.from)], k = f - i; put(a);
  const mix = (p, q) => p + (q - p) * k, turn = (p, q) => p + Math.atan2(Math.sin(q - p), Math.cos(q - p)) * k; for (const n of ['x', 'y', 'z']) car[n] = mix(a.car[n], b.car[n]); car.yaw = turn(a.car.yaw, b.car.yaw); if (race && a.race && b.race) race.cars.forEach((r, j) => { r.prog = mix(a.race.cars[j].prog, b.race.cars[j].prog); r.lat = mix(a.race.cars[j].lat, b.race.cars[j].lat); r.place(); });
  if (u >= 1) { put(G.tape[w.to]); G.tape.length = w.to + 1; G.rew = null; G.hold = 1.6; G.stuck = 0; G.settle = false; if (G.sec) G.sec = { t: [], was: G.lap, best: G.sec.best, end: 0 }; ui.rewinding(false); }
}

/* ---------- the end of a session ---------- */
function finish() {
  if (G.state === 'done') return; if (G.jury) verdict(); ran(true); ran(); G.state = 'done'; ui.lamps(-1); G.finLaps = G.lap - 1; G.finT = race.clock - (G.late || 0) + G.pen; race.over = true; const me = meNow(); me.finT = G.finT; me.finLaps = G.finLaps; const spot = more => 1 + race.cars.filter(r => r.done ? r.finLaps >= G.finLaps && r.finT < G.finT + more : r.prog >= G.prog || race.gapT({ ...race.me, prog: G.prog }, r) < G.pen + more).length, p = spot(0), near = G.pen && (spot(.8) !== p || spot(-Math.min(.8, G.pen)) !== p); G.pos = p; if (sess.net) { homeSafe(p); return; } ui.say(p === 1 && !near ? tr('You win!') : near ? tr`Chequered flag. About ${place(p)}, once the ${half(G.pen)} s penalty is added.` : G.pen ? tr`Chequered flag. ${place(p)} with the penalty.` : tr`Chequered flag. ${place(p)}.`, 3600, p === 1 ? 'var(--slow)' : '', 5); sound.event('flag'); sound.cheer(p === 1 ? 1 : p <= 3 ? .75 : p <= G.goal ? .55 : .3); sound.ready(p <= 3 ? 'podium' : 'home').catch(() => {}); buzz([40, 60, 40]);
  if (sess.champ) cinema.prepare().catch(() => {}); setTimeout(() => { if (G.state === 'done' && race && !sess.done) { tv?.hold(null); classify(); } }, 6800); stage.classList.add('over'); G.over = 0; setTimeout(() => { if (G.state !== 'done' || !race) return; const end = sess.champ && !near ? decided(S, p, race.table(meNow()).filter(r => !r.me).slice(0, p - 1).map(r => r.id)) : ''; if (end === 'won') { sound.cheer(1); buzz([60, 60, 60, 60, 160]); } radio(end === 'won' ? p === 1 ? tr('You win, and you are the world champion!') : tr`${place(p)}, and you are the world champion!` : end === 'lost' ? tr`${place(p)}. The title goes to somebody else this year. Heads up, we were close.` : near ? tr('It is close with the penalty. We wait for the others to come home.') : p === 1 ? once2([tr('P1! You win the race! Brilliant drive.'), tr('Yes! That is the win. Come home, champion.'), tr('First across the line. What a race.')]) : p <= 3 ? tr`${place(p)}, on the podium. Superb work.` : p <= G.goal ? tr`${place(p)}. Exactly what we came for. Well done.` : G.from - p >= 3 ? tr`${place(p)}, from ${place(G.from)} on the grid. Short of the target, but what a drive.` : G.from > p ? tr`${place(p)}. Places gained, target missed. Next time we get it.` : tr`${place(p)}. Not our day. We go again.`, 3800, 6); }, 1500);
}
function classify() {
  forget();   const me = { me: true, prog: 1e6, finT: G.finT, finLaps: G.finLaps, best: G.raceBest }, rows = race.result(me), p = rows.find(r => r.me).pos; sess.done = true; const w = rows[0];
  for (const r of rows) { r.gapText = r.out ? tr('Out') : r.pos === 1 ? fmt(r.t) : r.gap == null ? many(r.down, '+{0} lap', '+{0} laps') : '+' + r.gap.toFixed(3); r.bestText = r.best ? fmt(r.best) : ''; if (!sess.champ) r.points = 0; }
  const won = rows.find(r => r.me), items = earned({ pos: p, start: won.start, laps: G.laps, level: sess.level, goal: G.goal, clean: !G.hits && !G.offs && !G.pen, fastest: won.fastest }), paid = pay(items.reduce((t, i) => t + i[1], 0)); { const f = store.get('floor', 0); if (f) { store.set('floor', f - 1); G.floor = Math.max(0, f - 1); } } A.races++; if (p === 1) A.wins++; if (p < 4) A.podiums++; store.set('career', A);
  { const r = rateOf(sess), all = rows.filter(q => !q.me && q.gap != null).map(q => q.t), mem = sess.champ ? { tries: S.results.length, was: S.lean } : store.get('fit', {}), n = suggest(r, G.finT, all, G.goal, won.gap != null, mem), next = all[0] - G.finT; G.offer = n === r ? null : n; const o = G.offer && { text: n > r ? (p === 1 ? tr`You won by ${Math.max(0, next).toFixed(1)} s. Tougher rivals?` : tr('You had time in hand. Tougher rivals?')) : tr('That was a hard one. Rivals a little closer to you?'), pay: sess.champ && n > r ? tr`${Math.round((worth(n) / worth(r) - 1) * 100)}% more prize money` : '', button: n > r ? tr('Raise the level') : tr('Lower the level') }; ui.offered(o); if (sess.champ) { S.offer = o ? { ...o, n } : null; S.lean = mem.lean; } else store.set('fit', { tries: (mem.tries || 0) + 1, was: mem.lean }); }
  if (sess.champ) { pay(0); S.results.push({ hit: p <= G.goal ? 1 : 0, o: rows.map(r => r.id), f: rows.find(r => r.fastest)?.id }); S.round++; S.grid = null; store.set('season', S); ui.tab = 'Drivers'; }
  ui.result({ title: p === 1 ? tr('You win') : tr`${place(p)} place`, sub: `${CIRCUITS[here].name}, ${laps(G.laps)}` + (p > 1 && w ? '. ' + tr`Won by ${w.name}` : ''), goal: { text: tr`Team target: ${low(targetText(G.goal))}`, ok: p <= G.goal }, note: G.pen ? tr`${half(G.pen)} seconds of penalties included` : '', paid, items, rows, again: !sess.champ, film: film?.t.length > 60, next: sess.champ ? tr('Back') : tr('Done') }); input.clear(); input.active = false; wake(false); sound.quiet = true;
  if (sess.champ) hub.after({ pos: p, start: won.start, goal: G.goal, clean: !G.hits && !G.offs && !G.pen, hits: G.hits, offs: G.offs, pen: G.pen, spare: G.rewinds, fastest: !!won.fastest, order: rows.map(r => r.id) }); else { ui.go('result'); sound.score(p <= 3 ? 'podium' : 'home', { fade: .6 }); }
}
/** What the others have done in qualifying, best first. */
function board() { return G.board ??= new Race(T, { rate: rateOf(sess), hand: STYLES[set.style].hand, water: car.water, laps: S.laps, ref: CIRCUITS[here].ref, zones: T.drs, grow: growth(S) }).qualify(); }
/** How a lap divides over the circuit: the share of the lap time gone at each split, from the speed a good car can carry. */
function share() { if (G.share?.p === prof) return G.share; const F = [0]; let t = 0; for (let k = 0; k < SPL; k++) { for (let q = 0; q < 8; q++) t += 1 / Math.max(8, T.at(prof.v, (k + (q + .5) / 8) / SPL * T.length)); F.push(t); } const L = F.map(v => v / t); L.p = prof; return G.share = L; }
/** The board as it stands this minute: everybody has a first run and a better second one, spread over the time you are out there yourself. */
function standing() {
  const b = board(), x = G.prog / (2 * T.length + 300); if (b[0].a == null) b.forEach(r => { r.a = Math.random() * .95 - .5; r.b = .5 + Math.random() * .48; r.t1 = r.t * (1.002 + Math.random() * .008); });
  const L = b.filter(r => x >= r.a).map(r => ({ id: r.id, name: r.name, t: x >= r.b ? r.t : r.t1 })), mine = G.times.filter(l => l.ok).map(l => l.t), best = mine.length ? Math.min(...mine) : 1e6; L.push({ id: 'me', me: 1, t: best }); L.sort((p, q) => p.t - q.t);
  const i = L.findIndex(r => r.me); for (const r of L) r.gap = r.me ? best < 1e6 ? short(best) : tr('No time') : best < 1e6 ? (r.t < best ? '−' : '+') + Math.abs(r.t - best).toFixed(3) : short(r.t); return { L, i, best, x };
}
/** Somebody has just gone faster than you: the engineer says so, though never twice in a breath. */
function beaten({ L, i, best, x }) {
  const n = G.told, ahead = L.slice(0, i); if (!n.talk && x > .03 && G.state === 'run') { n.talk = 1; const t = talk(S); if (t) radio(t, 3400, 2); } if (best > 1e5) return; const was = n.qa, fresh = was && ahead.filter(r => !was.includes(r.id));
  if (!was || !fresh.length) { n.qa = ahead.map(r => r.id); return; } if (x - (n.qx ?? -1) < .1 || G.state !== 'run' || G.lap !== 2) return;
  n.qa = ahead.map(r => r.id); n.qx = x; const r = fresh[0]; radio(fresh.length > 1 ? tr`${fresh.length} cars have gone faster. You are ${place(i + 1)} now.` : r === L[0] ? tr`${r.name} takes pole, ${(best - r.t).toFixed(2)} faster than you.` : tr`${r.name} goes ahead. You are ${place(i + 1)} now.`, 3200, 2);
}
/** Qualifying is over: the grid is set and saved. */
function qualified() {
  forget();   G.state = 'done'; const t = G.times.filter(l => l.ok).map(l => l.t), best = t.length ? Math.min(...t) : null, all = board().map(r => ({ ...r })); all.push({ id: 'me', me: 1, name: ME.name, team: ME.team, code: ME.code, t: best ?? 1e6 }); all.sort((a, b) => a.t - b.t); S.grid = all.map(r => r.id); store.set('season', S); const p = S.grid.indexOf('me') + 1;
  ui.say(best ? tr`${fmt(best)}. You start ${place(p)}.` : tr('No time set. You start last.'), 3400, '', 4); setTimeout(() => { if (G.mode !== 'quali') return; ui.result({ title: p === 1 ? tr('Pole position') : tr`You start ${place(p)}`, sub: tr`${CIRCUITS[here].name}, qualifying`, note: best ? '' : tr('Both laps were deleted'), quali: true, rows: all.map((r, i) => ({ pos: i + 1, start: i + 1, me: r.me, team: r.team, name: r.name, gapText: r.t > 1e5 ? tr('No time') : i ? '+' + (r.t - all[0].t).toFixed(3) : '', bestText: r.t > 1e5 ? '' : fmt(r.t), fastest: !i })), again: false, next: tr('Continue') }); ui.go('result'); input.active = false; sound.quiet = true; sound.score('garage', { vol: .8 }); }, 3000);
}

/* ---------- rules and timing ---------- */
/** Time penalties come in fives, as in the real rules. */
const fine = () => 5, fined = () => tr('Five-second penalty'), half = v => String(v);
/** The weather in words: nobody calls a clear night sunny. */
const skyName = (id, sky) => sky === 'dry' && CIRCUITS[id].when === 'Night' ? tr('clear night') : low(SKY[sky].name);
const SPL = 220, across = () => { const c = -Math.sin(car.yaw) * car.p.tx - Math.cos(car.yaw) * car.p.tz; return Math.sqrt(Math.max(0, 1 - c * c)); }, meNow = () => ({ me: true, prog: G.prog, span: car.vx < 8 ? 2.35 + 1.6 * across() : 2.35, lat: car.p.lat, v: car.vx, vl: G.vl || 0, tyre: car.tyre, best: G.raceBest, finT: G.state === 'done' ? G.finT : 0, finLaps: G.finLaps });
function timing(dt) {
  const L = T.length, s = car.p.s, racing = G.mode === 'race'; let d = s - G.prevS; if (d > L / 2) d -= L; if (d < -L / 2) d += L; G.prevS = s; const before = G.prog; G.prog += d; G.lapT += dt;
  // How far behind a perfect lap, noted every ten metres: what a corner cut is measured against.
  if (racing) { G.lag = (G.lag || 0) + dt - d / Math.max(8, T.at(prof.v, s)); const H = G.lags ||= []; while (H.length && H.at(-1)[0] >= G.prog) H.pop(); if (!H.length || G.prog - H.at(-1)[0] > 10) { H.push([G.prog, G.lag]); if (H.length > 160) H.shift(); } }
  // All four wheels over the edge: a flying lap is lost; in a race it is a warning, and the fourth costs five seconds.
  const over = Math.abs(car.p.lat) - (car.p.lat > 0 ? car.p.wR : car.p.wL); if (over > 2) { const had = G.pen; if (!G.out && G.lap > 0 && car.vx > 15) { if (!racing) { if (G.valid) { G.valid = false; ui.say(tr('Track limits. Lap deleted.'), 2600, 'var(--stop)', 3); } } else { G.valid = false; G.warn++; G.offs = (G.offs || 0) + 1; if (G.warn > 3) { G.pen += fine(); ui.say(tr`${fined()}, track limits`, 3000, 'var(--stop)', 4); } else ui.say(tr`Track limits, warning ${G.warn} of 3`, 2400, 'var(--slow)', 3); } }
    if (!G.cut) G.cut = { t: G.lapT, lap: G.lap, s: G.prog, paid: G.pen > had }; G.out = 1; G.back = null; } else if (over < 0 && G.out) { G.back ??= G.prog; if (Math.abs(G.prog - G.back) > 40) { G.out = 0; G.back = null; } if (!G.out && G.cut) { const c = G.cut; G.cut = null; if (racing && !c.paid) shortcut(c); } }
  if (G.jury && G.prog > G.jury.s) verdict();
  const n = Math.floor(G.prog / L); if (n > Math.floor(before / L) && d > 0 && n >= G.lap) line();
  const u = s / L * SPL, k = Math.floor(u); if (G.lap > 0) for (let i = G.splits.length; i <= k && i < SPL && k - i < 40; i++) G.splits.push(G.lapT);
  if (G.mode === 'quali') { const P = G.aim, F = share(), f = F[k] + (F[k + 1] - F[k]) * (u - k); G.delta = G.lap > 0 && P ? G.lapT - P * f : null; }
  else { const r = G.ref; if (G.lap > 0 && r && r[k] != null) { const b = r[k + 1] ?? G.best ?? r[k]; G.delta = G.lapT - (r[k] + (b - r[k]) * (u - k)); } else G.delta = null; }
  if (G.mode === 'trial' && G.lap > 0 && (G.recT -= dt) <= 0 && G.rec.length < 2400) { G.recT += .1; G.rec.push([+car.x.toFixed(1), +car.y.toFixed(2), +car.z.toFixed(1), +car.yaw.toFixed(3)]); }
  // Offer a way back when stopped or facing the wrong way.
  const c = -Math.sin(car.yaw) * car.p.tx - Math.cos(car.yaw) * car.p.tz; G.wrong = c < -.3 ? G.wrong + dt : 0; if (G.wrong > 1 && G.wrong - dt <= 1) ui.say(tr('Wrong way'), 2600, 'var(--stop)', 5); if (racing && G.state === 'run' && c < -.3 && car.vx > 8 && G.wrong > 4) { G.wrong = 1.1; G.pen += fine(); ui.say(tr`${fined()}, driving against the traffic`, 3000, 'var(--stop)', 5); } G.stuck = car.speed < 4 || G.wrong > 1 ? G.stuck + dt : Math.max(0, G.stuck - dt * 3); $('back').classList.toggle('on', G.stuck > 2.2 && G.state === 'run'); ui.offer(racing && G.state === 'run' && (G.trouble > 0 || G.stuck > 1.2) && G.rewinds > 0 && G.tape.length > 12 ? G.rewinds : 0);
}
/** Back on the road: whoever was quicker over the grass than round the corner pays the time back, and a little more. */
/** Was it worth it? From two hundred metres before the mistake to here, against a perfect lap; coming back faster than the corner allows counts too, until an honest car would have caught up in speed. */
function shortcut(c) {
  const H = G.lags || [], a = H.find(q => q[0] >= c.s - 200) || H[0], b = G.prog; if (!a || b - c.s > 900) return; let won = a[1] - G.lag, gift = 0;
  for (let s = b, p0 = 0; s < b + 700; s += 5) { const p = T.at(prof.v, ((s % T.length) + T.length) % T.length); if (p >= car.vx - 2 || p < p0 - .2) break; p0 = p; gift += 5 / Math.max(8, p) - 5 / car.vx; } won += Math.min(1.2, gift); G.cutWon = won;
  // Even a good clean lap is some seven tenths off the perfect one over such a stretch.
  // The stewards look again a few seconds later: a mistake that cost its time after all goes free.
  if (won > .7) { G.jury = { s: b + 300, was: a[1] }; ui.say(tr('Corner cut, under investigation'), 2400, 'var(--slow)', 4); }
}
function verdict() { const J = G.jury; G.jury = null; const won = J.was - G.lag; G.cutWon = won; if (won > .45) { G.pen += fine(); ui.say(tr`${fined()}, gained by cutting the corner`, 3200, 'var(--stop)', 5); } else ui.say(tr('No action, nothing gained'), 2200, 'var(--good)', 3); }
/** Crossing the line. */
function line() {
  const L = T.length, n = Math.floor(G.prog / L), late = (G.prog - n * L) / Math.max(5, car.speed), t = G.lapT - late, racing = G.mode === 'race'; let colour = '';
  if (G.lap > 0) {
    const ok = G.valid, first = racing && G.lap === 1; G.last = t; G.times.push({ n: G.lap, t, ok }); sound.event('lap'); if (ok && !first) G.raceBest = Math.min(G.raceBest ?? 1e9, t); const fresh = ok && !racing && (!G.best || t < G.best); colour = !ok ? 'var(--stop)' : fresh ? 'var(--good)' : '';
    if (racing) { const all = Math.min(...race.cars.map(r => r.best)); if (ok && !first && t < all && t <= G.raceBest) { colour = 'var(--best)'; ui.say(tr('Fastest lap'), 2400, 'var(--best)', 2); } }
    else if (fresh) { G.best = t; store.set(rec('best'), +t.toFixed(3)); store.set(rec('splits'), G.splits.map(v => +v.toFixed(3))); if (G.mode === 'trial') { store.set(rec('ghost'), G.rec); G.ghost = G.rec; } }
    if (G.mode === 'trial' && ok) prize(t); G.flash = { t, colour, end: performance.now() + 3200 };
  }
  G.crossed = race ? race.clock - late : 0; G.lap = n + 1; G.lapT = G.late = late; G.valid = true; if (!racing) G.ref = store.get(rec('splits'), null); G.splits = []; G.rec = []; G.recT = 0; G.told.drs = 0;
  if (G.mode === 'quali' && G.lap > 2) { qualified(); return; }
  if (G.mode === 'quali' && G.last && G.times.at(-1)?.ok) { const q = standing(), k = q.i, a = q.L[k - 1]; setTimeout(() => { if (G.mode === 'quali' && G.state === 'run') radio(k ? tr`${place(k + 1)} for now. ${(G.last - a.t).toFixed(2)} behind ${a.name}. One more lap.` : tr('That is pole for now. One more lap.'), 3600, 3); }, 1200); }
  if (racing) { if (G.lap > G.laps || (race.over && G.lap > 1)) { finish(); return; } if (G.lap === G.laps) ui.say(tr('Final lap'), 2600, '', 3); else if (G.lap > 1) { const tb = race.table(meNow()), i = tb.findIndex(r => r.me), a = tb[i - 1]; const g = a && race.gapT(a.c, race.me), was = G.told.gap; G.told.gap = a && { id: a.id, g }; setTimeout(() => { if (a && race && G.state === 'run' && !G.rew) { const c = was?.id === a.id ? was.g - g : 0; radio(tr`${place(i + 1)}. ${a.name} ${g.toFixed(1)} ahead.` + (c > .15 ? ' ' + tr`You gained ${c.toFixed(1)}.` : c < -.15 ? ' ' + tr`You lost ${(-c).toFixed(1)}.` : ''), 3000); } else if (i === 0 && tb[1] && race && G.state === 'run') radio(tr`You lead ${tb[1].name} by ${race.gapT(race.me, tb[1].c).toFixed(1)}.`, 3000); }, 1500); } }
}
/** Pays into the licence and says so when it goes up a grade. */
/** The reigning champion drives with number one, and the cups stand in the garage. */
function crowned() { const L = Array.isArray(A.past) ? A.past : []; ME.no = L.filter(q => q.made !== S?.made).at(-1)?.pos === 1 ? 1 : 24; ui.past = L; garage?.cups(L.filter(q => q.pos === 1).length); }
function pay(xp) { const a = licence(A.xp); A.xp += xp; const b = licence(A.xp); store.set('career', A); return { before: a, after: b, xp, up: b.grade > a.grade }; }
/** A lap in the time trial: medals, and today's challenge. */
function prize(t) {
  const k = here + (car.water ? '-wet' : ''), m = medal(here, car.water, t), had = A.medals[k] || 0, now = times(here, car.water); if (sess.daily && t <= sess.goal && !(A.day?.key === sess.daily && A.day.done)) { A.day = { key: sess.daily, done: true, t }; pay(DAY); ui.moment(tr('Challenge done'), tr`${fmt(t)}, ${(sess.goal - t).toFixed(2)} inside the time`, METAL[3]); sound.event('flag'); buzz([30, 50, 30]); }
  if (m > had) { let xp = 0; for (let i = had + 1; i <= m; i++) xp += PRIZE[i]; A.medals[k] = m; const p = pay(xp); setTimeout(() => ui.moment(MEDALS[m], p.up ? tr`New licence: ${low(p.after.name)}` : m < 3 ? tr`${MEDALS[m + 1]} is ${(t - now[m + 1]).toFixed(2)} away` : tr('The best there is'), METAL[m]), sess.daily ? 3600 : 0); sound.event('flag'); buzz([30, 50, 30]); }
  else if (m < 3 && t - now[m + 1] < 3) setTimeout(() => { if (G.mode === 'trial') ui.say(tr`${(t - now[m + 1]).toFixed(2)} from ${low(MEDALS[m + 1])}`, 2800, METAL[m + 1]); }, 900);
}
function recover() { const ok = (v, d) => Number.isFinite(v) ? v : d, s = ok(car.p.s, ok(G.prevS, 0)), b = ok(car.battery, SPEC.battery * .5), w = car.wheels.map(q => [ok(q.temp, 90), ok(q.wear, .2)]); for (const o of [car, ...car.wheels]) for (const k in o) if (typeof o[k] === 'number' && !Number.isFinite(o[k])) o[k] = 0; car.place(s, T.at(T.line, s) * .6, 16, 2); car.battery = b; car.wheels.forEach((q, i) => { [q.temp, q.wear] = w[i]; }); G.stuck = 0; G.valid = false; $('back').classList.remove('on'); }

/** Running into the car ahead, or leaning on the one alongside: once is noted, after that it costs time. */
function steward(r, lean) { G.hits = (G.hits || 0) + 1; G.trouble = 5; if (G.hits === 1) ui.say(lean ? tr`Leave ${r.name} a lane, the stewards are watching` : tr`Contact with ${r.name} noted by the stewards`, 3000, 'var(--slow)', 4); else { G.pen += fine(); ui.say(lean ? tr`${fined()}, forcing another car off` : tr`${fined()}, causing a collision`, 3400, 'var(--stop)', 5); } }
/** A place won or lost, said once it has stood for a moment. */
function placed(dt) {
  if (G.noted) { if (performance.now() > G.noted.end) G.noted = null; else if (G.pos === G.noted.pos) G.noted.t = 0; else if ((G.noted.t += dt) > .25) { ui.unsay(G.noted.text); G.noted = null; } }
  if (G.was == null || G.clock < 9) { G.was = G.pos; G.posT = 0; return; } if (G.pos === G.was) { G.posT = 0; return; } if ((G.posT += dt) < .7) return; const up = G.pos < G.was, tb = race.table(meNow()), a = tb[G.pos - 2], b = tb[G.pos]; G.was = G.pos; G.posT = 0;
  if (up) { sound.event('pass'); const n = world.murmur?.(car).crowd || 0; if (n > .12) sound.cheer(.2 + .5 * n); buzz(25); placeNote(G.pos === 1 ? tr('You lead the race') : tr`${place(G.pos)}. ${a.name} is next`, 2400, 'var(--good)'); } else placeNote(a ? tr`${a.name} got through. ${place(G.pos)}` : place(G.pos), 2200, 'var(--slow)');
}
/** A message about places is taken back as soon as it is no longer true. */
function placeNote(text, ms, colour) { ui.say(text, ms, colour, 1); G.noted = { text, pos: G.pos, t: 0, end: performance.now() + ms }; }
/** The engineer on the radio: short, useful, and never two things at once. */
function radio(t, ms = 3200, level = 1) { sound.event('radio'); ui.say(t, ms, 'radio', level); G.quietT = 16; }
function engineer(dt) {
  if ((G.quietT = (G.quietT ?? 7) - dt) > 0 || (G.engT = (G.engT || 0) - dt) > 0) return; G.engT = .7; const q = G.told; const tb = race.table(meNow()), i = tb.findIndex(r => r.me), real = i + (G.pen ? tb.slice(i + 1).filter(r => race.gapT(race.me, r.c) < G.pen).length : 0), a = tb[i - 1], b = tb[i + 1]?.out ? null : tb[i + 1], ga = a && race.gapT(a.c, race.me), gb = b && race.gapT(race.me, b.c), left = G.laps - G.lap;
  if (!q.goal && G.clock > 9) { q.goal = 1; const t = sess.champ && stakes(S); radio(t ? t : i + 1 <= G.goal ? tr`We are where we want to be. Keep it ${place(G.goal)} or better.` : tr`Team target: ${low(targetText(G.goal))}.` + ' ' + many(i + 1 - G.goal, '{0} place to gain.', '{0} places to gain.'), 3600); return; }
  if (sess.champ && !q.riv && G.lap === 2 && G.lapT > 12) { q.riv = 1; const j = tb.findIndex(r => r.id === S.rival), n = i - j, w = DRIVERS[S.rival].name; radio(n > 0 ? (n === 1 ? tr`${w} is right ahead of you.` : tr`${w} is ${n} places up.`) + ' ' + tr('That is the one to beat.') : (n === -1 ? tr`${w} is right behind you.` : tr`${w} is ${-n} places back.`) + ' ' + tr('Keep it that way.'), 3400); return; }
  if (sess.champ && !S.quali && !q.talk && G.clock > 26 && G.lap === 1) { q.talk = 1; const t = talk(S); if (t) { radio(t, 3400); return; } }
  if (!q.save && !store.get('knows-boost', 0) && G.lap > 0 && car.battery > SPEC.battery * .97 && car.vx > 55 && input.straight && G.clock > 25) { q.save = 1; store.set('knows-boost', 1); radio(tr('Your battery is full. BOOST gives more power until it is empty.'), 4200); return; }
  if (b && gb < .7 && gb > 0 && G.lap > 1 && q.push !== b.id && (q.pushN || 0) < 2) { q.push = b.id; q.pushN = (q.pushN || 0) + 1; const t0 = trait(DRIVERS[b.id], true, car.water); radio(tr`${b.name} right behind.` + ' ' + (t0 || [tr('Cover the inside.'), tr('Keep your line.'), tr('Good exits, that is all you need.')][q.pushN - 1]), 3000); return; }
  if (a && ga < 1.6 && ga > .5 && G.lap > 0 && G.clock > 25 && q.hunt !== a.id && (q.huntN || 0) < 3) { q.hunt = a.id; q.huntN = (q.huntN || 0) + 1; const t0 = trait(DRIVERS[a.id], false, car.water); if (t0 || G.lap > 1) { radio(tr`${a.name} ${ga.toFixed(1)} ahead.` + ' ' + (t0 || (car.water ? tr('Look for the wetter road, it has more grip.') : ga < 1 ? tr('You are close enough for DRS.') : tr('Within a second you get DRS.'))), 3000); return; } }
  if (!q.last && left === 0 && G.lapT > 6) { q.last = 1; radio(real > i ? tr`Last lap. With the penalty you are ${place(real + 1)}. Pull away from ${tb[Math.min(real, tb.length - 1)].name}.` : i === 0 ? (gb && gb < 2.5 ? tr`Last lap, and you lead. ${b.name} is ${gb.toFixed(1)} behind. No mistakes.` : tr('Last lap, and you lead. Bring it home.')) : i + 1 <= G.goal ? tr`Last lap. ${place(i + 1)} is enough, bring it home.` : a && ga < 2.5 ? tr`Last lap. ${a.name} is ${ga.toFixed(1)} ahead. Go for it.` : tr('Last lap. Everything you have.'), 3400); }
}
/** Race control: who has spun or stopped, the yellow flag in front of it, and nobody passes anybody there. */
function control(dt) {
  const L = T.length, off = r => ((r.prog - G.prog) % L + L * 1.5) % L - L / 2, live = G.state === 'run', n = race.news; race.news = null;
  if (n && live && !(n.bad < 4 && race.flagAt(car.p.s) && !G.said)) { const r = race.cars[n.id], d = off(r), near = d > 0 && d < 900, foe = sess.champ && S && r.id === S.rival; radio(n.bad === 1 ? near ? tr`${r.name} has spun ahead of you. Careful.` : tr`${r.name} has spun.` : n.bad === 3 ? tr`${r.name} has a problem.` + ' ' + (near ? tr('Slow car ahead.') : tr('The car is slowing down.')) : tr`${r.name} is out of the race.` + (foe ? ' ' + tr('That is our rival. Make it count.') : ''), 3000, 3); }
  const y = live ? race.flagAt(car.p.s) : null, was = G.yel; G.yel = y ? 1 : 0; G.yelT = y ? (G.yelT || 0) + dt : 0; G.calmT = y ? 1.2 : Math.max(0, (G.calmT || 0) - dt);
  if (y && !was && !G.said) { G.said = 1; ui.say(y.bad < 3 ? tr`Yellow flag. ${y.name} has spun, no overtaking` : tr`Yellow flag. ${y.name} is slow, no overtaking`, 3000, 'var(--slow)', 4); buzz(30); } else if (G.said && !y && G.calmT <= 0) { G.said = 0; if (live && !G.debt) ui.say(tr('Green flag'), 1500, 'var(--good)', 2); }
  for (const r of race.cars) { const d = r.gone ? null : off(r), p = r.pd; r.pd = d; if (y && G.yelT > 1.6 && r.v > 22 && !G.debt && p != null && d != null && p > 0 && p < 30 && d <= 0 && !r.bad && r !== y) { G.debt = { id: r.id, t: 11 }; ui.say(tr`You passed ${r.name} under yellow. Give the place back`, 4000, 'var(--slow)', 5); } }
  if (G.debt) { const r = race.cars[G.debt.id], d = off(r); G.debt.t -= dt; if (r.bad || !live) G.debt = null; else if (d > 1) { G.debt = null; ui.say(tr('Place given back'), 1800, 'var(--good)', 4); } else if (G.debt.t < 0) { G.debt = null; G.pen += fine(); G.trouble = 5; ui.say(tr`${fined()}, overtaking under yellow`, 3400, 'var(--stop)', 5); } }
}
/** Two cars touching: the rules are in driver.js, here is what it sounds and feels like, and what the stewards make of it. */
function contact(r, dt) {
  if (r.me && (r.done || G.state === 'done')) return;   // a friend who is home already rolls round the lap: nobody still racing may hit them
  r.rub = Math.max(0, (r.rub || 0) - dt); r.told = Math.max(0, (r.told || 0) - dt); const t = touch(car, r, dt, G.vl); if (!t) { r.leant = Math.max(0, (r.leant || 0) - dt * .5); return; } const fair = G.state === 'run' && !G.auto && !r.me; G.latWas += t.dlat;
  if (t.tail) { if (t.mine && t.hard > 5 && !r.rub) { car.impact = Math.min(.5, t.hard / 40); car.harm(Math.min(.3, (t.hard - 7) / 45)); } if (t.mine && t.hard > 7 && !r.rub && fair && G.clock > 14) steward(r); if (t.mine && t.hard > 13 && r.v > 14 && !r.bad && !r.led) { r.spinOut(); } const felt = performance.now() - (r.felt || -1e9) < 800; if (sess.net && t.hard > 5 && !r.rub && !felt && (r.me || t.mine)) mates.hit(r, 't', t.hard); if (t.hard > 5 && !r.rub && !felt) car.events.push('crash'); if (t.hard > 1.5) r.rub = .8; return; }
  if (t.lean && fair) { r.leant = (r.leant || 0) + dt; if (r.leant > .55 && !r.told) { r.told = 8; r.leant = 0; steward(r, true); } }
  if (!r.rub) { if (sess.net && r.me && performance.now() - (r.felt || -1e9) > 800) mates.hit(r, 's', 0); r.rub = t.lean ? .35 : 1; buzz(t.lean ? 22 : 12); car.impact = Math.max(car.impact, t.lean ? .12 : .06); sound.event('rub'); }
}

/* ---------- racing with friends: what is different on the road ---------- */
/** What the friends' garage may use of the rest of the game. */
const friends = { store, ui, sound, get garage() { return garage; }, launch: o => launch(o), home: () => home(), crowned: () => crowned(), wear: n => dye(n), buzz: p => buzz(p), race: () => race, busy: () => G.busy || (G.mode === 'race' && !!sess?.net && ui.view !== 'result'), adopt, over: rows => home2(rows),
  me: () => ({ prog: G.prog, lat: car.p.lat, v: car.vx, vl: G.vl || 0, turn: turned(car.yaw - Math.atan2(-car.p.tx, -car.p.tz)), brake: car.brk > .1, tyre: car.tyre, best: G.raceBest, finT: G.state === 'done' ? G.finT : 0, finLaps: G.finLaps, torn: torn(car.hurt * (car.hurtSide || 1)), pen: G.pen }),
  fined(r) { if (G.state !== 'intro') ui.say(`${r.name}: ${low(fined())}`, 2800, 'var(--slow)', 2); },
  /** Somebody has won at this time. If this car has crossed the line since, it has finished too, and only hears of it now. */
  flagged(t) { if (G.state === 'run' && G.lap > 1 && G.crossed > t) { G.late = race.clock - G.crossed; finish(); } },
  /** The other device has seen the two cars touch and this one has not, by a hand's breadth or a tenth of a second: it is felt here all the same. */
  struck(r, k, h) { const t = performance.now(); if (G.state !== 'run' || r.rub > 0 || t - (r.felt || -1e9) < 800 || Math.abs(r.prog - G.prog) > 25) return; r.felt = t; if (k === 't') { if (r.prog < G.prog && car.vx > 8) car.vx += Math.min(h * .25, 4); car.impact = Math.min(.5, h / 40); if (h > 5) car.events.push('crash'); } else { car.impact = Math.max(car.impact, .1); sound.event('rub'); buzz(16); } },
  stop() { G.auto = 0; G.paused = false; input.active = false; input.clear(); wake(false); G.mode = 'menu'; race = null; G.replay = null; stage.classList.remove('over', 'net'); ui.lamps(-1); }, idle() { this.stop(); cinema.stop(); garage.off = null; sound.quiet = false; sound.sleep(false); } };
const turned = a => Math.atan2(Math.sin(a), Math.cos(a));
/** Sound and tilt need a tap before they may start, and the race starts without one. */
function ready() { sound.start(); if (phone && set.steer === 'tilt') input.enableTilt().catch(() => {}); }
/** Somebody has sent a link to their garage: the code is filled in, the rest needs a tap. */
function invited() { const m = /[#&]r=([\w-]+)/.exec(location.hash); if (!m || !mates) return; history.replaceState(null, '', location.pathname + location.search); if (mates.on || G.mode !== 'menu') { if (mates.on) return; ui.toast(tr('Finish this first, then open the link again.')); return; } mates.door(m[1]); }
/** The menu is open, the race is not: the car keeps to the road by itself for as long as it takes. */
function hold(on) {
  if (G.state === 'intro' || (on && ui.view !== 'drive')) return; G.auto = on ? .7 : 0; ui.go(on ? 'pause' : 'drive'); input.clear(); ui.hush(); if (!on) { input.recentre(); return; }
  ui.calm(); $('p-again').hidden = true; const me = meNow(); ui.status([[spot(race.table(me).findIndex(r => r.me) + 1), tr('Position')], [lapAt('/'), tr('Lap')]], `${CIRCUITS[here].name}, ${skyName(here, sess.sky)}`); ui.order(race.table(me)); $('p-tip').hidden = !input.useTilt;
}
/** As much of the race as the common clock says has passed since the last picture. */
function together(raw) {
  if (G.state === 'grid') { step(Math.min(.05, raw)); if (G.state === 'grid') { mates.frame(); return; } } const want = mates.clock(), err = want - race.clock - raw; let d = Math.abs(err) > .3 ? want - race.clock : raw + err * .08; if (d > 1.2) { catchUp(d - .05); d = .05; }
  if (d > 0) { const n = Math.ceil(d * 120); for (let i = 0; i < n; i++) step(d / n); } mates.frame(); if (G.state === 'run' && race) extra('tape', () => film?.record(Math.min(.05, raw), race.clock, car, G.prog, race.cars, tr`Lap ${lapAt('/')}, ${place(G.pos)}`));
}
/** The page was asleep, or the circuit took longer to load than everybody else's: the race has gone on, and the car with it. */
function catchUp(d) { const m = { me: true, ...friends.me(), prog: G.prog }, L = T.length, end = G.laps * L; if (d > 200) { race.clock += d - 200; d = 200; } for (let n = Math.ceil(d * 30), i = 0; i < n; i++) { if (G.state === 'run') { m.v = Math.min(m.v + 9 * d / n, T.at(prof.v, ((m.prog % L) + L) % L) * .84); m.prog = Math.min(end - 30, m.prog + m.v * d / n); m.lat = T.at(T.line, ((m.prog % L) + L) % L); } race.step(d / n, m); } if (G.state === 'run') { adopt(m.prog, m.lat, m.v); mates.slept(race); } }
/** Puts the player's car where it has got to without them. end: { t, laps } when it has even finished. */
function adopt(prog, lat, v, end) {
  if (!race || G.state === 'done') return; if (end) { G.lap = end.laps + 1; G.late = race.clock - end.t; G.pen = 0; finish(); return; } if (G.state !== 'run') return; const L = T.length, s = ((prog % L) + L) % L, b = car.battery; car.place(s, lat, Math.max(8, v), v > 75 ? 8 : v > 62 ? 7 : v > 50 ? 6 : v > 40 ? 5 : v > 30 ? 4 : v > 20 ? 3 : 2); car.battery = b;
  Object.assign(G, { prog, prevS: car.p.s, lap: Math.max(0, Math.floor(prog / L) + 1), lapT: Math.max(0, s / L * CIRCUITS[here].ref[0] * 1.1), valid: false, splits: [], sec: null, cut: null, jury: null, lags: [], lag: 0, out: 0, back: null, debt: null, stuck: 0, latWas: undefined, was: null, vl: 0 }); if (prog < 0) G.lap = 0; input.clear();
}
/** Over the line in a race with friends: the others are still out there. */
function homeSafe(p) {
  const R = race, t0 = performance.now(), close = R.cars.filter(r => r.led && !r.none && !r.done && Math.abs(r.prog - G.prog) < Math.max(20, car.vx * .6)), tell = () => { if (race !== R || G.state !== 'done') return; if (close.some(r => !r.done) && performance.now() - t0 < 1500) { setTimeout(tell, 60); return; } p = G.pos = R.table(meNow()).findIndex(r => r.me) + 1; ui.say(p === 1 ? tr('You win!') : tr`Chequered flag. ${place(p)}.`, 3600, p === 1 ? 'var(--slow)' : '', 5); sound.cheer(p === 1 ? 1 : p <= 3 ? .75 : .4); }; if (close.length) tell(); else { ui.say(p === 1 ? tr('You win!') : tr`Chequered flag. ${place(p)}.`, 3600, p === 1 ? 'var(--slow)' : '', 5); sound.cheer(p === 1 ? 1 : p <= 3 ? .75 : .4); }   // side by side over the line: nobody has won before both times are known
  sound.event('flag'); sound.ready(p <= 3 ? 'podium' : 'home').catch(() => {}); buzz([40, 60, 40]); stage.classList.add('over'); G.over = 0; setTimeout(() => { if (race && G.state === 'done' && ui.view === 'drive' && sess.net && !race.cars.every(r => r.done)) ui.say(tr('Waiting for the others to finish'), 6000, '', 5); }, 4500); }
/** The result, as the one who keeps the race has written it down. */
function home2(rows) {
  if (!race) return; const me = rows.find(r => r.me), w = rows[0]; if (!me) return; G.state = 'done'; G.auto = 0; G.finT ||= me.t; G.finLaps ||= G.laps - me.down; race.over = true; sess.done = true; tv?.hold(null); stage.classList.add('over'); for (const r of rows) { r.gapText = r.out ? tr('Out') : r.pos === 1 ? fmt(r.t) : r.gap == null ? many(r.down, '+{0} lap', '+{0} laps') : '+' + r.gap.toFixed(3); r.bestText = r.best ? fmt(r.best) : ''; }
  ui.offered(null); ui.result({ title: me.pos === 1 ? tr('You win') : tr`${place(me.pos)} place`, sub: `${CIRCUITS[here].name}, ${laps(G.laps)}` + (me.pos > 1 ? '. ' + tr`Won by ${w.name}` : ''), note: G.pen ? tr`${half(G.pen)} seconds of penalties included` : '', rows, again: false, film: film?.t.length > 60, next: tr('Back to the garages') }); input.clear(); input.active = false; wake(false); sound.quiet = true; ui.go('result'); sound.score(me.pos <= 3 ? 'podium' : 'home', { fade: .6 });
}
/** Friends' names over their cars. */
const tip = new THREE.Vector3();
function tags() {
  const box = $('tags'), W = view.w, H = view.h, on = !G.replay && (ui.view === 'drive' || ui.view === 'grid'); let i = 0; if (on) for (const r of race.cars) { if (!r.me || r.none || r.gone) continue; const d = tip.set(r.x, r.y + 1.45, r.z).distanceTo(view.cam.position); if (d > 220 || d < 3) continue; tip.project(view.cam); if (tip.z > 1 || Math.abs(tip.x) > 1 || Math.abs(tip.y) > .96) continue; const n = box.children[i++] || box.appendChild(document.createElement('i')); if (n.textContent !== r.name) n.textContent = r.name; n.style.transform = `translate(${((tip.x * .5 + .5) * W).toFixed(1)}px,${((-tip.y * .5 + .5) * H).toFixed(1)}px) translate(-50%,-100%)`; n.style.opacity = clamp((230 - d) / 60, 0, 1).toFixed(2); }
  for (; i < box.children.length; i++) box.children[i].style.opacity = 0;
}

/* ---------- one simulation step ---------- */
/** Gear requests, taken whether the car is moving or held for a countdown. */
function gears(man, live) { while (input.shifts.length) { const d = input.shifts.shift(); if (live && (man || car.gear < 1 || (d < 0 && car.speed < 3)) && car.shift(d)) { car.lastShift = d; if (G.state === 'run') buzz(18); } } }
/** Car standing by: the wheel, pedals and gears answer, nothing moves. */
function standby(dt) {
  const inp = input.read(dt, car.speed); car.hand = inp.steer; car.steer += (-inp.steer * .2 - car.steer) * Math.min(1, dt * 18); car.brk = inp.brake; gears(set.gears === 'manual', true); if (car.shiftT > 0) car.shiftT -= dt; car.events.length = 0; if (G.coach !== null) { lesson(dt, inp); return; }
  if (!(G.hold <= G.wait)) G.wait = G.hold; const n = Math.min(5, 1 + Math.floor((G.wait - G.hold) / (G.wait * .16))); if (n !== G.tick) { G.tick = n; ui.lamps(n); sound.event('light'); if (G.settle && (n === 2 || n === 4)) input.recentre(); } if ((G.hold -= dt) <= 0) { ui.lamps(-1); G.tick = 0; G.wait = 0; G.settle = false; sound.event('go'); }
}
const inZone = s => T.drs.some(([a, b]) => s >= a && s < b), demo = { steer: 0, throttle: 0, brake: 0 };
function step(dt) {
  const racing = G.mode === 'race', live = G.mode !== 'menu', me = racing ? meNow() : null; let inp = live && !G.auto ? input.read(dt, car.speed) : autopilot(car, prof, demo, G.auto || .9);
  if (G.state === 'done') G.over += dt; if (G.state === 'done') inp = { ...autopilot(car, prof, demo, .5) };
  const mineNow = live && !G.auto && G.state !== 'done'; Object.assign(car.assist, mineNow ? STYLES[set.style].aid : { guide: 0, brake: .72, ease: false, bite: G.auto ? .34 : 0, tuck: 0, yaw: 0, trail: 0, save: 0, limit: 0, air: .6 });
  input.straight = Math.abs(T.at(T.k, car.p.s)) < .0007 && Math.abs(T.at(T.k, car.p.s + car.vx)) < .0007 && car.speed > 25;
  const man = live && !G.auto && set.gears === 'manual' && G.state !== 'done'; car.assist.auto = !man; gears(man, live);
  // The flap opens only on its own stretches of a dry road. In a race that starts on lap two, and only within a second of the car ahead.
  const zone = live && !G.yel && car.water < .1 && inZone(car.p.s) && G.lap > 0 && G.state === 'run', can = zone && (!racing || (G.lap > 1 && race.cars.some(r => { const d = r.prog - G.prog; return d > 0 && d < Math.max(20, car.vx); }))); if (can && !G.can && !G.told.drs) { G.told.drs = 1; if (!store.get('knows-drs', 0)) { store.set('knows-drs', 1); ui.say(tr('DRS opens the rear wing here: more speed on the straight'), 4200, 'var(--good)'); } sound.event('drs'); } G.can = can; if (can && set.style !== 'pro' && car.thr > .6) input.drsOn = true; if (!can || car.brk > .1) input.drsOn = false; { const was = car.drs; car.drs = can && input.drsOn && car.brk < .1; if (mineNow && was !== car.drs && (car.drs || car.brk < .1)) { sound.event(car.drs ? 'flap' : 'shut'); if (car.drs) buzz(16); } if (mineNow && car.boosting && !G.push && car.thr > .3) { sound.event('boost'); buzz([12, 20, 26]); } G.push = car.boosting; if (car.battery <= 0) input.boostOn = false; }
  if (G.state === 'intro') return;
  if (G.state === 'grid') {
    G.t += dt; if (sess.net) G.t = mates.clock() + G.go; const n = clamp(Math.floor((G.t - .9) / .95) + 1, 0, 5) * (G.t > .9 ? 1 : 0); if (n !== G.lit) { G.lit = n; world.lights(n); ui.lamps(n); if (n) sound.event('light'); if (n === 1 || n === 5) input.recentre(); }
    const keep = [car.x, car.z, car.yaw]; if (car.gear > 1) car.gear = 1; car.update(dt, { ...inp, steer: 0, brake: 0, boost: false }); [car.x, car.z, car.yaw] = keep; car.vx = car.vy = car.r = car.ax = car.ay = 0; for (const w of car.wheels) { w.w = 0; w.kappa = 0; w.slip = 0; } car.rpm = 4200 + car.thr * 5600 + Math.random() * 90; car.impact = 0;
    if (G.t > G.go) { G.state = 'run'; G.early = inp.throttle > .3 ? 1 : 0; G.bog = G.early ? 1.5 : 0; G.rest = !G.early && inp.throttle > .03; world.lights(0); ui.lamps(-1); ui.racing = true; sound.event('go'); sound.cheer(.5); buzz(30); } car.events.length = 0; return;
  }
  if (racing) { const a = race.air(me); car.draft += (a.draft - car.draft) * Math.min(1, dt * 6); car.dirty += (a.dirty - car.dirty) * Math.min(1, dt * 6); } else car.draft = car.dirty = 0;
  // On the throttle before the lamps go out: the rear wheels spin the start away.
  if (G.bog > 0) { G.bog -= dt; car.assist.tc = G.bog <= 0; car.launch = G.bog > 0 ? .55 : 1; } else car.launch = 1;
  if (G.rest) { if (inp.throttle > .5 || G.clock > 1.5) G.rest = false; else { inp.throttle = 0; car.thr = 0; } }   // a thumb left resting on the pedal wins nothing: the start begins when it is pressed
  car.update(dt, inp);
  // After the flag the car rolls on round the lap, and so does its place on it: friends and rivals see it where it is.
  if (racing && G.state === 'done') { const L = T.length, d = car.p.s - G.prevS; G.prevS = car.p.s; G.prog += d > L / 2 ? d - L : d < -L / 2 ? d + L : d; }
  if (racing) { G.vl = (car.p.lat - (G.latWas ?? car.p.lat)) / dt; G.latWas = car.p.lat; if (Math.abs(G.vl) > 15) G.vl = 0; race.step(dt, meNow()); for (const r of race.cars) contact(r, dt); G.clock = race.clock; control(dt); }
  if (racing && G.state === 'run') { if (car.events.includes('crash') || (G.out && car.vx > 8) || (car.speed > 9 && Math.abs(car.vy) > Math.abs(car.vx) * .75)) G.trouble = 5; else G.trouble = Math.max(0, G.trouble - dt); extra('radio', () => { placed(dt); engineer(dt); }); }
  for (const e of car.events) if (live) { if (e === 'damage') { const bad = car.hurt > .5 ? 2 : 1; if (racing) sound.event('damage'); if ((G.told.dmg || 0) < bad) { G.told.dmg = bad; if (!racing) sound.event('damage'); radio(car.hurt > .5 ? tr('Front wing is badly damaged. It will not turn like before.') : tr('Front wing damage. A little less grip at the front.'), 3400, 4); } continue; } sound.event(e, car.impact); if (e === 'crash') buzz(60); if (e === 'refuse') G.refuse = .5; } car.events.length = 0; G.refuse = Math.max(0, (G.refuse || 0) - dt);
  // Kerbs, gravel, a locked wheel and a car at its limit come through the hands on phones that can vibrate.
  if (live && set.buzz === 'on' && navigator.vibrate && (G.buzzT = (G.buzzT || 0) - dt) < 0 && car.speed > 12) { const k = car.wheels.some(w => w.surf === 1), d = car.wheels.some(w => w.surf > 1), s = car.wheels.some(w => w.lock) || car.plough > .5 || car.slide > .4; if (k || d || s) { buzz(k ? 14 : d ? 22 : 8); G.buzzT = k ? .07 : .1; } }
  if (racing && G.state === 'run' && G.react == null) { if (inp.throttle > .5) { G.react = G.clock; if (G.clock > .06 && G.clock < 1.5) radio(tr`Reaction ${G.clock.toFixed(3)}.` + ' ' + (G.clock < .25 ? tr('Great start.') : G.clock < .4 ? tr('Good start.') : tr('Watch the lamps, not the car ahead.')), 2600); else if (G.early) radio(tr('Too early, the wheels spun. Wait for the lamps to go out.'), 3000); } else if (G.clock > 1.5) G.react = 9; }
  if (racing && !G.told.wear && Math.max(...car.wheels.map(w => w.wear)) > .85) { G.told.wear = 1; radio(tr('The tyres are going off. Be smooth.'), 2800, 2); }
  if (G.state === 'run') timing(dt); if (!isFinite(car.x + car.vx)) recover();
}
/** What flies and who feels it when the car meets something hard. */
function bang(b) {
  const k = clamp((b.v - 1) / 16, .08, 1), u = -Math.sin(car.yaw) * car.vx, w = -Math.cos(car.yaw) * car.vx, y = car.y + .35, s = Math.sin(car.yaw), c = Math.cos(car.yaw), side = b.nx * c - b.nz * s, fore = -b.nx * s - b.nz * c;
  cock.knock(-side * 2.6 * k, .7 * k * (Math.random() - .3), -fore * 3.4 * k); if (car.water < .5) sparks.emit(b.x, y, b.z, u * .8 + b.nx * 4, w * .8 + b.nz * 4, 8 + 50 * k | 0); if (k > .2) shards.emit(b.x, y, b.z, u * .75 + b.nx * 6, w * .75 + b.nz * 6, 4 + 34 * k | 0); if (b.wall && car.water < .1) for (let i = 0; i < 2 + 7 * k; i++) smoke.emit(b.x + b.nx * Math.random(), car.y + .2 + Math.random() * .6, b.z + b.nz * Math.random(), u * .35, w * .35, true, .7 + k * .8);
}
function effects(dt) {
  if (car.bang) { const b = car.bang; car.bang = null; if ((G.bangT = (G.bangT || 0)) < performance.now() - 90 || b.v > 6) { G.bangT = performance.now(); bang(b); } }
  const s = Math.sin(car.yaw), c = Math.cos(car.yaw), wx = -s * car.vx * .25, wz = -c * car.vx * .25;
  car.wheels.forEach((w, i) => { const v = car.speed, dust = w.surf > 1 && v > 6 && car.water < .06, smoky = w.surf < 2 && v > 4 && car.water < .1 && (w.lock || w.slip > 2.8 || w.kappa > .45); if ((dust && Math.random() < .5) || (smoky && Math.random() < .55)) smoke.emit(w.px ?? car.x, (w.gy ?? car.y) + .12, w.pz ?? car.z, wx, wz, dust, dust ? .55 : .7); });
  if (race && car.water < .1) for (const r of race.cars) if (r.far < 90 && ((r.lock > 0 && r.ax < -8) || r.loss > .2) && Math.random() < .5) smoke.emit(r.x, r.y + .15, r.z, 0, 0, false, .8);
  if (race?.flags || G.panels) { G.panels = !!race?.flags; world.props?.signal?.(T, G.panels && G.mode === 'race' ? q => race.flagAt(q) : null); }
  if (race?.flags) { for (const r of race.cars) if ((r.bad === 3 || (r.bad === 4 && r.badT < 7)) && r.far < 260 && Math.random() < .6) { const s = Math.sin(r.yaw), c = Math.cos(r.yaw); smoke.emit(r.x + s * 2, r.y + .55, r.z + c * 2, -s * r.v * .3, -c * r.v * .3, false, 1.5); } }
  if (car.water < .1 && dt > 0) { if (car.scrape > .4 && Math.random() < .35) sparks.emit(car.x + s * 2.2, car.y, car.z + c * 2.2, -s * car.vx, -c * car.vx, 5);
    if (race) for (const r of race.cars) if (r.far < 170 && r.v > 60) { if ((r.sp = (r.sp || 0) - dt) < 0 && Math.random() < dt * (r.v > 74 ? .55 : .2)) r.sp = .05 + Math.random() * .35; if (r.sp > 0 && Math.random() < .6) { const a = Math.sin(r.yaw), b = Math.cos(r.yaw); sparks.emit(r.x + a * 1.9, r.y, r.z + b * 1.9, -a * r.v, -b * r.v, 5); } } }
  sparks.update(dt); shards.update(dt); smoke.update(dt, view.h * view.px * (outside() ? .325 / Math.tan(view.cam.fov * Math.PI / 360) : 1));
}

/* ---------- what is written over the picture ---------- */
/** The whole circuit, small: the road never changes, so it is drawn once and only the cars move over it. */
function drawMap() {
  const c = $('map'), x = c.getContext('2d'), W = c.width = c.height = phone ? 276 : 560, k = W / 640, m = 276 / 640, part = (i0, n, st) => { const p = new Path2D(); for (let i = 0; i <= n; i += st) { const j = (i0 + i) % T.N; p.lineTo(T.x[j], T.z[j]); } return p; }, all = part(0, T.N, 2), drs = T.drs.map(([a, b]) => part(Math.floor(a / T.h), Math.floor((b - a) / T.h), 2)); x.lineJoin = 'round'; x.lineCap = 'round';
  return () => { x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, W, W); x.translate(W / 2, W * .60); x.rotate(car.yaw); x.scale(k, k); x.translate(-car.x, -car.z);
    const line = (p, w, s) => { x.lineWidth = w / m; x.strokeStyle = s; x.stroke(p); }; line(all, 19, 'rgba(0,0,0,.35)'); line(all, 16, 'rgba(236,243,239,.95)'); line(all, 11, '#2A2F2D'); x.lineCap = 'butt'; if (!car.water) for (const p of drs) line(p, 11, '#C23A74'); if (race?.flags) for (const r of race.cars) if (r.bad && r.flagT > 0) line(part(Math.floor(((r.prog - 350) % T.length + T.length) % T.length / T.h), Math.floor(375 / T.h), 2), 11, '#ffc400'); x.lineCap = 'round';
    x.save(); x.translate(T.x[0], T.z[0]); x.rotate(Math.atan2(T.tz[0], T.tx[0])); for (let i = 0; i < 2; i++) for (let j = 0; j < 4; j++) { x.fillStyle = (i + j) % 2 ? '#fff' : '#111'; x.fillRect((i - 1) * 5 / m, (j - 2) * 5 / m, 5 / m, 5 / m); } x.restore();
    if (race) for (const r of race.cars) if (Math.abs(r.x - car.x) + Math.abs(r.z - car.z) < 520) { x.fillStyle = r.me ? '#D0D75A' : '#fff'; x.beginPath(); x.arc(r.x, r.z, (r.me ? 12.5 : 9.5) / m, 0, 7); x.fill(); x.fillStyle = dotColour(r); x.beginPath(); x.arc(r.x, r.z, 7.6 / m, 0, 7); x.fill(); }
    x.translate(car.x, car.z); x.rotate(-car.yaw); x.scale(1 / m, 1 / m); x.beginPath(); x.moveTo(0, -15); x.lineTo(12, 11); x.lineTo(-12, 11); x.closePath(); x.fillStyle = '#BCC63A'; x.strokeStyle = '#201E20'; x.lineWidth = 2.5; x.fill(); x.stroke(); };
}
/** The best time any rival has driven for a part of the lap, read from the marks every car leaves on the road. */
function rivalBest(from, to) {
  let best = 1e9; const L = T.length, at = (c, s) => { const q = s / 100 + 30, k = Math.floor(q); return k + 1 > c.cell2 ? null : c.stamp[k] + (c.stamp[k + 1] - c.stamp[k]) * (q - k); };
  for (const c of race.cars) for (let n = 0; n < G.laps; n++) { const a = at(c, n * L + from), b = a == null ? null : at(c, n * L + to); if (b == null) break; if (b - a > 5) best = Math.min(best, b - a); } return best;
}
/** Three equal parts of the lap. Green: your best so far. Purple: the best of everybody in this race. Amber: neither. */
function sectors() {
  const n = [Math.floor(SPL / 3), Math.floor(SPL * 2 / 3)], p = G.splits, a = p[n[0]], b = p[n[1]], S = G.sec ??= { t: [], was: -1, best: [], end: 0 }, now = performance.now();
  if (G.lap !== S.was) { if (S.was > 0 && G.last && S.t[1] != null) { S.t[2] = G.last - S.sum; S.end = now + 6000; judge(2); } S.was = G.lap; } if (S.end && now > S.end || (S.end && a != null)) { S.end = 0; S.t = []; S.c = []; } if (G.lap < 1 || S.end) return S; if (S.t.length === 3) { S.t = []; S.c = []; }
  function judge(i) { S.c ??= []; const o = S.best[i]; { const N = [0, n[0], n[1], SPL].map(v => v / SPL * T.length), all = G.mode === 'race' && race ? rivalBest(N[i], N[i + 1]) : 0; S.c[i] = all && S.t[i] <= all && (o == null || S.t[i] <= o) && all < 1e9 ? 'pp' : o == null ? '' : S.t[i] <= o ? 'up' : 'dn'; } if (o == null || S.t[i] < o) S.best[i] = S.t[i]; }
  if (a != null && S.t[0] == null) { S.t[0] = a; judge(0); } if (b != null && S.t[1] == null && a != null) { S.t[1] = b - a; S.sum = b; judge(1); } return S;
}
/** The lap being driven, and how many there are. */
const lapAt = by => `${clamp(G.lap, 1, G.laps)}${by}${G.laps}`;
/** What this drive is for, in one line under the clock. */
function goalLine(racing) {
  let t = '', ok = false; if (racing) { t = G.yel ? tr('Yellow flag') : ''; } else if (G.mode === 'trial') { if (sess?.daily && !(A.day?.key === sess.daily && A.day.done)) t = tr`Beat ${fmt(sess.goal)}`; else { const m = times(here, car.water), h = A.medals[here + (car.water ? '-wet' : '')] || 0; t = h < 3 ? `${MEDALS[h + 1]} ${fmt(m[h + 1])}` : tr('Gold won'); ok = h === 3; } }
  else if (G.mode === 'quali' && G.aim) { t = tr`Pole ${fmt(G.aim)}`; ok = G.mine; }
  text('h-goal', t); $('h-goal').classList.toggle('ok', ok); $('h-goal').classList.toggle('yel', racing && !!G.yel);
}
let remote = null; let hudT = 0, hudN = 0; const short = t => fmt(t).replace(/^0:0?/, '');
function hud() {
  if (!car || !T) return; const racing = G.mode === 'race' && race, d = G.delta, now = performance.now(), fl = G.flash && now < G.flash.end ? G.flash : null; hudN++;
  text('h-time', racing && G.state === 'done' ? fmt(G.finT) : fl ? fmt(fl.t) : G.lap > 0 ? short(G.lapT) : racing ? short(G.clock) : tr('Out lap')); $('h-time').style.color = fl?.colour || ''; $('h-time').classList.toggle('bad', !G.valid && !fl); ui.delta(fl || racing ? null : d);
  { const S = sectors(); for (let i = 0; i < 3; i++) { const e = $('k-' + (i + 1)), t = S.t[i]; text(e, t != null ? short(t) : 'S' + (i + 1)); const c = t != null ? S.c?.[i] || 'ok' : ''; if (e.className !== c) e.className = c; } goalLine(racing); }
  let gapA = null;
  if (racing) {
    const tb = race.table(meNow()), i = tb.findIndex(r => r.me); if (G.state !== 'done') G.pos = i + 1; if (now - (G.towerT || 0) > 900 || !ui.rows.size || i !== G.towerI) { G.towerT = now; G.towerI = i;
      const fastest = Math.min(G.raceBest ?? 1e9, ...race.cars.map(r => r.best ?? 1e9)); for (let k = 0; k < tb.length; k++) { const r = tb[k]; r.gap = ''; r.fast = fastest < 1e8 && (r.me ? G.raceBest : r.c.best) === fastest; if (!r.me) r.c.shown = k + 1; if (G.state === 'grid' || G.state === 'intro' || race.clock < 4) continue; if (r.out) { r.gap = tr('Out'); continue; } if (r.me) { r.gap = G.pen ? `+${half(G.pen)} s` : G.last ? short(G.last) : ''; continue; } r.g = k < i ? race.gapT(r.c, race.me) : race.gapT(race.me, r.c); }
      // The further away in the order, the bigger the gap: a car that has just been passed never shows less than the one in between.
      for (const s of [-1, 1]) for (let k = i + s, g = 0; tb[k]; k += s) { const r = tb[k]; if (r.g == null) continue; r.g = g = Math.max(g, r.g); r.gap = g < .05 ? tr('Level') : (s < 0 ? '−' : '+') + (g > 99 ? '99' : g.toFixed(3)); r.hot = s < 0 && k === i - 1 && g < 1 && G.lap > 1 && car.water < .1; }
      ui.tower(tb, true); } gapA = tb[i - 1] ? race.gapT(tb[i - 1].c, race.me) : null; text('h-pos', tr`Lap ${lapAt('/')}`);
  } else { if (G.mode === 'quali' && G.state !== 'done') { if (now - (G.towerT || 0) > 220 || !ui.rows.size) { G.towerT = now; const q = standing(); ui.tower(q.L, true); G.pole = q.L[0].t; G.mine = !!q.L[0].me; G.aim = G.pole < 1e5 ? G.pole : null; beaten(q); } } else ui.tower(null, false); text('h-pos', G.mode === 'quali' ? tr`Lap ${clamp(Math.max(G.lap, G.times.length), 0, 2)}/2` : G.lap > 0 ? tr`Lap ${G.lap}` : ''); }
  const D = $('z-drs').classList, zb = $('z-boost'); D.toggle('ready', !!G.can); D.toggle('lit', car.drs); zb.classList.toggle('lit', car.boosting); zb.style.setProperty('--p', (car.battery / SPEC.battery).toFixed(3));
  const g = car.gear === 0 ? 'N' : car.gear < 0 ? 'R' : car.gear; text('h-gear', String(g)); text('h-kmh', String(Math.round(car.kmh))); $('h-gear').classList.toggle('bad', G.refuse > 0); const man = set.gears === 'manual'; for (const n of ['z-up', 'gs']) $(n).classList.toggle('now', man && car.rpm > 11500 && car.gear > 0 && car.gear < 8);
  stage.classList.toggle('race', !!racing); $('z-dn').classList.toggle('now', man && set.help === 'full' && car.gear > 1 && G.state === 'run' && car.wheelRpm(car.gear - 1) < (car.brk > .1 ? 11000 : 8800));
  cock?.screen(car, { hurt: car.hurt, flag: racing && !!G.yel, lap: 'L' + Math.max(1, G.lap), pos: racing ? 'P' + G.pos : null, gap: gapA != null && race.clock > 4 ? Math.min(99, gapA).toFixed(1) : null, delta: d == null || Math.abs(d) > 60 ? '' : (d >= 0 ? '+' : '−') + Math.abs(d).toFixed(2), good: !(d > 0), time: G.lap > 0 ? short(G.lapT) : null, drs: G.can, wear: 1 - Math.min(1, car.wheels.reduce((t, w) => t + (w.wear || 0), 0) / 4) });
}

/** Weather that turns during the race: sky, light, water on the road and everybody's grip, once every few frames. */
function climate(dt) {
  if ((G.frontN = (G.frontN || 0) + 1) % 3 && dt) return; const f = front.update(dt * 3, sess?.net && race ? clamp(race.clock / (G.laps * CIRCUITS[here].ref[0] * 1.07), 0, 1) : race ? clamp(G.prog / (G.laps * T.length), 0, 1) : clamp(G.clock / 300, 0, 1), !!sess?.net); car.water = f.water < .015 ? 0 : f.water; car.dry = f.line; race?.soak(car.water, f.line); world.turn(f.line); if (G.frontN % 30 === 0) cock.dress(world.env);
  if (Math.abs(f.water - (G.lineW ?? 0)) > .07) { G.lineW = f.water; const W = f.water * (1 - f.line * .92), k = STYLES[set.style]; k.prof = T.speedProfile(LIMITS, k.grip * wetGrip(car.tyre, W), k.stop); world.paintLine(k.prof); }
  const q = G.told, tell = (k, t) => { if (!q[k] && G.state === 'run' && G.quietT <= 0) { q[k] = 1; radio(t, 3400, 2); } };
  if (NOW.live.kind === 'turns') { if (f.k > .15 && f.fall < .02) tell('w1', tr('Clouds are building. Rain in a couple of minutes.')); if (f.fall > .08) tell('w2', tr('First drops. The painted lines go slippery first.')); if (f.water > .16) tell('w3', tr('The track is wet now. Brake earlier, squeeze the throttle.')); }
  else { if (f.fall < .40) tell('w1', tr('The rain is easing off.')); if (f.line > .25) tell('w2', tr('A dry line is forming. Keep the tyres on it.')); if (f.line > .85) tell('w3', tr('The line is dry. Only the kerbs are still wet.')); }
}

/* ---------- frame ---------- */
const ray = new THREE.Raycaster(); let shade = 1, shadeTo = 1, fc = 0;
/** Before the start: down the grid from ahead, then round the player's own car. */
function flight(t) {
  if (sess.champ && race.cars[S.rival]) {
    if (t > 2.4 && t < 4.6) { const u = (t - 2.4) / 2.2, h = race.cars[S.rival], k = h.lat > 0 ? -1 : 1, q = .75 - u * 1.1, s = Math.sin(h.yaw), c = Math.cos(h.yaw), f = Math.cos(q) * 5.6, r = Math.sin(q + .35) * 3.3 * k + k * .7; return { p: V3(h.x - s * f + c * r, h.y + .80 + u * .35, h.z - c * f - s * r), t: V3(h.x, h.y + .5, h.z), fov: lens(32 + u * 5), f: 3.2, cut: t < 2.46 }; }
    t = t <= 2.4 ? t * 1.25 : Math.max(3, t - 1.6);
  }
  if (t < 3) { const u = t / 3, a = T.pos(30 - u * 10, 4.4 - u * 1.2, {}), b = T.pos(-30 + u * 12, 0, {}); return { p: V3(a.x, a.y + 2.9 - u * 1.5, a.z), t: V3(b.x, b.y + .5, b.z), fov: lens(58 + u * 10), focus: 32, f: 2.8, cut: t < .05 }; }
  const u = clamp((t - 3) / 3, 0, 1), k = car.p.lat > 0 ? -1 : 1, q = -.55 + u * 1.5, s = Math.sin(car.yaw), c = Math.cos(car.yaw), low = sess.champ && race.cars[S.rival] ? 0 : 1, far = 1 + low * .28, f = Math.cos(q) * 5.4 * far, r = (Math.sin(q + .35) * 3.1 * k + k * .7) * far; /* the grid list fills the lower part of the screen, so the car stands above it */ return { p: V3(car.x - s * f + c * r, car.y + .62 + u * .75, car.z - c * f - s * r), t: V3(car.x, car.y + .55 - low * .85, car.z), fov: lens(33 + u * 6), f: 3.5, cut: t < 3.05 };
}
/** After the flag, and in the replay, the television cameras take over. */
function onAir(dt) { tv ||= new Director(T, world.ps, here); if (G.over < 9 && tv.only !== 'nose') tv.hold('nose'); return tv.update(dt, onCar()); }
/** The whole race again, from outside. */
function watch() {
  if (!race || !film || film.t.length < 20) return; tv ||= new Director(T, world.ps, here); tv.reset(); film.i = 0; G.replay = { t: film.t[0], tv: true, cam: 'tv', prog: 0, shot: null, keep: { water: car.water, k: front?.p } }; sound.quiet = false; ui.go('replay'); hudReplay();
}
const VIEWS = ['tv', 'chase', 'heli', 'seat'];
function hudReplay() { const R = G.replay; ui.reel(R.lap || '', (R.t - film.t[0]) / Math.max(1, film.end - film.t[0]), VIEWS[(VIEWS.indexOf(R.cam) + 1) % VIEWS.length]); }
function lensing() { const R = G.replay; if (!R) return; R.cam = VIEWS[(VIEWS.indexOf(R.cam) + 1) % VIEWS.length]; R.tv = R.cam !== 'seat'; tv.hold(R.cam === 'tv' || R.cam === 'seat' ? null : R.cam); R.shot = tv.update(0, onCar()); hudReplay(); }
const onCar = () => ({ x: car.x, y: car.y, z: car.z, yaw: car.yaw, v: car.vx, s: car.p.s, lat: car.p.lat });
function reel(dt) {
  const R = G.replay; R.t += dt; if (R.t >= film.end) { unwatch(); return; } const o = film.show(R.t, race.cars); car.x = o.x; car.y = o.y; car.z = o.z; car.yaw = o.yaw; car.vx = o.v; car.vy = 0; car.steer = o.steer; car.rpm = o.rpm; car.thr = o.v > (R.v ?? 0) - .02 ? 1 : 0; car.brk = o.v < (R.v ?? 0) - .25 ? .6 : 0; R.v = o.v; R.prog = o.prog; R.lap = o.lap; T.project(car.x, car.z, Math.floor(((o.prog % T.length) + T.length) % T.length / T.h) % T.N, car.p); car.hint = car.p.i; [car.y, car.slopePitch, car.slopeRoll] = grid.stand(T, { x: car.x, z: car.z, yaw: car.yaw, prog: car.p.s }); if (front) front.p = clamp(o.prog / (G.laps * T.length), 0, 1);
  for (const r of race.cars) r.spinA += r.v * dt / .36; R.shot = tv.update(dt, onCar()); if ((R.h = (R.h || 0) - dt) < 0) { R.h = .25; hudReplay(); }
}
function unwatch() { if (!G.replay) return; G.replay = null; car.vx = 0; sound.quiet = true; ui.go('result'); }
/** Driving from behind the car instead of from the seat. */
const arm = new Chase(), riding = () => set.cam === 'chase' && !G.replay && (G.state === 'run' || G.state === 'grid' || (G.state === 'done' && !(G.mode === 'race' && race && G.finT))) && G.mode !== 'menu';
/** Driving from the camera over the driver's head: what the car there wears, or nothing. */
const above = () => { if (set.cam !== 'high' || G.replay || G.mode === 'menu') return null; const n = coatOf(ME), d = grid.field.at(-1); return { coat: n, cut: COATS[n].cut, row: d.row ?? d.team, no: d.no, hat: grid.hats.at(-1) }; };
/** How the broken front wing is drawn: a tenth for each kind, right side then left. */
const torn = h => Math.abs(h) < .12 ? 0 : (Math.abs(h) < .5 ? .1 : .2) + (h < 0 ? .2 : 0);
const outside = () => !!G.replay?.tv || (G.mode === 'race' && G.state === 'done') || riding();
function draw(dt) {
  world.u.uTime.value += dt; world.assist.uAssist.value = set.line === 'on' && G.mode !== 'menu' && G.state !== 'done' ? 1 : 0; world.assist.uSpeed.value = car.vx; world.assist.uCarS.value = car.p.s; const still = G.paused || G.coach !== null || G.hold > 0;
  world.follow(car.x, car.y, car.z, car.yaw); extra('effects', () => effects(still ? 0 : dt)); extra('rain', () => { rain?.update(G.paused ? 0 : dt, car); splash?.update(still ? 0 : dt, car); flash = storm && !G.paused ? storm.update(dt, car, k => sound.thunder(k), race?.clock) : 0; }); if (spray) extra('spray', () => { const near = c => ({ s: c.p.s, lat: c.p.lat, v: c.speed, x: c.x, z: c.z }), list = race ? [...race.cars].sort((a, b) => Math.hypot(a.x - car.x, a.z - car.z) - Math.hypot(b.x - car.x, b.z - car.z)).slice(0, 10).map(c => ({ s: c.prog, lat: c.lat, v: c.v, x: c.x, z: c.z })) : []; const air = outside(); spray.update(G.paused ? 0 : dt, T, air ? [{ s: 0, lat: 0, v: 0, x: 1e6, z: 1e6 }, near(car), ...list.slice(0, 9)] : [near(car), ...list], view.h * view.px * (air ? .325 / Math.tan(view.cam.fov * Math.PI / 360) : 1), air ? view.cam.position : car, air); const thick = NOW.look.fog * (1 + spray.mist * (NOW.storm ? 2.6 : 2.2)); view.scene.fog.density = thick; });
  const behind = riding(); if (behind !== G.behind) { G.behind = behind; $('stage').classList.toggle('chase', behind); } const fly = G.state === 'intro' ? flight(G.t) : G.replay ? (G.replay.tv ? G.replay.shot : null) : G.mode === 'race' && G.state === 'done' && race && G.finT && G.over > 2.3 ? onAir(still ? 0 : dt) : behind ? { ...arm.update(still ? 0 : dt, onCar()), plain: true } : null, opt = { shake: set.motion === 'on', lookIn: set.motion === 'on', blur: set.motion === 'on' && !fly, moving: set.motion === 'on', cars: fly && race && !fly.plain ? [...race.cars, mine] : null, pylon: set.pylonS, visor: !fly, flash, mist: fly && !behind || !spray ? 0 : spray.mist * (NOW.storm ? .92 : .66) * (behind ? .6 : 1), shade, dt, fly, high: above(), day: world.day ? world.day(car.p.s) : 1 }; car.wing = !!G.can; for (const i of [0, 1]) { const now = input.clicks >> i & 1; if (now) sound.event('press'); if (now || [...input.pt.values()].some(q => q.z === (i ? 'drs' : 'boost'))) cock.press(i); } input.clicks = 0; cock.update(dt, car, world, null, opt);
  if (fc++ % 8 === 0 && world.solids && !NOW.look.night) { ray.set(V3(car.x, car.y + 1, car.z), world.sun.position.clone().sub(world.sun.target.position).normalize()); ray.far = 90; shadeTo = ray.intersectObjects(world.solids, false).length ? .06 : 1; } if (!NOW.look.night) { shade += (shadeTo - shade) * Math.min(1, dt * 14); cock.sun.intensity = NOW.look.cock * shade; }
  if (race || behind || (opt.high && !fly)) { mine.hide = !fly; mine.dark = !!opt.high; Object.assign(mine, { x: car.x, y: car.y, z: car.z, yaw: car.yaw, tyre: car.tyre, prog: G.replay ? G.replay.prog : G.prog, at: car.p.i, v: car.vx, steer: -(car.steer || 0) * .3, brake: car.brk > .1, torn: torn(G.replay ? G.replay.hurt || 0 : car.hurt * (car.hurtSide || 1)) }); mine.spinA -= car.vx * dt / .36; grid.update(T, [...(race ? race.cars : nobody), mine], true, fly ? { x: fly.p.x, z: fly.p.z } : car); } else grid.update(T, [], false);
  grid.own.position.set(car.x, car.y, car.z); grid.own.rotation.set(car.slopePitch || 0, car.yaw, car.slopeRoll || 0, 'YXZ'); grid.own.visible = !fly;
  const gh = G.mode === 'trial' && G.lap > 0 && G.ghost; let show = false; if (gh) { const u = G.lapT * 10, i = u | 0, f = u - i, a = gh[i], b = gh[i + 1]; if (a && b) { const dy = Math.atan2(Math.sin(b[3] - a[3]), Math.cos(b[3] - a[3])); grid.ghost.position.set(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f); { const o = grid.ghost, yaw = a[3] + dy * f, i = T.project(o.position.x, o.position.z, G.ghostAt ?? -1, T.proj()).i, [y, up, side] = grid.stand(T, { x: o.position.x, z: o.position.z, yaw, prog: i * T.h }); G.ghostAt = i; o.position.y = y; o.rotation.set(up, yaw, side, 'YXZ'); } show = grid.ghost.position.distanceTo(view.cam.position) > 6; } } grid.ghost.visible = show;
  if (world.flag) { world.flag.visible = !!race && G.state !== 'grid' && G.state !== 'intro' && (race.over || G.lap >= G.laps) && !G.replay; world.wave(performance.now() / 1000); }
  view.draw(car, cock, opt); if (race?.men) extra('tags', tags); if (!fly || behind) {  if (fc & 1) extra('map', () => map?.()); }
}
/** The four nearest cars, as the ears need them: speed of the engine, side, distance and how fast it closes. */
function heard() { if (!race) return []; const s = Math.sin(car.yaw), c = Math.cos(car.yaw); return [...race.cars].sort((a, b) => a.far - b.far).slice(0, 4).map(r => { const dx = r.x - car.x, dz = r.z - car.z, d = Math.max(2, Math.hypot(dx, dz)), g = RATIOS.findIndex(q => r.v / .36 * q * 9.549 < 11700), rpm = Math.max(4600, r.v / .36 * RATIOS[g < 0 ? 7 : g] * 9.549), vx = -Math.sin(r.yaw) * r.v + s * car.vx, vz = -Math.cos(r.yaw) * r.v + c * car.vx; return { id: r.id, rel: r.v - car.vx, rpm, d, pan: (c * dx - s * dz) / d, ahead: (-s * dx - c * dz) / d, closing: -(vx * dx + vz * dz) / d, on: r.ax > -3 ? 1 : .35 }; }); }
/** Everything the race can do without. If one of these fails it is skipped, and after a second of failing it is left out; the race goes on. */
const faults = {}; function extra(name, f) { const n = faults[name] || 0; if (n > 60) return; try { f(); } catch (e) { faults[name] = n + 1; if (!n) { console.error(e); note(name, e); } } }
/** Keeps the last thing that went wrong, so it can be looked up afterwards. */
function note(where, e) { store.set('fault', { where, what: String(e?.message || e).slice(0, 160), at: String(e?.stack || '').split('\n').slice(0, 3).join(' ').replace(/https?:\/\/\S*\//g, '').slice(0, 200), t: Date.now() }); }
function frame(now) {
  const dt = Math.min(.05, Math.max(.001, (now - (G.prev || now)) / 1000)), raw = (now - (G.prev || now)) / 1000, v = ui.view; G.prev = now; const menu = v === 'home' || v === 'pick' || v === 'season' || v === 'cine' || v === 'gate' || v === 'mates' || v === 'room' || v === 'paint' || (v === 'settings' && stage.dataset.from !== 'pause');
  if (menu && phone && (G.half = !G.half) && dt < .025) { G.prev = now - dt * 1000; return; }
  if (menu) { if (v === 'cine') { sound.menu('cine'); if (cinema.busy) { cinema.draw(dt, view.w, view.h); hub.tick(); return; } } if (v === 'room') mates.draw(dt, view.w, view.h); else garage.draw(dt, view.w, view.h, CIRCUITS[garage.id]?.ref[0]); sound.menu(v); return; }
  if (!built) return;
  if (front && G.mode !== 'menu') climate(G.paused || G.rew ? 0 : dt);
  if (G.state === 'intro') { G.t += dt; if (sess.net) G.t = mates.clock() + 6 + G.go; if (G.t > (sess.champ ? 7.6 : 6)) skipIntro(true); }
  else if (G.replay) reel(dt);
  else if (G.rew) unwind(dt);
  else if (G.coach !== null || (G.hold > 0 && !G.paused)) standby(dt);
  else if (sess?.net && G.mode === 'race' && v !== 'result') together(Math.max(.001, raw));
  else if (!G.paused && v !== 'result') { const n = Math.max(1, Math.ceil(dt * 120)); for (let i = 0; i < n; i++) step(dt / n); if (G.state === 'run' && G.mode === 'race') extra('tape', () => { tape(dt); film?.record(dt, race.clock, car, G.prog, race.cars, tr`Lap ${lapAt('/')}, ${place(G.pos)}`); }); }
  if ((hudT -= dt) <= 0) { hudT = .066; extra('display', hud); }
  extra('sound', () => sound.update(car, heard(), G.paused || G.coach !== null || v === 'result' ? 0 : G.state === 'intro' ? .45 : 1, { ...(world.murmur?.(car) || {}), echo: world.echo?.(car) || 0, water: NOW.live ? Math.max(NOW.fall * .75, car.water * .35) : car.water, dt, mist: spray ? spray.mist : 0 }));
  remote?.tick();
  while (input.taps.length) { const t = input.taps.shift(); if (t === 'pause') pause(!G.paused); if (t === 'reset') recover(); if (t === 'rewind') rewind(); }
  // Paused: one picture is enough until something changes. It keeps the phone cool.
  G.held = G.paused ? (G.held || 0) + 1 : 0; if (G.held > 3 && G.held % 30 && !G.stale) { fc++; return; } G.stale = false; if (v !== 'result' || fc % 2 === 0) draw(dt); else fc++;
}
function loop(now) {
  if (G.lost) return; requestAnimationFrame(loop); if (G.busy) { G.prev = now; return; } const d = now - (G.prev || now);
  // Quality first, picture after: changing the size wipes the canvas, and a wiped canvas must never be what the player sees.
  adapt(d); const t0 = performance.now();
  // One bad picture is skipped. A second and a half of them in a row, and the player is taken back to the garage instead of being left with a frozen screen.
  try { frame(now); G.bad = 0; work = performance.now() - t0; } catch (e) { if (!G.bad) { console.error(e); note('race', e); } G.prev = now; if ((G.bad = (G.bad || 0) + 1) > (ui.view === 'cine' ? 20 : 90)) { G.bad = 0; if (ui.view === 'cine' && !hub.plain) { hub.bail(); return; } G.paused = false; race = null; built = null; if (sess?.net && mates?.live) mates.quit(); else home(); ui.toast?.(tr`The race stopped: ${String(e?.message || e).slice(0, 90)}`, 15000); } }
}
/** Keeps the frame rate up, see pace.js. */
const meter = new Meter(), pace = new Pace({ phone, set(k) { G.level = k; const [n, s] = pace.steps[k]; if (!view) return; view.scale = s; if (view.name !== n) view.set(n); else view.resize(view.w, view.h); }, thin(n) { if (view) view.lazy = n; if (grid) grid.thin = n; } }); pace.learnt = k => store.set('top', { k, clean: 0 }); let work = 0;
function adapt(d) {
  if (G.paused || document.hidden || (ui.view !== 'drive' && ui.view !== 'grid')) return; pace.tick(d, work, set.gfx === 'auto', !race || G.lap > 1); if (G.state === 'run' && ui.view === 'drive' && pace.skip <= 0) meter.add(d, work);
}
/** Writes down how the drive ran, so the player can see it, and send it, from the settings. */
function ran(over) { const q = meter.sum10(); if (!q) return;
  // A whole drive without trouble earns one step back towards the finest picture; a pause earns nothing.
  if (over && q.secs > 60) { if (G.floor) store.set('floor', G.floor = pace.floor = G.floor - 1); else if (set.gfx === 'auto') { const n = store.get('top', null); if (n && !pace.cuts && !pace.missed && (n.clean = (n.clean || 0) + 1) >= 4) store.set('top', { k: Math.max(0, n.k - 1), clean: 0 }); else if (n) store.set('top', n); } } if (over) setTimeout(() => meter.clear(), 0);
   const [n, s] = G.level >= 0 ? pace.steps[G.level] : [set.gfx, 1]; store.set('ran', { ...q, track: CIRCUITS[here].name, kind: n, scale: s, size: `${view.r.domElement.width} x ${view.r.domElement.height}`, area: `${Math.round(view.w)} x ${Math.round(view.h)}`, px: devicePixelRatio, cuts: pace.cuts, thin: pace.thinned, why: pace.why, load: G.loadT, t: Date.now() }); }
function tier(t) { world?.grass?.forEach(m => { m.visible = t.grass; }); world?.carpet?.set(t.grass, t.hdr ? 1 : .5); if (world?.ssr) world.ssr.value = t.post && NOW.wet ? 1 : 0; }
function quality() { pace.floor = G.floor ||= store.get('floor', 0); if (set.gfx === 'auto') { const top = phone ? store.get('top', null)?.k || 0 : 0; pace.start(Math.max(top, G.level >= 0 ? G.level : phone ? store.get('ran', null)?.kind === 'fine' ? store.get('ran').scale > 1.1 && !NOW.wet ? 0 : 1 : NOW.wet ? 3 : 2 : 0), top); } else { pace.reset(); G.level = -1; view.scale = 1; view.set(set.gfx); } }

/* ---------- settings and taps ---------- */
function apply() {
  if (sess && G.mode !== 'menu' && phone) { const t = set.steer === 'tilt'; if (t !== input.useTilt) { input.useTilt = t; stage.classList.toggle('tilt', t); input.clear(); if (t) input.enableTilt().then(r => { if (r !== 'ok') { set.steer = 'touch'; input.useTilt = false; stage.classList.remove('tilt'); store.set('settings', set); ui.toast?.(tr('Tilt is not allowed here')); if (ui.view === 'settings') ui.settings(); } }); } }
  const f = set.help; if (car) Object.assign(car.assist, { abs: f !== 'off', tc: f === 'off' ? 'soft' : true, stability: f !== 'off' }); input.sens = { low: .75, normal: 1, high: 1.35 }[set.sensS]; stage.classList.toggle('man', set.gears === 'manual'); for (const k in STYLES) stage.classList.toggle(k, set.style === k); if (world && T) world.paintLine(STYLES[set.style].prof); (sound.mute(set.sound === 'off'), sound.music(set.sound !== 'fx'), sound.engine(set.eng)); store.set('settings', set);
}
/** One step back, whatever is on the screen. */
function step2() { const n = ['#menu:not([hidden])', '#k-list:not([hidden])'].map(q => stage.querySelector(q)); if (n[0]) { ui.choose(null); return; } if (n[1]) { ui.list(false); return; } const v = ui.view; ({ pick: DO.home, season: DO.out, settings: DO.close, pause: DO.resume, result: DO.onward, replay: DO.unwatch, gate: DO.home, pair: DO.unpair, paint: DO.home, cine: DO.tap, mates: DO.home, room: () => { if (!$('m-ask').hidden) DO.mateasked(); else if (!$('m-board').hidden) mates.board(false); else DO.mateout(); } })[v]?.(); sound.ui('back'); }
function restart() { const o = { ...sess }; delete o.done; G.paused = false; sound.sleep(false); sound.quiet = false; begin(o); }
function round(mode) { const id = rounds(S)[S.round]; const sky = S.sky[S.round], q = held(); if (q) { launch(q.o, q.snap); return; } launch({ mode, champ: true, made: S.made, at: S.round, track: id, sky: mode === 'quali' ? { dries: 'rain', turns: 'cloud' }[sky] || sky : sky, laps: S.laps, level: levelOf(rateOf(S)), rate: rateOf(S), order: S.grid, tyre: S.tyre || 'medium' }); }
/** Another of the ten liveries for the player's car. */
function dye(n) { if (n === wearing()) return; const was = coatOf(ME); wear(n); set.paint = LIVERIES[n].id; store.set('settings', set); if (garage.mode === 'car' && ui.view !== 'room') garage.repaint(was); sound.ui('tick'); sound.stage('fly'); }
/** Is this point of the screen on the car that stands in the garage? */
function tapped(e) { if (ui.view !== 'home') return false; const [x, y, w, h] = finger(e), b = garage.frame(w, h); return x > b[0] && x < b[2] && y > b[1] && y < b[3]; }
/** The same point in the picture's own measure, which is on its side when the phone is held upright: across, down, and how wide and high it all is. */
function finger(e) { const q = $('gl').getBoundingClientRect(), t = stage.classList.contains('turned'), w = view.w, h = view.h, x = t ? (e.clientY - q.top) / q.height * w : (e.clientX - q.left) / q.width * w, y = t ? (1 - (e.clientX - q.left) / q.width) * h : (e.clientY - q.top) / q.height * h; return [x, y, w, h]; }
const DO = {
  paint() { garage.off = [-10, 74]; garage.loosely = true; ui.go('paint'); ui.paints(); text('x-rain', tr('In the rain')); $('x-wet').setAttribute('aria-pressed', 'false'); }, coat(b) { dye(+b.dataset.i); ui.paints(); }, wet(b) { garage.rain = !garage.rain; b.setAttribute('aria-pressed', String(garage.rain)); },
  mate: () => mates.door(), mateopen: () => { if (mates.named()) { ready(); mates.open(); } }, matejoin: () => { if (mates.named()) { ready(); mates.join($('m-code').value); } }, mateback: () => { if (!mates.named()) return; ready(); const q = mates.last; if (!q) return; if (q.host) mates.open(q); else mates.join(q.code); }, mateready: () => { ready(); mates.ready(); }, mateinvite: () => mates.invite(), matecopy: () => mates.copy(), mateasked: () => { $('m-ask').hidden = true; }, mateboard: () => mates.board($('m-board').hidden), mateside: b => { mates.side = b.dataset.i; mates.board(true); },
  mateout() { if ((mates.room?.who.length || 0) > 1 && !ui.twice(stage.querySelector('[data-do=mateout]'), mates.host ? tr('Tap again to close it') : tr('Tap again to leave'))) return; ui.calm(); mates.leave(); home(); },
  watch, unwatch, lensing, ahead() { const R = G.replay; if (R) { R.t = Math.min(R.t + 20, film.end - .5); tv.reset(); R.shot = null; reel(.001); } }, season, home: () => { ui.sure = false; if (G.want?.net && mates?.live) { mates.quit(); return; } home(); }, race: () => pick('race'), trial: () => pick('trial'), next: () => turn(1), prev: () => turn(-1), list: () => ui.list(true, set.track, Object.fromEntries(ALL.map(k => [k, Math.max(A.medals[k] || 0, A.medals[k + '-wet'] || 0)]))), unlist: () => ui.list(false),
  carry() { const q = store.get('run', null); if (!q) { home(); return; } launch(q.o, q.snap); }, daily() { const d = daily(); launch({ mode: 'trial', track: d.track, sky: d.sky, laps: 3, level: set.pace, tyre: 'soft', daily: d.key, goal: d.goal }); }, rewind,
  drive() { const o = { mode: G.pick, track: set.track, sky: set.sky, laps: +set.laps, level: set.pace, rate: set.rate ?? LEVELS[set.pace], tyre: set.tyre }; if (o.mode === 'race') { const ids = DRIVERS.map((d, i) => [i, d.pace + (Math.random() - .5) * .35]).sort((a, b) => b[1] - a[1]).map(q => q[0]); ids.splice(+set.from - 1, 0, 'me'); o.order = ids; } launch(o); },
  begin() { S = equip(create(begun())); S.fly = true; store.set('season', S); ui.tab = 'Drivers'; hub.dawn(); }, erase() { const again = () => ['table', 'end'].includes(hub.p) && hub[hub.p](S); hub.sure = true; again(); setTimeout(() => { if (hub.sure) { hub.sure = false; if (S) again(); } }, 3500); }, fresh() { hub.sure = false; S = null; store.set('season', null); hub.open(); }, winter() { sound.stage('go'); hub.winter(); },
  part: b => hub.dot(b.dataset.i), fit: () => hub.fit(), deal: b => hub.choose(+b.dataset.i), sign: () => hub.p === 'stay' ? hub.renew() : hub.signs(), board: () => { hub.k = null; hub.page('table'); }, out: () => hub.out(), tap: () => hub.tap(), rows: () => ui.go('result'),
  rate(b) { if (S && (ui.view === 'season' || sess?.champ)) { S.rate = S.offer?.n ?? rateOf(S); S.offer = null; S.lean = 0; store.set('season', S); if (ui.view === 'season') hub.page('hub'); } else if (G.offer) { set.rate = G.offer; set.pace = levelOf(G.offer); store.set('settings', set); } sound.ui('go'); $('r-offer').hidden = true; G.offer = null; }, keep() { S.offer = null; store.set('season', S); hub.page('hub'); }, rubber(b) { S.tyre = b.dataset.i; store.set('season', S); car.fit(S.tyre, car.water); sess.tyre = S.tyre; choice(); }, quali: () => round('quali'), skip() { if (!S) return; const r = DRIVERS.map((d, i) => [i, d.pace + (Math.random() - .5) * .3]).sort((a, b) => b[1] - a[1]).map(q => q[0]); { const L = S.results.slice(-3).map(q => q.o.indexOf('me')), p = L.length ? L.reduce((a, b) => a + b) / L.length : 11; r.splice(clamp(Math.round(p + 1 + (Math.random() - .5) * 5), 2, 18), 0, 'me'); } S.grid = r; store.set('season', S); round('race'); }, round() { if (!S.grid) { DO.skip(); return; } round('race'); },
  onward() { if (sess?.net) { sound.quiet = false; if (mates?.on) { mates.show(); mates.board(true); } else home(); return; } if (sess?.champ && hub.last && sess.done) { ui.go('cine'); return; } sound.quiet = false; if (sess?.champ) { G.mode = 'menu'; race = null; season(); } else home(); }, again(b) { if (ui.view === 'pause' && !ui.twice(b, tr('Tap again to restart'))) return; restart(); }, leave(b) { if (ui.view === 'pause' && !ui.twice(b, sess?.net && mates.host && mates.room?.who.length > 1 ? tr('Tap again, it ends for all') : tr('Tap again to leave'))) return; if (sess?.net) { mates.quit(); return; } if (sess?.champ && G.state === 'run' && (G.mode === 'race' ? G.lap > 1 : G.mode === 'quali' && G.times.length)) keep(true); else forget(); ran(true); G.paused = false; input.active = false; wake(false); sound.sleep(false); G.mode = 'menu'; if (sess?.champ) { race = null; season(); } else home(); },
  pause: () => pause(true), resume: () => pause(false), back: recover, ready: () => { store.set('seen-' + G.teach, 1); coach(3); }, settings() { G.back = ui.view; ui.go('settings'); ui.settings(); }, close() { apply(); const b = G.back || 'home'; if (b === 'pause') { ui.stage.dataset.from = 'drive'; ui.go('pause'); } else home(); },
  /** After a circuit that did not load. The second time the whole page starts afresh, because a browser may remember a file that was missing. */
  retry() { if (!G.want || !garage || G.tried) { location.reload(); return; } G.tried = true; launch(G.want, G.wantSnap); }, giveup() { G.tried = false; ui.loaded(); if (G.want?.net && mates?.on) { mates.quit(); return; } if (sess?.champ || G.want?.champ) season(); else home(); },
  pair() { G.back2 = ui.view; ui.go('pair'); sound.start(); remote?.show(); }, unpair() { if (ui.view !== 'pair') return; if (G.back2 === 'pause') ui.go('pause'); else home(); },
  gate: () => launch(G.want, G.wantSnap), thumb() { set.steer = 'touch'; apply(); launch(G.want, G.wantSnap); }, async copy() { try { await navigator.clipboard.writeText(LINK); text('q-copy', tr('Copied')); } catch { text('q-copy', LINK); } },
  async report() { const b = document.querySelector('[data-do=report]'); try { await navigator.clipboard.writeText(ui.numbers().join('\n')); if (b) b.textContent = tr('Copied'); } catch { if (b) b.textContent = tr('Not possible here'); } }, install() { app.asked?.prompt(); app.asked = null; ui.settings(); }, renew,
  async export() { const b = document.querySelector('[data-do=export]'); try { const job = pack(); if (window.ClipboardItem && navigator.clipboard.write) await navigator.clipboard.write([new ClipboardItem({ 'text/plain': job.then(t => new Blob([t], { type: 'text/plain' })) })]).catch(async () => navigator.clipboard.writeText(await job)); else await navigator.clipboard.writeText(await job); b.textContent = tr('Copied'); } catch { ui.code = await pack().catch(() => ''); ui.said = tr('This browser would not copy it. Select the text above and copy it by hand.'); ui.settings(); } },
  async import() { const all = await unpack(ui.code || ''); if (!all) { ui.swap = false; ui.said = (ui.code || '').trim() ? tr('That text is not complete. Copy it again and paste all of it.') : tr('Paste the text first.'); ui.settings(); return; } if (!ui.swap) { ui.swap = true; ui.said = tr('Found it. Tap once more to replace what is saved here.'); ui.settings(); return; } restore(all); sess = null; location.reload(); } };
document.addEventListener('click', e => {
  const b = e.target.closest('button, a'), open = ui.menu; if (!b || !(b.dataset.cyc || b.dataset.pick || b.dataset.mate)) ui.choose(null); if (!b) { if (ui.view === 'grid') skipIntro(); else if (ui.view === 'cine') hub.tap(); else if (tapped(e)) { sound.ui('go'); DO.paint(); } else if (ui.view === 'room' && mates.touched(...finger(e))) { const q = [...$('m-own').children].find(b => !b.hidden && !b.disabled && b.dataset.mate === (ME.team || mates.me.team ? 'team' : 'paint')); if (q && !open) q.click(); } return; } if (b.tagName === 'A') return; const D = b.dataset;
  if (D.do) { if (!['next', 'prev', 'begin', 'part', 'deal', 'sign', 'fit', 'tap', 'coat'].includes(D.do)) sound.ui(['back', 'home', 'close', 'leave', 'unlist', 'out', 'mateout', 'mateasked'].includes(D.do) ? 'back' : 'go'); DO[D.do]?.(b); return; }
  if (D.track) { const d = ALL.indexOf(D.track) - ALL.indexOf(set.track); ui.list(false); if (d) { set.track = D.track; turn(0, d); } return; }
  if (D.tab) { ui.tab = D.tab; sound.ui('tick'); ui.table(S); return; } if (D.page) { ui.page = D.page; sound.ui('tick'); ui.settings(); return; }
  if (D.cyc) { if (D.cyc === 'tyre' && SKY[set.sky].water && ui.view === 'pick') return; sound.ui('tick'); ui.choose(b, D.cyc, options(D.cyc)); return; }
  if (D.mate) { sound.ui('tick'); ui.choose(b, 'mate', mates.options(D.mate), D.mate); return; }
  if (D.pick) { const [k, v] = D.pick.split(':'); ui.choose(null); if (k === 'mate') { sound.ui('tick'); mates.choose(v); return; } if (k === 'lang') { speak(v === 'own' ? null : v); if (S?.offer) { S.offer = null; store.set('season', S); } location.reload(); return; } set[k] = v; if (k === 'pace') set.rate = LEVELS[v]; store.set('settings', set); sound.ui('tick'); if (ui.view === 'pick') pick(G.pick); else hub.page('new'); return; }
  if (D.opt) { const s = Object.values(SETTINGS).flat().find(q => q[0] === D.opt), L = s[2].map(q => q[0]); set[D.opt] = D.val ?? L[(L.indexOf(set[D.opt]) + 1) % L.length]; if (D.opt === 'gfx' && T) quality(); G.stale = true; apply(); sound.ui('tick'); ui.settings(); }
});
// A phone only makes "clicks" out of the first finger. The others press buttons too: Pause with a thumb on the throttle.
{ const held = new Map(), over = e => document.elementFromPoint(e.clientX, e.clientY)?.closest?.('button'); addEventListener('pointerdown', e => { const b = !e.isPrimary && e.target.closest?.('button'); if (b) held.set(e.pointerId, b); }, true); addEventListener('pointercancel', e => held.delete(e.pointerId), true); addEventListener('pointerup', e => { const b = held.get(e.pointerId); held.delete(e.pointerId); if (b && !b.disabled && over(e) === b) { b.fresh = performance.now(); b.click(); } }, true); addEventListener('click', e => { const b = e.isTrusted && e.target.closest?.('button'); if (b && performance.now() - (b.fresh || -1e4) < 450) { e.stopPropagation(); e.preventDefault(); } }, true); }
// Swiping through the circuits.
{ let x0 = null; const at = e => stage.classList.contains('turned') ? e.clientY : e.clientX; stage.addEventListener('pointerdown', e => { x0 = ui.view === 'pick' && !e.target.closest('button, #k-list') ? at(e) : null; }); stage.addEventListener('pointerup', e => { if (x0 === null) return; const d = at(e) - x0; x0 = null; if (Math.abs(d) > 45) turn(d < 0 ? 1 : -1); }); }
// Turning the car with a finger, and the hand that says it can be tapped.
{ let q = null; const at = e => stage.classList.contains('turned') ? e.clientY : e.clientX, end = () => { q = null; garage.held = false; }; stage.addEventListener('pointerdown', e => { if (ui.view === 'paint' && !e.target.closest('button')) { q = { x: at(e), t: e.timeStamp }; garage.held = true; garage.twirl = 0; } }); addEventListener('pointermove', e => { if (q) { const d = (at(e) - q.x) * .0085, dt = Math.max(.004, (e.timeStamp - q.t) / 1000); garage.spin -= d; garage.twirl = garage.twirl * .6 - clamp(d / dt, -7, 7) * .4; q = { x: at(e), t: e.timeStamp }; } else if (e.pointerType === 'mouse' && garage) stage.classList.toggle('oncar', !e.target.closest?.('button') && tapped(e)); }); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => q && end()); }
addEventListener('keydown', e => { if (ui.view === 'paint' && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) { dye((wearing() + (e.key === 'ArrowRight' ? 1 : 9)) % 10); ui.paints(); } if (ui.view === 'pick') { if (e.key === 'ArrowRight') turn(1); if (e.key === 'ArrowLeft') turn(-1); if (e.key === 'Enter' && e.target === document.body) DO.drive(); } else if (ui.view === 'grid' && (e.key === ' ' || e.key === 'Enter')) skipIntro(); });
const settled = () => { if (!sess?.net && G.mode === 'race' && G.state === 'done' && race && sess && !sess.done) { tv?.hold(null); classify(); } };
addEventListener('hashchange', () => invited());
for (const n of ['m-name', 'm-code']) { $(n).addEventListener('input', () => mates.doorway()); $(n).addEventListener('keydown', e => { if (e.key === 'Enter') { $(n).blur(); if (n === 'm-code' && !$('m-join').disabled) DO.matejoin(); } }); }
addEventListener('pagehide', () => { settled(); if (!G.lost && sess && G.mode !== 'menu' && store.get('run', null)) keep(true); });
document.addEventListener('visibilitychange', () => { if (document.hidden) settled(); pace.skip = 1; if (document.hidden && ui.view === 'drive') pause(true); if (!G.lost && G.mode !== 'menu' && store.get('run', null)) keep(document.hidden); if (document.hidden) { sound.sleep(true); } else { mates?.awake(); if (ui.view === 'pause' && !sess?.net) return; sound.sleep(false); if (ui.view === 'drive') wake(true); } });
boot().catch(e => { console.error(e); ui.failed(tr`The game could not start on this device: ${e?.message || e}`); });
