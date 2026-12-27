// Everything written on the glass: menus, timing tower, results, standings. Knows how to show things, not what they mean.
import { app, WEB, INSTALLED, APPLE } from './app.js';
import { tr, many, low, page, LANG, CHOSEN, TONGUES } from './lang.js';
import { TEAMS, DRIVERS, ME, COATS, LIVERIES, coatOf, wearing } from './field.js';
import { CIRCUITS, ALL, SKY, rounds, drivers, teams, place } from './season.js';
import { TYRES } from './car.js';
import { RIBBON } from './ribbons.js';
import { TIPS, METAL, MEDALS } from './career.js';

export const $ = i => document.getElementById(i);
export const fmt = t => t == null || !isFinite(t) ? '–:––.–––' : `${Math.floor(t / 60)}:${(t % 60).toFixed(3).padStart(6, '0')}`;
export const text = (id, v) => { const n = typeof id === 'string' ? $(id) : id; if (n.textContent !== v) n.textContent = v; };
export const el = (tag, cls, txt) => { const n = document.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; return n; };
/** A colour bar that can be told from the row it sits on. */
const bar = q => { const n = el('span', 'bar'); n.style.background = dotColour(q); return n; };
/** The colour that stands for a car on the map and in the tables. q: a team, or somebody who drives for it. Too dark or too pale to be seen, and the second colour speaks for it. */
export const dotColour = q => { const t = COATS[coatOf(typeof q === 'object' ? { team: q.team, paint: q.me ? undefined : q.paint ?? (q.d || q.c?.d)?.paint } : { team: q })], l = [1, 3, 5].reduce((s, i, k) => s + parseInt(t.base.slice(i, i + 2), 16) / 255 * [.3, .59, .11][k], 0); return t.mark || (l < .2 || l > .88 ? t.second : t.base); };
const SHORT = { southlake: 'STH', jiangnan: 'JIA', isebay: 'ISE', palms: 'PLM', ileverte: 'VRT', riviera: 'RIV', valles: 'VAL', murtal: 'MUR', midlands: 'MID', ardennes: 'ARD', danubia: 'DAN', dunes: 'DUN', brianza: 'BRI', meseta: 'MST', caspian: 'CAS', straits: 'STR', redhill: 'RED', altiplano: 'ALT', represa: 'REP', mojave: 'MOJ', pearl: 'PRL', marsa: 'MRS', sahra: 'SAH' };
const km = m => (m / 1000).toFixed(3) + ' km';

const SVG = 'http://www.w3.org/2000/svg', shapes = {};
/** A circuit from above as one closed line in a square of 100. */
export function shape(id) {
  if (shapes[id]) return shapes[id]; const p = RIBBON[id].p, n = p.length / 3, X = [], Y = []; for (let i = 0; i < n; i++) { X.push(p[i * 3]); Y.push(p[i * 3 + 1]); } const x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y), k = 94 / Math.max(x1 - x0, y1 - y0), u = 50 - (x0 + x1) / 2 * k, v = 50 - (y0 + y1) / 2 * k;
  return shapes[id] = X.map((x, i) => `${i ? 'L' : 'M'}${(x * k + u).toFixed(1)} ${(Y[i] * k + v).toFixed(1)}`).join('') + 'Z';
}
export const outline = id => { const s = document.createElementNS(SVG, 'svg'), p = document.createElementNS(SVG, 'path'); s.setAttribute('viewBox', '-4 -4 108 108'); p.setAttribute('d', shape(id)); s.append(p); return s; };
const FACE = getComputedStyle(document.documentElement).getPropertyValue('--face');
const once = list => list[Math.floor(Math.random() * list.length)];

