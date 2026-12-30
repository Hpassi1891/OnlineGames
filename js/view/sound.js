// All sound is synthesised: short effects plus a small looping tune per chapter.
let ac, master, music, muted = false, timer, tune = -1, beat = 0, next = 0;
try { muted = localStorage.getItem('oddpair.mute') === '1'; } catch { /* private mode */ }

export function unlock() {
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ac = new AC(); master = ac.createGain(); master.gain.value = muted ? 0 : 0.5; master.connect(ac.destination);
    music = ac.createGain(); music.gain.value = 0.34; music.connect(master);
    timer = setInterval(schedule, 90);
  }
  if (ac.state === 'suspended') ac.resume();
}
export const isMuted = () => muted;
export function setMuted(v) { muted = v; try { localStorage.setItem('oddpair.mute', v ? '1' : '0'); } catch { /* fine */ } if (master) master.gain.setTargetAtTime(v ? 0 : 0.5, ac.currentTime, 0.02); }

function tone(f, d, { type = 'triangle', v = 0.25, to, at = 0, out = master, a = 0.005 } = {}) {
  const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0008, t + d); o.connect(g).connect(out); o.start(t); o.stop(t + d + 0.02);
}
let nbuf;
function noise(d, { v = 0.2, f = 1200, q = 1, to, at = 0, type = 'bandpass', out = master } = {}) {
  if (!nbuf) { nbuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const b = nbuf.getChannelData(0); for (let i = 0; i < b.length; i++) b[i] = Math.random() * 2 - 1; }
  const t = ac.currentTime + at, s = ac.createBufferSource(), g = ac.createGain(), w = ac.createBiquadFilter(); s.buffer = nbuf; s.loop = true; w.type = type; w.Q.value = q; w.frequency.setValueAtTime(f, t); if (to) w.frequency.exponentialRampToValueAtTime(to, t + d);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0008, t + d); s.connect(w).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + d + 0.02);
}
const chord = (fs, d, o, gap = 0.07) => fs.forEach((f, i) => tone(f, d, { ...o, at: i * gap }));
const NOTE = [523, 659, 784, 988];

const FX = {
  jump: (e) => tone(e.s > 0 ? 170 : e.s < 0 ? 520 : e.i ? 270 : 320, 0.16, { to: e.s > 0 ? 300 : e.s < 0 ? 900 : e.i ? 500 : 600, v: 0.16 }),
  land: (e) => noise(0.09, { f: e.s > 0 ? 160 : 420, v: e.s > 0 ? 0.5 : 0.1 }),
  pop: () => { tone(500, 0.3, { to: 90, type: 'square', v: 0.12 }); noise(0.2, { f: 900 }); }, gulp: () => tone(300, 0.4, { to: 50, type: 'sawtooth', v: 0.2 }), splash: () => noise(0.4, { f: 700, to: 250, v: 0.35 }),
  spawn: () => chord([392, 523], 0.16, { v: 0.14 }), press: () => tone(260, 0.09, { to: 390, v: 0.2 }), unpress: () => tone(300, 0.08, { to: 200, v: 0.1 }), slide: () => noise(0.3, { f: 380, to: 700, v: 0.12 }),
  check: () => chord([523, 659, 784], 0.25, { v: 0.14 }), goal: () => chord([523, 659, 784, 1047, 1319], 0.5, { v: 0.18 }, 0.09), win: () => chord([392, 523, 659, 784], 0.7, { v: 0.12 }, 0.05),
  throw: () => noise(0.12, { f: 1800, to: 3200, v: 0.16 }), stick: () => { tone(900, 0.06, { v: 0.2 }); noise(0.05, { f: 2500 }); }, tink: () => tone(1700, 0.07, { v: 0.08 }), hook: () => tone(420, 0.13, { to: 840, v: 0.18 }), yank: () => { tone(200, 0.3, { to: 800, v: 0.2 }); noise(0.3, { f: 900, to: 2600, v: 0.1 }); }, nope: () => tone(170, 0.12, { type: 'square', v: 0.07 }),
  jam: () => { tone(240, 0.2, { type: 'square', v: 0.12, to: 120 }); noise(0.12, { f: 2200 }); }, unjam: () => tone(140, 0.2, { to: 280, v: 0.14 }), magnet: (e) => tone(e.i ? 130 : 160, 0.25, { type: 'sawtooth', v: 0.07, to: 230 }), lampon: () => tone(880, 0.1, { v: 0.1 }), lampoff: () => tone(440, 0.1, { v: 0.1 }), chalk: () => noise(0.12, { f: 4200, v: 0.1 }),
  note: (e) => tone(NOTE[e.e], 0.6, { type: 'sine', v: 0.3 }), wrong: () => chord([220, 208], 0.25, { type: 'square', v: 0.08 }), solve: () => chord([523, 784, 1047], 0.4, { v: 0.16 }), pick: () => chord([784, 1175], 0.2, { v: 0.16 }), popb: () => { tone(700, 0.08, { to: 1200, v: 0.16 }); noise(0.05, { f: 3000 }); }, poof: () => noise(0.22, { f: 900, to: 300, v: 0.2 }),
  swap: () => { tone(200, 0.28, { to: 700, v: 0.18 }); tone(700, 0.28, { to: 200, v: 0.14 }); }, smash: () => { noise(0.45, { f: 500, to: 120, v: 0.6 }); tone(110, 0.3, { to: 45, v: 0.3 }); }, spring: () => tone(180, 0.4, { to: 1100, v: 0.24 }), thud: () => noise(0.07, { f: 220, v: 0.13 }), shoot: () => tone(760, 0.08, { to: 340, type: 'square', v: 0.05 }), bonk: () => { tone(190, 0.18, { to: 80, type: 'square', v: 0.16 }); noise(0.12, { f: 600, v: 0.3 }); }, boom: () => { noise(0.7, { f: 400, to: 70, v: 0.8 }); tone(90, 0.5, { to: 35, v: 0.4 }); },
  spit: () => tone(140, 0.16, { to: 320, type: 'sawtooth', v: 0.12 }), inhale: () => noise(1.6, { f: 200, to: 1500, v: 0.3, q: 2 }), stun: () => chord([700, 500, 350, 200], 0.2, { type: 'square', v: 0.08 }, 0.1), roar: () => { noise(1, { f: 140, to: 500, v: 0.7 }); tone(70, 1, { to: 120, type: 'sawtooth', v: 0.25 }); }, tug: (e) => tone(e.i ? 260 : 330, 0.12, { to: 180, v: 0.2 }), unplug: () => { tone(900, 0.6, { to: 40, type: 'sawtooth', v: 0.2 }); noise(0.3, { f: 1500 }); }, icewarn: () => tone(1400, 0.18, { type: 'sine', v: 0.08 }), pass: () => tone(500, 0.15, { to: 900, type: 'square', v: 0.09 }), blown: () => noise(0.12, { f: 900, v: 0.06 }), emote: (e) => chord([[660, 880], [523, 784], [600, 500], [440, 660]][(e.e || 1) - 1], 0.14, { type: 'sine', v: 0.2 }), heart: () => tone(988, 0.2, { type: 'sine', v: 0.05 }), ready: () => tone(660, 0.12, { v: 0.15 }), ui: () => tone(520, 0.07, { to: 700, v: 0.12 }),
};
const lastAt = {};
export function play(e) { if (!ac || muted || !FX[e.k]) return; const t = ac.currentTime; if (t - (lastAt[e.k] || 0) < 0.04) return; lastAt[e.k] = t; FX[e.k](e); }

