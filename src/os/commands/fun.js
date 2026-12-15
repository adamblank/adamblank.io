// The fun stuff: fortune, snake, owl, coffee, hello, and a few hidden things.

import { pick } from './util.js';
import { refillCoffee } from './scene.js';
import { wrapLine } from '../screen.js';
import { createSnake } from '../programs/snake.js';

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

const sudo = {
  name: 'sudo', category: 'fun', hidden: true, dir: '/usr/local/bin',
  summary: 'do something as the superuser',
  usage: 'sudo <command>',
  man: 'Runs a command with the cabin owner\'s powers. In theory.',
  run(ctx) { ctx.out('nice try.'); },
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

export default [fortune, snake, owl, coffee, hello, sudo, xyzzy, vi];
