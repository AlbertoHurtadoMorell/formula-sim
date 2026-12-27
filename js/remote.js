// The computer's side of the phone controller: the picture to scan, and what the phone sends turned into driving and into steps through the menus.
import { Link, secret, whole } from './link.js';
import { move, press, clear } from './reach.js';
import { tr, LANG } from './lang.js';
import { $, text } from './ui.js';
import { WEB } from './app.js';
/** Only a computer needs it, and only the game at its own address may talk to other devices. */
export const CAN = WEB && typeof RTCPeerConnection === 'function' && !matchMedia('(pointer: coarse)').matches;
export class Remote {
  /** c: { stage, ui, input, view(), state(), back(), idle(), pause(), wake() }. */
  constructor(c) { this.c = c; this.live = false; this.quiet = 0; this.told = ''; let k = null; try { k = sessionStorage.getItem('volta-pad'); } catch { /* private mode */ } if (whole(k)) this.start(k); }
  start(k) { if (this.link) return; this.code = k; this.link = new Link(k, true, { live: () => this.came(), lost: () => this.went(), now: a => this.steer(a), say: m => this.heard(m) }); }
  /** The page with the picture to scan. */
  async show() {
    if (!this.link) { const k = secret(); try { sessionStorage.setItem('volta-pad', k); } catch { /* then only for this page */ } this.start(k); }
    const url = `${new URL('phone.html', location.href).href.split(/[?#]/)[0]}#k=${this.code}&l=${LANG}&v=2`; if (this.drawn !== url) { const { renderSVG } = await import('../lib/uqr.js'); $('pr-pic').innerHTML = renderSVG(url, { border: 2, ecc: 'M', pixelSize: 8 }); $('pr-pic').dataset.url = url; this.drawn = url; } this.paint();
  }
  paint() { text('pr-say', this.live ? tr('Your phone is the controller now.') : tr('Waiting for your phone')); $('pair').classList.toggle('ok', this.live); $('padbtn')?.classList.toggle('ok', this.live); this.c.stage.classList.toggle('far', this.live); }
  came() { this.live = true; this.told = ''; this.quiet = 0; this.paint(); this.c.wake(true); this.c.ui.toast(tr('Your phone is the controller now.'), 2600); if (this.c.view() === 'pair') setTimeout(() => { if (this.live && this.c.view() === 'pair') this.c.back(); }, 1300); }
  went() { this.live = false; this.c.input.far = null; clear(); this.paint(); if (this.c.view() === 'drive') this.c.pause(); this.c.ui.toast(tr('The phone is gone. Open its page again and it carries on.'), 7000); }
  steer([, s, g, b]) { this.quiet = 0; const f = this.c.input.far, far = !this.link.direct; this.aim = +s || 0; this.c.input.far = { steer: far && f ? f.steer : this.aim, gas: +g || 0, brk: +b || 0, t: performance.now(), keep: far ? 1300 : 450 }; }
  heard(m) {
    const I = this.c.input; this.quiet = 0; if (m.e === 'away') { I.far = null; if (this.c.view() === 'drive') this.c.pause(); return; }
    if (m.e === 'gear') I.shifts.push(m.d > 0 ? 1 : -1); else if (m.e === 'click') I.click(m.i ? 1 : 0); else if (m.e === 'tap' && ['pause', 'rewind', 'reset'].includes(m.k)) I.taps.push(m.k);
    else if (m.e === 'go' && ['left', 'right', 'up', 'down'].includes(m.d)) move(this.c.stage, m.d); else if (m.e === 'ok') { if (press(this.c.stage) === null) this.c.idle(); } else if (m.e === 'back') this.c.back();
  }
  /** Once a frame: what the phone has to know, sent only when it changes. */
  tick() {
    if (!this.live) return; const v = this.c.view(), now = performance.now(); if (v === 'drive') clear(); // Silence is counted in pictures drawn, so a computer that was busy loading does not blame the phone.
    this.quiet += Math.min(100, now - (this.was || now)); const dt = Math.min(.1, (now - (this.was || now)) / 1000); this.was = now; const f = this.c.input.far; if (f && !this.link.direct) f.steer += (this.aim - f.steer) * Math.min(1, dt * 22);   // the long way round brings fewer pictures of the hands
    if (v === 'drive' && this.quiet > (this.link.direct ? 1500 : 3000)) { this.quiet = 0; this.c.input.far = null; this.c.pause(); }
    if (now - (this.t || 0) < 90) return; this.t = now; const s = this.c.state(), k = JSON.stringify(s); if (k !== this.told) { this.told = k; this.link.say({ e: 'is', ...s }); }
  }
  centre() { this.link?.say({ e: 'centre' }); }
  buzz(p) { if (this.live) this.link.say({ e: 'buzz', p }); }
}
