// Racing with friends. One of them opens the garage and passes on a code; everybody drives a real car on their own device, and the one who opened the garage moves the rest of the field, keeps the clock and writes the result.
import { Room, Visit, newCode, readCode } from './link.js';
import { Bay, BAYS } from './bay.js';
import { CIRCUITS, ALL, SKY, CALENDARS, create } from './season.js';
import { LIVERIES, SEATS, SEAT, TEAMS, POINTS, wearing, cast, local, seatOf, seatsOf } from './field.js';
import { TYRES } from './car.js';
import { LEVELS } from './race.js';
import { tr, many, laps, low, place, LANG } from './lang.js';
import { $, el, text, dotColour, outline } from './ui.js';
import { WEB } from './app.js';

/** Friends can only meet at the game's own address. */
export const TOGETHER = WEB && typeof RTCPeerConnection === 'function' && !!globalThis.crypto?.subtle;
const V = 2, KINDS = ['race', 'cup4', 'cup8', 'cup23'], PACE = ['none', 'medium', 'hard', 'expert', 'champion'], LAPS = ['3', '5', '8', '12'], SKIES = ['dry', 'cloud', 'turns', 'drizzle', 'rain', 'storm', 'dries'], TYRE = ['soft', 'medium', 'hard'];
/** From the moment the grid is shown to the first lamp, and how long nobody hears from a car before it drives itself. */
const SHOW = 6, SILENT = 2500, LATE = 150, GONE = 45000;
const mix = L => { const a = [...L]; for (let i = a.length; i-- > 1;) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; }, num = (v, a, b, d = a) => Number.isFinite(+v) ? Math.max(a, Math.min(b, +v)) : d, one = (v, L, d = L[0]) => L.includes(v) ? v : d;
/** A name as it may be shown to others: short, on one line, nothing hidden in it. */
export const clean = s => Array.from(String(s ?? '').normalize('NFC').replace(/[\p{C}\p{Zl}\p{Zp}\u200b-\u200f\u2028-\u202e\u2066-\u2069]/gu, '').replace(/\s+/g, ' ').trim()).slice(0, 12).join('').trim();
const icon = d => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'ic'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', d); s.append(p); return s; }, TICK = 'M5.500 12.500l4.300 4.300L18.500 8';

export class Mates {
  /** c, what the game lends: store, ui, sound, input, garage, launch(o), home(), stop(), free(), me(), race(), adopt(prog, lat, v, end), over(rows), buzz(p). */
  constructor(c) {
    this.c = c; const q = c.store.get('mates', {}) || {}, id = [...crypto.getRandomValues(new Uint8Array(6))].map(b => b.toString(16).padStart(2, '0')).join(''); this.me = { id: /^[0-9a-f]{12}$/.test(q.id) ? q.id : id, name: clean(q.name), team: num(q.team, 0, 9, 0) | 0, tyre: one(q.tyre, TYRE, 'medium'), ready: false, up: 0, quit: 0 };
    this.set = { kind: 'race', track: 'southlake', sky: 'dry', laps: '3', pace: 'medium', ...(c.store.get('matesset', null) || {}) }; this.room = null; this.off = 0; this.ran = 0; setInterval(() => this.beat(), 250);
  }
  save() { const { id, name, team, tyre } = this.me; this.c.store.set('mates', { id, name, team, tyre }); this.c.store.set('matesset', this.set); }
  /** The garage this device was in a moment ago, if there is one to go back to. */
  get last() { const q = this.c.store.get('room', null); return q && readCode(q.code) && Date.now() - q.t < (q.cup ? 6048e5 : 108e5) ? q : null; }
  note() { if (!this.code) return; this.c.store.set('room', { code: this.code, host: this.host, t: Date.now(), cup: this.host ? this.cup : !!this.room?.cup, seats: this.host ? Object.fromEntries(this.seats) : null }); }
  get on() { return !!this.net; }

  /* ---------- opening, joining, leaving ---------- */
  open(back = null) {
    this.leave(true); this.host = true; this.code = back ? readCode(back.code) : newCode(); this.cup = back?.cup || null; this.seats = new Map(Object.entries(back?.seats || {})); this.folk = new Map(); this.run = null; this.off = 0; Object.assign(this.me, { k: 0, ready: false, up: 0, quit: 0 }); this.sit(this.me, 'me');
    this.net = new Room(this.code, { came: w => this.came(w), lost: w => this.lost(w), now: (w, a) => this.told(w, a), say: (w, m) => { try { this.heard(w, m); } catch (e) { console.error(e); } } }, BAYS - 1); this.note(); this.publish(); this.show();
  }
  join(t) {
    const code = readCode(t); if (!code) { this.c.ui.toast(tr('That is not a whole code. It has eight letters and numbers.')); return; } this.leave(true); this.host = false; this.code = code; this.room = null; this.sync = []; this.asked = Date.now(); Object.assign(this.me, { k: null, ready: false, up: 0, quit: 0 });
    this.net = new Visit(code, this.me.id, { live: () => { this.hello(); for (let i = 0; i < 6; i++) setTimeout(() => this.ping(), i * 180); this.paint(); }, lost: () => { this.paint(); }, now: a => this.field(a), say: m => { try { this.news(m); } catch (e) { console.error(e); } } }); this.show();
  }
  leave(quiet) { if (this.net) { if (this.host) for (const w of this.folk.keys()) this.net.to(w)?.say({ e: 'bye' }); else this.net.say({ e: 'bye' }); const n = this.net; setTimeout(() => n.end(), 400); } this.net = null; this.room = null; this.run = null; this.ran = 0; this.live = false; this.mine = null; cast(); this.c.crowned(); this.shut(); if (!quiet) this.c.store.set('room', null); }
  /** Lets the picture of the garages go, before a circuit needs the room. */
  shut() { this.bay?.free(); this.bay = null; }

