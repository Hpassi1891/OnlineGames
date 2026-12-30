import { T } from '../js/sim/math.js';
import { L, R, U, D, J, A } from '../js/sim/input.js';
import { cx, feet } from './bots.js';
import { getLevel, hookTarget } from '../js/sim/sim.js';

export const laundry = [
  function* dot(h) {
    const { go, hop, leap, wait, it, sig, me } = h;
    yield* leap(8.6, 12.4); yield* hop(14.3); yield* go(15); yield* go(17.4);
    yield* wait(() => sig('r1')); yield* go(15.7); yield* wait(70); yield* hop(17); yield* hop(18.8); yield* go(23.6);
    // lower lane
    yield* go(29.6); yield* wait(() => sig('U1')); yield* wait(40); yield* go(34.8);
    yield* wait(() => sig('U2')); yield* wait(40); yield* go(45.8);
    // scales: once the soap box is on the near tray, take the far one
    yield* wait(() => h.ent('bl').y > 29.2 * T); yield* hop(47.6); yield* go(50.8); yield* leap(51.6, 56.1);
    yield* wait(() => me().on === h.ent('br').i + 1 && h.ent('br').y < 26.7 * T); yield* go(57); yield* hop(60.7); yield* go(61.6);
    yield* go(68);
    // the drum
    yield* wait(() => cx(it()) > 66.6 && sig('in')); yield* go(69); yield* hop(68); yield* hop(69.9); yield* hop(69); yield* go(68.6);
    yield* wait(() => sig('r4')); yield* wait(60); yield* go(71); yield* hop(72.6); yield* hop(70); yield* go(71.6);
    yield* hop(74); yield* hop(72); yield* hop(72.8); yield* go(73.3); yield* hop(76.6); yield* go(81);
  },
  function* stripe(h) {
    const { go, hop, leap, wait, it, sig, me } = h;
    yield* go(6); yield* leap(8.6, 12.4); yield* go(12.6); yield* hop(14.3); yield* go(14.6);
    yield* wait(() => cx(it()) > 17.2 && it().on === 0); yield* go(15.9);
    yield* hop(17.4); yield* hop(18.8); yield* go(20); yield* go(23.2);
    yield* hop(25.6); yield* hop(28.2);
    yield* wait(() => sig('L1')); yield* wait(40); yield* go(33.6);
    yield* wait(() => sig('L2')); yield* wait(40); yield* go(38.6);
    yield* wait(() => cx(it()) > 42); yield* go(45.6);
    yield* hop(47.4); while (h.ent('bl').y < 29.2 * T) yield R;
    yield* wait(() => sig('r3')); yield* wait(60); yield* hop(51); yield* wait(60); yield* leap(51.6, 56.1); yield* hop(58.6); yield* hop(60.8);
    yield* go(66.9); yield* wait(() => sig('in')); yield* wait(5); yield* go(72.4); yield* hop(74.2); yield* hop(72.2); yield* hop(73); yield* go(70.2);
    yield* wait(() => Math.abs(cx(it()) - 68.6) < 0.2 && it().on !== -1); yield* hop(68.6); yield* hop(68.6); yield* go(67.6);
    yield* wait(() => cx(it()) > 70); yield* hop(67.3); yield* hop(69.9); yield* hop(70); yield* go(73); yield* hop(76.6); yield* go(81.4);
  },
];
export const ALL = { 1: laundry };

