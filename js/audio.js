// All sound is made in the browser. The engine is a set of loops, one every 1,800 revs, whose exhaust resonances stay where they are while the note climbs: that is what tells an engine from a siren.
const SR = 44100, REVS = [4800, 6600, 8400, 10200, 12000], TAU = Math.PI * 2, BED = .34;   // BED: how loud everything that never stops may be, so that there is room above it

/** The recorded sounds of the garage, one file: where each begins and how long it is. */
const FX = { bolt: [0.25, 1.484], off: [1.814, 0.889], fly: [2.783, 1.716], lamp: [4.58, 2.286], fire: [6.946, 2.927], charge: [9.953, 2.073], done: [12.106, 2.9], coin: [15.086, 2.3], chip: [17.466, 1.3], swish: [18.846, 1.6], pop: [20.526, 2.349], tick: [22.955, 0.142], back: [23.178, 0.168], go: [23.425, 1.104], work1: [24.609, 2.151], work2: [26.841, 1.735], work3: [28.655, 1.845] };
/** The score, played by a recorded orchestra. at: the beat a scene is cut to; loop: from, to; parts: where it may come in again. */
const SONG = { garage: { loop: [.1, 62.7087], parts: [.1, 20.97, 41.84], vol: 1.5 }, home: { vol: 1.05 }, podium: { at: 1.22, vol: .74 }, crown: { at: 1.3, vol: .74 }, flight: { at: 4.5, vol: .74 } };

/** Rings a loop through fixed resonances. Runs round twice so the end meets the beginning. */
function ring(x, list, dry) {
  const n = x.length, o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = x[i] * dry;
  for (const [f, q, g] of list) { const w = TAU * f / SR, a = Math.sin(w) / (2 * q), b0 = a / (1 + a), a1 = -2 * Math.cos(w) / (1 + a), a2 = (1 - a) / (1 + a); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let p = 0; p < 2; p++) for (let i = 0; i < n; i++) { const y = b0 * (x[i] - x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = y; if (p) o[i] += y * g; } }
  return o;
}
function level(d, to = 1) { let m = 1e-6; for (const v of d) m = Math.max(m, Math.abs(v)); for (let i = 0; i < d.length; i++) d[i] *= to / m; return d; }
/** One loop of a 90-degree V6: its six firings are not evenly spaced, no two are alike, and the turbine smears them. */
function engine(rpm, pull) {
  const cycles = Math.max(18, Math.round(rpm / 200)), n = Math.round(SR * cycles * 120 / rpm), d = new Float32Array(n), cyc = n / cycles, fire = [0, .125, .3333, .4583, .6667, .7917], T = SR * (pull ? .00034 : .0008), rough = pull ? .30 : .16;
  for (let k = 0; k < cycles; k++) for (let j = 0; j < 6; j++) { const st = (k + fire[j] + (Math.random() - .5) * .004) * cyc, a = (j % 2 ? 1 : .80) * (1 + (Math.random() - .5) * rough), len = Math.min(cyc * .9, T * 9) | 0; for (let i = 0; i < len; i++) { const t = i / T; d[((st | 0) + i) % n] += a * (Math.exp(-t * 1.1) * Math.sin(t * 2.7) + (pull ? .34 : .12) * Math.exp(-t * .55) * (Math.random() - .5)); } }
  const o = ring(d, pull ? [[140, 1.2, 1.9], [285, 1.4, 3.2], [560, 1.3, 1.5], [1080, 1.9, .75], [1740, 2.4, .8], [2750, 3, .9], [4400, 3, .7]] : [[150, 1.4, 1.1], [360, 2, 1.2], [760, 2.6, .5], [1900, 3, .16]], pull ? .30 : .16);
  level(o); if (pull) for (let i = 0; i < n; i++) o[i] = Math.tanh(o[i] * 2.4); return level(o, .9);
}
/** One crack from the same exhaust: a few firings on top of each other, thrown down the same pipes as the note itself. */
function crack(hard) {
  const n = SR * .15 | 0, d = new Float32Array(n * 2), T = SR * .0005; for (let k = 0, at = 0; k < 4; k++, at += SR * (.0028 + Math.random() * .005)) { const a = .75 ** k; for (let i = 0; i < T * 12; i++) { const t = i / T; d[(at | 0) + i] += a * (Math.exp(-t * .9) * Math.sin(t * 2.2) + Math.exp(-t * .5) * (Math.random() - .5) * 1.3); } }
  const o = ring(d, [[150, 1.1, hard ? 1.6 : .9], [285, 1.3, 2.6], [560, 1.3, 2.0], [1080, 1.7, 1.5], [1740, 2.2, 1.3], [2750, 2.6, 1.1], [4400, 2.6, .8]], .5).slice(0, n); for (let i = 0; i < n; i++) o[i] *= Math.exp(-i / SR * 26) * Math.min(1, (n - i) / 400); level(o); for (let i = 0; i < n; i++) o[i] = Math.tanh(o[i] * 1.8); return level(o, .9);
}