  /* ---------- the one who opened the garage ---------- */
  came(w) { this.net.to(w)?.say({ e: 'who' }); }
  lost(w) { const f = this.folk.get(w); if (!f) return; f.here = false; f.ready = false; f.gone = Date.now(); this.publish(); }
  /** Finds a car in the team somebody would like to drive for, or anywhere else. */
  sit(f, w) {
    const taken = new Set(this.everybody().filter(q => q !== f).map(q => q.seat)), own = this.cup && this.seats.get(w), free = L => L.find(s => !taken.has(s)); if (own != null && !taken.has(own)) f.seat = own; else f.seat = free(seatsOf(f.team)) ?? (f.seat != null && !taken.has(f.seat) ? f.seat : free(mix(TEAMS.keys()).flatMap(seatsOf))); f.team = SEATS[f.seat].team; this.seats.set(w, f.seat);
  }
  everybody() { return this.host ? [this.me, ...this.folk.values()] : []; }
  heard(w, m) {
    let f = this.folk.get(w); if (m.e === 'time') { this.net.to(w)?.say({ e: 'time', a: +m.a, b: this.mono() }); return; } if (m.e === 'hit') { if (f && m.id === this.run?.id) this.struck(f.seat, m, w); return; } if (m.e === 'bye') { if (f) { this.folk.delete(w); if (!this.cup) this.seats.delete(w); this.c.ui.toast(tr`${f.name} has left`, 2600); this.publish(); } return; } if (m.e !== 'me') return;
    if (m.v !== V) { this.net.to(w)?.say({ e: 'old', v: V }); return; } if (!f) { if (this.banned?.has(w)) { this.net.to(w)?.say({ e: 'bye' }); return; } if (this.folk.size >= BAYS - 1) { this.net.to(w)?.say({ e: 'full' }); return; } const used = new Set([0, ...[...this.folk.values()].map(q => q.k)]); let k = 1; while (used.has(k)) k++; f = { k, w, team: num(m.team, 0, 9) | 0 }; this.folk.set(w, f); f.name = clean(m.name) || tr('Friend'); this.sit(f, w); this.c.sound.ui('go'); this.c.buzz(30); if (this.c.ui.view !== 'room') this.c.ui.toast(tr`${f.name} is here`, 2600); }
    const was = JSON.stringify([f.name, f.seat, f.paint, f.tyre, f.ready, f.here, f.up, f.quit]), names = new Set(this.everybody().filter(q => q !== f).map(q => q.name)); let n = clean(m.name) || tr('Friend'); for (let i = 2; names.has(n); i++) n = `${Array.from(clean(m.name) || tr('Friend')).slice(0, 10).join('')} ${i}`; f.name = n; f.tyre = one(m.tyre, TYRE, 'medium'); f.paint = num(m.paint, 0, 9, 0) | 0; f.ready = !!m.ready && !this.busy; f.here = true; f.up = +m.up || 0; f.quit = +m.quit || 0; f.seen = Date.now();
    const t = num(m.team, 0, 9) | 0; if (t !== f.wish) { f.wish = t; if (t !== f.team && !this.locked) { const free = seatsOf(t).find(s => !this.everybody().some(q => q.seat === s)); if (free != null) { f.team = t; f.seat = free; this.seats.set(w, free); } } }
    if (m.facts && this.run && m.facts[0] === this.run.id) this.fact(f.seat, m.facts.slice(1)); if (JSON.stringify([f.name, f.seat, f.paint, f.tyre, f.ready, f.here, f.up, f.quit]) !== was) this.publish();
  }
  /** Teams stay as they are while a race runs and once a championship has begun. */
  get locked() { return this.busy || !!this.cup?.results.length; } get busy() { return !!this.run && this.run.phase !== 'end'; }
  /** What everybody has to know, sent whole each time, so nobody can miss a step. */
  state() { const R = this.run; return { e: 'room', v: V, set: this.set, cup: this.cup, who: this.everybody().map(f => ({ k: f.k, name: f.name, seat: f.seat, paint: this.dye(f), tyre: f.tyre || 'medium', ready: f.ready ? 1 : 0, here: f === this.me || f.here ? 1 : 0 })), run: R && { id: R.id, phase: R.phase, t0: R.t0, go: R.go, o: R.o, rows: R.rows, best: R.best } }; }
  /** Which of the ten liveries somebody brings along. It only shows on a car of the first team. */
  dye(f) { return f === this.me ? wearing() : f.paint || 0; }
  publish() { if (!this.host || !this.net) return; const s = this.state(); this.sent = Date.now(); this.take(JSON.parse(JSON.stringify(s)), 0); for (const [w, f] of this.folk) this.net.to(w)?.say({ ...s, you: f.k }); }
  /** Another setting for the race. */
  choose(q) {
    const [k, v] = q.split('='); if (k === 'team') { if (this.mayTeam(+v)) { this.me.team = +v; if (this.host) { this.me.seat = seatsOf(+v).find(s => !this.everybody().some(f => f !== this.me && f.seat === s)); this.seats.set('me', this.me.seat); } } } else if (k === 'paint') this.c.wear(+v); else if (k === 'tyre') this.me.tyre = one(v, TYRE, 'medium'); else if (k === 'kick') { const f = [...this.folk.values()].find(f => f.k === +v); if (f) { (this.banned ??= new Set()).add(f.w); this.net.to(f.w)?.say({ e: 'bye' }); this.folk.delete(f.w); } }
    else if (this.host && !this.busy) { if (k === 'kind' && this.cup) { if (v === 'end' || v !== this.set.kind) this.cup = null; } if (v !== 'end') this.set[k] = v; for (const f of this.everybody()) f.ready = false; }
    this.save(); if (this.host) { this.note(); this.publish(); } else this.hello(); this.paint();
  }
  mayTeam(t) { if (!this.room || this.room.locked) return false; const mine = this.mine?.seat, used = new Set(this.room.who.map(f => f.seat)); return seatsOf(t).some(s => s === mine || !used.has(s)); }
  /** Lines everybody up and sends them on their way. */
  start() {
    if (!this.host || this.busy) return; const A = this.everybody().filter(f => f === this.me || (f.here && f.ready)); let S = this.set; if (S.kind !== 'race' && !this.cup) { const list = S.kind === 'cup4' ? CALENDARS.full.filter((q => k => q.has(k))(new Set(mix(CALENDARS.short).slice(0, 4)))) : S.kind === 'cup8' ? CALENDARS.short : CALENDARS.full, y = create({ level: 'medium', laps: +S.laps, list }); this.cup = { rounds: y.rounds, sky: y.sky, results: [], laps: +S.laps, pace: S.pace }; }
    const C = this.cup, n = C?.results.length || 0; if (C && n >= C.rounds.length) return; const pace = C ? C.pace : S.pace, alone = pace === 'none', humans = mix(A.map(f => f.seat)), rest = alone ? [] : SEATS.map((d, i) => [i, d.pace + (Math.random() - .5) * .35]).filter(q => !humans.includes(q[0])).sort((a, b) => b[1] - a[1]).map(q => q[0]);
    const at = alone ? 0 : Math.min(9, 20 - humans.length), order = [...rest.slice(0, at), ...humans, ...rest.slice(at)];
    this.run = { id: Date.now() % 1e9 | 0, phase: 'load', t0: null, go: +(5.6 + Math.random() * 1.6).toFixed(2), facts: {}, from: Date.now(), o: { track: C ? C.rounds[n] : S.track, sky: C ? C.sky[n] : S.sky, laps: C ? C.laps : +S.laps, pace, order, round: C ? n + 1 : 0, of: C ? C.rounds.length : 0, men: Object.fromEntries(A.map(f => [f.seat, [f.name, f.tyre || 'medium', this.dye(f)]])) } }; this.me.up = 0; this.me.quit = 0; this.publish();
  }
  /** The race is over for this device: everybody else is told the result. rows: as race.result() gives them. */
  settle() {
    const R = this.run, race = this.c.race(), me = this.c.me(); if (!R || R.phase !== 'go' || !race) return; const rows = race.result({ me: true, prog: 1e6, finT: me.finT || race.clock, finLaps: me.finT ? me.finLaps : Math.max(0, Math.floor(me.prog / race.T.length)), best: me.best }), C = this.cup;
    R.rows = rows.map((r, i) => [seatOf(r.id), Math.round(r.t * 1000), r.gap == null ? -1 : Math.round(r.gap * 1000), r.down || 0, r.best ? Math.round(r.best * 1000) : 0, r.out ? 1 : 0, r.start, C ? POINTS[i] || 0 : 0]); R.best = seatOf(rows.find(r => r.fastest)?.id ?? 'me'); R.phase = 'end'; if (C) { C.results.push({ o: R.rows.map(r => r[0]), f: R.best }); } for (const f of this.everybody()) { f.ready = false; } this.note(); this.publish();
  }

