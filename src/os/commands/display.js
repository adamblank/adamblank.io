// Things for the screen itself: matrix rain, cowsay, neofetch, banner, and say
// (which speaks, through the host).

import { opts } from './util.js';
import { wrapLine } from '../screen.js';
import { LARGE } from '../font.js';
import { OWL } from './fun.js';
import { sceneNow } from './procs.js';
import { createMatrix } from '../programs/matrix.js';
import { createPong } from '../programs/pong.js';

const matrix = {
  name: 'matrix', aliases: ['cmatrix'], category: 'fun', dir: '/usr/games',
  summary: 'digital rain, in amber',
  usage: 'matrix',
  man: 'Fills the screen with falling digital rain, the amber kind. Any key wakes you up.',
  see: ['saver'],
  run(ctx) {
    if (!ctx.tty) { ctx.err('matrix: needs the whole screen'); return; }
    ctx.launch(createMatrix(ctx.rand));
  },
};

// ---- cowsay
const ANIMALS = {
  cow: ['        \\   ^__^', '         \\  (oo)\\_______', '            (__)\\       )\\/\\', '                ||----w |', '                ||     ||'],
  moose: ['  \\', '   \\   \\_\\_    _/_/', '    \\      \\__/', '           (oo)\\_______', '           (__)\\       )\\/\\', '               ||----w |', '               ||     ||'],
  owl: OWL,
  bear: ['   \\', '    \\  (()__(()', '       /       \\', '      ( /    \\  \\', '       \\ o o    /', '       (_()_)__/ \\', '      / _,==.____ \\', '     (   |--|      )', '     /\\_.|__|\'-.__/\\_'],
};

// A speech bubble around `text`, as lines.
export function bubble(text, cols, think = false) {
  const width = Math.max(6, Math.min(36, cols - 4));
  const rows = wrapLine({ t: text }, width).map(r => r.t);
  const w = Math.max(...rows.map(r => r.length));
  const out = [' ' + '_'.repeat(w + 2)];
  rows.forEach((r, i) => {
    const [l, rr] = think ? ['(', ')'] : rows.length === 1 ? ['<', '>'] : i === 0 ? ['/', '\\'] : i === rows.length - 1 ? ['\\', '/'] : ['|', '|'];
    out.push(`${l} ${r.padEnd(w)} ${rr}`);
  });
  out.push(' ' + '-'.repeat(w + 2));
  return out;
}

const cowsay = {
  name: 'cowsay', aliases: ['cowthink'], category: 'fun',
  summary: 'a cow (or a moose) says something',
  usage: 'cowsay [-f cow|moose|owl|bear] <text>',
  man: 'A cow repeats what you tell it, in a speech bubble. It reads from a pipe too, and other animals are available.\n\ncowsay moo\nfortune | cowsay\ncowsay -f moose hello from the woods\ncowsay -l      the animals\ncowthink hmm',
  see: ['owl', 'fortune', 'banner'],
  run(ctx) {
    const { flags, values, rest } = opts(ctx.args, 'f');
    if (flags.has('l')) { ctx.out(Object.keys(ANIMALS).join(' ')); return; }
    const who = (values.f || 'cow').toLowerCase();
    const art = ANIMALS[who];
    if (!art) { ctx.err(`cowsay: no ${who} around here. try: ${Object.keys(ANIMALS).join(', ')}`); return; }
    const text = (rest.join(' ') || (ctx.stdin ? ctx.stdin.join(' ') : '')).replace(/\s+/g, ' ').trim() || 'moo.';
    const think = ctx.name === 'cowthink';
    for (const l of bubble(text, ctx.cols, think)) ctx.out(l);
    // Thinking: the first steps up to the bubble are little circles.
    for (const [i, l] of art.entries()) ctx.out(think && i < 2 && l.trimStart().startsWith('\\') ? l.replace('\\', 'o') : l, '3');
  },
};

// ---- banner: big letters from the CRT's own 5x7 font, two pixel rows to a text row.
const glyph = c => (LARGE[c] !== undefined ? LARGE[c] : LARGE['?']).split('|');
export function bannerLines(text) {
  const chars = [...text.toUpperCase()].map(c => (c === ' ' ? null : glyph(c)));
  const out = [];
  for (let r = 0; r < 4; r++) {
    let line = '';
    for (const g of chars) {
      if (!g) { line += '   '; continue; }
      for (let x = 0; x < 5; x++) {
        const top = (g[2 * r] || '')[x] === '#', bot = (g[2 * r + 1] || '')[x] === '#';
        line += top && bot ? '█' : top ? '▀' : bot ? '▄' : ' ';
      }
      line += ' ';
    }
    out.push(line.trimEnd());
  }
  return out;
}

