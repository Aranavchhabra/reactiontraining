// Live-race relay. It passes each player's name and progress to the others in
// the same room, and keeps nothing once the room is empty.
import http from 'node:http';
import { WebSocketServer } from 'ws';

const MAX_PLAYERS = 8;
const MAX_ROOMS = 2000;
const MAX_PRESENCE = 1000; // characters of JSON per player
const MAX_PER_SECOND = 40;
const rooms = new Map();
let nextId = 1;

const server = http.createServer((_, res) => res.end('ok'));
const wss = new WebSocketServer({ server, maxPayload: 2048 });
const send = (ws, msg) => ws.readyState === 1 && ws.send(JSON.stringify(msg));

function broadcast(code) {
  const room = rooms.get(code);
  if (!room) return;
  const peers = [...room].map((ws) => ({ peer: ws.id, presence: ws.presence }));
  for (const ws of room) send(ws, { t: 'peers', me: ws.id, peers });
}

wss.on('connection', (ws) => {
  ws.id = String(nextId++);
  ws.presence = {};
  ws.alive = true;
  ws.budget = MAX_PER_SECOND;
  ws.on('pong', () => (ws.alive = true));
  ws.on('error', () => {});
  ws.on('message', (data) => {
    if (--ws.budget < 0) return ws.terminate();
    let msg;
    try { msg = JSON.parse(data); } catch { return; }
    if (msg?.t === 'join' && !ws.room && /^rt-[a-z]{4}$/.test(msg.room)) {
      const room = rooms.get(msg.room) ?? new Set();
      if (room.size >= MAX_PLAYERS || (!room.size && rooms.size >= MAX_ROOMS)) return send(ws, { t: 'full' });
      ws.room = msg.room;
      rooms.set(msg.room, room.add(ws));
      broadcast(ws.room);
    } else if (msg?.t === 'presence' && ws.room && msg.p && typeof msg.p === 'object') {
      const merged = { ...ws.presence, ...msg.p };
      if (JSON.stringify(merged).length > MAX_PRESENCE) return;
      ws.presence = merged;
      broadcast(ws.room);
    }
  });
  ws.on('close', () => {
    const room = rooms.get(ws.room);
    if (!room) return;
    room.delete(ws);
    room.size ? broadcast(ws.room) : rooms.delete(ws.room);
  });
});

setInterval(() => wss.clients.forEach((ws) => (ws.budget = MAX_PER_SECOND)), 1000);
setInterval(() => wss.clients.forEach((ws) => {
  if (!ws.alive) return ws.terminate();
  ws.alive = false;
  ws.ping();
}), 30000);

server.listen(process.env.PORT || 8787);
