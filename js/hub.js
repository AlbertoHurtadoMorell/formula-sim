// The championship as the player sees it: the garage with the car to work on, the sponsor's table, and everything that is shown between two races.
import { CIRCUITS, SKY, drivers, over, rounds, venueOf, skyOf, place } from './season.js';
import { tr, many, laps } from './lang.js';
import { DRIVERS, ME, TEAMS } from './field.js';
import { HATS, helmet } from './cars.js';
import { AT, FEEL, HOME, PARTS, PART, TOP, WISH, buy, feel, money, needsDeal, offers, price, settle, sign, KEEP, another, chapter, saved } from './team.js';
import { $, el, outline, shape, text, dotColour } from './ui.js';

const P = { coin: 'M12 4a8 8 0 1 0 .01 0M14.600 9.200c-3-1.700-5.600 0-5.600 2.800s2.600 4.500 5.600 2.800M8 11.200h4M8 13h4', flag: 'M5 21V4.500M5 5c4-2 7 2 14 0v9c-7 2-10-2-14 0', target: 'M12 4a8 8 0 1 0 .01 0M12 8.500a3.500 3.500 0 1 0 .01 0', cup: 'M7.500 4h9v5a4.500 4.500 0 0 1-9 0zM7.500 6H4.500c0 3 1 4.700 3.300 5M16.500 6h3c0 3-1 4.700-3.300 5M12 13.500V17M8.500 20h7M10 20c0-2 1-3 2-3s2 1 2 3', duel: 'M4 8h11M12 5l3 3-3 3M20 16H9M12 13l-3 3 3 3', shield: 'M12 3.500l7 2.500v5.500c0 4.500-3 7.300-7 9-4-1.700-7-4.500-7-9V6zM9 12l2.200 2.200L15.200 10', up: 'M6 14l6-6 6 6M6 19l6-6 6 6', watch: 'M12 6a7.500 7.500 0 1 0 .01 0M12 10v3.500l2.300 1.500M10 3h4', fix: 'M14.500 6.500a4 4 0 0 0-5 5L4.500 16.500l3 3 5-5a4 4 0 0 0 5-5L15 12l-3-3z', part: 'M9 12h6', rew: 'M4.500 12a7.500 7.500 0 1 0 2.300-5.400M4.500 4.500v3.500h3.500', list: 'M5 19V11M12 19V5M19 19v-5', plus: 'M12 6v12M6 12h12', tick: 'M5.500 12.500l4.300 4.300L18.500 8', hand: 'M4 20c3-6 5-12 8-14 2-1 2 2 0 5s-3 6-1 6 3-3 5-3 1 2 4 2',
  sun: 'M12 8a4 4 0 1 0 .01 0M12 3v1.500M12 19.500V21M3 12h1.500M19.500 12H21M5.600 5.600l1.100 1.100M17.300 17.300l1.100 1.100M5.600 18.400l1.100-1.100M17.300 6.700l1.100-1.100', cloud: 'M7 18h10a4 4 0 0 0 .6-7.950A6 6 0 0 0 6.200 11.100 3.500 3.500 0 0 0 7 18z', drop1: 'M7 14.500h10a3.600 3.600 0 0 0 .5-7.150A5.500 5.500 0 0 0 6.300 8.300 3.150 3.150 0 0 0 7 14.500zM10 18l-.7 2M15 18l-.7 2', drop: 'M7 13.500h10a3.600 3.600 0 0 0 .5-7.150A5.500 5.500 0 0 0 6.300 7.300 3.150 3.150 0 0 0 7 13.500zM8.500 17l-1.300 3.500M12.500 17l-1.300 3.500M16.500 17l-1.300 3.500', bolt: 'M7 13.500h10a3.600 3.600 0 0 0 .5-7.150A5.500 5.500 0 0 0 6.300 7.300 3.150 3.150 0 0 0 7 13.500zM12.800 14l-2.600 4h3.600l-2.200 3.500M7.500 17l-1 2.500M17.500 17l-1 2.500' };
