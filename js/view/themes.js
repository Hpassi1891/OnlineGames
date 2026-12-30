// Each chapter has its own cloth: colours plus the big shapes far behind.
import { INK } from './sock.js';

export const THEMES = {
  laundry: { sky: ['#d9f3f4', '#9ad6e2'], far: '#b9e3ea', ground: '#3d6796', top: '#f5fbff', stitch: '#8fb4d9', mid: '#e9f6fa', tune: 0 },
  sewing: { sky: ['#ffd873', '#f3a83f'], far: '#f7bd52', ground: '#74385c', top: '#d9638b', stitch: '#b56a8f', mid: '#9a4d73', tune: 1 },
  fridge: { sky: ['#f2f8fc', '#c4dcee'], far: '#ddeaf5', ground: '#5378a3', top: '#ffffff', stitch: '#8fb0d4', mid: '#a9c4df', tune: 2 },
  attic: { sky: ['#2b2560', '#1a1740'], far: '#352d70', ground: '#58457f', top: '#8b72b8', stitch: '#7a64a6', mid: '#6d5798', tune: 3 },
  sky: { sky: ['#ff9f7d', '#ffe3b3'], far: '#ffc79c', ground: '#74385c', top: '#d9638b', stitch: '#b56a8f', mid: '#fff', tune: 4 },
  wool: { sky: ['#bcd7ac', '#83b091'], far: '#a0c49c', ground: '#9c3b58', top: '#d1607c', stitch: '#c25a76', mid: '#7c2c46', tune: 5 },
  vacuum: { sky: ['#6b568f', '#372c55'], far: '#54437a', ground: '#8a5f45', top: '#c08a5c', stitch: '#a87854', mid: '#a57250', tune: 6 },
  home: { sky: ['#ffd9cc', '#f7a99b'], far: '#fbc3b5', ground: '#8a5f45', top: '#c08a5c', stitch: '#a87854', mid: '#a57250', tune: 7 },
};

const washer = (c, x, y, s) => { c.beginPath(); c.roundRect(x - 90 * s, y - 230 * s, 180 * s, 230 * s, 18 * s); c.fill(); ring(c, x, y - 95 * s, 62 * s, 12 * s); c.save(); c.globalAlpha *= 0.55; c.fillStyle = '#fff'; c.fillRect(x - 70 * s, y - 212 * s, 60 * s, 14 * s); c.restore(); };
const ring = (c, x, y, r, w) => { c.save(); c.globalAlpha *= 0.6; c.strokeStyle = '#fff'; c.lineWidth = w; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); c.restore(); };
const spool = (c, x, y, s) => { c.fillRect(x - 60 * s, y - 24 * s, 120 * s, 24 * s); c.fillRect(x - 60 * s, y - 190 * s, 120 * s, 24 * s); c.beginPath(); c.roundRect(x - 48 * s, y - 166 * s, 96 * s, 142 * s, 14 * s); c.fill(); c.save(); c.globalAlpha *= 0.35; c.fillStyle = '#fff'; for (let i = 0; i < 6; i++) c.fillRect(x - 48 * s, y - (150 - i * 22) * s, 96 * s, 6 * s); c.restore(); };
const button = (c, x, y, s) => { c.beginPath(); c.arc(x, y - 70 * s, 70 * s, 0, 7); for (const [a, b] of [[-18, -18], [18, -18], [-18, 18], [18, 18]]) { c.moveTo(x + a * s + 9 * s, y - 70 * s + b * s); c.arc(x + a * s, y - 70 * s + b * s, 9 * s, 0, 7, true); } c.fill('evenodd'); };
const ball = (c, x, y, s) => { c.beginPath(); c.arc(x, y - 80 * s, 80 * s, 0, 7); c.fill(); c.save(); c.globalAlpha *= 0.4; c.strokeStyle = '#fff'; c.lineWidth = 7 * s; for (let i = -2; i < 3; i++) { c.beginPath(); c.ellipse(x, y - 80 * s, 78 * s, Math.abs(i * 24 + 10) * s, 0.7, 0, 7); c.stroke(); } c.restore(); };
const rafters = (c, x, y, s) => { c.fillRect(x - 12, y - 800, 24, 800); c.save(); c.translate(x, y - 420 * s); c.rotate(0.7); c.fillRect(-10, -400, 20, 800); c.restore(); };
const win = (c, x, y, s) => { c.save(); c.fillStyle = '#5b55a8'; c.beginPath(); c.arc(x, y - 260 * s, 80 * s, 0, 7); c.fill(); c.fillStyle = '#f6e7b0'; c.beginPath(); c.arc(x + 14, y - 275 * s, 34 * s, 0, 7); c.fill(); c.restore(); c.fillRect(x - 84 * s, y - 264 * s, 168 * s, 9); c.fillRect(x - 4, y - 344 * s, 9, 168 * s); };
const shelf = (c, x, y, s) => { c.fillRect(x - 170, y - 150 * s, 340, 14); for (let i = 0; i < 5; i++) c.fillRect(x - 140 + i * 50, y - (190 + (i * 37) % 60) * s, 34, (40 + (i * 37) % 60) * s); };
const cloud = (c, x, y, s) => { c.beginPath(); c.arc(x - 60 * s, y, 40 * s, 0, 7); c.arc(x, y - 22 * s, 56 * s, 0, 7); c.arc(x + 66 * s, y, 42 * s, 0, 7); c.rect(x - 60 * s, y, 126 * s, 40 * s); c.fill(); };
const SHAPES = { laundry: [washer, washer], sewing: [spool, button], fridge: [shelf, shelf], attic: [rafters, win], wool: [ball, ball], vacuum: [shelf, button], home: [ball, shelf], sky: [cloud, cloud] };

export function drawBackdrop(c, name, W, H, camX, camY, t, k) {
  const th = THEMES[name], g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, th.sky[0]); g.addColorStop(1, th.sky[1]);
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  const set = SHAPES[name];
  c.fillStyle = th.far;
  if (name === 'sky') {
    for (let l = 0; l < 2; l++) {
      c.globalAlpha = l ? 0.95 : 0.55; c.fillStyle = l ? '#fff3dd' : '#ffd2ab';
      const f = l ? 0.45 : 0.2, gap = l ? 420 : 300;
      for (let i = Math.floor(camX * f / gap) - 1; i * gap < camX * f + W + 200; i++) cloud(c, i * gap - camX * f + 80, ((i * 137) % 5 + 5) % 5 * H / 5 + 60, 0.7 + ((i * 53) % 4 + 4) % 4 * 0.15);
    }
    c.globalAlpha = 1;
    return;
  }
  for (let l = 0; l < 2; l++) {
    const f = l ? 0.42 : 0.22, gap = l ? 460 : 340, s = l ? 1.25 : 0.85;
    c.globalAlpha = l ? 1 : 0.6;
    for (let i = Math.floor(camX * f / gap) - 1; i * gap < camX * f + W + 300; i++) {
      const q = ((i * 7919) % 3 + 3) % 3;
      set[(i & 1)](c, i * gap - camX * f + q * 40, H * (l ? 0.98 : 0.82) - (camY - k) * f * 0.35 - q * 10, s * (0.85 + q * 0.12));
    }
  }
  c.globalAlpha = 1;
}
