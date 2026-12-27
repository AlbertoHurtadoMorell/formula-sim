// The phone as the controller of a game that runs on a computer. The two find each other through a public message service, then talk to each other directly. Where a network does not let them, the same service passes the driving on.
// The picture on the computer carries 16 random bytes. They give both the place to meet and the key that locks every message, so the service in between sees neither.
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), raw = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
export const secret = () => b64(crypto.getRandomValues(new Uint8Array(16)));
export const whole = s => /^[\w-]{22}$/.test(s || '');
const hash = async (s, what) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(what + s)));
const hex = b => [...b].map(v => v.toString(16).padStart(2, '0')).join('');

/** Messages between two devices that share a secret, by two services at once, so one may be out of order. host: the computer. */
class Post {
  constructor(code, host, got) { this.host = host; this.got = got; this.seen = new Set(); this.me = 'p' + hex(crypto.getRandomValues(new Uint8Array(10))); this.out = this.in = Promise.resolve(); this.open = this.start(code); }
  async start(code) {
    this.key = await crypto.subtle.importKey('raw', raw(code), 'AES-GCM', false, ['encrypt', 'decrypt']); this.room = 'v' + hex((await hash(code, 'volta place ')).slice(0, 14)); this.token = hex((await hash(code, 'volta token ')).slice(0, 6)); if (this.shut) return; this.listen(); this.call();
  }
  /** Is there any service that can be reached? */
  get reach() { return this.ws?.readyState === 1 || this.es?.readyState === 1; }
  /** Can the switchboard carry the driving? */
  get wire() { return this.ws?.readyState === 1; }
  /** The first service: a line of text left at an address, and read there. */
  listen() {
    if (this.shut) return; let s; const again = () => { if (this.es !== s || s.readyState !== 2) return; this.es = null; setTimeout(() => this.listen(), 6000); };   // 2: the browser has given up by itself
    try { s = this.es = new EventSource(`https://ntfy.sh/${this.room}/sse`); } catch { return; } s.onerror = again; s.onmessage = e => { try { const m = JSON.parse(e.data); if (m.event === 'message') this.read(m.message); } catch { /* not for us */ } };
  }
  /** The second: a switchboard that hands a message to a name. It greets a name only the first time, so nothing may wait for its greeting. */
  call() {
    if (this.shut) return; let w; const again = () => { if (this.ws === w && !this.shut) { this.ws = null; clearInterval(this.beat); setTimeout(() => this.call(), 2500); } };
    try { w = this.ws = new WebSocket(`wss://0.peerjs.com/peerjs?key=peerjs&id=${this.host ? this.room : this.me}&token=${this.host ? this.token : this.me}&version=1.5.4`); } catch { return; }
    w.onopen = () => { if (this.ws !== w) return; clearInterval(this.beat); this.beat = setInterval(() => { if (w.readyState === 1) w.send('{"type":"HEARTBEAT"}'); }, 5000); const h = this.held; this.held = null; h?.(); };
    w.onmessage = e => { try { const m = JSON.parse(e.data); if (m.payload?.m) this.read(m.payload.m, m.src); } catch { /* not for us */ } }; w.onclose = w.onerror = again;
  }
  read(t, src) { this.in = this.in.then(() => this.unlock(t, src)); }
  async unlock(t, src) {
    try { if (typeof t !== 'string' || t.length > 9000 || this.seen.has(t)) return; const b = raw(t), m = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, this.key, b.slice(12)))); if (this.shut || m.host === this.host || Math.abs(Date.now() - m.at) > 432e5) return; this.seen.add(t); if (this.seen.size > 200) this.seen.delete(this.seen.values().next().value); this.got(m, src); } catch { /* somebody else's message, or a damaged one */ }
  }
  /** to: the name at the switchboard. wire: by the switchboard alone, now or never. */
  send(m, to, wire) { return this.out = this.out.then(() => this.lock(m, to, wire)).catch(() => {}); }
  async lock(m, to, wire) {
    await this.open; if (this.shut) return; const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.key, new TextEncoder().encode(JSON.stringify({ ...m, host: this.host, at: Date.now() })))), b = new Uint8Array(12 + c.length); b.set(iv); b.set(c, 12); const t = b64(b), dst = this.host ? to : this.room;
    if (dst) { const go = () => { if (this.wire) this.ws.send(JSON.stringify({ type: this.host ? 'OFFER' : 'ANSWER', dst, payload: { m: t } })); }; if (this.wire) go(); else if (!wire) this.held = go; }
    if (!wire && t.length <= 4000) fetch(`https://ntfy.sh/${this.room}?cache=no&firebase=no`, { method: 'POST', body: t }).catch(() => {});   // longer texts it would turn into a file
  }
  close() { this.shut = true; this.es?.close(); clearInterval(this.beat); const w = this.ws; this.ws = null; try { w?.close(); } catch { /* already gone */ } }
}

