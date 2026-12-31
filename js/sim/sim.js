// The whole game as a pure function: step(state, inputDot, inputStripe).
// State is plain JSON with flat objects, so it can be copied, hashed, sent and
// replayed. Nothing here may touch the DOM, the clock or Math.random.
import { T, sqrt, clamp, abs, sign, toward, sinT, cosT, hit, rnd } from './math.js';
import { L, R, U, D, J, A, RESET, emoteOf, aimOf } from './input.js';
import { RUN, GRAV, JUMP, MAXFALL, HEAD, solid, query, blockedAt, moveX, moveY } from './physics.js';
import { getLevel, ORDER } from './levels/index.js';

export { ORDER, getLevel };
export const DEAD_FRAMES = 55;

const newPlayer = (i) => ({
  i, x: 0, y: 0, w: 26, h: 36, vx: 0, vy: 0, face: 1, on: -1, coy: 0, buf: 0, jmp: 0, drop: 0,
  pi: 0, dead: 0, inv: 0, cool: 0, fly: 0, c: 0, mx: 0, my: 0, em: 0, emT: 0, run: 0,
  hk: 0, hx: 0, hy: 0, hl: 0, hi: -1, mag: 0, lamp: 1, size: 0, land: 0, ready: 0,
});

export function initState(ch, seed, cp = 0, snag = [0, 0]) {
  const lv = getLevel(ch, seed);
  const st = {
    t: 0, lt: 0, ch, seed, rng: (seed ^ Math.imul(ch + 7, 2654435761)) >>> 0, cp,
    p: [newPlayer(0), newPlayer(1)], ents: lv.ents.map((e) => ({ ...e })), pr: [],
    sig: {}, x: { ...lv.x }, done: 0, win: 0, snag: [snag[0], snag[1]],
  };
  for (const p of st.p) { p.c = cp; place(st, lv, p); }
  if (lv.init) lv.init(st, lv);
  return st;
}

export function cloneState(s) {
  return {
    ...s, p: [{ ...s.p[0] }, { ...s.p[1] }], ents: s.ents.map((e) => ({ ...e })),
    pr: s.pr.map((e) => ({ ...e })), sig: { ...s.sig }, x: { ...s.x }, snag: [s.snag[0], s.snag[1]],
  };
}

function overwrite(st, src) { for (const k in src) st[k] = src[k]; }

function place(st, lv, p) {
  const c = lv.cps[st.cp] || lv.cps[0];
  let x = c.x, y = c.y;
  if (lv.respawn) { const r = lv.respawn(st, lv, p); if (r) { x = r.x; y = r.y; } }
  p.w = 26; p.h = 36; p.size = 0;
  if (lv.kit === 'wool' && st.x.big >= 0) setBox(p, st.x.big === p.i ? 1 : -1);
  p.x = x - p.w / 2 + (p.i ? 18 : -18); p.y = y - p.h - 1;
  p.vx = p.vy = 0; p.on = -1; p.hk = 0; p.fly = 0; p.mag = 0;
}

export function kill(st, lv, ev, p, how = 'pop') {
  if (p.dead || p.inv || st.done) return;
  if (p.hk === 1 && st.ents[p.hi].pull) st.sig[st.ents[p.hi].pull] = 0;
  p.dead = DEAD_FRAMES; p.hk = 0; p.mag = 0; st.snag[p.i]++;
  ev.push({ k: how, x: p.x + p.w / 2, y: p.y + p.h / 2, i: p.i });
  if (lv.onKill) lv.onKill(st, lv, ev, p);
}

// 'a&b|c' style conditions on signals
export function cond(st, c) {
  return c.split('|').some((o) => o.split('&').every((n) => (n[0] === '!' ? !st.sig[n.slice(1)] : st.sig[n])));
}

export const weight = (p) => (p.size > 0 ? 3 : p.size < 0 ? 0.5 : 1);
export function loadOn(st, e) {
  let w = 0;
  for (const p of st.p) {
    if (p.dead) continue;
    const q = st.p[1 - p.i];
    const on = p.on === HEAD ? q.on : p.on; // a rider counts with whoever carries them
    const c = on > 0 && on < HEAD ? st.ents[on - 1] : null;
    if (on === e.i + 1 || (c && c.k === 'crate' && c.on === e.i + 1)) w += weight(p);
  }
  for (const c of st.ents) if (c.k === 'crate' && c.on === e.i + 1) w += 1;
  return w;
}

