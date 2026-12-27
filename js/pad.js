// The phone's page when the game runs on a computer: a steering wheel, two pedals and a few buttons, nothing to load and nothing to draw.
import { Input } from './input.js';
import { Link, whole } from './link.js';
import { tr, page } from './lang.js';
const $ = i => document.getElementById(i), stage = $('stage'), mark = new URLSearchParams(location.hash.slice(1)), code = mark.get('k');
page(stage);
const layout = () => { const w = innerWidth, h = innerHeight, up = h > w; stage.classList.toggle('turned', up); stage.style.width = (up ? h : w) + 'px'; stage.style.height = (up ? w : h) + 'px'; }; layout(); addEventListener('resize', layout); addEventListener('orientationchange', () => setTimeout(layout, 350));
const input = new Input(stage), show = p => { if (stage.dataset.p !== p) { stage.dataset.p = p; input.clear(); } }, say = (t, p, b) => { $('t').textContent = t; $('p').textContent = p; $('go').hidden = !b; if (b) $('go').textContent = b; $('alt').hidden = true; show('hello'); };
input.active = false;   // no keyboard here
let link = null, is = { v: 'menu' }, waiting = 0, lock = null, on = false;
const buzz = p => { try { navigator.vibrate?.(p); } catch { /* not offered */ } }, wake = async () => { try { lock ??= await navigator.wakeLock?.request('screen'); lock?.addEventListener('release', () => { lock = null; }); } catch { /* the phone may dim */ } };

if (!whole(code)) say(tr('This page is a controller'), tr('Open the game on a computer, choose “Phone as controller”, and point this phone’s camera at the picture there.'));
else if (mark.get('v') !== '2') say(tr('The computer does not answer'), tr('Reload the game on the computer, choose “Phone as controller” and scan the picture that appears.'));   // its game is of another version
else say('Volta Ràpida', tr('Hold the phone sideways, with both hands, like a steering wheel.'), tr('Start'));
async function start(thumb) {
  try { if (!document.fullscreenElement) document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })?.then(() => screen.orientation?.lock?.('landscape')).catch(() => {}); } catch { /* not offered on this phone */ }
  wake(); if (!thumb) { const r = await input.enableTilt(); if (r !== 'ok') { say(tr('Tilt is switched off'), tr('This page was refused access to your phone’s movement. Close it, scan the picture again and allow it, or steer with your thumb.'), tr('Try again')); $('alt').hidden = false; return; } }
  input.useTilt = !thumb; stage.classList.toggle('thumb', !!thumb); input.recentre(); on = true; if (link?.live) { told(); return; } look(); link ??= new Link(code, false, { live() { clearTimeout(waiting); buzz(30); told(); }, lost() { say(tr('The computer is gone'), tr('Leave this page open. It carries on by itself as soon as the game is back.')); }, say: hear });
}
function look() { say(tr('Looking for the computer'), tr('Leave the game open there.')); clearTimeout(waiting); waiting = setTimeout(() => { if (link?.live) return; const p = link?.post; if (!p?.reach) say(tr('No way through'), tr('This network blocks the services that bring the two together. Try another Wi-Fi, or mobile data on the phone.')); else if (link.met) say(tr('Found, but not connected'), tr('The computer answers, but the network keeps the two apart. Put both on the same Wi-Fi and scan the picture again.')); else say(tr('The computer does not answer'), tr('Reload the game on the computer, choose “Phone as controller” and scan the picture that appears.')); waiting = setTimeout(look, 12000); }, 14000); }
$('go').addEventListener('click', () => start(false)); $('alt').addEventListener('click', () => start(true));
function hear(m) { if (m.e === 'centre') input.recentre(); else if (m.e === 'buzz') buzz(m.p); else if (m.e === 'is') { is = m; told(); } }
function told() {
  if (!on || !link?.live) return; show(is.v === 'drive' ? 'drive' : 'menu'); stage.classList.toggle('man', !!is.man); input.straight = !!is.str; input.sens = is.sens || 1; const c = (i, k, v) => $(i).classList.toggle(k, !!v); c('z-drs', 'ready', is.can && !is.drs); c('z-drs', 'lit', is.drs); c('z-boost', 'lit', is.boost); $('z-boost').style.setProperty('--p', is.full ?? 1); $('rew').disabled = !(is.rew > 0); $('rew-n').textContent = is.rew || ''; c('rew', 'on', is.off); $('back').hidden = !is.lost;
}
const tap = (n, m) => n.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); buzz(12); link?.say(m); });
tap($('pause'), { e: 'tap', k: 'pause' }); tap($('rew'), { e: 'tap', k: 'rewind' }); tap($('back'), { e: 'tap', k: 'reset' }); tap($('ok'), { e: 'ok' }); tap($('prev'), { e: 'back' });
for (const b of stage.querySelectorAll('[data-go]')) { let t = 0; const go = () => { buzz(8); link?.say({ e: 'go', d: b.dataset.go }); }; b.addEventListener('pointerdown', e => { e.preventDefault(); go(); clearInterval(t); t = setTimeout(() => { t = setInterval(go, 170); }, 380); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, () => { clearTimeout(t); clearInterval(t); }); }
input.onClick = i => { buzz(14); link?.say({ e: 'click', i }); }; input.onGear = d => { buzz(14); link?.say({ e: 'gear', d }); };
let was = performance.now(), beat = 0; const r3 = v => Math.round(v * 1000) / 1000;
requestAnimationFrame(function turn(now) { requestAnimationFrame(turn); const dt = Math.min(.05, Math.max(.001, (now - was) / 1000)); was = now; if (!link?.live) return; const s = input.read(dt, 40); input.shifts.length = 0; input.taps.length = 0; if (is.v === 'drive' || now - beat > 250) { beat = now; link.now([r3(s.steer), r3(s.throttle), r3(s.brake)]); } });
document.addEventListener('visibilitychange', () => { if (document.hidden) link?.say({ e: 'away' }); else { wake(); input.recentre(); } }); addEventListener('pagehide', () => link?.say({ e: 'away' }));
window.pad = { input, get link() { return link; }, start };
