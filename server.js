// Serves the game and relays messages between the two phones in a room.
// The game also runs on plain static hosting; this server is for when two
// networks refuse to connect directly. No accounts, nothing is stored.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = /^\/(index\.html|manifest\.webmanifest|(js|css|fonts|vendor|icons)\/[\w./-]+)$/;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const MAX_ROOMS = 500;

export function createServer({ relay = true } = {}) {
  const rooms = new Map();
  const server = http.createServer(async (req, res) => {
    let p; try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400).end(); return; }
    if (p === '/') p = '/index.html';
    if (p === '/relay-info' && relay) { res.writeHead(200, { 'content-type': 'text/plain', 'cache-control': 'no-store' }).end('odd-pair-relay'); return; }
    if (!PUBLIC.test(p) || p.includes('..')) { res.writeHead(404).end('Not found'); return; }
    try {
      const body = await readFile(path.join(ROOT, p));
      res.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream', 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff' }).end(body);
    } catch { res.writeHead(404).end('Not found'); }
  });
  if (!relay) return server;

  const wss = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024 });
  server.on('upgrade', (req, sock, head) => {
    sock.on('error', () => sock.destroy());
    let u; try { u = new URL(req.url, 'http://x'); } catch { sock.destroy(); return; }
    const code = u.searchParams.get('room') || '', role = u.searchParams.get('role');
    if (u.pathname !== '/relay' || !/^[A-Z]{5}$/.test(code) || !['host', 'guest'].includes(role) || (!rooms.has(code) && rooms.size >= MAX_ROOMS)) { sock.destroy(); return; }
    wss.handleUpgrade(req, sock, head, (ws) => join(ws, code, role));
  });

  function join(ws, code, role) {
    const room = rooms.get(code) || {}; rooms.set(code, room);
    const other = role === 'host' ? 'guest' : 'host';
    ws.alive = true; ws.on('pong', () => { ws.alive = true; });
    if (room[role]?.readyState === 1 && room[role].alive && role === 'guest' && room.host) {
      // Someone is already playing here, unless that socket is a leftover: check it first.
      const old = room[role]; let answered = false;
      old.once('pong', () => { answered = true; }); old.ping();
      setTimeout(() => { if (answered) { ws.send('!full'); ws.close(); } else { old.terminate(); seat(); } }, 1200);
    } else { room[role]?.terminate(); seat(); }
    function seat() {
      if (ws.readyState !== 1) return;
      rooms.set(code, room); room[role] = ws;
      const mate = room[other]?.readyState === 1 ? room[other] : null;
      ws.send(mate ? '!on' : '!off');
      if (mate) { mate.send('!off'); mate.send('!on'); }
      ws.on('message', (data, bin) => { const m = room[other]; if (!bin && m?.readyState === 1 && m.bufferedAmount < 1e6) m.send(data.toString()); });
      ws.on('close', () => { if (room[role] !== ws) return; delete room[role]; if (room[other]?.readyState === 1) room[other].send('!off'); if (!room.host && !room.guest) rooms.delete(code); });
    }
    ws.on('error', () => ws.terminate());
  }
  const beat = setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); } }, 15000);
  server.on('close', () => clearInterval(beat));
  return server;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = process.env.PORT || 8080;
  createServer({ relay: process.env.RELAY !== 'off' }).listen(port, () => console.log(`Odd Pair is at http://localhost:${port}`));
}
