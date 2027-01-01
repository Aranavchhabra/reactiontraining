// Online race rooms over Supabase Realtime. Each phone announces its player's
// name and progress to the room every few seconds and whenever they change.
// Nothing is stored: a player who goes quiet drops out of everyone's list.
window.rtOnline = (live) => ({
  async join(code) {
    const MAX = 8, EVERY = 4000, GONE = 14000, GIVE_UP = 45000;
    const topic = 'realtime:' + code;
    const me = [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, '0')).join('');
    const mine = {}, others = new Map();
    let ws, ref = 0, onChange, onEnd, closed = false, joined = false, acked = true, downSince = 0, retry, queued;
    let lastTick = Date.now();

    const send = (event, payload, to = topic) => {
      if (ws?.readyState === 1) ws.send(JSON.stringify({ topic: to, event, payload, ref: String(++ref), join_ref: '1' }));
    };
    const say = (kind) => joined && send('broadcast', { type: 'broadcast', event: kind, payload: { id: me, p: mine } });
    const list = () => [
      { peer: me, kind: 'viewer', presence: mine, sameTab: true },
      ...[...others].map(([peer, o]) => ({ peer, kind: 'viewer', presence: o.p, sameTab: false })),
    ];
    const changed = (ids) => onChange?.({ peers: list().filter((p) => ids.includes(p.peer)) });

    function heard(kind, m) {
      if (!m || typeof m.id !== 'string' || m.id.length > 32 || m.id === me) return;
      if (kind === 'bye') return void (others.delete(m.id) && changed([]));
      if (!m.p || typeof m.p !== 'object' || (!others.has(m.id) && others.size >= MAX + 4)) return;
      const before = others.get(m.id);
      others.set(m.id, { p: m.p, at: Date.now() });
      if (kind === 'hi') setTimeout(() => say('state'), Math.random() * 250);
      if (JSON.stringify(before?.p) !== JSON.stringify(m.p)) changed([m.id]);
    }

    function connect(ok, fail) {
      joined = false; acked = true;
      const s = (ws = new WebSocket(`${live.url}?apikey=${encodeURIComponent(live.key)}&vsn=1.0.0`));
      const timer = setTimeout(() => lost(), 12000);
      let over = false;
      const lost = () => {
        if (over) return;
        over = true; clearTimeout(timer);
        s.onclose = s.onerror = s.onmessage = null; s.close();
        if (s !== ws) return;
        joined = false;
        if (fail) return fail(new Error('offline'));
        if (!closed) again();
      };
      s.lost = lost;
      s.onopen = () => send('phx_join', { config: { broadcast: { ack: false, self: false }, presence: { enabled: false }, private: false } });
      s.onclose = s.onerror = lost;
      s.onmessage = (e) => {
        let m; try { m = JSON.parse(e.data); } catch { return; }
        if (m.topic === 'phoenix') return void (acked = true);
        if (m.topic !== topic) return;
        if (m.event === 'broadcast') return heard(m.payload?.event, m.payload?.payload);
        if (m.event === 'phx_error' || m.event === 'phx_close') return lost();
        if (m.event === 'phx_reply' && !joined) {
          if (m.payload?.status !== 'ok') return lost();
          clearTimeout(timer); joined = true; downSince = 0; fail = null;
          say('hi'); ok?.();
        }
      };
    }
    // A dropped connection (a tunnel, a switch from wifi to mobile data) heals by itself.
    function again() {
      downSince ||= Date.now();
      if (Date.now() - downSince > GIVE_UP) { stop(); return onEnd?.(); }
      clearTimeout(retry); retry = setTimeout(() => connect(), 1500);
    }
    function tick() {
      const now = Date.now();
      // Phones freeze pages in the background. After a freeze, give everyone time to be heard again.
      if (now - lastTick > EVERY * 2) { for (const o of others.values()) o.at = now; say('hi'); } else say('state');
      lastTick = now;
      if (!joined) { for (const o of others.values()) o.at = now; return; }
      let left = false;
      for (const [id, o] of others) if (now - o.at > GONE) { others.delete(id); left = true; }
      if (left) changed([]);
    }
    function beat() {
      if (!joined) return;
      if (!acked) return ws.lost();
      acked = false; send('heartbeat', {}, 'phoenix');
    }
    const wake = () => { if (!document.hidden) { tick(); beat(); } };
    const bye = () => say('bye');
    function stop() {
      bye(); closed = true; clearInterval(t1); clearInterval(t2); clearTimeout(retry); clearTimeout(queued);
      removeEventListener('pagehide', bye); document.removeEventListener('visibilitychange', wake);
      if (ws) { ws.onclose = ws.onerror = ws.onmessage = null; ws.close(); }
    }

    await new Promise(connect);
    const t1 = setInterval(tick, EVERY), t2 = setInterval(beat, 15000);
    addEventListener('pagehide', bye); document.addEventListener('visibilitychange', wake);
    await new Promise((r) => setTimeout(r, 1300)); // let the others answer
    if (others.size >= MAX) { stop(); throw new Error('full'); }
    return {
      peers: list,
      onPeers(f, g) { onChange = f; onEnd = g; },
      async presence(p) {
        Object.assign(mine, p);
        // At most about four updates a second; the last one always goes out.
        queued ??= setTimeout(() => { queued = null; say('state'); }, 250);
      },
      async leave() { stop(); },
    };
  },
});
