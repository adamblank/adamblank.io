import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse } from '../parse.js';
import { booted, fakeHost } from './helpers.js';

test('parse: quotes, pipes, redirection, sequences, variables', () => {
  const p = parse(`echo 'a  b' "c $HOME" d\\ e | grep x > out.txt; ls && pwd`, { HOME: '/h' });
  assert.equal(p.error, null);
  assert.equal(p.pipelines.length, 3);
  assert.deepEqual(p.pipelines[0].cmds[0].map(w => w.v), ['echo', 'a  b', 'c /h', 'd e']);
  assert.deepEqual(p.pipelines[0].cmds[1].map(w => w.v), ['grep', 'x']);
  assert.deepEqual(p.pipelines[0].out, { file: 'out.txt', append: false });
  assert.equal(parse('echo x >> f').pipelines[0].out.append, true);
  assert.ok(parse('echo "open').error);
  assert.ok(parse('echo >').error);
  assert.ok(parse('| grep').error);
  assert.equal(parse('ls *.txt').pipelines[0].cmds[0][1].glob, true);
  assert.equal(parse("ls '*.txt'").pipelines[0].cmds[0][1].glob, false);
  assert.equal(parse('cd ~/x', { HOME: '/h' }).pipelines[0].cmds[0][1].v, '/h/x');
});

test('pipes and text tools', () => {
  const b = booted();
  const stanley = b.run('cat /usr/share/quotes.txt | grep -i stanley');
  assert.ok(stanley.split('\n').length >= 2);
  for (const l of stanley.split('\n')) assert.match(l, /stanley/i);
  assert.equal(b.run('cat /usr/share/quotes.txt | grep -ic stanley'), String(stanley.split('\n').length));
  assert.equal(b.run('grep -c Dwight /usr/share/quotes.txt'), b.run('cat /usr/share/quotes.txt | grep Dwight | wc -l'));
  assert.equal(b.run('cat /usr/share/quotes.txt | head -2 | wc -l'), '2');
  assert.equal(b.run('tail -n 1 /usr/share/quotes.txt'), 'Beer me. -- Andy Bernard');
  assert.equal(b.run('echo b; echo a'), 'b\na');
  b.run('echo b > x.txt; echo a >> x.txt; echo c >> x.txt');
  assert.equal(b.run('sort x.txt'), 'a\nb\nc');
  assert.equal(b.run('sort -r x.txt | head -1'), 'c');
  assert.equal(b.run('cat x.txt | grep -v b'), 'a\nc');
  assert.equal(b.run('grep -n c x.txt'), '3:c');
  assert.match(b.run('wc x.txt'), /3\s+3\s+5 x\.txt/);
  assert.match(b.run('grep'), /grep for what/);
  // grep highlights matches with the bright attribute
  b.run('grep Beets /usr/share/quotes.txt');
  const last = b.os._shell.scrollback.at(-1);
  assert.equal(last.a.slice(last.t.indexOf('Beets'), last.t.indexOf('Beets') + 5), '33333');
});

test('commands are case-insensitive; unknown ones get a gentle hint', () => {
  const b = booted();
  assert.match(b.run('WHOAMI'), /^visitor\n/);
  assert.equal(b.run('Echo Hi'), 'Hi');
  assert.equal(b.run('frobnicate'), 'cabin: frobnicate: command not found');
  assert.match(b.run('blorp'), /command not found\ntype `help`/);
  assert.match(b.run('lamb'), /did you mean `lamp`\?/);
  assert.match(b.run('readme.txt'), /try `cat readme\.txt`/);
});

