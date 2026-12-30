// Short head-to-head games between chapters.
import { T, rnd, rint, hit, clamp } from '../math.js';
import { J, A } from '../input.js';
import { builder } from './build.js';

function arena(b) {
  const { s, one, cp } = b;
  s(-14, -8, 14, 30); s(22, -8, 14, 30); s(0, 13, 22, 8);
  one(2, 10.6, 4); one(16, 10.6, 4); one(8.5, 9.8, 5); one(4.6, 7.4, 3.4); one(14, 7.4, 3.4); one(9, 5.2, 4);
  cp(11, 13);
}

export function rush() {
  const b = builder(); arena(b);
  const spots = [[4, 9.4], [18, 9.4], [11, 8.6], [6.3, 6.2], [15.7, 6.2], [11, 4], [2, 12], [20, 12], [11, 12]];
  return b.done({
    title: 'Button Rush', sub: 'Versus', kit: 'dash', theme: 'sewing', width: 22, bottom: 24, arena: 1, versus: 1, lines: ['First to 10 buttons!', 'No shoving. (Shoving allowed.)'],
    x: { s0: 0, s1: 0, bx: 11 * T, by: 4 * T, at: 5, winner: -1 }, goalText: 'First to 10 buttons',
    tick(st, lv, ev) {
      const x = st.x;
      for (const p of st.p) {
        if (st.done || !hit(p, { x: x.bx - 14, y: x.by - 14, w: 28, h: 28 })) continue;
        x['s' + p.i]++; ev.push({ k: 'pick', x: x.bx, y: x.by, i: p.i });
        if (x['s' + p.i] >= 10) { x.winner = p.i; st.done = 1; }
        let n = rint(st, spots.length); if (n === x.at) n = (n + 4) % spots.length;
        x.at = n; x.bx = spots[n][0] * T; x.by = spots[n][1] * T;
      }
    },
  });
}

export function iron() {
  const b = builder(); arena(b);
  return b.done({
    title: 'Hot Iron', sub: 'Versus', kit: 'dash', theme: 'laundry', width: 22, bottom: 24, arena: 1, versus: 1, lines: ['It is SO hot. You have it.', 'Nope. Yours!'],
    x: { s0: 0, s1: 0, hot: -1, fuse: 0, cd: 0, wait: 120, winner: -1 }, goalText: 'Touch to pass the iron. First to 3 wins',
    tick(st, lv, ev) {
      const x = st.x, [p, q] = st.p;
      if (st.done) return;
      if (x.cd) x.cd--;
      if (x.wait) { if (!--x.wait) { x.hot = x.hot < 0 ? rint(st, 2) : 1 - x.hot; x.hot = clamp(x.hot, 0, 1); x.fuse = 480 + rint(st, 300); ev.push({ k: 'pick', x: st.p[x.hot].x, y: st.p[x.hot].y }); } return; }
      if (!x.cd && hit({ x: p.x - 3, y: p.y - 3, w: p.w + 6, h: p.h + 6 }, q)) { x.hot = 1 - x.hot; x.cd = 50; ev.push({ k: 'pass', x: st.p[x.hot].x, y: st.p[x.hot].y, i: x.hot }); }
      if (--x.fuse <= 0) {
        const l = st.p[x.hot]; x['s' + (1 - x.hot)]++;
        l.vy = -13; l.vx = l.face * -6; l.fly = 40; l.on = -1; ev.push({ k: 'boom', x: l.x + 13, y: l.y + 18 });
        x.wait = 110;
        if (x['s' + (1 - x.hot)] >= 3) { x.winner = 1 - x.hot; st.done = 1; }
      }
    },
  });
}

// Tug of war with timing: tap while the needle crosses the patch.
export const needle = (st, p) => { const per = Math.max(44, 84 - st.lt / 45), u = (st.x['n' + p] / per) % 2; return u < 1 ? u : 2 - u; };
export function tug() {
  const b = builder(); b.s(-14, 13, 50, 8); b.cp(11, 13);
  return b.done({
    title: 'Tug of Yarn', sub: 'Versus', kit: 'none', theme: 'wool', width: 22, bottom: 24, arena: 1, versus: 1, tug: 1, lines: ['I have been training.', 'You are a sock.'],
    x: { pos: 0, vel: 0, n0: 0, n1: 0, z0: 0.6, z1: 0.6, l0: 0, l1: 0, g0: 0, g1: 0, winner: -1 }, goalText: 'Tap when the needle is on the patch',
    step(st, lv, ev, ins) {
      const x = st.x;
      if (st.lt > 100 && !st.done) for (const p of st.p) {
        const i = p.i; x['n' + i]++;
        if (x['g' + i] > 0) x['g' + i]--; if (x['g' + i] < 0) x['g' + i]++;
        if (x['l' + i]) { x['l' + i]--; continue; }
        if (!((ins[i] & (J | A)) && !(p.pi & (J | A)))) continue;
        const d = Math.abs(needle(st, i) - x['z' + i]);
        if (d < 0.11) { x.vel += (i ? 1 : -1) * (d < 0.04 ? 3.4 : 2.2); x['g' + i] = 24; x['z' + i] = 0.15 + rnd(st) * 0.7; x['l' + i] = 10; ev.push({ k: 'tug', x: 11 * T, y: 11 * T, i }); }
        else { x['g' + i] = -24; x['l' + i] = 34; ev.push({ k: 'wrong', x: 11 * T, y: 11 * T, i }); }
      }
      x.pos += x.vel; x.vel *= 0.86;
      for (const p of st.p) { p.x = 11 * T + (p.i ? 150 : -176) + x.pos; p.y = 13 * T - p.h; p.on = 0; p.face = p.i ? -1 : 1; p.vx = x.vel; }
      if (Math.abs(x.pos) > 120 && !st.done) { x.winner = x.pos > 0 ? 1 : 0; st.done = 1; ev.push({ k: 'goal', x: 11 * T, y: 11 * T }); }
    },
  });
}
