import { Link, newCode, cleanCode } from './net/link.js';
import { Session } from './net/session.js';
import { initState, step, getLevel, ORDER, cloneState } from './sim/sim.js';
import { STORY, VERSUS } from './sim/levels/index.js';
import { PH } from './sim/levels/vacuum.js';
import { pilotOf } from './sim/levels/plane.js';
import { Renderer } from './view/render.js';
import { THEMES } from './view/themes.js';
import { drawSock, INK } from './view/sock.js';
import { Controls } from './view/controls.js';
import * as sound from './view/sound.js';

const $ = (id) => document.getElementById(id);
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem('oddpair.' + k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('oddpair.' + k, JSON.stringify(v)); } catch { /* private mode */ } } };
const NAMES = ['Dot', 'Stripe'];
const VERSION = 2;

let link = null, host = false, ses = null, solo = null, me = 0;
let hostRole = 0, chapter = store.get('next', 1), mates = false, inGame = false, syncTimer = 0;

// ------------------------------------------------------------- lobby
function show(id) { for (const p of ['home', 'wait', 'room']) $(p).hidden = p !== id; $('lobby').hidden = !id; $('stage').hidden = !!id; inGame = !id; if (id) { sound.setTune(-1); document.title = 'Odd Pair: a two-phone adventure'; } }
const finePointer = matchMedia('(pointer: fine)').matches;
$('solo').hidden = !finePointer;

function openRoom(code, asHost) {
  host = asHost; mates = false; link?.close();
  const url = new URL(location.href); url.searchParams.set('room', code); history.replaceState(null, '', url);
  try { sessionStorage.setItem('oddpair.role', asHost ? code : ''); } catch { /* fine */ }
  $('codeBig').textContent = code; $('waitTitle').textContent = asHost ? 'Invite your other sock' : 'Finding your other sock';
  $('waitText').textContent = asHost ? 'Send the link, or read out the code. The game starts when they arrive.' : 'Connecting...'; $('share').hidden = !asHost;
  show('wait');
  link = new Link(code, asHost, {
    status: (t) => { if (inGame) $('wait2').firstChild.textContent = t; else if (!$('wait').hidden) $('waitText').textContent = t; else $('roomText').textContent = t; },
    peer: onPeer, msg: onMsg,
    taken: () => { if (asHost) return openRoom(newCode(), true); leave(); alert('That room already has two players.'); },
  });
}
function onPeer(on) {
  mates = on;
  if (!on) { if (!inGame) show('wait'); return paintRoom(); }
  if (!host) link.send({ t: 'hi', v: VERSION, game: ses ? { s: surest(), hr: 1 - me } : null });
}
function leave() { link?.close(); link = null; ses = null; mates = false; const u = new URL(location.href); u.searchParams.delete('room'); history.replaceState(null, '', u); show('home'); }

function onMsg(m) {
  if (m.t === 'i') { if (ses) { ses.receive(m); if (m.e === ses.epoch) syncTimer = 0; } return; }
  if (m.t === 'hi' && host) {
    if (m.v !== VERSION) { $('waitText').textContent = 'You two have different versions. Reload both phones.'; return; }
    if (ses) resync();
    else if (m.game && ORDER.includes(m.game.s?.ch)) { hostRole = m.game.hr ? 1 : 0; begin(m.game.s); } // we reloaded; the partner kept the game
    else { show('room'); tellRoom(); }
  } else if (m.t === 'room' && !host) { hostRole = m.hr ? 1 : 0; chapter = ORDER.includes(m.ch) ? m.ch : 1; ses = null; show('room'); paintRoom(); }
  else if (m.t === 'sync' && !host) { if (ses?.epoch === m.e || !ORDER.includes(m.s?.ch)) return; hostRole = m.hr ? 1 : 0; enter(m.s, m.e); }
  else if (m.t === 'ask' && host && !inGame) { if (m.swap) hostRole = 1 - hostRole; if (ORDER.includes(m.ch)) chapter = m.ch; tellRoom(); }
  else if (m.t === 'go' && host && !inGame) begin(initState(chapter, seed()));
  else if (m.t === 'quit' && host) backToRoom();
}
const seed = () => crypto.getRandomValues(new Uint32Array(1))[0] >>> 1;
function tellRoom() { link?.send({ t: 'room', hr: hostRole, ch: chapter }); paintRoom(); }
function backToRoom() { if (!host) return link?.send({ t: 'quit' }); ses = null; if (mates) { show('room'); tellRoom(); } else { show('wait'); $('waitText').textContent = 'Waiting for your partner to come back.'; } }