// ---------------------------------------------------------------- step
export function step(st, i0, i1, ev = []) {
  const ins = [i0, i1];
  const lv = getLevel(st.ch, st.seed);
  st.t++;
  if (st.win) return winStep(st, ins, ev);
  if (((i0 & RESET) && !(st.p[0].pi & RESET)) || ((i1 & RESET) && !(st.p[1].pi & RESET))) {
    const t = st.t, lt = st.lt;
    overwrite(st, initState(st.ch, st.seed, st.cp, st.snag));
    st.t = t; st.lt = lt; st.p[0].pi = i0; st.p[1].pi = i1;
    ev.push({ k: 'restart', x: 0, y: 0 });
    return st;
  }
  st.lt++;
  for (const p of st.p) emotes(p, ins[p.i], ev);
  if (lv.step) lv.step(st, lv, ev, ins);
  else platformStep(st, lv, ev, ins);
  st.p[0].pi = i0; st.p[1].pi = i1;
  if (st.done && ++st.done > 80) { st.win = 1; st.p[0].ready = st.p[1].ready = 0; ev.push({ k: 'win', x: 0, y: 0 }); }
  return st;
}

function winStep(st, ins, ev) {
  st.win++;
  for (const p of st.p) {
    emotes(p, ins[p.i], ev);
    if (st.win > 50 && (ins[p.i] & (J | A)) && !(p.pi & (J | A)) && !p.ready) { p.ready = 1; ev.push({ k: 'ready', x: 0, y: 0, i: p.i }); }
    p.pi = ins[p.i];
  }
  if (st.p[0].ready && st.p[1].ready) {
    const at = ORDER.indexOf(st.ch), t = st.t, pi = [st.p[0].pi, st.p[1].pi];
    const next = ORDER[(at + 1) % ORDER.length];
    overwrite(st, initState(next, st.seed));
    st.t = t; st.p[0].pi = pi[0]; st.p[1].pi = pi[1];
    ev.push({ k: 'chapter', x: 0, y: 0 });
  }
  return st;
}

function emotes(p, inp, ev) {
  if (p.emT) p.emT--;
  const e = emoteOf(inp);
  if (e && !emoteOf(p.pi) && p.emT < 60) { p.em = e; p.emT = 110; ev.push({ k: 'emote', x: p.x, y: p.y, i: p.i, e }); }
}

export function platformStep(st, lv, ev, ins) {
  for (const e of st.ents) updateEnt(st, lv, ev, e);
  for (const p of st.p) updatePlayer(st, lv, ev, p, ins[p.i]);
  for (const e of st.ents) if (e.k === 'crate') updateCrate(st, lv, ev, e);
  updateShots(st, lv, ev);
  if (lv.tick) lv.tick(st, lv, ev, ins);
  touch(st, lv, ev);
}

