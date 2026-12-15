import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createLess } from '../programs/less.js';
import { createSnake } from '../programs/snake.js';
import { Grid } from '../screen.js';
import { booted, fakeStorage } from './helpers.js';

function run(p, cols = 40, rows = 10) {
  const g = new Grid(cols, rows);
  const st = { quit: false, cols, rows };
  p.start({ quit: () => { st.quit = true; }, invalidate() {}, size: () => [st.cols, st.rows] });
  const draw = () => { g.clear(); p.render(g); return g.frame(); };
  draw();
  const key = (k, m = {}) => { p.key({ key: k, ...m }); return draw(); };
  return { st, draw, key, g };
}

test('less: scrolling, paging, top/bottom, search and quit', () => {
  const lines = Array.from({ length: 50 }, (_, i) => `line ${i}`);
  lines[37] = 'here is the needle';
  const p = createLess(lines, 'test');
  const { st, key, draw } = run(p);
  assert.equal(p.top, 0);
  key('ArrowDown'); assert.equal(p.top, 1);
  key('ArrowUp'); key('ArrowUp'); assert.equal(p.top, 0);
  key(' '); assert.equal(p.top, 8);
  key('b'); assert.equal(p.top, 0);
  key('PageDown'); assert.equal(p.top, 8);
  key('G'); assert.equal(p.top, 41);
  assert.match(draw().lines[9], /\(END\)/);
  key('g'); assert.equal(p.top, 0);
  key('/');
  for (const ch of 'NEEDLE') key(ch);
  assert.match(draw().lines[9], /\/NEEDLE/);
  const f = key('Enter');
  assert.equal(p.top, 37);
  assert.match(f.attrs[0], /4{6}/);           // the match is highlighted
  key('g'); key('n'); assert.equal(p.top, 37);
  key('/'); for (const ch of 'nothing') key(ch); key('Enter');
  assert.match(draw().lines[9], /not found/);
  assert.equal(st.quit, false);
  key('q');
  assert.equal(st.quit, true);
});

test('less from the shell, and Ctrl+C quits', () => {
  const b = booted();
  b.run('cat /usr/share/quotes.txt | less');
  assert.equal(b.os._program.name, 'less');
  b.key('c', { ctrl: true });
  assert.equal(b.os._program, null);
  b.run('less /usr/share/quotes.txt');
  b.key('Escape');
  assert.equal(b.os._program, null);
});

test('snake moves, turns, grows on food and dies on its tail', () => {
  const storage = fakeStorage();
  const s = createSnake(storage, () => 0);
  const { key, st } = run(s, 40, 12);
  assert.deepEqual(s.size, [40, 22]);
  assert.equal(s.state, 'ready');
  const [hx, hy] = s.body[0];
  key('ArrowUp');
  assert.equal(s.state, 'play');
  s.step();
  assert.deepEqual(s.body[0], [hx, hy - 1]);
  assert.equal(s.body.length, 4);
  key('ArrowDown');                           // can't reverse into yourself
  s.step();
  assert.deepEqual(s.body[0], [hx, hy - 2]);
  key('d');                                   // WASD too
  s.setFood(hx + 1, hy - 2);
  s.step();
  assert.equal(s.score, 1);
  assert.equal(s.body.length, 5);
  // wrap around the right edge
  for (let i = 0; i < 40; i++) s.step();
  assert.equal(s.state, 'play');
  // a tight loop bites the tail
  for (let i = 0; i < 6; i++) { s.setFood(0, 0); }
  for (const [k] of [['s'], ['a'], ['w']]) { key(k); s.step(); }
  // length 5 can bite itself in a 2x2 turn
  assert.equal(s.state, 'over');
  assert.equal(s.best, 1);
  assert.equal(storage.get('cabinos.snake.best'), '1');
  key(' ');
  assert.equal(s.state, 'ready');
  key('q');
  assert.equal(st.quit, true);
});

test('snake ticks off time and pauses', () => {
  const s = createSnake(null, () => 0.5);
  const { key } = run(s, 40, 12);
  key('ArrowRight');
  const x0 = s.body[0][0];
  s.tick(10); s.tick(10.5);
  assert.ok(s.body[0][0] !== x0);
  key('p');
  assert.equal(s.state, 'paused');
  const x1 = s.body[0][0];
  s.tick(11); s.tick(12);
  assert.equal(s.body[0][0], x1);
  key('p');
  assert.equal(s.state, 'play');
});

test('snake asks you to sit down on a tiny screen', () => {
  const b = booted({ cols: 16, rows: 8 });
  b.run('snake');
  assert.equal(b.os._program.name, 'snake');
  assert.match(b.screen(), /sit down to play/);
  b.key('ArrowUp');
  assert.equal(b.os._program.state, 'ready');
  b.os.resize(48, 20);
  b.key('ArrowUp');
  assert.equal(b.os._program.state, 'play');
  assert.match(b.screen(), /score 0/);
  b.tick(25);
  assert.equal(b.os.frame().mode, 'text');    // no screensaver mid-game
  b.key('q');
  assert.equal(b.os._program, null);
});
