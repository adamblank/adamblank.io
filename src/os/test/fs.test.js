import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFS, HOME } from '../fs.js';
import { fakeStorage, booted } from './helpers.js';

test('paths resolve with ., .., ~ and case-insensitive fallback', () => {
  const fs = createFS();
  assert.equal(fs.cwd, HOME);
  assert.equal(fs.normalize('~'), '/home/visitor');
  assert.equal(fs.normalize('~/a/../b/./c'), '/home/visitor/b/c');
  assert.equal(fs.normalize('../adam'), '/home/adam');
  assert.equal(fs.normalize('/../../etc//motd'), '/etc/motd');
  assert.equal(fs.normalize('~adam/about.txt'), '/home/adam/about.txt');
  assert.equal(fs.resolve('/HOME/ADAM/ABOUT.TXT').path, '/home/adam/about.txt');
  assert.equal(fs.lookup('/nope'), null);
  assert.equal(fs.lookup('/etc/motd/x'), null);
  assert.equal(fs.lookup('/').type, 'dir');
});

test('system files cannot be changed or removed', () => {
  const fs = createFS();
  assert.match(fs.remove('/home/adam/about.txt'), /adam's/);
  assert.match(fs.writeFile('/etc/motd', 'x'), /leave it be/);
  assert.match(fs.writeFile('/etc/new', 'x'), /isn't yours/);
  assert.match(fs.remove(HOME + '/readme.txt'), /let's not/);
  assert.ok(fs.lookup('/home/adam/about.txt'));
  assert.equal(fs.writeFile('/dev/null', 'gone'), null);
  assert.equal(fs.read(fs.lookup('/dev/null')), '');
});

test('visitor files persist through storage', () => {
  const storage = fakeStorage();
  const a = createFS({ storage });
  assert.equal(a.writeFile('note.txt', 'hello'), null);
  assert.equal(a.mkdir('stuff/deep', true), null);
  assert.equal(a.writeFile('stuff/deep/x.txt', 'x'), null);
  const b = createFS({ storage });
  assert.equal(b.read(b.lookup('~/note.txt')), 'hello');
  assert.equal(b.read(b.lookup('~/stuff/deep/x.txt')), 'x');
  assert.equal(b.remove('~/stuff'), '~/stuff: is a directory (use rm -r)');
  assert.equal(b.remove('~/stuff', true), null);
  const c = createFS({ storage });
  assert.equal(c.lookup('~/stuff'), null);
  assert.ok(c.lookup('~/note.txt'));
});

test('bad stored data is ignored', () => {
  const fs = createFS({ storage: fakeStorage({ 'cabinos.files': '{"../../etc/x":"no","ok.txt":"yes","n":5}' }) });
  assert.equal(fs.lookup('/etc/x'), null);
  assert.equal(fs.read(fs.lookup('~/ok.txt')), 'yes');
  assert.equal(fs.lookup('~/n'), null);
  createFS({ storage: fakeStorage({ 'cabinos.files': 'not json' }) });
  createFS({ storage: { get() { throw new Error('blocked'); }, set() { throw new Error('blocked'); } } }).writeFile('a', 'b');
});

test('ls, cd, pwd and cat', () => {
  const b = booted();
  assert.equal(b.run('pwd'), '/home/visitor');
  assert.match(b.run('ls'), /readme\.txt/);
  assert.doesNotMatch(b.run('ls /home/adam'), /\.plan/);
  assert.match(b.run('ls -a /home/adam'), /\.plan/);
  assert.match(b.run('ls /home/adam/writing'), /nothing here yet; check back/);
  b.run('cd /home/adam');
  assert.equal(b.run('pwd'), '/home/adam');
  assert.match(b.run('cat about.txt'), /Adam writes software and walks trails/);
  b.run('cd ..');
  assert.equal(b.run('pwd'), '/home');
  b.run('cd -');
  assert.equal(b.run('pwd'), '/home/adam');
  b.run('cd');
  assert.equal(b.run('pwd'), '/home/visitor');
  assert.match(b.run('cd /nowhere'), /no such directory/);
  assert.match(b.run('cat /nowhere'), /no such file/);
  assert.match(b.run('cat /etc'), /is a directory/);
  assert.equal(b.run('cat /dev/coffee'), 'still warm.');
  assert.equal(b.run('cat /etc/hostname'), 'cabin');
  assert.match(b.run('ls /bin'), /lamp/);
  assert.match(b.run('ls /usr/games'), /snake/);
  assert.match(b.run('ls /usr/games'), /fortune/);
  assert.match(b.run('ls /usr/share/ascii'), /cabin\.txt/);
  assert.match(b.run('cat /usr/share/ascii/*.txt'), /=====/);
  assert.match(b.run('CAT /HOME/ADAM/ABOUT.TXT'), /walks trails/);
});

test('writing files from the shell', () => {
  const b = booted();
  b.run('echo hello there > note.txt');
  assert.equal(b.run('cat note.txt'), 'hello there');
  b.run('echo more >> note.txt');
  assert.equal(b.run('cat note.txt'), 'hello there\nmore');
  b.run('touch a.txt; mkdir box');
  assert.match(b.run('ls'), /a\.txt.*box\//s);
  assert.match(b.run('rm box'), /is a directory/);
  b.run('rm -r box; rm a.txt');
  assert.doesNotMatch(b.run('ls'), /box|a\.txt/);
  assert.match(b.run('rm /home/adam/.plan'), /let's not/);
  assert.match(b.run('echo hi > /etc/motd'), /leave it be/);
  assert.match(b.run('touch /usr/x'), /isn't yours/);
  // and they come back next visit
  const again = booted({ host: { ...b.host } });
  assert.equal(again.run('cat note.txt'), 'hello there\nmore');
});

test('rm -rf / is dramatic, then fine', () => {
  const b = booted();
  b.run('rm -rf /');
  assert.ok(b.os._shell.busy);
  assert.ok(b.os.animating);
  for (let i = 0; i < 100; i++) b.tick(0.1);
  assert.ok(!b.os._shell.busy);
  const text = b.os._shell.scrollback.map(l => l.t).join('\n');
  assert.match(text, /removed '\/bin/);
  assert.match(text, /just kidding\. everything's fine\. the plant's still there\./);
  assert.ok(b.os._fs.lookup('/home/adam/about.txt'));
  assert.equal(b.run('sudo rm -rf /'), 'okay. you asked for it.');
  b.os._shell.flush();
  assert.equal(b.run('sudo rm notes'), 'nice try.');
});
