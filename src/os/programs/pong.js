// pong: the first video game, on the CRT. Like snake, the board uses
// half-block characters, so each text cell holds two board rows and the
// pixels come out roughly square. One player against a beatable CPU, or two
// on one keyboard. First to 7. Fixed steps, so it plays the same at any
// frame rate.

import { wrapLine } from '../screen.js';

const MIN_COLS = 20, MIN_ROWS = 8;     // small enough for the standing console
const STEP = 1 / 120;            // seconds per physics step
const WIN = 7;
const SERVE = 0.9;               // seconds between a point and the next serve

export function createPong({ players = 1, rand = Math.random } = {}) {
  let api, W = 0, H = 0, ph = 4;
  let left, right, ball, speed, score, state = 'ready', wait = 0, last = null, acc = 0, winner = '', aim = 0;
  const two = () => players === 2;

  function reset() {
    left = { y: H / 2, to: H / 2 }; right = { y: H / 2, to: H / 2 };
    score = [0, 0];
    serve(rand() < 0.5 ? -1 : 1);
  }
  function serve(dir) {
    speed = Math.max(12, W / 2.4);
    const a = (rand() - 0.5) * 0.9;
    ball = { x: W / 2, y: H / 2 + (rand() - 0.5) * H * 0.3, vx: dir * speed * Math.cos(a), vy: speed * Math.sin(a) };
    wait = SERVE;
    aim = (rand() - 0.5) * ph * 1.4;
  }
  function fit(cols, rows) {
    const w = cols, h = (rows - 1) * 2;
    if (w === W && h === H) return;
    const first = !W, ky = W ? h / H : 1, kx = W ? w / W : 1;
    W = w; H = h;
    ph = Math.max(3, Math.round(H / 5));
    if (first || !ball) { reset(); return; }
    for (const p of [left, right]) { p.y *= ky; p.to *= ky; }
    ball.x *= kx; ball.y *= ky;
  }

  const clampP = y => Math.max(ph / 2, Math.min(H - ph / 2, y));

  function move(p, dir) { p.to = clampP(p.to + dir * Math.max(2, H / 9)); }

  // One fixed step of play.
  function step(dt) {
    // Paddles glide to where the keys sent them; the CPU chases the ball, but not too fast.
    const pv = H * 2.2;
    for (const p of [left, right]) {
      if (p === right && !two()) {
        const coming = ball.vx > 0;
        p.to = clampP(coming ? ball.y + aim : H / 2);
        const cpu = H * (coming ? 0.95 : 0.4);
        p.y += Math.max(-cpu * dt, Math.min(cpu * dt, p.to - p.y));
      } else p.y += Math.max(-pv * dt, Math.min(pv * dt, p.to - p.y));
    }
    if (wait > 0) { wait -= dt; return; }
    ball.x += ball.vx * dt; ball.y += ball.vy * dt;
    if (ball.y < 0) { ball.y = -ball.y; ball.vy = Math.abs(ball.vy); }
    if (ball.y > H - 0.01) { ball.y = 2 * (H - 0.01) - ball.y; ball.vy = -Math.abs(ball.vy); }
    // The paddles sit in columns 1 and W-2.
    const hit = (p, x, dir) => {
      if ((dir < 0 && ball.vx < 0 && ball.x <= x + 1 && ball.x > x - 0.5) || (dir > 0 && ball.vx > 0 && ball.x >= x && ball.x < x + 1.5)) {
        const off = (ball.y - p.y) / (ph / 2 + 0.6);
        if (Math.abs(off) > 1) return;
        speed = Math.min(W * 1.4, speed * 1.06);
        const a = off * 1.0;                       // up to about 57 degrees off the paddle's edge
        ball.vx = -dir * speed * Math.cos(a); ball.vy = speed * Math.sin(a);
        ball.x = dir < 0 ? x + 1 : x - 0.01;
        aim = (rand() - 0.5) * ph * 1.4;          // where the CPU will try to meet it next
      }
    };
    hit(left, 1, -1); hit(right, W - 2, 1);
    if (ball.x < -1 || ball.x > W + 1) {
      const side = ball.x < 0 ? 1 : 0;
      score[side]++;
      if (score[side] >= WIN) { state = 'over'; winner = side ? (two() ? 'right player wins!' : 'the cpu wins.') : (two() ? 'left player wins!' : 'you win!'); return; }
      serve(side ? -1 : 1);                        // towards whoever just lost the point
    }
  }

  const pong = {
    name: 'pong',
    get animating() { return state === 'play'; },
    get busy() { return state === 'play'; },
    start(a) { api = a; },
    key(ev) {
      const k = ev.key.length === 1 ? ev.key.toLowerCase() : ev.key;
      if (k === 'q' || k === 'Escape' || (ev.ctrl && k === 'c')) { api.quit(); return true; }
      const [c, r] = api.size();
      if (c < MIN_COLS || r < MIN_ROWS) return true;
      fit(c, r);
      if (state === 'ready' && (k === '1' || k === '2')) { players = Number(k); api.invalidate(); return true; }
      if (state === 'over') {
        if (k === ' ' || k === 'Enter') { reset(); state = 'ready'; }
        api.invalidate();
        return true;
      }
      if (k === 'p' || (k === ' ' && state !== 'ready')) {
        if (state === 'play') state = 'paused'; else if (state === 'paused') { state = 'play'; last = null; }
        api.invalidate();
        return true;
      }
      const up = k === 'ArrowUp' || k === 'w', down = k === 'ArrowDown' || k === 's';
      if (state === 'ready' && (up || down || k === ' ' || k === 'Enter')) { state = 'play'; last = null; }
      if (state !== 'play') return true;
      if (up || down) {
        const p = two() && (k === 'ArrowUp' || k === 'ArrowDown') ? right : left;
        move(p, up ? -1 : 1);
      }
      api.invalidate();
      return true;
    },
    tick(t) {
      if (state !== 'play') { last = t; return; }
      const [c, r] = api.size();
      if (c < MIN_COLS || r < MIN_ROWS) { state = 'paused'; api.invalidate(); return; }
      fit(c, r);
      if (last === null || t < last) last = t;
      acc += Math.min(0.25, t - last);
      last = t;
      while (acc >= STEP && state === 'play') { acc -= STEP; step(STEP); }
      api.invalidate();
    },
    render(g) {
      if (g.cols < MIN_COLS || g.rows < MIN_ROWS) {
        const msg = ['pong', '', ...wrapLine({ t: 'sit down to play (click the screen)' }, g.cols).map(r => r.t), '', 'q to quit'];
        const y0 = Math.max(0, Math.floor((g.rows - msg.length) / 2));
        msg.forEach((m, i) => g.put(Math.max(0, Math.floor((g.cols - m.length) / 2)), y0 + i, m, i === 0 ? '3' : '2'));
        return null;
      }
      fit(g.cols, g.rows);
      const names = two() ? ['left', 'right'] : ['you', 'cpu'];
      const status = ` pong   ${names[0]} ${score[0]} : ${score[1]} ${names[1]}`;
      const hint = state === 'play' && status.length + 17 <= g.cols ? 'p pause  q quit ' : '';
      g.bar(0, status + ' '.repeat(Math.max(1, g.cols - status.length - hint.length)) + hint, '4');
      const cells = new Uint8Array(W * H);          // 1 net, 2 paddle, 3 ball
      const mid = Math.floor(W / 2);
      for (let y = 0; y < H; y++) if (y % 4 < 2) cells[y * W + mid] = 1;
      for (const [p, x] of [[left, 1], [right, W - 2]]) {
        const top = Math.round(p.y - ph / 2);
        for (let y = top; y < top + ph; y++) if (y >= 0 && y < H) cells[y * W + x] = 2;
      }
      if (wait <= 0 || Math.floor(wait * 6) % 2 === 0) {
        const bx = Math.floor(ball.x), by = Math.floor(ball.y);
        if (bx >= 0 && bx < W && by >= 0 && by < H) cells[by * W + bx] = 3;
      }
      for (let cy = 0; cy < g.rows - 1; cy++) {
        for (let x = 0; x < W; x++) {
          const top = cells[2 * cy * W + x], bot = cells[(2 * cy + 1) * W + x];
          if (!top && !bot) continue;
          const ch = top && bot ? '█' : top ? '▀' : '▄';
          const v = Math.max(top, bot);
          g.put(x, cy + 1, ch, v === 1 ? '1' : v === 3 ? '3' : '2');
        }
      }
      const center = (lines) => {
        const y0 = 1 + Math.floor((g.rows - 1 - lines.length) / 2);
        lines.forEach((m, i) => g.put(Math.max(0, Math.floor((g.cols - m.length - 2) / 2)), y0 + i, ` ${m} `, i ? '2' : '4'));
      };
      if (state === 'ready') {
        center(two()
          ? ['pong: two players', 'left: w / s', 'right: up / down', `first to ${WIN}`, '1: play the cpu', 'space to serve']
          : ['pong', 'up/down or w/s', `first to ${WIN}, vs the cpu`, '2: two players', 'space to serve']);
      } else if (state === 'paused') center(['paused', 'p to carry on']);
      else if (state === 'over') center([winner, `${score[0]} : ${score[1]}`, 'space: again', 'q quits']);
      return null;
    },
    // For tests.
    get state() { return state; },
    get score() { return score; },
    get ball() { return ball; },
    get paddles() { return [left, right]; },
    get size() { return [W, H, ph]; },
    get players() { return players; },
    step,
    serveNow() { wait = 0; },
  };
  return pong;
}