// Tunes: scale degrees over a bass line, a little different every bar.
const S = { maj: [0, 2, 4, 7, 9], min: [0, 3, 5, 7, 10], lyd: [0, 2, 4, 6, 9] };
const TUNES = [
  { bpm: 104, root: 60, sc: 'maj', bass: [0, 0, 5, 7], mel: '0.2.4.2.3...1.2.' }, { bpm: 116, root: 62, sc: 'maj', bass: [0, 9, 5, 7], mel: '0.012.4.3.2.1...' }, { bpm: 98, root: 65, sc: 'lyd', bass: [0, 2, 0, 7], mel: '4...2...3.2.0...' }, { bpm: 82, root: 57, sc: 'min', bass: [0, 0, 8, 7], mel: '0...3...2.....1.' },
  { bpm: 128, root: 64, sc: 'maj', bass: [0, 5, 9, 7], mel: '0.2.4.4.3.2.4.2.' }, { bpm: 108, root: 60, sc: 'maj', bass: [0, 5, 0, 7], mel: '0..2..4.3..2..1.' }, { bpm: 138, root: 57, sc: 'min', bass: [0, 0, 3, 7], mel: '0.0.3.0.4.3.2.1.' }, { bpm: 88, root: 60, sc: 'maj', bass: [0, 9, 5, 7], mel: '4...3.2.4.....2.' },
];
export function setTune(n) { if (n === tune) return; tune = n; beat = 0; if (ac) next = ac.currentTime + 0.3; }
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
function schedule() {
  if (tune < 0 || muted || !ac || ac.state !== 'running' || document.hidden) { if (ac) next = Math.max(next, ac.currentTime + 0.1); return; }
  const u = TUNES[tune], st = 30 / u.bpm; if (next < ac.currentTime) next = ac.currentTime + 0.05;
  while (next < ac.currentTime + 0.3) {
    const at = next - ac.currentTime, bar = Math.floor(beat / 16), i = beat % 16, b = u.bass[bar % 4], ch = u.mel[(i + (bar % 8 > 3 ? 4 : 0)) % 16];
    if (i % 8 === 0) tone(hz(u.root - 24 + b), st * 5, { type: 'triangle', v: 0.34, at, out: music }); if (i % 8 === 4) for (const k of [0, 4, 7]) tone(hz(u.root - 12 + b + k), 0.18, { type: 'sine', v: 0.11, at, out: music });
    if (ch !== '.' && !(bar % 4 === 3 && i > 9)) { const d = (+ch + (bar % 2 ? 1 : 0)) % 5; tone(hz(u.root + S[u.sc][d] + (bar % 4 === 2 ? 12 : 0)), 0.32, { type: 'triangle', v: 0.17, at, out: music }); }
    if (i % 4 === 2) noise(0.03, { f: 6000, v: 0.05, at, out: music }); beat++; next += st;
  }
}
