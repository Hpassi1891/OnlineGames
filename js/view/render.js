// Draws a game state for one player. Reads the state, never changes it.
import { T } from '../sim/math.js';
import { LAMP, hookTarget, getLevel, DEAD_FRAMES } from '../sim/sim.js';
import { THEMES, drawBackdrop } from './themes.js';
import { drawSock, PAL, INK } from './sock.js';
import { PH, CLOG, BAG, TUG } from '../sim/levels/vacuum.js';
import { SW, SH, pilotOf } from '../sim/levels/plane.js';
import { needle } from '../sim/levels/versus.js';

const TAU = Math.PI * 2;
export const SYMBOLS = ['star', 'moon', 'heart', 'drop'];
const EMOTE = ['', '!', '♥', 'Ha!', 'Help'];

export class Renderer {
  constructor(canvas) {
    this.cv = canvas; this.c = canvas.getContext('2d');
    this.cam = null; this.parts = []; this.shake = 0; this.vis = [{ s: 1 }, { s: 1 }]; this.t = 0; this.flash = 0;
    const p = document.createElement('canvas'); p.width = p.height = 96; // felt fibres
    const g = p.getContext('2d');
    for (let i = 0; i < 260; i++) { g.strokeStyle = i & 1 ? 'rgba(255,255,255,.10)' : 'rgba(20,10,40,.08)'; g.lineWidth = 0.8; const x = Math.random() * 96, y = Math.random() * 96, a = Math.random() * TAU; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 7, y + Math.sin(a) * 7); g.stroke(); }
    this.felt = this.c.createPattern(p, 'repeat');
    this.dark = document.createElement('canvas');
  }

  resize(w, h, dpr) { this.W = w; this.H = h; this.dpr = dpr; this.cv.width = Math.round(w * dpr); this.cv.height = Math.round(h * dpr); }
  cut() { this.cam = null; this.parts.length = 0; this.flash = 0; }

  // me: 0, 1, or -1 for both socks on one screen
  draw(st, me, now) {
    const c = this.c, lv = getLevel(st.ch, st.seed), th = THEMES[lv.theme];
    this.t++; this.st = st; this.lv = lv; this.th = th; this.me = me;
    const both = me < 0, a = st.p[0], b = st.p[1], P = both ? null : st.p[me], Q = both ? null : st.p[1 - me];
    let view = 11.6 * T, tx, ty;
    if (lv.plane) { this.k = Math.min(this.H / SH, this.W / SW); tx = st.x.sx + SW / 2; ty = SH / 2; }
    else if (lv.arena) { this.k = Math.min(this.H / (14.6 * T), this.W / (lv.W + 10)); tx = lv.W / 2; ty = 8.2 * T; }
    else {
      if (both) {
        view = Math.max(view, Math.min(24 * T, Math.max(Math.abs(a.y - b.y) + 7 * T, (Math.abs(a.x - b.x) + 8 * T) * this.H / this.W)));
        tx = (a.x + b.x) / 2; ty = (a.y + b.y) / 2;
      } else {
        const near = Math.abs(P.x - Q.x) < 14 * T && !Q.dead ? 0.28 : 0;
        tx = P.x + P.w / 2 + P.face * 46 + (Q.x - P.x) * near; ty = P.y + P.h / 2 - 20 + Math.max(-90, Math.min(90, (Q.y - P.y) * near));
      }
      this.k = this.H / view;
    }
    const k = this.k, vw = this.W / k, vh = this.H / k;
    if (!this.cam || Math.abs(this.cam.x - tx) > 30 * T) this.cam = { x: tx, y: ty };
    const cam = this.cam, e = lv.plane || lv.arena ? 1 : 0.11;
    cam.x += (tx - cam.x) * e; cam.y += (ty - cam.y) * (e === 1 ? 1 : 0.13);
    if (!lv.arena && !lv.plane) cam.x = Math.max(vw / 2 - 1.2 * T, Math.min(lv.W - vw / 2 + T, cam.x));
    const sh = this.shake > 0.3 ? this.shake : 0; this.shake *= 0.88;
    const ox = cam.x - vw / 2 + (Math.random() - 0.5) * sh, oy = cam.y - vh / 2 + (Math.random() - 0.5) * sh;
    this.ox = ox; this.oy = oy; this.vw = vw; this.vh = vh;

    c.setTransform(this.dpr * k, 0, 0, this.dpr * k, 0, 0);
    if (this.baseY === undefined || this.baseCh !== st.ch) { this.baseY = oy; this.baseCh = st.ch; }
    drawBackdrop(c, lv.theme, vw, vh, ox, oy, this.t, this.baseY);
    c.translate(-ox, -oy);
    if (lv.plane) this.plane(st, lv);
    else {
      for (const d of lv.deco) if (this.sees(d.x - 200, d.y - 300, 400, 400)) this.deco(d);
      for (const en of st.ents) { this.behind(en); if (en.k === 'mov') this.ent(en); }
      for (const s of lv.solids) if (this.sees(s.x, s.y, s.w, s.h)) this.ground(s);
      if (lv.goal) this.goal(lv.goal, st);
      for (const en of st.ents) if (en.k !== 'mov') this.ent(en);
      if (lv.theme === 'laundry' && st.x.wy !== undefined && st.cp === lv.cps.length - 1) this.suds(st.x.sx0, st.x.wy, st.x.sx1 - st.x.sx0, 27 * T - st.x.wy);
      if (st.ch === 7) this.boss(st);
      if (lv.tug) this.tug(st);
      this.yarn(st);
      const order = me === 1 ? [0, 1] : [1, 0];
      for (const i of order) this.player(st, st.p[i]);
      this.shots(st);
      if (st.ch === 11) this.bigButton(st.x.bx, st.x.by + Math.sin(this.t / 14) * 4, 15);
    }
    this.particles();
    if (lv.kit === 'lamp') this.darkness(st);
    if (lv.kit === 'lamp') this.secrets(st, lv);
    for (const p of st.p) this.bubble(p);
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    if (!both && !lv.arena && !lv.plane) this.pointer(Q);
    if (this.flash > 0.02) { c.fillStyle = `rgba(255,255,255,${this.flash})`; c.fillRect(0, 0, this.W, this.H); this.flash *= 0.86; }
  }

  sees(x, y, w, h) { return x + w > this.ox - 20 && x < this.ox + this.vw + 20 && y + h > this.oy - 20 && y < this.oy + this.vh + 20; }

  patch(x, y, w, h, fill, stitch, r = 7) {
    const c = this.c; r = Math.min(r, w / 2, h / 2);
    c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = fill; c.fill(); c.fillStyle = this.felt; c.fill();
    if (stitch && w > 18 && h > 18) { c.strokeStyle = stitch; c.lineWidth = 2; c.setLineDash([7, 5]); c.beginPath(); c.roundRect(x + 6, y + 6, w - 12, h - 12, Math.max(1, r - 3)); c.stroke(); c.setLineDash([]); }
  }

  // Dotted for Dot, striped for Stripe: never colour alone.
  coded(x, y, w, h, who, r = 5) {
    const c = this.c, p = PAL[who];
    c.save(); c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = p.base; c.fill(); c.clip(); c.fillStyle = p.alt;
    if (who === 0) { const s = Math.min(16, h * 1.1); for (let i = 0; i * s < w; i++) { c.beginPath(); c.arc(x + s / 2 + i * s, y + h / 2, Math.min(3.6, h * 0.28), 0, TAU); c.fill(); } }
    else for (let i = -1; i * 13 < w + h; i++) { c.beginPath(); c.moveTo(x + i * 13, y + h); c.lineTo(x + i * 13 + 5, y + h); c.lineTo(x + i * 13 + 5 + h * 0.7, y); c.lineTo(x + i * 13 + h * 0.7, y); c.fill(); }
    c.restore(); c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.roundRect(x, y, w, h, r); c.stroke();
  }

  ground(s) {
    const c = this.c, th = this.th;
    if (s.st === 'none') return;
    if (s.one) { this.patch(s.x, s.y, s.w, 13, th.top, null, 6); c.fillStyle = 'rgba(30,20,60,.25)'; c.fillRect(s.x + 5, s.y + 9, s.w - 10, 4); return; }
    if (s.st === 'cork') {
      this.patch(s.x, s.y, s.w, s.h, '#c78a4e', null, 6); c.fillStyle = '#9d6433';
      for (let i = 0, n = Math.min(260, s.w * s.h / 900); i < n; i++) c.fillRect(s.x + 8 + (i * 97) % (s.w - 16), s.y + 8 + (i * 61) % (s.h - 16), 5 + i % 4, 3);
      c.fillStyle = '#e5b176'; c.fillRect(s.x + 4, s.y, s.w - 8, 7); return;
    }
    if (s.st === 'soap') { this.patch(s.x, s.y, s.w, s.h, '#f7a8c4', '#fff', 10); return; }
    if (s.st === 'shelf' || s.st === 'metal') { this.patch(s.x, s.y, s.w, s.h, s.st === 'metal' ? '#8796b3' : th.mid, null, 5); c.strokeStyle = 'rgba(30,20,60,.35)'; c.lineWidth = 2; c.stroke(); return; }
    this.patch(s.x, s.y, s.w, s.h, th.ground, th.stitch, 9);
    if (s.y > -T && s.w > 30) { // hem along the walking edge
      c.fillStyle = th.top; c.beginPath(); c.roundRect(s.x, s.y, s.w, 11, 5); c.fill();
      if (this.lv.theme === 'wool' || this.lv.theme === 'fridge') { c.beginPath(); for (let x = s.x + 9; x < s.x + s.w - 6; x += 18) c.arc(x, s.y + 10, 9, 0, Math.PI); c.fill(); }
    }
  }

  deco(d) {
    const c = this.c, th = this.th, { x, y, s } = d;
    c.save(); c.translate(x, y); c.scale(s, s);
    switch (d.k) {
      case 'letter': c.fillStyle = ['#e6536b', '#f2a93b', '#4a8fd6', '#57a86b'][(d.c.charCodeAt(0)) % 4]; c.font = '150px Bagel'; c.textAlign = 'center'; c.rotate(((d.c.charCodeAt(0) % 5) - 2) * 0.07); c.globalAlpha = 0.85; c.fillText(d.c, 0, 0); break;
      case 'list': this.patch(-70, -150, 140, 170, '#fff6c9', null, 3); c.fillStyle = INK; c.globalAlpha = 0.75; c.font = '600 19px Grandstander'; ['milk', 'eggs', 'glue', 'socks??'].forEach((w, i) => c.fillText('- ' + w, -52, -108 + i * 34)); break;
      case 'washer': this.patch(-90, -230, 180, 230, '#eef6fa', '#c4dbe8', 18); c.fillStyle = '#7fb6cf'; c.beginPath(); c.arc(0, -95, 62, 0, TAU); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 12; c.stroke(); break;
      case 'line': c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.moveTo(-300, 0); c.quadraticCurveTo(0, 60, 300, 0); c.stroke(); [['#ffd84d', -120], ['#f7a8c4', -30], ['#8fd6a8', 70]].forEach(([f, q]) => { c.fillStyle = f; const sw = Math.sin(this.t / 40 + q) * 4; c.beginPath(); c.moveTo(q, 30); c.lineTo(q + 56, 32); c.lineTo(q + 50 + sw, 112); c.lineTo(q + 6 + sw, 110); c.fill(); }); break;
      case 'spool': case 'ball': c.fillStyle = d.k === 'ball' ? '#e07a93' : '#4a9d8f'; if (d.k === 'ball') { c.beginPath(); c.arc(0, -60, 60, 0, TAU); c.fill(); c.strokeStyle = '#f5b5c4'; c.lineWidth = 5; for (let i = 0; i < 4; i++) { c.beginPath(); c.ellipse(0, -60, 58, 12 + i * 15, 0.6 + i * 0.1, 0, TAU); c.stroke(); } } else { c.fillRect(-42, -130, 84, 115); c.fillStyle = '#f1dfc0'; c.fillRect(-54, -146, 108, 18); c.fillRect(-54, -18, 108, 18); c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 4; for (let i = 0; i < 7; i++) { c.beginPath(); c.moveTo(-42, -120 + i * 15); c.lineTo(42, -114 + i * 15); c.stroke(); } } break;
      case 'scissors': c.strokeStyle = '#8796b3'; c.lineWidth = 14; c.lineCap = 'round'; c.beginPath(); c.moveTo(-30, -20); c.lineTo(40, -220); c.moveTo(30, -20); c.lineTo(-40, -220); c.stroke(); c.strokeStyle = '#e6536b'; c.lineWidth = 12; for (const q of [-40, 40]) { c.beginPath(); c.arc(q, 0, 26, 0, TAU); c.stroke(); } break;
      case 'window': c.fillStyle = '#4d49a0'; c.beginPath(); c.roundRect(-70, -90, 140, 180, 70); c.fill(); c.fillStyle = '#ffeeb8'; c.beginPath(); c.arc(16, -30, 26, 0, TAU); c.fill(); c.strokeStyle = th.top; c.lineWidth = 8; c.beginPath(); c.roundRect(-70, -90, 140, 180, 70); c.moveTo(0, -90); c.lineTo(0, 90); c.moveTo(-70, 0); c.lineTo(70, 0); c.stroke(); break;
      case 'trunk': this.patch(-70, -80, 140, 80, '#7d5a3c', '#c79a63', 8); c.fillStyle = '#e2b14e'; c.fillRect(-10, -52, 20, 22); break;
      case 'chair': c.strokeStyle = th.mid; c.lineWidth = 12; c.beginPath(); c.moveTo(-40, 0); c.lineTo(-40, -190); c.moveTo(40, 0); c.lineTo(40, -90); c.moveTo(-40, -90); c.lineTo(40, -90); c.moveTo(-40, -150); c.lineTo(-10, -150); c.stroke(); break;
      case 'dryer': c.fillStyle = '#e6536b'; c.beginPath(); c.roundRect(-150, -45, 170, 80, 30); c.fill(); c.fillRect(-30, 20, 40, 110); c.fillStyle = INK; c.fillRect(-165, -38, 20, 66); break;
      case 'needles': c.strokeStyle = '#e2b14e'; c.lineWidth = 9; c.lineCap = 'round'; c.beginPath(); c.moveTo(-60, 90); c.lineTo(60, -110); c.moveTo(60, 90); c.lineTo(-60, -110); c.stroke(); break;
      case 'buttons': this.bigButton(-40, 0, 34, '#4a9d8f'); this.bigButton(40, 26, 26, '#e6536b'); break;
    }
    c.restore();
  }

  bigButton(x, y, r, col = '#ffd84d') {
    const c = this.c; c.fillStyle = col; c.strokeStyle = INK; c.lineWidth = Math.max(2, r * 0.14); c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.stroke();
    c.lineWidth = Math.max(1, r * 0.07); c.beginPath(); c.arc(x, y, r * 0.72, 0, TAU); c.stroke();
    c.fillStyle = INK; for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { c.beginPath(); c.arc(x + a * r * 0.24, y + b * r * 0.24, r * 0.12, 0, TAU); c.fill(); }
  }

  suds(x, y, w, h) {
    const c = this.c; c.save(); c.globalAlpha = 0.82; c.fillStyle = '#69c3e0'; c.fillRect(x, y + 8, w, h); c.globalAlpha = 1; c.fillStyle = '#fff';
    c.beginPath(); for (let i = 0; i * 17 < w + 10; i++) { const r = 9 + (i * 5) % 6; c.moveTo(x + i * 17 + r, y); c.arc(Math.min(x + w, x + i * 17), y + 4 + Math.sin(this.t / 18 + i) * 2.5, r, 0, TAU); } c.save(); c.beginPath(); c.rect(x, y - 20, w, 50); c.clip(); c.beginPath(); for (let i = 0; i * 17 < w + 10; i++) { const r = 9 + (i * 5) % 6; c.moveTo(x + i * 17 + r, y); c.arc(x + i * 17, y + 4 + Math.sin(this.t / 18 + i) * 2.5, r, 0, TAU); } c.fill(); c.restore(); c.restore();
  }

  behind(e) {
    if (!this.sees(e.x || 0, e.y || 0, e.w || 1, e.h || 1)) return;
    const c = this.c;
    if (e.k === 'fan') {
      const on = !e.on || this.st.sig[e.on]; c.fillStyle = on ? 'rgba(255,255,255,.28)' : 'rgba(255,255,255,.07)'; c.fillRect(e.x, e.y, e.w, e.h);
      if (on) { c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 3; c.lineCap = 'round'; for (let i = 0; i < 9; i++) { const y = e.y + e.h - ((this.t * 5 + i * 97) % e.h), x = e.x + 10 + (i * 31) % (e.w - 20); c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 24); c.stroke(); } }
    } else if (e.k === 'mag') {
      const g = c.createLinearGradient(0, e.up ? e.y : e.y + e.h, 0, e.up ? e.y - e.r : e.y + e.h + e.r), col = e.pol ? '18,165,148' : '255,95,87';
      g.addColorStop(0, `rgba(${col},.42)`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.fillRect(e.x, e.up ? e.y - e.r : e.y + e.h, e.w, e.r);
    } else if (e.k === 'gust') {
      c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 3; c.lineCap = 'round';
      for (let i = 0; i < 22; i++) { const x = e.x + e.w - ((this.t * 11 + i * 173) % e.w), y = e.y + e.h - 30 - (i * 47) % 300; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 24, y - 5, x + 52, y); c.stroke(); }
    }
  }

  ent(e) {
    const c = this.c, th = this.th, st = this.st;
    if (e.k !== 'knob' && e.k !== 'crush' && !this.sees(e.x, e.y, e.w || 40, e.h || 40)) return;
    switch (e.k) {
      case 'btn': {
        const d = e.down ? 3 : 9, col = e.look === 'heavy' ? '#e2b14e' : e.who === undefined ? '#ffd84d' : PAL[e.who].base;
        c.fillStyle = INK; c.fillRect(e.x - 3, e.y - 3, e.w + 6, 4); c.fillStyle = e.down ? '#7ddc8f' : col; c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.roundRect(e.x, e.y - d - 2, e.w, d, [5, 5, 0, 0]); c.fill(); c.stroke();
        if (e.look === 'heavy' && !e.down) { c.fillStyle = INK; for (let i = 0; i < 3; i++) { c.beginPath(); const x = e.x + e.w * (0.25 + i * 0.25); c.moveTo(x - 6, e.y - 26); c.lineTo(x + 6, e.y - 26); c.lineTo(x, e.y - 17); c.fill(); } }
        break;
      }
      case 'mov': {
        if (e.look === 'soap') { this.patch(e.x, e.y, e.w, e.h, '#f7a8c4', '#fff', 8); break; }
        if (e.look === 'shutter') { this.patch(e.x, e.y, e.w, e.h, '#4a9d8f', null, 4); c.strokeStyle = '#2b6f64'; c.lineWidth = 2; for (let y = e.y + 10; y < e.y + e.h - 3; y += 11) { c.beginPath(); c.moveTo(e.x + 4, y); c.lineTo(e.x + e.w - 4, y); c.stroke(); } break; }
        this.patch(e.x, e.y, e.w, e.h, e.look === 'lift' ? '#e2b14e' : '#ffb84d', INK, 6); c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.roundRect(e.x, e.y, e.w, e.h, 6); c.stroke();
        if (e.look === 'door') { // a zip
          c.strokeStyle = '#f7f2e4'; c.lineWidth = 3; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(e.x + e.w / 2, e.y + 8); c.lineTo(e.x + e.w / 2, e.y + e.h - 8); c.stroke(); c.setLineDash([]); c.fillStyle = '#f7f2e4'; c.fillRect(e.x + e.w / 2 - 5, e.y + e.h - 26, 10, 16);
        }
        break;
      }
      case 'bask': case 'cart': case 'lift': {
        if (e.k === 'bask') { c.strokeStyle = '#f7f2e4'; c.lineWidth = 3; c.beginPath(); for (const q of [6, e.w - 6]) { c.moveTo(e.x + q, e.y); c.lineTo(e.x + e.w / 2, e.y - 200); } c.moveTo(e.x + e.w / 2, e.y - 200); c.lineTo(e.x + e.w / 2, e.y - 700); c.stroke(); }
        if (e.k === 'cart') { c.strokeStyle = '#8796b3'; c.lineWidth = 4; c.beginPath(); c.moveTo(e.x0, e.y + e.h + 5); c.lineTo(e.x1 + e.w, e.y + e.h + 5); c.stroke(); this.coded(e.x, e.y, e.w, e.h, e.pol, 8); break; }
        if (e.k === 'lift') { this.patch(e.x, e.y, e.w, e.h, '#8796b3', null, 8); this.coded(e.x + 14, e.y + 8, e.w / 2 - 28, 15, 0); this.coded(e.x + e.w / 2 + 14, e.y + 8, e.w / 2 - 28, 15, 1); break; }
        this.patch(e.x, e.y, e.w, e.h, '#e2b14e', null, 6); c.strokeStyle = INK; c.lineWidth = 2; c.stroke();
        break;
      }
      case 'crate': this.patch(e.x, e.y, e.w, e.h, '#a6dba0', '#fff', 6); c.fillStyle = INK; c.font = '14px Bagel'; c.textAlign = 'center'; c.fillText('SOAP', e.x + e.w / 2, e.y + 25); break;
      case 'cpl': { const mine = this.me < 0 || this.me === e.who; c.globalAlpha = mine ? 1 : 0.45; this.coded(e.x, e.y, e.w, e.h, e.who, 7); c.globalAlpha = 1; break; }
      case 'spk': this.spike(e); break;
      case 'knob': {
        if (e.off || !this.sees(e.x - 30, e.y - 400, 60, 440)) break;
        c.strokeStyle = '#f7f2e4'; c.lineWidth = 3; c.beginPath(); c.moveTo(e.x, e.y); c.lineTo(e.x, e.y - 600); c.stroke();
        const p1 = st.p[1], tgt = this.me !== 0 && p1.hk !== 1 && this.lv.kit === 'sew' && !p1.dead ? hookTarget(st, p1, 0) : null;
        if (tgt && tgt.e === e) { c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.arc(e.x, e.y, 23 + Math.sin(this.t / 6) * 3, 0, TAU); c.stroke(); }
        this.bigButton(e.x, e.y, 14, e.look === 'cord' ? '#f7a8c4' : '#ffd84d'); break;
      }
      case 'pin': if (e.on) { const r = e.face > 0; c.strokeStyle = INK; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.moveTo(e.x + 2, e.y + 4); c.lineTo(e.x + e.w - 2, e.y + 4); c.stroke(); c.strokeStyle = '#d9e2ef'; c.lineWidth = 4; c.stroke(); c.fillStyle = PAL[0].base; c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.arc(r ? e.x + 3 : e.x + e.w - 3, e.y + 4, 8, 0, TAU); c.fill(); c.stroke(); } break;
      case 'tgt': if (st.ch !== 7 && !e.off) this.wheel(e.x + e.w / 2, e.y + e.h / 2, 21, '#e6536b', this.t / 40); break;
      case 'wheel': this.wheel(e.x + e.w / 2, e.y + e.h / 2, 26, e.jam ? '#7ddc8f' : '#e6536b', e.jam ? 0 : this.t / 5); if (e.jam) { c.strokeStyle = '#7ddc8f'; c.lineWidth = 5; c.beginPath(); c.arc(e.x + e.w / 2, e.y + e.h / 2, 34, -Math.PI / 2, -Math.PI / 2 + TAU * e.jam / e.dur); c.stroke(); } break;
      case 'crush': {
        if (!this.sees(e.x, e.y - 300, e.w, 900)) break;
        const ice = e.look === 'icicle', m = e.x + e.w / 2;
        c.fillStyle = ice ? '#dff3ff' : '#cfd8e6'; c.strokeStyle = INK; c.lineWidth = 2;
        if (!ice) { c.fillRect(m - 14, e.y - 260, 28, 270); c.strokeRect(m - 14, e.y - 260, 28, 270); }
        c.beginPath(); c.moveTo(e.x + 4, e.y); c.lineTo(e.x + e.w - 4, e.y); c.lineTo(m + 3, e.y + e.h); c.lineTo(m - 3, e.y + e.h); c.closePath(); c.fill(); c.stroke();
        if (e.jam) { c.fillStyle = '#7ddc8f'; c.fillRect(m - 14, e.y - 20, 28, 12); }
        break;
      }
      case 'mag': this.coded(e.x, e.y + (e.up ? -2 : 0), e.w, e.h, e.pol, 4); c.fillStyle = PAL[e.pol].base; c.strokeStyle = '#fff'; c.lineWidth = 1.5; for (let i = 0; i < 2; i++) { const o = ((this.t / 2 + i * 45) % 90), x = e.x + e.w / 2, y = e.up ? e.y - 12 - o : e.y + e.h + 12 + o; c.globalAlpha = 1 - o / 90; c.beginPath(); c.arc(x, y + (e.up ? 6 : -6), 12, e.up ? Math.PI * 1.2 : Math.PI * 0.2, e.up ? Math.PI * 1.8 : Math.PI * 0.8); c.strokeStyle = PAL[e.pol].base; c.lineWidth = 4; c.stroke(); } c.globalAlpha = 1; break;
      case 'moon': case 'shade': {
        const on = e.k === 'moon' ? e.lit : !e.lit; c.globalAlpha = on ? 1 : 0.3;
        if (on) { this.patch(e.x, e.y, e.w, e.h, e.k === 'moon' ? '#ffe9a3' : '#7568d6', null, 6); }
        c.strokeStyle = e.k === 'moon' ? '#ffe9a3' : '#a79cf5'; c.lineWidth = 2; if (!on) c.setLineDash([5, 5]); c.beginPath(); c.roundRect(e.x + 1, e.y + 1, e.w - 2, e.h - 2, 6); c.stroke(); c.setLineDash([]); c.globalAlpha = 1; break;
      }
      case 'plank': this.patch(e.x, e.y, e.w, e.h, '#b98a5b', null, 4); c.fillStyle = '#8c6239'; c.fillRect(e.x + 6, e.y + 6, e.w - 12, 2); break;
      case 'crack': if (!e.broken) { this.patch(e.x, e.y, e.w, e.h, '#e9d9b8', null, 3); c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.moveTo(e.x + 10, e.y); c.lineTo(e.x + 26, e.y + 16); c.lineTo(e.x + 20, e.y + e.h); c.moveTo(e.x + 55, e.y); c.lineTo(e.x + 48, e.y + 14); c.lineTo(e.x + 66, e.y + e.h); c.moveTo(e.x + 26, e.y + 16); c.lineTo(e.x + 48, e.y + 14); c.stroke(); } break;
      case 'cat': {
        const m = e.x + e.w / 2; c.fillStyle = INK; c.beginPath(); c.moveTo(m - 18, e.y + 28); c.lineTo(m + 18, e.y + 28); c.lineTo(m, e.y + 6); c.fill();
        this.tilt = (this.tilt ?? 0) + ((e.tilt || 0) * 0.07 - (this.tilt ?? 0)) * 0.25;
        c.save(); c.translate(m, e.y + 7); c.rotate(this.tilt); c.fillStyle = '#e2b14e'; c.strokeStyle = INK; c.lineWidth = 2.5; c.beginPath(); c.roundRect(-e.w / 2, -7, e.w, 13, 6); c.fill(); c.stroke(); c.restore(); break;
      }
      case 'pad': {
        const g = e.glow / 30; c.fillStyle = st.sig.code ? '#7ddc8f' : st.x.bad ? '#e6536b' : g ? '#ffe9a3' : '#9a86cf'; c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.roundRect(e.x, e.y - 6, e.w, 9, 4); c.fill(); c.stroke();
        this.symbol(e.sym, e.x + e.w / 2, e.y - 110, 17, g ? '#ffe9a3' : '#cbbcf2'); break;
      }
      case 'fuse': if (!e.got) { const y = e.y + 17 + Math.sin(this.t / 20 + e.x) * 4; c.fillStyle = '#7fd6ff'; c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.arc(e.x + 16, y, 13, 0, TAU); c.fill(); c.stroke(); c.fillStyle = '#ff9fd0'; c.beginPath(); c.ellipse(e.x + 16, y, 4, 12, 0.6, 0, TAU); c.fill(); } break;
      case 'ghost': this.bunny(e); break;
    }
  }

  spike(e) {
    const c = this.c;
    if (e.look === 'suds') return this.suds(e.x, e.y, e.w, e.h);
    if (e.look === 'brush') {
      c.fillStyle = '#3a3357'; c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.roundRect(e.x, e.y, e.w, e.h - 10, 8); c.fill(); c.stroke(); c.strokeStyle = '#ffd84d'; c.lineWidth = 3;
      for (let x = e.x + 5; x < e.x + e.w; x += 8) { c.beginPath(); c.moveTo(x, e.y + e.h - 11); c.lineTo(x + Math.sin(this.t / 2 + x) * 4, e.y + e.h); c.stroke(); } return;
    }
    const ice = e.look === 'ice', n = Math.max(1, Math.round(e.w / 20)), w = e.w / n, h = Math.min(e.h, 26);
    c.fillStyle = ice ? '#dff3ff' : '#cfd8e6'; c.strokeStyle = ice ? '#7fb3da' : INK; c.lineWidth = 2;
    c.beginPath(); for (let i = 0; i < n; i++) { c.moveTo(e.x + i * w, e.y + h); c.lineTo(e.x + (i + 0.5) * w, e.y); c.lineTo(e.x + (i + 1) * w, e.y + h); } c.fill(); c.stroke();
    if (e.h > 40) { c.fillStyle = ice ? '#9cc9e8' : '#4d2540'; c.fillRect(e.x, e.y + h, e.w, e.h); }
  }

  wheel(x, y, r, col, a) {
    const c = this.c; c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = col; c.strokeStyle = INK; c.lineWidth = 3; c.beginPath();
    for (let i = 0; i < 8; i++) { const q = i / 8 * TAU; c.arc(0, 0, r, q, q + 0.45); c.arc(0, 0, r * 0.76, q + 0.5, q + 0.74); } c.closePath(); c.fill(); c.stroke(); c.fillStyle = '#f7f2e4'; c.beginPath(); c.arc(0, 0, r * 0.35, 0, TAU); c.fill(); c.stroke(); c.restore();
  }

  bunny(e) {
    const c = this.c, x = e.x + e.w / 2, y = e.y + e.h / 2 + Math.sin(this.t / 15 + e.hx) * (e.lit ? 0 : 3), calm = this.st.sig.f1 && this.st.sig.f2 && this.st.sig.f3;
    if (calm) return;
    c.save(); c.translate(x, y); c.scale(e.face < 0 ? -1 : 1, 1); c.fillStyle = e.lit ? '#fff3c4' : '#8d86a8'; c.strokeStyle = INK; c.lineWidth = 2;
    c.beginPath(); for (let i = 0; i <= 26; i++) { const a = i / 26 * TAU, r = 20 + (i % 2) * 5; c.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.92); } c.closePath(); c.fill(); c.stroke();
    for (const q of [-7, 5]) { c.beginPath(); c.ellipse(q, -29, 4.5, 13, q * 0.03, 0, TAU); c.fill(); c.stroke(); }
    c.fillStyle = e.lit ? '#fff' : '#e6536b'; for (const q of [2, 13]) { c.beginPath(); c.arc(q, -4, 4.5, 0, TAU); c.fill(); } c.fillStyle = INK; for (const q of [3, 14]) { c.beginPath(); c.arc(q, -4, 1.8, 0, TAU); c.fill(); }
    c.beginPath(); if (e.lit) c.arc(8, 8, 3, 0, TAU); else { c.moveTo(1, 6); c.lineTo(5, 11); c.lineTo(9, 6); c.lineTo(13, 11); c.lineTo(16, 6); } c.fill(); c.restore();
  }

  symbol(i, x, y, r, col) {
    const c = this.c; c.save(); c.translate(x, y); c.fillStyle = col; c.strokeStyle = INK; c.lineWidth = 2.5; c.beginPath();
    if (i === 0) for (let k = 0; k < 10; k++) { const a = k / 10 * TAU - Math.PI / 2, q = k % 2 ? r * 0.45 : r; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); }
    else if (i === 1) { c.arc(0, 0, r, 0.6, TAU - 0.6); c.arc(r * 0.55, 0, r * 0.62, TAU - 1.1, 1.1, true); }
    else if (i === 2) { c.moveTo(0, r * 0.9); c.bezierCurveTo(-r * 1.6, -r * 0.2, -r * 0.7, -r * 1.3, 0, -r * 0.4); c.bezierCurveTo(r * 0.7, -r * 1.3, r * 1.6, -r * 0.2, 0, r * 0.9); }
    else { c.moveTo(0, -r); c.bezierCurveTo(r * 1.2, r * 0.3, r * 0.6, r, 0, r); c.bezierCurveTo(-r * 0.6, r, -r * 1.2, r * 0.3, 0, -r); }
    c.closePath(); c.fill(); c.stroke(); c.restore();
  }

  goal(g, st) {
    const c = this.c, x = g.x + g.w / 2, y = g.y + g.h, w = 104; c.fillStyle = '#e2b14e'; c.strokeStyle = INK; c.lineWidth = 3;
    c.beginPath(); c.moveTo(x - w / 2, y - 34); c.lineTo(x + w / 2, y - 34); c.lineTo(x + w / 2 - 10, y); c.lineTo(x - w / 2 + 10, y); c.closePath(); c.globalAlpha = 0.95; c.fill(); c.stroke();
    c.strokeStyle = '#a87a24'; c.lineWidth = 2; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(x - 42 + i * 17, y - 31); c.lineTo(x - 36 + i * 14.5, y - 3); c.stroke(); } c.beginPath(); c.moveTo(x - 48, y - 18); c.lineTo(x + 48, y - 18); c.stroke(); c.globalAlpha = 1;
    [0, 1].forEach((i) => { const p = st.p[i], inn = !p.dead && p.x + p.w > g.x && p.x < g.x + g.w; const px = x - 22 + i * 44, py = y - 92 + Math.sin(this.t / 22 + i * 2) * 4; c.globalAlpha = inn ? 1 : 0.5; this.coded(px - 14, py - 14, 28, 28, i, 14); c.globalAlpha = 1; });
  }

  yarn(st) {
    const p = st.p[1], q = st.p[0], c = this.c; if (this.lv.kit !== 'sew' || p.dead || !p.hk) return;
    const x = p.x + p.w / 2, y = p.y + 8, tx = p.hk === 1 ? p.hx : q.x + q.w / 2, ty = p.hk === 1 ? p.hy : q.y + 14;
    if (p.hk === 1 && !p.hx) return;
    c.lineCap = 'round'; for (const [w, col] of [[6, INK], [3.4, PAL[1].alt]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(x, y); c.lineTo(tx, ty); c.stroke(); }
  }

  player(st, p) {
    const c = this.c, v = this.vis[p.i], x = p.x + p.w / 2, y = p.y + p.h;
    if (p.dead) return;
    v.s += (p.h / 36 - v.s) * 0.25;
    if (p.inv && !this.lv.plane && Math.floor(p.inv / 4) % 2) c.globalAlpha = 0.45;
    const air = p.on === -1, walk = p.run ? Math.sin(p.run * 0.42) : 0;
    let sx = 1, sy = 1, rot = walk * 0.09, up = Math.abs(walk) * 3 * v.s;
    if (air) { sy = 1 + Math.min(0.2, Math.abs(p.vy) * 0.016); sx = 1 / sy; rot = p.vx * 0.012; } else if (p.land) { const k = p.land / 9; sy = 1 - 0.24 * k; sx = 1 + 0.2 * k; } else if (!p.run) sy = 1 + Math.sin(this.t / 24 + p.i * 2) * 0.018;
    if (p.mag) { const col = PAL[p.i].base; c.strokeStyle = col; c.lineWidth = 3; for (let i = 0; i < 2; i++) { const r = 24 + ((this.t * 1.4 + i * 14) % 28); c.globalAlpha = Math.max(0, 1 - (r - 24) / 28); c.beginPath(); c.arc(x, y - 18, r, 0, TAU); c.stroke(); } c.globalAlpha = 1; }
    if (st.x.hot === p.i) { c.fillStyle = `rgba(255,120,40,${0.3 + Math.sin(this.t / (st.x.fuse < 150 ? 2 : 8)) * 0.2})`; c.beginPath(); c.arc(x, y - 20, 36, 0, TAU); c.fill(); }
    drawSock(c, { who: p.i, x, y: y - up, scale: v.s, face: p.face, rot: rot * p.face, sx, sy, look: Math.min(1.4, Math.abs(p.vx) * 0.4), lookY: air ? Math.sign(p.vy) * 1.2 : 0, blink: (this.t + p.i * 70) % 190 < 7, mood: p.fly || (air && p.vy > 8) ? 'oh' : p.mag || p.hk === 1 ? 'grit' : '' });
    c.globalAlpha = 1;
    if (this.lv.kit === 'lamp' && p.i === 0) { const lx = x + p.face * 17, ly = y - 16; c.strokeStyle = INK; c.lineWidth = 2; c.fillStyle = p.lamp ? '#ffe07a' : '#5b5276'; c.beginPath(); c.roundRect(lx - 7, ly - 6, 14, 17, 4); c.fill(); c.stroke(); c.beginPath(); c.arc(lx, ly - 7, 5, Math.PI, 0); c.stroke(); }
    if (st.x.hot === p.i) { const hx = x, hy = y - 58; c.fillStyle = '#e6536b'; c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.moveTo(hx - 20, hy + 10); c.lineTo(hx + 20, hy + 10); c.quadraticCurveTo(hx + 14, hy - 8, hx - 8, hy - 8); c.closePath(); c.fill(); c.stroke(); c.beginPath(); c.arc(hx, hy - 9, 8, Math.PI, 0); c.stroke(); }
    if (this.me === p.i && st.lt < 260 && !this.lv.plane) { const by = y - 62 * v.s + Math.sin(this.t / 10) * 4; c.fillStyle = '#fff'; c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.moveTo(x - 9, by - 8); c.lineTo(x + 9, by - 8); c.lineTo(x, by + 4); c.closePath(); c.fill(); c.stroke(); }
  }

  shots(st) {
    const c = this.c;
    for (const s of st.pr) {
      if (s.k === 'pin') { c.save(); c.translate(s.x + 3, s.y + 3); c.rotate(Math.atan2(s.vy, s.vx)); c.strokeStyle = INK; c.lineWidth = 6; c.beginPath(); c.moveTo(-14, 0); c.lineTo(12, 0); c.stroke(); c.strokeStyle = '#fff'; c.lineWidth = 3; c.stroke(); c.fillStyle = PAL[0].base; c.beginPath(); c.arc(-14, 0, 6, 0, TAU); c.fill(); c.restore(); }
      else if (s.k === 'lint') { c.save(); c.translate(s.x + 14, s.y + 14); c.rotate(this.t / 9); c.fillStyle = '#b9b0cf'; c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, r = i % 2 ? 17 : 12; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.fill(); c.stroke(); c.restore(); }
      else if (s.k === 'ice') { if (s.wait && this.t % 8 < 4) continue; c.fillStyle = '#dff3ff'; c.strokeStyle = '#4a7fb0'; c.lineWidth = 2.5; const d = s.vx > 0; c.beginPath(); c.moveTo(d ? s.x : s.x + s.w, s.y); c.lineTo(d ? s.x + s.w + 6 : s.x - 6, s.y + s.h / 2); c.lineTo(d ? s.x : s.x + s.w, s.y + s.h); c.closePath(); c.fill(); c.stroke(); }
    }
  }

  boss(st) {
    const c = this.c, x = st.x, stun = x.ph === PH.STUN, dead = x.ph === PH.PLUG, suck = x.ph === PH.SUCK, bx = 19.6 * T, G = 14 * T;
    const sh = x.ph === PH.ROAR || (suck && x.t < 40) ? Math.sin(this.t * 1.7) * 4 : 0, puff = suck ? Math.sin(this.t / 3) * 5 : Math.sin(this.t / 20) * 3;
    if (suck && x.t > 30) { c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 3; for (let i = 0; i < 16; i++) { const q = (this.t * 9 + i * 71) % 700, y = st.x.ny + 48 + Math.sin(i * 2.4) * (30 + q * 0.32); c.beginPath(); c.moveTo(17.6 * T - 700 + q, y + (700 - q) * 0.02); c.lineTo(17.6 * T - 670 + q, y); c.stroke(); } }
    c.save(); c.translate(sh, 0);
    // cloth bag
    c.fillStyle = '#e2b14e'; c.strokeStyle = INK; c.lineWidth = 4; c.beginPath(); c.ellipse(bx + 92, 7.6 * T, 86 + puff, 150 + puff, 0, 0, TAU); c.fill(); c.stroke();
    c.strokeStyle = '#a87a24'; c.lineWidth = 3; c.setLineDash([9, 7]); c.beginPath(); c.ellipse(bx + 92, 7.6 * T, 66 + puff, 128 + puff, 0, 0, TAU); c.stroke(); c.setLineDash([]);
    // body
    c.fillStyle = dead ? '#8b5a62' : '#d8344a'; c.strokeStyle = INK; c.lineWidth = 4; c.beginPath(); c.roundRect(bx, 9.4 * T, 220, G - 9.4 * T - 14, 34); c.fill(); c.stroke();
    c.fillStyle = INK; for (const q of [40, 150]) { c.beginPath(); c.arc(bx + q, G - 14, 20, 0, TAU); c.fill(); }
    // eyes
    for (const q of [38, 96]) { c.fillStyle = '#fff'; c.beginPath(); c.arc(bx + q, 10.9 * T, 21, 0, TAU); c.fill(); c.stroke(); c.fillStyle = INK; if (stun || dead) { c.lineWidth = 4; c.beginPath(); c.moveTo(bx + q - 9, 10.9 * T - 9); c.lineTo(bx + q + 9, 10.9 * T + 9); c.moveTo(bx + q + 9, 10.9 * T - 9); c.lineTo(bx + q - 9, 10.9 * T + 9); c.stroke(); } else { const near = st.p[this.me < 0 ? 0 : this.me]; const a = Math.atan2(near.y - 10.9 * T, near.x - bx - q); c.beginPath(); c.arc(bx + q + Math.cos(a) * 9, 10.9 * T + Math.sin(a) * 9, 8, 0, TAU); c.fill(); } }
    if (!stun && !dead) { c.lineWidth = 7; c.beginPath(); c.moveTo(bx + 12, 10.1 * T); c.lineTo(bx + 56, 10.45 * T); c.moveTo(bx + 122, 10.1 * T); c.lineTo(bx + 80, 10.45 * T); c.stroke(); }
    // hose and mouth
    const my = x.ny + 1.2 * T, mx = 17.7 * T;
    for (const [w, col] of [[44, INK], [36, '#5b5276']]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(bx + 30, 12.6 * T); c.bezierCurveTo(bx - 10, 13.6 * T, bx - 4, my, mx + 40, my); c.stroke(); }
    c.fillStyle = '#3a3357'; c.strokeStyle = INK; c.lineWidth = 4; c.beginPath(); c.moveTo(mx + 46, my - 24); c.lineTo(mx + 2, my - 50); c.lineTo(mx + 2, my + 50); c.lineTo(mx + 46, my + 24); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = suck ? '#ff7a59' : '#171330'; c.beginPath(); c.ellipse(mx + 2, my, 10 + (suck ? Math.sin(this.t / 2) * 3 : 0), 44, 0, 0, TAU); c.fill(); c.stroke();
    for (let i = 0; i < x.clog; i++) { c.fillStyle = PAL[0].base; c.beginPath(); c.arc(mx - 2, my - 24 + i * 24, 9, 0, TAU); c.fill(); c.lineWidth = 2; c.stroke(); }
    if (stun) { // the flap Stripe holds open
      const open = st.sig.flap; c.fillStyle = open ? '#fff3c4' : '#c9912f'; c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.roundRect(18.7 * T, 7.2 * T, 44, 96, 10); c.fill(); c.stroke();
      if (open) { this.wheel(18.7 * T + 22, 8.4 * T, 18, '#e6536b', this.t / 8); c.fillStyle = INK; } for (let i = 0; i < BAG; i++) { c.fillStyle = i < x.bag ? '#7ddc8f' : '#fff'; c.beginPath(); c.arc(18.7 * T + 6 + i * 16, 6.8 * T, 6, 0, TAU); c.fill(); c.lineWidth = 2; c.stroke(); }
    }
    c.restore();
    if (dead) { // the cord
      const off = x.tug * 5; for (const [w, col] of [[13, INK], [8, '#f7f2e4']]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(30 - off, G - 34); c.lineTo(9.6 * T - off, G - 30); c.quadraticCurveTo(15 * T, G - 4, bx + 20, G - 30); c.stroke(); }
      [[5.8, 0], [8.2, 1]].forEach(([q, i]) => { this.coded(q * T - 22, G - 5, 44, 9, i, 4); }); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(5 * T, G - 150, 4 * T, 14); c.fillStyle = '#7ddc8f'; c.fillRect(5 * T, G - 150, 4 * T * Math.min(1, x.tug / TUG), 14); c.strokeStyle = INK; c.lineWidth = 2.5; c.strokeRect(5 * T, G - 150, 4 * T, 14);
      const next = x.last === 0 ? 1 : 0; const nx = (next ? 8.2 : 5.8) * T; if (this.t % 30 < 20) { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(nx - 12, G - 96); c.lineTo(nx + 12, G - 96); c.lineTo(nx, G - 78); c.fill(); c.stroke(); }
    }
    for (let i = 0; i < 3; i++) this.bigButton(bx + 50 + i * 40, 2.4 * T, 14, i < 3 - x.round ? '#e6536b' : '#5b5276');
  }

  tug(st) {
    const c = this.c, x = st.x, G = 13 * T, mid = 11 * T; c.fillStyle = '#fff'; c.fillRect(mid - 2, G - 90, 4, 90); for (const s of [-1, 1]) { c.fillStyle = PAL[s < 0 ? 0 : 1].base; c.fillRect(mid + s * 120 - 3, G - 60, 6, 60); }
    for (const [w, col] of [[9, INK], [5, '#ffd84d']]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(mid - 150 + x.pos, G - 18); c.lineTo(mid + 150 + x.pos, G - 18); c.stroke(); } this.bigButton(mid + x.pos, G - 18, 12);
    for (const i of [0, 1]) {
      const w = 300, bx = mid + (i ? 60 : -60 - w), by = 4.5 * T, mine = this.me < 0 || this.me === i; c.globalAlpha = mine ? 1 : 0.4; c.fillStyle = '#fff'; c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.roundRect(bx, by, w, 34, 10); c.fill(); c.stroke();
      const g = x['g' + i], z = x['z' + i]; this.coded(bx + (z - 0.11) * w, by + 3, 0.22 * w, 28, i, 6); c.fillStyle = g < 0 ? '#e6536b' : INK; const n = bx + needle(st, i) * w; c.beginPath(); c.moveTo(n - 10, by - 14); c.lineTo(n + 10, by - 14); c.lineTo(n, by + 4); c.fill(); c.fillRect(n - 2, by, 4, 34); c.globalAlpha = 1;
    }
  }

  plane(st, lv) {
    const c = this.c, x = st.x;
    for (const e of st.ents) {
      if (e.x > x.sx + SW + 300 || e.x + e.w < x.sx - 300) continue;
      if (e.k === 'pil') {
        const tip = e.down ? e.y + e.h : e.y, d = e.down ? -1 : 1; c.fillStyle = ['#ffd84d', '#e6536b', '#4a8fd6'][Math.floor(e.x / 97) % 3]; c.strokeStyle = INK; c.lineWidth = 3;
        c.fillRect(e.x, Math.min(tip + d * 40, tip + d * 520), e.w, 480); c.strokeRect(e.x, Math.min(tip + d * 40, tip + d * 520), e.w, 480); c.fillStyle = 'rgba(255,255,255,.3)'; c.fillRect(e.x + 9, Math.min(tip + d * 40, tip + d * 520), 9, 480);
        c.fillStyle = '#f1dfc0'; c.beginPath(); c.moveTo(e.x, tip + d * 40); c.lineTo(e.x + e.w, tip + d * 40); c.lineTo(e.x + e.w / 2 + 7, tip); c.lineTo(e.x + e.w / 2 - 7, tip); c.closePath(); c.fill(); c.stroke(); c.fillStyle = INK; c.fillRect(e.x + e.w / 2 - 7, tip - (d > 0 ? 0 : 9), 14, 9);
      } else if (e.k === 'gate') {
        if (e.open) continue; c.lineWidth = 4; for (let i = 0; i < 4; i++) { c.strokeStyle = i & 1 ? '#c9343c' : '#ff8a80'; c.beginPath(); for (let y = 0; y <= SH; y += 24) c.lineTo(e.x + 3 + i * 7 + Math.sin(y / 30 + this.t / 14 + i) * 3, y); c.stroke(); }
      } else if (e.k === 'knot' && e.hp > 0) {
        const g = st.ents[e.g]; c.strokeStyle = '#c9343c'; c.lineWidth = 3; c.setLineDash([6, 5]); c.beginPath(); c.moveTo(e.x + 22, e.y + 22); c.lineTo(g.x + 10, SH / 2); c.stroke(); c.setLineDash([]); c.fillStyle = e.hp > 1 ? '#c9343c' : '#ff8a80'; c.strokeStyle = INK; c.beginPath(); c.arc(e.x + 22, e.y + 22, 21, 0, TAU); c.fill(); c.stroke(); c.strokeStyle = '#ffd0c9'; for (let i = 0; i < 3; i++) { c.beginPath(); c.ellipse(e.x + 22, e.y + 22, 18, 5 + i * 5, 0.7, 0, TAU); c.stroke(); }
      } else if (e.k === 'moth' && e.hp > 0) {
        const f = Math.sin(this.t / 2.5) * 10; c.fillStyle = '#8a6fb0'; c.strokeStyle = INK; c.lineWidth = 2.5; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(e.x + 19 + s * 11, e.y + 12 - f * 0.4, 12, 14 + f * 0.4, s * 0.5, 0, TAU); c.fill(); c.stroke(); } c.fillStyle = '#4d3a66'; c.beginPath(); c.ellipse(e.x + 19, e.y + 16, 6, 14, 0, 0, TAU); c.fill(); c.fillStyle = '#ffd84d'; c.beginPath(); c.arc(e.x + 15, e.y + 8, 3, 0, TAU); c.arc(e.x + 23, e.y + 8, 3, 0, TAU); c.fill();
      } else if (e.k === 'bal' && !e.got) {
        const y = e.y + Math.sin(this.t / 25 + e.x) * 5; c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.moveTo(e.x + 18, y + 40); c.quadraticCurveTo(e.x + 26, y + 58, e.x + 16, y + 74); c.stroke(); c.fillStyle = ['#ff5f57', '#12a594', '#ffd84d'][Math.floor(e.x / 53) % 3]; c.beginPath(); c.ellipse(e.x + 18, y + 20, 17, 21, 0, 0, TAU); c.fill(); c.stroke(); c.fillStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.ellipse(e.x + 12, y + 12, 4, 7, 0.4, 0, TAU); c.fill();
      } else if (e.k === 'wind') { c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 3; for (let i = 0; i < 14; i++) { const q = (this.t * 4 + i * 83) % SH, y = e.f > 0 ? q : SH - q, wx = e.x + (i * 67) % e.w; c.beginPath(); c.moveTo(wx, y); c.lineTo(wx, y + 30); c.stroke(); } }
    }
    for (const s of st.pr) { c.fillStyle = '#ffd84d'; c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.arc(s.x + 5, s.y + 5, 7, 0, TAU); c.fill(); c.stroke(); }
    if (x.out) return;
    const px = x.sx + x.px, py = x.py, pi = pilotOf(st); c.save(); c.translate(px + 28, py + 13); c.rotate(x.vy * 0.05 + (x.roll ? (28 - x.roll) / 28 * TAU : 0)); if (x.inv && Math.floor(x.inv / 4) % 2) c.globalAlpha = 0.45;
    drawSock(c, { who: pi, x: 8, y: 4, scale: 0.82, face: 1, blink: this.t % 170 < 6 }); drawSock(c, { who: 1 - pi, x: -16, y: 4, scale: 0.82, face: Math.cos(x.ang * TAU) < 0 ? -1 : 1, mood: 'grit' });
    c.fillStyle = '#fff'; c.strokeStyle = INK; c.lineWidth = 2.5; c.beginPath(); c.moveTo(42, 4); c.lineTo(-34, -12); c.lineTo(-26, 4); c.lineTo(-34, 14); c.closePath(); c.fill(); c.stroke(); c.fillStyle = '#cfdcec'; c.beginPath(); c.moveTo(42, 4); c.lineTo(-26, 4); c.lineTo(-18, 20); c.closePath(); c.fill(); c.stroke(); c.restore();
    c.save(); c.translate(px + 28, py + 7); c.rotate(x.ang * TAU); c.globalAlpha = 0.75; c.strokeStyle = PAL[1 - pi].base; c.lineWidth = 4; c.setLineDash([3, 11]); c.lineCap = 'round'; c.beginPath(); c.moveTo(34, 0); c.lineTo(180, 0); c.stroke(); c.setLineDash([]); c.restore();
  }

  darkness(st) {
    const d = this.dark, k = 0.5, w = Math.ceil(this.W * k), h = Math.ceil(this.H * k); if (d.width !== w || d.height !== h) { d.width = w; d.height = h; }
    const g = d.getContext('2d'); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, w, h); g.fillStyle = 'rgba(13,9,38,.8)'; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'destination-out';
    const s = this.k * k, hole = (x, y, r, a) => { const X = (x - this.ox) * s, Y = (y - this.oy) * s, R = r * s, q = g.createRadialGradient(X, Y, R * 0.35, X, Y, R); q.addColorStop(0, `rgba(0,0,0,${a})`); q.addColorStop(0.75, `rgba(0,0,0,${a * 0.85})`); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(X - R, Y - R, R * 2, R * 2); };
    const [a, b] = st.p; if (!a.dead) { const f = 1 + Math.sin(this.t / 7) * 0.012; if (a.lamp) hole(a.x + 13, a.y + 18, (LAMP + 30) * f, 1); else hole(a.x + 13, a.y + 18, 60, 0.6); } if (!b.dead) hole(b.x + 13, b.y + 18, 74, 0.7);
    const G = this.lv.goal; hole(G.x + G.w / 2, G.y + 60, 130, 0.7);
    const c = this.c; c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(d, 0, 0, this.cv.width, this.cv.height); c.restore();
    if (a.lamp && !a.dead) { c.strokeStyle = 'rgba(255,233,163,.35)'; c.lineWidth = 2; c.setLineDash([4, 8]); c.beginPath(); c.arc(a.x + 13, a.y + 18, LAMP, 0, TAU); c.stroke(); c.setLineDash([]); }
  }

  // Things only one of the two can see.
  secrets(st, lv) {
    const c = this.c, dot = this.me !== 1, stripe = this.me !== 0;
    for (const e of st.ents) {
      if (e.k === 'plank' && e.fake && e.lit && stripe) { c.strokeStyle = '#ff3b4e'; c.lineWidth = 3; c.beginPath(); c.moveTo(e.x + 12, e.y - 1); c.lineTo(e.x + 24, e.y + 9); c.lineTo(e.x + 34, e.y + 2); c.lineTo(e.x + 48, e.y + 14); c.stroke(); c.font = '20px Bagel'; c.textAlign = 'center'; c.fillStyle = '#ff3b4e'; c.fillText('✕', e.x + e.w / 2, e.y - 8); }
      if (e.k === 'mark' && e.ttl) { c.globalAlpha = Math.min(1, e.ttl / 60); this.symbol(0, e.x, e.y, 13 + Math.sin(this.t / 8) * 2, '#ffe07a'); c.globalAlpha = 1; }
    }
    if (dot && lv.art && this.sees(lv.art.x - 200, lv.art.y - 60, 400, 120)) {
      const p = st.p[0], near = p.lamp && !p.dead && Math.abs(p.x - lv.art.x) < 7 * T && Math.abs(p.y - lv.art.y) < 5 * T, { x, y } = lv.art;
      c.globalAlpha = near ? 1 : 0.25; c.fillStyle = '#fff3c4'; c.strokeStyle = '#e2b14e'; c.lineWidth = 8; c.beginPath(); c.roundRect(x - 150, y - 38, 300, 76, 8); c.fill(); c.stroke();
      if (near) [...lv.code].forEach((s, i) => { const done = i < st.x.n; c.globalAlpha = done ? 0.35 : 1; this.symbol(+s, x - 112 + i * 56, y, 19, ['#e6536b', '#4a8fd6', '#ff8ac0', '#12a594'][+s]); }); c.globalAlpha = 1;
    }
  }

  bubble(p) {
    if (!p.emT || p.dead) return; const c = this.c, y = p.y - 34 - Math.min(8, 110 - p.emT), x = p.x + p.w / 2 + 14, s = EMOTE[p.em]; c.font = '20px Bagel'; const w = Math.max(38, c.measureText(s).width + 22);
    c.globalAlpha = Math.min(1, p.emT / 14); c.fillStyle = '#fff'; c.strokeStyle = INK; c.lineWidth = 2.5; c.beginPath(); c.roundRect(x - 10, y - 32, w, 34, 14); c.fill(); c.stroke(); c.beginPath(); c.moveTo(x - 1, y); c.lineTo(x - 8, y + 10); c.lineTo(x + 9, y); c.fill(); c.fillStyle = p.em === 2 ? '#e6536b' : INK; c.textAlign = 'center'; c.fillText(s, x - 10 + w / 2, y - 8); c.globalAlpha = 1;
  }

  // An arrow at the screen edge towards a partner who is out of view.
  pointer(q) {
    if (q.dead) return; const c = this.c, x = (q.x + q.w / 2 - this.ox) * this.k, y = (q.y + q.h / 2 - this.oy) * this.k, m = 34; if (x > -6 && x < this.W + 6 && y > -6 && y < this.H + 6) return;
    const X = Math.max(m + 6, Math.min(this.W - m - 6, x)), Y = Math.max(m, Math.min(this.H - m, y)), a = Math.atan2(y - Y, x - X); c.save(); c.translate(X, Y); c.fillStyle = PAL[q.i].base; c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 20, 0, TAU); c.fill(); c.stroke(); c.save(); c.rotate(a); c.beginPath(); c.moveTo(24, -8); c.lineTo(35, 0); c.lineTo(24, 8); c.closePath(); c.fill(); c.stroke(); c.restore(); drawSock(c, { who: q.i, x: -1, y: 13, scale: 0.68, face: 1 }); c.restore();
  }

  // ------------------------------------------------ particles from events
  puff(x, y, n, col, sp = 3, o = {}) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = Math.random() * sp; this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.up || 0), r: o.r || 3 + Math.random() * 4, col: Array.isArray(col) ? col[i % col.length] : col, t: 0, life: (o.life || 34) * (0.6 + Math.random() * 0.6), g: o.g ?? 0.08, s: o.s }); } }
  onEvent(e) {
    const own = e.i !== undefined ? PAL[e.i] : null, conf = ['#ff5f57', '#12a594', '#ffd84d', '#fff', '#f7a8c4'];
    switch (e.k) {
      case 'jump': this.puff(e.x, e.y, 5, 'rgba(255,255,255,.8)', 1.6, { g: 0, life: 20 }); break;
      case 'land': this.puff(e.x, e.y, e.s > 0 ? 14 : 5, 'rgba(255,255,255,.75)', e.s > 0 ? 3.4 : 1.8, { g: 0, life: 20 }); if (e.s > 0) this.shake = 5; break;
      case 'pop': case 'gulp': this.puff(e.x, e.y, 26, [own.base, own.alt, own.trim], 5.5, { life: 46, g: 0.14 }); this.shake = 6; break;
      case 'splash': this.puff(e.x, e.y, 26, ['#fff', '#69c3e0'], 5, { up: 2, g: 0.15 }); break;
      case 'spawn': this.puff(e.x, e.y, 14, [own.base, '#fff'], 3, { g: 0 }); break;
      case 'smash': this.puff(e.x, e.y, 26, ['#e9d9b8', '#b98a5b', '#fff'], 6, { g: 0.25, life: 50 }); this.shake = 10; break;
      case 'thud': this.shake = Math.max(this.shake, 2.2); break;
      case 'check': case 'solve': this.puff(e.x, e.y, 22, conf, 4.5, { up: 2.5, g: 0.13, life: 55, s: 1 }); break;
      case 'goal': case 'unplug': this.puff(e.x, e.y, 70, conf, 8, { up: 4, g: 0.16, life: 85, s: 1 }); this.flash = 0.4; break;
      case 'pick': case 'popb': case 'stick': case 'jam': this.puff(e.x, e.y, 12, ['#ffd84d', '#fff'], 3.6, { g: 0.05 }); if (e.k === 'jam') this.shake = 4; break;
      case 'poof': this.puff(e.x, e.y, 14, ['#8a6fb0', '#fff'], 3.4, { g: 0 }); break;
      case 'bonk': case 'boom': this.puff(e.x, e.y, e.k === 'boom' ? 46 : 16, ['#ff8a3c', '#ffd84d', '#fff'], e.k === 'boom' ? 8 : 4.5); this.shake = e.k === 'boom' ? 14 : 7; break;
      case 'swap': this.puff(e.x, e.y, 26, ['#e07a93', '#fff', '#f5b5c4'], 5, { g: 0 }); break;
      case 'spring': case 'tug': this.puff(e.x, e.y + 20, 8, '#fff', 3); this.shake = 3; break;
      case 'roar': this.shake = 22; this.puff(e.x, e.y, 60, ['#b9b0cf', '#8d86a8', '#e2b14e'], 9, { life: 70 }); break;
      case 'heart': this.parts.push({ x: e.x, y: e.y, vx: (Math.random() - 0.5) * 0.8, vy: -1.3, r: 9, col: '#e6536b', t: 0, life: 70, g: 0, s: 2 }); break;
    }
    if (this.parts.length > 260) this.parts.splice(0, this.parts.length - 260);
  }
  particles() {
    const c = this.c;
    for (const p of this.parts) {
      p.t++; p.vy += p.g; p.x += p.vx; p.y += p.vy; p.vx *= 0.97; const a = 1 - p.t / p.life; if (a <= 0) continue; c.fillStyle = p.col;
      if (p.s === 2) { c.globalAlpha = a; this.symbol(2, p.x, p.y, p.r, p.col); c.globalAlpha = 1; }
      else if (p.s) { c.save(); c.translate(p.x, p.y); c.rotate(p.t * 0.2 + p.x); c.globalAlpha = Math.min(1, a * 2); c.fillRect(-4, -2.5, 8, 5); c.restore(); }
      else { c.beginPath(); c.arc(p.x, p.y, p.r * a, 0, TAU); c.fill(); }
    }
    this.parts = this.parts.filter((p) => p.t < p.life);
  }
}
