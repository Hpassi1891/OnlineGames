import test from 'node:test';
import assert from 'node:assert/strict';
import { play } from './bots.js';
import { ALL } from './solutions.js';
import { initState, step, cloneState, ORDER } from '../js/sim/sim.js';
import { VERSUS } from '../js/sim/levels/index.js';
import { needle } from '../js/sim/levels/versus.js';
import { hash } from '../js/net/session.js';

const NAMES = { 1: 'Spin Cycle', 2: 'Sewing Box', 3: 'Fridge Door', 4: 'Lights Out', 5: 'Paper Plane', 6: 'Ball of Wool', 7: 'The Vacuum' };
for (const ch of Object.keys(NAMES)) {
  test(`chapter ${ch} (${NAMES[ch]}) can be finished by two players`, () => {
    for (const seed of ch === '4' ? [1, 2, 3, 4, 5, 6, 7, 8] : [7]) {
      const g = play(+ch, ALL[ch], { seed });
      assert.ok(g.st.win, `seed ${seed} stuck:\n` + g.trace.slice(-12).join('\n'));
    }
  });
}

const monkey = (seed) => { let r = seed, held = 0, n = 0; return () => { if (n-- <= 0) { r = Math.imul(r, 48271) >>> 0; held = (r >>> 8) & 63; n = (r >>> 20) % 25; } return held; }; };

test('versus games always produce a winner', () => {
  for (const ch of VERSUS) {
    const st = initState(ch, 3), a = monkey(11), b = monkey(29);
    let n = 0;
    while (!st.win && n++ < 60 * 600) {
      if (ch === 13) step(st, Math.abs(needle(st, 0) - st.x.z0) < 0.05 && n % 2 ? 16 : 0, Math.abs(needle(st, 1) - st.x.z1) < 0.11 && n % 9 === 0 ? 16 : 0);
      else {
        const t = ch === 11 ? { x: st.x.bx, y: st.x.by } : st.p[1 - 0];
        const chase = (p) => (t.x > p.x + 13 ? 2 : 1) | (n % 50 < 20 ? 16 : 0) | (n % 170 > 150 ? 8 : 0);
        step(st, n % 400 > 250 ? a() : chase(st.p[0]), b());
      }
    }
    assert.ok(st.win && st.x.winner >= 0, `chapter ${ch} never ended`);
  }
});

test('button mashing never breaks the world, and copies replay identically', () => {
  for (const ch of ORDER) for (const s of [5, 91]) {
    const st = initState(ch, s), a = monkey(s), b = monkey(s * 7 + 1);
    let copy = null; const tape = [];
    for (let n = 0; n < 4000; n++) {
      if (n === 1500) copy = JSON.parse(JSON.stringify(cloneState(st)));
      const i = [a(), b()]; if (n >= 1500) tape.push(i);
      step(st, i[0], i[1]);
      for (const p of st.p) assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y) && Math.abs(p.x) < 2e4 && Math.abs(p.y) < 1e4, `ch ${ch} frame ${n}`);
    }
    for (const i of tape) step(copy, i[0], i[1]);
    assert.equal(hash(copy), hash(st), `chapter ${ch} diverged`);
  }
});

test('the sewing machine cannot be outrun without help', () => {
  let through = 0;
  for (let delay = 0; delay < 42; delay++) {
    const st = initState(2, 7, 4);
    for (let n = 0; n < delay + 240; n++) step(st, 0, n < delay ? 0 : 2);
    if (!st.snag[1]) through++;
  }
  assert.ok(through <= 4, `${through} of 42 timings slip through`);
});

test('restart puts both players back at the checkpoint with a fresh room', () => {
  const st = initState(3, 7, 2);
  for (let n = 0; n < 200; n++) step(st, 2, 1);
  step(st, 64, 0);
  assert.equal(st.cp, 2);
  assert.ok(Math.abs(st.p[0].x - st.p[1].x) < 60);
});
