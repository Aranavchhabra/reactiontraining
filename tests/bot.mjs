// A player that reads the screen and answers correctly.
export const bot = () => {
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
