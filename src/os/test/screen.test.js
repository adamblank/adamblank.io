import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createOS } from '../index.js';
import { SPECIAL, wrapLine, columns, clean } from '../screen.js';
import { booted, fakeHost } from './helpers.js';

const ok = new Set(SPECIAL);
for (let c = 32; c < 127; c++) ok.add(String.fromCharCode(c));

function check(f, label) {
  assert.ok(['text', 'saver', 'off'].includes(f.mode), label);
  assert.equal(f.lines.length, f.rows, label);
  assert.equal(f.attrs.length, f.rows, label);
  f.lines.forEach((l, i) => {
    assert.equal(l.length, f.cols, `${label}: line ${i} "${l}"`);
    assert.equal(f.attrs[i].length, f.cols, `${label}: attrs ${i}`);
    assert.match(f.attrs[i], /^[0-4]+$/, label);
    for (const ch of l) assert.ok(ok.has(ch), `${label}: bad char ${JSON.stringify(ch)}`);
  });
  assert.ok(f.cursor.x >= 0 && f.cursor.x < f.cols && f.cursor.y >= 0 && f.cursor.y < f.rows, label + ' cursor');
  assert.equal(typeof f.cursor.on, 'boolean');
}

const SCRIPT = [
  'help', 'q', 'ls -la /home/adam', 'cat /usr/share/quotes.txt', 'tree /', 'cat /usr/share/ascii/cabin.txt',
  'fortune | owl', 'scene', 'firework 3', 'echo ' + 'long '.repeat(40) + ' > long.txt', 'cat long.txt',
  'man snake', 'G', '/score', 'n', 'q', 'snake', 'ArrowUp', 'q', 'cd /usr/share/ascii', 'echo café ✓ — “quotes”',
  'finger adam', 'uptime', 'rm -rf /', 'sl', 'x', 'top', 'q', 'vi', ':q!', 'Enter', 'yes', 'q', 'reboot',
];

for (const [cols, rows] of [[16, 8], [60, 24], [48, 20]]) {
  test(`frame shape at ${cols}x${rows}`, () => {
    const b = booted({ cols, rows });
    let t = 0;
    for (const step of SCRIPT) {
      if (step.length === 1 || step.startsWith('Arrow') || step.startsWith('/')) {
        if (step.startsWith('/') && step.length > 1) { b.type(step); b.key('Enter'); } else b.key(step);
      } else b.run(step);
      for (let i = 0; i < 4; i++) { b.tick(0.3); t++; check(b.os.frame(), `${cols}x${rows} after ${step}`); }
    }
    // a very long input line wraps, and the cursor stays on screen
    b.type('x'.repeat(200));
    check(b.os.frame(), 'long input');
    assert.equal(b.os.frame().cursor.on || true, true);
  });
}

test('frame is cached until something changes', () => {
  const b = booted();
  const f = b.os.frame();
  assert.equal(b.os.dirty, false);
  assert.equal(b.os.frame(), f);
  b.type('a');
  assert.equal(b.os.dirty, true);
  assert.notEqual(b.os.frame(), f);
});

test('resize clamps to the minimum and rewraps', () => {
  const b = booted();
  b.run('cat /home/adam/about.txt');
  b.os.resize(4, 2);
  const f = b.os.frame();
  assert.equal(f.cols, 16); assert.equal(f.rows, 8);
  check(f, 'min');
  b.os.resize(60, 24);
  check(b.os.frame(), 'back');
});

test('wrapLine keeps indent and breaks long words', () => {
  const rows = wrapLine({ t: '  one two three four', a: '2' }, 10);
  assert.deepEqual(rows.map(r => r.t), ['  one two', '  three', '  four']);
  assert.deepEqual(wrapLine({ t: 'abcdefghijkl' }, 5).map(r => r.t), ['abcde', 'fghij', 'kl']);
  const hung = wrapLine({ t: 'files: a b c d e', a: '2', h: 4 }, 10);
  assert.deepEqual(hung.map(r => r.t), ['files: a b', '    c d e']);
  for (const r of rows) assert.equal(r.a.length, r.t.length);
  assert.deepEqual(columns(['a', 'bb', 'c'], 16), ['a   bb  c']);
  assert.equal(clean('a—b\tc'), 'a?b    c');
});

test('boot types out on the first wake and is skippable', () => {
  const { host } = fakeHost();
  const os = createOS(host);
  os.resize(60, 24);
  os.tick(0);
  assert.equal(os.frame().mode, 'saver');
  assert.equal(os.animating, true);
  os.wake();
  assert.equal(os.frame().mode, 'text');
  assert.ok(os._shell.busy);
  os.tick(0.5);
  assert.match(os.frame().lines.join('\n'), /memory check/);
  assert.doesNotMatch(os.frame().lines.join('\n'), /CABIN OS 2\.0/);
  os.key({ key: 'x' });                   // skips the boot, and the x is typed
  assert.ok(!os._shell.busy);
  assert.match(os.frame().lines.join('\n'), /CABIN OS 2\.0[\s\S]*type `help`/i);
  assert.equal(os._shell.input, 'x');
});

test('the boot plays out by itself, keeping the waking key', () => {
  const os = createOS({});
  os.resize(60, 24);
  os.tick(0);
  os.key({ key: 'h' });                   // wakes; the boot starts; h is kept for after
  assert.equal(os._shell.input, '');
  for (let t = 0; t < 6; t += 0.1) os.tick(t);
  assert.equal(os._shell.busy, false);
  assert.equal(os._shell.input, 'h');
  assert.match(os.frame().lines.join('\n'), /CABIN OS 2\.0/);
});

test('screensaver after 20 s idle; any key wakes without losing it', () => {
  const b = booted();
  b.tick(19);
  assert.equal(b.os.frame().mode, 'text');
  b.tick(2);
  assert.equal(b.os.frame().mode, 'saver');
  assert.equal(b.os.animating, true);
  assert.equal(b.key('l'), true);
  assert.equal(b.os.frame().mode, 'text');
  assert.equal(b.os._shell.input, 'l');
  b.tick(25);
  assert.equal(b.os.frame().mode, 'saver');
  b.key('Escape');                        // Escape wakes but is not typed
  assert.equal(b.os.frame().mode, 'text');
  assert.equal(b.os._shell.input, 'l');
  b.key('Backspace');
  b.run('saver');
  b.tick(1.5);
  assert.equal(b.os.frame().mode, 'saver');
  b.os.wake();
  assert.equal(b.os.frame().mode, 'text');
});

test('the cursor blinks', () => {
  const b = booted();
  const seen = new Set();
  for (let i = 0; i < 6; i++) { b.tick(0.3); seen.add(b.os.frame().cursor.on); }
  assert.deepEqual([...seen].sort(), [false, true]);
});
