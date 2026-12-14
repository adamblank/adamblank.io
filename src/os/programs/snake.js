// snake: the classic. The board uses half-block characters, so each text
// cell holds two square-ish board cells stacked (top '▀', bottom '▄', both '█').
// The edges wrap around; biting your own tail ends the game.

import { wrapLine } from '../screen.js';

const MIN_COLS = 20, MIN_ROWS = 10;
const BEST_KEY = 'cabinos.snake.best';
const DIRS = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
};

export function createSnake(storage, rand = Math.random) {
  let api, W = 0, H = 0;
  let body, dir, queue, food, score, speed, acc, last = null, state = 'ready';
  let best = parseInt(storage?.get(BEST_KEY) || '0', 10) || 0;
  let newBest = false;

  function reset() {
    const cx = Math.floor(W / 2), cy = Math.floor(H * 0.75);
    body = [];
    for (let i = 0; i < 4; i++) body.push([(cx - i + W) % W, cy]);
    dir = [1, 0]; queue = []; score = 0; speed = 7; acc = 0; newBest = false;
    placeFood();
  }

  function placeFood() {
    const taken = new Set(body.map(([x, y]) => y * W + x));
    for (let i = 0; i < 200; i++) {
      const x = Math.floor(rand() * W), y = Math.floor(rand() * H);
      if (!taken.has(y * W + x)) { food = [x, y]; return; }
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!taken.has(y * W + x)) { food = [x, y]; return; }
    food = null;
  }

  function step() {
    if (queue.length) dir = queue.shift();
    const [hx, hy] = body[0];
    const head = [(hx + dir[0] + W) % W, (hy + dir[1] + H) % H];
    const eats = food && head[0] === food[0] && head[1] === food[1];
    const checkLen = eats ? body.length : body.length - 1;   // the tail moves away unless we grow
    for (let i = 0; i < checkLen; i++) {
      if (body[i][0] === head[0] && body[i][1] === head[1]) { die(); return; }
    }
    body.unshift(head);
    if (eats) {
      score++;
      speed = Math.min(16, speed + 0.35);
      placeFood();
    } else body.pop();
  }

  function die() {
    state = 'over';
    if (score > best) { best = score; newBest = true; try { storage?.set(BEST_KEY, String(best)); } catch { /* ignore */ } }
  }

  // Fit the board to the screen; a resize mid-game keeps the snake on the board.
  function fit(cols, rows) {
    const w = cols, h = (rows - 1) * 2;
    if (w === W && h === H) return;
    const first = !W;
    W = w; H = h;
    if (first || !body) { reset(); return; }
    body = body.map(([x, y]) => [x % W, y % H]);
    if (food) food = [food[0] % W, food[1] % H];
  }

  const snake = {
    name: 'snake',
    get animating() { return state === 'play'; },
    get busy() { return state === 'play'; },
    start(a) { api = a; },
    key(ev) {
      const k = ev.key.length === 1 ? ev.key.toLowerCase() : ev.key;
      if (k === 'q' || k === 'Escape' || (ev.ctrl && k === 'c')) { api.quit(); return true; }
      const [c, r] = api.size();
      if (c < MIN_COLS || r < MIN_ROWS) return true;
      fit(c, r);
      if (state === 'over') {
        if (k === ' ' || k === 'Enter' || DIRS[k]) { reset(); state = 'ready'; }
        api.invalidate();
        return true;
      }
      if (k === 'p' || (k === ' ' && state !== 'ready')) {
        if (state === 'play') state = 'paused'; else if (state === 'paused') { state = 'play'; last = null; }
        api.invalidate();
        return true;
      }
      const d = DIRS[k];
      if (d) {
        if (state !== 'play') { state = 'play'; last = null; }
        const prev = queue.length ? queue[queue.length - 1] : dir;
        if (d[0] !== -prev[0] || d[1] !== -prev[1]) {
          if ((d[0] !== prev[0] || d[1] !== prev[1]) && queue.length < 3) queue.push(d);
        }
        api.invalidate();
      }
      return true;
    },
    tick(t) {
      if (state !== 'play') { last = t; return; }
      const [c, r] = api.size();
      if (c < MIN_COLS || r < MIN_ROWS) { state = 'paused'; api.invalidate(); return; }
      fit(c, r);
      if (last === null) last = t;
      acc += Math.min(0.25, Math.max(0, t - last));
      last = t;
      const every = 1 / speed;
      let moved = false;
      while (acc >= every && state === 'play') { acc -= every; step(); moved = true; }
      if (moved) api.invalidate();
    },
    render(g) {
      if (g.cols < MIN_COLS || g.rows < MIN_ROWS) {
        const msg = ['snake', '', ...wrapLine({ t: 'sit down to play (click the screen)' }, g.cols).map(r => r.t), '', 'q to quit'];
        const y0 = Math.max(0, Math.floor((g.rows - msg.length) / 2));
        msg.forEach((m, i) => g.put(Math.max(0, Math.floor((g.cols - m.length) / 2)), y0 + i, m, i === 0 ? '3' : '2'));
        return null;
      }
      fit(g.cols, g.rows);
      const status = ` snake   score ${score}   best ${best}`;
      const hint = state === 'play' ? 'p pause  q quit ' : '';
      g.bar(0, status + ' '.repeat(Math.max(1, g.cols - status.length - hint.length)) + hint, '4');
      const cells = new Uint8Array(W * H);          // 1 body, 2 head, 3 food
      body.forEach(([x, y], i) => { cells[y * W + x] = i ? 1 : 2; });
      if (food) cells[food[1] * W + food[0]] = 3;
      for (let cy = 0; cy < g.rows - 1; cy++) {
        for (let x = 0; x < W; x++) {
          const top = cells[2 * cy * W + x], bot = cells[(2 * cy + 1) * W + x];
          if (!top && !bot) continue;
          const ch = top && bot ? '█' : top ? '▀' : '▄';
          g.put(x, cy + 1, ch, top >= 2 || bot >= 2 ? '3' : '2');
        }
      }
      const center = (lines) => {
        const y0 = 1 + Math.floor((g.rows - 1 - lines.length) / 2);
        lines.forEach((m, i) => g.put(Math.max(0, Math.floor((g.cols - m.length - 2) / 2)), y0 + i, ` ${m} `, i ? '2' : '4'));
      };
      if (state === 'ready') center(['snake', 'arrows/wasd to go', 'eat, grow, survive', 'q quits']);
      else if (state === 'paused') center(['paused', 'p to carry on']);
      else if (state === 'over') center(['game over', `score ${score}` + (newBest ? '  new best!' : `  best ${best}`), 'space: again', 'q quits']);
      return null;
    },
    // For tests.
    get state() { return state; },
    get body() { return body; },
    get score() { return score; },
    get best() { return best; },
    get size() { return [W, H]; },
    setFood(x, y) { food = [x, y]; },
    step,
  };
  return snake;
}