// ---------------------------------------------------------------- things
function updateEnt(st, lv, ev, e) {
  e.dx = 0; e.dy = 0;
  switch (e.k) {
    case 'btn': {
      let w = 0;
      for (const p of st.p) if (!p.dead && (e.who === undefined || e.who === p.i) && onPad(e, p)) w += weight(p);
      for (const c of st.ents) if (c.k === 'crate' && onPad(e, c)) w += 1;
      const down = w >= (e.need || 0.1) || (e.latch && e.down) ? 1 : 0;
      if (down !== (e.down || 0)) ev.push({ k: down ? 'press' : 'unpress', x: e.x + e.w / 2, y: e.y });
      e.down = down;
      st.sig[e.id] = down;
      break;
    }
    case 'mov': {
      const go = cond(st, e.on);
      const nx = toward(e.x, go ? e.bx : e.ax, e.spd), ny = toward(e.y, go ? e.by : e.ay, e.back && !go ? e.back : e.spd);
      const moving = shift(st, e, nx, ny);
      if (moving && !e.was) ev.push({ k: 'slide', x: e.x + e.w / 2, y: e.y + e.h / 2 });
      e.was = moving ? 1 : 0;
      break;
    }
    case 'plat': {
      e.jam = e.jamBy && cond(st, e.jamBy) ? 1 : 0;
      if (!e.jam) e.ct++;
      const f = 0.5 - 0.5 * cosT(e.ct / e.per + (e.ph || 0));
      const nx = e.ax + (e.bx - e.ax) * f, ny = e.ay + (e.by - e.ay) * f;
      e.dx = nx - e.x; e.dy = ny - e.y; e.x = nx; e.y = ny;
      break;
    }
    case 'bask': {
      const d = loadOn(st, e) - loadOn(st, st.ents[lv.ids[e.mate]]);
      shift(st, e, e.x, toward(e.y, e.y0 + clamp(d, -1, 1) * e.range, 1.7));
      break;
    }
    case 'moon': case 'shade': {
      const l = st.p[0]; let lit = 0;
      if (l.lamp && !l.dead) lit = reach(l, e) < LAMP ? 1 : 0;
      if (lit !== e.lit) ev.push({ k: lit ? 'lit' : 'unlit', x: e.x + e.w / 2, y: e.y });
      e.lit = lit;
      break;
    }
    case 'crush': {
      e.jam = e.jamBy && cond(st, e.jamBy) ? 1 : 0;
      if (!e.jam) e.ct++;
      const u = (e.ct + e.ph) % e.per / e.per;
      const f = u < 0.1 ? u * 10 : u < 0.4 ? 1 : u < 0.6 ? 1 - (u - 0.4) * 5 : 0;
      const ny = e.y0 + (e.y1 - e.y0) * f;
      e.dy = ny - e.y; e.y = ny; e.f = f;
      if (!e.jam && (e.ct + e.ph) % e.per === Math.floor(e.per * 0.1)) ev.push({ k: 'thud', x: e.x + e.w / 2, y: e.y + e.h });
      break;
    }
    case 'wheel':
      if (e.jam) { e.jam--; if (!e.jam) ev.push({ k: 'unjam', x: e.x + e.w / 2, y: e.y + e.h / 2 }); }
      st.sig[e.id] = e.jam ? 1 : 0;
      break;
    case 'cart': {
      // A charged tray on a rail: like colours push it away, unlike ones pull it.
      let a = 0;
      for (const p of st.p) {
        if (!p.mag || p.dead || p.on === e.i + 1) continue;
        const d = e.x + e.w / 2 - (p.x + p.w / 2);
        if (abs(d) > 15 * T || abs(e.y - p.y) > 5 * T) continue;
        a += (p.i === e.pol ? 1 : -1) * sign(d) * 0.16;
      }
      if (!a) a = clamp((e.home - e.x) * 0.01, -0.03, 0.03);
      e.vx = clamp((e.vx + a) * 0.985, -4.5, 4.5);
      let nx = e.x + e.vx;
      if (nx < e.x0 || nx > e.x1) { nx = clamp(nx, e.x0, e.x1); e.vx = 0; }
      shift(st, e, nx, e.y);
      break;
    }
    case 'lift': {
      const go = st.p.every((p) => !p.dead && p.mag && p.on !== 0) ? 1 : 0;
      e.go = go;
      if (e.y <= e.y1) break; // arrived: it stays up
      shift(st, e, e.x, go ? Math.max(e.y1, e.y - 1) : Math.min(e.y0, e.y + 1.2));
      break;
    }
    case 'plank': e.lit = st.p[0].lamp && !st.p[0].dead && reach(st.p[0], e) < LAMP ? 1 : 0; break;
    case 'pin': if (e.on && e.ttl && !--e.ttl) e.on = 0; break;
    case 'mark': if (e.ttl) e.ttl--; break;
    case 'crack': break;
    case 'ghost': {
      const p = st.p[1], l = st.p[0];
      e.lit = l.lamp && !l.dead && reach(l, e) < LAMP ? 1 : 0;
      const awake = !p.dead && !p.inv && p.x > e.zx0 && p.x < e.zx1 && !cond(st, e.off);
      const tx = awake ? p.x : e.hx, ty = awake ? p.y : e.hy;
      if (!(e.lit && awake)) {
        const dx = tx - e.x, dy = ty - e.y, d = sqrt(dx * dx + dy * dy);
        if (d > 3) { e.x += dx / d * e.spd; e.y += dy / d * e.spd; e.face = sign(dx) || 1; }
      }
      break;
    }
  }
}

