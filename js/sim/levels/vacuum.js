// 7. The Vacuum: pins and yarn against a very hungry appliance.
import { T, sinT, rnd, hit, toward } from '../math.js';
import { A } from '../input.js';
import { builder } from './build.js';
import { kill } from '../sim.js';
import { moveX } from '../physics.js';

export const PH = { INTRO: 0, SPIT: 1, SUCK: 2, STUN: 3, ROAR: 4, PLUG: 5 };
export const CLOG = 3, BAG = 3, TUG = 18;

export default function vacuum() {
  const b = builder(), { s, one, e, cp } = b, G = 14;
  s(-14, -6, 14, 30); s(0, G, 40, 8); s(19.6, -6, 7, 20, 'none');
  one(4.4, G - 2.4, 3); one(9.4, G - 4.6, 3.4);
  cp(4, G);
  e('tgt', { id: 'mouth', x: 17.7, y: 10, w: 1.4, h: 2.4, off: 1 });
  e('tgt', { id: 'bag', x: 18.7, y: 7.2, w: 1.1, h: 2.4, off: 1 });
  e('knob', { id: 'strap', x: 14.2, y: 6.6, pull: 'flap', look: 'cord', off: 1, len: 2.6 });
  e('spk', { id: 'brush', x: -20, y: G - 0.9, w: 1.7, h: 0.9, look: 'brush' });
  const go = (st, ph) => { st.x.ph = ph; st.x.t = 0; };
  return b.done({
    title: 'The Vacuum', kit: 'sew', theme: 'vacuum', width: 24, bottom: 24, arena: 1,
    x: { ph: 0, t: 0, round: 0, clog: 0, bag: 0, ny: 9.5 * T, tug: 0, last: -1, bx: -1, idle: 0 },
    lines: ['So THIS is where socks go.', 'Not today, dust breath.'],
    onHit(st, lv, ev, t) {
      if (t.id === 'mouth') { st.x.clog++; ev.push({ k: 'jam', x: t.x, y: t.y + 40 }); }
      else { st.x.bag++; ev.push({ k: 'smash', x: t.x, y: t.y + 40, w: 40 }); }
    },
    tick(st, lv, ev, ins) {
      const x = st.x, m = st.ents[lv.ids.mouth], bag = st.ents[lv.ids.bag], strap = st.ents[lv.ids.strap], brush = st.ents[lv.ids.brush];
      x.t++;
      let want = 9.6 * T;
      m.off = x.ph === PH.SUCK ? 0 : 1; strap.off = x.ph === PH.STUN ? 0 : 1;
      bag.off = x.ph === PH.STUN && st.sig.flap ? 0 : 1;
      if (x.ph === PH.INTRO && x.t > 170) go(st, PH.SPIT);
      else if (x.ph === PH.SPIT) {
        want = 9.4 * T + 2.2 * T * sinT(x.t / 170);
        const every = 74 - x.round * 12;
        if (x.t > 30 && x.t % every === 0) {
          st.pr.push({ k: 'lint', x: m.x - 10, y: m.y + 30, w: 28, h: 28, vx: -(2.6 + rnd(st) * 3.4), vy: -(1 + rnd(st) * 5), ttl: 330 });
          ev.push({ k: 'spit', x: m.x, y: m.y + 40 });
        }
        if (x.t > 330) { go(st, PH.SUCK); ev.push({ k: 'inhale', x: m.x, y: m.y }); }
      } else if (x.ph === PH.SUCK) {
        want = x.round === 0 ? 11.4 * T : x.round === 1 ? 8.7 * T : 10 * T + 1.6 * T * sinT(x.t / 210);
        if (x.t > 40) for (const p of st.p) {
          if (p.dead) continue;
          if (p.hk !== 1) moveX(st, lv, p, 1.5 + x.round * 0.35, p.i);
          if (p.x + p.w > m.x + 14 && hit(p, { x: m.x, y: m.y - 10, w: 90, h: m.h + 20 })) kill(st, lv, ev, p, 'gulp');
        }
        if (x.clog >= CLOG) { go(st, PH.STUN); x.bag = 0; ev.push({ k: 'stun', x: m.x, y: m.y }); }
        else if (x.t > 400) go(st, PH.SPIT);
      } else if (x.ph === PH.STUN) {
        want = 11.8 * T;
        if (x.bag >= BAG) { x.round++; x.clog = 0; go(st, PH.ROAR); st.sig.flap = 0; ev.push({ k: 'roar', x: 20 * T, y: 9 * T }); }
        else if (x.t > 560) { x.clog = 1; go(st, PH.SPIT); }
      } else if (x.ph === PH.ROAR && x.t > 110) {
        if (x.round >= 3) { go(st, PH.PLUG); x.nokit = 1; for (const p of st.p) p.hk = 0; } else go(st, PH.SPIT);
      } else if (x.ph === PH.PLUG) {
        want = 11.8 * T;
        for (const p of st.p) {
          const at = (p.i ? 8.2 : 5.8) * T;
          if (!st.done && !p.dead && Math.abs(p.x + 13 - at) < 1.3 * T && p.on === 0 && (ins[p.i] & A) && !(p.pi & A) && x.last !== p.i) {
            x.last = p.i; x.tug++; x.idle = 0; ev.push({ k: 'tug', x: p.x, y: p.y, i: p.i });
          }
        }
        if (++x.idle > 55) { x.idle = 0; if (x.tug) x.tug--; }
        if (x.tug >= TUG && !st.done) { st.done = 1; ev.push({ k: 'unplug', x: 2 * T, y: 13 * T }); }
      }
      x.ny = toward(x.ny, want, 3); m.y = x.ny;
      // the floor brush joins in from round two
      if (x.round && (x.ph === PH.SPIT || x.ph === PH.SUCK)) {
        if (x.bx < 0 && x.t % 210 === 60) { x.bx = 17 * T; ev.push({ k: 'spit', x: x.bx, y: G * T }); }
      } else if (x.ph !== PH.SPIT && x.ph !== PH.SUCK) x.bx = -1;
      if (x.bx >= 0) { x.bx -= 3.6 + x.round * 0.5; if (x.bx < 0) x.bx = -1; }
      brush.x = x.bx >= 0 ? x.bx : -20 * T;
      for (const l of st.pr) {
        if (l.k !== 'lint') continue;
        l.vy += 0.33; l.x += l.vx; l.y += l.vy;
        if (l.y + l.h > G * T) { l.y = G * T - l.h; l.vy = -7.2; }
        if (l.x < 0) { l.x = 0; l.vx = -l.vx; }
        if (l.x > 17 * T && l.vx > 0) l.ttl = 0;
        if (x.ph >= PH.STUN) l.ttl = Math.min(l.ttl, 10);
        for (const p of st.p) if (hit({ x: p.x + 4, y: p.y + 4, w: p.w - 8, h: p.h - 6 }, { x: l.x + 4, y: l.y + 4, w: 20, h: 20 })) { kill(st, lv, ev, p); }
      }
    },
  });
}
