// Keeps the whole game on the phone, so it opens at once and plays without a connection. Written by tools/pack.mjs: change tools/sw.template.js, not sw.js.
const FILES = /*FILES*/{}, FIRST = /*FIRST*/[], BOX = 'volta', BASE = new URL('./', self.location).href;
const key = p => BASE + p + '?v=' + FILES[p];
/** Fetches one file and keeps it only if it is the one this version was made with. */
async function fetchFile(p) {
  for (const cache of ['no-cache', 'reload']) { const r = await fetch(BASE + p, { cache }); if (!r.ok) continue; const b = await r.arrayBuffer(), h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map(v => v.toString(16).padStart(2, '0')).join('');
    if (h.startsWith(FILES[p])) return new Response(b, { headers: { 'content-type': r.headers.get('content-type') || '', 'content-length': b.byteLength } }); }
  throw new Error('not the expected file: ' + p);
}
async function keep(p, box) { if (!await box.match(key(p))) await box.put(key(p), await fetchFile(p)); }
let busy = null;
/** The rest of the game, a few files at a time, telling the page how far it is. */
function rest() {
  return busy ??= (async () => { const box = await caches.open(BOX), all = Object.keys(FILES), have = new Set((await box.keys()).map(r => r.url)), todo = all.filter(p => !have.has(key(p))); let n = all.length - todo.length, bad = 0;
    const say = async () => { for (const c of await self.clients.matchAll({ includeUncontrolled: true })) c.postMessage({ part: n / all.length }); }; await say();
    await Promise.all([0, 1, 2].map(async () => { for (let p; (p = todo.shift());) { try { await keep(p, box); n++; } catch { if (++bad > 6) return; } if (n % 4 === 0 || !todo.length) await say(); } })); await say();
  })().finally(() => { busy = null; });
}
self.addEventListener('install', e => e.waitUntil((async () => { const box = await caches.open(BOX); await Promise.all(FIRST.map(p => keep(p, box))); })()));
self.addEventListener('activate', e => e.waitUntil((async () => { const box = await caches.open(BOX), good = new Set(Object.keys(FILES).map(key)); for (const r of await box.keys()) if (!good.has(r.url)) await box.delete(r); await self.clients.claim(); })()));
self.addEventListener('message', e => { if (e.data === 'take over') self.skipWaiting(); if (e.data === 'keep') e.waitUntil(rest()); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || !u.href.startsWith(BASE)) return; const p = decodeURI(u.pathname.slice(new URL(BASE).pathname.length)) || 'index.html'; if (p === 'phone-ok') { e.respondWith(new Response(null, { status: 204 })); return; } if (!FILES[p]) return;
  e.respondWith((async () => { if (e.clientId && /\/phone\.html/.test((await self.clients.get(e.clientId))?.url || '')) { try { const r = await fetch(e.request.url, { cache: 'no-cache' }); if (r.ok) return r; } catch { /* then from here */ } }   // the phone as the controller: always the newest
    const box = await caches.open(BOX), hit = await box.match(key(p)); if (hit) return hit; try { const r = await fetchFile(p); e.waitUntil(box.put(key(p), r.clone())); return r; } catch { return fetch(e.request); } })());
});