export const LAMP = 4.3 * T;
function reach(l, e) { // distance from the lantern to the nearest point of a box
  const cx = l.x + l.w / 2, cy = l.y + l.h / 2;
  const dx = cx - clamp(cx, e.x, e.x + e.w), dy = cy - clamp(cy, e.y, e.y + e.h);
  return sqrt(dx * dx + dy * dy);
}

const onPad = (e, b) => abs(b.y + b.h - e.y) < 5 && b.x + b.w > e.x + 5 && b.x < e.x + e.w - 5;

// Moves a solid thing, unless someone who isn't riding it is in the way.
function shift(st, e, nx, ny) {
  if (nx === e.x && ny === e.y) return false;
  const box = { x: nx, y: ny, w: e.w, h: e.h };
  const bodies = [st.p[0], st.p[1]];
  for (const c of st.ents) if (c.k === 'crate') bodies.push(c);
  for (const b of bodies) {
    if (b.dead || !hit(box, b)) continue;
    if (b.on === e.i + 1 || b.y + b.h <= e.y + 3 || e.one) continue;
    const q = b.on === HEAD ? st.p[1 - b.i] : null;
    if (q && q.on === e.i + 1) continue;
    return false;
  }
  e.dx = nx - e.x; e.dy = ny - e.y; e.x = nx; e.y = ny;
  return true;
}

function ride(st, lv, b, who) {
  if (b.on > 0 && b.on < HEAD) {
    const e = st.ents[b.on - 1];
    if (solid(e, who)) { moveX(st, lv, b, e.dx, who); b.y += e.dy; }
  }
}

function updateCrate(st, lv, ev, c) {
  if (c.push) c.push--;
  ride(st, lv, c, -1);
  c.vy = Math.min(c.vy + GRAV, MAXFALL);
  const v = c.vy;
  const s = moveY(st, lv, c, c.vy, -1);
  if (s && v > 5) ev.push({ k: 'thud', x: c.x + c.w / 2, y: c.y + c.h });
  c.on = s ? (s.i === undefined ? 0 : s.i + 1) : -1;
  let lost = c.y > lv.killY;
  for (const e of st.ents) if (e.k === 'spk' && hit(c, e)) lost = true;
  if (lost) { c.x = c.hx; c.y = c.hy; c.vy = 0; c.on = -1; ev.push({ k: 'poof', x: c.x + c.w / 2, y: c.y }); }
}

// ---------------------------------------------------------------- players
function setBox(p, size) {
  const cx = p.x + p.w / 2, by = p.y + p.h;
  p.size = size;
  p.w = size > 0 ? 40 : size < 0 ? 16 : 26; p.h = size > 0 ? 56 : size < 0 ? 20 : 36;
  p.x = cx - p.w / 2; p.y = by - p.h;
}

