// The phone as the controller of a game that runs on a computer. The two find each other through a public message service, then talk to each other directly.
// The picture on the computer carries 16 random bytes. They give both the place to meet and the key that locks every message, so the service in between sees neither.
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), raw = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
export const secret = () => b64(crypto.getRandomValues(new Uint8Array(16)));
export const whole = s => /^[\w-]{22}$/.test(s || '');
const hash = async (s, what) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(what + s)));
const hex = b => [...b].map(v => v.toString(16).padStart(2, '0')).join('');

/** Messages between two devices that share a secret, by two services at once, so one may be out of order. host: the computer. */
class Post {
  constructor(code, host, got) { this.host = host; this.got = got; this.seen = new Set(); this.me = 'p' + hex(crypto.getRandomValues(new Uint8Array(10))); this.open = this.start(code); }
  async start(code) {
    this.key = await crypto.subtle.importKey('raw', raw(code), 'AES-GCM', false, ['encrypt', 'decrypt']); this.room = 'v' + hex((await hash(code, 'volta place ')).slice(0, 14)); this.token = hex((await hash(code, 'volta token ')).slice(0, 6)); if (this.shut) return; this.listen(); this.call();
  }
  /** The first service: a line of text left at an address, and read there. */
  listen() { try { const s = this.es = new EventSource(`https://ntfy.sh/${this.room}/sse`); s.onmessage = e => { try { const m = JSON.parse(e.data); if (m.event === 'message') this.read(m.message); } catch { /* not for us */ } }; } catch { /* the other one may do */ } }
  /** The second: a switchboard that hands a message to a name. */
  call() {
    if (this.shut) return; let w; const again = () => { if (this.ws === w && !this.shut) { this.ws = null; clearInterval(this.beat); setTimeout(() => this.call(), 4000); } };
    try { w = this.ws = new WebSocket(`wss://0.peerjs.com/peerjs?key=peerjs&id=${this.host ? this.room : this.me}&token=${this.host ? this.token : this.me}&version=1.5.4`); } catch { return; }
    w.onmessage = e => { try { const m = JSON.parse(e.data); if (m.type === 'OPEN') { this.up = true; clearInterval(this.beat); this.beat = setInterval(() => { if (w.readyState === 1) w.send('{"type":"HEARTBEAT"}'); }, 5000); this.held?.(); } else if (m.payload?.m) { this.far = m.src; this.read(m.payload.m); } } catch { /* not for us */ } }; w.onclose = w.onerror = again;
  }
  async read(t) {
    try { if (typeof t !== 'string' || t.length > 6000 || this.seen.has(t)) return; const b = raw(t), m = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, this.key, b.slice(12)))); if (this.seen.has(t) || this.shut) return; this.seen.add(t); if (this.seen.size > 80) this.seen.delete(this.seen.values().next().value); if (m.host !== this.host && Math.abs(Date.now() - m.at) < 9e5) this.got(m); } catch { /* somebody else's message, or a damaged one */ }
  }
  async send(m) {
    await this.open; if (this.shut) return; const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.key, new TextEncoder().encode(JSON.stringify({ ...m, host: this.host, at: Date.now() })))), b = new Uint8Array(12 + c.length); b.set(iv); b.set(c, 12); const t = b64(b), dst = this.host ? this.far : this.room;
    if (dst) { const go = () => { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify({ type: this.host ? 'OFFER' : 'ANSWER', dst, payload: { m: t } })); }; if (this.up) go(); else this.held = () => { this.held = null; go(); }; }
    fetch(`https://ntfy.sh/${this.room}?cache=no&firebase=no`, { method: 'POST', body: t }).catch(() => {});
  }
  close() { this.shut = true; this.es?.close(); clearInterval(this.beat); const w = this.ws; this.ws = null; try { w?.close(); } catch { /* already gone */ } }
}

const ICE = { iceServers: [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }] };
/** Everything the other side needs, in one go. Ways over TCP are left out: they only make it longer. */
const ready = pc => new Promise(done => { const end = () => done(pc.localDescription.sdp.split('\r\n').filter(l => !/^a=candidate:.* tcp /i.test(l)).join('\r\n')); if (pc.iceGatheringState === 'complete') return end(); const t = setTimeout(end, 2200); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); end(); } }); });