export const SETTINGS = {
  Driving: [
    ['cam', tr('Camera'), [['seat', tr('Cockpit')], ['high', tr('Above')], ['chase', tr('Behind')]], tr('Above looks over the driver’s helmet. Behind shows the whole car on the road.')],
    ['style', tr('Driving style'), [['pro', tr('Pro')], ['sport', tr('Sport')]], tr('Pro leaves grip and DRS to you. Sport helps you hold the road and opens the DRS for you.')],
    ['gears', tr('Gears'), [['auto', tr('Automatic')], ['manual', tr('Manual')]], tr('Works with Pro and Sport alike. Manual puts a paddle above each pedal.')],
    ['steer', tr('Steering'), [['tilt', tr('Tilt')], ['touch', tr('Thumb')]], tr('Thumb steering puts both pedals under the right thumb.')],
    ['sensS', tr('Steering response'), [['low', tr('Calm')], ['normal', tr('Normal')], ['high', tr('Sharp')]], tr('Sharp needs less movement for the same corner.')],
    ['help', tr('Traction control and ABS'), [['full', tr('On')], ['off', tr('Off')]], tr('Without them the wheels can spin and lock.')],
    ['line', tr('Braking line'), [['on', tr('On')], ['off', tr('Off')]], tr('A line on the road that turns red where you should brake.')]],
  Comfort: [
    ['pylonS', tr('Halo pillar'), [['faint', tr('See-through')], ['on', tr('Solid')], ['off', tr('Hidden')]], tr('Two eyes look past the pillar. One screen cannot, so it can be drawn see-through.')],
    ['motion', tr('Head movement and blur'), [['on', tr('On')], ['off', tr('Off')]], tr('Turn this off if the picture makes you queasy.')],
    ['buzz', tr('Vibration'), [['on', tr('On')], ['off', tr('Off')]], tr('Kerbs, gravel, sliding and gear changes in your hands. iPhones do not offer it to web pages.')]],
  'Picture and sound': [
    ['gfx', tr('Picture quality'), [['auto', tr('Automatic')], ['high', tr('High')], ['medium', tr('Medium@quality')], ['low', tr('Low')]], tr('Automatic starts safe and gets finer while you drive, for as long as it stays smooth.')],
    ['sound', tr('Sound'), [['on', tr('On')], ['fx', tr('No music')], ['off', tr('Off')]], tr('Headphones make a big difference: you hear cars coming from either side.')],
    ['eng', tr('Engine loudness'), [['normal', tr('Normal')], ['low', tr('Softer')], ['high', tr('Louder')]], tr('Softer leaves more room for the tyres, the kerbs and the cars around you.')]],
  'This phone': [] };

export class UI {
  constructor(stage, set) { this.stage = stage; this.set = set; this.rows = new Map(); this.where = 0; this.page = 'Driving'; this.tab = 'Drivers'; this.lampN = [...$('lamps').children]; this.queue = null; }
  get view() { return this.stage.dataset.view; }
  /** Changes screen. The parts of the new one wipe open by themselves. */
  go(v) { if (this.view !== v) { this.stage.dataset.from = this.view; this.stage.dataset.view = v; } }
  replay(id) { for (const n of $(id).querySelectorAll('.w')) { n.style.animation = 'none'; void n.offsetWidth; n.style.animation = ''; } }

  /* ---------- loading ---------- */
  loading(id, line) { const n = $('loading'); n.classList.remove('gone', 'fail'); text('l-name', id ? CIRCUITS[id].name : 'Volta Ràpida'); $('l-map').style.visibility = id ? '' : 'hidden'; if (id) for (const p of $('l-map').children) p.setAttribute('d', shape(id)); text('l-tip', id ? once(TIPS) : ''); this.load(0, line || tr('Loading')); }
  load(p, t) { $('l-map').style.setProperty('--p', p); text('load', t); }
  loaded() { $('loading').classList.add('gone'); }
  toast(t, ms = 4500) { const n = $('toast'); text(n, t); n.classList.add('on'); clearTimeout(this.toff); this.toff = setTimeout(() => n.classList.remove('on'), ms); }
  failed(t, back) { const n = $('loading'); n.classList.remove('gone'); n.classList.add('fail'); text('load', t); $('l-out').hidden = !back; }