const myRole = () => (host ? hostRole : 1 - hostRole);
const KIND = { 1: 'Work as a team', 2: 'Pins and yarn', 3: 'You are magnets', 4: 'Lantern and secrets', 5: 'Pilot and gunner', 6: 'Big and tiny', 7: 'The big fight', 11: 'Versus', 12: 'Versus', 13: 'Versus' };
function paintRoom() {
  document.querySelectorAll('.sock').forEach((b) => { const w = +b.dataset.who, mine = w === myRole(); b.classList.toggle('mine', mine); b.setAttribute('aria-pressed', mine); b.lastElementChild.textContent = solo ? '' : mine ? 'You' : 'Your partner'; });
  const list = $('list');
  if (!list.children.length) for (const c of [...STORY, ...VERSUS]) { const b = document.createElement('button'); b.dataset.ch = c; const s = document.createElement('small'); s.textContent = KIND[c]; b.append((STORY.includes(c) ? c + '. ' : '') + getLevel(c, 1).title, s); list.append(b); }
  for (const b of list.children) b.setAttribute('aria-pressed', +b.dataset.ch === chapter);
  $('roomText').textContent = solo ? 'Dot: WASD, Space to jump, F for the gadget. Stripe: arrows, Enter to jump, right Shift for the gadget.' : 'Tap a sock to swap. Call each other, talking helps a lot!';
}
$('make').onclick = () => { tap(); openRoom(newCode(), true); };
$('joinForm').onsubmit = (e) => { e.preventDefault(); tap(); const c = cleanCode($('code').value); if (c.length === 5) openRoom(c, false); else { $('code').focus(); $('code').setCustomValidity('Codes have 5 letters'); $('code').reportValidity(); $('code').setCustomValidity(''); } };
$('leave1').onclick = leave; $('leave2').onclick = () => { if (solo) { solo = null; show('home'); } else leave(); };
$('share').onclick = async () => {
  tap(); const u = new URL(location.href), text = 'Come and be my other sock. Open this on your phone:'; u.search = '?room=' + link.code;
  if (navigator.share) { try { await navigator.share({ title: 'Odd Pair', text, url: u.href }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(u.href); $('waitText').textContent = 'Link copied. Paste it to your partner.'; } catch { $('waitText').textContent = u.href; }
};
$('list').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; tap(); const c = +b.dataset.ch; if (solo) { chapter = c; paintRoom(); } else if (host) { chapter = c; tellRoom(); } else link.send({ t: 'ask', ch: c }); };
$('pick').onclick = (e) => { const b = e.target.closest('.sock'); if (!b || solo || +b.dataset.who === myRole()) return; tap(); if (host) { hostRole = 1 - hostRole; tellRoom(); } else link.send({ t: 'ask', swap: 1 }); };
$('start').onclick = () => { tap(); if (solo) startSolo(); else if (host) begin(initState(chapter, seed())); else link.send({ t: 'go' }); };
$('solo').onclick = () => { tap(); solo = {}; show('room'); paintRoom(); };
function tap() { sound.unlock(); sound.play({ k: 'ui' }); }

// ------------------------------------------------------------- game
const view = new Renderer($('view'));
const pads = new Controls($('stage'), { stick: $('stick'), knob: $('knob'), jump: $('jump'), act: $('act') });
if (finePointer) document.body.classList.add('keys');
addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') { document.body.classList.remove('keys'); sound.unlock(); } }, true);
addEventListener('keydown', () => { if (inGame) document.body.classList.add('keys'); sound.unlock(); });

function layout() {
  const w = innerWidth, h = innerHeight, turn = h > w && !document.body.classList.contains('keys'), s = $('stage'); pads.turned = turn; // phone upright: draw sideways, so rotation lock does not matter
  const W = turn ? h : w, H = turn ? w : h; s.style.width = W + 'px'; s.style.height = H + 'px'; s.style.transformOrigin = '0 0'; s.style.transform = turn ? `translateX(${w}px) rotate(90deg)` : ''; s.style.setProperty('--h', H + 'px');
  view.resize(W, H, Math.min(devicePixelRatio || 1, 2));
}
addEventListener('resize', layout); layout();

// newest state both phones agree on
const surest = () => { const f = Math.min(ses.got + 1, ses.f); ses.repair(); return cloneState(ses.saved[f % ses.saved.length] || ses.st); };
function begin(state) { enter(state, (Date.now() % 1e9) + Math.floor(Math.random() * 1000)); syncTimer = 1; sendSync(); }
function resync() { begin(surest()); }
function sendSync() { link?.send({ t: 'sync', e: ses.epoch, s: ses.start, hr: hostRole }); }
function enter(state, epoch) {
  me = myRole(); const start = cloneState(state);
  ses = new Session({ state, me, host, epoch, send: (m) => link?.send(m), onEvents, onNeedSync: resync }); ses.start = start;
  openStage();
}
function startSolo() { solo.st = initState(chapter, seed()); openStage(); }
function openStage() { show(null); pads.clear(); view.cut(); hud.reset(); $('pause').hidden = true; layout(); acc = 0; wake(); }
async function wake() { try { await navigator.wakeLock?.request('screen'); } catch { /* optional */ } }
document.addEventListener('visibilitychange', () => { if (!document.hidden && inGame) { wake(); pads.clear(); } });

function onEvents(ev) { for (const e of ev) { view.onEvent(e); sound.play(e); if (e.k === 'chapter' || e.k === 'restart') view.cut(); if (navigator.vibrate && (e.i === me && ['pop', 'gulp', 'splash'].includes(e.k))) navigator.vibrate(40); } }

let last = 0, acc = 0;
const STEP = 1000 / 60;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(now - last, 100); last = now;
  if (!inGame) return drawLine(now);
  acc += dt; let n = 0;
  if (Math.abs(acc - STEP) < 1.2) acc = STEP; // lock on to 60 Hz screens
  while (acc >= STEP && n++ < 5) {
    acc -= STEP;
    if (solo) { const ev = [], [a, b] = pads.readBoth(); step(solo.st, a, b, ev); onEvents(ev); }
    else {
      if (syncTimer && ++syncTimer % 30 === 0) sendSync(); // until the partner's first input shows up
      const i = pads.read(); ses.tick(i); if (ses.theirF - ses.f > 8) ses.tick(i);
    }
  }
  const st = solo ? solo.st : ses.st;
  view.draw(st, solo ? -1 : me); hud.update(st);
}

