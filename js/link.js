// The phone as the controller of a game that runs on a computer. The two find each other through a public message service, then talk to each other directly. Where a network does not let them, the same service passes the driving on.
// The picture on the computer carries 16 random bytes. They give both the place to meet and the key that locks every message, so the service in between sees neither.
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), raw = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const rnd = n => hex(crypto.getRandomValues(new Uint8Array(n)));
export const secret = () => b64(crypto.getRandomValues(new Uint8Array(16)));
export const whole = s => /^[\w-]{22}$/.test(s || '');
const hash = async (s, what) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(what + s)));
const hex = b => [...b].map(v => v.toString(16).padStart(2, '0')).join('');

/** A public message broker, spoken to in MQTT 3.1.1, and only the few words of it needed here: join, listen to one address, leave bytes at another. */
class Broker {
  constructor(url, hear, at, got) { this.url = url; this.hear = hear; this.at = at; this.got = got; this.ready = false; this.pend = []; this.wait = 1500; this.open(); }
  static text(t) { const b = new TextEncoder().encode(t); return [b.length >> 8, b.length & 255, ...b]; }
  put(head, ...parts) { const n = parts.reduce((s, p) => s + p.length, 0), len = []; let v = n; do { len.push((v & 127) | (v > 127 ? 128 : 0)); v >>= 7; } while (v); const b = new Uint8Array(1 + len.length + n); b[0] = head; b.set(len, 1); let o = 1 + len.length; for (const p of parts) { b.set(p, o); o += p.length; } this.ws.send(b); }
  open() {
    if (this.shut) return; let w, had = new Uint8Array(0); const T = Broker.text, again = () => { if (this.ws !== w) return; this.ws = null; this.ready = false; clearInterval(this.beat); if (!this.shut) setTimeout(() => this.open(), this.wait = Math.min(15000, this.wait * 1.6)); };
    try { w = this.ws = new WebSocket(this.url, 'mqtt'); } catch { return; } w.binaryType = 'arraybuffer'; w.onclose = w.onerror = again;
    w.onopen = () => { if (this.ws === w) this.put(0x10, T('MQTT'), [4, 2, 0, 40], T('v' + rnd(10))); };
    w.onmessage = e => {
      if (this.ws !== w) return; const n = new Uint8Array(e.data), b = new Uint8Array(had.length + n.length); b.set(had); b.set(n, had.length); let i = 0;
      for (;;) { let len = 0, k = 0, j = i + 1; while (j < b.length && b[j] & 128 && k < 21) { len |= (b[j++] & 127) << k; k += 7; } if (j >= b.length) break; len |= b[j++] << k; if (len > 20000) { w.close(); return; } if (j + len > b.length) break; this.take(b[i] >> 4, b[i], b.slice(j, j + len)); i = j + len; } had = b.slice(i);
    };
  }
  take(kind, head, b) {
    if (kind === 2) { if (b[1]) { this.ws.close(); return; } this.put(0x82, [0, 1], Broker.text(this.hear), [0]); clearInterval(this.beat); this.beat = setInterval(() => { if (this.ws?.readyState === 1) this.put(0xC0); }, 15000); }
    else if (kind === 9) { if (b[2] > 2) { this.ws.close(); return; } this.ready = true; this.wait = 1500; for (const m of this.pend.splice(0)) this.send(m); }
    else if (kind === 3) { const n = 2 + (b[0] << 8 | b[1]); this.got(b.slice(n + (head & 6 ? 2 : 0)), this); }
  }
  /** later: keep it until the broker listens. */
  send(m, later) { if (this.ready && this.ws?.readyState === 1) this.put(0x30, Broker.text(this.at), m); else if (later) { this.pend.push(m); if (this.pend.length > 3) this.pend.shift(); } }
  close() { this.shut = true; this.ready = false; clearInterval(this.beat); const w = this.ws; this.ws = null; try { w?.close(); } catch { /* already gone */ } }
}