/** One end of the line. on: { live(), lost(), now(array), say(object) }. */
export class Link {
  constructor(code, host, on) { this.code = code; this.host = host; this.on = on; this.live = false; this.seq = 0; this.last = -1; this.look(); }
  look() {
    if (this.done || this.post) return; this.post = new Post(this.code, this.host, m => this.got(m).catch(() => {})); this.id = null;
    if (!this.host) { let n = 0; const ask = () => { if (this.live || this.done || !this.post) return; this.id = null; this.post.send({ k: 'hi', id: this.post.me + n }); this.asked = setTimeout(ask, n++ < 10 ? 5000 : 12000); }; ask(); }
  }
  async got(m) {
    if (this.host && m.k === 'hi' && !this.live) { if (this.id === m.id) return; this.id = m.id; const pc = this.fresh(); this.hold(pc.createDataChannel('now', { ordered: false, maxRetransmits: 0 })); this.hold(pc.createDataChannel('say')); await pc.setLocalDescription(await pc.createOffer()); const sdp = await ready(pc); if (this.pc === pc) this.post?.send({ k: 'offer', id: m.id, sdp }); }
    else if (this.host && m.k === 'answer' && m.id === this.id && this.pc?.signalingState === 'have-local-offer') await this.pc.setRemoteDescription({ type: 'answer', sdp: m.sdp });
    else if (!this.host && m.k === 'offer' && m.id.startsWith(this.post?.me) && this.id !== m.id && !this.live) { this.id = m.id; clearTimeout(this.asked); const pc = this.fresh(); pc.ondatachannel = e => this.hold(e.channel); await pc.setRemoteDescription({ type: 'offer', sdp: m.sdp }); await pc.setLocalDescription(await pc.createAnswer()); const sdp = await ready(pc); if (this.pc !== pc) return; this.post?.send({ k: 'answer', id: m.id, sdp }); this.asked = setTimeout(() => { if (!this.live) { this.shut(); this.look(); } }, 9000); }
  }
  fresh() { this.drop(); const pc = this.pc = new RTCPeerConnection(ICE); pc.onconnectionstatechange = () => { if (this.pc === pc && ['failed', 'closed'].includes(pc.connectionState)) this.gone(); if (this.pc === pc && pc.connectionState === 'disconnected') setTimeout(() => { if (this.pc === pc && pc.connectionState === 'disconnected') this.gone(); }, 3500); }; return pc; }
  hold(c) {
    this['c_' + c.label] = c; c.onopen = () => { if (this.live || this.c_now?.readyState !== 'open' || this.c_say?.readyState !== 'open') return; this.live = true; this.last = -1; clearTimeout(this.asked); this.post?.close(); this.post = null; this.on.live?.(); };
    c.onclose = () => { if (this['c_' + c.label] === c) this.gone(); }; c.onmessage = e => { try { const m = JSON.parse(e.data); if (c.label === 'say') this.on.say?.(m); else if (Array.isArray(m) && m[0] > this.last) { this.last = m[0]; this.on.now?.(m); } } catch { /* damaged */ } };
  }
  now(a) { const c = this.c_now; if (this.live && c?.readyState === 'open' && c.bufferedAmount < 2000) c.send(JSON.stringify([++this.seq, ...a])); }
  say(m) { const c = this.c_say; if (this.live && c?.readyState === 'open') c.send(JSON.stringify(m)); }
  drop() { const pc = this.pc; this.pc = this.c_now = this.c_say = null; try { pc?.close(); } catch { /* already gone */ } }
  shut() { clearTimeout(this.asked); this.drop(); this.post?.close(); this.post = null; }
  /** The other side went away: say so, and wait for it at the old place. */
  gone() { const was = this.live; this.live = false; this.drop(); if (was) this.on.lost?.(); if (!this.host) this.shut(); this.id = null; this.look(); }
  end() { this.done = true; this.live = false; this.shut(); }
}