// ------------------------------------------------------------- words on top of the game
const ACTS = { sew: ['PIN', 'HOOK'], mag: ['MAGNET', 'MAGNET'], lamp: ['LAMP', 'MARK'], wool: ['WOOL', 'WOOL'], dash: ['DASH', 'DASH'] };
const text = (el, s) => { if (el.textContent !== s) el.textContent = s; };
const hud = {
  reset() { this.key = null; this.until = 0; this.cardKey = null; this.ch = 0; },
  hint(st, lv, i) {
    if (lv.plane) return st.x.sw && st.x.msg ? (pilotOf(st) === i ? 'SWAP! Now you steer.' : 'SWAP! Now you shoot.') : pilotOf(st) === i ? 'You STEER. Dodge the pencils. ROLL slips through trouble.' : 'You SHOOT. Aim with your stick, hold FIRE. Knots hold the curtains shut!';
    if (st.ch === 7) switch (st.x.ph) {
      case PH.INTRO: case PH.SPIT: return st.x.round ? 'Jump the brush and dodge the lint!' : 'It is spitting lint. Dodge!';
      case PH.SUCK: return i ? 'It is inhaling! Run left, and keep Dot company.' : 'It is inhaling! Throw 3 pins down the hose. Do not get eaten.';
      case PH.STUN: return i ? 'It is choking! HOOK the pink button and hang on to open the bag.' : 'Climb to the top shelf. When Stripe opens the bag, pin the fan inside!';
      case PH.PLUG: return `Grab the cord on your ${i ? 'striped' : 'dotted'} mark. Take turns to PULL!`;
      default: return '';
    }
    if (lv.goalText) return lv.goalText;
    if (lv.ending) return 'Home. Stand close together.';
    const p = st.p[i]; let s = ''; for (const z of lv.say) if (p.x + 13 >= z.x0 && p.x + 13 < z.x1) s = z.t[i];
    return s;
  },
  update(st) {
    const lv = getLevel(st.ch, st.seed), t = performance.now();
    if (this.ch !== st.ch) { this.ch = st.ch; sound.setTune(THEMES[lv.theme].tune); if (STORY.includes(st.ch)) store.set('next', st.ch); document.title = lv.title + ' | Odd Pair'; }
    // hint
    let h = this.hint(st, lv, solo ? 0 : me); if (solo) { const b = this.hint(st, lv, 1); if (b !== h) h = `Dot: ${h}\nStripe: ${b}`; }
    if (st.lt < 230 && !lv.versus) h = '';
    if (h !== this.key) { this.key = h; if (h) { $('hint').innerText = h; this.until = t + 4500 + h.length * 60; } else this.until = 0; }
    $('hint').classList.toggle('off', !(t < this.until) || !!st.win);
    // gadget button
    let a = ACTS[lv.kit]?.[me] || ''; if (lv.plane) a = pilotOf(st) === me ? 'ROLL' : 'FIRE'; if (lv.tug || (st.ch === 7 && st.x.ph === PH.PLUG)) a = 'PULL';
    $('act').hidden = !a; if (a) text($('act'), a);
    // scores
    let sc = ''; if (lv.versus && !lv.tug) sc = `<span class="d">${+st.x.s0}</span><span class="s">${+st.x.s1}</span>`; else if (lv.plane) sc = `<span class="n">${'♥'.repeat(Math.max(0, st.x.hp))}${'♡'.repeat(5 - Math.max(0, st.x.hp))}</span><span class="d">${+st.x.pop}</span>`;
    if (sc !== this.sc) { this.sc = sc; $('score').innerHTML = sc; $('score').hidden = !sc; }
    // title card and result card
    let key = '', html = '';
    if (st.win) {
      const mine = st.p[solo ? 0 : me].ready, next = getLevel(ORDER[(ORDER.indexOf(st.ch) + 1) % ORDER.length], 1), done = lv.versus ? `${NAMES[st.x.winner]} wins!` : 'Together!';
      key = `win${mine}${st.p[0].ready}${st.p[1].ready}`; html = `<h2>${done}</h2><p>${lv.versus ? 'Rematch any time from the chapter list.' : `Snags: Dot ${+st.snag[0]}, Stripe ${+st.snag[1]}`}</p><p>${solo ? 'Both press jump' : mine ? 'Waiting for your partner' : 'Press JUMP'} for ${next.title}</p>`;
    } else if (st.lt < 230 && st.cp === 0) { key = 'title' + st.ch; html = `<h2>${lv.title}</h2><p class="d">${lv.lines[0]}</p><p class="s">${lv.lines[1]}</p>`; }
    if (key !== this.cardKey) { this.cardKey = key; $('card').innerHTML = html; $('card').hidden = !key; $('card').classList.toggle('win', !!st.win); }
    // waiting for the other phone
    const w = !solo && (!mates || ses.stalled > 45); if (w && mates) text($('wait2').firstChild, `Waiting for ${NAMES[1 - me]}...`); $('wait2').hidden = !w;
  },
};
$('wait2').firstChild.textContent = 'Connection lost. Trying again.';
$('help').onclick = () => { hud.until = performance.now() + 9000; };
$('menu').onclick = () => { $('pause').hidden = false; pads.clear(); paintMute(); };
$('resume').onclick = () => { $('pause').hidden = true; };
$('redo').onclick = () => { pads.reset(); $('pause').hidden = true; };
$('quit').onclick = () => { $('pause').hidden = true; if (solo) { show('room'); paintRoom(); } else backToRoom(); };
function paintMute() { $('mute').textContent = sound.isMuted() ? 'Turn sound on' : 'Turn sound off'; }
$('mute').onclick = () => { sound.unlock(); sound.setMuted(!sound.isMuted()); paintMute(); };
$('smile').onclick = () => { const s = $('says'); s.hidden = !s.hidden; $('smile').setAttribute('aria-expanded', !s.hidden); };
$('says').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; pads.emote(+b.dataset.e); $('says').hidden = true; $('smile').setAttribute('aria-expanded', false); };
addEventListener('keydown', (e) => { if (e.code === 'Escape' && inGame) $('pause').hidden ? $('menu').click() : $('resume').click(); });

