// The fun stuff: fortune, snake, owl, coffee, hello, make, and a few hidden things (sudo).

import { pick } from './util.js';
import { refillCoffee } from './scene.js';
import { wrapLine } from '../screen.js';
import { createSnake } from '../programs/snake.js';
import { teapot } from './teapot.js';

const fortune = {
  name: 'fortune', category: 'fun', dir: '/usr/games',
  summary: 'a random quote from the office',
  usage: 'fortune',
  man: 'Prints a random line from /usr/share/quotes.txt: wisdom from the Dunder Mifflin paper company, Scranton branch. Pipe it to the owl: `fortune | owl`.',
  see: ['owl', 'grep'],
  run(ctx) {
    const quotes = ctx.fs.read(ctx.fs.lookup('/usr/share/quotes.txt')).split('\n').filter(Boolean);
    let q = pick(quotes, ctx.rand);
    if (q === ctx.os.lastFortune && quotes.length > 1) q = quotes[(quotes.indexOf(q) + 1) % quotes.length];
    ctx.os.lastFortune = q;
    const i = q.lastIndexOf(' -- ');
    ctx.out(i > 0 ? q.slice(0, i) : q);
    if (i > 0) ctx.out('    ' + q.slice(i + 1), '1');
  },
};

const snake = {
  name: 'snake', category: 'fun', dir: '/usr/games',
  summary: 'the classic game',
  usage: 'snake',
  man: 'Steer the snake to the food; each bite makes it longer and a little faster. Don\'t bite your own tail. The edges wrap around.\n\narrows or WASD   steer\np                pause\nq                quit\n\nYour best score is remembered.',
  see: ['fortune'],
  run(ctx) {
    if (!ctx.tty) { ctx.err('snake: needs the whole screen'); return; }
    ctx.launch(createSnake(ctx.storage));
  },
};

const OWL = ['   \\  ,___,', '    \\ (o,o)', '      /)  )', '    ---"-"---'];

const owl = {
  name: 'owl', aliases: ['cowsay', 'owlsay'], category: 'fun',
  summary: 'an owl says something',
  usage: 'owl [say] <text>',
  man: 'The cabin\'s owl repeats what you tell it, in a speech bubble. It also reads from a pipe.\n\nowl say hoo\nfortune | owl',
  see: ['fortune', 'echo'],
  run(ctx) {
    let args = ctx.args;
    if (args[0]?.toLowerCase() === 'say') args = args.slice(1);
    const text = (args.join(' ') || (ctx.stdin ? ctx.stdin.join(' ') : '')).replace(/\s+/g, ' ').trim() || 'hoo?';
    const width = Math.max(6, Math.min(36, ctx.cols - 4));
    const rows = wrapLine({ t: text }, width).map(r => r.t);
    const w = Math.max(...rows.map(r => r.length));
    ctx.out(' ' + '_'.repeat(w + 2));
    rows.forEach((r, i) => {
      const [l, rr] = rows.length === 1 ? ['<', '>'] : i === 0 ? ['/', '\\'] : i === rows.length - 1 ? ['\\', '/'] : ['|', '|'];
      ctx.out(`${l} ${r.padEnd(w)} ${rr}`);
    });
    ctx.out(' ' + '-'.repeat(w + 2));
    for (const l of OWL) ctx.out(l, '3');
  },
};

const coffee = {
  name: 'coffee', category: 'fun',
  summary: 'a sip of coffee',
  usage: 'coffee [refill]',
  man: "Takes a sip from the Java mug on the desk. It is always still warm. Once it has gone down a bit, `coffee` pours you a fresh one instead (so does `coffee refill`, or see `refill`). (See also /dev/coffee.)",
  see: ['refill'],
  run(ctx) {
    if (ctx.has('coffee')) {
      const a = (ctx.args[0] || '').toLowerCase();
      if (['refill', 'more', 'pour'].includes(a)) { refillCoffee(ctx); return; }
      const r = ctx.call('coffee', 'level');
      if (r.ok && typeof r.value === 'number' && r.value < 0.9) { refillCoffee(ctx); return; }
      ctx.call('coffee', 'sip');
    }
    ctx.os.sips = (ctx.os.sips || 0) + 1;
    const n = ctx.os.sips;
    ctx.out(n < 4 ? '*sip* still warm.' : n < 7 ? '*sip* still warm. how is it still warm?' : '*sip* ...maybe that\'s enough coffee for tonight.');
  },
};

const hello = {
  name: 'hello', aliases: ['hi', 'hey'], category: 'fun',
  summary: 'say hello',
  usage: 'hello',
  man: 'Says hello back. It is only polite.',
  run(ctx) {
    const h = ctx.now().getHours();
    const part = h < 5 ? "you're up late." : h < 12 ? 'good morning.' : h < 18 ? 'good afternoon.' : 'good evening.';
    ctx.out(`hi there! ${part}`);
  },
};