  /* ---------- a guest ---------- */
  hello() { if (this.host || !this.net) return; const m = this.me; this.greeted = Date.now(); this.net.say({ e: 'me', v: V, name: m.name, team: m.team, paint: wearing(), tyre: m.tyre, ready: m.ready ? 1 : 0, up: m.up, quit: m.quit, facts: this.busy2 ? [this.room.run.id, ...this.myFacts()] : null }); }
  get busy2() { return !!this.room?.run && this.room.run.phase === 'go' && this.ran === this.room.run.id && !!this.c.race(); }
  ping() { if (!this.host) this.net?.say({ e: 'time', a: this.mono() }); }
  news(m) {
    if (m.e === 'room') { if (m.v !== V) { this.c.ui.toast(tr('Your friend has another version of the game. Reload the page on both sides.'), 7000); return; } this.take(m, m.you); } else if (m.e === 'who') this.hello();
    else if (m.e === 'time') { const now = this.mono(), trip = now - m.a; if (!(trip >= 0 && trip < 8000)) return; const q = this.sync, s = { trip, off: m.b + trip / 2 - now, at: now }, top = () => q.reduce((a, b) => b.trip < a.trip ? b : a); if (q.length && Math.abs(s.off - top().off) > (trip + top().trip) / 2 + 25) q.length = 0; q.push(s); while (q.length > 16 || q[0].at < now - 4e4) q.shift(); this.goal = top().off; if (!this.room?.run?.t0) this.off = this.goal; }   // the quickest answer knows the time best; one that cannot be true any more throws out the old ones
    else if (m.e === 'hit') { if (m.id === this.room?.run?.id) this.struck(num(m.from, 0, SEAT) | 0, m); }
    else if (m.e === 'facts' && m.id === this.room?.run?.id) for (const f of m.f || []) this.apply(f[0], f.slice(1));
    else if (m.e === 'old') this.c.ui.toast(tr('Your friend has another version of the game. Reload the page on both sides.'), 7000); else if (m.e === 'full') { this.over(tr('That garage is full.')); } else if (m.e === 'bye') this.over(tr('The garage is closed.'));
  }
  /** Out of the garage, and why. */
  over(why) { const busy = this.c.busy(); this.leave(); if (busy) this.c.stop(); this.c.home(); this.c.ui.toast(why, 5000); }

