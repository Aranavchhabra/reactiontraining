// One half of a race between two separate machines, over the real server.
// ROLE=android plays in Chrome's engine, ROLE=iphone in Safari's. Both need the same ROOM (five letters).
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { bot } from './bot.mjs';
const pw = createRequire(import.meta.url)('playwright');
const iphone = process.env.ROLE === 'iphone', me = iphone ? 'Indore' : 'Delhi', them = iphone ? 'Delhi' : 'Indore';
const root = path.resolve(import.meta.dirname, '../web');
const types = { '.html': 'text/html', '.js': 'text/javascript' };
const srv = http.createServer((q, r) => { const f = path.join(root, q.url === '/' ? 'index.html' : q.url); if (!fs.existsSync(f)) return r.writeHead(404).end(); r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }).end(fs.readFileSync(f)); }).listen(0);
const browser = await (iphone ? pw.webkit : pw.chromium).launch();
const page = await (await browser.newContext(pw.devices[iphone ? 'iPhone 14' : 'Pixel 7'])).newPage();
page.on('pageerror', (e) => { console.log('page error:', e.message); process.exitCode = 1; });
await page.goto(`http://localhost:${srv.address().port}/`);
await page.evaluate((n) => localStorage.setItem('rt-nick', JSON.stringify(n)), me);
await page.goto('about:blank'); await page.goto(`http://localhost:${srv.address().port}/#join-${process.env.ROOM}`);
await page.evaluate(bot);
await page.waitForSelector('#lobby:not([hidden])', { timeout: 30000 }); console.log(me, 'joined room', process.env.ROOM);
await page.waitForFunction((n) => document.getElementById('people').textContent.includes(n), them, { timeout: 300000 }); console.log('sees', them);
await page.waitForTimeout(3000);
if (await page.locator('#hostBox').isVisible()) { await page.selectOption('#rd', 'aim'); await page.click('#go'); console.log('started the race'); }
await page.waitForSelector('#field.scr >> text=wins', { timeout: 60000 });
const rows = await page.$$eval('#field .ppl li', (l) => l.map((i) => [...i.children].map((c) => c.textContent).join(' ')));
console.log(rows.join('\n'));
if (rows.length !== 2 || !rows.every((r) => / ms$/.test(r))) process.exitCode = 1;
await page.waitForTimeout(5000); // let the other machine read its board
await browser.close(); srv.close();
