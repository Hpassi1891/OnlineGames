import laundry from './laundry.js';
import sewing from './sewing.js';
import fridge from './fridge.js';
import attic from './attic.js';
import plane from './plane.js';
import wool from './wool.js';
import vacuum from './vacuum.js';
import { rush, iron, tug } from './versus.js';
import drawer from './drawer.js';

const MAKE = { 1: laundry, 2: sewing, 3: fridge, 4: attic, 5: plane, 6: wool, 7: vacuum, 11: rush, 12: iron, 13: tug, 99: drawer };
export const ORDER = [1, 2, 11, 3, 4, 12, 5, 6, 13, 7, 99];
export const STORY = [1, 2, 3, 4, 5, 6, 7];
export const VERSUS = [11, 12, 13];

const cache = new Map();
export function getLevel(ch, seed) {
  const key = ch + ':' + seed;
  let lv = cache.get(key);
  if (!lv) {
    if (cache.size > 24) cache.clear();
    lv = MAKE[ch](seed); lv.ch = ch;
    cache.set(key, lv);
  }
  return lv;
}
