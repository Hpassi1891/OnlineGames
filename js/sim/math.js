// Deterministic maths. Math.sin/cos/hypot may differ in the last bits between
// browsers, which would make the two phones drift apart, so the simulation only
// uses + - * / and Math.sqrt (exact everywhere) through these helpers.
export const T = 40; // one tile in pixels
export const sqrt = Math.sqrt;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const sign = (v) => (v > 0 ? 1 : v < 0 ? -1 : 0);
export const abs = (v) => (v < 0 ? -v : v);
export const toward = (v, to, by) => (v < to ? (v + by > to ? to : v + by) : v - by < to ? to : v - by);

// sine of a phase given in turns (1 = full circle)
export function sinT(turns) {
  let u = turns - Math.floor(turns);
  let s = 1;
  if (u >= 0.5) { u -= 0.5; s = -1; }
  const x = u * 2;            // 0..1 over the half wave
  const y = 4 * x * (1 - x);
  return s * (0.225 * (y * y - y) + y);
}
export const cosT = (turns) => sinT(turns + 0.25);

export const hit = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

// Random numbers live in the state so both phones roll the same dice.
export function rnd(st) {
  st.rng = (Math.imul(st.rng, 1664525) + 1013904223) >>> 0;
  return st.rng / 4294967296;
}
export const rint = (st, n) => Math.floor(rnd(st) * n);
