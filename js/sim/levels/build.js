import { T } from '../math.js';

// Small helper for writing levels in tile units.
export function builder() {
  const o = { solids: [], ents: [], cps: [], say: [], deco: [] };
  const px = (v) => v * T;
  const POS = ['x', 'y', 'w', 'h', 'ax', 'ay', 'bx', 'by', 'x0', 'x1', 'y0', 'y1', 'home', 'range', 'r', 'hx', 'hy', 'zx0', 'zx1', 'len'];
  const e = (k, p) => {
    const out = { k, ...p };
    for (const f of POS) if (f in out) out[f] = px(out[f]);
    out.i = o.ents.length; o.ents.push(out);
    return out;
  };
  return {
    o, e,
    s: (x, y, w, h, st = 'g', extra) => o.solids.push({ x: px(x), y: px(y), w: px(w), h: px(h), st, ...extra }),
    cork: (x, y, w, h) => o.solids.push({ x: px(x), y: px(y), w: px(w), h: px(h), st: 'cork', cork: 1 }),
    one: (x, y, w) => o.solids.push({ x: px(x), y: px(y), w: px(w), h: 12, st: 'one', one: 1 }),
    spk: (x, y, w, h, look = 'spk', extra) => e('spk', { x, y, w, h, look, ...extra }),
    btn: (id, x, y, p) => e('btn', { id, x, y, w: 1.3, h: 0.25, down: 0, ...p }),
    // A block that slides by (dx, dy) while its condition holds.
    mov: (on, x, y, w, h, dx, dy, p) => e('mov', { on, x, y, w, h, ax: x, ay: y, bx: x + dx, by: y + dy, dx: 0, dy: 0, spd: 4, was: 0, ...p }),
    cp: (x, y, p) => o.cps.push({ x: px(x), y: px(y), at: px(p && p.at !== undefined ? p.at : x - 0.5) }),
    // Hints: one line for Dot, one for Stripe (a single line serves both).
    say: (x0, x1, dot, stripe, p) => o.say.push({ x0: px(x0), x1: px(x1), t: [dot, stripe === undefined ? dot : stripe], ...(p || {}) }),
    deco: (k, x, y, s = 1, p) => o.deco.push({ k, x: px(x), y: px(y), s, ...p }),
    goal: (x, y, w, h) => { o.goal = { x: px(x), y: px(y), w: px(w), h: px(h) }; },
    done: (p) => {
      Object.assign(o, p);
      o.killY = px(p.bottom || 40); o.W = px(p.width); o.x = p.x || {};
      o.ids = {}; for (const en of o.ents) if (en.id) o.ids[en.id] = en.i;
      if (p.kit === 'sew') for (let i = 0; i < 3; i++) e('pin', { x: 0, y: 0, w: 0.95, h: 0.2, on: 0, one: 1, n: 0, face: 1 });
      if (p.kit === 'lamp') for (let i = 0; i < 5; i++) e('mark', { x: 0, y: 0, ttl: 0 });
      return o;
    },
  };
}
