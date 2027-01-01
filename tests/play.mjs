// Plays every mode in a real browser. Run: node tests/play.mjs [solo|local|live] (needs the playwright and ws packages).
// The live part talks to a stand-in server here; tests/two-devices.mjs uses the real one.
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { bot } from './bot.mjs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = path.resolve(import.meta.dirname, '..');
let liveUrl = '';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => {
  const f = q.url.split('?')[0] === '/' ? '/index.html' : q.url.split('?')[0];
  if (f === '/config.js') { r.setHeader('content-type', types['.js']); return r.end(liveUrl && `window.RT_LIVE={url:'${liveUrl}',key:'k'};window.RT_WEB_URL='${base}'`); }
  try { const b = fs.readFileSync(path.join(root, 'web', f)); r.setHeader('content-type', types[path.extname(f)] || 'text/plain'); r.end(b); } catch { r.statusCode = 404; r.end(); }
}).listen(0);
const base = `http://localhost:${srv.address().port}/`;
const browser = await chromium.launch();
const errors = [];
const open = async () => { const c = await browser.newContext({ viewport: { width: 390, height: 800 }, hasTouch: true }); const p = await c.newPage(); p.on('pageerror', (e) => errors.push(e.message)); await p.goto(base); return p; };
const check = (ok, name) => { console.log(ok ? 'ok  ' : 'FAIL', name); if (!ok) process.exitCode = 1; };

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
// Stand-in for Supabase Realtime: joins, broadcasts and heartbeats only.
const { WebSocketServer } = require('ws');
const serve = (port) => { const w = new WebSocketServer({ port }); w.on('connection', (c) => c.on('message', (d) => {
  const m = JSON.parse(d), reply = () => c.send(JSON.stringify({ topic: m.topic, event: 'phx_reply', payload: { status: 'ok', response: {} }, ref: m.ref }));
  if (m.event === 'phx_join') { c.topic = m.topic; reply(); } else if (m.event === 'heartbeat') reply();
  else if (m.event === 'broadcast') for (const o of w.clients) if (o !== c && o.topic === m.topic) o.send(JSON.stringify({ topic: m.topic, event: 'broadcast', payload: m.payload, ref: null }));
})); return w; };
let server = serve(8799); liveUrl = 'ws://localhost:8799';
const a = await open(), b = await open(), c = await open();
for (const [x, n] of [[a, 'Asha'], [b, 'Ben'], [c, 'Cy']]) { await x.goto(base + '#friends'); await x.reload(); if (x !== c) await x.evaluate(bot); await x.fill('#nick', n); } // Cy never taps, then quits
await a.click('#mk'); await a.waitForSelector('#lobby:not([hidden])'); const code = await a.textContent('#rc');
await b.fill('#code', code.toLowerCase()); await b.click('#jn'); await b.waitForSelector('#lobby:not([hidden])');
await c.goto('about:blank'); await c.goto(`${base}#join-${code}`); await c.waitForSelector('#lobby:not([hidden])'); check(true, 'an invite link joins the room');
const count = (x, n) => x.waitForFunction((n) => document.querySelectorAll('#people li').length === n, n, { timeout: 25000 });
await Promise.all([a, b, c].map((x) => count(x, 3)));
check(await b.locator('#hostBox').isHidden() && await a.locator('#hostBox').isVisible(), 'only the first player can start');
await a.selectOption('#rd', 'aim'); await a.click('#go');
await c.waitForSelector('.dot', { timeout: 9000 }); await c.click('#quit');
for (const x of [a, b]) await x.waitForSelector('#field.scr >> text=wins', { timeout: 30000 });
const names = (x) => x.$$eval('#field .ppl li', (l) => l.map((i) => i.textContent.replace(' (you)', '')).join('|'));
const [na, nb] = [await names(a), await names(b)]; check(na === nb && na.includes('Cyleft'), `same ranking on every phone: ${na}`);
const late = await open(); await late.goto(base + '#friends'); await late.evaluate(bot); await late.fill('#nick', 'Dev'); await late.fill('#code', code); await late.click('#jn'); await late.waitForSelector('#lobby:not([hidden])'); await late.waitForTimeout(600);
check(await late.locator('#stage').isHidden() && await late.locator('#hostBox').isHidden(), 'a late joiner waits in the room and does not take over');
await a.click('#m1'); await b.click('#m0'); await c.click('#lv'); await count(a, 3); check(true, 'leaving takes a player off the list');
for (const w of server.clients) w.terminate(); server.close(); await a.waitForTimeout(1000); server = serve(8799);
await b.waitForTimeout(4000); await a.click('#go'); await b.waitForSelector('#field.scr >> text=wins', { timeout: 40000 }); check(true, 'a dropped connection heals and the next race runs');
await b.click('#m0'); await b.click('#lv');
check((await b.textContent('#pals')).includes('Asha'), 'friends are remembered: ' + await b.textContent('#pals'));
await b.click('#pals button'); await b.waitForSelector('#lobby:not([hidden])'); check(await b.textContent('#rc') === code, 'one tap goes back to the same room');
server.close(); for (const w of server.clients) w.terminate();
}
check(!errors.length, 'no page errors ' + errors.join('; '));
await browser.close(); srv.close();