// Stripe: hook the knob in front, swing, let go when flying the right way
function* swing(h, g, dir, until) {
  const { me } = h, B = dir > 0 ? R : L;
  yield A | B;
  while (me().hk === 1 && !(cx(me()) * dir > until * dir && me().vx * dir > 2)) yield A | B;
}
export const sewing = [
  function* dot(h) {
    const { go, hop, wait, it, sig, me } = h;
    yield* go(12); yield* throwAt(h, 17.8); yield* hop(13.5); yield* throwAt(h, 15.8); yield* hop(13.5); yield* hop(14.8);
    yield* go(21); yield* wait(() => cx(it()) > 29.9 && me().on !== -1); // yanked over
    yield* wait(() => cx(me()) > 29); yield* wait(() => me().on !== -1); yield* go(35.4);
    yield* wait(() => cx(me()) > 45); yield* wait(() => me().on !== -1);
    yield* go(54);
    yield* wait(() => sig('c1')); yield* wait(40); yield* throwAt(h, 13.6);
    yield* wait(() => sig('c2')); yield* wait(40); yield* throwAt(h, 11.7);
    yield* wait(() => sig('t1') && sig('t2')); yield* go(62.6); yield* wait(() => cx(it()) > 63); yield* wait(30);
    yield* throwAt(h, 11.6); yield* go(64); yield* wait(() => sig('ped')); yield* wait(20); yield* go(85);
  },
  function* stripe(h, g) {
    const { go, hop, wait, it, sig, me } = h;
    yield* go(11.5); yield* wait(() => cx(it()) > 16 && it().on === 0);
    yield* hop(13.5); yield* hop(13.5); yield* hop(14.8);
    yield* go(20.6); yield* cross(h, 22, [26.6], 32); yield* go(31.4); yield L; yield 0; yield* wait(10); yield* h.tap(A);
    yield* wait(() => cx(it()) > 35); yield* go(34.6); yield* cross(h, 36, [39.6, 43.4], 47); yield* go(46.6); yield L; yield 0; yield* wait(10); yield* h.tap(A);
    yield* wait(() => cx(it()) > 45 && it().on !== -1);
    yield* go(49); yield R; yield A; yield* wait(() => sig('t1'), A); yield 0; yield* wait(60);
    yield* go(52.6); yield R; yield A; yield* wait(() => sig('t2'), A); yield 0; yield* wait(60);
    yield* go(64.6); yield* wait(() => sig('wh')); yield* go(79.2); yield* wait(() => cx(it()) > 78); yield* go(85);
  },
];
// run off an edge and swing from knob to knob, releasing past each x
function* cross(h, edge, outs, land) {
  const { me } = h;
  while (cx(me()) < edge - 0.5) yield R;
  yield R | J; yield R | J; yield R | J; yield R | J; yield R;
  for (const o of outs) {
    let n = 0;
    yield R; yield R | A;
    while (me().hk === 1 && n++ < 200 && !(cx(me()) > o && me().vx > 1)) yield A | R;
    yield R | J; // hop off the yarn
    if (o !== outs[outs.length - 1]) for (let k = 0; k < 6; k++) yield R | J;
  }
  yield* h.wait(() => me().on !== -1, () => (cx(me()) < land - 1.2 && me().vx < 4 ? R : cx(me()) > land - 1.2 && me().vx > 1 ? L : 0));
}
// jump (if needed) and throw a pin when the hand is at tile height y
function* throwAt(h, y, dir = R) {
  const { me, wait } = h, hand = () => feet(me()) - 0.4;
  yield* wait(() => me().on !== -1 && !me().cool);
  yield dir; yield 0;
  let t = 0;
  while (hand() > y + 0.12 && t++ < 40) yield J;
  yield J | A; yield 0;
  yield* wait(() => me().on !== -1);
}
ALL[2] = sewing;