// make, and the xkcd joke (#149): `make me a sandwich` / `sudo make me a sandwich`.
// What to make: the words after `make`, without "me", "a", "cup of" and so on.
const FILLER = new Set(['me', 'a', 'an', 'some', 'the', 'cup', 'of', 'mug', 'pot', 'fresh', 'hot', 'nice', 'please']);
const COFFEE = new Set(['coffee', 'java', 'espresso', 'latte', 'cappuccino', 'americano', 'joe']);
function target(words) {
  return words.map(w => w.toLowerCase().replace(/[^a-z0-9-]/g, '')).filter(w => w && !FILLER.has(w)).join(' ');
}

function make(ctx, words, root) {
  if (!words.length) { ctx.err('make: *** No targets specified and no makefile found.  Stop.'); return; }
  const what = target(words) || words.join(' ');
  if (COFFEE.has(what)) {
    if (!root) { ctx.err(`make: *** No rule to make target '${what}'.  Stop.`); ctx.out('what? make it yourself.', '1'); return; }
    ctx.out('okay.');
    const lvl = ctx.call('coffee', 'level');
    if (lvl.ok && typeof lvl.value === 'number' && lvl.value > 0.97) ctx.call('coffee', 'sip');   // so the top-up shows
    const r = ctx.call('coffee', 'refill');
    ctx.out(r.ok ? '(the mug fills to the brim. the steam curls up again.)' : "(the pot is empty, though. even root can't fix that.)", '1');
    ctx.glance(3);
    return;
  }
  if (what === 'tea' || what === 'teapot') {
    if (!root) { ctx.err(`make: *** No rule to make target '${what}'.  Stop.`); ctx.out('(tea is the teapot\'s job. try `brew tea`.)', '1'); return; }
    ctx.out('okay. asking the teapot...'); teapot(ctx, 'tea'); return;
  }
  if (what === 'sandwich') {
    if (!root) { ctx.err('what? make it yourself.'); return; }
    ctx.out('okay.');
    ctx.out("(there's no bread in the cabin. it's the thought that counts.)", '1');
    return;
  }
  ctx.err(`make: *** No rule to make target '${what}'.  Stop.`);
}

const makeCmd = {
  name: 'make', category: 'fun',
  summary: 'build something (there is no Makefile)',
  usage: 'make [target]',
  man: "Builds a target from the cabin's Makefile. There is no Makefile. You can ask nicely, but some targets need more authority than a visitor has.\n\nmake me a coffee\nmake me a sandwich\nmake tea",
  see: ['coffee', 'refill', 'brew'],
  run(ctx) { make(ctx, ctx.args, false); },
};

const sudo = {
  name: 'sudo', category: 'fun', hidden: true, dir: '/usr/local/bin',
  summary: 'do something as the superuser',
  usage: 'sudo <command>',
  man: "Runs a command with the cabin owner's powers. In theory. In practice, the visitor is trusted with very little; but some requests, asked firmly enough, just work (see xkcd 149).",
  see: ['make'],
  run(ctx) {
    const [cmd, ...rest] = ctx.args;
    const c = (cmd || '').toLowerCase();
    if (!c) { ctx.err('usage: sudo <command>'); return; }
    if (c === 'make') { make(ctx, rest, true); return; }
    if (c === 'rm' || c === 'reboot' || c === 'shutdown' || c === 'halt' || c === 'su' || c === 'sudo') { ctx.out('nice try.'); return; }
    ctx.err('visitor is not in the sudoers file. this incident will be reported (to the owl).');
  },
};

const xyzzy = {
  name: 'xyzzy', category: 'fun', hidden: true, dir: '/usr/local/bin',
  summary: 'a magic word from an old cave adventure',
  usage: 'xyzzy',
  man: 'A magic word. Say it and see.',
  run(ctx) { ctx.out('nothing happens.'); },
};

const vi = {
  name: 'vi', aliases: ['vim', 'emacs', 'nano', 'ed'], category: 'fun', hidden: true, dir: '/usr/local/bin',
  summary: 'a text editor (or the lack of one)',
  usage: 'vi [file]',
  man: 'There are no editors in the cabin, only a pencil, which keeps the old argument from starting. Write files with echo:\n\necho hello > note.txt\necho more >> note.txt',
  see: ['echo'],
  run(ctx) {
    ctx.out('no editors in the cabin, only a pencil.');
    ctx.out('try: echo words > note.txt', '1');
  },
};

export default [fortune, snake, owl, coffee, hello, makeCmd, sudo, xyzzy, vi];