/** Messages between two devices that share a secret, by two brokers at once, so one may be out of order. host: the computer. */
class Post {
  constructor(code, host, got) { this.host = host; this.got = got; this.all = []; this.out = this.in = Promise.resolve(); this.open = this.start(code); }
  async start(code) {
    this.key = await crypto.subtle.importKey('raw', raw(code), 'AES-GCM', false, ['encrypt', 'decrypt']); const room = 'volta/' + hex((await hash(code, 'volta place ')).slice(0, 14)); if (this.shut) return;
    this.all = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'].map(u => new Broker(u, room + (this.host ? '/pc' : '/ph'), room + (this.host ? '/ph' : '/pc'), (b, from) => { this.in = this.in.then(() => this.unlock(b, from)); }));
  }
  /** The broker that carries the driving: the one that brought an answer first, as long as it lives. */
  get way() { return this.best?.ready ? this.best : this.all.find(b => b.ready); }
  async unlock(b, from) { try { if (b.length < 29 || b.length > 9000) return; const m = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, this.key, b.slice(12)))); if (this.shut || m.host === this.host || Math.abs(Date.now() - m.at) > 432e5) return; this.got(m, from); } catch { /* somebody else's message, or a damaged one */ } }
  /** fast: by one broker, now or never. Otherwise by both, and as soon as they listen. */
  send(m, fast) { return this.out = this.out.then(() => this.lock(m, fast)).catch(() => {}); }
  async lock(m, fast) { await this.open; if (this.shut) return; const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.key, new TextEncoder().encode(JSON.stringify({ ...m, host: this.host, at: Date.now() })))), b = new Uint8Array(12 + c.length); b.set(iv); b.set(c, 12); if (fast) this.way?.send(b); else for (const k of this.all) k.send(b, true); }
  close() { this.shut = true; for (const b of this.all) b.close(); }
}

/** The PeerJS cloud server, used as its own library uses it: it hands over the plain offer and answer of a direct connection, and nothing else. */
class Switch {
  constructor(code, host, got) { this.host = host; this.got = got; this.pend = null; this.open(code); }
  async open(code) { this.room = 'v' + hex((await hash(code, 'volta place ')).slice(0, 14)); this.me = this.host ? this.room : 'p' + rnd(10); this.token = this.host ? hex((await hash(code, 'volta token ')).slice(0, 6)) : this.me; this.call(); }
  get ready() { return this.ws?.readyState === 1; }
  call() {
    if (this.shut) return; let w; const again = () => { if (this.ws !== w) return; this.ws = null; clearInterval(this.beat); if (!this.shut) setTimeout(() => this.call(), 3000); };
    try { w = this.ws = new WebSocket(`wss://0.peerjs.com/peerjs?key=peerjs&id=${this.me}&token=${this.token}&version=1.5.5`); } catch { return; } w.onclose = w.onerror = again;
    w.onopen = () => { if (this.ws !== w) return; clearInterval(this.beat); this.beat = setInterval(() => { if (w.readyState === 1) w.send('{"type":"HEARTBEAT"}'); }, 5000); const p = this.pend; this.pend = null; if (p) w.send(p); };   // it greets a name only the first time, so nothing waits for the greeting
    w.onmessage = e => { try { const m = JSON.parse(e.data); if (['OFFER', 'ANSWER'].includes(m.type) && typeof m.payload?.sdp?.sdp === 'string' && /^dc_[\w-]{3,60}$/.test(m.payload.connectionId)) this.got(m.type, m.payload.connectionId.slice(3), m.payload.sdp.sdp, m.src); } catch { /* not for us */ } };
  }
  send(type, id, sdp, dst) { const k = 'dc_' + id, t = JSON.stringify({ type, dst: dst || this.room, payload: { sdp: { type: type.toLowerCase(), sdp }, type: 'data', connectionId: k, ...(type === 'OFFER' ? { label: k, reliable: false, serialization: 'json' } : {}) } }); if (this.ready) this.ws.send(t); else this.pend = t; }
  close() { this.shut = true; clearInterval(this.beat); const w = this.ws; this.ws = null; try { w?.close(); } catch { /* already gone */ } }
}

const ICE = { iceServers: [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }, { urls: ['turn:eu-0.turn.peerjs.com:3478', 'turn:us-0.turn.peerjs.com:3478'], username: 'peerjs', credential: 'peerjsp' }] };   // the second is what the PeerJS library gives to everybody
/** Everything the other side needs, in one go. Ways over TCP are left out, and more than eight of a kind: they only make it longer. */
const ready = pc => new Promise(done => { const end = () => { const n = {}; done(pc.localDescription.sdp.split('\r\n').filter(l => { if (!l.startsWith('a=candidate:')) return true; if (/ tcp /i.test(l)) return false; const k = l.split(' typ ')[1]?.split(' ')[0]; return (n[k] = (n[k] || 0) + 1) <= 8; }).join('\r\n')); }; if (pc.iceGatheringState === 'complete') return end(); const t = setTimeout(end, 1500); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); end(); } }); });

