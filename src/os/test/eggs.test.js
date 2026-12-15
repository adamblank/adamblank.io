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

test('ps lists the scene with live state; top refreshes until q', () => {
  const b = booted();
  b.run('snow on');
  const out = b.run('ps');
  assert.match(out, /PID S COMMAND/);
  assert.match(out, /lampd\s+on, amber/);
  assert.match(out, /40 R snowd\s+falling/);
  assert.match(out, /train\s+in the tunnel, next at 21:06/);
  assert.match(out, /moon\s+waxing crescent/);
  assert.match(out, /coffee\s+100%/);
  assert.match(out, /cube\s+solved/);
  assert.match(booted({ cols: 16 }).run('ps'), /^init: cabin os 2\.0/);
  assert.match(booted({ omit: ['state'] }).run('ps'), /heaterd\s+on/);   // falls back to the OS's own notes
  b.run('top');
  assert.equal(b.os._program.name, 'top');
  assert.match(b.screen(), /Tasks: \d+ total/);
  assert.match(b.screen(), /%CPU COMMAND/);
  b.run('fog on');                     // typed into top: swallowed
  b.tick(1.1);
  b.key('q');
  assert.equal(b.os._program, null);
  assert.match(b.run('top | grep lampd'), /lampd/);
});

test('kill: effects off by name or pid; some things cannot be killed', () => {
  const b = booted();
  b.run('snow on'); b.run('fog on');
  assert.match(b.run('kill snow'), /snowd terminated/);
  assert.ok(b.calls.some(c => c[0] === 'snow' && c[1] === false));
  assert.match(b.run('kill snow'), /not running/);
  assert.match(b.run('kill 41'), /fogd terminated/);
  assert.match(b.run('kill lamp'), /lampd terminated/);
  assert.match(b.run('kill train'), /^the train ignores you and keeps to its timetable\.$/);
  assert.equal(b.run('kill moon'), "you can't kill the moon.");
  assert.match(b.run('kill coffee'), /-9/);
  assert.match(b.run('kill -9 coffee'), /drink the whole mug/);
  assert.equal(b.host.coffee('level'), 0);
  assert.match(b.run('kill ambient'), /ambientd terminated/);
  assert.equal(b.storage.get('cabinos.ambient'), 'off');
  assert.match(b.run('kill bigfoot'), /no such process/);
  assert.match(b.run('kill'), /usage/);
  assert.match(b.run('kill -l'), /COFFEE/);
  assert.match(b.run('killall'), /let's not/);
  b.run('aurora on');
  assert.match(b.run('killall aurora'), /aurora terminated/);
});

test('weather reads the window', () => {
  const b = booted();
  b.run('snow on'); b.run('fog on'); b.run('aurora on');
  const out = b.run('weather');
  assert.match(out, /^cabin weather, 21:05/);
  assert.match(out, /outside\s+-6 C, light snow/);
  assert.match(out, /fog over the water/);
  assert.match(out, /aurora likely/);
  assert.match(out, /moon\s+waxing crescent/);
  assert.match(out, /inside\s+19 C, heater on/);
});

test('ping: the moon answers in 1.28 s, the internet does not', () => {
  const b = booted();
  b.run('ping moon');
  assert.ok(b.os._shell.busy);
  b.tick(1); b.tick(1.3); b.tick(1.3); b.tick(1.3); b.tick(1.3);
  const out = text(b);
  assert.match(out, /PING moon \(384,400 km\)/);
  assert.match(out, /64 bytes from moon: icmp_seq=3 ttl=1 time=128\d\.\d ms/);
  assert.match(out, /4 packets transmitted, 4 received, 0% packet loss/);
  assert.match(b.run('ping -c 2 localhost | cat'), /time=0\.0\d\d ms  \(pong\)[\s\S]*2 received/);
  assert.match(b.run('ping example.com | cat'), /nearest wire is in town[\s\S]*100% packet loss/);
  assert.match(b.run('ping train | cat'), /in the tunnel/);
  assert.match(b.run('ping'), /usage/);
});

test('top on a short screen keeps one header line and scrolls', () => {
  const b = booted({ cols: 60, rows: 9 });
  b.run('top');
  assert.doesNotMatch(b.screen(), /Tasks:/);
  assert.match(b.screen(), /arrows scroll/);
  const before = b.screen();
  b.key('ArrowDown');
  assert.notEqual(b.screen(), before);
  b.key('q');
});

test('shutdown: the screen switches off (mode off, 0 to 1), then boots again', () => {
  const b = booted();
  b.run('shutdown');
  for (let i = 0; i < 8 && !b.os._program; i++) b.tick(0.3);
  assert.match(text(b), /going down for poweroff NOW!/);
  assert.equal(b.os._program.name, 'power');
  let f = b.os.frame();
  assert.equal(f.mode, 'off');
  b.tick(0.1); b.tick(0.4);
  f = b.os.frame();
  assert.ok(f.off > 0 && f.off < 1, String(f.off));
  b.tick(0.6);
  assert.equal(b.os.frame().off, 1);
  assert.ok(b.os.animating);
  for (let i = 0; i < 12; i++) b.tick(0.3);
  assert.equal(b.os._program, null);
  assert.equal(b.os.frame().mode, 'text');
  b.os._shell.flush();
  assert.match(text(b), /CABIN OS 2\.0/);       // booted again
  b.run('poweroff -h now');
  b.os._shell.flush(); b.tick(0.1); b.tick(1);
  assert.match(text(b), /poweroff NOW/);
  assert.equal(b.os._program.name, 'power');
  b.key('x');                                    // dark: any key is the power button
  assert.equal(b.os._program, null);
  assert.match(b.run('halt | cat'), /needs the screen/);
  b.run('sudo reboot'); b.os._shell.flush();
  assert.match(text(b), /going down for reboot/);
});

test('matrix rains until a key', () => {
  const b = booted({ cols: 30, rows: 12 });
  b.run('matrix');
  assert.equal(b.os._program.name, 'matrix');
  for (let i = 0; i < 40; i++) b.tick(0.1);
  assert.ok(b.os.frame().attrs.some(a => a.includes('3')));
  b.key('x');
  assert.equal(b.os._program, null);
  assert.match(b.run('matrix | cat'), /needs the whole screen/);
});

test('cowsay, with pipes and other animals; owl still hoots', () => {
  const b = booted();
  assert.match(b.run('cowsay moo'), /< moo >[\s\S]*\(oo\)/);
  assert.match(b.run('fortune | cowsay'), /\(oo\)\\_______/);
  assert.match(b.run('cowsay -f moose hi'), /\\_\\_    _\/_\//);
  assert.match(b.run('cowsay -f owl hoo'), /\(o,o\)/);
  assert.match(b.run('cowsay -f dragon x'), /no dragon/);
  assert.match(b.run('cowthink hmm'), /\( hmm \)[\s\S]*o   \^__\^/);
  assert.match(b.run('owl say hoo'), /< hoo >/);
});

test('banner: block letters from the CRT font, wrapped', () => {
  const b = booted({ cols: 40 });
  const out = b.run('banner hi');
  const lines = out.split('\n');
  assert.equal(lines.length, 4);
  assert.match(lines[0], /^█   █  ▀█▀/);
  assert.equal(b.run('banner hello world').split('\n').length, 9);   // two rows of letters
  assert.match(b.run('banner'), /what should it say/);
});

test('neofetch: a cabin beside the facts', () => {
  const b = booted();
  const out = b.run('neofetch');
  assert.match(out, /\/\\\s+\\\s+OS: Cabin OS 2\.0|OS: Cabin OS 2\.0/);
  assert.match(out, /Host: night desk/);
  assert.match(out, /Resolution: 60x24/);
  assert.match(out, /Coffee: 100%/);
  assert.match(out, /Moon: waxing crescent/);
  assert.match(booted({ cols: 16 }).run('neofetch'), /OS: Cabin OS/);
});

test('say speaks through the host, or says why not', () => {
  const b = booted({ over: { say: t => { b2.said = t; return 'speaking'; } } });
  const b2 = {};
  assert.match(b.run('say hello there'), /robot voice\* "hello there"/);
  assert.equal(b2.said, 'hello there');
  assert.match(booted({ omit: ['say'] }).run('say hi'), /unplugged/);
  assert.match(booted({ over: { say: () => 'unsupported' } }).run('say hi'), /can't speak/);
  assert.match(b.run('say'), /say what/);
});

test('xyzzy: nothing happens, and a star winks', () => {
  const b = booted();
  const out = b.run('xyzzy');
  assert.match(out, /^Nothing happens\.\n.*star winks/);
  assert.ok(b.calls.some(c => c[0] === 'winkStar'));
  assert.equal(booted({ omit: ['winkStar'] }).run('xyzzy'), 'Nothing happens.');
  assert.equal(b.run('42'), 'the answer. now, what was the question?');
});

test('the scavenger hunt: ls -a, .secret, train.log, xyzzy', () => {
  const b = booted();
  assert.doesNotMatch(b.run('ls'), /\.secret/);
  assert.match(b.run('ls -a'), /\.secret/);
  assert.match(b.run('cat .secret'), /\/var\/log\/train\.log/);
  assert.match(b.run('cat /var/log/train.log'), /xyzzy$/);
  assert.match(b.run('xyzzy'), /up, up, down, down/);
});

test('the Konami code at the prompt: the valley celebrates; arrows still work', () => {
  const b = booted();
  b.run('echo one');
  b.type('ls');
  for (const k of ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight']) b.key(k);
  b.type('ba');
  assert.equal(b.os._shell.input, 'ls');            // the line is as it was
  assert.match(text(b), /\+30 lives/);
  for (const m of ['firework', 'party', 'lampDisco']) assert.ok(b.calls.some(c => c[0] === m), m);
  assert.ok(!b.os._shell.history.includes('konami'));
  b.key('c', { ctrl: true });
  b.key('ArrowUp'); assert.equal(b.os._shell.input, 'echo one');   // history unharmed
  b.key('c', { ctrl: true });
  b.type('xbax'); assert.equal(b.os._shell.input, 'xbax');            // b and a type normally
  b.key('c', { ctrl: true });
  assert.match(b.run('konami'), /only works if you enter the code/);
});

test('history on a first visit shows what an earlier visitor typed (not saved)', () => {
  const b = booted();
  const out = b.run('history');
  assert.match(out, /\*  sudo make me a coffee\n\s+\*  xyzzy\n\s+\*  sl/);
  assert.match(out, /1  history/);
  assert.ok(!b.os._shell.history.includes('xyzzy'));
  const again = booted({ host: b.host });
  assert.doesNotMatch(again.run('history'), /\*  xyzzy/);
  b.run('history -c');
  assert.doesNotMatch(b.run('history'), /\*  xyzzy/);
});