function updatePlayer(st, lv, ev, p, inp) {
  const q = st.p[1 - p.i], pressed = inp & ~p.pi;
  if (p.dead) {
    if (!--p.dead) { place(st, lv, p); p.inv = 70; ev.push({ k: 'spawn', x: p.x + p.w / 2, y: p.y + p.h / 2, i: p.i }); }
    return;
  }
  if (p.inv) p.inv--;
  if (p.cool) p.cool--;
  if (p.drop) p.drop--;
  if (p.land) p.land--;
  const ox = p.x, oy = p.y;

  // being carried
  if (p.on === HEAD && !q.dead) {
    moveX(st, lv, p, q.mx, p.i);
    const y = p.y; p.y = q.y - p.h;
    if (blockedAt(st, lv, p.i, p, p)) { p.y = y; p.on = -1; }
  } else ride(st, lv, p, p.i);

  const dir = (inp & R ? 1 : 0) - (inp & L ? 1 : 0);
  if (dir) p.face = dir;
  if (p.fly) p.fly--;
  const grounded = p.on !== -1;
  if (p.hk !== 1 && !p.fly) {
    const max = (p.size > 0 ? 3.5 : p.size < 0 ? 4.8 : RUN) * (st.x.hot === p.i ? 1.12 : 1);
    const acc = grounded ? 0.7 : 0.42;
    if (dir) { if (abs(p.vx) < max || sign(p.vx) !== dir) p.vx = clamp(p.vx + dir * acc, -Math.max(max, abs(p.vx)), Math.max(max, abs(p.vx))); else if (grounded) p.vx = toward(p.vx, dir * max, 0.4); }
    else p.vx = toward(p.vx, 0, grounded ? 0.7 : 0.18);
  }
  p.run = dir && grounded ? p.run + 1 : 0;

  // jump: forgiving edges (coyote time) and early presses (buffer)
  p.coy = grounded ? 7 : p.coy ? p.coy - 1 : 0;
  if (pressed & J) p.buf = 7; else if (p.buf) p.buf--;
  if (p.buf && p.coy) {
    const s = p.on > 0 && p.on < HEAD ? st.ents[p.on - 1] : null;
    if ((inp & D) && p.on !== HEAD && onlyOneWay(st, lv, p)) { p.drop = 9; p.y += 3; }
    else {
      p.vy = -(p.size < 0 ? 10 : JUMP); p.jmp = 1;
      if (s && s.dy < 0) p.vy += Math.max(s.dy, -3);
      ev.push({ k: 'jump', x: p.x + p.w / 2, y: p.y + p.h, i: p.i, s: p.size });
    }
    p.buf = 0; p.coy = 0; p.on = -1;
  }
  if (p.jmp && !(inp & J)) { if (p.vy < -4) p.vy *= 0.55; p.jmp = 0; }
  if (p.vy >= 0) p.jmp = 0;

  p.vy = Math.min(p.vy + GRAV, MAXFALL);
  if (KITS[lv.kit] && !st.x.nokit) KITS[lv.kit](st, lv, ev, p, q, inp, pressed, dir);

  for (const e of st.ents) if (e.k === 'fan' && hit(p, e) && p.size <= 0 && (!e.on || cond(st, e.on))) {
    p.vy = Math.max(p.vy - (p.size < 0 ? 1.05 : 0.2), -6);
  }

  if (moveX(st, lv, p, p.vx, p.i)) { p.vx = p.hk === 1 ? -p.vx * 0.4 : 0; if (p.fly) p.fly = 0; }
  const v = p.vy, was = p.on;
  const s = moveY(st, lv, p, p.vy, p.i);
  p.on = s ? (s.i === undefined ? 0 : s.i + 1) : -1;
  if (!s && v >= 0 && !q.dead && q.on !== HEAD && p.x + p.w > q.x + 3 && p.x < q.x + q.w - 3) {
    const bot = p.y + p.h;
    if (bot >= q.y && bot - v <= q.y + 7 + Math.max(0, -q.my)) { p.y = q.y - p.h; p.vy = 0; p.on = HEAD; }
  }
  if (p.on !== -1) {
    p.fly = 0;
    if (was === -1 && v > 3) { p.land = 9; ev.push({ k: 'land', x: p.x + p.w / 2, y: p.y + p.h, v, s: p.size }); if (s && s.k) landed(st, lv, ev, p, s, v); }
  }
  p.mx = p.x - ox; p.my = p.y - oy;
  if (p.y > lv.killY) kill(st, lv, ev, p);
}

function onlyOneWay(st, lv, p) {
  const below = query(st, lv, p.i, p, { x: p.x, y: p.y + p.h, w: p.w, h: 3 });
  return below.length > 0 && below.every((s) => s.one && s.k !== 'cat');
}