  /* ---------- what is known on every side ---------- */
  /** Takes in the state of the room. Nothing in it is trusted further than it has to be: it comes from another device. */
  take(m, k) {
    const seat = v => num(v, 0, SEAT) | 0, who = (Array.isArray(m.who) ? m.who : []).slice(0, BAYS).map(f => ({ k: +f.k, name: clean(f.name), seat: seat(f.seat), paint: num(f.paint, 0, 9, 0) | 0, tyre: one(f.tyre, TYRE, 'medium'), ready: !!f.ready, here: !!f.here })), S = m.set || {}, C = m.cup, R = m.run, rows = L => (Array.isArray(L) ? L : []).slice(0, 20).map(seat), had = this.room;
    const cup = C && Array.isArray(C.rounds) && C.rounds.every(k => CIRCUITS[k]) ? { rounds: C.rounds, sky: C.rounds.map((_, i) => one(C.sky?.[i], SKIES, 'dry')), laps: num(C.laps, 1, 60, 3) | 0, pace: one(C.pace, PACE, 'medium'), results: (C.results || []).slice(0, C.rounds.length).map(r => ({ o: rows(r.o), f: seat(r.f) })) } : null;
    const o = R?.o, run = o && CIRCUITS[o.track] && SKY[o.sky] ? { id: +R.id, phase: one(R.phase, ['load', 'go', 'end']), t0: R.t0 == null ? null : +R.t0, go: num(R.go, 2, 12, 6), best: seat(R.best), rows: Array.isArray(R.rows) ? R.rows.slice(0, 20).map(r => r.map(v => +v || 0)) : null, o: { track: o.track, sky: o.sky, laps: num(o.laps, 1, 60, 3) | 0, pace: one(o.pace, PACE, 'medium'), order: [...new Set(rows(o.order))], round: +o.round || 0, of: +o.of || 0, men: Object.fromEntries(Object.entries(o.men || {}).slice(0, BAYS).map(([s, q]) => [seat(s), [clean(q[0]) || '?', one(q[1], TYRE, 'medium'), num(q[2], 0, 9, 0) | 0]])) } } : null;
    this.room = { who, cup, run, locked: !!(run && run.phase !== 'end') || !!cup?.results.length, set: { kind: one(S.kind, KINDS), track: CIRCUITS[S.track] ? S.track : 'southlake', sky: one(S.sky, SKIES), laps: one(String(S.laps), LAPS), pace: one(S.pace, PACE, 'medium') } }; this.mine = who.find(f => f.k === k); if (!this.host) { if (this.mine) { this.me.k = k; if (!had) { this.note(); this.c.sound.ui('go'); } if (!this.hush || Date.now() > this.hush) this.me.team = SEATS[this.mine.seat].team; } this.note(); }
    if (run && run.phase !== 'end' && this.mine && this.mine.seat in run.o.men && this.ran !== run.id && this.me.quit !== run.id) this.go(run);
    else if (this.ran && this.live && (!run || run.id !== this.ran)) { this.live = false; this.ran = run?.id || 0; this.c.stop(); this.show(); this.c.ui.toast(tr('The race was stopped.'), 4000); }
    if (run?.phase === 'end' && run.rows && this.live && this.ran === run.id) { this.live = false; this.me.ready = false; this.me.up = 0; if (!this.host) this.hello(); this.c.over(this.result(run)); }
    this.gate?.(); this.paint();
  }
  /** The result as the game shows it: who, when, and how far behind. */
  result(R) { return R.rows.map((r, i) => { const id = local(r[0]), d = SEATS[r[0]], men = R.o.men[r[0]]; return { pos: i + 1, id, me: id === 'me', man: !!men, team: d.team, name: id === 'me' ? this.me.name || tr('You') : men ? men[0] : d.name, t: r[1] / 1000, gap: r[2] < 0 ? null : r[2] / 1000, down: r[3], best: r[4] ? r[4] / 1000 : null, out: !!r[5], start: r[6], points: r[7], fastest: r[0] === R.best }; }); }
  /** The livery of every seat in the first team. A car nobody of us drives goes with the friend beside it. */
  dyes(men) { const own = seatsOf(0), any = own.map(s => men[s]?.[2]).find(v => v != null) ?? 0; return Object.fromEntries(own.map(s => [s, men[s]?.[2] ?? any])); }
  /** Off to the circuit. */
  go(run) {
    const o = run.o, seat = this.mine.seat, men = {}; this.ran = run.id; this.live = true; this.me.ready = false; this.t0 = null; cast(seat, Object.fromEntries(Object.entries(o.men).filter(([s]) => +s !== seat).map(([s, q]) => [s, q[0]])), this.dyes(o.men)); for (const [s, q] of Object.entries(o.men)) if (+s !== seat) men[local(+s)] = q[1]; this.facts = {}; this.wrote = ''; this.shut(); this.c.sound.stage('go');
    this.c.launch({ mode: 'race', net: run.id, chief: this.host, alone: o.pace === 'none', track: o.track, sky: o.sky, laps: o.laps, level: o.pace === 'none' ? 'medium' : o.pace, rate: LEVELS[o.pace] || 60, order: o.order.map(local), tyre: o.men[seat][1], men, go: run.go, round: o.round, of: o.of });
  }
  /** The circuit is ready here. Waits until it is ready everywhere, and until it is time. */
  green(id) {
    this.me.up = id; if (this.host) this.publish(); else this.hello(); return new Promise((ok, no) => { const look = () => { const R = this.room?.run; if (!this.live || !R || R.id !== id) { stop(); no(new Error('stopped')); return; } if (R.t0 && this.time() >= R.t0) { stop(); this.t0 = R.t0 + (SHOW + R.go) * 1000; ok(); return; } const late = this.waiting(); if (late) this.c.ui.load(1, late); }, h = setInterval(look, 60), stop = () => { clearInterval(h); this.gate = null; }; this.gate = look; look(); });
  }
  waiting() { return tr('Waiting for the others'); }
  time() { return this.mono() + this.off; }
  /** This device's own time: even, whatever happens to its clock on the wall, and only set anew after a sleep. */
  mono() { const n = performance.now(), d = Date.now() - n; if (!(Math.abs(d - this.base) < 500)) { this.base = d; if (this.sync) this.sync.length = 0; } return n + this.base; }
  /** Seconds since the lamps went out, the same on every device; below zero before that. */
  clock() { return (this.time() - this.t0) / 1000; }
  get countdown() { return SHOW; }

