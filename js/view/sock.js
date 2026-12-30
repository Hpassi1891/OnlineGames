// The two heroes, drawn with paths so they stay crisp at any size.
export const INK = '#232042';
export const PAL = [
  { base: '#ff5f57', alt: '#fff0d9', trim: '#c9343c', name: 'Dot' },
  { base: '#12a594', alt: '#ffd84d', trim: '#0a6f6a', name: 'Stripe' },
];

function shape(c) { // facing right, feet at y = 0, 36 tall
  c.beginPath();
  c.moveTo(-10, -34); c.lineTo(10, -34); c.lineTo(10, -15);
  c.quadraticCurveTo(10.5, -12, 14, -11.5); c.quadraticCurveTo(20, -10, 19, -4); c.quadraticCurveTo(18, 0, 12, 0);
  c.lineTo(-7, 0); c.quadraticCurveTo(-12, -0.5, -12, -6); c.closePath();
}

// o: { who, x, y, scale, face, rot, sx, sy, look, blink, mood, t }
export function drawSock(c, o) {
  const p = PAL[o.who], s = o.scale || 1;
  c.save();
  c.translate(o.x, o.y); c.rotate(o.rot || 0); c.scale((o.face < 0 ? -1 : 1) * s * (o.sx || 1), s * (o.sy || 1));
  c.lineJoin = 'round';
  shape(c); c.lineWidth = 5; c.strokeStyle = INK; c.stroke();
  c.fillStyle = p.base; c.fill();
  c.save(); shape(c); c.clip();
  c.fillStyle = p.alt;
  if (o.who === 0) for (const [x, y, r] of [[-6, -9, 2.6], [2, -13, 2.6], [9, -6, 2.4], [-7, -18, 2.2], [7, -20, 2.2], [1, -3.5, 2.3], [-9, -28, 2], [15, -7, 1.8]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
  else { for (const y of [-31, -17.5, -11]) c.fillRect(-14, y, 24, 3); c.fillRect(6, -12, 3.2, 14); c.fillRect(12.5, -13, 3.2, 14); }
  c.fillStyle = p.trim;
  c.beginPath(); c.arc(-12, 0, 7, 0, 7); c.fill();
  c.globalAlpha = 0.16; c.fillStyle = INK; c.fillRect(-14, -36, 6, 40); c.globalAlpha = 1;
  c.restore();
  // cuff
  c.fillStyle = p.trim; c.strokeStyle = INK; c.lineWidth = 2.4;
  c.beginPath(); c.roundRect(-12, -38, 24, 7, 3); c.fill(); c.stroke();
  // face
  const l = o.look || 0, up = o.lookY || 0;
  if (o.blink) { c.lineWidth = 2; c.beginPath(); c.moveTo(-3, -24); c.lineTo(2, -24); c.moveTo(5, -24); c.lineTo(9.5, -24); c.stroke(); } else {
    c.fillStyle = '#fff'; c.lineWidth = 1.6;
    for (const [x, r] of [[-0.5, 4.6], [7, 4.2]]) { c.beginPath(); c.arc(x, -24, r, 0, 7); c.fill(); c.stroke(); }
    c.fillStyle = INK;
    for (const x of [0.6, 8]) { c.beginPath(); c.arc(x + l, -23.6 + up, 2, 0, 7); c.fill(); }
  }
  c.lineWidth = 1.8; c.beginPath();
  if (o.mood === 'oh') { c.fillStyle = INK; c.arc(4.5, -16, 2.2, 0, 7); c.fill(); }
  else if (o.mood === 'grit') { c.moveTo(1, -16.5); c.lineTo(8, -16.5); c.stroke(); }
  else { c.arc(4.5, -18.2, 3, 0.35, Math.PI - 0.35); c.stroke(); }
  c.restore();
}