function* launch(h, x, to, top) { // stand on your plate, hold, drift over the ledge
  const { me, go, wait } = h;
  yield* go(x); yield A;
  while (feet(me()) > top + 1) yield A;
  yield* wait(() => me().on !== -1, () => (cx(me()) < to ? R : 0));
}
function* hang(h, to) {
  const { me } = h, good = [[22.2, 26.2], [27.7, 31], [32.5, 35.2]];
  yield* h.go(22.9); for (let k = 0; k < 30; k++) yield A;
  while (cx(me()) < to) yield R | (good.some(([a, b]) => cx(me()) > a && cx(me()) < b) ? A : 0);
}
export const fridge = [
  function* dot(h) {
    const { go, hop, wait, it, sig, me } = h;
    yield* launch(h, 13, 17, 17); yield* launch(h, 19.5, 22.6, 11);
    yield* hang(h, 36); yield* go(36); yield* wait(() => sig('lo') && sig('hi')); yield* go(43.4);
    const cart = () => h.g.st.ents.find((e) => e.k === 'cart'), ice = () => h.g.st.ents.find((e) => e.k === 'crush');
    yield* wait(() => it().on === cart().i + 1); yield* wait(20);
    yield* wait(() => cx(it()) > 56.8, () => (iceSafe(ice(), cart(), 4) ? A : 0));
    yield* wait(() => cart().x < 45 * T); yield* wait(20); yield* go(45.5);
    yield* wait(() => me().on === cart().i + 1 && cart().x > 53.8 * T); yield* go(58);
    yield* go(65); yield* lift(h);
  },
  function* stripe(h) {
    const { go, hop, wait, it, sig, me } = h;
    yield* launch(h, 14.9, 17, 17); yield* go(18); yield* wait(() => cx(it()) > 22);
    yield* hang(h, 36); yield* go(36); yield* wait(() => sig('lo') && sig('hi')); yield* go(42);
    const cart = () => h.g.st.ents.find((e) => e.k === 'cart'), ice = () => h.g.st.ents.find((e) => e.k === 'crush');
    yield* wait(() => cx(it()) > 43); yield* go(45.5); yield* wait(() => cart().x > 53.8 * T); yield* go(59);
    yield* wait(() => it().on === cart().i + 1 && Math.abs(it().vx) < 1); yield* wait(20);
    yield* wait(() => cx(it()) > 57, () => (iceSafe(ice(), cart(), 4) ? A : 0));
    yield* go(63); yield* lift(h);
  },
];
// push only while the icicle will be up when the tray passes
function iceSafe(c, cart) {
  const u = ((c.ct + c.ph) % c.per) / c.per;
  return cart.x / T > 44.2 || (u > 0.34 && u < 0.42);
}
function* lift(h) {
  const { me, it, wait, go } = h, st = h.g, l = h.ent('lift');
  yield* wait(() => cx(it()) > 61.6 && cx(it()) < 67.4);
  let n = 0;
  while (h.ent('lift').y > 3 * T + 1) {
    const danger = h.g.st.pr.find((b) => b.k === 'ice' && !b.wait && Math.abs(b.x + 15 + b.vx * 11 - me().x - 13) < 34);
    if (danger && me().on !== -1) n = 14;
    yield A | (n-- > 0 ? J : 0);
  }
  yield* go(74);
}
ALL[3] = fridge;