  /* ---------- the race itself ---------- */
  myFacts() { const m = this.c.me(); return [TYRE.indexOf(m.tyre), m.best ? Math.round(m.best * 1000) : 0, m.finT ? Math.round(m.finT * 1000) : 0, m.finLaps || 0, Math.round((m.torn || 0) * 10), 0, m.pen || 0]; }
  /** What changes seldom: tyre, best lap, finish, a broken wing, out of the race, penalties. */
  apply(seat, [tyre, best, finT, finLaps, torn, out, pen]) {
    const race = this.c.race(), id = local(num(seat, 0, SEAT) | 0); if (!race) return; if (id === 'me') { if (finT && !this.host) this.c.adopt(null, 0, 0, { t: finT / 1000, laps: finLaps }); return; } const r = race.cars[id]; if (!r || r.none) return; if (tyre >= 0 && TYRE[tyre] && !race.water) r.tyre = TYRE[tyre]; if (best) r.best = best / 1000; r.torn = Math.abs(torn) < 5 ? torn / 10 : 0; if (out) r.out = 1; if (r.me && pen > (r.pen || 0)) { r.pen = num(pen, 0, 600); this.c.fined(r); } if (finT && r.led !== false) { r.finT = finT / 1000; r.finLaps = finLaps; r.done = 1; if (!out) { race.over = true; this.c.flagged(r.finT - (r.pen || 0)); } }
  }
  fact(seat, f) { const R = this.run, k = JSON.stringify(f), r = this.c.race()?.cars[local(seat)]; if (!R || !r?.led || R.said?.[seat] === k) return; (R.said ??= {})[seat] = k; this.apply(seat, f); }
  /** Once a picture while a race is on. */
  frame() {
    const race = this.c.race(), R = this.room?.run; if (!this.live || !race?.men || !R) return; const now = performance.now(), T = Date.now(), me = this.c.me(), t = race.clock;
    if (!this.host) { { const d = (this.goal ?? this.off) - this.off, m = Math.max(.3, Math.abs(d) * .03); this.off += Math.max(-m, Math.min(m, d)); } if (now - (this.seen || 0) > 1000) this.packet = now; this.seen = now; const still = now - (this.packet || now), quiet = still > SILENT; for (const r of race.cars) if (!r.none) this.hand(r, !quiet); if (still < 1000) this.told2 = false; else if (still > 6000 && !this.told2) { this.told2 = true; this.c.ui.toast(tr('The line is down. Trying to get back.'), 5000); } if (still > GONE) { this.over(tr('The garage is closed.')); return; } }
    else { const slept = now - (this.seen || 0) > 1000; this.seen = now; for (const r of race.cars) if (r.me && !r.none) { if (slept) r.net.at = now; r.net.at ||= now; if (r.led && now - r.net.at > SILENT) this.hand(r, false); } }
    if (now - (this.wrote2 || 0) < 30) return; this.wrote2 = now; this.turn = !this.turn; const row = (seat, t, c, extra = 0) => [seat, Math.round(t * 1000), Math.round(c.prog * 100), Math.round(c.lat * 100), Math.round(c.v * 100), Math.round((c.vl || 0) * 100), Math.round((c.turn || 0) * 100), (c.brake ? 1 : 0) | extra];
    if (!this.host) { this.net.now([this.ran, ...row(0, t, me, now - (this.woke || -1e9) < 1500 ? 2 : 0).slice(1)]); const f = JSON.stringify(this.myFacts()); if (f !== this.wrote) { this.wrote = f; this.hello(); } return; }
    const L = [this.ran, ...row(this.mine.seat, t, me)], F = []; for (const r of race.cars) { if (r.none) continue; const s = seatOf(r.id), n = r.net; if (r.led) L.push(...row(s, n.t, n, r.wing ? 128 : 0)); else (r.me ? L : F).push(...row(s, t, { prog: r.prog, lat: r.lat, v: r.v, vl: r.vy, turn: r.drift, brake: r.brake }, (r.me ? 2 : 0) | r.bad << 2 | (r.flagT > 0 && r.bad ? 32 : 0) | (r.gone ? 64 : 0) | (r.wing ? 128 : 0))); }
    const all = [...L, ...F]; for (const w of this.folk.keys()) { const q = this.net.to(w); q?.now(this.turn && q.direct ? L : all); } if (T - (this.factT || 0) > 90)   // friends thirty times a second, the rest of the field fifteen
    { this.factT = T; const F = []; for (const r of race.cars) { if (r.none) continue; const f = [TYRE.indexOf(r.tyre), r.best < 1e8 ? Math.round(r.best * 1000) : 0, r.finT ? Math.round(r.finT * 1000) : 0, r.finLaps || 0, Math.round((r.torn || 0) * 10), r.out ? 1 : 0, r.pen || 0], k = JSON.stringify(f), s = seatOf(r.id); if (this.facts[s] !== k || T - (this.factAll || 0) > 3000) { this.facts[s] = k; F.push([s, ...f]); } } { const s = this.mine.seat, f = this.myFacts(), k = JSON.stringify(f); if (this.facts[s] !== k || T - (this.factAll || 0) > 3000) { this.facts[s] = k; F.push([s, ...f]); } } if (T - (this.factAll || 0) > 3000) this.factAll = T; if (F.length) for (const w of this.folk.keys()) this.net.to(w)?.say({ e: 'facts', id: this.ran, f: F }); }
    // Everybody home, or the last one has had long enough.
    const men = race.cars.filter(r => r.me && !r.none), first = Math.min(...[me, ...men].map(q => q.finT || 1e9)); if ((me.finT && men.every(r => r.done) && t > Math.max(me.finT, ...men.map(r => r.finT)) + 5) || (first < 1e8 && t > first + LATE)) this.settle();
  }
  /** Who moves this car: the reports from its driver, or the car itself while nobody can be heard. */
  hand(r, led) { if (r.led === led) return; r.led = led; if (!led) r.awake(); }
  report(r, [t, prog, lat, v, vl, turn, bits]) { return Number.isFinite(t + prog + lat + v + vl + turn) && r.hear({ t: t / 1000, prog: prog / 100, lat: num(lat / 100, -60, 60), v: num(v / 100, 0, 110), vl: num(vl / 100, -15, 15), turn: turn / 100, brake: bits & 1, bad: r.me ? 0 : bits >> 2 & 7, flag: bits >> 5 & 1, gone: bits >> 6 & 1, wing: !!(bits & 128) }, performance.now()); }
  /** A friend's own car, told to the one who keeps the race. The driver always knows best, except just after a sleep: then the car is where it was seen to drive meanwhile, and its driver is told. */
  told(w, a) { const f = this.folk.get(w), race = this.c.race(); if (!f || !race?.men || a[1] !== this.ran) return; const r = race.cars[local(f.seat)]; if (!r || r.none || !r.me) return; if (!r.led && a[8] & 2) return; if (this.report(r, a.slice(2))) this.hand(r, true); }
  /** The whole field, told to a guest. */
  field(a) {
    const race = this.c.race(); if (a[1] !== this.ran || !race?.men || !this.t0) return; this.packet = performance.now(); for (let i = 2; i + 8 <= a.length; i += 8) this.car(race, a.slice(i, i + 8));
  }
  car(race, q) { const id = local(num(q[0], 0, SEAT) | 0); if (id === 'me') { if (q[7] & 2 && performance.now() - (this.woke || -1e9) < 1500) { this.woke = 0; const p = q[2] / 100 + q[4] / 100 * num(race.clock - q[1] / 1000, 0, 1), m = this.c.me(); if (Math.abs(p - m.prog) > 60) this.c.adopt(p, q[3] / 100, q[4] / 100); } return; } const r = race.cars[id]; if (r && !r.none) this.report(r, q.slice(1)); }
  /** This device was away for a moment and has just put its car back on the road by guessing. */
  slept(race) { this.woke = performance.now(); for (const r of race.cars) r.snap = true; }
  /** Two cars have touched, as seen here. k: 't' nose to tail, 's' side by side; h: how hard. The other one is told, so that both feel the same knock. */
  hit(r, k, h) { if (!this.live || !this.mine) return; const m = { e: 'hit', id: this.ran, from: this.mine.seat, to: seatOf(r.id), k, h: Math.round(h * 10) / 10 }; if (this.host) this.net.to(this.at(m.to))?.say(m); else this.net.say(m); }
  /** The line to whoever sits in this car. */
  at(seat) { for (const [w, f] of this.folk) if (f.seat === seat) return w; return null; }
  struck(from, m, w) {
    const race = this.c.race(), to = num(m.to, 0, SEAT) | 0, k = m.k === 't' ? 't' : 's', h = num(m.h, 0, 60); if (!race || !this.live) return; if (to === this.mine.seat) { const r = race.cars[local(from)]; if (r && !r.none) this.c.struck(r, k, h); return; }
    if (!this.host) return; const r = race.cars[local(to)]; if (!r || r.none) return; if (r.me) { const q = this.at(to); if (q && q !== w) this.net.to(q)?.say({ e: 'hit', id: this.ran, from, to, k, h }); } else if (k === 't' && h > 13 && r.v > 14 && !r.bad) r.spinOut();
  }
  /** Leaves this race and lets the car drive on alone. The one who keeps the race ends it for everybody. */
  quit() { this.live = false; if (this.host) { this.run = null; this.ran = 0; for (const f of this.everybody()) f.ready = false; this.publish(); } else { this.me.quit = this.ran; this.me.up = 0; this.hello(); } this.show(); }