/** One end of the line. Two ways are tried at once: straight from one to the other, introduced by the PeerJS server or by the brokers, and through a broker. The first that works carries the driving, a straight one is preferred, and one takes over when another breaks. on: { live(), lost(), now(array), say(object) }. */
export class Link {
  constructor(code, host, on) {
    this.code = code; this.host = host; this.on = on; this.live = false; this.line = null; this.ways = new Set(); this.quiet = 0; this.look();
    let was = performance.now(); this.watch = setInterval(() => { const n = performance.now(), d = Math.min(700, n - was); was = n; if (!this.live) return; if (this.direct) { this.quiet = 0; return; } this.wire({ k: 'on' }); this.quiet += d; if (this.quiet > (this.host ? 6000 : 9000)) this.gone(); }, 500);   // time spent frozen, as while a circuit loads, does not count
  }
  get direct() { return !!this.line; }
  /** Can any of the services be reached? */
  get reach() { return !!(this.post?.way || this.sw?.ready); }
  look() {
    if (this.done) return; if (!this.post) this.post = new Post(this.code, this.host, (m, from) => this.got(m, from).catch(() => {})); if (!this.sw) this.sw = new Switch(this.code, this.host, (...a) => this.met(...a).catch(() => {})); this.anew(null);
    if (!this.host) { this.me = 'p' + rnd(8); let n = 0; const ask = () => { if (this.live || this.done || !this.post) return; this.anew(`${this.me}-${n}`); this.post.send({ k: 'hi', id: this.id }); this.offer('OFFER').catch(() => {}); this.asked = setTimeout(ask, n++ < 10 ? 8000 : 15000); }; ask(); }
  }
  /** A session begins: what came before it no longer counts. */
  anew(id) { this.drop(); this.id = id; this.heardof = false; this.kinds = new Set(); this.last = this.heard = -1; this.seq = this.said = 0; }
  /** The computer hears of a phone. false: nothing to do. */
  guest(id, kind) {
    if (this.id !== id) { const who = id.split('-')[0]; if (this.id && this.live && this.id.split('-')[0] === who) return false; if (this.live) { this.up(false); this.on.lost?.(); } this.anew(id); }   // the phone's page began anew
    if (this.kinds.has(kind)) return false; this.kinds.add(kind); this.heardof = true; return true;
  }
  /** The phone hears the computer: from now on it gives this session time. */
  found() { if (this.heardof) return; this.heardof = true; if (this.live) return; clearTimeout(this.asked); this.asked = setTimeout(() => { if (!this.live) { this.shut(); this.look(); } }, 15000); }
  /** In the present session. both: must arrive, so by every broker. */
  wire(m, both) { if (this.id && this.post) this.post.send({ ...m, id: this.id }, !both); }
  async offer(by) { const id = this.id, w = this.way(); this.hold(w, w.pc.createDataChannel('now', { ordered: false, maxRetransmits: 0 })); this.hold(w, w.pc.createDataChannel('say')); if (by === 'OFFER') this.OFFER = w; else this.byBroker = w; await w.pc.setLocalDescription(await w.pc.createOffer()); const sdp = await ready(w.pc); if (this.id !== id || !this.ways.has(w)) return; if (by === 'OFFER') this.sw?.send('OFFER', id, sdp); else this.wire({ k: 'offer', sdp }, true); }
  async answer(sdp) { const id = this.id, w = this.way(); w.pc.ondatachannel = e => this.hold(w, e.channel); await w.pc.setRemoteDescription({ type: 'offer', sdp }); await w.pc.setLocalDescription(await w.pc.createAnswer()); const own = await ready(w.pc); return this.id === id && this.ways.has(w) ? own : null; }
  /** Through the PeerJS server: here the phone offers. */
  async met(type, id, sdp, src) {
    if (this.host && type === 'OFFER') { if (!this.guest(id, 'switch')) return; const own = await this.answer(sdp); if (own) this.sw?.send('ANSWER', id, own, src); }
    else if (!this.host && type === 'ANSWER' && id === this.id && this.OFFER?.pc.signalingState === 'have-local-offer') { this.found(); await this.OFFER.pc.setRemoteDescription({ type: 'answer', sdp }); }
  }
  /** Through the brokers: here the computer offers. */
  async got(m, from) {
    if (typeof m.id !== 'string') return; if (this.host && m.k === 'hi') { if (!this.guest(m.id, 'broker')) return; this.post.best = from; this.wire({ k: 'yo' }, true); await this.offer('offer'); return; }
    if (m.id !== this.id) return; this.quiet = 0; if (!this.host) this.found();
    if (m.k === 'yo' && !this.host && !this.kinds.has('yo')) { this.kinds.add('yo'); this.post.best = from; this.wire({ k: 'go' }, true); this.up(true); }
    else if (m.k === 'go' && this.host) this.up(true); else if (m.k === 'now') this.take(m.d); else if (m.k === 'say') this.hear(m.n, m.d);
    else if (m.k === 'answer' && this.host && this.byBroker?.pc.signalingState === 'have-local-offer') await this.byBroker.pc.setRemoteDescription({ type: 'answer', sdp: m.sdp });
    else if (m.k === 'offer' && !this.host && !this.kinds.has('offer')) { this.kinds.add('offer'); const own = await this.answer(m.sdp); if (own) this.wire({ k: 'answer', sdp: own }, true); }
  }
  up(v) { if (this.live === v) return; this.live = v; if (v) { this.quiet = 0; clearTimeout(this.asked); this.on.live?.(); } }
  way() { const pc = new RTCPeerConnection(ICE), w = { pc }; this.ways.add(w); pc.onconnectionstatechange = () => { if (['failed', 'closed'].includes(pc.connectionState)) this.cut(w); else if (pc.connectionState === 'disconnected') setTimeout(() => { if (pc.connectionState === 'disconnected') this.cut(w); }, 2500); }; return w; }
  hold(w, c) {
    w[c.label] = c; c.onopen = () => { if (!this.ways.has(w) || w.now?.readyState !== 'open' || w.say?.readyState !== 'open') return; w.up = true; this.line ??= w; this.up(true); };
    c.onclose = () => this.cut(w); c.onmessage = e => { if (!this.ways.has(w)) return; try { const m = JSON.parse(e.data); if (c.label === 'say') this.hear(m.n, m.d); else this.take(m); } catch { /* damaged */ } };
  }
  take(a) { if (Array.isArray(a) && a[0] > this.last) { this.last = a[0]; this.on.now?.(a); } }
  hear(n, m) { if (n > this.heard && m) { this.heard = n; this.on.say?.(m); } }
  now(a) {
    if (!this.live) return; const c = this.line?.now; if (c) { if (c.readyState === 'open' && c.bufferedAmount < 2000) c.send(JSON.stringify([++this.seq, ...a])); return; }
    const t = performance.now(), k = a.join(); if (t - (this.sent || 0) < (k === this.same ? 200 : 40) || !this.post?.way || this.post.way.ws.bufferedAmount > 1500) return; this.sent = t; this.same = k; this.wire({ k: 'now', d: [++this.seq, ...a] });
  }
  say(m) { if (!this.live) return; const o = { n: ++this.said, d: m }, c = this.line?.say; if (c?.readyState === 'open') c.send(JSON.stringify(o)); else this.wire({ k: 'say', ...o }, true); }
  drop() { const all = [...this.ways]; this.ways.clear(); this.line = this.OFFER = this.byBroker = null; for (const w of all) try { w.pc.close(); } catch { /* already gone */ } }
  /** A straight way broke. Another carries on, or a broker, if the other side still answers there. */
  cut(w) { if (!this.ways.delete(w)) return; try { w.pc.close(); } catch { /* already gone */ } if (this.line !== w) return; this.line = [...this.ways].find(v => v.up) || null; if (this.line || !this.live) return; if (!this.post?.way) this.gone(); else this.quiet = this.host ? 3000 : 4000; }
  shut() { clearTimeout(this.asked); this.drop(); this.post?.close(); this.sw?.close(); this.post = this.sw = null; }
  /** The other side went away: say so, and wait for it at the old place. */
  gone() { const was = this.live; this.live = false; this.drop(); if (was) this.on.lost?.(); if (!this.host) this.shut(); this.look(); }
  end() { this.done = true; this.live = false; clearInterval(this.watch); this.shut(); }
}