test('tab completion for commands and paths', () => {
  const b = booted();
  const sh = b.os._shell;
  b.type('fort'); b.key('Tab');
  assert.equal(sh.input, 'fortune ');
  b.key('c', { ctrl: true });
  b.type('cat /usr/sh'); b.key('Tab');
  assert.equal(sh.input, 'cat /usr/share/');
  b.type('q'); b.key('Tab');
  assert.equal(sh.input, 'cat /usr/share/quotes.txt ');
  b.key('c', { ctrl: true });
  b.type('cd ~ad'); b.key('Tab');
  assert.equal(sh.input, 'cd ~ad');                  // ~user isn't completed, nothing breaks
  b.key('c', { ctrl: true });
  b.type('ls /home/adam/'); b.key('Tab');          // several: listed below
  assert.equal(sh.input, 'ls /home/adam/');
  assert.match(sh.scrollback.at(-1).t + sh.scrollback.at(-2).t, /about\.txt|projects\//);
  b.key('c', { ctrl: true });
  b.type('man sna'); b.key('Tab');
  assert.equal(sh.input, 'man snake ');
  b.key('c', { ctrl: true });
  b.type('cat /HOME/ADAM/AB'); b.key('Tab');
  assert.equal(sh.input, 'cat /HOME/ADAM/about.txt ');
  b.key('c', { ctrl: true });
  b.type('su'); b.key('Tab');                      // hidden commands don't complete
  assert.equal(sh.input, 'su');
});

test('line editing', () => {
  const b = booted();
  const sh = b.os._shell;
  b.type('echxo');
  b.key('ArrowLeft'); b.key('Backspace');
  assert.equal(sh.input, 'echo'); assert.equal(sh.cursor, 3);
  b.key('ArrowRight'); b.key('ArrowRight');
  assert.equal(sh.cursor, 4);
  b.key('Home'); b.type('x'); b.key('End'); b.type('!');
  assert.equal(sh.input, 'xecho!');
  b.key('c', { ctrl: true });
  assert.equal(sh.input, '');
  assert.match(sh.scrollback.at(-1).t, /xecho!\^C$/);
  b.run('echo one');
  b.key('l', { ctrl: true });
  assert.equal(sh.scrollback.length, 0);
  assert.equal(b.key('Escape'), false);           // left for the page (stand up)
  assert.equal(b.key('r', { meta: true }), false);
});

test('history with arrows, persisted', () => {
  const b = booted();
  const sh = b.os._shell;
  b.run('echo one'); b.run('echo two');
  b.type('dra');
  b.key('ArrowUp'); assert.equal(sh.input, 'echo two');
  b.key('ArrowUp'); assert.equal(sh.input, 'echo one');
  b.key('ArrowUp'); assert.equal(sh.input, 'echo one');
  b.key('ArrowDown'); assert.equal(sh.input, 'echo two');
  b.key('ArrowDown'); assert.equal(sh.input, 'dra');
  b.key('c', { ctrl: true });
  assert.match(b.run('history'), /1  echo one\n\s+2  echo two\n\s+3  history/);
  const again = booted({ host: b.host });
  again.key('ArrowUp');
  assert.equal(again.os._shell.input, 'history');
  assert.match(again.screen(), /Welcome back/);
  b.run('history -c');
  assert.equal(b.os._shell.history.length, 0);
});

test('scrollback is bounded and PageUp scrolls it', () => {
  const b = booted({ cols: 16, rows: 8 });
  for (let i = 0; i < 400; i++) b.run('echo line ' + i);
  assert.ok(b.os._shell.scrollback.length <= 350);
  const bottom = b.screen();
  b.key('PageUp');
  assert.notEqual(b.screen(), bottom);
  assert.equal(b.os.frame().cursor.on, false);
  b.key('PageDown');
  assert.equal(b.screen(), bottom);
});

test('exit stands up, or stays when the host cannot', () => {
  const b = booted();
  assert.match(b.run('exit'), /thanks for stopping by/);
  assert.deepEqual(b.calls.at(-1), ['stand']);
  const c = booted({ omit: ['stand'] });
  assert.match(c.run('exit'), /stay a while/);
});

test('sit asks the host to sit, or says so kindly when it cannot', () => {
  const b = booted();
  assert.match(b.run('sit'), /pull up the chair/);
  assert.deepEqual(b.calls.at(-1), ['sit']);
  const c = booted({ omit: ['sit'] });
  assert.match(c.run('sit'), /sleeping cat/);
});

test('open uses host.open', () => {
  const b = booted();
  b.run('open github');
  assert.deepEqual(b.calls.at(-1), ['open', 'https://github.com/adamblank']);
  b.run('open /home/adam/links.txt');
  assert.deepEqual(b.calls.at(-1), ['open', 'https://github.com/adamblank']);
  assert.match(b.run('open /home/adam/about.txt'), /no link/);
  const c = booted({ omit: ['open'] });
  assert.match(c.run('open github'), /github\.com\/adamblank/);
});

test('small delights', () => {
  const b = booted();
  assert.match(b.run('make me a sandwich'), /^what\? make it yourself\.$/);
  assert.match(b.run('sudo make me a sandwich'), /^okay\.\n.*bread/);
  assert.match(b.run('make me a coffee'), /No rule to make target 'coffee'[\s\S]*make it yourself/);
  b.calls.length = 0;
  assert.match(b.run('sudo make me a coffee'), /^okay\./);
  assert.ok(b.calls.some(c => c[0] === 'coffee' && c[1] === 'refill'));
  assert.match(b.run('sudo make me a cup of coffee'), /^okay\./);
  assert.match(booted({ omit: ['coffee'] }).run('sudo make me a coffee'), /okay\.\n.*pot is empty/);
  assert.match(b.run('make'), /No targets specified/);
  assert.match(b.run('make love'), /No rule to make target 'love'/);
  assert.match(b.run('sudo'), /usage: sudo/);
  assert.match(b.run('sudo ls'), /not in the sudoers file/);
  assert.match(b.run('make tea'), /brew tea/);
  assert.match(b.run('sudo make me a tea'), /okay[\s\S]*200 OK[\s\S]*steeping/);
});

test('the teapot: curl and brew speak HTCPCP', () => {
  const b = booted();
  for (const cmd of ['curl http://cabin/coffee', 'curl coffee://cabin', 'curl coffee://', 'brew coffee', 'brew', 'curl localhost/pot', 'wget http://cabin/coffee/']) {
    const out = b.run(cmd);
    assert.match(out, /^HTTP\/1\.1 418 I'm a teapot\nContent-Type: message\/teapot/, cmd);
    assert.match(out, /short[\s\S]*stout/, cmd);
    assert.match(out, /RFC 2324/, cmd);
  }
  assert.match(b.run('brew tea'), /200 OK[\s\S]*steeping/);
  assert.match(b.run('brew a cup of tea'), /200 OK/);
  assert.match(b.run('curl tea://cabin'), /200 OK/);
  assert.match(b.run('curl http://cabin/tea'), /200 OK/);
  assert.match(b.run('curl http://cabin/'), /200 OK[\s\S]*github\.com\/adamblank/);
  assert.match(b.run('curl adamblank.io'), /200 OK/);
  assert.match(b.run('curl http://cabin/nope'), /404 Not Found/);
  assert.equal(b.run('curl -I http://cabin/coffee').split('\n').length, 3);
  assert.match(b.run('curl https://example.com'), /Could not resolve host: example\.com/);
  assert.match(b.run('curl gopher://cabin'), /not supported/);
  assert.match(b.run('curl'), /no URL/);
  assert.match(b.run('curl coffee://cabin | grep 418'), /418/);
  assert.match(b.run('man curl | cat'), /RFC 2324/);
  assert.match(b.run('cat /etc/hosts'), /teapot/);
  assert.match(booted({ cols: 16, rows: 8 }).run('brew coffee'), /418/);
  assert.match(b.run('coffee'), /still warm/);
  assert.match(b.run('hello'), /hi there/);
  assert.match(b.run('owl say hoo'), /< hoo >/);
  assert.match(b.run('finger adam'), /Adam Blank[\s\S]*Write more/);
  assert.match(b.run('date'), /^Mon Dec 14 21:05:09 2026$/);
  assert.match(b.run('uname -a'), /CabinOS/);
  const q = b.run('fortune');
  assert.ok(q.length > 0);
  b.run('vim'); assert.equal(b.os._program.name, 'vi'); b.type(':q!'); b.key('Enter'); assert.equal(b.os._program, null);
  assert.match(b.run('xyzzy'), /^Nothing happens\./);
});

test('a throwing host never breaks the shell', () => {
  const boom = () => { throw new Error('boom'); };
  const b = booted({ over: { lamp: boom, train: boom, open: boom, now: boom } });
  assert.match(b.run('lamp'), /cord/);
  assert.match(b.run('train'), /quiet/);
  assert.match(b.run('date'), /\d{4}$/);
});

test('fakeHost sanity', () => { assert.equal(typeof fakeHost().host.lamp, 'function'); });
