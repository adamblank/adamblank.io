// The classic Unix jokes: sl (for when you type ls too fast), yes, and the
// editors (vi, which you can't leave, and emacs, which is an operating system).

import { createSl } from '../programs/sl.js';
import { createYes } from '../programs/yes.js';
import { createVi } from '../programs/vi.js';

const sl = {
  name: 'sl', category: 'fun', hidden: true, dir: '/usr/games',
  summary: 'a steam locomotive (for when you mistype ls)',
  usage: 'sl',
  man: "Punishes the classic typo of `ls`: a steam locomotive chugs across the screen, and the real train sets off across the viaduct too (if it isn't already out). Any key gets you back sooner.",
  see: ['ls', 'train'],
  run(ctx) {
    ctx.call('train');
    if (!ctx.tty) { ctx.out('choo choo.'); return; }
    ctx.launch(createSl());
  },
};

const MAX_YES = 100;

const yes = {
  name: 'yes', category: 'text',
  summary: 'say y (or anything) over and over',
  usage: 'yes [text]',
  man: `Says y, or whatever you give it, over and over, until you press Ctrl+C (or q).\n\nyes\nyes coffee\nyes | head -3\n\nPiped, it stops by itself after ${MAX_YES} lines; the cabin has limits.`,
  see: ['echo'],
  run(ctx) {
    const word = ctx.args.join(' ') || 'y';
    if (!ctx.tty) { for (let i = 0; i < MAX_YES; i++) ctx.out(word); return; }
    const shell = ctx.shell;
    ctx.launch(createYes(word, {
      onQuit(n) { for (let i = 0; i < n; i++) shell.print(word); shell.push({ t: '^C', a: '1' }); },
    }));
  },
};

const vi = {
  name: 'vi', aliases: ['vim', 'nano', 'ed', 'nvim'], category: 'fun', hidden: true, dir: '/usr/local/bin',
  summary: 'a text editor (good luck getting out)',
  usage: 'vi [file]',
  man: "The editor. It looks like vi and it keeps you like vi: every key is swallowed, Escape won't save you, and only the old incantations get you out:\n\n:q!     quit (also :q, :wq, :x)\nZZ      the same\ni       type something (Escape stops)\n\nA file that exists opens read-only (j/k scroll). Nothing is ever saved; the cabin writes in pencil. To keep a note, use echo:\n\necho hello > note.txt",
  see: ['emacs', 'echo'],
  run(ctx) {
    if (!ctx.tty) { ctx.err('Vim: Warning: Output is not to a terminal'); return; }
    if (ctx.name === 'nano' || ctx.name === 'ed') ctx.out(`(there's no ${ctx.name} here. only vi.)`, '1');
    ctx.launch(openVi(ctx));
  },
};

// vi on a path: an existing file opens (read-only), a directory says so, and a
// name that isn't there yet is a new file.
function openVi(ctx) {
  const file = ctx.args.find(a => !a.startsWith('-')) || '';
  if (!file) return createVi();
  const { node } = ctx.fs.resolve(file);
  if (!node) return createVi(file);
  if (node.type === 'dir') return createVi(file, { note: `"${file}" is a directory` });
  if (node.cmd) return createVi(file, { text: `${node.cmd}: a program. run it, or read \`man ${node.cmd}\`.` });
  return createVi(file, { text: ctx.fs.read(node) });
}

const emacs = {
  name: 'emacs', category: 'fun', hidden: true, dir: '/usr/local/bin',
  summary: 'a great operating system',
  usage: 'emacs [file]',
  man: 'Starts emacs. Or tries to.',
  see: ['vi'],
  run(ctx) {
    ctx.out('emacs is a great operating system. it just lacks a good editor.');
    if (!ctx.tty) return;
    ctx.out('(opening vi instead.)', '1');
    ctx.launch(openVi(ctx));
  },
};

export default [sl, yes, vi, emacs];
