// Scripted players that solve every room. Each script is a generator that yields
// one frame of input at a time, exactly what a thumb would send.
import { T } from '../js/sim/math.js';
import { L, R, U, D, J, A } from '../js/sim/input.js';
import { step, initState, getLevel } from '../js/sim/sim.js';

export const cx = (p) => (p.x + p.w / 2) / T, feet = (p) => (p.y + p.h) / T;

export function helpers(g, i) {
  const me = () => g.st.p[i], it = () => g.st.p[1 - i];
  const h = { g,
    me, it, sig: (n) => g.st.sig[n], ent: (id) => g.st.ents[getLevel(g.st.ch, g.st.seed).ids[id]],
    *wait(fn, inp = 0) { while (!(typeof fn === 'function' ? fn() : fn-- <= 0)) yield typeof inp === 'function' ? inp() : inp; },
    // walk until the centre is at tile x
    *go(x, extra = 0) {
      for (;;) {
        const d = x - cx(me());
        if (Math.abs(d) < 0.12 && Math.abs(me().vx) < 1.5) return;
        const brake = me().vx * me().vx / 1.4 / T;
        yield (Math.abs(d) <= brake && Math.sign(d) === Math.sign(me().vx) ? 0 : d > 0 ? R : L) | (typeof extra === 'function' ? extra() : extra);
      }
    },
    // jump from here and steer to land at tile x
    *hop(x, extra = 0) {
      yield 0; yield* h.wait(() => me().on !== -1);
      let n = 0;
      do {
        const d = x - cx(me());
        const stop = me().vx * me().vx / 0.84 / T;
        const dir = Math.abs(d) < 0.1 || (Math.abs(d) < stop * 0.45 && Math.sign(d) === Math.sign(me().vx)) ? (Math.abs(me().vx) > 0.6 ? (me().vx > 0 ? L : R) : 0) : d > 0 ? R : L;
        yield dir | (n < 26 ? J : 0) | extra; n++;
      } while (me().on === -1 || n < 4);
    },
    // run right (or left) and jump at tile `at`, land by x
    *leap(at, x) {
      const dir = x > at ? R : L;
      while (dir === R ? cx(me()) < at : cx(me()) > at) yield dir;
      yield* h.hop(x);
    },
    *tap(b, n = 3) { for (let k = 0; k < n; k++) yield b; yield 0; },
  };
  return h;
}

export function play(ch, scripts, { seed = 7, cp = 0, max = 60 * 240, log, from, stuck = 0, idle = 0 } = {}) {
  const g = { st: initState(ch, seed, cp), frames: 0, inputs: [] };
  if (from) from(g.st);
  const gens = scripts.map((s, i) => s(helpers(g, i), g));
  const trace = [];
  while (g.frames < max && !g.st.win) {
    const ins = gens.map((gen) => { if (g.frames < idle) return 0; const r = gen.next(); return r.done ? 0 : r.value || 0; });
    g.inputs.push(ins);
    const ev = [];
    step(g.st, ins[0], ins[1], ev);
    g.frames++;
    const key = g.st.p.map((p) => `${p.x.toFixed(0)},${p.y.toFixed(0)}`).join() + ins.join();
    if (key !== g.key) { g.key = key; g.since = g.frames; } else if (stuck && g.frames - g.since > stuck) { trace.push('stuck'); break; }
    for (const e of ev) if (['pop', 'splash', 'check', 'goal', 'gulp', 'solve', 'win'].includes(e.k)) trace.push(`${g.frames}:${e.k}${e.i ?? ''}@${(e.x / T).toFixed(1)},${(e.y / T).toFixed(1)}`);
    if (log && g.frames % log === 0) trace.push(`${g.frames} ` + g.st.p.map((p) => `${cx(p).toFixed(1)},${feet(p).toFixed(1)}/${p.on}`).join(' '));
  }
  g.trace = trace;
  return g;
}
