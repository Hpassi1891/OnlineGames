// Two phones in real browsers. Usage: node test/e2e.mjs relay|peer ui|reload|<chapter> [shots dir]
// The parts are independent, so they can run side by side.
// Needs Playwright (and, for "peer", the `peer` package) installed somewhere Node can find it.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { createServer } from '../server.js';
import { play } from './bots.js';
import { ALL } from './solutions.js';
import { DELAY } from '../js/net/session.js';

const req = createRequire(process.env.E2E_MODULES || import.meta.url);
const { chromium, devices } = req('playwright');
const mode = process.argv[2] || 'relay', part = process.argv[3] || 'ui', shots = process.argv[4], brokerPort = 9200 + (process.pid % 500);
const srv = createServer({ relay: mode === 'relay' }); await new Promise((r) => srv.listen(0, r));
const base = `http://localhost:${srv.address().port}/`;
let broker, q = '';
if (mode === 'peer') { const { PeerServer } = req('peer'); broker = PeerServer({ host: '127.0.0.1', port: brokerPort, path: '/' }); q = 'peerport=' + brokerPort; }

const browser = await chromium.launch({ args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] });
const open = async (name, dev) => { const c = await browser.newContext({ ...devices[dev] }); const p = await c.newPage(); p.on('pageerror', (e) => { console.error(name, e.message); process.exitCode = 1; }); return p; };
const snap = async (p, n) => { if (shots) await p.screenshot({ path: `${shots}/${mode}_${n}.png` }); };
const get = (p, f) => p.evaluate(f);
try {
  const a = await open('host', 'Pixel 7'), b = await open('guest', 'iPhone 13 landscape');
  await a.goto(base + '?' + q); await a.waitForTimeout(400); await snap(a, '1home');
  await a.tap('#make'); const code = await a.textContent('#codeBig'); assert.match(code, /^[A-Z]{5}$/); await a.waitForTimeout(300); await snap(a, '2wait');
  await b.goto(`${base}?room=${code}&${q}`);
  await a.waitForSelector('#room:not([hidden])', { timeout: 20000 }); await b.waitForSelector('#room:not([hidden])', { timeout: 20000 });
  await b.tap('.sock.dot'); await a.waitForFunction(() => document.querySelector('.sock.stripe').classList.contains('mine')); // guest asks to be Dot
  await snap(a, '3roomP'); await snap(b, '3roomL');
  await a.tap('.sock.dot'); await b.waitForFunction(() => document.querySelector('.sock.stripe').classList.contains('mine'));
  await a.tap('#list [data-ch="1"]'); await a.tap('#start');
  await b.waitForSelector('#stage:not([hidden])', { timeout: 10000 }); await a.waitForTimeout(1500); await snap(a, '4titleP'); await snap(b, '4titleL');
  if (part === 'ui') {
  // hold the stick to the right on the upright phone (which is drawn sideways)
  await a.waitForFunction(() => window.__odd.ses.f > 60);
  const x0 = await get(a, () => window.__odd.ses.st.p[0].x), cdp = await a.context().newCDPSession(a), vh = a.viewportSize();
  const L = (x, y) => ({ x: vh.width - y, y: x }); // game coordinates to screen, turned a quarter
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [L(110, 260)] }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [L(165, 260)] });
  await a.waitForTimeout(700); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await a.waitForTimeout(400);
  const xa = await get(a, () => window.__odd.ses.st.p[0].x), xb = await get(b, () => window.__odd.ses.st.p[0].x);
  assert.ok(xa > x0 + 60, `stick did nothing: ${x0} -> ${xa}`); assert.equal(xa, xb); console.log('touch stick moves Dot on both phones');
  const jb = await b.locator('#jump').boundingBox(); await b.touchscreen.tap(jb.x + 40, jb.y + 40); await b.waitForTimeout(40);
  await a.waitForTimeout(200); await b.tap('#smile'); await b.tap('#says [data-e="2"]'); await a.waitForFunction(() => window.__odd.ses.st.p[1].em === 2); console.log('emotes arrive');
  }

  // play whole chapters over the real connection with recorded inputs
  if (+part) {
    const ch = +part;
    await get(a, () => window.__odd.ses && document.getElementById('menu').click()); await a.tap('#quit'); await a.waitForSelector('#room:not([hidden])'); await b.waitForSelector('#room:not([hidden])');
    const tape = play(ch, ALL[ch], { idle: DELAY, seed: 7 }).inputs;
    await a.tap(`#list [data-ch="${ch}"]`);
    for (const [p, i] of [[a, 0], [b, 1]]) await p.evaluate(([t, D]) => { const o = window.__odd; o.pads.read = () => t[(o.ses.f || 0) + D] || 0; }, [tape.map((t) => t[i]), DELAY]);
    await get(a, () => { const r = crypto.getRandomValues.bind(crypto); crypto.getRandomValues = (u) => { if (u instanceof Uint32Array) { u[0] = 15; return u; } return r(u); }; }); // seed 7
    await a.tap('#start'); await b.waitForSelector('#stage:not([hidden])');
    await a.waitForFunction(() => window.__odd.ses.st.win > 0, null, { timeout: 240000 }); await b.waitForFunction(() => window.__odd.ses.st.win > 0);
    const r = await get(a, () => ({ rb: window.__odd.ses.rollbacks, d: window.__odd.ses.desyncs || 0, rtt: Math.round(window.__odd.ses.rtt) })); assert.equal(r.d, 0);
    console.log(`chapter ${ch} finished online`, JSON.stringify(r)); await a.waitForTimeout(900); await snap(a, `5win${ch}`); await snap(b, `5winL${ch}`);
  }
  if (part === 'reload') {
  // the guest's browser reloads mid-game and drops straight back in
  const cp = await get(a, () => window.__odd.ses.st.ch); await b.reload(); await b.waitForSelector('#stage:not([hidden])', { timeout: 30000 });
  await b.waitForFunction(() => window.__odd.ses.f > 60, null, { timeout: 15000 }); assert.equal(await get(b, () => window.__odd.ses.st.ch), cp); console.log('guest reload resumes');
  await a.reload(); await a.waitForSelector('#stage:not([hidden])', { timeout: 40000 }); await a.waitForFunction(() => window.__odd.ses.f > 60, null, { timeout: 15000 }); console.log('host reload resumes');
  const c = await open('third', 'Pixel 7'); let said = ''; c.on('dialog', (d) => { said = d.message(); d.accept(); }); await c.goto(`${base}?room=${code}&${q}`); await c.waitForSelector('#home:not([hidden])', { timeout: 20000 }); assert.match(said, /two players/); console.log('a third player is turned away');
  }
  console.log('OK', mode, part);
} finally { await browser.close(); srv.close(); srv.closeAllConnections?.(); process.exit(process.exitCode || 0); }
