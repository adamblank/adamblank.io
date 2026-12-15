// matrix: digital rain, in amber. Each column has a falling drop: a bright
// head, a trail that dims behind it, characters that flicker as it passes.
// Fixed steps, so it falls at the same pace at any frame rate. Any key stops it.

const CHARS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ@#$%&*+=<>?/\\|{}[]~^:;!'.split('');
const STEP = 1 / 20;           // seconds per simulation step

export function createMatrix(rand = Math.random) {
  let api, last = null, acc = 0, W = 0, H = 0, drops = [], cells = [];
  const ch = () => CHARS[Math.floor(rand() * CHARS.length)];

  function drop(fresh) {
    return { y: fresh ? -Math.floor(rand() * H * 1.5) : -Math.floor(rand() * 6), speed: 0.35 + rand() * 0.75, len: 5 + Math.floor(rand() * Math.max(4, H * 0.7)), acc: 0 };
  }
  function fit(cols, rows) {
    if (cols === W && rows === H) return;
    W = cols; H = rows;
    drops = Array.from({ length: W }, () => drop(true));
    cells = Array.from({ length: W * H }, ch);
  }
  function step() {
    for (let x = 0; x < W; x++) {
      const d = drops[x];
      d.acc += d.speed;
      while (d.acc >= 1) {
        d.acc -= 1; d.y++;
        if (d.y >= 0 && d.y < H) cells[d.y * W + x] = ch();
      }
      if (d.y - d.len > H) drops[x] = drop(false);
    }
    for (let i = 0; i < 3; i++) cells[Math.floor(rand() * cells.length)] = ch();   // a little flicker
  }

  const matrix = {
    name: 'matrix',
    animating: true,
    busy: true,
    start(a) { api = a; },
    key() { api.quit(); return true; },
    tick(t) {
      const [c, r] = api.size();
      fit(c, r);
      if (last === null || t < last) last = t;
      acc += Math.min(0.25, t - last);
      last = t;
      let moved = false;
      while (acc >= STEP) { acc -= STEP; step(); moved = true; }
      if (moved) api.invalidate();
    },
    render(g) {
      fit(g.cols, g.rows);
      for (let x = 0; x < W; x++) {
        const d = drops[x];
        for (let k = 0; k < d.len; k++) {
          const y = d.y - k;
          if (y < 0 || y >= H) continue;
          g.put(x, y, cells[y * W + x], k === 0 ? '3' : k < d.len * 0.45 ? '2' : '1');
        }
      }
      return null;
    },
  };
  return matrix;
}
