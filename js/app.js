// The game as an app on the phone: kept for playing without a connection, added to the home screen, and progress that can move between phones.
import { renew as modern } from './old.js';
const HERE = /(^|\.)claude/.test(location.hostname) || self !== top;
/** Running from its own web address, where the browser may keep it as an app. */
export const WEB = !HERE && 'serviceWorker' in navigator;
/** Opened from the home screen. */
export const INSTALLED = navigator.standalone === true || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
export const APPLE = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
/** part: how much of the game is kept on this phone, 0 to 1. fresh: a newer version is ready to take over. */
export const app = { part: 0, fresh: false, asked: null, onchange: null };

let waiting = null; const tell = () => app.onchange?.();
/** Swaps in a newer version. Only call it where nothing is lost. */
export function renew() { waiting?.postMessage('take over'); }
export async function keepOffline() {
  if (!WEB) return; addEventListener('beforeinstallprompt', e => { e.preventDefault(); app.asked = e; tell(); });
  try {
    const had = !!navigator.serviceWorker.controller, reg = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
    navigator.serviceWorker.addEventListener('message', e => { if (e.data?.part >= 0) { app.part = e.data.part; tell(); } });
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) location.reload(); });
    const ready = w => { if (w && reg.active) { waiting = w; app.fresh = true; tell(); } }; ready(reg.waiting);
    reg.addEventListener('updatefound', () => { const w = reg.installing; w?.addEventListener('statechange', () => { if (w.state === 'installed') ready(w); }); });
    if (had) reg.update().catch(() => {});
    const go = (await navigator.serviceWorker.ready).active; go?.postMessage('keep'); navigator.storage?.persist?.().catch(() => {});
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { reg.update().catch(() => {}); reg.active?.postMessage('keep'); } });
  } catch { /* the game still plays, only with a connection */ }
}

/* ---------- progress as a piece of text ---------- */
const SKIP = new Set(['run', 'floor', 'fault', 'mates', 'room']), HEAD = 'VOLTA1.';
const pipe = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
export async function pack() {
  const all = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('volta.') && !SKIP.has(k.slice(6))) all[k.slice(6)] = localStorage.getItem(k); }
  const b = await pipe(new TextEncoder().encode(JSON.stringify(all)), new CompressionStream('deflate-raw')); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192));
  return HEAD + btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
/** Reads a code made by pack(). Returns the saved values, or null if it is damaged or something else. */
export async function unpack(code) {
  try {
    const t = code.replace(/\s+/g, ''); if (!t.startsWith(HEAD)) return null; const s = atob(t.slice(HEAD.length).replace(/-/g, '+').replace(/_/g, '/')), all = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(await pipe(Uint8Array.from(s, c => c.charCodeAt(0)), new DecompressionStream('deflate-raw'))));
    if (!all || typeof all !== 'object' || Array.isArray(all)) return null; for (const [k, v] of Object.entries(all)) { if (!/^[\w-]{1,40}$/.test(k) || typeof v !== 'string') return null; JSON.parse(v); } return all;
  } catch { return null; }
}
export function restore(all) { for (let i = localStorage.length; i--;) { const k = localStorage.key(i); if (k.startsWith('volta.')) localStorage.removeItem(k); } for (const [k, v] of Object.entries(all)) localStorage.setItem('volta.' + k, v); modern(); }