export const attic = [
  function* dot(h, g) {
    const { go, hop, wait, it, sig, me, tap } = h, lit = (on) => (me().lamp ? 1 : 0) !== on;
    yield* go(6.5); yield* wait(() => cx(it()) > 8.6 && it().on > 0);
    // shadow Stripe from below, hopping over the tacks
    yield* go(10.2); yield* wait(() => cx(it()) > 11.5); yield* hop(13); yield* go(14.6);
    yield* wait(() => cx(it()) > 14.6); yield* wait(20); yield* tap(A); // dark: shadow planks appear
    yield* wait(() => cx(it()) > 19.9); yield* hop(18.4); yield* go(19.8); yield* hop(22);
    yield* tap(A); yield* wait(() => sig('m1')); yield* wait(60); yield* go(30.4);
    // rotten planks: ask the level (Stripe would tell her)
    yield* planks(h, g); yield* go(46.8);
    yield* hop(47.4); yield* hop(49.4); yield* hop(47.4); yield* hop(50); yield* go(54.5);
    yield* wait(() => sig('code')); yield* go(60.4); yield* go(64);
    yield* wait(() => cx(it()) > 64.5);
    // lead with the light, one shelf ahead, so the bunnies are frozen when Stripe arrives
    for (const x of [67, 71, 74.6, 79.2, 82.8]) { yield* hop(x); yield* wait(() => cx(it()) > x - 0.6 && it().on !== -1); if (x < 82) yield* go(x + 1.2); }
    yield* go(90);
  },
  function* stripe(h, g) {
    const { go, hop, wait, it, sig, me } = h;
    yield* hop(6.2); yield* hop(8.7); yield* wait(() => cx(it()) > 9.8); yield* go(12.5); yield* wait(() => cx(it()) > 13.8);
    yield* go(14.8); yield* wait(() => !it().lamp); yield* wait(10); yield* go(20.1);
    yield* wait(() => it().lamp && cx(it()) > 21); yield* wait(10); yield* go(25.3); yield* wait(() => sig('m1')); yield* hop(23.4); yield* go(22); yield D; yield D | J; yield* wait(() => me().on !== -1);
    yield* wait(() => cx(it()) > 44.4); yield* go(30.4); yield* planks(h, g); yield* go(48);
    yield* wait(() => cx(it()) > 54 && feet(it()) < 12.5);
    const lv = getLevel(g.st.ch, g.st.seed);
    for (const c of lv.code) {
      const x = 50 + c * 2.3 + 0.85;
      yield* go(x - (cx(me()) < x ? 0.3 : -0.3)); yield* hop(x);  yield* wait(12);
    }
    yield* wait(() => sig('code')); yield* go(63.6); yield* wait(() => cx(it()) > 63.4); yield* go(65.4);
    for (const x of [67.6, 71.7, 75.4, 79.9, 83.4]) { yield* wait(() => cx(it()) > x - 1.6 && it().on !== -1); yield* wait(10); if (x > 68) yield* go(x - 3.2); yield* hop(x); }
    yield* wait(20); yield* go(90);
  },
];
function* planks(h, g) {
  const all = g.st.ents.filter((e) => e.k === 'plank');
  for (let c = 0; c < 5; c++) { const good = all.slice(c * 2, c * 2 + 2).find((e) => !e.fake); yield* h.hop((good.x + good.w / 2) / T); }
  yield* h.hop(44.6);
}
ALL[4] = attic;

export const wool = [
  function* dot(h) {
    const { go, hop, wait, it, sig, me, tap } = h;
    yield* go(5); yield* wait(20); yield* tap(A); yield* go(7); yield* wait(() => sig('b1')); yield* wait(50); yield* go(15.8);
    yield* wait(() => it().size > 0); yield* wait(110); yield* go(19.4); yield* wait(() => feet(me()) < 12.6);
    yield* go(22); yield* go(30.3); yield* wait(() => feet(me()) < 5.2); yield* go(33);
    yield* go(35.3); yield J; yield J; yield J; yield J | A; yield* wait(() => sig('b2')); yield* wait(60); yield* go(43.6);
    yield* wait(() => cx(it()) > 50 && it().on > 0); yield* hop(46); yield* wait(() => sig('b3')); yield* wait(60);
    yield* go(44); yield* hop(48); yield* go(61.5);
    yield* wait(() => cx(it()) > 60 && cx(it()) < cx(me())); yield* go(77.6); yield* go(84);
  },
  function* stripe(h) {
    const { go, hop, wait, it, sig, me, tap } = h;
    yield* go(5); yield* wait(() => me().size < 0); yield* go(13.4); yield* wait(40); yield* go(19.4);
    yield* wait(() => it().on !== -1 && feet(me()) < 14.4); yield* go(24.4); yield* tap(A);
    yield* wait(() => cx(it()) > 21.5); yield* go(28); yield* wait(() => sig('b2')); yield* wait(60);
    yield* go(44); yield* hop(46); yield* go(50.4); yield* wait(() => feet(me()) < 6);
    yield* wait(() => me().on === 0, R); yield* go(55.6); yield* wait(20); yield* go(60.4);
    yield* wait(() => cx(it()) > 61.2 && it().size > 0); yield* go(60.6);
    while (cx(me()) < 77) { const d = cx(it()) - cx(me()); yield d > 1.3 ? R : 0; if (cx(it()) > 77.4 && d < 1.4) yield R; }
    yield* go(84);
  },
];
ALL[6] = wool;

