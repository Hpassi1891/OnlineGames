import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import { once } from 'node:events';
import WebSocket from 'ws';
import { createServer } from '../server.js';

const start = async (t) => {
  const s = createServer(); s.listen(0, '127.0.0.1'); await once(s, 'listening');
  t.after(() => { s.close(); s.closeAllConnections(); });
  return s.address().port;
};

test('a malformed request cannot take the server down', async (t) => {
  const port = await start(t);
  for (const url of ['//', '/relay?room=%', '/relay']) {
    const c = net.connect(port, '127.0.0.1'); c.on('error', () => {});
    c.write(`GET ${url} HTTP/1.1\r\nHost: x\r\nConnection: Upgrade\r\nUpgrade: websocket\r\n\r\n`);
    c.resume(); await once(c, 'close');
  }
  const r = await fetch(`http://127.0.0.1:${port}/relay-info`);
  assert.equal(await r.text(), 'odd-pair-relay');
});

test('the relay passes messages between the two players of a room only', async (t) => {
  const port = await start(t), got = { host: [], guest: [], other: [] };
  const join = async (who, room, role) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/relay?room=${room}&role=${role}`);
    ws.on('message', (d) => got[who].push(d.toString())); await once(ws, 'open'); t.after(() => ws.terminate()); return ws;
  };
  const host = await join('host', 'ABCDE', 'host'); await join('other', 'ZZZZZ', 'host');
  await join('guest', 'ABCDE', 'guest'); host.send('hello');
  for (let i = 0; i < 100 && !got.guest.includes('hello'); i++) await new Promise((r) => setTimeout(r, 10));
  assert.ok(got.guest.includes('hello')); assert.ok(got.host.includes('!on')); assert.ok(!got.other.includes('hello'));
});