const ICE = { iceServers: [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }] };
/** Everything the other side needs, in one go. Ways over TCP are left out, and more than eight of a kind: they only make it longer. */
const ready = pc => new Promise(done => { const end = () => { const n = {}; done(pc.localDescription.sdp.split('\r\n').filter(l => { if (!l.startsWith('a=candidate:')) return true; if (/ tcp /i.test(l)) return false; const k = l.split(' typ ')[1]?.split(' ')[0]; return (n[k] = (n[k] || 0) + 1) <= 8; }).join('\r\n')); }; if (pc.iceGatheringState === 'complete') return end(); const t = setTimeout(end, 1800); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); end(); } }); });

/** One end of the line. It is up as soon as the switchboard passes words both ways, and moves to the direct way once that stands. on: { live(), lost(), now(array), say(object) }. */
export class Link {
  constructor(code, host, on) {
    this.code = code; this.host = host; this.on = on; this.live = false; this.direct = false; this.quiet = 0; this.look();
    let was = performance.now(); this.watch = setInterval(() => { const n = performance.now(), d = Math.min(700, n - was); was = n; if (!this.live) return; if (this.direct) { this.quiet = 0; return; } this.wire({ k: 'on' }); this.quiet += d; if (this.quiet > (this.host ? 6000 : 9000)) this.gone(); }, 500);   // time spent frozen, as while a circuit loads, does not count
  }
  look() {
    if (this.done) return; if (!this.post) this.post = new Post(this.code, this.host, (m, src) => this.got(m, src).catch(() => {})); this.id = null; this.met = false; this.last = this.heard = -1; this.seq = this.said = 0;
    if (!this.host) { let n = 0; const ask = () => { if (this.live || this.done || !this.post) return; this.id = null; this.post.send({ k: 'hi', id: this.post.me + '.' + n }); this.asked = setTimeout(ask, n++ < 12 ? 6000 : 15000); }; ask(); }
  }
  wire(m) { if (this.id && this.post?.wire) this.post.send({ ...m, id: this.id }, this.far, true); }
  async got(m, src) {
    if (this.host && m.k === 'hi') {
      const who = String(m.id).split('.')[0]; if (this.id === m.id) { if (src) this.far = src; if (!this.live) this.wire({ k: 'yo' }); return; } if (this.live && this.id.split('.')[0] === who) return;
      if (this.live) { this.up(false); this.on.lost?.(); }   // the phone's page began anew
      this.id = m.id; this.met = true; this.last = this.heard = -1; this.seq = this.said = 0; this.far = who; this.wire({ k: 'yo' });
      const pc = this.fresh(); this.hold(pc.createDataChannel('now', { ordered: false, maxRetransmits: 0 })); this.hold(pc.createDataChannel('say')); await pc.setLocalDescription(await pc.createOffer()); const sdp = await ready(pc); if (this.pc === pc) this.post?.send({ k: 'offer', id: m.id, sdp }, this.far); return;
    }
    if (!this.host && !this.live && ['yo', 'offer'].includes(m.k) && String(m.id).startsWith(this.post?.me + '.') && this.id !== m.id) { this.id = m.id; this.met = true; clearTimeout(this.asked); this.asked = setTimeout(() => { if (!this.live) { this.shut(); this.look(); } }, 15000); }
    if (!m.id || m.id !== this.id) return; this.quiet = 0;
    if (m.k === 'yo' && !this.host) { this.wire({ k: 'go' }); if (this.post.wire) this.up(true); }
    else if (m.k === 'go' && this.host) { if (this.post.wire) this.up(true); }
    else if (m.k === 'now') this.take(m.d); else if (m.k === 'say') this.hear(m.n, m.d);
    else if (m.k === 'answer' && this.host && this.pc?.signalingState === 'have-local-offer') await this.pc.setRemoteDescription({ type: 'answer', sdp: m.sdp });
    else if (m.k === 'offer' && !this.host && this.offered !== m.id) { this.offered = m.id; const pc = this.fresh(); pc.ondatachannel = e => this.hold(e.channel); await pc.setRemoteDescription({ type: 'offer', sdp: m.sdp }); await pc.setLocalDescription(await pc.createAnswer()); const sdp = await ready(pc); if (this.pc === pc) this.post?.send({ k: 'answer', id: m.id, sdp }); }
  }
  up(v) { if (this.live === v) return; this.live = v; if (v) { this.quiet = 0; clearTimeout(this.asked); this.on.live?.(); } }
  fresh() { this.drop(); const pc = this.pc = new RTCPeerConnection(ICE); pc.onconnectionstatechange = () => { if (this.pc !== pc) return; if (['failed', 'closed'].includes(pc.connectionState)) this.cut(); else if (pc.connectionState === 'disconnected') setTimeout(() => { if (this.pc === pc && pc.connectionState === 'disconnected') this.cut(); }, 2500); }; return pc; }
  hold(c) {
    this['c_' + c.label] = c; c.onopen = () => { if (this.c_now?.readyState !== 'open' || this.c_say?.readyState !== 'open') return; this.direct = true; this.up(true); };
    c.onclose = () => { if (this['c_' + c.label] === c) this.cut(); }; c.onmessage = e => { try { const m = JSON.parse(e.data); if (c.label === 'say') this.hear(m.n, m.d); else this.take(m); } catch { /* damaged */ } };
  }
  take(a) { if (Array.isArray(a) && a[0] > this.last) { this.last = a[0]; this.on.now?.(a); } }
  hear(n, m) { if (n > this.heard && m) { this.heard = n; this.on.say?.(m); } }
  now(a) {
    if (!this.live) return; const c = this.c_now; if (this.direct && c?.readyState === 'open') { if (c.bufferedAmount < 2000) c.send(JSON.stringify([++this.seq, ...a])); return; }
    const t = performance.now(), k = a.join(); if (t - (this.sent || 0) < (k === this.same ? 200 : 40) || !this.post?.wire || this.post.ws.bufferedAmount > 1500) return; this.sent = t; this.same = k; this.wire({ k: 'now', d: [++this.seq, ...a] });
  }
  say(m) { if (!this.live) return; const o = { n: ++this.said, d: m }, c = this.c_say; if (this.direct && c?.readyState === 'open') c.send(JSON.stringify(o)); else this.wire({ k: 'say', ...o }); }
  drop() { const pc = this.pc; this.pc = this.c_now = this.c_say = null; this.direct = false; try { pc?.close(); } catch { /* already gone */ } }
  /** The direct way broke. The switchboard carries on, if it is there and the other side still answers. */
  cut() { const was = this.direct; this.drop(); this.quiet = 0; if (this.live && !this.post?.wire) this.gone(); else if (was) this.quiet = this.host ? 3000 : 4000; }
  shut() { clearTimeout(this.asked); this.drop(); this.post?.close(); this.post = null; }
  /** The other side went away: say so, and wait for it at the old place. */
  gone() { const was = this.live; this.live = false; this.drop(); if (was) this.on.lost?.(); if (!this.host) this.shut(); this.look(); }
  end() { this.done = true; this.live = false; clearInterval(this.watch); this.shut(); }
}
