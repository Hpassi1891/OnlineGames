import test from 'node:test';
import assert from 'node:assert/strict';
import { Session, hash, DELAY } from '../js/net/session.js';
import { initState, step, cloneState } from '../js/sim/sim.js';
import { play } from './bots.js';
import { ALL } from './solutions.js';

// Two sessions joined by a pretend network with delay, jitter, loss, reordering.
function link({ ch = 1, delay = 5, jitter = 3, loss = 0.05, seed = 1, skew = 0, tapes }) {
  let r = seed; const rand = () => ((r = Math.imul(r, 48271) % 2147483647 >>> 0) / 2147483647);
  const wires = [[], []]; let now = 0;
  const S = [0, 1].map((i) => new Session({
    state: initState(ch, 7), me: i, host: i === 0, now: () => now * 16.7,
    send: (m) => { if (rand() > loss) wires[1 - i].push([now + delay + Math.floor(rand() * jitter), JSON.stringify(m)]); },
    onNeedSync: () => { S[0].needSync = true; },
  }));
  const run = (frames, input) => {
    for (let n = 0; n < frames; n++) {
      now++;
      for (const i of [0, 1]) {
        wires[i] = wires[i].filter(([t, m]) => { if (t > now) return true; S[i].receive(JSON.parse(m)); return false; });
        if (i === 1 && skew && now % skew === 0) continue; // a slower phone
        S[i].tick(input(i, S[i].f, n));
      }
    }
  };
  return { S, run };
}
// Bring both to the same confirmed frame and compare.
function settled({ S }) {
  const f = Math.min(S[0].got, S[1].got, S[0].f, S[1].f);
  S.forEach((s) => s.repair());
  return [hash(S[0].saved[f % 64]), hash(S[1].saved[f % 64]), f];
}
const mash = (i, f) => [2, 2 | 16, 32, 1, 0, 2 | 4 | 32, 16, 2][(Math.floor(f / (7 + i * 4)) * (3 + i)) % 8];

for (const [name, o] of Object.entries({
  'home wifi': { delay: 2, jitter: 2, loss: 0 },
  'mobile data': { delay: 6, jitter: 6, loss: 0.08 },
  'a bad train ride': { delay: 12, jitter: 9, loss: 0.25 },
  'phones at different speeds': { delay: 5, jitter: 3, loss: 0.02, skew: 40 },
})) {
  test(`both phones agree over ${name}`, () => {
    for (const ch of [1, 2, 6, 7]) {
      const net = link({ ...o, ch });
      net.run(1800, mash);
      const [a, b, f] = settled(net);
      assert.equal(a, b, `chapter ${ch} disagrees at frame ${f}`);
      assert.ok(!net.S[0].needSync, 'false alarm');
      assert.ok(f > 1200, `only reached frame ${f}`);
      assert.ok(Math.abs(net.S[0].f - net.S[1].f) < 12, 'one phone ran away');
    }
  });
}

test('a real solution played over a laggy link still wins', () => {
  const tape = play(3, ALL[3], { idle: DELAY }).inputs; // recorded without lag, replayed frame for frame
  const net = link({ ch: 3, delay: 6, jitter: 5, loss: 0.1 });
  net.run(tape.length + 400, (i, f) => (tape[f + DELAY] ? tape[f + DELAY][i] : 0));
  assert.ok(net.S[0].st.win && net.S[1].st.win);
});

test('a corrupted phone is noticed', () => {
  const net = link({ ch: 1 });
  net.run(300, mash);
  net.S[1].saved.forEach((s) => { if (s) s.p[0].x += 9; }); net.S[1].st.p[0].x += 9;
  net.run(400, mash);
  assert.ok(net.S[0].needSync);
});

test('a long outage pauses the game and then resumes', () => {
  const net = link({ ch: 1 });
  net.run(300, mash);
  const send = net.S.map((s) => s.send);
  net.S.forEach((s) => { s.send = () => {}; });
  net.run(300, mash);
  const f = net.S[0].f; assert.ok(f < 360, 'ran on alone');
  net.S.forEach((s, i) => { s.send = send[i]; });
  net.run(300, mash);
  assert.ok(net.S[0].f > f + 200);
  const [a, b] = settled(net); assert.equal(a, b);
});
