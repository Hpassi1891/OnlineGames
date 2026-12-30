// 5. Paper Plane: one steers, one shoots, then you swap.
import { T, clamp, sinT, cosT, hit, toward, abs } from '../math.js';
import { L, R, U, D, J, A, aimOf } from '../input.js';
import { builder } from './build.js';

export const SPEED = 2.6, SW = 20 * T, SH = 12 * T, HP = 5;
export const pilotOf = (st) => (st.x.sw ? 0 : 1);
const CPS = [0, 118, 170, 236], SWAP_AT = 162, END = 318;

export default function plane() {
  const b = builder(), { e } = b;
  const pil = (x, gapY, gap, p) => { // two pencils with a gap between them
    e('pil', { x, y: gapY - gap / 2 - 12, w: 1.2, h: 12, oy: gapY - gap / 2 - 12, down: 1, ...p });
    e('pil', { x, y: gapY + gap / 2, w: 1.2, h: 12, oy: gapY + gap / 2, down: 0, ...p });
  };
  const gate = (x, ky, kx = 3, ky2) => {
    const g = e('gate', { x, y: 0, w: 0.7, h: 12, open: 0, n: ky2 === undefined ? 1 : 2 });
    e('knot', { x: x - kx, y: ky, w: 1.1, h: 1.1, g: g.i, hp: 2 });
    if (ky2 !== undefined) e('knot', { x: x - kx + 2, y: ky2, w: 1.1, h: 1.1, g: g.i, hp: 2 });
  };
  const moth = (x, y, amp, per, vx = -0.8) => e('moth', { x, y, w: 0.95, h: 0.8, oy: y * T, amp: amp * T, per, vx, hp: 1 });
  const bal = (x, y) => e('bal', { x, y, w: 0.9, h: 1.1, got: 0 });
  // A: pencils and balloons
  [[26, 6, 5.6], [35, 4, 5.2], [44, 8, 5], [53, 5, 4.6], [62, 7.5, 4.6]].forEach((p) => pil(...p));
  [[22, 3], [30.5, 9], [31.5, 2], [39.5, 9.5], [48.5, 2.5], [49, 9], [57.5, 9.5], [58, 2]].forEach((p) => bal(...p));
  // B: yarn curtains held shut by knots
  gate(76, 2.2, 4); gate(88, 8.8, 3.5); gate(100, 1.4, 3); moth(94, 6, 1.5, 90); moth(106, 4, 2, 80); gate(113, 9.4, 4);
  // C: moths and a draughty window
  e('wind', { x: 124, y: 0, w: 14, h: 12, f: -0.2 }); e('wind', { x: 144, y: 0, w: 12, h: 12, f: 0.2 });
  [[126, 3, 1.5, 80], [130, 8, 2, 70], [134, 5, 3, 90], [140, 9, 1, 60], [144, 3, 2, 80], [148, 6, 3, 70], [152, 9, 2, 60]].forEach((m) => moth(...m));
  [[128, 9.5], [137, 2], [146, 9.5], [154, 2.5]].forEach((p) => bal(...p));
  // D: sliding pencils, roles swapped
  [[182, 6, 5], [191, 5, 4.8], [200, 7, 4.6], [209, 6, 4.4]].forEach(([x, y, g], i) => pil(x, y, g, { amp: 1.5 * T, per: 210 - i * 15, ph: i * 0.3 }));
  [[186.5, 3], [195.5, 9], [204.5, 2.5], [213.5, 9], [217, 5]].forEach((p) => bal(...p));
  moth(222, 3, 2, 70); moth(226, 8, 2, 70); moth(230, 5, 3, 60);
  // E: double knots with company
  gate(250, 1.6, 6, 9.2); moth(256, 6, 3, 80); gate(270, 9.4, 6, 2); moth(262, 4, 2, 60); moth(277, 7, 2, 60); gate(290, 5.4, 7, 1.4); pil(299, 6, 4.4, { amp: T, per: 180 });
  [[258, 9.5], [281, 2.5], [304, 6], [306, 5], [308, 4.5], [310, 5], [312, 6]].forEach((p) => bal(...p));
  b.cp(0, 6);

  const crash = (st, ev, x) => {
    if (x.inv) return;
    x.hp--; x.inv = 80; ev.push({ k: 'bonk', x: x.sx + x.px + 28, y: x.py + 13 });
    if (x.hp <= 0) { x.out = 90; st.snag[pilotOf(st)]++; ev.push({ k: 'boom', x: x.sx + x.px + 28, y: x.py }); }
  };
  return b.done({
    title: 'Paper Plane', kit: 'none', theme: 'sky', width: END + 20, bottom: 40, plane: 1, end: END,
    lines: ['Can you fly this thing?', 'It is folded from a gas bill. How hard can it be?'],
    x: { sx: 0, px: 160, py: 220, vx: 0, vy: 0, hp: HP, inv: 0, sw: 0, ang: 0, cd: 0, roll: 0, rcd: 0, out: 0, pop: 0, seg: 0, msg: 200 },
    init(st, lv) { // resume at the last checkpoint
      const x = st.x, at = CPS[st.cp] || 0;
      x.sx = Math.max(0, at * T - 200); x.seg = st.cp; x.sw = at > SWAP_AT ? 1 : 0;
      for (const en of st.ents) if (en.x < x.sx) { en.got = 1; en.hp = 0; en.open = 1; }
    },
    step(st, lv, ev, ins) {
      const x = st.x, pi = pilotOf(st), fly = ins[pi], gun = ins[1 - pi];
      if (x.out) {
        if (!--x.out) { // back to the checkpoint with a full set of patches
          const pop = x.pop;
          st.x = { ...lv.x }; st.ents = lv.ents.map((q) => ({ ...q })); st.pr = [];
          lv.init(st, lv); st.x.pop = pop; st.x.inv = 90;
        }
        return;
      }
      if (x.msg) x.msg--; if (x.inv) x.inv--; if (x.cd) x.cd--; if (x.rcd) x.rcd--; if (x.roll) x.roll--;
      x.sx += SPEED;
      const at = (x.sx + x.px) / T;
      if (!x.sw && at > SWAP_AT) { x.sw = 1; x.msg = 220; x.inv = 120; ev.push({ k: 'swap', x: x.sx + x.px, y: x.py }); }
      if (x.seg + 1 < CPS.length && at > CPS[x.seg + 1]) { x.seg++; st.cp = x.seg; if (x.hp < HP) x.hp++; ev.push({ k: 'check', x: x.sx + x.px, y: x.py }); }
      // pilot
      const dx = (fly & R ? 1 : 0) - (fly & L ? 1 : 0), dy = (fly & D ? 1 : 0) - (fly & U ? 1 : 0);
      x.vx = dx ? clamp(x.vx + dx * 0.4, -4, 4) : x.vx * 0.9;
      x.vy = dy ? clamp(x.vy + dy * 0.5, -4.6, 4.6) : x.vy * 0.88;
      for (const w of st.ents) if (w.k === 'wind' && x.sx + x.px > w.x && x.sx + x.px < w.x + w.w) x.vy += w.f;
      if ((fly & (J | A)) && !(st.p[pi].pi & (J | A)) && !x.rcd) { x.roll = 28; x.rcd = 130; ev.push({ k: 'throw', x: x.sx + x.px, y: x.py }); }
      x.px = clamp(x.px + x.vx, 20, SW * 0.62); x.py = clamp(x.py + x.vy, 10, SH - 40);
      const box = { x: x.sx + x.px + 8, y: x.py + 6, w: 42, h: 16 };
      // gunner: aim with the stick, hold a button to fire spools
      let to = aimOf(gun) ? (aimOf(gun) - 1) / 32 : -1;
      if (to < 0) {
        const ax = (gun & R ? 1 : 0) - (gun & L ? 1 : 0), ay = (gun & D ? 1 : 0) - (gun & U ? 1 : 0);
        if (ax || ay) to = ax > 0 ? (ay > 0 ? 0.125 : ay < 0 ? 0.875 : 0) : ax < 0 ? (ay > 0 ? 0.375 : ay < 0 ? 0.625 : 0.5) : ay > 0 ? 0.25 : 0.75;
      }
      if (to >= 0) { let d = to - x.ang; d -= Math.floor(d + 0.5); x.ang = abs(d) < 0.022 ? to : x.ang + (d > 0 ? 0.022 : -0.022); x.ang -= Math.floor(x.ang); }
      if ((gun & (J | A)) && !x.cd) {
        x.cd = 13;
        st.pr.push({ k: 'spool', x: x.sx + x.px + 24, y: x.py + 2, w: 10, h: 10, vx: cosT(x.ang) * 11 + SPEED, vy: sinT(x.ang) * 11, ttl: 80 });
        ev.push({ k: 'shoot', x: x.sx + x.px, y: x.py });
      }
      // the sky
      const seen = x.sx + SW + 60;
      for (const o of st.ents) {
        if (o.x > seen + 200 || o.x + o.w < x.sx - 80) continue;
        if (o.k === 'pil') {
          if (o.amp) o.y = o.oy * T + o.amp * sinT(st.lt / o.per + (o.ph || 0));
          if (hit(box, o) && !x.roll) crash(st, ev, x);
        } else if (o.k === 'gate') {
          if (!o.open && hit(box, o)) { crash(st, ev, x); o.open = 1; ev.push({ k: 'smash', x: o.x, y: x.py, w: 30 }); }
        } else if (o.k === 'moth' && o.hp > 0) {
          if (o.x < seen) { o.x += o.vx; o.y = o.oy + o.amp * sinT(st.lt / o.per + o.i * 0.37); }
          if (hit(box, o)) { o.hp = 0; if (!x.roll) crash(st, ev, x); ev.push({ k: 'poof', x: o.x + 18, y: o.y + 16 }); }
        } else if (o.k === 'bal' && !o.got && hit(box, o)) { o.got = 1; x.pop++; ev.push({ k: 'popb', x: o.x + 18, y: o.y + 20 }); }
      }
      for (const s of st.pr) {
        s.ttl--; s.x += s.vx; s.y += s.vy;
        for (const o of st.ents) {
          if (s.ttl <= 0) break;
          if (o.k === 'pil' && hit(s, o)) s.ttl = 0;
          else if (o.k === 'knot' && o.hp > 0 && hit(s, { x: o.x - 5, y: o.y - 5, w: o.w + 10, h: o.h + 10 })) {
            s.ttl = 0; o.hp--; ev.push({ k: 'jam', x: s.x, y: s.y });
            if (!o.hp) { const g = st.ents[o.g]; if (!--g.n) { g.open = 1; ev.push({ k: 'solve', x: g.x, y: x.py }); } }
          } else if (o.k === 'moth' && o.hp > 0 && hit(s, o)) { s.ttl = 0; o.hp = 0; x.pop++; ev.push({ k: 'poof', x: o.x + 18, y: o.y + 16 }); }
          else if (o.k === 'bal' && !o.got && hit(s, o)) { s.ttl = 0; o.got = 1; x.pop++; ev.push({ k: 'popb', x: o.x + 18, y: o.y + 20 }); }
        }
      }
      st.pr = st.pr.filter((s) => s.ttl > 0);
      for (const p of st.p) { p.x = x.sx + x.px + (p.i === pi ? 24 : 2); p.y = x.py - 20; p.on = 0; p.face = 1; }
      if (at > END - 2 && !st.done) { st.done = 1; ev.push({ k: 'goal', x: x.sx + x.px, y: x.py }); }
    },
  });
}