  /* ---------- time that passes without a picture ---------- */
  beat() {
    if (!this.net) return; const now = Date.now(); if (this.host) { if (now - (this.sent || 0) > 2000) this.publish(); for (const [w, f] of this.folk) if (!f.here && now - f.gone > (this.busy || this.cup ? 6e5 : 4e4)) { this.folk.delete(w); this.publish(); }
      const R = this.run; if (R?.phase === 'load' && this.me.up === R.id) { const men = [...this.folk.values()].filter(f => f.seat in R.o.men && f.here && f.quit !== R.id); R.mine ??= now; if (men.every(f => f.up === R.id) || now - R.mine > 45000) { R.phase = 'go'; R.t0 = this.mono() + 1300; this.publish(); } } }
    else { if (this.net.live && now - (this.greeted || 0) > (this.busy2 ? 1500 : 2000)) this.hello(); if (this.net.live && now - (this.pinged || 0) > 2000) { this.pinged = now; this.ping(); } }
    if (this.c.ui.view === 'room') this.paint();
  }
  /** Back in front of the player after the page was hidden: the lines may be dead without knowing it. */
  awake() { this.net?.check(); if (!this.host) for (let i = 0; i < 4; i++) setTimeout(() => this.ping(), 300 + i * 250); }

  /* ---------- the screens ---------- */
  /** The way in: a name, a garage of one's own or a friend's code. */
  door(code = '') { const n = $('m-name'); if (!n.value) n.value = this.me.name; if (code) $('m-code').value = code; const q = this.last; $('m-back').hidden = !q; if (q) text('m-back-t', tr`Back to garage ${this.nice(q.code)}`); this.doorway(); this.c.ui.go('mates'); }
  nice(c) { return c.slice(0, 4) + ' ' + c.slice(4); }
  /** One field at a time: nothing can be opened or joined without a name. */
  doorway() { const n = clean($('m-name').value), c = readCode($('m-code').value); $('m-open').disabled = !n; $('m-back').disabled = !n; $('m-join').disabled = !n || !c; $('m-join').classList.toggle('go', !!c && !!n); }
  named() { const n = clean($('m-name').value); if (!n) { $('m-name').focus(); return false; } this.me.name = n; this.save(); return true; }
  link() { return `${location.href.split(/[?#]/)[0].replace(/index\.html$/, '')}#r=${this.code}`; }
  async invite() {
    const url = this.link(), t = tr('Race me in Volta Ràpida'); if (navigator.share && matchMedia('(pointer: coarse)').matches) { try { await navigator.share({ title: 'Volta Ràpida', text: t, url }); return; } catch (e) { if (e?.name === 'AbortError') return; } }
    $('m-ask').hidden = false; text('m-ask-code', this.nice(this.code)); text('m-copy', tr('Copy the link')); try { const { renderSVG } = await import('../lib/uqr.js'); $('m-pic').innerHTML = renderSVG(url, { border: 2, ecc: 'M', pixelSize: 8 }); } catch { $('m-pic').replaceChildren(); }
  }
  async copy() { try { await navigator.clipboard.writeText(this.link()); text('m-copy', tr('Copied')); } catch { text('m-copy', this.link()); } }
  show() { this.c.ui.go('room'); this.c.idle?.(); this.board(false); $('m-ask').hidden = true; this.painted = ''; this.paint(); }
  ready() { if (this.host) { this.start(); return; } if (!this.mine || this.room?.run && this.room.run.phase !== 'end') return; this.me.ready = !this.me.ready; this.mine.ready = this.me.ready; this.hello(); this.paint(); }
  /** What can be chosen, for the list behind a button. */
  options(k) {
    const S = this.room?.set || this.set, C = this.room?.cup, L = { kind: [...KINDS.map(v => ({ v, name: this.kind(v), note: v === 'cup23' ? tr('the whole year') : '', on: S.kind === v })), ...(C ? [{ v: 'end', name: tr('End this championship'), on: false }] : [])], track: ALL.map(v => ({ v, name: CIRCUITS[v].name, on: S.track === v })), sky: SKIES.map(v => ({ v, name: SKY[v].name, on: S.sky === v })), laps: LAPS.map(v => ({ v, name: laps(+v), on: S.laps === v })), pace: PACE.map(v => ({ v, name: this.pace(v), on: S.pace === v })),
      team: TEAMS.map((t, v) => ({ v, name: t.name, note: this.crew(v), on: this.mine && SEATS[this.mine.seat].team === v, off: !this.mayTeam(v), dot: dotColour(v) })), tyre: TYRE.map(v => ({ v, name: TYRES[v].name, on: this.me.tyre === v, dot: TYRES[v].col })), paint: LIVERIES.map((l, v) => ({ v, name: l.name, on: wearing() === v, dot: l.base })) }[k] || [{ v: k.split(':')[1], name: tr('Send home'), on: false }]; return L.map(o => ({ ...o, v: `${k.split(':')[0]}=${o.v}` }));
  }
  /** Who already drives for a team. */
  crew(t) { return (this.room?.who || []).filter(f => SEATS[f.seat].team === t && f.k !== this.me.k).map(f => f.name).join(', '); }
  kind(v) { return v === 'race' ? tr('One race') : `${tr('Championship')}, ${many(+v.slice(3), '{0} race', '{0} races')}`; }
  pace(v) { return { none: tr('Only friends'), medium: tr('Medium'), hard: tr('Hard'), expert: tr('Expert'), champion: tr('Champion') }[v]; }
  /** Is this point on this player's own car? */
  touched(x, y, w, h) { const p = this.bay?.spots(w, h)[0], k = h / 393; return !!p && Math.abs(x - p[0]) < 125 * k && y > p[1] && y < p[1] + 150 * k; }
  guest(f) { return { team: SEATS[f.seat].team, no: SEATS[f.seat].no, paint: f === this.mine ? wearing() : f.paint, tyre: f.tyre, name: f.name }; }
  paint() {
    if (this.c.ui.view !== 'room') return; const R = this.room, me = this.mine, S = R?.set || this.set, C = R?.cup, run = R?.run && R.run.phase !== 'end' ? R.run : null, who = R ? [...R.who].sort((a, b) => (b === me) - (a === me) || a.k - b.k) : [], n = C?.results.length || 0, done = C && n >= C.rounds.length, other = who.filter(f => f !== me), slow = other.filter(f => f.here && !f.ready); this.row = who;
    if (this.bay) { const fresh = this.bay.fill(who.map(f => this.guest(f))); if (fresh.length) this.c.sound.stage('fly'); }
    const key = JSON.stringify([R, this.host, this.net?.live, this.net?.found, this.me.ready, wearing(), this.c.ui.menu, Date.now() - this.asked > 25000]); if (key === this.painted) return; this.painted = key;
    text('m-title', done ? tr('Championship over') : C ? tr`Round ${n + 1} of ${C.rounds.length}` : tr('Pit lane')); text('m-num', this.nice(this.code)); $('m-std').hidden = !n; $('m-invite').hidden = !this.net || who.length >= BAYS; $('m-own').hidden = !me;
    const line = !R ? this.net?.live || this.net?.found ? tr('Found it. Coming in.') : Date.now() - this.asked > 25000 ? tr('Nobody answers. Is the code right, and is your friend’s garage open?') : tr('Looking for your friend’s garage') : !this.host && !this.net.live ? tr('The line is down. Trying to get back.') : run ? tr('The race is on. You are in the next one.') : done ? tr`${this.standings()[0].name} is the champion` : other.length ? this.host ? slow.length ? tr`Waiting for ${slow.map(f => f.name).join(', ')}` : tr('Everybody is ready') : me?.ready ? tr`Waiting for ${who.find(f => f.k === 0)?.name || ''} to start` : tr('Choose your team and tyres') : tr('Waiting for your friends. Send them the code.'); text('m-line', line);
    if (me) { const t = SEATS[me.seat].team, A = $('m-own'); if (!A.childElementCount) for (const k of ['team', 'paint', 'tyre']) { const b = el('button', 'pill'); b.dataset.mate = k; b.append(el('span', 'dot'), el('span')); A.append(b); } { const own = !t, b = A.children[1], l = LIVERIES[wearing()]; b.hidden = !own; b.disabled = A.children[0].disabled; b.firstChild.style.background = l.base; text(b.lastChild, l.name); A.children[0].firstChild.hidden = own; } A.children[0].firstChild.style.background = dotColour(t); text(A.children[0].lastChild, TEAMS[t].name); A.children[0].disabled = R.locked || me.ready && !this.host; const wet = SKY[C && !done ? C.sky[n] : S.sky].water; A.children[2].hidden = !!wet; A.children[2].firstChild.style.background = TYRES[this.me.tyre].col; text(A.children[2].lastChild, TYRES[this.me.tyre].name); }
    const cells = R ? C && !done ? [['kind', tr('Race@event'), this.kind(S.kind)], ['', tr('Circuit'), CIRCUITS[C.rounds[n]].name, C.rounds[n]], ['', tr('Weather'), SKY[C.sky[n]].short || SKY[C.sky[n]].name], ['', tr('Laps'), String(C.laps)], ['', tr('Rivals'), this.pace(C.pace)]] : S.kind === 'race' ? [['kind', tr('Race@event'), this.kind('race')], ['track', tr('Circuit'), CIRCUITS[S.track].name, S.track], ['sky', tr('Weather'), SKY[S.sky].short || SKY[S.sky].name], ['laps', tr('Laps'), S.laps], ['pace', tr('Rivals'), this.pace(S.pace)]] : [['kind', tr('Race@event'), this.kind(S.kind)], ['laps', tr('Laps'), S.laps], ['pace', tr('Rivals'), this.pace(S.pace)]] : [], strip = $('m-strip'); strip.hidden = !R;
    if (R) { strip.replaceChildren(...cells.map(([k, lab, v, at]) => { const b = el('button', 'cell' + (at ? ' cir' : '')); if (k && this.host && !run) b.dataset.mate = k; else b.disabled = true; if (at) b.append(outline(at)); const q = el('span', 'q'); q.append(el('span', 'lab', lab), el('b', '', v)); b.append(q); return b; })); const go = el('button', 'start', this.host ? tr('Start') : me?.ready ? tr('Ready') : tr('I am ready')); go.dataset.do = 'mateready'; go.disabled = !!run || !!done || !me || (this.host && slow.length > 0); if (!this.host && me?.ready) { go.classList.add('on'); go.prepend(icon(TICK)); } strip.append(go); }
    $('m-tags').replaceChildren(...who.map(f => { const b = el('button', 'tag' + (f === me ? ' me' : '') + (f.here ? '' : ' away')); if (this.host && f !== me && !run) b.dataset.mate = 'kick:' + f.k; else b.disabled = true; if (f.ready) b.append(icon(TICK)); b.append(el('b', '', f.name || tr('You'))); if (!f.here) b.append(el('i', '', tr('away'))); return b; }));
    if (!$('m-board').hidden) this.board(true);
  }
  /** Everybody's points so far. */
  standings() { const C = this.room.cup, P = SEATS.map((d, i) => { const f = this.room.who.find(q => q.seat === i); return { i, name: f ? f.name : d.name, man: !!f, me: f === this.mine && !!f, team: d.team, paint: f?.paint, pts: 0, at: new Array(20).fill(0), last: 0 }; }); C.results.forEach((r, k) => r.o.forEach((s, p) => { const v = POINTS[p] || 0; P[s].pts += v; P[s].at[p]++; if (k === C.results.length - 1) P[s].last = v; })); const L = P.filter(q => C.pace !== 'none' || q.at.some(v => v)); return L.sort((a, b) => { if (a.pts !== b.pts) return b.pts - a.pts; for (let i = 0; i < 20; i++) if (a.at[i] !== b.at[i]) return b.at[i] - a.at[i]; return a.i - b.i; }); }
  board(on) {
    const n = $('m-board'); n.hidden = !on || !this.room?.cup?.results.length; if (n.hidden) return; const L = this.standings(), T = TEAMS.map((t, i) => ({ i, name: t.name, pts: L.filter(q => q.team === i).reduce((s, q) => s + q.pts, 0) })).filter(t => t.pts).sort((a, b) => b.pts - a.pts), bar = t => { const b = el('span', 'bar'); b.style.background = dotColour(t); return b; }, teams = this.side === 'Teams';
    $('m-tabs').replaceChildren(...['Drivers', 'Teams'].map(t => { const b = el('button', '', tr(t)); b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String((this.side || 'Drivers') === t)); b.dataset.do = 'mateside'; b.dataset.i = t; return b; })); $('m-table').className = 'table' + (teams ? ' teams' : '');
    $('m-table').replaceChildren(...(teams ? T : L).map((q, i) => { const r = el('div', 'row' + (q.me ? ' me' : q.man ? ' man' : '')), nm = el('span', 'nm', q.name + ' '); if (!teams) nm.append(el('i', '', TEAMS[q.team].name)); r.append(el('span', 'p', i + 1), bar(teams ? q.i : q), nm); if (!teams) r.append(el('i', 'r', q.last ? '+' + q.last : '')); r.append(el('b', 'r', q.pts)); return r; }));
  }
  draw(dt, w, h) {
    this.bay ??= (() => { const b = new Bay(this.c.garage); b.onDraw = (w, h) => { const P = b.spots(w, h), T = $('m-tags').children; for (let i = 0; i < T.length; i++) if (P[i]) { T[i].style.transform = `translate(${P[i][0].toFixed(1)}px,${P[i][1].toFixed(1)}px) translate(-50%,-100%)`; T[i].classList.toggle('on', b.open[i] > .55 && P[i][0] > 8 && P[i][0] < w - 8); } }; if (this.row) b.fill(this.row.map(f => this.guest(f))); b.open = b.want.map(v => v); return b; })(); this.bay.draw(dt, w, h);
  }
}
