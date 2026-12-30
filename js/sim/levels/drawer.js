// The end: home, in the sock drawer.
import { T } from '../math.js';
import { builder } from './build.js';

export default function drawer() {
  const b = builder(), { s, one, cp, deco } = b;
  s(-14, -8, 14, 30); s(22, -8, 14, 30); s(0, 13, 22, 8); one(3, 10.8, 3); one(16, 10.8, 3); one(9, 9, 4);
  cp(11, 13);
  deco('ball', 4, 13, 1); deco('ball', 18, 13, 0.8);
  return b.done({
    title: 'The Sock Drawer', sub: 'Home', kit: 'none', theme: 'home', width: 22, bottom: 24, arena: 1, ending: 1, x: { hug: 0, best: 0 },
    lines: ['We do not match at all.', 'Best pair in the drawer.'],
    tick(st, lv, ev) {
      const [p, q] = st.p, near = Math.abs(p.x - q.x) < 1 * T && Math.abs(p.y - q.y) < 1.2 * T;
      st.x.hug = near ? Math.min(st.x.hug + 1, 120) : Math.max(0, st.x.hug - 2);
      if (near && st.t % 22 === 0) ev.push({ k: 'heart', x: (p.x + q.x) / 2 + 13, y: p.y - 6 });
    },
  });
}