const WX = { dry: 'sun', cloud: 'cloud', drizzle: 'drop1', rain: 'drop', storm: 'bolt', dries: 'drop1', turns: 'drop1' };
export const icon = k => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'ic'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', P[k]); s.append(p); return s; };
const box = (cls, ...kids) => { const n = el('div', cls); n.append(...kids.filter(k => k != null)); return n; }, press = (act, cls, ...kids) => { const b = el('button', cls); b.dataset.do = act; b.append(...kids); return b; };
const wet = k => SKY[k].water || SKY[k].live, wish = S => WISH[S.deal.wish], wait = ms => new Promise(r => setTimeout(r, ms));
/** How somebody looks on foot and in the garage. */
export const looks = (id, S) => id === 'me' ? { team: ME.team, no: ME.no, hat: helmet(), row: S?.deal?.row } : { team: DRIVERS[id].team, paint: DRIVERS[id].paint, no: DRIVERS[id].no, hat: HATS[id % HATS.length] };

export class Hub {
  /** c: what the game lends: season (get, set), garage, cinema, sound, ui, cells(), launch(mode), home(), free(), buzz(), result(). */
  constructor(c) { this.c = c; this.k = null; this.run = 0; this.paid = 0; }
  get S() { return this.c.season; }
  save() { this.c.season = this.S; }
  say(k) { this.c.sound.stage(k); }
  /** The cheers of a podium: when the paper falls, and once more when the cup goes up. */
  roar(win) { const run = this.run; this.say('pop'); this.say('cheer'); setTimeout(() => run === this.run && this.say('cheer'), win ? 4600 : 7000); }

