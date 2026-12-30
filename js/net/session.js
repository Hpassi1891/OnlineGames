// Rollback netcode. Both phones run the full game. Your own input is applied
// after a tiny fixed delay; your partner's is guessed (they keep doing what they
// were doing) and, when the real input arrives and differs, we rewind to that
// frame and replay. Messages are JSON strings; `send` may drop or reorder them.
import { step, cloneState } from '../sim/sim.js';

export const DELAY = 3;      // frames between touching the screen and acting
export const MAX_AHEAD = 22; // how far we may run past the partner before waiting
const KEEP = 64, HASH_EVERY = 90;

export function hash(st) {
  const s = JSON.stringify(st);
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

export class Session {
  // me: 0 Dot / 1 Stripe. host: true on the phone that settles disagreements.
  constructor({ state, me, host, send, onEvents, onNeedSync, epoch = 1, now }) {
    Object.assign(this, { me, host, send, onEvents, onNeedSync, now: now || (() => performance.now()) });
    this.reset(state, epoch);
  }

  reset(state, epoch) {
    this.epoch = epoch; this.f = 0; this.st = state;
    this.saved = new Array(KEEP); this.saved[0] = cloneState(state);
    this.mine = new Map(); this.theirs = new Map(); this.guess = new Map();
    for (let i = 0; i < DELAY; i++) { this.mine.set(i, 0); this.theirs.set(i, 0); }
    this.got = DELAY - 1;     // newest partner frame with no holes before it
    this.acked = DELAY - 1;   // newest of mine the partner confirmed
    this.bad = Infinity;      // oldest frame simulated with a wrong guess
    this.hashes = new Map(); this.theirHash = null;
    this.theirF = 0; this.theirLead = 0; this.stalled = 0; this.skip = 0; this.rollbacks = 0;
    this.seen = new Set(); this.seenQ = []; this.last = 0; this.rtt = 0; this.pingT = 0;
  }

  receive(m) {
    if (m.e !== this.epoch) return;
    this.stalled = 0;
    if (m.p !== undefined && m.p >= 0) { const r = this.now() - m.p; this.rtt = this.rtt ? this.rtt * 0.9 + r * 0.1 : r; }
    this.echo = m.q;
    for (let k = 0; k < m.i.length; k++) {
      const f = m.s + k;
      if (f <= this.got || this.theirs.has(f)) continue;
      this.theirs.set(f, m.i[k]);
      if (this.guess.has(f) && this.guess.get(f) !== m.i[k] && f < this.bad) this.bad = f;
    }
    while (this.theirs.has(this.got + 1)) { this.got++; this.last = this.theirs.get(this.got); }
    if (m.a > this.acked) this.acked = m.a;
    if (m.f > this.theirF) { this.theirF = m.f; this.theirLead = m.l; }
    if (m.h) this.theirHash = m.h;
  }

  inputs(f) {
    let them;
    if (f <= this.got) them = this.theirs.get(f);
    else if (this.theirs.has(f)) them = this.theirs.get(f);
    else { them = this.last; this.guess.set(f, them); }
    const mine = this.mine.get(f) || 0;
    return this.me === 0 ? [mine, them] : [them, mine];
  }

  sim(f) {
    const ev = [], [a, b] = this.inputs(f);
    step(this.st, a, b, ev);
    this.saved[(f + 1) % KEEP] = cloneState(this.st);
    // Replays produce the same events again; each is shown once.
    let n = 0; const fresh = [];
    for (const e of ev) {
      const id = `${f}:${e.k}:${e.i ?? ''}:${n++}`;
      if (this.seen.has(id)) continue;
      this.seen.add(id); this.seenQ.push(id); fresh.push(e);
      if (this.seenQ.length > 600) this.seen.delete(this.seenQ.shift());
    }
    if (fresh.length && this.onEvents) this.onEvents(fresh, this.f - f);
  }

  // Call 60 times a second with the current input. Returns false while waiting.
  tick(input) {
    this.repair();
    const ahead = this.f - this.got;
    const lead = this.f - this.theirF;
    if (ahead > MAX_AHEAD) { this.stalled++; if (this.stalled % 6 === 0) this.flush(); return false; }
    // Clocks drift: whoever is further ahead gives up a frame now and then.
    if (++this.skip > 40 && lead - this.theirLead > 2) { this.skip = 0; this.flush(); return true; }
    if (!this.mine.has(this.f + DELAY)) this.mine.set(this.f + DELAY, input);
    this.sim(this.f); this.f++;
    this.forget(); this.check(); this.flush();
    return true;
  }

  repair() {
    if (this.bad >= this.f) { if (this.bad !== Infinity) this.bad = Infinity; return; }
    const from = this.bad; this.bad = Infinity; this.rollbacks++;
    this.st = cloneState(this.saved[from % KEEP]);
    for (let f = from; f < this.f; f++) { this.guess.delete(f); this.sim(f); }
  }

  forget() {
    const old = Math.min(this.f - KEEP, this.acked - 2);
    for (const m of [this.mine, this.theirs, this.guess]) for (const k of m.keys()) { if (k < old && k < this.got - 1) m.delete(k); else break; }
  }

  // Compare fingerprints of frames both sides know for certain.
  check() {
    const sure = Math.min(this.got + 1, this.f), at = sure - (sure % HASH_EVERY);
    if (at > 0 && at > this.f - KEEP + 1 && !this.hashes.has(at) && this.bad === Infinity) {
      this.hashes.set(at, hash(this.saved[at % KEEP]));
      this.myHash = [at, this.hashes.get(at)];
      if (this.hashes.size > 6) this.hashes.delete(this.hashes.keys().next().value);
    }
    if (this.theirHash && this.hashes.has(this.theirHash[0])) {
      const same = this.hashes.get(this.theirHash[0]) === this.theirHash[1];
      this.theirHash = null;
      if (!same) { this.desyncs = (this.desyncs || 0) + 1; if (this.host && this.onNeedSync) this.onNeedSync(); }
    }
  }

  flush() {
    const s = this.acked + 1, i = [];
    for (let f = s; this.mine.has(f) && i.length < 90; f++) i.push(this.mine.get(f));
    this.send({ t: 'i', e: this.epoch, s, i, a: this.got, f: this.f, l: this.f - this.theirF, h: this.myHash, q: Math.round(this.now()), p: this.echo });
  }
}
