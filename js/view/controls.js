// Thumbs and keys to input bits.
import { L, R, U, D, J, A, RESET, EMOTE_SHIFT, AIM_SHIFT } from '../sim/input.js';

export class Controls {
  constructor(stage, { stick, knob, jump, act }) {
    Object.assign(this, { stage, stick, knob, btn: { [J]: jump, [A]: act } });
    this.turned = false; this.pts = new Map(); this.stickAt = null; this.v = { x: 0, y: 0 }; this.touch = 0; this.oneShot = 0; this.oneFor = 0; this.keys = new Set();
    const o = { passive: false };
    stage.addEventListener('pointerdown', (e) => this.down(e), o);
    addEventListener('pointermove', (e) => this.move(e), o); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, (e) => this.up(e), o);
    for (const n of ['touchstart', 'touchmove', 'gesturestart', 'contextmenu', 'dblclick']) stage.addEventListener(n, (e) => { if (!e.target.closest('.ui')) e.preventDefault(); }, o);
    addEventListener('keydown', (e) => { if (e.target.tagName === 'INPUT') return; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Slash'].includes(e.code)) e.preventDefault(); this.keys.add(e.code); });
    addEventListener('keyup', (e) => this.keys.delete(e.code)); addEventListener('blur', () => this.clear());
  }
  clear() { this.keys.clear(); this.pts.clear(); this.stickAt = null; this.v = { x: 0, y: 0 }; this.touch = 0; this.paint(); }
  pos(e) { return this.turned ? { x: e.clientY, y: innerWidth - e.clientX } : { x: e.clientX, y: e.clientY }; }
  size() { return this.turned ? { w: innerHeight, h: innerWidth } : { w: innerWidth, h: innerHeight }; }

  down(e) {
    if (e.target.closest('.ui') || (e.pointerType === 'mouse' && !this.mouseOk)) return; e.preventDefault();
    const p = this.pos(e), s = this.size();
    if (p.x < s.w * 0.46) { if (this.stickAt) return; this.stickAt = { id: e.pointerId, x: p.x, y: Math.min(p.y, s.h - 50) }; this.pts.set(e.pointerId, 'stick'); this.drag(p); }
    else { this.pts.set(e.pointerId, this.nearest(p)); this.sync(); }
  }
  move(e) { const k = this.pts.get(e.pointerId); if (k === undefined) return; const p = this.pos(e); if (k === 'stick') this.drag(p); else { this.pts.set(e.pointerId, this.nearest(p)); this.sync(); } }
  up(e) { const k = this.pts.get(e.pointerId); if (k === undefined) return; this.pts.delete(e.pointerId); if (k === 'stick') { this.stickAt = null; this.v = { x: 0, y: 0 }; } this.sync(); this.paint(); }
  // The closest button wins, so a thumb does not have to look.
  nearest(p) {
    let best = 0, bd = 150; const s = this.size();
    for (const b of [J, A]) { const el = this.btn[b]; if (el.hidden) continue; const cx = s.w - el.dataset.r - el.offsetWidth / 2, cy = s.h - el.dataset.b - el.offsetHeight / 2, d = Math.hypot(p.x - cx, p.y - cy) - el.offsetWidth / 2; if (d < bd) { bd = d; best = b; } }
    return best;
  }
  drag(p) { const s = this.stickAt, m = 46; let x = p.x - s.x, y = p.y - s.y; const d = Math.hypot(x, y); if (d > m + 14) { s.x += x - x / d * (m + 14); s.y += y - y / d * (m + 14); } const k = d > m ? m / d : 1; this.v = { x: x * k / m, y: y * k / m }; this.paint(); }
  sync() { this.touch = 0; for (const v of this.pts.values()) if (v !== 'stick') this.touch |= v; for (const b of [J, A]) this.btn[b].classList.toggle('on', !!(this.touch & b)); }
  paint() { const s = this.stickAt; this.stick.classList.toggle('on', !!s); this.stick.style.transform = s ? `translate(${s.x}px,${s.y}px)` : ''; this.knob.style.transform = `translate(${this.v.x * 34}px,${this.v.y * 34}px)`; }

  emote(n) { this.oneShot = n << EMOTE_SHIFT; this.oneFor = 5; }
  reset() { this.oneShot = RESET; this.oneFor = 5; }
  extra() { if (!this.oneFor) return 0; this.oneFor--; return this.oneShot; }

  read() {
    const { x, y } = this.v, d = Math.hypot(x, y), k = this.keys, has = (...c) => c.some((q) => k.has(q)); let i = this.touch | this.extra();
    if (d > 0.28) { if (x < -0.3) i |= L; if (x > 0.3) i |= R; if (y < -0.5) i |= U; if (y > 0.5) i |= D; let a = Math.round(Math.atan2(y, x) / (Math.PI * 2) * 32); if (a < 0) a += 32; i |= ((a % 32) + 1) << AIM_SHIFT; }
    if (has('ArrowLeft', 'KeyA')) i |= L; if (has('ArrowRight', 'KeyD')) i |= R; if (has('ArrowUp', 'KeyW')) i |= U; if (has('ArrowDown', 'KeyS')) i |= D; if (has('Space', 'KeyZ')) i |= J; if (has('KeyX', 'KeyF', 'KeyE', 'ShiftRight', 'ShiftLeft', 'Slash')) i |= A;
    for (let n = 1; n < 5; n++) if (k.has('Digit' + n)) i = (i & ~(7 << EMOTE_SHIFT)) | (n << EMOTE_SHIFT);
    return i;
  }
  // Two socks on one keyboard.
  readBoth() {
    const k = this.keys, b = (o) => { let i = 0; for (const [bit, ...codes] of o) if (codes.some((c) => k.has(c))) i |= bit; return i; };
    return [b([[L, 'KeyA'], [R, 'KeyD'], [U, 'KeyW'], [D, 'KeyS'], [J, 'Space'], [A, 'KeyF', 'KeyE']]) | this.extra(), b([[L, 'ArrowLeft'], [R, 'ArrowRight'], [U, 'ArrowUp'], [D, 'ArrowDown'], [J, 'Enter', 'KeyL'], [A, 'ShiftRight', 'Slash', 'KeyK']])];
  }
}