// ------------------------------------------------------------- the washing line behind the menus
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
function drawLine(now) {
  const cv = $('line'), w = cv.clientWidth, h = cv.clientHeight; if (!w) return; const d = Math.min(devicePixelRatio || 1, 2), W = Math.round(w * d), H = Math.round(h * d); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  const c = cv.getContext('2d'), t = still ? 0 : now / 1000, home = !$('home').hidden, wide = w > h; c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, w, h);
  c.fillStyle = 'rgba(255,255,255,.3)'; for (let i = 0; i < 4; i++) { const x = ((i * 0.31 * w + t * (6 + i * 2)) % (w + 260)) - 130, y = h * (0.12 + (i * 0.23) % 0.75), s = 0.7 + i * 0.16; c.beginPath(); c.arc(x - 44 * s, y, 28 * s, 0, 7); c.arc(x, y - 14 * s, 40 * s, 0, 7); c.arc(x + 48 * s, y, 30 * s, 0, 7); c.rect(x - 44 * s, y, 92 * s, 28 * s); c.fill(); }
  if ($('room').hidden === false) return;
  const y0 = h * (wide ? 0.16 : 0.09), y1 = h * (wide ? 0.1 : 0.07), sag = h * 0.07, at = (u) => { const x = u * w; return [x, y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * sag]; };
  c.strokeStyle = '#fff'; c.lineWidth = 4; c.beginPath(); for (let u = 0; u <= 1.001; u += 0.05) c.lineTo(...at(u)); c.stroke();
  const size = Math.min(wide ? h * 0.013 : h * 0.0076, w * 0.0108) * (wide ? 0.8 : 1), alone = !home && !mates;
  [[wide ? 0.14 : 0.3, 0], [wide ? 0.34 : 0.7, 1]].forEach(([u, who]) => {
    const [x, y] = at(u), sw = Math.sin(t * 1.7 + who * 1.9) * 0.09, gone = alone && who === 1 - (host ? hostRole : 1 - hostRole); c.save(); c.translate(x, y); c.rotate(sw);
    if (gone) c.globalAlpha = 0.3; drawSock(c, { who, x: 0, y: 37 * size, scale: size, face: who ? -1 : 1, blink: Math.floor(t * 1.3 + who * 2) % 5 === 0 && (t * 1.3 + who * 2) % 1 < 0.12, look: 1.2, mood: gone ? 'oh' : '' }); c.globalAlpha = 1;
    for (const q of [-7, 7]) { c.fillStyle = '#e2b14e'; c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.roundRect(q * size - 5, -13, 10, 30, 3); c.fill(); c.stroke(); } c.restore();
  });
}
document.querySelectorAll('.sock canvas').forEach((cv, i) => { const c = cv.getContext('2d'); drawSock(c, { who: i, x: 92, y: 206, scale: 5, face: 1, look: 0.4 }); });

// ------------------------------------------------------------- start
const asked = cleanCode(new URLSearchParams(location.search).get('room'));
if (asked.length === 5) { let mine = ''; try { mine = sessionStorage.getItem('oddpair.role'); } catch { /* fine */ } openRoom(asked, mine === asked); } else show('home');
requestAnimationFrame(frame);
if (location.hostname === 'localhost') window.__odd = { get ses() { return ses; }, get solo() { return solo; }, pads, view, set state(s) { if (solo) solo.st = s; }, initState, get link() { return link; } };