// Paper plane: fly for the middle of the gap, shoot whatever blocks the way.
function* pilotOrGunner(h, g, i) {
  for (;;) {
    const st = g.st, x = st.x, flying = (x.sw ? 0 : 1) === i, px = x.sx + x.px, near = (k) => st.ents.filter((e) => e.k === k);
    if (flying) {
      const pil = near('pil').filter((e) => e.x + e.w > px - 10 && e.x < px + 330).sort((a, b) => a.x - b.x);
      let ty = 6 * T;
      if (pil.length > 1) { const [a, b2] = pil[0].down ? [pil[0], pil[1]] : [pil[1], pil[0]]; ty = (a.y + a.h + b2.y) / 2; }
      else { const m = near('moth').filter((e) => e.hp > 0 && e.x > px && e.x < px + 160)[0]; if (m) ty = m.y > 6 * T ? m.y - 130 : m.y + 130; }
      const d = ty - x.py - 13;
      yield d > 14 ? D : d < -14 ? U : 0;
    } else {
      const t = near('knot').concat(near('moth')).filter((e) => e.hp > 0 && e.x > px - 60 && e.x < px + 560).sort((a, b) => a.x - b.x)[0];
      if (!t) { yield 0; continue; }
      let a = Math.atan2(t.y + 20 - x.py, t.x + 20 - px - 20) / (2 * Math.PI); a -= Math.floor(a);
      yield A | ((Math.round(a * 32) % 32 + 1) << 10);
    }
  }
}
ALL[5] = [(h, g) => pilotOrGunner(h, g, 0), (h, g) => pilotOrGunner(h, g, 1)];

// The Vacuum: a rough but honest pair of players.
function* bossBrain(h, g, i) {
  const { me, it } = h; let n = 0, prev = 0;
  const steer = (x) => { const d = x - cx(me()); return Math.abs(d) < 0.25 ? 0 : d > 0 ? R : L; };
  for (;;) {
    n++;
    const st = g.st, x = st.x, p = me();
    if (p.dead) { yield 0; continue; }
    const threat = st.pr.some((l) => l.k === 'lint' && l.x < p.x + 90 && l.x > p.x - 20 && l.y + l.h > p.y - 10) || (x.bx > 0 && x.bx - p.x < 85 && x.bx > p.x);
    let out = 0;
    if (x.ph === 5) out = steer(i ? 8.2 : 5.8) || ((x.last !== i && n % 6 < 3) ? A : 0);
    else if (x.ph === 3 && i === 1) out = p.hk === 1 ? A : steer(12.6) || (n % 12 < 6 ? R : A);
    else if (x.ph === 3 && i === 0) {
      if (feet(p) > 9.6 && !(cx(p) > 9.6 && cx(p) < 12.6 && p.on === -1)) {
        if (feet(p) > 11.7) out = p.on !== -1 ? steer(6.4) || (n % 40 < 25 ? J : 0) : steer(6.4) | J;
        else out = p.on !== -1 ? (cx(p) < 7 ? R : n % 40 < 25 ? J | R : 0) : R | J;
      } else out = p.on === -1 ? steer(11) : st.sig.flap && n % 20 < 3 ? A : steer(11.4) || (p.face < 0 ? R : 0);
    } else if (x.ph === 2 && i === 0) {
      const hand = feet(p) - 0.4, top = x.ny / T;
      const ok = hand > top + 0.15 && hand < top + 2.2;
      out = steer(5.5) || (p.face < 0 ? R : 0);
      if (cx(p) > 7) out = L;
      if (threat || (hand > top + 2 && p.on !== -1) || p.vy < 0) out |= J;
      if (ok && !p.cool && p.face > 0 && !(prev & A)) out = (out & J) | A;
      if (!(out & (A | J)) && p.face < 0 && cx(p) < 6) out = R;
    } else {
      out = steer(i ? 3 : 5) | (threat || p.vy < -1 ? J : 0);
    }
    prev = out;
    yield out;
  }
}
ALL[7] = [(h, g) => bossBrain(h, g, 0), (h, g) => bossBrain(h, g, 1)];
