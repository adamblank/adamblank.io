// The easter eggs: classic Unix jokes, scene-aware commands, things on the
// screen, and the secrets.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { booted } from './helpers.js';

const text = b => b.os._shell.scrollback.map(l => l.t).join('\n');

test('sl: a locomotive crosses the screen, sends the train, any key skips', () => {
  const b = booted({ cols: 40, rows: 16 });
  b.run('sl');
  assert.equal(b.os._program.name, 'sl');
  assert.ok(b.calls.some(c => c[0] === 'train'));
  assert.ok(b.os.animating);
  b.tick(0.1); b.tick(1);
  assert.match(b.screen(), /\|/);
  for (let i = 0; i < 100 && b.os._program; i++) b.tick(0.1);
  assert.equal(b.os._program, null);          // it leaves by itself
  b.run('sl');
  b.key('x');
  assert.equal(b.os._program, null);
  assert.equal(b.run('sl | cat'), 'choo choo.');
  b.os.resize(16, 8); b.run('sl'); b.tick(0.5); b.os.frame(); b.key('q');
});

test('vi: only :q! (and friends) get out; Escape just reminds you', () => {
  const b = booted();
  b.run('vi notes.txt');
  const p = b.os._program;
  assert.equal(p.name, 'vi');
  assert.match(b.screen(), /"notes\.txt" \[New File\]/);
  assert.equal(b.key('Escape'), true);
  assert.equal(b.os._program, p);
  assert.match(b.screen(), /you're in vim now\. we're all in vim now\./);
  b.type('i'); assert.equal(p.mode, 'insert'); b.type('hello'); assert.match(b.screen(), /^hello/);
  b.key('Escape'); b.key('c', { ctrl: true });
  assert.match(b.screen(), /:qa!/);
  b.type(':wat'); b.key('Enter');
  assert.match(b.screen(), /Not an editor command: wat/);
  b.type(':q!'); b.key('Enter');
  assert.equal(b.os._program, null);
  for (const out of [':q', ':wq', ':x']) { b.run('vim'); b.type(out); b.key('Enter'); assert.equal(b.os._program, null, out); }
  b.run('vi'); b.type('ZZ'); assert.equal(b.os._program, null);
  assert.match(b.run('vi | cat'), /not to a terminal/);
});

test('emacs: a quip, then the vi trap', () => {
  const b = booted();
  b.run('emacs');
  assert.equal(b.os._program.name, 'vi');
  b.type(':q'); b.key('Enter');
  assert.match(text(b), /emacs is a great operating system\. it just lacks a good editor\./);
});

test('yes: pours until Ctrl+C; piped, it stops by itself', () => {
  const b = booted({ cols: 30, rows: 10 });
  b.run('yes coffee');
  assert.equal(b.os._program.name, 'yes');
  b.tick(0.01); b.tick(0.2);
  assert.match(b.screen(), /coffee +\ncoffee/);
  b.key('c', { ctrl: true });
  assert.equal(b.os._program, null);
  assert.match(text(b), /coffee\n\^C$/);
  assert.equal(b.run('yes | wc -l'), '100');
  assert.equal(b.run('yes no | head -2'), 'no\nno');
});

test('cat /dev/random: gibberish with the odd word; /dev/null is empty', () => {
  const b = booted();
  const out = b.run('cat /dev/random');
  assert.equal(out.split('\n').length, 12);
  assert.equal(b.run('cat /dev/null'), '');
  assert.equal(b.run('echo gone > /dev/null'), '');
});

test('make love, whoami, finger', () => {
  const b = booted();
  assert.equal(b.run('make love'), "make: *** No rule to make target 'love'.  Not war?");
  assert.match(b.run('make war'), /Make love instead/);
  assert.equal(b.run('whoami'), 'visitor\n(a visitor. welcome.)');
  assert.equal(b.run('whoami | cat'), 'visitor');
  assert.match(b.run('finger adam'), /github\.com\/adamblank/);
  assert.match(b.run('hello'), /hi there/);
});