function landed(st, lv, ev, p, s, v) {
  if (s.k === 'crack' && p.size > 0) { s.broken = 1; p.vy = 2; p.on = -1; ev.push({ k: 'smash', x: s.x + s.w / 2, y: s.y, w: s.w }); }
  if (s.k === 'cat' && p.size > 0 && v > 5) {
    const side = p.x + p.w / 2 > s.x + s.w / 2 ? 1 : -1;
    for (const o of st.p) {
      if (o === p || o.dead || o.on !== s.i + 1) continue;
      if (sign(o.x + o.w / 2 - (s.x + s.w / 2)) === side) continue;
      o.vy = -s.pow; o.on = -1; o.jmp = 0; o.coy = 0; o.y -= 2;
      ev.push({ k: 'spring', x: o.x, y: o.y });
    }
    if (s.tilt !== side) { s.tilt = side; ev.push({ k: 'thud', x: s.x + s.w / 2, y: s.y }); }
  }
}

// ---------------------------------------------------------------- gadgets
const HOOK = 8.6 * T, YANK = 13 * T;

export function hookTarget(st, p, inp) {
  const q = st.p[1 - p.i], cx = p.x + p.w / 2, cy = p.y + p.h / 2;
  const qx = q.x + q.w / 2 - cx, qy = q.y + q.h / 2 - cy, qd = sqrt(qx * qx + qy * qy);
  if (p.on !== -1 && !q.dead && qd > 2.6 * T && qd < YANK && sign(qx) === p.face && abs(qx) > T) return { who: 1, x: q.x + q.w / 2, y: q.y + q.h / 2 };
  let best = null, bd = HOOK;
  for (const e of st.ents) {
    if (e.k !== 'knob' || e.off) continue;
    const dx = e.x - cx, dy = e.y - cy, d = sqrt(dx * dx + dy * dy);
    if (dy > T || (dx * p.face < -T * 0.8)) continue;
    const score = d + (dx * p.face < 0 ? 80 : 0);
    if (score < bd) { bd = score; best = { e, x: e.x, y: e.y }; }
  }
  return best;
}