/** Ribs of a kerb: metres from one to the next, and how many a second the loop holds at its own speed. */
const RIB = .95, RIBS = 24;
export class Sound {
  constructor() { this.on = true; this.quiet = false; }
  /** Works the loops out one by one while the menu is on screen; doing it all on the first tap would freeze the picture. */
  prepare() { const D = this.data ??= { pull: [], shut: [] }; const next = () => { if (this.more()) setTimeout(next, 40); }; next(); }
  /** Makes the next missing sound. False when there is nothing left to make. */
  more() {
    const D = this.data ??= { pull: [], shut: [] }; if (D.pull.length < REVS.length) { D.pull.push(engine(REVS[D.pull.length], true)); return true; } if (D.shut.length < REVS.length) { D.shut.push(engine(REVS[D.shut.length], false)); return true; }
    if (!D.noise) { const a = D.noise = new Float32Array(SR * 3); let b = 0; for (let i = 0; i < a.length; i++) { const w = Math.random() * 2 - 1; b = b * .82 + w * .18; a[i] = w * .45 + b; } return true; }
    if (!D.kerb) { // Eighty ribs of a kerb, no two alike: the knock of the tyre on each, and how the rattle after it dies away. Only their rhythm follows the speed; what the car makes of them is in the filters.
      const n = Math.round(SR * 80 / RIBS), a = new Float32Array(n), e = new Float32Array(n), w = SR / RIBS; for (let k = 0; k < 80; k++) { const at = (k + (Math.random() - .5) * .16) * w, p = .55 + Math.random() * .45; for (let i = 0; i < w * 1.6; i++) { const q = ((at | 0) + i + n) % n, t = i / w; if (t < .16) a[q] += p * Math.sin(t / .16 * Math.PI) * (t < .08 ? 1 : -.7) + p * (Math.random() - .5) * .9 * (1 - t / .16); e[q] = Math.max(e[q], p * Math.min(1, t / .05) * Math.exp(-t * 3.6)); } } level(a, .9); D.kerb = [a, e]; return true; }
    if (!D.room) { const n = SR * .5 | 0; D.room = [0, 1].map(() => { const a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * Math.exp(-i / n * 6.5) * (i < 900 ? 0 : 1); return a; }); return true; }
    if (!D.pops) { D.pops = [1, 1, 0, 0, 0].map(crack); return true; }
    return false;
  }
  /** Must run inside a tap. A phone whose sound will not start still gets its race, in silence. */
  start() { this.safe(() => this._start()); }
  safe(f) { if (this.dead) return; try { f(); } catch (e) { console.error(e); if (!this.near) this.drop(); else if ((this.bad = (this.bad || 0) + 1) > 20) this.drop(); } }
  drop() { this.dead = true; const c = this.ctx; this.ctx = null; try { c?.close()?.catch?.(() => {}); } catch { /* already gone */ } }
  _start() {
    if (this.ctx) { this.wake(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; while (this.more());
    const c = this.ctx = new C({ latencyHint: 'interactive' }), D = this.data, buf = (...d) => { const b = c.createBuffer(d.length, d[0].length, SR); d.forEach((x, i) => b.copyToChannel(x, i)); return b; }, gain = (v, to) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; };
    const lim = c.createDynamicsCompressor(); lim.threshold.value = -9; lim.knee.value = 6; lim.ratio.value = 16; lim.attack.value = .002; lim.release.value = .14; lim.connect(c.destination); this.out = gain(this.on ? .9 : 0, lim); this.world = gain(0, this.out); { const top = c.createDynamicsCompressor(); top.threshold.value = -4; top.knee.value = 4; top.ratio.value = 12; top.attack.value = .003; top.release.value = .16; top.connect(c.destination); this.show = gain(this.on ? 1 : 0, top); this.band = gain(1, this.show); this.quartet = null; this.sung = null; this.songs = {}; this.fx = null; }
    // Three layers. The bed is what never stops: engine, wind, the others. Whatever happens to the car lies over it, and the bed steps back for a blow. A blow does not go through the limiter of the bed, or it would come out no louder than the engine.
    this.bed = gain(BED * (this.bk || 1), this.world); this.feel = gain(.62, this.world); const roof = c.createDynamicsCompressor(); roof.threshold.value = -3; roof.knee.value = 2; roof.ratio.value = 20; roof.attack.value = .001; roof.release.value = .09; { const soft = c.createWaveShaper(), q = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const x = i / 512 - 1; q[i] = Math.abs(x) < .5 ? x : Math.sign(x) * (.5 + .24 * Math.tanh((Math.abs(x) - .5) / .24)); } soft.curve = q; roof.connect(soft); soft.connect(c.destination); } this.loud = gain(this.on ? 1 : 0, roof); this.hit = gain(0, this.loud); this.hall = gain(0, this.out);
    const pan = (p, to) => { if (!c.createStereoPanner) return to; const n = c.createStereoPanner(); n.pan.value = p; n.connect(to); return n; }, filter = (type, f, q, to) => { const n = c.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; n.connect(to); return n; };
    const loop = (b, to, g = 0, from = Math.random() * b.duration) => { const s = c.createBufferSource(), v = gain(g, to); s.buffer = b; s.loop = true; s.connect(v); s.start(0, from); return { s, v }; };
    // Own engine: right behind the driver's back, partly heard through the chassis.
    this.gate = gain(1, this.bed); this.popB = D.pops.map(d => buf(d)); this.eng = gain(0, this.gate); this.tone = filter('lowpass', 3000, .5, this.eng); { // The rasp of the exhaust: the same note driven hard, and only its middle kept.
      const k = c.createWaveShaper(), curve = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const x = i / 512 - 1; curve[i] = Math.tanh(x * 7 + .35) - Math.tanh(.35); } k.curve = curve; this.rasp = gain(0, this.eng); const mid = filter('bandpass', 1750, .55, this.rasp); k.connect(mid); this.tone.connect(k); } const chest = filter('lowshelf', 190, .7, this.tone); chest.gain.value = 4; const P = this.pullB = D.pull.map(d => buf(d)); this.pull = P.map(b => loop(b, chest, 0, 0)); this.shut = D.shut.map(d => loop(buf(d), chest, 0, 0));   // all from the same stroke, or two neighbours cancel each other out
    // Walls and stands answer the exhaust; open country does not.
    const room = c.createConvolver(); { // An echo must be made at the phone's own rate (often 48,000 a second), or the browser refuses it.
      const n = D.room[0].length, k = SR / c.sampleRate, m = Math.max(1, Math.floor((n - 1) / k)), b = c.createBuffer(2, m, c.sampleRate); D.room.forEach((x, i) => { const o = b.getChannelData(i); for (let j = 0; j < m; j++) { const q = j * k, a = q | 0; o[j] = x[a] + ((x[a + 1] ?? 0) - x[a]) * (q - a); } }); try { room.buffer = b; } catch { /* then without echo */ } } this.back = gain(0, room); room.connect(this.bed); this.eng.connect(this.back);
    this.whine = c.createOscillator(); this.whine.type = 'triangle'; this.whineG = gain(0, this.bed); this.whine.connect(this.whineG); this.whine.start(); this.turbo = c.createOscillator(); this.turbo.type = 'sine'; this.turboG = gain(0, this.bed); this.turbo.connect(this.turboG); this.turbo.start();
    const nb = this.noise = buf(D.noise), band = (type, f, q, p = 0, to = this.bed) => { const n = filter(type, f, q, pan(p, to)), l = loop(nb, n); l.f = n; return l; };
    this.wind = [band('bandpass', 420, .5, -.55), band('bandpass', 460, .5, .55)]; this.rush = band('highpass', 2600, .4); this.scrub = [band('bandpass', 620, 2.4, -.5, this.feel), band('bandpass', 660, 2.4, .5, this.feel)]; this.dirt = band('lowpass', 480, .7, 0, this.feel); this.stones = band('bandpass', 2900, .9, 0, this.feel); this.blow = band('bandpass', 3300, 1.1); this.hiss = band('bandpass', 2300, .45); { // Kerb: the ribs knock, front axle first and the rear a wheelbase later, on a car body that always answers with the same low notes. The loose noise of floor and plank comes in the same rhythm.
      const out = gain(0, this.feel), side = c.createStereoPanner?.(), to = side ? (side.connect(out), side) : out, drive = c.createWaveShaper(), cv = new Float32Array(513); for (let i = 0; i < 513; i++) cv[i] = Math.tanh((i / 256 - 1) * 2.2); drive.curve = cv; const dull = filter('lowpass', 1200, .5, to); drive.connect(dull); const sum = gain(1, drive), knock = c.createGain(), late = c.createDelay(.5), rear = gain(.8, knock); late.connect(rear);
      for (const [f, q, a] of [[74, 1.1, 2.2], [138, 1.3, 2.1], [265, 1.2, 2.0], [470, 1.1, 1.5], [880, 1.2, .75]]) knock.connect(filter('bandpass', f, q, gain(a, sum))); const at = Math.random() * 2, s = loop(buf(D.kerb[0]), knock, 1, at), e = loop(buf(D.kerb[1]), gain(1, c.createGain()), 1, at), rattle = gain(0, sum); s.s.connect(late); e.v.disconnect(); e.v.gain.value = .5; e.v.connect(rattle.gain); loop(nb, filter('bandpass', 720, .55, rattle), 1); this.kerb = { dull, g: out, s: s.s, e: e.s, late, side }; } this.hum = band('lowpass', 210, .6, 0, this.hall); this.hum.v.gain.value = .16; this.wetBus = gain(0, this.world); if (this.wetWanted) this.weather(); this.bottom = band('bandpass', 1900, 1.6, 0, this.feel); this.people();
    // The four nearest cars, each with its own place, distance and Doppler shift.
    this.near = Array.from({ length: 4 }, (_, i) => { const g = gain(0, this.bed), p = c.createStereoPanner?.(); let to = g; if (p) { p.connect(g); to = p; } const f = filter('lowpass', 1500, .5, to), l = loop(P[2], f, .8), h = loop(P[4], f, 0); return { g, p, f, l, h }; });
    this.out.gain.value = this.on ? .9 : 0;
  }
  /** One recording, unpacked. rate: a smaller one saves memory; the ear does not miss what is above it here. */
  load(n, rate) {
    const c = this.ctx; return fetch(new URL(`../snd/${n}.mp3`, import.meta.url)).then(r => { if (!r.ok) throw new Error(n + ' ' + r.status); return r.arrayBuffer(); }).then(b => new Promise((ok, no) => { let d = c; if (rate) try { const O = window.OfflineAudioContext || window.webkitOfflineAudioContext; d = new O(2, 1, rate); } catch { d = c; } const p = d.decodeAudioData(b, ok, no); p?.catch?.(no); }));
  }
  /** Fetches a piece before its scene, so that it starts on the beat. */
  ready(n) { if (!this.ctx || !this.on || this.tunes === false || !SONG[n]) return Promise.reject(new Error('no music')); return this.songs[n] ??= this.load(n, 32000).catch(e => { console.warn('music', n, String(e)); delete this.songs[n]; throw e; }); }
  /** Changes the music; the piece before it fades under. from: where to come in. null: silence. */
  score(n, { from, vol = 1, fade = .9 } = {}) { this.safe(() => this._score(n, from, vol, fade)); }
  _score(n, from, vol, fade) {
    const c = this.ctx; if (!c || !this.band) return; if (n && (!this.on || this.tunes === false)) n = null; const S = SONG[n], q = this.quartet; if (n === this.sung) { if (n && q && q.vol !== vol) { q.vol = vol; this.set(q.g.gain, S.vol * vol, .5); } return; } this.sung = n;
    if (q) { q.s.onended = null; q.g.gain.cancelScheduledValues(c.currentTime); this.set(q.g.gain, 0, fade / 3); try { q.s.stop(c.currentTime + fade * 1.6); } catch { /* has ended */ } this.quartet = null; } for (const k in this.songs) if (k !== n && !(n && k === 'garage')) delete this.songs[k]; if (!n) return;
    const t0 = c.currentTime; this.ready(n).then(b => this.safe(() => {
      if (this.sung !== n || this.ctx !== c) return; const s = c.createBufferSource(), g = c.createGain(), late = Math.max(0, c.currentTime - t0); s.buffer = b; let at = from ?? 0; if (S.loop) { s.loop = true; [s.loopStart, s.loopEnd] = S.loop; this.part = ((this.part ?? -1) + 1) % S.parts.length; at = S.parts[this.part]; } else at = Math.min(at + (late < 1.2 ? late : 0), (S.at ?? 99) - .03);
      g.gain.value = 0; g.gain.setTargetAtTime(S.vol * vol, c.currentTime, S.loop ? .5 : .02); s.connect(g); g.connect(this.band); s.start(0, Math.max(0, at)); this.quartet = { s, g, vol }; if (!S.loop) s.onended = () => { if (this.sung === n) { this.sung = null; this.quartet = null; this.score('garage', { vol: .7, fade: 2 }); } };
    })).catch(() => { if (this.sung === n) this.sung = null; this.deaf = (this.deaf || 0) + 1; if (this.deaf > 6) this.tunes = false; });
  }
  /** The orchestra steps back for a moment. */
  hush(k, time) { const g = this.band.gain, t = this.ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(k, t, .05); g.setTargetAtTime(1, t + time, .45); }
  /** One of the recorded sounds. False when it is not there yet. */
  play(k, vol = 1, rate = 1, pan = 0, to = this.show) {
    const c = this.ctx, b = this.fx, q = FX[k]; if (!c || !b || !q || !this.on) return false; const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g); if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(to); } else g.connect(to); s.start(0, Math.max(0, q[0] + this.skew - .004), q[1] + .03); return true;
  }
  tools() { if (this.fx || this.fxT) return; this.fxT = 1; const c = this.ctx; this.load('fx', 32000).then(b => { if (this.ctx !== c) return; const d = b.getChannelData(0); let i = 0; const m = b.sampleRate * .3; while (i < m && Math.abs(d[i]) < .25) i++; this.skew = i < m ? i / b.sampleRate - .1 : 0; this.fx = b; }).catch(e => { this.fxT = 0; console.warn('sound fx', String(e)); }); }
  /** The stands: a murmur that swells as the car goes by, and a cheer for what deserves one. Recorded people, not noise. */
  people() {
    const c = this.ctx; if (!c || this.folk) return; const F = this.folk = {}, get = n => this.load(n); this.tools();
    get('crowd').then(b => { if (this.ctx !== c) return; const lay = to => { const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner?.(); s.buffer = b; s.loop = true; s.loopStart = .1; s.loopEnd = 12.1; f.type = 'lowpass'; f.frequency.value = 900; g.gain.value = 0; s.connect(f); f.connect(g); if (p) { g.connect(p); p.connect(to); } else g.connect(to); s.start(0, .1 + Math.random() * 11); return { s, f, g, p }; }; F.stand = lay(this.world); F.far = lay(this.hall); F.far.f.frequency.value = 520; F.far.g.gain.value = .22; }).catch(e => console.warn('sound crowd', String(e)));
    get('cheer').then(b => { F.cheer = b; }).catch(e => console.warn('sound cheer', String(e)));
  }
  /** vol: 0 to 1. race: heard from the car, through the helmet; otherwise in the open. */
  cheer(vol = .6, race = true) { this.safe(() => { const b = this.folk?.cheer, c = this.ctx; if (!b || !c || !this.on || (race && this.quiet)) return; const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; s.playbackRate.value = .94 + Math.random() * .12; f.type = 'lowpass'; f.frequency.value = race ? 2600 : 9000; g.gain.value = vol; s.connect(f); f.connect(g); g.connect(race ? this.world : this.show); s.start(); }); }
  /** The bed steps back for a moment, so that a blow is heard as a blow. */
  duck(k, time) { const g = this.bed.gain, t = this.ctx.currentTime; g.cancelScheduledValues(t); const b = BED * (this.bk || 1); g.setTargetAtTime(b * (1 - k), t, .006); g.setTargetAtTime(b, t + time, .16); }
  /** Real recordings, fetched only when a wet race is coming: rain in the air, drops on the helmet, drumming on the bodywork, the roar of water under the tyres, and thunder. */
  weather() {
    this.wetWanted = true; const c = this.ctx; if (!c || this.wetOn) return; this.wetOn = true; const mine = this.wet = {}, claps = this.claps = [];
    const get = n => this.load(n);
    // Each loop has a fifth of a second to spare at both ends, so the seam is never heard whatever the decoder adds.
    const lay = (n, len) => get(n).then(b => { if (this.ctx !== c || this.wet !== mine) return; const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; s.loop = true; s.loopStart = .1; s.loopEnd = .1 + len; f.type = 'lowpass'; f.frequency.value = 16000; g.gain.value = 0; s.connect(f); f.connect(g); g.connect(this.wetBus); s.start(0, .1 + Math.random() * len); this.wet[n] = { s, f, g }; }).catch(e => console.warn('sound', n, String(e)));
    lay('rain', 18); lay('shell', 22); lay('roof', 8); lay('wash', 14); for (const n of [1, 2, 3]) get('thunder' + n).then(b => claps.push(b)).catch(() => {});
  }
  /** The rain recordings are large: a dry race gives their memory back. */
  dryUp() { this.wetWanted = false; if (!this.wetOn) return; for (const q of Object.values(this.wet || {})) { try { q.s.stop(); } catch { /* has ended */ } q.g.disconnect(); } this.wet = null; this.claps = []; this.wetOn = false; }
  /** near: 0 far away, a long low roll; 1 right overhead, a crack that shakes the seat. */
  thunder(near) { this.safe(() => { const b = this.claps?.length && this.claps[Math.random() * this.claps.length | 0]; if (!b || !this.ctx || !this.on) return; const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; s.playbackRate.value = .82 + Math.random() * .25; f.type = 'lowpass'; f.frequency.value = 260 + 7000 * near * near; g.gain.value = .35 + near * .95; s.connect(f); f.connect(g); g.connect(this.world); s.start(); }); }
  wake() { this.ctx.resume()?.catch?.(() => {}); }
  shot(freq, dur, vol, type = 'square', to = freq, bus = this.out) { if (!this.ctx || !this.on) return; const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .003); g.gain.exponentialRampToValueAtTime(.0006, t + dur); o.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + .02); }
  burst(freq, dur, vol, type = 'lowpass', q = .7, bus = this.world) { if (!this.ctx || !this.on) return; const c = this.ctx, t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur); s.connect(f); f.connect(g); g.connect(bus); s.start(t, Math.random() * 2.5); s.stop(t + dur + .02); }
  event(e, power = 1) { this.safe(() => this._event(e, power)); }
  _event(e, power) {
    if (!this.ctx || this.quiet) return; const W = this.world;
    // A gear change is a hole in the note, not a noise on top of it. Up: the spark is cut for some thirty thousandths of a second and comes back with a crack. Down: a breath, then the revs are thrown up to meet the lower gear.
    if (e === 'up') { this.hole([[.005, .10], [.030, .13], [.040, 1.22], [.150, 1]]); this.pop(.028, .55 + .60 * (this.wasT || 0), 1); this.burst(2900, .010, .20, 'bandpass', 1.6, this.feel); }
    else if (e === 'down') { this.hole([[.006, .30], [.020, .36], [.052, 1.55], [.20, 1]]); this.blip = this.ctx.currentTime + .018; if (this.revs > 7600) { this.pop(.050 + Math.random() * .03, .42 + Math.random() * .30, 0); if (Math.random() < .55) this.pop(.11 + Math.random() * .07, .22 + Math.random() * .34, 0); } this.burst(2500, .010, .16, 'bandpass', 1.6, this.feel); }
    else if (e === 'press') { this.burst(3100, .016, .9, 'bandpass', 2.2); this.shot(420, .030, .22, 'triangle', 180, W); setTimeout(() => this.burst(2200, .014, .5, 'bandpass', 2.2), 95); }
    else if (e === 'refuse') { this.duck(.3, .08); this.shot(620, .09, .42, 'square', 520, this.hit); this.burst(1800, .03, 1.0, 'bandpass', 2, this.hit); }
    else if (e === 'crash') { const now = this.ctx.currentTime, soon = now - (this.crashT ?? -9) < .25; if (soon && power <= (this.crashP || 0) + .25) return; this.crashT = now; this.crashP = power; // A thud in the chest, carbon tearing, and the pieces that fly off.
      const H = this.hit, k = Math.min(1, .3 + power), later = (ms, f) => setTimeout(() => this.safe(f), ms); this.duck(.55 + .35 * k, .22 + .4 * k); this.shot(118, .34, .8 * k, 'triangle', 27, H); this.shot(61, .5, .5 * k, 'sine', 24, H); this.burst(620, .30 + .3 * k, 1.3 * k, 'lowpass', .8, H); this.burst(1150, .30, 3.4 * k, 'bandpass', .8, H); this.burst(2300, .20, 2.2 * k, 'bandpass', .8, H); this.burst(3900, .09, 1.1 * k, 'bandpass', 1, H);
      for (let i = 0; i < 3 + 9 * k; i++) later(30 + i * i * 5 + Math.random() * 50, () => this.burst(1300 + Math.random() * 3600, .03 + Math.random() * .06, (.25 + Math.random() * .75) * k, 'bandpass', 2.2, H)); if (k > .6) later(90, () => this.burst(1250, .9, .75 * k, 'bandpass', 1.3, H)); }
    else if (e === 'rub') { this.duck(.4, .12); this.burst(560, .20, 1.3, 'lowpass', .8, this.hit); this.burst(1500, .14, 1.0, 'bandpass', 1.1, this.hit); this.shot(112, .13, .6, 'triangle', 55, this.hit); }
    else if (e === 'damage') { this.burst(2400, .06, 1.1, 'bandpass', 1.2, this.hit); setTimeout(() => this.safe(() => this.burst(3300, .16, .7, 'bandpass', 1.6, this.hit)), 60); }
    else if (e === 'pass') { this.duck(.32, .26); this.shot(740, .14, .46, 'triangle', 740, this.hit); setTimeout(() => this.safe(() => this.shot(1108, .34, .46, 'triangle', 1108, this.hit)), 85); }
    else if (e === 'flap') { this.duck(.25, .14); this.burst(1500, .06, 1.6, 'bandpass', 1.3, this.hit); this.shot(190, .05, .3, 'triangle', 90, this.hit); this.burst(1300, .6, .55, 'bandpass', .7, this.hit); }
    else if (e === 'shut') { this.duck(.2, .08); this.burst(1100, .045, .9, 'bandpass', 1.2, this.hit); this.shot(150, .07, .3, 'triangle', 60, this.hit); }
    else if (e === 'boost') { this.duck(.28, .24); this.shot(420, .46, .50, 'triangle', 1500, this.hit); this.burst(2200, .06, .8, 'bandpass', 1.5, this.hit); }
    else if (e === 'light') { this.duck(.25, .14); this.shot(560, .22, .44, 'sine', 560, this.hit); } else if (e === 'go') { this.duck(.25, .2); this.shot(1120, .55, .34, 'sine', 1120, this.hit); } else if (e === 'drs') { this.duck(.2, .16); this.shot(1480, .08, .16, 'sine', 1480, this.hit); setTimeout(() => this.safe(() => this.shot(1480, .10, .16, 'sine', 1480, this.hit)), 110); }
    else if (e === 'radio') { this.duck(.35, .34); this.burst(2100, .22, .55, 'bandpass', 2.2, this.hit); this.shot(1750, .08, .34, 'sine', 1750, this.hit); setTimeout(() => this.safe(() => this.shot(2350, .12, .34, 'sine', 2350, this.hit)), 75); }
    else if (e === 'rewind') { this.burst(900, .9, .5, 'bandpass', 2.5, this.out); this.shot(240, .9, .09, 'sawtooth', 1500); }
    else if (e === 'lap') { this.duck(.2, .22); this.shot(930, .12, .26, 'sine', 930, this.hit); setTimeout(() => this.safe(() => this.shot(1395, .24, .26, 'sine', 1395, this.hit)), 105); } else if (e === 'flag') [0, 130, 260].forEach((d, i) => setTimeout(() => this.shot([930, 1240, 1860][i], .4, .09, 'sine'), d));
  }
  /** Small sounds of the menus: a switch on a carbon panel, not a beep. */
  /** The sounds of the garage and of the scenes between races. They play while the race itself is silent. */
  stage(k) { this.safe(() => this._stage(k)); }
  _stage(k) {
    if (k === 'tick' || k === 'back' || k === 'go') { this._ui(k); return; } if (!this.ctx) { this._ui('go'); if (!this.ctx) return; } this.wake();
    if (k === 'cheer') { this.cheer(1, false); return; } if (k === 'chip') { this.note = ((this.note ?? -1) + 1) % 4; this.play(k, .85 + this.note * .1, [1, 1.4983, 2, 2.2449][this.note]); return; } if (k === 'lamp') { this.lampN = ((this.lampN ?? -1) + 1) % 5; this.play(k, .7 + this.lampN * .09, [.89, .94, 1, .92, .84][this.lampN], [-.6, .6, -.3, .3, 0][this.lampN]); return; }
    if (k === 'fire') this.hush(.25, 2.1); else if (k === 'done') this.hush(.5, .9); this.play(k, { bolt: .9, fly: .8, coin: .9 }[k] || 1, k === 'bolt' || k === 'off' ? .97 + Math.random() * .06 : 1);
  }
  ui(k) { this.safe(() => this._ui(k)); }
  _ui(k) { if (!this.ctx) { if (this.started) return; this.started = 1; this.start(); if (!this.ctx) return; } this.wake(); if (this.play(k === 'tick' || k === 'back' ? k : 'go', k === 'tick' ? .9 : k === 'back' ? 1 : .8, .98 + Math.random() * .04)) return; if (k === 'tick') { this.burst(3800, .018, .22, 'bandpass', 2.5, this.out); this.shot(1900, .012, .05, 'square', 1200); } else if (k === 'back') { this.burst(1500, .03, .28, 'bandpass', 2, this.out); this.shot(240, .05, .12, 'triangle', 120); } else { this.burst(2300, .03, .34, 'bandpass', 1.6, this.out); this.shot(190, .07, .2, 'triangle', 80); } }
  set(p, v, k = .03) { p.setTargetAtTime(v, this.ctx.currentTime, k); }
  /** The menus: the race falls silent and the garage is heard, a hum, people outside, somebody at work behind the wall. where: 'home', 'season', or 'cine' for a scene, which asks for its own music. */
  menu(where) {
    if (!this.ctx) return; this.safe(() => { const on = where !== 'cine'; if (this.wv !== 0) { this.wv = 0; this.set(this.world.gain, 0, .12); this.set(this.hit.gain, 0, .05); } const h = on ? 1 : .35; if (this.hv !== h) { this.hv = h; this.set(this.hall.gain, h * .5, .6); } if (on && !this.dark) this._score('garage', undefined, where === 'season' ? 1 : .72, 1.4);
      const t = this.ctx.currentTime; if (on && t > (this.toolT ??= t + 7)) { this.toolT = t + 9 + Math.random() * 16; this.play('work' + (1 + Math.random() * 3 | 0), 1, .9 + Math.random() * .2, Math.random() * 1.4 - .7); } });
  }
  /** heard: the nearest cars { rpm, d, pan, ahead, closing, on }. vol: 0 silent, 1 driving. */
  update(car, heard, vol, o) { this.safe(() => this._update(car, heard, vol, o)); }
  _update(car, heard, vol, { echo = 0, water = 0, mist = 0, crowd = 0, side = 0 } = {}) {
    if (!this.ctx) return; const S = ((p, x, k) => { if (Number.isFinite(x)) this.set(p, x, k); }), v = car.speed, rpm = car.rpm, W = this.quiet ? 0 : vol; if (this.wv !== W) { this.wv = W; S(this.world.gain, W, .08); S(this.hit.gain, W, .04); if (this.hv) { this.hv = 0; S(this.hall.gain, 0, .2); } if (W) this._score(null, 0, 1, 1.5); } if (!W) return;
    this.revs = rpm; const cut = car.limiter ? .3 : 1, bark = this.blip ? Math.exp(-Math.max(0, this.ctx.currentTime - this.blip) / .075) : 0, t = Math.max(car.thr * (1 - (car.tcCut || 0) * .55) * cut, bark * .72), r = rpm / 12000;
    for (let i = 0; i < REVS.length; i++) { const x = Math.abs(rpm - REVS[i]) / 1800, near = (i === 0 && rpm < REVS[0]) || (i === REVS.length - 1 && rpm > REVS[i]) ? 1 : Math.max(0, 1 - x), g = near ** .72, rate = rpm / REVS[i]; for (const [L, a] of [[this.pull[i], .06 + t * .94], [this.shut[i], .16 + (1 - t) * .55]]) { S(L.v.gain, g * a, .014); S(L.s.playbackRate, rate, .008); } }
    S(this.tone.frequency, 700 + t * 4600 + rpm * .16, .018); S(this.eng.gain, (.17 + t * .30 + r * .05) * .56, .02); S(this.rasp.gain, .05 + t * (.10 + r * .16), .03); S(this.back.gain, .10 + echo * .85, .1);
    if (car.thr < .06 && rpm > 8600 && car.gear > 1 && v > 20 && Math.random() < .05) this.pop(Math.random() * .015, .10 + Math.random() * .30, 0);
    const back = car.brk > .1 && v > 12; S(this.whine.frequency, (car.boosting ? 1500 : 900) + rpm * (back ? .24 : .30), car.boosting ? .12 : .02); S(this.whineG.gain, (car.boosting ? .030 : 0) + (back ? .012 + .020 * Math.min(1, v / 70) : 0) + t * .002, .05); S(this.turbo.frequency, 2600 + r * 3300 + t * 900, .10); S(this.turboG.gain, .0015 + t * .0045, .08); S(this.blow.v.gain, Math.max(0, (this.wasT || 0) - t) * .5 + (1 - car.thr) * Math.max(0, r - .6) * .05, .05); this.wasT = (this.wasT || 0) * .9 + t * .1;
    // Air: louder on the side the car is sliding toward, and it drops away when tucked in behind another car.
    const a = (v / 92) ** 2 * (1 - (car.draft || 0) * .45), gust = 1 + Math.sin((this.gt = (this.gt || 0) + .021)) * .10 + Math.sin(this.gt * 2.7) * .07, lean = Math.max(-.35, Math.min(.35, (car.r || 0) * .5)); this.wind.forEach((w, i) => { S(w.v.gain, a * .44 * gust * (1 + (i ? lean : -lean))); S(w.f.frequency, 240 + v * 7.5); }); S(this.rush.v.gain, a * (.05 + (car.drs ? .05 : 0)), .06); { const f = this.folk?.stand; if (f) { S(f.g.gain, Math.min(1, crowd) * .5 / (1 + v / 70), .15); S(f.f.frequency, 700 + 2600 * Math.min(1, crowd), .2); if (f.p) S(f.p.pan, Math.max(-.7, Math.min(.7, side)), .2); } }
    // Slicks do not squeal, they tear: a growl when the front pushes wide, a rasp when the back steps out.
    const dry = 1 - water * .75, pl = Math.min(1, (car.plough || 0)), sl = Math.min(1, (car.slide || 0)), base = Math.max(0, Math.min(1, ((car.squeal || 0) - .78) / 1.5)) * .5, fast = Math.min(1, v / 14), turn = car.steer > 0 ? 1 : 0; this.scrub.forEach((q, i) => { S(q.v.gain, fast * dry * (Math.max(pl * 1.25, base) * (i === turn ? .95 : .5) + sl * .95)); S(q.f.frequency, 420 + pl * 160 + sl * 620 + v * 2.2); });
    let g = 0; for (const w of car.wheels) { if (w.surf > 1) g = Math.max(g, w.surf === 3 ? 1 : .55); } S(this.dirt.v.gain, g * Math.min(1, v / 18) * 1.7); S(this.stones.v.gain, (g > .8 ? 1 : 0) * Math.min(1, v / 25) * .5 * (.6 + Math.random() * .8), .02); { const K = this.kerb, on = i => car.wheels[i]?.surf === 1 ? 1 : 0, l = on(0) + on(2), r = on(1) + on(3), many = l + r; if (many) this.kerbT = this.ctx.currentTime; const held = many || this.ctx.currentTime - (this.kerbT ?? -9) < .07; if (many) S(K.g.gain, (.46 + .10 * many) * Math.min(1, .35 + v / 70), .012); else if (!held) S(K.g.gain, 0, .045); const f = Math.max(.12, v / RIB / RIBS); S(K.s.playbackRate, f, .02); S(K.e.playbackRate, f, .02); S(K.dull.frequency, 1700 - 13 * Math.min(90, v), .05); S(K.late.delayTime, Math.min(.45, 3.6 / Math.max(8, v)), .05); if (K.side && many) S(K.side.pan, (r - l) / many * .4, .03); } S(this.bottom.v.gain, Math.min(.5, (car.scrape || 0) * .6), .02); S(this.hiss.v.gain, water * Math.min(1, v / 60) * .10);
    if (this.wet) { S(this.wetBus.gain, water ? 1 : 0, .2); if (water) { const W = this.wet, w = .45 + .55 * water, sp = Math.min(1, v / 75), L = (n, g, hz, rate = 1) => { const q = W[n]; if (!q) return; S(q.g.gain, g, .12); S(q.f.frequency, hz, .15); S(q.s.playbackRate, rate, .2); };
      // Standing on the grid it is the rain that is heard; at speed the water under and around the car drowns it, and tucked in behind another car it hammers on the visor.
      L('rain', w * (.62 - .30 * sp) * gust, 9000 + 5000 * water); L('shell', w * (.85 + .5 * sp + mist * 1.4), 7000 + 6000 * sp, 1 + sp * .22); L('roof', w * (.46 + .12 * sp), 3800, .94 + sp * .1); L('wash', w * (sp ** 1.4 * .95 + mist * .5), 700 + 5200 * sp, .8 + sp * .5); } }
    { const B = this.beside ||= new Map(); for (const h of heard) { if (h.id == null) continue; const was = B.get(h.id); if (was * h.ahead < 0 && h.d < 9 && Math.abs(h.rel) > 2.5) this.whoosh(h.pan, Math.min(1, .25 + Math.abs(h.rel) / 16) * Math.min(1, v / 45) * (1.25 - h.d / 12)); B.set(h.id, h.ahead || was); } }
    this.near.forEach((n, i) => { const h = heard[i]; if (!h || h.d > 220) { S(n.g.gain, 0, .1); return; } const dop = 343 / (343 - Math.max(-120, Math.min(120, h.closing))), rate = Math.min(3, dop * h.rpm / REVS[2]), hi = Math.max(0, Math.min(1, (h.rpm - 8000) / 3500)), beam = .72 + .28 * h.ahead; S(n.l.s.playbackRate, rate, .03); S(n.h.s.playbackRate, dop * h.rpm / REVS[4], .03); S(n.l.v.gain, (1 - hi) * .9 * h.on, .05); S(n.h.v.gain, (.15 + hi * .8) * h.on, .05); S(n.f.frequency, 500 + 5200 * Math.exp(-h.d / 45) * beam, .05); S(n.g.gain, .85 * beam / (1 + (h.d / 9) ** 1.5), .05); if (n.p) S(n.p.pan, Math.max(-.92, Math.min(.92, h.pan)), .05); });
  }
  /** Shapes the engine's own loudness to the thousandth of a second, whatever the picture rate: [seconds from now, gain] pairs. */
  hole(L) { const t = this.ctx.currentTime, g = this.gate.gain; try { g.cancelScheduledValues(t); g.setValueAtTime(1, t); for (const [d, v] of L) g.linearRampToValueAtTime(v, t + d); } catch { g.value = 1; } }
  /** A crack from the exhaust, so many seconds from now. */
  pop(after, vol, hard) { const c = this.ctx, B = this.popB; if (!B || !this.on) return; const s = c.createBufferSource(), g = c.createGain(); s.buffer = B[hard ? Math.random() * 2 | 0 : 2 + (Math.random() * 3 | 0)]; s.playbackRate.value = .88 + Math.random() * .26; g.gain.value = vol; s.connect(g); g.connect(this.bed); g.connect(this.back); s.start(c.currentTime + after); }
  /** The slap of air when a car goes by, on the side where it goes by. */
  whoosh(pan, k) {
    if (!this.ctx || !this.on) return; const c = this.ctx, t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner?.(); s.buffer = this.noise; f.type = 'bandpass'; f.Q.value = .75; f.frequency.setValueAtTime(620, t); f.frequency.exponentialRampToValueAtTime(1500, t + .10); f.frequency.exponentialRampToValueAtTime(420, t + .52);
    g.gain.setValueAtTime(.0008, t); g.gain.exponentialRampToValueAtTime(1.9 * k + .001, t + .10); g.gain.exponentialRampToValueAtTime(.0008, t + .55); s.connect(f); f.connect(g); if (p) { p.pan.value = Math.max(-.85, Math.min(.85, pan)); g.connect(p); p.connect(this.world); } else g.connect(this.world); s.start(t, Math.random() * 2); s.stop(t + .6);
  }
  /** How loud the bed is: the player's choice. */
  engine(k) { this.bk = { low: .55, high: 1.55 }[k] || 1; if (this.ctx) this.safe(() => this.set(this.bed.gain, BED * this.bk, .1)); }
  mute(m) { this.on = !m; if (this.ctx) this.safe(() => { this.set(this.out.gain, m ? 0 : .9); this.set(this.loud.gain, m ? 0 : 1); this.set(this.show.gain, m ? 0 : 1); }); }
  /** Whether the orchestra plays. */
  music(on) { this.tunes = on; if (!on) this.score(null); }
  sleep(s) { if (this.ctx) this.safe(() => { (s ? this.ctx.suspend() : this.ctx.resume())?.catch?.(() => {}); }); }
}
