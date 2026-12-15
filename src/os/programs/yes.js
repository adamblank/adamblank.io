// yes: says the same thing over and over until Ctrl+C. The screen pours with
// it; nothing is kept but the last screenful, so it never fills memory.

export function createYes(word = 'y', { onQuit } = {}) {
  let api, start = null, lines = 0, rows = 8, done = false;
  const text = word.slice(0, 200) || 'y';

  function stop() {
    if (done) return;
    done = true;
    api.quit();
    onQuit?.(Math.min(lines, rows - 1));
  }

  const yes = {
    name: 'yes',
    animating: true,
    busy: true,
    start(a) { api = a; rows = api.size()[1]; },
    key(ev) {
      const k = ev.key.toLowerCase();
      if ((ev.ctrl && (k === 'c' || k === 'd' || k === 'z')) || k === 'q' || k === 'escape') stop();
      return true;
    },
    tick(t) {
      if (done) return;
      if (start === null || t < start) start = t;
      // It fills the screen in a blink, then keeps going (the count is what scrolls).
      lines = Math.floor((t - start) * 240) + 1;
      api.invalidate();
    },
    render(g) {
      rows = g.rows;
      // Like a terminal: it fills from the top, then scrolls (identical lines, so it just pours).
      const n = Math.min(lines, g.rows - 1);
      for (let y = 0; y < n; y++) g.put(0, y, text.slice(0, g.cols), '2');
      return { x: 0, y: n, on: lines % 3 !== 0 };
    },
    get lines() { return lines; },
  };
  return yes;
}
