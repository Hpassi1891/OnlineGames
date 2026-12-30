// 4. Lights Out: Dot has a lantern, Stripe sees what light reveals.
import { T } from '../math.js';
import { builder } from './build.js';

const mix = (n) => { n = Math.imul(n ^ (n >>> 15), 2246822507); n = Math.imul(n ^ (n >>> 13), 3266489909); return (n ^ (n >>> 16)) >>> 0; };

export default function attic(seed) {
  const b = builder(), { s, one, spk, btn, mov, e, cp, say, deco } = b, G = 20;
  s(-3, 0, 3, 30);
  // Room 1: moonlit planks above, a dark floor below
  s(0, G, 31, 8); cp(3, G);
  one(5.2, G - 1.9, 2);
  const B = G - 3.6, plank = (k, x) => e(k, { x, y: B, w: 1.96, h: 0.35, one: 1, lit: 0 });
  [8, 10, 12].forEach((x) => plank('moon', x)); one(14, B, 1.5); [15.5, 17.5].forEach((x) => plank('shade', x)); one(19.5, B, 1.3); [20.8, 22.4].forEach((x) => plank('moon', x));
  spk(11, G - 0.45, 1, 0.45, 'tacks'); spk(16.5, G - 0.45, 1, 0.45, 'tacks'); spk(20.5, G - 0.45, 1, 0.45, 'tacks');
  s(24, B, 3, 0.5, 'shelf'); s(26.4, 0, 1, G - 3.6); btn('m1', 24.6, B, { latch: 1 });
  mov('m1', 26.4, G - 3.6, 0.8, 3.6, 0, -3.4, { look: 'door' });
  say(0, 8, 'You carry the LANTERN. LAMP switches it on and off.', 'It is dark up here. Take the planks above while Dot walks below.');
  say(8, 26, 'Moon planks are solid in light. Shadow planks are solid in the DARK. Walk with Stripe!', 'Moon planks need Dot\'s light. Shadow planks need darkness. Tell her when!');
  // Room 2: rotten planks only Stripe can spot
  cp(28.5, G);
  for (let c = 0; c < 5; c++) {
    const bad = mix(seed + c * 77) & 1;
    [0, 1].forEach((r) => e('plank', { x: 31.7 + c * 2.4, y: G - r * 2.2, w: 1.6, h: 0.35, one: 1, fake: r === bad ? 1 : 0, lit: 0 }));
  }
  spk(31, G + 3, 13, 3, 'tacks'); s(43.8, G, 48, 8);
  say(28, 43.8, 'Some planks are rotten and you cannot tell which. Light them up and ask Stripe.', 'In the light you can see CRACKED planks. Dot cannot! MARK draws a star she can see.');
  // Room 3: the music box and the painted code
  cp(45, G);
  one(46.6, G - 2.3, 1.8); one(48.6, G - 4.6, 1.8); one(46.6, G - 6.9, 1.8); one(49, G - 9, 11);
  let code = '', last = -1;
  for (let i = 0; i < 5; i++) { let v = mix(seed * 3 + i * 131) % 4; if (v === last) v = (v + 1) % 4; code += v; last = v; }
  for (let i = 0; i < 4; i++) e('pad', { x: 50 + i * 2.3, y: G, w: 1.7, h: 0.3, sym: i, glow: 0 });
  s(61, 0, 1, G - 3.6); mov('code', 61, G - 3.6, 1, 3.6, 0, -3.4, { look: 'door' });
  say(44, 61, 'A painting upstairs glows in your light. Only you can read it. Tell Stripe the order!', 'JUMP on the pads in the right order. Only Dot can read the painting upstairs.');
  // Room 4: dust bunnies
  cp(63.5, G);
  one(66, G - 2.4, 3); one(70, G - 4.7, 3); one(73.8, G - 6.8, 3.2); one(78.4, G - 4.6, 3); one(82, G - 2.3, 2.4);
  e('fuse', { id: 'f1', who: 1, x: 71, y: G - 5.9, w: 0.8, h: 0.9, got: 0 });
  e('fuse', { id: 'f2', who: 1, x: 75, y: G - 8.1, w: 0.8, h: 0.9, got: 0 });
  e('fuse', { id: 'f3', who: 1, x: 82.8, y: G - 3.5, w: 0.8, h: 0.9, got: 0 });
  const gh = (x, y, spd) => e('ghost', { x, y, w: 1.1, h: 1, hx: x, hy: y, spd, zx0: 65, zx1: 86, lit: 0, face: -1, off: 'f1&f2&f3' });
  gh(73, 16, 2.1); gh(82, 11, 2.5);
  s(86, 0, 1, G - 3.6); mov('f1&f2&f3', 86, G - 3.6, 1, 3.6, 0, -3.4, { look: 'door' });
  say(62, 86, 'Dust bunnies freeze in your light. Stay close to Stripe!', 'Grab three marbles. Dust bunnies chase YOU, but freeze in Dot\'s light.');
  b.goal(88, G - 3, 3, 3);
  deco('window', 6, 11, 1); deco('window', 36, 12, 1); deco('trunk', 29, G, 1); deco('chair', 65, G, 1); deco('window', 77, 9, 1.2); deco('trunk', 46, G, 0.8);
  return b.done({
    title: 'Lights Out', kit: 'lamp', theme: 'attic', width: 92, bottom: 27, x: { n: 0, bad: 0 }, code, art: { x: 54.5 * T, y: (G - 11.2) * T },
    lines: ['I am not scared of the dark.', 'Good. Then you can go first.'],
    tick(st, lv, ev) {
      for (const pad of st.ents) if (pad.k === 'pad' && pad.glow) pad.glow--;
      if (st.x.bad) st.x.bad--;
      const p = st.p[1];
      if (p.land !== 9 || st.sig.code) return;
      for (const pad of st.ents) {
        if (pad.k !== 'pad' || Math.abs(p.y + p.h - pad.y) > 4) continue;
        const cx = p.x + p.w / 2;
        if (cx < pad.x || cx > pad.x + pad.w) continue;
        pad.glow = 30;
        if (String(pad.sym) === code[st.x.n]) {
          st.x.n++; ev.push({ k: 'note', x: cx, y: pad.y, e: pad.sym });
          if (st.x.n === code.length) { st.sig.code = 1; ev.push({ k: 'solve', x: cx, y: pad.y - 60 }); }
        } else { st.x.n = 0; st.x.bad = 40; ev.push({ k: 'wrong', x: cx, y: pad.y }); }
      }
    },
  });
}