  /* ---------- the garage ---------- */
  /** Opens the championship wherever it stands. */
  open(soft = false) {
    const { garage: g, cinema: m, ui } = this.c, S = this.S; this.run++; m.stop(); g.mode = 'car'; g.onDraw = (w, h) => this.pin(w, h); g.car.field[0].team = ME.team; g.dressed(S?.deal?.row ?? null); m.prepare().catch(() => {}); this.sure = false; this.k = null; g.power = 1; $('season').classList.remove('busy'); ui.go('season');
    if (!S) return this.page('new'); if (over(S)) { this.note(); return this.page('end'); } if (needsDeal(S)) { if (!S.offers) { S.offers = offers(S); this.save(); } this.pickd = null; return this.page('deal'); } if (S.fly && !soft && !this.plain) return this.travel(); this.page('hub');
  }
  /** A finished year goes into the book, once. */
  note() { const A = this.c.career, S = this.S; if (!S || !over(S) || !S.results.length) return; const q = chapter(S); A.past ??= []; if (A.past.some(o => o.made === q.made)) return; A.past = [...A.past, q].slice(-40); this.c.keep(A); }
  page(p) {
    const n = $('season'), was = n.dataset.p, g = this.c.garage, S = this.S; n.dataset.p = this.p = p; this.wall = 0; for (const q of n.querySelectorAll('[data-on]')) q.toggleAttribute('hidden', !q.dataset.on.split(' ').includes(p)); if (was !== p && !(was === 'part' && p === 'hub') && p !== 'part') this.c.ui.replay('season');
    text('s-out', p === 'part' || p === 'table' ? tr('Done') : p === 'stay' ? tr('Back') : tr('Leave')); g.off = { hub: [-10, 74], part: [178, 20], deal: [-10, 84], new: [-10, 70], stay: [-10, 60], table: [300, 0], end: [300, 0] }[p]; if (p !== 'part') g.look(p === 'deal' ? 'deal' : 'car'); this.cash();
    this[p]?.(S);
  }
  /** The team's money, counting to where it is now. */
  cash(ms = 0) {
    const N = [$('s-cash').lastElementChild, ...(this.chest ? [this.chest] : [])], to = this.S?.money ?? 0, from = this.seen ?? to, run = ++this.paid, t0 = performance.now(), put = v => { for (const n of N) n.textContent = money(v); }; this.seen = to; if (!ms || from === to) { put(to); return; }
    const go = () => { if (run !== this.paid) return; const k = Math.min(1, (performance.now() - t0) / ms); put(from + (to - from) * (1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(go); }; go();
  }
  new() {
    text('s-title', tr('Championship')); text('s-sub', tr('Win money. Build the car. Take the title.')); const n = $('s-set'); n.replaceChildren(...this.c.cells().map(c => { const b = el('button', 'cell'); b.dataset.cyc = c.key; b.append(el('span', 'lab', c.label), el('b', '', c.value)); return b; }), press('begin', 'start', tr('Start')));
  }
  /** The lights come up over an empty garage: the year begins. */
  async dawn() { const g = this.c.garage, r = ++this.run; g.power = 0; const snd = this.c.sound; snd.dark = true; snd.score(null, { fade: .8 }); snd.ready('garage').catch(() => {}); $('season').classList.add('busy'); await wait(900); for (let i = 1; i <= 5; i++) { if (r !== this.run) { g.power = 1; break; } g.power = i / 5; this.say('lamp'); await wait(i < 3 ? 520 : i < 5 ? 300 : 700); } g.power = 1; snd.dark = false; $('season').classList.remove('busy'); if (r === this.run) this.open(); }

  deal(S) {
    text('s-title', S.round ? tr('New sponsor') : tr('Choose a sponsor')); text('s-sub', ''); $('s-deals').replaceChildren(...S.offers.map((d, i) => { const w = WISH[d.wish], b = press('deal', 'deal card' + (this.pickd === i ? ' on' : '')); b.dataset.i = i; b.append(el('b', 'nm', d.name), box('wish', icon(w.icon), el('span', '', w.text)), box('two', box('', el('span', 'lab', tr('Now')), el('b', '', money(d.fee))), box('', el('span', 'lab', tr('Each time')), el('b', '', '+' + money(d.bonus))))); return b; })); $('s-sign').hidden = this.pickd == null; text('s-sign', tr('Sign')); this.c.garage.dressed(this.pickd == null ? S.deal?.row ?? null : S.offers[this.pickd].row);
  }
  choose(i) { this.pickd = i; this.say('tick'); this.deal(this.S); }
  async signs() { const S = this.S; if (this.pickd == null) return; sign(S, S.offers[this.pickd]); this.pickd = null; this.save(); this.say('coin'); this.cash(900); $('season').classList.add('busy'); await wait(1150); $('season').classList.remove('busy'); if (this.p === 'deal' && this.c.ui.view === 'season') this.open(); }

  hub(S) {
    const id = venueOf(S), C = CIRCUITS[id], sky = skyOf(S), w = el('span', 'wx' + (wet(sky) ? ' wet' : '')), q = S.quali && !S.grid, held = this.c.held(), rows = drivers(S), me = rows.find(r => r.me), h = rows.find(r => r.id === S.rival), all = me.pts + h.pts, at = S.grid ? S.grid.indexOf('me') + 1 : 0; w.append(icon(WX[sky]), SKY[sky].short || SKY[sky].name);
    const next = box('cell nx', outline(id), box('', box('lab', tr`Round ${S.round + 1} of ${rounds(S).length}`), el('b', '', C.name), box('sub', w, laps(S.laps)))), bar = box('vs', el('i')); bar.style.setProperty('--k', all ? me.pts / all : .5); bar.style.setProperty('--c', dotColour(h.team));
    const duel = press('board', 'cell du'); duel.append(box('lab', tr('You'), el('span', '', h.name)), bar, box('pt num', el('b', '', me.pts), el('b', '', h.pts))); const sp = box('cell sp', box('lab', S.deal.name), box('wish', icon(wish(S).icon), el('span', '', wish(S).text)), box('sub', '+' + money(S.deal.bonus)));
    $('s-next').replaceChildren(next, duel, sp, held ? press('carry', 'start', tr('Carry on')) : press(q ? 'quali' : 'round', 'start', q ? tr('Qualify') : tr('Race'))); $('s-skip').hidden = !q || !!held; const O = S.offer, f = $('s-offer'); f.hidden = !O; if (O) f.replaceChildren(box('', el('span', '', O.text), O.pay ? el('small', '', O.pay) : ''), press('rate', 'pill', O.button), press('keep', 'link', tr('Keep'))); if (held || at) $('s-next').lastChild.append(el('small', '', held ? held.o.mode === 'quali' ? tr('lap {0}', 2) : tr`lap ${held.lap}, ${place(held.pos)}` : tr`from ${place(at)}`)); this.dots();
  }
  /** The six parts on the car. */
  dots() {
    const S = this.S, n = $('s-spots'), win = this.p === 'stay'; n.replaceChildren(...PART.map(k => { const c = win ? 1e9 : price(S, k), can = win ? this.stays.includes(k) : c != null && c <= S.money, b = press('part', 'dot' + (can ? ' can' : '') + (c == null ? ' max' : '') + (this.k === k ? ' on' : '')), s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); b.dataset.i = k; if (win && !S.parts[k]) b.classList.add('no'); b.setAttribute('aria-label', tr`${PARTS[k].name}, level ${S.parts[k]} of ${TOP}` + (can ? win ? tr(', stays') : tr(', upgrade available') : '')); s.setAttribute('viewBox', '0 0 48 48');
      for (let i = 0; i < TOP; i++) { const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'), a = (i / TOP) * 6.283 - 1.571 + .16, e = ((i + 1) / TOP) * 6.283 - 1.571 - .16; p.setAttribute('d', `M${24 + 20 * Math.cos(a)} ${24 + 20 * Math.sin(a)}A20 20 0 0 1 ${24 + 20 * Math.cos(e)} ${24 + 20 * Math.sin(e)}`); if (i < S.parts[k]) p.setAttribute('class', 'f'); s.append(p); } b.append(s, icon(win ? (can ? 'tick' : 'part') : c == null ? 'tick' : 'plus')); return b; })); this.pins = [...n.children];
  }
  pin(w, h) { if (!this.pins || this.c.ui.view !== 'season' || !['hub', 'part', 'stay'].includes(this.p)) return; const s = this.c.garage.spots(w, h), edge = this.p === 'part' ? (this.wall ||= $('s-part').offsetLeft || w * .55) - 28 : w - 26; this.pins.forEach(b => { const [x, y] = s[b.dataset.i], ok = x > 26 && x < edge && y > 30 && y < h - 30; b.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`; b.classList.toggle('off', !ok); }); }

  part(S) {
    const k = this.k, q = PARTS[k], lv = S.parts[k], c = price(S, k), now = feel(S.parts), then = c == null ? now : feel({ ...S.parts, [k]: lv + 1 }), par = 5 + 3.8 * S.round / Math.max(1, rounds(S).length - 1); this.c.garage.look(k);
    const pips = box('lv', ...Array.from({ length: TOP }, (_, i) => el('i', i < lv ? 'f' : i === lv ? 'n' : ''))), bars = box('bars', ...FEEL.map(([f, name]) => { const up = then[f] > now[f] + .01, r = box('br' + (up ? ' up' : ''), el('span', '', name), box('gauge', el('i'), el('u'), el('s'))); r.style.setProperty('--a', now[f] / 10); r.style.setProperty('--b', then[f] / 10); r.style.setProperty('--p', par / 10); return r; }));
    const can = c != null && c <= S.money, go = press('fit', 'prime' + (can ? '' : ' no'), ...(c == null ? [tr('Finished')] : [el('span', '', can ? tr('Fit') : tr('Not yet')), el('b', 'num', money(c))])); go.disabled = !can; $('s-part').replaceChildren(el('h2', '', q.name), pips, bars, box('key', el('s'), tr('Average rival')), go); this.dots();
  }
  show(k) { if (this.p === 'part' && this.k === k) return; this.k = k; this.say('tick'); this.page('part'); }
  async fit() {
    const S = this.S, k = this.k, run = ++this.run; if (!k || !buy(S, k)) return; this.save(); this.say('coin'); this.cash(700); const n = $('season'); n.classList.add('busy'); await this.c.garage.fit(k, w => { this.say(w); if (w === 'bolt') this.c.buzz(24); }); n.classList.remove('busy'); if (run === this.run && this.p === 'part') this.part(S);
  }
  table() { this.c.ui.table(this.S); $('s-acts').replaceChildren(press('out', 'prime', tr('Done')), press(this.sure ? 'fresh' : 'erase', 'link', this.sure ? tr('Tap again to erase') : tr('Start over'))); text('s-title', ''); }
  end(S) {
    const me = drivers(S).find(d => d.me); this.c.ui.table(S); text('s-title', me.pos === 1 ? tr('Champion') : place(me.pos)); text('s-sub', [many(me.pts, '{0} point', '{0} points'), many(me.wins, '{0} win', '{0} wins'), many(me.podiums, '{0} podium', '{0} podiums')].join(tr(', ')));
    $('s-acts').replaceChildren(press('winter', 'prime', tr('Next season')), press('out', 'pill', tr('Leave')), press(this.sure ? 'fresh' : 'erase', 'link', this.sure ? tr('Tap again to erase') : tr('Start over')));
  }
  /** Winter: two parts of the old car stay on the new one. */
  winter() { const S = this.S, best = PART.filter(p => S.parts[p]).sort((a, b) => S.parts[b] - S.parts[a] || PARTS[b].cost - PARTS[a].cost); this.stays = best.slice(0, KEEP); this.k = null; if (!best.length) { this.renew(); return; } this.c.garage.look('car'); this.page('stay'); }
  stay(S) {
    const n = this.stays.length, most = Math.min(KEEP, PART.filter(p => S.parts[p]).length); text('s-title', tr`Season ${(S.year || 1) + 1}`); text('s-sub', (most > 1 ? tr('Choose two parts to keep.') : tr('One part stays.')) + ' ' + tr`${money(saved(S))} comes along, the rest builds the new car.`); $('s-next').replaceChildren(); const go = $('s-sign'); go.hidden = n < most; text('s-sign', tr('Start')); this.dots();
  }
  /** One of the dots on the car. */
  dot(k) { if (this.p !== 'stay') { this.show(k); return; } if (!this.S.parts[k]) return; this.say('tick'); const L = this.stays; this.stays = L.includes(k) ? L.filter(p => p !== k) : [...L, k].slice(-KEEP); this.stay(this.S); }
  /** The new year begins with the lamps. */
  renew() { this.c.season = another(this.S, this.stays || [], this.c.rate(this.S)); this.stays = null; this.S.fly = true; this.save(); this.seen = this.S.money; this.dawn(); }
  /** The button in the corner: one step back. */
  out() { if (this.p === 'stay') this.page('end'); else if (this.p === 'part' || (this.p === 'table' && !over(this.S))) { this.k = null; this.page('hub'); } else { this.run++; this.c.home(); } }

  /* ---------- before the lights ---------- */
  /** Who to beat today, over the pictures of the grid. */
  faceoff(goal, at, order) {
    const S = this.S, h = DRIVERS[S.rival], q = order.indexOf(S.rival) + 1, side = (n, team, no, pos, cls) => { const d = box('sd ' + cls, el('b', 'no num', no), box('', el('b', '', n), el('span', '', place(pos)))); d.style.setProperty('--c', dotColour(team)); return d; }, duel = S.duel || [0, 0];
    $('g-vs').replaceChildren(side(tr('You'), ME.team, ME.no, at, 'l'), box('sc num', el('b', '', duel[0]), el('i', '', '–'), el('b', '', duel[1])), side(h.name, h.team, h.no, q, 'r')); $('g-want').replaceChildren(box('chip', icon('target'), goal === 1 ? tr('Win') : tr`${place(goal)} or better`), S.deal ? box('chip', icon(wish(S).icon), wish(S).text) : '');
  }

  /* ---------- after the flag ---------- */
  /** r: see settle() in team.js. The season has already noted the result. */
  async after(r) {
    const S = this.S, m = this.c.cinema, run = ++this.run; this.r = r; this.seen = S.money; const L = this.last = settle(S, r); S.fly = !over(S); this.save(); this.note(); this.c.ui.go('cine'); this.c.rest(); this.step('wait'); if (this.plain) return this.board(); try { await Promise.race([m.prepare(), wait(6000).then(() => { throw new Error('late'); })]); } catch { if (run === this.run) this.board(); return; }
    if (run !== this.run) return; const id = rounds(S)[S.round - 1], who = L.order.map(i => looks(i, S)), mine = r.pos <= 3 ? r.pos : 0; mine ? m.podium({ who, mine, name: CIRCUITS[id].name }) : m.pen({ pos: r.pos, me: looks('me', S) }); this.step('pay'); this.c.sound.score(mine ? 'podium' : 'home', { fade: .6 }); if (mine) setTimeout(() => run === this.run && this.roar(mine === 1), 1200);
  }
  step(q) { this.q = q; this.shown = false; this.done = false; const n = $('cine'); n.dataset.q = q; n.classList.remove('in'); for (const o of n.querySelectorAll('[data-on]')) o.toggleAttribute('hidden', !o.dataset.on.split(' ').includes(q)); this.c.cinema.want = 0; }
  /** Called with every picture while a scene is on. */
  tick() { if (this.shown || !['pay', 'fly', 'crown'].includes(this.q) || !this.c.cinema.settled) return; this.shown = true; $('cine').classList.add('in'); if (this.q === 'pay') this.pay(); else this.done = true; }
  async pay() {
    const L = this.last, run = this.run, n = $('c-pay'), me = L.pos, up = L.start - me; this.c.cinema.want = 235; const rows = L.lines.map(([ic, t, v, ok]) => { const d = box('ln' + (ok ? ' ok' : v < 0 ? ' bad' : ' off'), icon(ic), el('span', '', t), el('b', 'num', v ? (v > 0 ? '+' : '') + money(v) : '–')); return d; }), had0 = el('b', 'num have', money(this.seen ?? 0)), sum = box('ln sum', icon('coin'), had0, el('span', ''), el('b', 'num', money(0))); this.chest = had0;
    n.replaceChildren(box('hd', el('h2', '', place(me)), up ? el('i', up > 0 ? 'up' : 'down', `${up > 0 ? '▲' : '▼'} ${Math.abs(up)}`) : null), ...rows, sum); let had = 0; await wait(380);
    for (let i = 0; i < rows.length; i++) { if (run !== this.run) return; rows[i].classList.add('on'); const v = L.lines[i][2]; if (v) { had += v; this.say(v > 0 ? 'chip' : 'back'); } sum.lastChild.textContent = (had > 0 ? '+' : '') + money(had); if (!this.fast) await wait(v ? 430 : 260); } if (run !== this.run) return; sum.classList.add('on'); this.say('coin'); this.cash(900); this.fast = false; this.done = true;
  }
  /** Everybody's points before the race, then the race's own points, then the new order. */
  async board() {
    const S = this.S, run = ++this.run, a = drivers(S, S.results.length - 1), b = drivers(S), n = $('c-std'), one = new Map(b.map(d => [d.id, d])), riv = this.last.met.id; this.step('board'); text('c-rd', tr`After round ${S.results.length} of ${rounds(S).length}`); $('cine').classList.add('in'); const at = (q, i) => { q.style.setProperty('--x', Math.floor(i / 10)); q.style.setProperty('--y', i % 10); };
    const rows = a.map((d, i) => { const q = box('rw' + (d.me ? ' me' : d.id === S.rival ? ' riv' : ''), el('span', 'p num', i + 1), el('i', 'bar'), el('span', 'nm', d.name), el('i', 'ad num', ''), el('b', 'num', d.pts)); q.children[1].style.background = dotColour(d); if (d.id === S.rival) q.children[2].append(icon('duel')); at(q, i); q.d = d; return q; }); n.replaceChildren(...rows); await wait(650); if (run !== this.run) return;
    for (const q of rows) { const g = one.get(q.d.id).pts - q.d.pts; if (g) q.children[3].textContent = '+' + g; } this.say('chip'); if (!this.fast) await wait(750); if (run !== this.run) return; const t0 = performance.now(), roll = () => { const k = Math.min(1, (performance.now() - t0) / 700); for (const q of rows) { const e = one.get(q.d.id); q.children[4].textContent = Math.round(q.d.pts + (e.pts - q.d.pts) * k); } if (k < 1) requestAnimationFrame(roll); }; roll();
    b.forEach((d, i) => { const q = rows.find(o => o.d.id === d.id), was = a.findIndex(o => o.id === d.id); at(q, i); q.children[0].textContent = i + 1; if (i !== was) { q.classList.add(i < was ? 'won' : 'lost'); q.children[2].append(el('i', 'mv num', `${i < was ? '▲' : '▼'}${Math.abs(i - was)}`)); } }); this.say('swish'); if (riv !== S.rival) { const h = box('rv', icon('duel'), tr`New rival: ${DRIVERS[S.rival].name}`); n.append(h); } await wait(this.fast ? 200 : 900); this.fast = false; if (run === this.run) this.done = true;
  }
  /** The end of the year: the three best of the season on the steps. */
  crown() { const S = this.S, d = drivers(S), i = d.findIndex(q => q.me); this.run++; this.c.cinema.podium({ who: d.slice(0, 3).map(q => looks(q.id, S)), mine: i < 3 ? i + 1 : 0, name: i ? d[0].name : TEAMS[ME.team].name }); this.step('crown'); text('c-cr', i ? place(i + 1) : tr('World champion')); this.c.sound.score('crown', { fade: .5 }); if (i < 3) { const run = this.run; setTimeout(() => run === this.run && this.roar(true), 1200); } }
  /** The flight to the next round. */
  async travel() {
    const S = this.S, m = this.c.cinema, run = ++this.run, id = venueOf(S), C = CIRCUITS[id], sky = skyOf(S); this.c.ui.go('cine'); this.step('wait'); this.c.free(); try { await Promise.race([m.prepare(), wait(6000).then(() => { throw new Error('late'); })]); } catch { if (run === this.run) this.land(); return; } if (run !== this.run) return;
    const w = el('span', 'wx' + (wet(sky) ? ' wet' : '')); w.append(icon(WX[sky]), SKY[sky].short || SKY[sky].name); { const c = $('c-map'); for (const n of c.children) n.setAttribute('d', shape(id)); } $('c-land').replaceChildren(box('lab', tr`Round ${S.round + 1} of ${rounds(S).length}`), el('h2', '', C.name), box('facts', w, el('span', '', tr(C.when)), el('span', '', laps(S.laps))));
    m.fly({ from: S.round ? AT[rounds(S)[S.round - 1]] : HOME, to: AT[id], id, night: C.when === 'Night' ? 1 : C.when === 'Dusk' ? 2 : 0 }); this.step('fly'); this.c.sound.score('flight', { from: Math.max(0, 4.5 - m.on.land), fade: .6 });
  }
  land() { const S = this.S; S.fly = false; this.save(); this.c.cinema.day?.dispose(); this.c.cinema.night?.dispose(); this.open(); }
  /** A scene that this phone cannot draw is left out from here on; the championship goes on without it. */
  bail() { this.plain = true; this.run++; this.c.cinema.stop(); if (this.q === 'fly') this.land(); else if (this.q === 'pay') this.board(); else { this.c.done(); this.open(); } }
  /** A tap anywhere: first it finishes what is moving, then it goes on. */
  tap() {
    if (this.q === 'wait') return; const m = this.c.cinema; if (this.q !== 'board' && !m.settled) { m.settle(); return; } if (!this.done) { this.fast = true; return; } this.fast = false; const S = this.S; this.say('tick');
    if (this.q === 'pay') { this.run++; this.board(); } else if (this.q === 'board') { if (over(S)) { this.c.cinema.ready && !this.plain ? this.crown() : (this.c.done(), this.open()); } else { this.run++; this.c.done(); this.open(); } } else if (this.q === 'crown') { this.c.done(); this.open(); } else if (this.q === 'fly') this.land();
  }
}