const KITS = {
  sew(st, lv, ev, p, q, inp, pressed) {
    if (p.i === 0) {
      if ((pressed & A) && !p.cool) {
        p.cool = 16;
        const up = inp & U, side = inp & (L | R);
        const vx = up && !side ? 0 : p.face * (up ? 8.5 : 12), vy = up ? (side ? -8.5 : -12) : 0;
        st.pr.push({ k: 'pin', x: p.x + p.w / 2 - 3, y: p.y + p.h - 16, w: 6, h: 6, vx, vy, ttl: 70 });
        ev.push({ k: 'throw', x: p.x + p.w / 2, y: p.y + 10, i: 0 });
      }
      return;
    }
    if ((pressed & A) && !p.hk) {
      const t = hookTarget(st, p, inp);
      if (!t) ev.push({ k: 'nope', x: p.x + p.w / 2, y: p.y });
      else if (t.who) {
        const dx = p.x + p.face * -34 - q.x, dy = p.y - q.y - 8, n = 34 + abs(dx) / 14;
        q.vx = dx / n; q.vy = (dy - 0.5 * GRAV * n * n) / n; q.fly = Math.floor(n) + 6; q.on = -1; q.jmp = 0; q.coy = 0;
        p.hk = 2; p.hx = 24; ev.push({ k: 'yank', x: q.x, y: q.y, i: 1 });
      } else {
        p.hk = 1; p.hi = t.e.i; p.fly = 0;
        const dx = p.x + p.w / 2 - t.x, dy = p.y + 8 - t.y;
        p.hl = Math.max(50, sqrt(dx * dx + dy * dy));
        ev.push({ k: 'hook', x: t.x, y: t.y, i: 1 });
      }
    }
    if (p.hk === 2 && --p.hx <= 0) p.hk = 0;
    if (p.hk !== 1) return;
    const e = st.ents[p.hi];
    if (e.pull) st.sig[e.pull] = 1;
    if (!(inp & A) || (pressed & J) || e.off) {
      if (e.pull) st.sig[e.pull] = 0;
      p.hk = 0; p.buf = 0;
      if (pressed & J) { p.vy = Math.min(p.vy - 6, -7); p.jmp = 1; ev.push({ k: 'jump', x: p.x, y: p.y, i: 1, s: 0 }); }
      return;
    }
    const want = e.len || 3.2 * T;
    if (p.hl > want) p.hl = Math.max(want, p.hl - 4.5);
    if (inp & U) p.hl = Math.max(46, p.hl - 2.5);
    if (inp & D) p.hl = Math.min(want + 60, p.hl + 2.5);
    p.vx += ((inp & R ? 1 : 0) - (inp & L ? 1 : 0)) * 0.24;
    // keep the hand (top of the sock) on a circle around the knob
    const nx = p.x + p.w / 2 + p.vx - e.x, ny = p.y + 8 + p.vy - e.y, d = sqrt(nx * nx + ny * ny);
    if (d > p.hl) {
      const k = p.hl / d;
      p.vx = clamp(e.x + nx * k - (p.x + p.w / 2), -12, 12); p.vy = clamp(e.y + ny * k - (p.y + 8), -12, 12);
    }
    p.hx = e.x; p.hy = e.y;
  },

  mag(st, lv, ev, p, q, inp, pressed) {
    p.mag = inp & A ? 1 : 0;
    if (pressed & A) ev.push({ k: 'magnet', x: p.x + p.w / 2, y: p.y, i: p.i });
    if (!p.mag) return;
    if (pressed & A) p.cool = 0;
    const cx = p.x + p.w / 2;
    for (const m of st.ents) {
      if (m.k !== 'mag' || cx < m.x - 4 || cx > m.x + m.w + 4) continue;
      const away = m.up ? m.y - (p.y + p.h) : p.y - (m.y + m.h); // distance out of the plate's face
      if (away < -4 || away > m.r) continue;
      const push = p.i === m.pol, n = m.up ? -1 : 1; // n: direction out of the face
      // Ceilings forgive a clumsy thumb: a fresh grab catches hard and a late release costs
      // little. Holding on past a whole plate that pushes still drops you, until you grab again.
      if (push) { p.vy = clamp(p.vy + n * (m.up ? 1.35 : 0.4), -13.5, 13); p.jmp = 0; if (!m.up) p.cool = p.cool > 16 ? 90 : p.cool + 5; }
      else { p.vy = clamp(p.vy - n * (m.up ? 1.15 : p.cool > 16 ? 0 : 2.2), -9, 9); if (away < 8) p.vy = -n * 1.2; }
    }
  },

  // versus games: a quick shoulder dash that knocks the other sock away
  dash(st, lv, ev, p, q, inp, pressed) {
    if ((pressed & A) && !p.cool) { p.cool = 48; p.vx = p.face * 10; p.vy = Math.min(p.vy, -2); p.hk = 3; p.hx = 11; ev.push({ k: 'throw', x: p.x, y: p.y, i: p.i }); }
    if (p.hk !== 3) return;
    p.vx = p.face * 9;
    if (--p.hx <= 0) p.hk = 0;
    if (!q.dead && hit({ x: p.x - 6, y: p.y, w: p.w + 12, h: p.h }, q)) { q.vx = p.face * 8; q.vy = -7; q.fly = 16; q.on = -1; p.hk = 0; p.vx = 0; ev.push({ k: 'bonk', x: q.x + 13, y: q.y + 18 }); }
  },

  lamp(st, lv, ev, p, q, inp, pressed) {
    if (!(pressed & A)) return;
    if (p.i === 0) { p.lamp = p.lamp ? 0 : 1; ev.push({ k: p.lamp ? 'lampon' : 'lampoff', x: p.x, y: p.y }); return; }
    const x = p.x + p.w / 2 + ((inp & (L | R)) ? p.face * 2.5 * T : 0), y = p.y + p.h / 2 - (inp & U ? 2.5 * T : 0) + (inp & D ? 2.5 * T : 0);
    let m = null;
    for (const e of st.ents) if (e.k === 'mark' && (!m || e.ttl < m.ttl)) m = e;
    if (m) { m.x = x; m.y = y; m.ttl = 900; ev.push({ k: 'chalk', x, y }); }
  },

  wool(st, lv, ev, p, q, inp, pressed) {
    if (!(pressed & A) || p.cool || q.dead) return;
    // Whoever is not big takes the wool; the big one gives it away.
    const big = st.x.big === p.i ? 1 - p.i : p.i, B = st.p[big];
    const box = { x: B.x + B.w / 2 - 20, y: B.y + B.h - 56, w: 40, h: 56 };
    let fits = false;
    for (const nx of [0, -13, 13]) {
      box.x += nx;
      if (!blockedAt(st, lv, big, B, box)) { fits = true; break; }
      box.x -= nx;
    }
    p.cool = 18;
    if (!fits) { ev.push({ k: 'nope', x: B.x + B.w / 2, y: B.y }); return; }
    st.x.big = big;
    setBox(B, 1); B.x = box.x; setBox(st.p[1 - big], -1);
    ev.push({ k: 'swap', x: B.x + 20, y: B.y + 20, i: big });
  },
};

