// 2. The Sewing Box: Dot throws pins, Stripe has a yarn hook.
import { builder } from './build.js';

export default function sewing() {
  const b = builder(), { s, cork, spk, btn, mov, e, cp, say, deco } = b, G = 20, H = 14;
  s(-3, 0, 3, 30);
  // Room 1: pins make steps in cork
  s(0, G, 14, 8); cork(14, H, 8, 14); cp(3, G);
  say(0, 13.9, 'You found PINS! They stick in cork. Jump and throw to place steps. Only three hold at once.', 'You found a YARN HOOK! Not much to grab here. Climb Dot\'s pins.');
  // Room 2: swing across, then yank your partner over
  cp(16, H);
  spk(22, G + 3, 8, 3, 'needles');
  e('knob', { x: 26, y: 9.4 });
  cork(30, H, 6, 14);
  say(14.5, 30, 'Stripe goes first. Stand at the edge and trust him.', 'Hold HOOK near a button to swing. Let go to fly. Then face Dot and hook her across!');
  cp(31.5, H);
  spk(36, G + 3, 9.5, 3, 'needles');
  e('knob', { x: 38.8, y: 9.2 }); e('knob', { x: 43, y: 9.2 });
  s(45.5, H, 45, 14, 'wood');
  say(30, 45.5, 'Two swings this time. No pressure.', 'Two buttons, two swings. Let go of one, grab the next.');
  // Room 3: hang on the cords to open the shutters
  cp(47, H);
  e('knob', { x: 50, y: 8.6, pull: 'c1', look: 'cord' }); e('knob', { x: 53.5, y: 7.6, pull: 'c2', look: 'cord' });
  const X = 57.6, up = (y, h, on, d) => mov(on, X, y, 0.9, h, 0, d, { look: 'shutter', spd: 5 });
  up(-4, 14.8, 't1&t2', -14); up(10.8, 1.4, 'c2|t1&t2', -2); up(12.2, 0.6, 't1&t2', -14); up(12.8, 1.2, 'c1|t1&t2', -1.3);
  e('tgt', { id: 't1', x: 60, y: 12.8, w: 0.5, h: 1.1 }); e('tgt', { id: 't2', x: 60, y: 10.6, w: 0.5, h: 1.6 });
  say(46, 60, 'Shutters hide two spools. When one opens, pin the spool behind it. The high one needs a jump.', 'Hang from a cord to hold its shutter open. One cord per shutter.');
  // Room 4: the sewing machine
  cp(63, H);
  s(64.8, 0, 13.4, 9.6, 'metal');
  e('wheel', { id: 'wh', x: 63.7, y: 11, w: 1.1, h: 1.1, jam: 0, dur: 210 });
  [66.2, 68.7, 71.2, 73.7].forEach((x, i) => e('crush', { x, y: 7, w: 1, h: 3, y0: 7, y1: 11, per: 34, ph: i * 14, ct: 0, f: 0, jamBy: 'wh|ped', look: 'needle' }));
  btn('ped', 78.5, H, { w: 1.6 });
  say(61, 66, 'Pin the flywheel to jam the machine. It will not hold for long!', 'When the needles stop: RUN.');
  say(76, 82, 'Made it! Everyone still has their toes?', 'Stand on the pedal to stop the needles for Dot.');
  b.goal(84, H - 3, 4, 3);
  deco('spool', 8, G, 1.2); deco('spool', 33, H, 0.8); deco('scissors', 20, H, 1); deco('buttons', 48, 6, 1); deco('machine', 70, H, 1);
  return b.done({
    title: 'The Sewing Box', kit: 'sew', theme: 'sewing', width: 91, bottom: 27,
    lines: ['Ooh. Pins!', 'Please point those the other way.'],
    onHit(st, lv, ev, t) { st.sig[t.id] = 1; t.off = 1; ev.push({ k: 'pick', x: t.x, y: t.y }); },
  });
}
