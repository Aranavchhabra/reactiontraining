// Plays every mode in a real browser. Run: node tests/play.mjs [solo|local|live] (needs Playwright and live-server's packages).
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(import.meta.dirname, '..');
let liveUrl = '';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => {
  const f = q.url.split('?')[0] === '/' ? '/index.html' : q.url.split('?')[0];
  if (f === '/config.js') { r.setHeader('content-type', types['.js']); return r.end(`window.RT_LIVE_URL='${liveUrl}'`); }
  try { const b = fs.readFileSync(path.join(root, 'web', f)); r.setHeader('content-type', types[path.extname(f)] || 'text/plain'); r.end(b); } catch { r.statusCode = 404; r.end(); }
}).listen(0);
const base = `http://localhost:${srv.address().port}/`;
const browser = await chromium.launch();
const errors = [];
const open = async () => { const c = await browser.newContext({ viewport: { width: 390, height: 800 }, hasTouch: true }); const p = await c.newPage(); p.on('pageerror', (e) => errors.push(e.message)); await p.goto(base); return p; };
const check = (ok, name) => { console.log(ok ? 'ok  ' : 'FAIL', name); if (!ok) process.exitCode = 1; };

// A player that reads the screen and answers correctly.
const bot = () => {
  const ev = (el) => el?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
  const F = document.getElementById('field'); let beeped = false, last = null;
  const start = OscillatorNode.prototype.start;
  OscillatorNode.prototype.start = function (...a) { if (this.frequency.value === 880) beeped = true; return start.apply(this, a); };
  setInterval(() => {
    if (document.getElementById('stage').hidden || F.classList.contains('scr')) return;
    const t = document.getElementById('ttl').textContent, txt = F.textContent;
    const q = (s) => F.querySelector(s), all = (s) => [...F.querySelectorAll(s)];
    if (q('.dot')) return ev(q('.dot'));
    if (q('#nx')) return ev(all('.nums button').find((b) => b.dataset.v === q('#nx').textContent));
    if (q('.grid.odd')) return ev(q('[data-v="1"]'));
    if (q('.shape')) return q('.shape.stop') ? 0 : ev(F);
    if (q('.track')) { const l = parseFloat(q('.track i').style.left), u = parseFloat(q('.track u').style.left); if (u >= l - 2 && u < 99) ev(F); return; }
    if (q('.lamps')) { const on = all('.on').length; if (on === 5) last = 'lit'; else if (on === 0 && last === 'lit') { last = null; ev(F); } return; }
    if (q('#tc') || F.classList.contains('go')) return ev(F);
    if (beeped && F.classList.contains('ok')) { beeped = false; return ev(F); }
    if (q('.ans')) {
      let yes; const m = txt.match(/(\d+) ([×+]) (\d+) = (\d+)/);
      if (m) yes = (m[2] === '+' ? +m[1] + +m[3] : m[1] * m[3]) === +m[4];
      else if (q('.num')) yes = { Red: 'rgb(230, 122, 102)', Yellow: 'rgb(236, 200, 95)', Blue: 'rgb(120, 178, 230)', Green: 'rgb(134, 194, 112)' }[q('.num').textContent] === getComputedStyle(q('.num')).color;
      else yes = all('svg')[2].style.transform === 'scaleX(1)';
      return ev(q(`[data-v="${+yes}"]`));
    }
  }, 15);
};

const only = process.argv[2], want = (n) => !only || only === n;
if (want('solo')) {
const p = await open(); await p.evaluate(bot);
check(await p.locator('#live').isHidden(), 'live race is hidden with no server');
for (const id of await p.$$eval('.sq', (a) => a.map((x) => x.dataset.d))) {
  await p.click(`[data-d=${id}]`); await p.click('#m0');
  await p.waitForSelector('#field.scr:has(#m1)', { timeout: 60000 });
  const r = await p.evaluate(() => { const a = JSON.parse(localStorage.getItem('rt-runs')); return [a.at(-1), document.querySelectorAll('#pips .no').length]; });
  check(r[0].d === id && Number.isFinite(r[0].v) && (r[1] === 0 || id === 'line'), `${id}: ${r[0].v}, ${r[1]} misses`);
  await p.click('#m1');
}
check(await p.evaluate(() => rtBack() === false && (location.hash = 'progress')) === 'progress', 'back closes the app from Train');
await p.waitForTimeout(100);
check(await p.evaluate(() => rtBack()), 'back returns to Train'); await p.waitForTimeout(100);
check(await p.locator('#v-train').isVisible(), 'Train is showing');
await p.click('[data-d=light]'); check(await p.evaluate(() => rtBack() && document.getElementById('stage').hidden), 'back leaves a drill');

}
if (want('local')) {
const f = await open(); await f.goto(base + '#friends'); await f.click('[data-u=light]');
await f.evaluate(() => setInterval(() => { const h = document.querySelector('.half.go[data-p="1"]'); h?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); }, 15));
await f.waitForSelector('#m1', { timeout: 60000 }); check((await f.textContent('#field')).includes('5 to 0'), 'face off reaches five'); await f.click('#m1');
await f.selectOption('#pd', 'taps'); await f.click('#pGo'); await f.evaluate(bot);
await f.click('#m0'); await f.waitForSelector('text=Standings', { timeout: 20000 }); await f.click('#m0'); await f.waitForSelector('text=you’re up'); await f.click('#m0');
await f.waitForSelector('text=wins', { timeout: 20000 }); check(true, 'pass the phone finds a winner');

}
if (want('live')) {
liveUrl = 'ws://localhost:8799';
const relay = spawn('node', ['index.js'], { cwd: path.join(root, 'live-server'), env: { ...process.env, PORT: '8799' }, stdio: 'inherit' });
await new Promise((r) => setTimeout(r, 800));
const a = await open(), b = await open(), c = await open();
for (const [x, n] of [[a, 'Asha'], [b, 'Ben'], [c, 'Cy']]) { await x.goto(base + '#friends'); await x.reload(); if (x !== c) await x.evaluate(bot); // Cy never taps, then quits
  await x.fill('#nick', n); }
await a.click('#mk'); await a.waitForSelector('#lobby:not([hidden])'); const code = await a.textContent('#rc');
for (const x of [b, c]) { await x.fill('#code', code); await x.click('#jn'); await x.waitForSelector('#lobby:not([hidden])'); }
await a.waitForFunction(() => document.querySelectorAll('#people li').length === 3);
check(await b.locator('#hostBox').isHidden(), 'only the host can start'); await a.waitForTimeout(2600);
await a.selectOption('#rd', 'aim'); await a.click('#go');
await a.waitForTimeout(3200); await c.click('#quit');
for (const x of [a, b]) await x.waitForSelector('#field.scr >> text=wins', { timeout: 30000 });
const names = (x) => x.$$eval('#field .ppl li', (l) => l.map((i) => i.textContent.replace(' (you)', '')).join('|'));
const [na, nb] = [await names(a), await names(b)]; check(na === nb && na.includes('left'), `same ranking on both phones: ${na}`);
relay.kill(); await b.waitForFunction(() => document.getElementById('netMsg').textContent.includes('ended')); check(true, 'losing the server returns players to the join form');
}
check(!errors.length, 'no page errors ' + errors.join('; '));
await browser.close(); srv.close();