// ---------------------------------------------------------------- things in the air
function updateShots(st, lv, ev) {
  for (const b of st.pr) {
    b.ttl--;
    if (b.k !== 'pin') continue;
    b.x += b.vx; b.y += b.vy;
    let gone = false;
    for (const e of st.ents) {
      if (e.k === 'wheel' && hit(b, e)) { e.jam = e.dur; gone = true; ev.push({ k: 'jam', x: e.x + e.w / 2, y: e.y + e.h / 2 }); }
      if (e.k === 'tgt' && !e.off && hit(b, e)) { gone = true; lv.onHit(st, lv, ev, e); }
    }
    if (!gone) for (const s of query(st, lv, -1, null, b)) {
      if (s.one) continue;
      gone = true;
      if (s.cork && b.vx) {
        let slot = null;
        for (const e of st.ents) if (e.k === 'pin' && (!slot || (e.on ? e.n : -1) < (slot.on ? slot.n : -1))) slot = e;
        const right = b.vx > 0;
        slot.on = 1; slot.n = st.t; slot.x = right ? s.x - slot.w : s.x + s.w; slot.y = b.y; slot.face = right ? 1 : -1;
        ev.push({ k: 'stick', x: right ? s.x : s.x + s.w, y: b.y });
      } else ev.push({ k: 'tink', x: b.x, y: b.y });
      break;
    }
    if (gone) b.ttl = 0;
  }
  st.pr = st.pr.filter((b) => b.ttl > 0);
}

function touch(st, lv, ev) {
  for (const p of st.p) {
    if (p.dead) continue;
    const box = { x: p.x + 5, y: p.y + 6, w: p.w - 10, h: p.h - 8 };
    for (const e of st.ents) {
      switch (e.k) {
        case 'spk': if ((e.who === undefined || e.who === p.i) && hit(box, e)) kill(st, lv, ev, p, e.how || 'pop'); break;
        case 'crush': if (e.f > 0.05 && !e.jam && hit(box, e)) kill(st, lv, ev, p); break;
        case 'ghost': if (p.i === 1 && !e.lit && hit(box, e)) kill(st, lv, ev, p); break;
        case 'fuse':
          if (!e.got && (e.who === undefined || e.who === p.i) && hit(box, e)) { e.got = 1; st.sig[e.id] = 1; ev.push({ k: 'pick', x: e.x + e.w / 2, y: e.y + e.h / 2 }); }
          break;
      }
    }
    while (p.c + 1 < lv.cps.length && inZone(lv.cps[p.c + 1], p)) p.c++;
  }
  const c = Math.min(st.p[0].c, st.p[1].c);
  if (c > st.cp) { st.cp = c; ev.push({ k: 'check', x: lv.cps[c].x, y: lv.cps[c].y - 40 }); }
  if (lv.goal && !st.done && st.p.every((p) => !p.dead && hit(p, lv.goal))) { st.done = 1; ev.push({ k: 'goal', x: lv.goal.x + lv.goal.w / 2, y: lv.goal.y + lv.goal.h / 2 }); }
}
const inZone = (c, p) => p.x + p.w / 2 >= c.at && p.y < c.y + 2 * T;
