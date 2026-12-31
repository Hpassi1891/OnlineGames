// 3. Fridge Door: both socks are magnets.
import { T, rnd, hit } from '../math.js';
import { builder } from './build.js';
import { kill } from '../sim.js';

export default function fridge() {
  const b = builder(), { s, spk, btn, mov, e, cp, say, deco } = b, G = 24, H = 17;
  const plate = (pol, x, w, y, up) => e('mag', { pol, x, w, y, h: 0.4, up: up ? 1 : 0, r: 5.4 });
  s(-3, 0, 3, 36);
  // Room 1: like colours push
  s(0, G, 16, 8); s(16, H, 8.2, 16); cp(3, G);
  plate(0, 12.2, 1.7, G, 1); plate(1, 14.1, 1.7, G, 1);
  say(0, 16, 'You are a MAGNET. Same colour pushes: stand on the dotted plate and hold.', 'You are a MAGNET. Same colour pushes: stand on the striped plate and hold.');
  // Room 2: two lanes, hanging from the opposite colour
  cp(17, H);
  plate(0, 18.6, 1.8, H, 1);
  s(21.5, 11, 16, 1, 'metal'); s(21.5, 4, 16, 1, 'metal');
  const row = (y, a) => [[22.2, 4.4], [26.6, 1], [27.6, 3.8], [31.4, 1], [32.4, 3.1]].forEach(([x, w], i) => plate(i % 2 ? 1 - a : a, x, w, y, 0));
  row(12, 0); row(5, 1);
  s(34, H, 10, 16); s(24.2, H + 1, 9.8, 15);
  spk(24.3, H + 0.7, 9.6, 0.3, 'ice'); spk(24.6, 10.7, 9.3, 0.3, 'ice');
  btn('lo', 35.4, H, { latch: 1, who: 1 }); btn('hi', 35.4, 11, { latch: 1, who: 0 });
  s(39, 0, 1, 12); mov('lo&hi', 39, 12, 1, 5, 0, -5, { look: 'door' });
  say(17, 23, 'Bounce off the dotted plate to reach the top lane.', 'You take the low lane. Dot goes high.');
  say(23, 38, 'Opposites pull: hold to hang under STRIPED plates. Let go under dotted ones!', 'Opposites pull: hold to hang under DOTTED plates. Let go under striped ones!');
  // Room 3: the ice-tray ferry
  cp(41, H);
  spk(44, H + 1.6, 13, 3, 'ice');
  e('cart', { pol: 0, x: 44.1, y: H, w: 2.8, h: 0.6, x0: 44.1, x1: 54.1, home: 44.1, vx: 0 });
  e('crush', { x: 49.6, y: 8, w: 1.2, h: 3.6, y0: 8, y1: 13.1, per: 150, ph: 0, ct: 0, f: 0, look: 'icicle' });
  s(48.6, 0, 3.2, 9, 'metal');
  s(57, H, 4, 16);
  say(40, 57, 'The tray is dotted: your magnet PUSHES it. Ferry Stripe over, and mind the icicle.', 'The tray is dotted: your magnet PULLS it. Ride across, then pull Dot to you.');
  // Room 4: a lift that needs both magnets
  cp(58.4, H);
  s(60, -8, 1, 21.6); s(61, 18, 7, 15); s(68, 3, 12, 30);
  e('lift', { id: 'lift', x: 61.05, y: H, w: 6.9, h: 0.8, y0: H, y1: 3, go: 0 });
  say(57, 68, 'The lift only climbs while you BOTH hold your magnets. Jump the ice!');
  b.goal(72, 0, 4, 3);
  deco('letter', 4, 14, 1, { c: 'A' }); deco('letter', 10, 12, 1, { c: 'M' }); deco('letter', 25, 8, 0.8, { c: 'Z' }); deco('letter', 46, 8, 1, { c: '7' }); deco('letter', 54, 6, 1, { c: 'Q' }); deco('list', 13, 14, 1);
  return b.done({
    title: 'Fridge Door', kit: 'mag', theme: 'fridge', width: 81, bottom: 33, x: { it: 0, side: 0, up: 0 },
    lines: ['I feel weirdly drawn to you.', 'That is just physics, Dot.'],
    respawn(st, lv, p) {
      const q = st.p[1 - p.i], l = st.ents[lv.ids.lift];
      if (l.y <= l.y1) return { x: 70 * T, y: 3 * T };
      if (st.cp === lv.cps.length - 1 && !q.dead && q.on === l.i + 1) return { x: l.x + l.w / 2, y: l.y - 4 };
      if (st.cp === 1 && !p.i && st.x.up) return { x: 23 * T, y: 11 * T }; // no need to bounce up again
      return null;
    },
    tick(st, lv, ev) {
      const d = st.p[0];
      if (st.cp === 1 && !d.dead && d.on !== -1 && d.x > 21.5 * T && d.y < 11 * T) st.x.up = 1;
      const l = st.ents[lv.ids.lift];
      if (st.p[0].dead && st.p[1].dead && l.y > l.y1) { l.y = l.y0; st.pr.length = 0; }
      const up = l.y < l.y0 - 1.5 * T && l.y > l.y1 + T;
      if (up && l.go && ++st.x.it >= 92) {
        st.x.it = 0; st.x.side = rnd(st) < 0.5 ? 0 : 1;
        st.pr.push({ k: 'ice', x: st.x.side ? l.x + l.w - 30 : l.x, y: l.y - 22, w: 30, h: 18, vx: st.x.side ? -3.6 : 3.6, ttl: 130, wait: 34 });
        ev.push({ k: 'icewarn', x: st.x.side ? l.x + l.w : l.x, y: l.y - 12 });
      }
      for (const b2 of st.pr) if (b2.k === 'ice') {
        if (b2.wait) { b2.wait--; b2.y = l.y - 22; continue; }
        b2.x += b2.vx; b2.y = l.y - 22;
        if (b2.x < l.x - 10 || b2.x + b2.w > l.x + l.w + 10) b2.ttl = 0;
        for (const p of st.p) if (hit({ x: p.x + 4, y: p.y, w: p.w - 8, h: p.h - 3 }, b2)) kill(st, lv, ev, p);
      }
    },
  });
}
