// 6. One Ball of Wool: only one of you can be big at a time.
import { T } from '../math.js';
import { builder } from './build.js';

export default function wool() {
  const b = builder(), { s, btn, mov, e, cp, say, deco } = b, G = 20, H = 14;
  s(-3, 0, 3, 30);
  // Room 1: mouse hole, heavy plate, fan
  s(0, G, 20.6, 8); cp(3, G);
  s(8, 4, 3, 12); mov('b1', 8, 16, 3, 3.3, 0, -3.2, { look: 'door' });
  btn('b1', 12.8, G, { latch: 1 });
  say(0, 11, 'There is one ball of wool between you. WOOL makes one sock big and the other tiny.', 'There is one ball of wool between you. WOOL makes one sock big and the other tiny.');
  btn('h1', 14.8, G, { need: 2, w: 2, look: 'heavy' });
  mov('h1', 18.4, G, 2.1, 6, 0, -6, { spd: 2.2, look: 'lift' });
  s(20.6, H, 8.6, 14);
  btn('h2', 23.4, H, { need: 2, w: 2, look: 'heavy' });
  e('fan', { x: 18.2, y: H - 2.8, w: 2.4, h: 8.8, on: 'h2' });
  say(11, 20.5, 'The wide plate only moves for a BIG sock. Tiny socks take the lift.');
  say(20.5, 27, 'Big socks press plates. Tiny socks float on air. Leave nobody behind!');
  // Room 2: float up, swap, smash down
  cp(27.4, H);
  e('fan', { x: 29.2, y: 4.2, w: 2.3, h: 10 });
  s(29.2, H, 32.8, 14);
  s(31.5, 6, 2.5, 0.8, 'shelf'); e('crack', { x: 34, y: 6, w: 2.6, h: 0.8, broken: 0 }); s(36.6, 6, 3, 0.8, 'shelf');
  s(39.6, -4, 1, 14.6); s(31.5, 6.8, 0.8, 3.8); s(38.8, 6.8, 0.8, 3.8, 'shelf');
  mov('b2', 31.5, 10.6, 0.8, 3.4, 0, -3.2, { look: 'door' }); mov('b2', 38.8, 10.6, 1.8, 3.4, 0, -3.2, { look: 'door' });
  btn('b2', 34.8, H, { latch: 1 });
  say(27, 32, 'Something is locked in there. The roof looks cracked. Who can get up, and who can break it?');
  say(32, 40, 'Swap up here, then JUMP on the cracks!');
  // Room 3: spoon catapult
  cp(42.4, H);
  e('cat', { x: 45, y: H - 0.7, w: 6, h: 0.35, one: 1, tilt: 1, pow: 20.5 });
  s(52.4, 5, 6, 5.6); s(52.4, 5, 0.5, 5.6); mov('b3', 52.4, 10.6, 1, 3.4, 0, -3.2, { look: 'door' });
  btn('b3', 55, 5, { latch: 1 });
  say(42, 52, 'Tiny sock stands on one end of the spoon. Big sock jumps on the other.');
  // Room 4: the hairdryer
  cp(60, H);
  s(62, H, 30, 14);
  say(59, 66, 'A hairdryer! Tiny socks blow away. Walk right behind the big one.', 'A hairdryer! Tiny socks blow away. Walk right behind the big one.');
  mov('b4', 79, H - 6, 1, 6, 0, -5.8, { look: 'door' }); s(79, -4, 1, 12);
  btn('b4', 76.4, H, { need: 0.1, w: 2, latch: 1 });
  e('gust', { x: 65, y: 0, w: 13.5, h: 14 });
  b.goal(82, H - 3, 4, 3);
  deco('ball', 5, G, 1.3); deco('ball', 25, H, 0.8); deco('needles', 12, 12, 1); deco('ball', 47, 9, 1); deco('dryer', 78, 9, 1);
  return b.done({
    title: 'One Ball of Wool', kit: 'wool', theme: 'wool', width: 90, bottom: 27, x: { big: -1 },
    lines: ['Is it me or did you get taller?', 'Give that back when you are done.'],
    tick(st, lv, ev) {
      const g = st.ents.find((x) => x.k === 'gust');
      for (const p of st.p) {
        if (p.dead || p.size > 0 || p.x < g.x || p.x > g.x + g.w) continue;
        const q = st.p[1 - p.i], d = q.x - (p.x + p.w);
        const cover = !q.dead && q.size > 0 && d > -46 && d < 1.7 * T && Math.abs(q.y + q.h - p.y - p.h) < 1.4 * T && p.on !== 1000;
        if (cover) continue;
        p.vx = Math.max(p.vx - 1.5, -8); if (p.on !== -1) p.vy = -2.5;
        if (st.t % 9 === 0) ev.push({ k: 'blown', x: p.x, y: p.y });
      }
    },
  });
}
