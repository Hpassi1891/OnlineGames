import { hit, abs } from './math.js';

export const RUN = 4.2, GRAV = 0.55, JUMP = 11.4, MAXFALL = 13;
export const HEAD = 1000; // p.on value when standing on the partner

// Is entity e solid for body `who` (0 Dot, 1 Stripe, -1 crates and lint)?
export function solid(e, who) {
  switch (e.k) {
    case 'mov': case 'plat': case 'bask': case 'crate': case 'cart': case 'lift': case 'cat': return true;
    case 'cpl': return who === e.who;
    case 'moon': return !!e.lit;
    case 'shade': return !e.lit;
    case 'crack': return !e.broken;
    case 'pin': return !!e.on;
    case 'plank': return !e.fake;
    default: return false;
  }
}

export function query(st, lv, who, self, b) {
  const out = [];
  for (const s of lv.solids) if (hit(b, s)) out.push(s);
  for (const e of st.ents) if (e !== self && solid(e, who) && hit(b, e)) out.push(e);
  return out;
}

export const blockedAt = (st, lv, who, self, box) => query(st, lv, who, self, box).some((s) => !s.one);

export function moveX(st, lv, b, dx, who) {
  if (!dx) return false;
  b.x += dx;
  let blocked = false;
  for (const s of query(st, lv, who, b, b)) {
    if (s.one || !hit(b, s)) continue;
    const pen = dx > 0 ? b.x + b.w - s.x : s.x + s.w - b.x;
    if (pen > abs(dx) + 9) continue; // already inside: let the vertical pass sort it out
    if (s.k === 'crate' && who >= 0 && b.on !== -1) {
      const old = s.x, step = (dx > 0 ? 1 : -1) * Math.min(pen, 2.2);
      s.x += step;
      let stop = blockedAt(st, lv, -1, s, s);
      for (const p of st.p) if (p !== b && !p.dead && hit(p, s) && p.y + p.h > s.y + 4) stop = true;
      if (stop) s.x = old; else s.push = 6;
    }
    b.x = dx > 0 ? s.x - b.w : s.x + s.w;
    blocked = true;
  }
  return blocked;
}

// Returns the solid landed on, or null. Sets b.vy to 0 on contact.
export function moveY(st, lv, b, dy, who) {
  b.y += dy;
  let land = null;
  for (const s of query(st, lv, who, b, b)) {
    if (!hit(b, s)) continue;
    if (s.one) {
      if (dy < 0 || b.drop) continue;
      if (b.y + b.h - dy > s.y + 1.5 + Math.max(0, -(s.dy || 0))) continue;
      b.y = s.y - b.h; b.vy = 0; land = s;
      continue;
    }
    if (dy >= 0) {
      if (b.y + b.h - s.y > dy + 14) continue;
      b.y = s.y - b.h; b.vy = 0; land = s;
    } else {
      if (s.y + s.h - b.y > -dy + 14) continue;
      b.y = s.y + s.h; b.vy = 0;
    }
  }
  return land;
}