  /* ---------- menus ---------- */
  home(o) {
    const put = (id, at, title, sub, done) => { const n = $(id); n.replaceChildren(outline(at), el('b', '', title), el('span', '', sub)); n.classList.toggle('done', !!done); };
    $('carry').hidden = !o.carry; if (o.carry) put('carry', o.carry.at, o.carry.title, o.carry.text); put('t-season', o.seasonAt, tr('Championship'), o.season); $('t-season').classList.toggle('lead', !o.carry); put('play', o.raceAt, tr('Race'), o.race); put('hot', o.trialAt, tr('Time trial'), o.trial); $('t-mate').hidden = !o.mates; if (o.mates) { put('t-mate', o.raceAt, tr('With friends'), o.mates); const s = document.createElementNS(SVG, 'svg'); s.setAttribute('viewBox', '0 0 48 48'); s.setAttribute('class', 'two'); s.innerHTML = '<path d="M4 31v-5a11 11 0 0 1 22 0v5H15.500l-2.500-6h13"/><path d="M27.500 15.700A11 11 0 0 1 44 25.200V31H33.500L31 25h13"/>'; $('t-mate').firstChild.replaceWith(s); } put('t-day', o.dayAt, tr('Today'), o.day, o.dayDone);
    { const l = LIVERIES[wearing()]; $('h-paint').firstElementChild.style.background = `linear-gradient(180deg,${l.base} 0 62%,${l.second} 62% 86%,${l.trim} 86%)`; }
    const L = o.licence; text('h-grade', String(L.grade + 1)); text('h-lic', L.name); requestAnimationFrame(() => $('h-who').style.setProperty('--p', Math.max(.02, L.part)));
  }
  /** The ten liveries: each a slab of its own three colours. */
  paints() {
    const at = wearing(), n = $('x-coats'); if (!n.childElementCount) n.replaceChildren(...LIVERIES.map((l, i) => { const b = el('button', 'coat'), s = el('span', 'slab'); s.style.background = `linear-gradient(180deg,${l.base} 0 62%,${l.second} 62% 86%,${l.trim} 86%)`; b.dataset.do = 'coat'; b.dataset.i = i; b.append(s, el('b', '', l.name)); return b; })); [...n.children].forEach((b, i) => { b.classList.toggle('on', i === at); b.setAttribute('aria-pressed', String(i === at)); });
  }
  pick(id, cells, best, dir, goal = {}) {
    const C = CIRCUITS[id], R = RIBBON[id]; if (this.picked !== id) { this.picked = id; if (dir) this.replay('pick'); }
    text('k-name', C.name); text('k-word', C.line); text('k-n', `${ALL.indexOf(id) + 1}/${ALL.length}`); const f = $('k-facts'); f.replaceChildren(...[[km(R.length), ''], [C.turns, tr('corners')], [R.rise + ' m', tr('climb')], ...(best ? [[fmt(best), tr('your best')]] : [])].map(([a, b]) => { const n = el('span', '', a); if (b) n.append(el('i', '', ' ' + b)); return n; }));
    $('k-goal').replaceChildren(...(goal.race ? [el('span', 'chip plain', tr`Team target: ${low(goal.race)}`)] : [3, 2, 1].map(m => { const c = el('span', 'chip' + (goal.have >= m ? ' have' : '')); c.style.setProperty('--c', METAL[m]); c.append(el('span', 'disc'), fmt(goal.times[m]).slice(0, -2)); c.setAttribute('aria-label', `${MEDALS[m]} ${fmt(goal.times[m])}`+ (goal.have >= m ? tr(', won') : '')); return c; })));
    const s = $('k-strip'); if (s.childElementCount !== cells.length + 1 || s.dataset.k !== cells.map(c => c.key).join()) { s.dataset.k = cells.map(c => c.key).join(); s.replaceChildren(...cells.map(c => { const b = el('button', 'cell'); b.dataset.cyc = c.key; b.append(el('span', 'lab', c.label), el('b')); return b; }), Object.assign(el('button', 'start', tr('Drive')), {})); s.lastChild.dataset.do = 'drive'; }
    cells.forEach((c, i) => { const b = s.children[i].lastChild; if (b.dataset.v === c.value) return; const first = !b.dataset.v; b.dataset.v = c.value; b.replaceChildren(...(c.col ? [Object.assign(el('span', 'dot'), { style: 'background:' + c.col })] : []), c.value); if (!first) { b.classList.remove('new'); void b.offsetWidth; b.classList.add('new'); } });
  }
  /** Every circuit at once. have: the best medal won on each. */
  list(on, at, have = {}) {
    const n = $('k-list'); n.hidden = !on; if (!on) return; const mk = k => { const b = el('button', k === at ? 'on' : ''), v = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); v.setAttribute('viewBox', $('l-map').getAttribute('viewBox')); p.setAttribute('d', shape(k)); v.append(p); b.dataset.track = k; b.append(v); if (have[k]) { const m = el('span', 'm'); m.style.setProperty('--c', METAL[have[k]]); m.title = MEDALS[have[k]]; b.append(m); } b.append(CIRCUITS[k].name, el('i', '', CIRCUITS[k].when === 'Afternoon' ? CIRCUITS[k].place : tr(CIRCUITS[k].when))); return b; };
    $('k-grid').replaceChildren(...ALL.map(mk)); $('k-grid').querySelector('.on')?.scrollIntoView({ block: 'nearest' });
  }
  /** The standings, three ways. */
  table(S) {
    const T = $('s-table'), rows = drivers(S), me = rows.find(r => r.me); $('s-pips').replaceChildren(...this.pips(S));
    $('s-tabs').replaceChildren(...['Drivers', 'Teams', 'Season', ...(this.past?.length ? ['Past'] : [])].map(t => { const b = el('button', '', tr(t)); b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(this.tab === t)); b.dataset.tab = t; return b; }));
    T.hidden = this.tab === 'Season'; $('s-chart').hidden = this.tab !== 'Season'; T.className = 'table' + (this.tab === 'Teams' ? ' teams' : this.tab === 'Past' ? ' past' : '');
    if (this.tab === 'Past') { T.replaceChildren(...[...this.past].reverse().map(q => { const r = el('div', 'row' + (q.pos === 1 ? ' me' : '')); r.append(el('b', '', tr`Season ${q.year}`), el('span', 'nm', { medium: tr('Medium'), hard: tr('Hard'), expert: tr('Expert'), champion: tr('Champion') }[q.level] || ''), el('i', 'r', many(q.wins, '{0} win', '{0} wins')), el('b', 'r', place(q.pos))); return r; })); T.scrollTop = 0; return; }
    if (this.tab === 'Season') { requestAnimationFrame(() => this.chart(S)); return; }
    if (this.tab === 'Teams') { T.replaceChildren(...teams(S).map(d => { const r = el('div', 'row' + (d.me ? ' me' : '')); r.append(el('span', 'p', d.pos), bar(d.i), el('span', 'nm', d.name), el('b', 'r', d.pts)); return r; })); return; }
    const list = rows.map(d => { const r = el('div', 'row' + (d.me ? ' me' : '')), n = el('span', 'nm', d.name + ' '); n.append(el('i', '', TEAMS[d.team].name)); r.append(el('span', 'p', d.pos), bar(d), n, el('i', 'r', d.last ? '+' + d.last : ''), el('b', 'r', d.pts)); return r; }); T.replaceChildren(...list);
    const mine = list[me.pos - 1]; T.scrollTop = Math.max(0, mine.offsetTop - T.offsetTop - T.clientHeight / 2 + 14);
  }
  pips(S, id = 's-pips') { $(id).classList.toggle('long', rounds(S).length > 12); return rounds(S).map((id, i) => { const r = S.results[i], n = el('span', r ? 'ok' : i === (S.round ?? -1) ? 'on' : ''), p = r ? r.o.indexOf('me') + 1 : 0; const rain = !p && S.sky[i] && SKY[S.sky[i]] && (SKY[S.sky[i]].water || SKY[S.sky[i]].live); if (p && p < 4) n.classList.add('top'); if (rain) n.classList.add('wet'); n.append(el('b', '', p ? 'P' + p : rain ? tr('Rain') : ' '), SHORT[id]); return n; }); }
  /** The whole season as lines: points after each round for the leaders and you. */
  chart(S) {
    const c = $('s-chart'), W = c.clientWidth, H = c.clientHeight, D = Math.min(3, devicePixelRatio || 1); if (!W) return; c.width = W * D; c.height = H * D; const x = c.getContext('2d'); x.scale(D, D); const n = S.results.length, now = drivers(S), show = [...new Set([...now.slice(0, 5), now.find(d => d.me)])], at = Array.from({ length: n + 1 }, (_, k) => new Map(drivers(S, k).map(d => [d.id, d.pts]))), top = Math.max(25, now[0].pts), n8 = rounds(S).length, X = k => 10 + k * (W - 96) / n8, Y = p => H - 26 - p / top * (H - 46);
    x.font = `500 13px ${FACE}`; x.fillStyle = '#636163'; x.strokeStyle = 'rgba(32,30,32,.14)'; x.lineWidth = 1; for (let k = 1; k <= n8; k++) { x.beginPath(); x.moveTo(X(k), 12); x.lineTo(X(k), H - 24); x.stroke(); x.textAlign = 'center'; const step = Math.ceil(34 / ((W - 96) / n8)); if (k % step === (n8 % step)) x.fillText(SHORT[rounds(S)[k - 1]], X(k), H - 7); }
    const ends = []; for (const d of show.reverse()) { x.strokeStyle = d.me ? '#A8265C' : dotColour(d); x.lineWidth = d.me ? 4 : 2; x.lineJoin = 'round'; x.beginPath(); at.forEach((m, k) => x[k ? 'lineTo' : 'moveTo'](X(k), Y(m.get(d.id)))); x.stroke(); ends.push({ y: Y(d.pts), d }); } ends.sort((a, b) => a.y - b.y); for (let i = 1; i < ends.length; i++) ends[i].y = Math.max(ends[i].y, ends[i - 1].y + 15); x.textAlign = 'left'; for (const e of ends) { x.fillStyle = e.d.me ? '#A8265C' : '#201E20'; x.font = `600 14px ${FACE}`; x.fillText(`${e.d.me ? ME.name : e.d.code} ${e.d.pts}`, X(n) + 8, e.y + 4); }
  }
  grid(order, id, note, goal) { $('g-goal').hidden = !goal; $('grid').querySelector('.faces').hidden = true; $('grid').querySelector('.plate').hidden = false; text('g-where', note); text('g-goal', goal ? tr`Team target: ${low(goal)}` : ''); $('g-rows').replaceChildren(...order.map((q, i) => { const me = q === 'me', d = me ? ME : DRIVERS[q], r = el('div', 'row' + (me ? ' me' : d.man ? ' man' : '')); r.append(el('span', 'p', i + 1), bar(d), el('span', 'nm', d.name)); return r; })); }
  /** The strip under a replay. */
  reel(where, part, next) { text('y-where', where); $('y-bar').style.transform = `scaleX(${part.toFixed(4)})`; text('y-cam', { tv: tr('Television'), chase: tr('Behind'), heli: tr('Helicopter'), seat: tr('Cockpit') }[next]); }
  result(o) {
    $('r-film').hidden = !o.film;     text('r-title', o.title); text('r-sub', o.sub); text('r-note', o.note || ''); $('r-again').hidden = !o.again; text('r-next', o.next); $('r-goal').hidden = !o.goal; if (o.goal) { text('r-goal', o.goal.text); $('r-goal').classList.toggle('ok', o.goal.ok); }
    $('r-rows').replaceChildren(...o.rows.map((r, i) => { const n = el('div', 'row' + (r.me ? ' me' : r.man ? ' man' : '')); n.style.setProperty('--i', i); const up = r.start - r.pos;
      n.append(el('span', 'p', r.pos), o.quali ? el('i', 'r', '') : el('i', up > 0 ? 'up' : up < 0 ? 'down' : '', up > 0 ? '▲' + up : up < 0 ? '▼' + -up : '–'), bar(r), el('span', 'nm', r.name), el('span', 'r', r.gapText), el('i', 'r' + (r.fastest ? ' fast' : ''), r.bestText), el('b', 'r', r.points ? '+' + r.points : '')); return n; })); requestAnimationFrame(() => { const T = $('r-rows'), m = T.querySelector('.me'); if (m) T.scrollTop = Math.max(0, m.offsetTop - T.offsetTop - T.clientHeight / 2 + 15); });
    $('r-paid').hidden = !o.paid; if (!o.paid) return; $('r-items').replaceChildren(...o.items.map(([t, v]) => { const n = el('span', '', t); n.append(el('b', '', '+' + v)); return n; }));
    // The licence fills up from where it was; past a full bar it starts the next grade.
    const { before: a, after: b, up } = o.paid, f = $('r-bar').firstChild, say = L => { text('r-grade', L.name); text('r-left', L.next ? tr`${L.left} to ${low(L.next)}` : tr('The top of the list')); }, go = (w, ms) => { f.style.transition = ms ? `width ${ms}ms cubic-bezier(.3,0,.2,1)` : 'none'; f.style.width = w * 100 + '%'; }; say(a); go(a.part, 0); clearTimeout(this.pt); this.pt = setTimeout(() => { if (!up) { go(b.part, 1100); say(b); return; } go(1, 800); this.pt = setTimeout(() => { go(0, 0); say(b); void f.offsetWidth; go(b.part, 800); text('r-left', tr('Licence upgraded')); }, 900); }, 1300);
  }
  status(list, where) { text('p-where', where); $('p-stats').replaceChildren(...list.map(([v, t]) => { const n = el('div'); n.append(el('b', '', v), el('span', 'lab', t)); return n; })); }
  /** The choices behind a button, just above it. No button: put them away. */
  choose(b, key, list, id = key) {
    const n = $('menu'); if (!b || (this.menu === id && !n.hidden)) { n.hidden = true; this.menu = null; return; } this.menu = id; n.classList.toggle('two', list.length > 5 && list.length < 9); n.classList.toggle('three', list.length > 8 && list.length < 12); n.classList.toggle('many', list.length > 11); n.replaceChildren(...list.map(o => { const q = el('button', o.on ? 'on' : ''); q.dataset.pick = `${key}:${o.v}`; q.disabled = !!o.off; if (o.dot) { const d = el('i', 'dot'); d.style.background = o.dot; q.append(d); } q.append(el('b', '', o.name)); if (o.note) q.append(el('span', '', o.note)); return q; })); n.hidden = false;
    const s = this.stage, box = b.offsetParent, x = box.offsetLeft + b.offsetLeft, w = n.offsetWidth, top = box.offsetTop + (box.id === 'm-tags' ? b.offsetTop : 0), low = top > s.clientHeight / 2; n.style.left = Math.max(12, Math.min(s.clientWidth - w - 12, x)) + 'px'; n.style.bottom = low ? (s.clientHeight - top + 8) + 'px' : 'auto'; n.style.top = low ? 'auto' : top + b.offsetHeight + 8 + 'px';
  }
  /** After a race: rivals who fit better, offered and never imposed. */
  offered(o) { const n = $('r-offer'); n.hidden = !o; if (!o) return; text('r-offer-t', o.text); text('r-offer-b', o.button); }
  /** A button that asks for a second tap before it throws something away. */
  twice(b, t) { if (this.asked === b) { this.calm(); return true; } this.calm(); this.asked = b; b.dataset.was = b.textContent; b.textContent = t; b.classList.add('sure'); this.askT = setTimeout(() => this.calm(), 3000); return false; }
  calm() { clearTimeout(this.askT); const b = this.asked; if (b) { b.textContent = b.dataset.was; b.classList.remove('sure'); } this.asked = null; }
  /** The whole field on the pause page. */
  order(rows) { $('p-laps').className = 'two'; $('p-laps').replaceChildren(...rows.map((r, i) => { const n = el('div', 'row' + (r.me ? ' me' : r.c?.d?.man ? ' man' : '')); n.append(el('i', '', i + 1), bar(r), el('span', 'nm', r.me ? tr('You') : r.name), el('span', 'r', i && r.gap || '')); return n; })); }
  laps(list, best) { $('p-laps').className = ''; $('p-laps').replaceChildren(...list.slice(-6).reverse().map(l => { const r = el('div', 'row'); r.append(el('i', '', l.n), el('span', '', fmt(l.t)), el('span', !l.ok ? 'down' : l.t === best ? 'fast' : '', !l.ok ? tr('Deleted') : l.t === best ? tr('Best') : '')); return r; })); }
  settings() {
    $('o-tabs').replaceChildren(...Object.keys(SETTINGS).map(t => { const b = el('button', '', tr(t)); b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(this.page === t)); b.dataset.page = t; return b; }));
    const L = $('o-list'), keep = L.scrollTop; L.replaceChildren(...SETTINGS[this.page].filter(([k]) => k !== 'buzz' || navigator.vibrate).map(([k, name, vals, help]) => {
      const n = el('div', 'set card'), hd = el('div', 'hd'), now = this.set[k], sw = vals.length === 2 && vals.some(v => ['off', 'low'].includes(v[0])) && vals[1][0] === 'off', pick = (v, t) => { const b = el('button', '', t); b.dataset.opt = k; b.dataset.val = v; return b; }; hd.append(el('span', '', name));
      if (sw) { const b = pick(now === 'off' ? vals[0][0] : 'off'); b.className = 'switch'; b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', String(now !== 'off')); b.setAttribute('aria-label', name); hd.append(b); n.classList.add('sw'); n.append(hd, el('p', '', help)); }
      else { const g = el('div', 'seg'); g.setAttribute('role', 'radiogroup'); g.setAttribute('aria-label', name); g.append(...vals.map(v => { const b = pick(v[0], v[1]); b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String((vals.some(q => q[0] === now) ? now : vals[0][0]) === v[0])); return b; })); n.append(hd, el('p', '', help), g); }
      return n; })); L.scrollTop = keep;
    if (this.page === 'This phone') this.phone(L);
    if (this.page === 'Picture and sound') { const c = el('p'); c.id = 'o-credits'; c.innerHTML = `${tr('Keyboard: arrows or WASD, E and Q for gears, space for boost, F for DRS, R to recover, P to pause. Game controllers work too.')}<br><span lang="en" dir="ltr">Shapes of the circuits: map data © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a> (ODbL), by way of <a href="https://overturemaps.org">Overture Maps</a>; <a href="https://github.com/TUMFTM/racetrack-database">TUMFTM racetrack database</a> (LGPL-3.0); <a href="https://github.com/bacinger/f1-circuits">f1-circuits</a> (MIT); heights from <a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md">Mapzen terrain tiles</a>, for Europe produced using Copernicus data and information funded by the European Union. Skies, ground and tree scans: <a href="https://polyhaven.com">Poly Haven</a> (CC0). Music and workshop sounds: played with recorded instruments from <a href="https://github.com/sgossner/VSCO-2-CE">VSCO 2 Community Edition</a> and <a href="https://github.com/sgossner/VCSL">VCSL</a> (CC0). Rain, thunder and crowd recordings: by way of <a href="https://github.com/remvze/moodist">Moodist</a> (CC0 and Pixabay Content License). Typeface: Saira (OFL). Drawn with three.js. Earth from orbit: NASA Blue Marble and Black Marble, by way of <a href="https://github.com/vasturiano/three-globe">three-globe</a> (MIT).</span><br>${tr('Volta Ràpida is an independent game. It is not made, endorsed or approved by any championship, governing body, team, manufacturer, driver or circuit. Teams, drivers, sponsors and circuit names are invented.')}<br>${tr('Nothing about you is collected: your progress stays on this device.')}<br><a href="LICENSES.txt" target="_blank" rel="noopener">${tr('All licences')}</a>`; L.append(c); }
  }
  /** Installing, playing without a connection, and moving progress to another phone. */
  phone(L) {
    const card = (h, p) => { const n = el('div', 'set card wide'), d = el('div', 'hd'); d.append(el('span', '', h)); n.append(d); if (p) n.append(el('p', '', p)); L.append(n); return n; }, acts = (n, ...b) => { const a = el('div', 'acts'); a.append(...b); n.append(a); }, press = (t, act, go) => { const b = el('button', 'pill' + (go ? ' go' : ''), t); b.dataset.do = act; return b; };
    if (WEB && !INSTALLED) {
      if (app.asked) acts(card(tr('Put the game on this phone'), tr('It gets its own icon and opens full screen.')), press(tr('Install'), 'install', true));
      else if (APPLE) { const n = card(tr('Put the game on this phone')), o = el('ol', 'steps'); o.innerHTML = `<li><b><svg viewBox="0 0 24 24"><path d="M12 15V3M8 6.500 12 3l4 3.500M7 10H5v11h14V10h-2"/></svg>${tr('Share')}</b>${tr('In Safari, tap the share button.')}</li><li><b><svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/></svg>${tr('Add to Home Screen')}</b>${tr('Scroll down the list to find it.')}</li><li><b><svg viewBox="0 0 24 24"><path d="M5 13l4.500 4.500L19 7"/></svg>${tr('Open the icon')}</b>${tr('It opens full screen, like any app.')}</li>`; n.append(o); }
    }
    if (WEB) { const n = card(app.part >= 1 ? tr('Ready to play without a connection') : tr('Saving the game for playing offline'), app.part >= 1 ? tr('All 23 circuits are on this phone.') : tr('Leave the game open for a moment. It carries on the next time if you close it.')); if (app.part < 1) { const f = el('div', 'fill'), i = el('i'); i.style.width = app.part * 100 + '%'; f.append(i); n.append(f); } if (app.fresh) acts(n, press(tr('Update now'), 'renew', true)); }
    acts(card(tr('Take your progress with you'), tr('Copies your licence, medals, best laps, ghosts and championship as a piece of text. Paste it into the game somewhere else.')), press(tr('Copy my progress'), 'export', !WEB));
    { const q = this.kept('ran'), f = this.kept('fault'), n = card(tr('How it runs here'), q ? '' : tr('Drive for a moment and the numbers of that drive are shown here.')); if (q || f) { const t = el('div', 'nums'); t.append(...this.numbers().map(s => el('span', '', s))); n.append(t); acts(n, press(tr('Copy these numbers'), 'report')); } }
    const n = card(tr('Bring progress in'), tr('This replaces everything saved here.')), t = el('textarea'); t.id = 'o-code'; t.placeholder = tr('Paste the text here'); t.autocapitalize = 'off'; t.spellcheck = false; t.setAttribute('aria-label', tr('Progress text')); t.value = this.code || ''; t.addEventListener('input', () => { this.code = t.value; }); n.append(t); acts(n, press(this.swap ? tr('Replace what is saved here') : tr('Use this progress'), 'import', !!this.swap)); if (this.said) n.append(el('p', 'said', this.said));
  }
  /** The last drive in a few lines, for whoever has to find out why it did not run well. */
  kept(k) { try { return JSON.parse(localStorage.getItem('volta.' + k)); } catch { return null; } }
  numbers() {
    const q = this.kept('ran'), f = this.kept('fault'), L = []; if (q) L.push(tr`${q.fps} pictures a second`, tr`One in a hundred took ${q.p99} ms`, tr`Slowest ${q.worst} ms`, tr`Work per picture ${q.work} ms`, tr`Picture: ${q.kind}, ${q.size}`, tr`Screen ${q.area}, ${q.px} dots a point`, q.load ? tr`${q.track}, loaded in ${q.load} s` : q.track); if (q?.why) L.push(tr`Made lighter: ${q.why}, ${q.cuts}`); if (f) L.push(tr`Last fault: ${f.where}, ${f.what}`); return L;
  }
  hint(k) { for (const p of Object.values(SETTINGS)) for (const s of p) if (s[0] === k) return s[3]; }

  /* ---------- driving ---------- */
  /** level: more important messages push the others out. colour: the bar in front. */
  /** Takes a message back, if it is still the one on show. */
  unsay(t) { if ($('say').textContent !== t) return; clearTimeout(this.off); $('say').classList.remove('on'); this.queue = null; }
  say(t, ms = 2200, colour = '', level = 1) { const now = performance.now(), q = this.queue; if (q && q.level > level && now < q.end) return; this.queue = { level, end: now + ms }; const n = $('say'); text('say', t); n.classList.toggle('radio', colour === 'radio'); n.style.setProperty('--c', colour === 'radio' ? 'var(--wet)' : colour || 'var(--paper)'); n.classList.add('on'); clearTimeout(this.off); this.off = setTimeout(() => n.classList.remove('on'), ms); }
  /** Something worth stopping for: a medal, a new grade. */
  moment(a, b, col) { const n = $('moment'); text('m-a', a); text('m-b', b); n.style.setProperty('--c', col); n.classList.add('on'); clearTimeout(this.moff); this.moff = setTimeout(() => n.classList.remove('on'), 3400); }
  /** The offer to take a mistake back. n: how many are left, 0 hides it. */
  offer(n) { if (this.off0 === n) return; this.off0 = n; $('rew').classList.toggle('on', n > 0); if (n) text('rew-n', String(n)); }
  rewinding(on) { $('film').classList.toggle('on', on); if (on) this.offer(0); }
  hush() { $('say').classList.remove('on'); this.queue = null; }
  lamps(n) { $('lamps').classList.toggle('on', n >= 0); this.lampN.forEach((q, i) => q.classList.toggle('lit', i < n)); }
  /** table: everybody in order, each { id, code, team, me, gap }. gap is text. */
  tower(table, on) {
    $('tower').hidden = !on; if (!on) return; const me = table.findIndex(r => r.me);
    const n = table.length, see = 3, tall = 22, from = Math.max(0, Math.min(n - see, me - (see >> 1)));
    table.forEach((r, i) => { let q = this.rows.get(r.id); if (!q) { const d = r.me ? ME : DRIVERS[r.id]; q = el('div', 'tr' + (r.me ? ' me' : r.id === this.rival ? ' riv' : d.man ? ' man' : '')); q.append(el('span', 'p'), bar(d), el('span', 'nm', d.name), el('span', 'gap')); $('tower').append(q); this.rows.set(r.id, q); q._i = i; }
      const k = i - from, vis = k >= 0 && k < see; if (q._k !== k) { q._k = k; q.style.transform = `translateY(${Math.max(-1, Math.min(see, k)) * tall}px)`; } if (q._v !== vis) { q._v = vis; q.classList.toggle('on', vis); }
      if (vis) { text(q.firstChild, String(i + 1)); text(q.lastChild, r.gap); q.lastChild.classList.toggle('hot', !!r.hot); } if (q._i !== i) { if (vis && r.me && q._i !== undefined && this.racing) { q.classList.remove('won', 'lost'); void q.offsetWidth; q.classList.add(i < q._i ? 'won' : 'lost'); } q._i = i; } });
  }
  clearTower() { for (const q of this.rows.values()) q.remove(); this.rows.clear(); }
  delta(d) { const n = $('h-delta'), show = d != null && Math.abs(d) < 60; text('h-d', show ? (d >= 0 ? '+' : '−') + Math.abs(d).toFixed(2) : ''); n.className = d > 0 ? 'slow' : 'fast'; }
}
export { TYRES };
