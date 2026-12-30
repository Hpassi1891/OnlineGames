// 1. Spin Cycle: no gadgets, just each other.
import { T } from '../math.js';
import { builder } from './build.js';
import { kill } from '../sim.js';

export default function laundry() {
  const b = builder(), { s, one, spk, btn, mov, e, cp, say, deco } = b, G = 30;
  s(-3, 10, 3, 30);

  // Room 1: a wall too tall for one sock
  s(0, G, 9, 8); spk(9, G + 1, 2.5, 3, 'suds'); s(11.5, G, 40.5, 8);
  cp(3, G);
  say(0, 9, 'Move with your left thumb. JUMP is on the right.');
  s(13.3, G - 1, 2, 1, 'soap');
  mov('r1', 16, G, 2, 2.2, 0, -1.7, { spd: 2, look: 'soap' });
  s(18, G - 3.3, 4, 3.3);
  btn('r1', 19.4, G - 3.3, { latch: 1 });
  say(12, 18, 'Too high for one sock. Stand still so Stripe can hop on your head, or hop on his.', 'Too high for one sock. Hop on Dot\'s head, then jump from there!');

  // Room 2: two lanes that open each other
  cp(23.3, G);
  one(24.6, G - 2, 2.2);
  s(27.5, G - 4, 15, 0.7, 'shelf'); s(27.5, G - 9, 15, 1.5, 'shelf');
  btn('L1', 29, G); mov('U1', 32, G - 3.3, 0.7, 3.3, 0, 3.3, { look: 'door' });
  btn('L2', 34.2, G); mov('U2', 39, G - 3.3, 0.7, 3.3, 0, 3.3, { look: 'door' });
  mov('L1', 31, G - 7.5, 0.7, 3.5, 0, -3.2, { look: 'door' }); btn('U1', 33, G - 4);
  mov('L2', 36, G - 7.5, 0.7, 3.5, 0, -3.2, { look: 'door' }); btn('U2', 38, G - 4);
  say(23, 29, 'Split up: one takes the top shelf, one stays below.');
  say(29, 42, 'Your button opens the other lane. Wait for each other!');

  // Room 3: washing-line scales
  cp(44.5, G);
  s(47, G - 2, 5, 2, 'soap');
  e('crate', { x: 49, y: G - 3, w: 1, h: 1, hx: 49, hy: G - 3, vx: 0, vy: 0, on: -1, push: 0 });
  spk(52, G + 1, 8, 3, 'suds');
  e('bask', { id: 'bl', mate: 'br', x: 52.1, y: G - 2, w: 2, h: 0.5, y0: G - 2, range: 1.4 });
  e('bask', { id: 'br', mate: 'bl', x: 55, y: G - 2, w: 2.3, h: 0.5, y0: G - 2, range: 1.4 });
  mov('r3', 57.7, G + 4, 1.9, 0.5, 0, -7.4, { spd: 3, look: 'soap' });
  s(60, G - 5.6, 18, 14);
  btn('r3', 61, G - 5.6, { latch: 1 });
  say(45, 60, 'These trays share one rope. More weight on one side lifts the other.', 'These trays share one rope. That soap box looks heavy...');

  // Room 4: the drum fills up
  const F = G - 5.6; // 24.4
  cp(62.2, F);
  s(64, 0, 2, F - 3.4); mov('in', 65, F - 7, 0.8, 3.4, 0, 3.6, { look: 'door' });
  cp(71, F, { at: 66.6 });
  s(76, 6, 14, 24);
  const c = (who, x, y, w) => e('cpl', { who, x, y, w, h: 0.35, one: 1 });
  c(0, 67, 22.2, 2); c(1, 73.2, 22.2, 2); c(0, 69.3, 20, 1.7); c(1, 71.3, 20, 1.7);
  one(68, 17.9, 6);
  one(66, 14.6, 6); btn('r4', 67, 14.6, { latch: 1 });
  mov('r4', 76.2, 16.3, 2, 0.4, -4, 0, { look: 'soap', one: 1 });
  c(1, 66.3, 12.4, 2); c(0, 73.6, 12.4, 2); c(1, 69, 10.2, 1.8); c(0, 71.3, 10.2, 1.8);
  one(68.5, 8, 5);
  say(61, 66, 'Dotted steps only hold Dot. Striped steps only hold Stripe.');
  say(66, 76, 'The drum is filling. Climb!');
  b.goal(80, 3, 4, 3);
  say(77, 86, 'Out of the wash! Get in the basket together.');
  deco('washer', 5, G, 1); deco('washer', 36, G, 1.2); deco('drum', 71, 15, 1); deco('line', 12, G - 9, 1); deco('line', 46, G - 11, 1);

  return b.done({
    title: 'Spin Cycle', kit: 'none', theme: 'laundry', width: 88, bottom: 36, x: { wy: 26 * T, wt: 0, sx0: 66 * T, sx1: 76 * T },
    lines: ['We went in as a pair. Where are the others?', 'Forget the others. Why are you striped?'],
    tick(st, lv, ev) {
      const n = lv.cps.length - 1;
      if (st.cp < n) return;
      st.sig.in = 1;
      if (st.x.wt < 100) st.x.wt++; else st.x.wy = Math.max(5.6 * T, st.x.wy - 0.42);
      for (const p of st.p) if (p.x > 66 * T && p.x < 76 * T && p.y + p.h > st.x.wy + 12) kill(st, lv, ev, p, 'splash');
    },
    onKill(st, lv) { if (st.cp === lv.cps.length - 1) { st.x.wy = 26 * T; st.x.wt = 0; } },
  });
}
