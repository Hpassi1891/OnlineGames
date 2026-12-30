// Connects two browsers that share a room code. Two ways, same interface:
//  - relay: when the page is served by server.js, messages go through it
//  - peer:  on plain static hosting, phones talk directly over WebRTC (PeerJS)
const PREFIX = 'odd-pair-game-';
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ';
export const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), (v) => LETTERS[v % LETTERS.length]).join('');
export const cleanCode = (s) => (s || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5);

let relay; // does this site have our relay server?
async function hasRelay() {
  if (relay === undefined) {
    try { const r = await fetch('relay-info', { cache: 'no-store' }); relay = r.ok && (await r.text()).trim() === 'odd-pair-relay'; } catch { relay = false; }
  }
  return relay;
}

export class Link {
  // on: { status(text), peer(bool), msg(object), taken() }
  constructor(code, host, on) { this.code = code; this.host = host; this.on = on; this.up = false; this.dead = false; this.start(); }
  async start() { (await hasRelay()) ? this.viaRelay() : this.viaPeer(); }
  setPeer(v) { if (v !== this.up) { this.up = v; if (v) this.met = true; this.on.peer(v); } }
  got(s) { let m; try { m = JSON.parse(s); } catch { return; } if (m && typeof m === 'object') this.on.msg(m); }
  send(m) { if (this.up && this.raw) this.raw(JSON.stringify(m)); }
  retry(fn, ms = 1500) { if (!this.dead) { clearTimeout(this.timer); this.timer = setTimeout(() => !this.dead && fn(), ms); } }

  viaRelay() {
    const u = new URL('relay', location.href); u.protocol = u.protocol.replace('http', 'ws'); u.search = `?room=${this.code}&role=${this.host ? 'host' : 'guest'}`; u.hash = '';
    const ws = this.ws = new WebSocket(u);
    this.raw = (s) => { if (ws.readyState === 1) ws.send(s); };
    ws.onmessage = ({ data }) => {
      if (data === '!on') this.setPeer(true);
      else if (data === '!off') { this.setPeer(false); if (this.met || !this.host) this.on.status(this.host ? 'Your partner left. Waiting for them to come back.' : 'Waiting for your partner to open the game.'); }
      else if (data === '!full') { this.dead = true; this.on.taken(); }
      else this.got(data);
    };
    ws.onclose = () => { if (this.dead) return; this.setPeer(false); this.on.status('Connection lost. Trying again.'); this.retry(() => this.viaRelay()); };
  }

  async viaPeer() {
    if (!window.Peer) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'vendor/peerjs.min.js'; s.onload = ok; s.onerror = no; document.head.append(s); }).catch(() => this.on.status('Could not load the connection library. Reload the page.'));
    if (!window.Peer || this.dead) return;
    const opt = { debug: 0 }, local = location.hostname === 'localhost' && new URLSearchParams(location.search).get('peerport');
    if (local) Object.assign(opt, { host: 'localhost', port: +local, path: '/', secure: false });
    const peer = this.peer = this.host ? new window.Peer(PREFIX + this.code, opt) : new window.Peer(opt);
    peer.on('open', () => { this.wasOpen = true; if (!this.host) this.dial(); });
    if (this.host) peer.on('connection', (c) => { if (this.conn && this.conn.open && this.up && c.metadata?.id !== this.guestId) { c.on('open', () => { c.send('!full'); setTimeout(() => c.close(), 500); }); return; } this.guestId = c.metadata?.id; this.wire(c); });
    peer.on('disconnected', () => { if (!this.dead && !peer.destroyed) this.retry(() => peer.disconnected && !peer.destroyed && peer.reconnect()); });
    peer.on('error', (e) => {
      if (this.dead) return;
      if (e.type === 'unavailable-id') { // our own ghost after a reload, or someone else's room
        this.tries = (this.tries || 0) + 1; peer.destroy();
        if (this.tries > 8) { this.dead = true; this.on.taken(); } else this.retry(() => this.viaPeer(), 2500);
      } else if (e.type === 'peer-unavailable') { this.on.status('Waiting for your partner to open the game.'); this.retry(() => this.dial(), 2000); }
      else if (e.type === 'network' || e.type === 'server-error' || e.type === 'socket-error' || e.type === 'socket-closed') { this.on.status('Cannot reach the matchmaking server. Trying again.'); if (peer.destroyed || !this.wasOpen) { peer.destroy(); this.retry(() => this.viaPeer(), 2500); } }
      else if (e.type === 'browser-incompatible') this.on.status('This browser cannot connect phones directly. Try Chrome or Safari.');
    });
  }
  dial() {
    if (this.dead || !this.peer || this.peer.destroyed) return;
    if (this.peer.disconnected) { this.peer.reconnect(); return this.retry(() => this.dial()); }
    this.id = this.id || newCode();
    const c = this.peer.connect(PREFIX + this.code, { serialization: 'raw', reliable: true, metadata: { id: this.id } });
    this.wire(c); this.retry(() => { if (!c.open) { c.close(); this.on.status('Still connecting. If this takes long, switch one phone to another network.'); this.dial(); } }, 9000);
  }
  wire(c) {
    const old = this.conn; this.conn = c;
    if (old && old !== c) old.close();
    let beat = performance.now();
    c.on('open', () => { if (this.conn !== c) return; clearTimeout(this.timer); this.raw = (s) => { if (c.open && (c.dataChannel?.bufferedAmount ?? 0) < 262144) c.send(s); }; this.up = false; this.setPeer(true); });
    c.on('data', (d) => { beat = performance.now(); if (d === '!full') { this.dead = true; this.on.taken(); } else if (d !== '!') this.got(d); });
    const lost = () => { clearInterval(pulse); if (this.conn !== c || this.dead) return; this.conn = null; this.setPeer(false); this.on.status('Connection lost. Trying again.'); if (!this.host) this.retry(() => this.dial(), 800); };
    const pulse = setInterval(() => { if (this.conn !== c) return clearInterval(pulse); if (c.open) { c.send('!'); if (performance.now() - beat > 9000 && !document.hidden) c.close(); } }, 1500);
    c.on('close', lost); c.on('error', lost);
  }
  close() { this.dead = true; clearTimeout(this.timer); this.ws?.close(); this.peer?.destroy(); }
}