const banner = {
  name: 'banner', aliases: ['figlet', 'toilet'], category: 'text',
  summary: 'big letters',
  usage: 'banner <text>',
  man: "Writes your text in big block letters, in the screen's own font. Long words wrap to the screen.\n\nbanner hello\nbanner 2026",
  see: ['echo', 'cowsay'],
  run(ctx) {
    const text = (ctx.args.join(' ') || (ctx.stdin ? ctx.stdin.join(' ') : '')).replace(/\s+/g, ' ').trim().slice(0, 60);
    if (!text) { ctx.err('banner: what should it say? try `banner hello`'); return; }
    const per = Math.max(1, Math.floor((ctx.cols + 1) / 6));
    // Break into rows of at most `per` letters, at spaces where possible.
    const rows = [];
    let rest = text;
    while (rest.length) {
      if (rest.length <= per) { rows.push(rest); break; }
      let cut = rest.lastIndexOf(' ', per);
      if (cut <= 0) cut = per;
      rows.push(rest.slice(0, cut));
      rest = rest.slice(cut).trimStart();
    }
    rows.forEach((r, i) => {
      if (i) ctx.out('');
      for (const l of bannerLines(r)) ctx.out(l, '3');
    });
  },
};

// ---- neofetch
const CABIN = [
  '       (      ',
  '        )     ',
  '      _||____ ',
  '     /\\      \\',
  '    /  \\______\\',
  '    |[]| [] []|',
  '    |__|___##_|',
  '  ~~~~~~~~~~~~~',
];

const neofetch = {
  name: 'neofetch', aliases: ['fastfetch', 'screenfetch'], category: 'system',
  summary: 'this computer, at a glance',
  usage: 'neofetch',
  man: 'Shows off the system: an ASCII cabin beside the operating system, the host, the uptime, the screen size, the coffee, the moon and the weather.',
  see: ['uname', 'uptime', 'weather'],
  run(ctx) {
    const s = sceneNow(ctx);
    const up = Math.floor(ctx.os.uptime());
    const mins = Math.floor(up / 60);
    const info = [
      ['', 'visitor@cabin'],
      ['', '-------------'],
      ['OS', 'Cabin OS 2.0'],
      ['Host', 'night desk'],
      ['Kernel', '2.0.0-woodstove'],
      ['Uptime', mins ? `${mins} min${mins === 1 ? '' : 's'}` : `${up} secs`],
      ['Shell', 'sh'],
      ['Resolution', `${ctx.cols}x${ctx.rows}`],
      ['Terminal', 'amber CRT'],
      ['Memory', '23K / 640K'],
    ];
    if (s.coffee !== null) info.push(['Coffee', `${Math.round(s.coffee * 100)}%`]);
    if (s.moon) info.push(['Moon', s.moon]);
    info.push(['Weather', s.snow ? 'light snow' : s.fog ? 'fog on the lake' : s.aurora ? 'aurora overhead' : 'clear and cold']);
    info.push(['Lamp', s.lamp ? `on, ${s.lampColor || 'amber'}` : 'off']);
    const fmt = ([k, v]) => (k ? { t: `${k}: ${v}`, a: '3'.repeat(k.length + 1) + '2'.repeat(v.length + 1) } : { t: v, a: '3' });
    const swatch = { t: '█████████   ', a: '111222333444' };
    const lines = info.map(fmt);
    lines.push({ t: '', a: '' }, swatch);
    const artW = 16;
    if (ctx.cols < artW + 24) {
      for (const l of CABIN) ctx.out(l, '3');
      for (const l of lines) ctx.line(l);
      return;
    }
    const n = Math.max(CABIN.length, lines.length);
    for (let i = 0; i < n; i++) {
      const art = (CABIN[i] || '').padEnd(artW + 2);
      const l = lines[i] || { t: '', a: '' };
      ctx.line({ t: (art + l.t).trimEnd(), a: '3'.repeat(art.length) + l.a });
    }
  },
};

// ---- say: speaks through the host (speech synthesis on the page).
const say = {
  name: 'say', aliases: ['speak'], category: 'fun',
  summary: 'the computer reads something out loud',
  usage: 'say <text>',
  man: "The computer says it out loud, in its best robot voice (if your browser can speak). It reads from a pipe too.\n\nsay hello\nfortune | say",
  see: ['echo', 'cowsay'],
  run(ctx) {
    const text = (ctx.args.join(' ') || (ctx.stdin ? ctx.stdin.join(' ') : '')).replace(/\s+/g, ' ').trim().slice(0, 200);
    if (!text) { ctx.err('say: say what? try `say hello`'); return; }
    const r = ctx.call('say', text);
    if (!r.ok) { ctx.out(`the speaker is unplugged. (it would have said: "${text}")`); return; }
    if (r.value === 'unsupported') { ctx.out(`this browser can't speak. imagine a robot saying: "${text}"`); return; }
    ctx.out(`*in a robot voice* "${text}"`, '1');
  },
};

const pong = {
  name: 'pong', category: 'fun', dir: '/usr/games',
  summary: 'the first video game: you against the cpu',
  usage: 'pong [2]',
  man: 'Bat the ball past the other paddle; the ball comes off your paddle at an angle, steeper the nearer the edge you catch it, and a little faster every hit. First to 7.\n\nup/down or w/s   move your paddle (the left one)\np                pause\nq                quit\n\npong 2 (or 2 on the title screen) is two players on one keyboard: left w/s, right up/down.',
  see: ['snake', 'ping'],
  run(ctx) {
    if (!ctx.tty) { ctx.err('pong: needs the whole screen'); return; }
    ctx.launch(createPong({ players: ctx.args[0] === '2' ? 2 : 1, rand: ctx.rand }));
  },
};

export default [matrix, cowsay, banner, neofetch, say, pong];
