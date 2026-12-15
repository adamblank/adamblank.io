// Moving around and handling files: ls, cd, pwd, cat, less, open, echo,
// touch, mkdir, rm, tree.

import { columns } from '../screen.js';
import { opts, readText } from './util.js';
import { createLess } from '../programs/less.js';
import { refillCoffee } from './scene.js';

const label = (name, node) => name + (node.type === 'dir' && name !== '.' && name !== '..' ? '/' : '');

function longLine(name, node, fs) {
  const perm = node.type === 'dir' ? 'drwxr-xr-x' : node.cmd ? '-rwxr-xr-x' : node.sys ? '-r--r--r--' : '-rw-r--r--';
  const size = node.type === 'dir' ? node.children.size : node.cmd ? 1024 : fs.read(node).length;
  return `${perm} ${(node.owner || 'root').padEnd(7)} ${String(size).padStart(5)} ${label(name, node)}`;
}

const ls = {
  name: 'ls', aliases: ['dir'], category: 'files',
  summary: 'list the files in a directory',
  usage: 'ls [-a] [-l] [path...]',
  man: 'Lists what is in a directory (the current one if you name none). Directories end in a slash.\n\n-a  show hidden files too (their names start with a dot)\n-l  the long form: permissions, owner, size\n\nTry `ls -a /home/adam`.',
  see: ['cd', 'tree', 'cat'],
  run(ctx) {
    const { flags, rest } = opts(ctx.args);
    const all = flags.has('a'), long = flags.has('l');
    const targets = rest.length ? rest : ['.'];
    targets.forEach((p, i) => {
      const { node } = ctx.fs.resolve(p);
      if (!node) { ctx.err(`ls: ${p}: no such file or directory`); return; }
      if (node.type === 'file') { ctx.out(long ? longLine(node.name, node, ctx.fs) : node.name); return; }
      if (targets.length > 1) { if (i) ctx.out(''); ctx.out(p + ':', '3'); }
      let names = ctx.fs.list(node, all);
      if (all) names = ['.', '..', ...names];
      const get = n => (n === '.' ? node : n === '..' ? node.parent : node.children.get(n));
      if (!names.length && node.note) { ctx.out(`(${node.note})`, '1'); return; }
      if (long) { for (const n of names) ctx.out(longLine(n, get(n), ctx.fs)); return; }
      const labels = names.map(n => label(n, get(n)));
      if (!ctx.tty) { for (const l of labels) ctx.out(l); return; }
      for (const l of columns(labels, ctx.cols)) ctx.out(l);
    });
  },
};

const cd = {
  name: 'cd', category: 'files', builtin: true,
  summary: 'change directory',
  usage: 'cd [dir]',
  man: 'Moves you into another directory. With no argument, takes you home (~).\n\ncd ..   up one level\ncd -    back to where you were\ncd ~adam   to adam\'s home',
  see: ['pwd', 'ls'],
  run(ctx) {
    const fs = ctx.fs;
    let p = ctx.args[0] ?? '~';
    if (p === '-') { p = fs.prev; ctx.out(p); }
    const { node, path } = fs.resolve(p);
    if (!node) { ctx.err(`cd: ${p}: no such directory`); return; }
    if (node.type !== 'dir') { ctx.err(`cd: ${p}: not a directory`); return; }
    fs.prev = fs.cwd;
    fs.cwd = path;
  },
};

const pwd = {
  name: 'pwd', category: 'files',
  summary: 'print the current directory',
  usage: 'pwd',
  man: 'Prints the full path of the directory you are in.',
  see: ['cd'],
  run(ctx) { ctx.out(ctx.fs.cwd); },
};

const cat = {
  name: 'cat', category: 'files',
  summary: 'print a file',
  usage: 'cat [-n] file...',
  man: 'Prints files one after another. With nothing named, it passes on whatever is piped in.\n\n-n  number the lines\n\nTry `cat ~/readme.txt` or `cat /dev/coffee`.',
  see: ['less', 'head', 'tail'],
  run(ctx) {
    const { flags, rest } = opts(ctx.args);
    let lines = [];
    if (!rest.length) {
      if (!ctx.stdin) { ctx.err('cat: what should I read? try `cat readme.txt`'); return; }
      lines = ctx.stdin;
    }
    for (const f of rest) {
      const t = readText(ctx, f, 'cat');
      if (t) lines.push(...t.split('\n'));
    }
    lines.forEach((l, i) => ctx.out(flags.has('n') ? `${String(i + 1).padStart(4)}  ${l}` : l));
  },
};

const less = {
  name: 'less', aliases: ['more'], category: 'files',
  summary: 'read a long file a screen at a time',
  usage: 'less file',
  man: 'Shows a file (or piped text) a screen at a time.\n\nup/down, j/k        a line\nspace, PageDown     a page forward\nb, PageUp           a page back\ng / G               top / bottom\n/word               search; n and N find the next and previous\nq                   quit',
  see: ['cat', 'man'],
  run(ctx) {
    if (ctx.name === 'more' && ctx.args.length === 1 && ctx.args[0].toLowerCase() === 'coffee') { refillCoffee(ctx); return; }
    let text, title;
    if (ctx.args[0]) {
      text = readText(ctx, ctx.args[0], 'less');
      if (text === null) return;
      title = ctx.args[0];
    } else if (ctx.stdin) { text = ctx.stdin.join('\n'); title = 'stdin'; }
    else { ctx.err('less: which file? try `less /usr/share/quotes.txt`'); return; }
    if (!ctx.tty) { for (const l of text.split('\n')) ctx.out(l); return; }
    ctx.launch(createLess(text.split('\n').map(t => ({ t })), title));
  },
};

// Pulls `name  url` pairs out of a file's text.
function linksIn(text) {
  const out = [];
  for (const l of text.split('\n')) {
    const m = /^\s*(\S+)?\s*(https?:\/\/\S+)/.exec(l);
    if (m) out.push({ name: m[1] && !m[1].startsWith('http') ? m[1] : null, url: m[2] });
  }
  return out;
}

const open = {
  name: 'open', category: 'files',
  summary: 'open a link in your browser',
  usage: 'open <name | file | url>',
  man: 'Opens a link in a new browser tab. Give it a name from /home/adam/links.txt (like `open github`), a file with a link in it, or a web address.',
  see: ['cat'],
  run(ctx) {
    const arg = ctx.args[0];
    const fs = ctx.fs;
    const all = linksIn(fs.read(fs.lookup('/home/adam/links.txt')));
    if (!arg) {
      ctx.err('open: open what? try one of these:');
      for (const l of all) ctx.out(`  open ${l.name}`);
      return;
    }
    let url = null;
    const named = all.find(l => l.name && l.name.toLowerCase() === arg.toLowerCase());
    if (named) url = named.url;
    else if (/^https?:\/\//i.test(arg)) url = arg;
    else {
      const { node } = fs.resolve(arg);
      if (!node) { ctx.err(`open: ${arg}: no such link or file`); return; }
      if (node.type === 'dir') { ctx.err(`open: ${arg}: is a directory; try \`cd ${arg}\``); return; }
      const found = linksIn(fs.read(node));
      if (!found.length) { ctx.err(`open: ${arg} has no link in it; try \`cat ${arg}\``); return; }
      if (found.length > 1) {
        ctx.out(`${arg} has a few links; pick one:`);
        for (const l of found) ctx.out(`  open ${l.name || l.url}`);
        return;
      }
      url = found[0].url;
    }
    if (!ctx.call('open', url).ok) { ctx.err(`open: no browser in the cabin. the link is ${url}`); return; }
    ctx.out(`opening ${url.replace(/^https?:\/\//, '')} in a new tab...`);
  },
};

const echo = {
  name: 'echo', category: 'files', builtin: true,
  summary: 'print text (or write it to a file)',
  usage: 'echo [text...] [> file]',
  man: 'Prints its arguments. With `>` it writes them to a file instead, and `>>` adds to the end of one.\n\necho hello > note.txt\necho and more >> note.txt\n\nYour files in ~ are kept for your next visit.',
  see: ['cat', 'touch', 'rm'],
  run(ctx) {
    const args = ctx.args[0] === '-n' ? ctx.args.slice(1) : ctx.args;
    ctx.out(args.join(' '));
  },
};

const touch = {
  name: 'touch', category: 'files',
  summary: 'make an empty file',
  usage: 'touch file...',
  man: 'Creates empty files (in your home, ~). If a file already exists, it is left as it is.',
  see: ['echo', 'mkdir', 'rm'],
  run(ctx) {
    if (!ctx.args.length) { ctx.err('touch: touch what? try `touch hello.txt`'); return; }
    for (const f of ctx.args) { const e = ctx.fs.touch(f); if (e) ctx.err('touch: ' + e); }
  },
};

const mkdir = {
  name: 'mkdir', category: 'files',
  summary: 'make a directory',
  usage: 'mkdir [-p] dir...',
  man: 'Makes directories in your home (~).\n\n-p  make any missing parents too, and don\'t mind if it exists',
  see: ['rm', 'cd'],
  run(ctx) {
    const { flags, rest } = opts(ctx.args);
    if (!rest.length) { ctx.err('mkdir: name it? try `mkdir notes`'); return; }
    for (const d of rest) { const e = ctx.fs.mkdir(d, flags.has('p')); if (e) ctx.err('mkdir: ' + e); }
  },
};

const rm = {
  name: 'rm', aliases: ['rmdir'], category: 'files',
  summary: 'remove files',
  usage: 'rm [-r] file...',
  man: 'Removes your own files. The cabin\'s files and adam\'s are not yours to remove, so rm will politely decline.\n\n-r  remove a directory and everything in it\n-f  don\'t complain about missing files',
  see: ['touch', 'mkdir'],
  run(ctx) {
    const { flags, rest } = opts(ctx.args);
    const r = flags.has('r') || flags.has('R') || flags.has('recursive') || ctx.name === 'rmdir';
    if (r && wipesRoot(['-r', ...rest], ctx.fs)) { doom(ctx); return; }
    if (!rest.length) { ctx.err('rm: remove what?'); return; }
    for (const p of rest) {
      const e = ctx.fs.remove(p, r);
      if (e && !(flags.has('f') && e.endsWith('no such file or directory'))) ctx.err('rm: ' + e);
    }
  },
};

// `rm -r /` and friends: the arguments of an rm that would take everything.
export function wipesRoot(args, fs) {
  const { flags, rest } = opts(args);
  const r = flags.has('r') || flags.has('R') || flags.has('recursive');
  return r && rest.some(p => p === '/' || p === '/*' || (fs && fs.normalize(p) === '/'));
}

// rm -rf /: a slow, dramatic fake deletion of the whole disk, then the punchline.
export function doom(ctx) {
  const steps = [];
  const top = ctx.fs.list(ctx.fs.root).map(n => '/' + n);
  for (const dir of top) {
    steps.push({ t: `removing ${dir}...`, a: '2', delay: 0.35 });
    const node = ctx.fs.lookup(dir);
    const inside = [];
    ctx.fs.walk(node, (n, path) => { if (path !== dir) inside.push(path); });
    const every = Math.max(1, Math.ceil(inside.length / 4));
    for (let i = 0; i < inside.length; i += every) steps.push({ t: `removed '${inside[i]}'`, a: '1', delay: 0.06 });
  }
  steps.push(
    { t: 'removing the woodstove...', delay: 0.5 },
    { t: 'removing the lake...', delay: 0.6 },
    { t: 'removing the stars...', delay: 0.6 },
    { t: 'removing the plant...', delay: 0.6 },
    { t: 'rm: cannot remove the plant: it is too well loved', a: '1', delay: 0.5 },
    { t: '', delay: 1 },
    { t: "just kidding. everything's fine. the plant's still there.", a: '3', delay: 0.4 },
  );
  ctx.typeout(steps);
}

const tree = {
  name: 'tree', category: 'files',
  summary: 'show directories as a tree',
  usage: 'tree [-a] [dir]',
  man: 'Draws a directory and everything under it as a tree.\n\n-a  include hidden files',
  see: ['ls'],
  run(ctx) {
    const { flags, rest } = opts(ctx.args);
    const p = rest[0] || '.';
    const { node } = ctx.fs.resolve(p);
    if (!node) { ctx.err(`tree: ${p}: no such directory`); return; }
    ctx.out(p, '3');
    let dirs = 0, files = 0;
    const draw = (dir, prefix) => {
      const names = ctx.fs.list(dir, flags.has('a'));
      names.forEach((n, i) => {
        const c = dir.children.get(n), last = i === names.length - 1;
        ctx.out(prefix + (last ? '`-- ' : '|-- ') + label(n, c));
        if (c.type === 'dir') { dirs++; draw(c, prefix + (last ? '    ' : '|   ')); } else files++;
      });
    };
    if (node.type === 'dir') draw(node, '');
    ctx.out('');
    ctx.out(`${dirs} directories, ${files} files`, '1');
  },
};

export default [ls, cd, pwd, cat, less, open, echo, touch, mkdir, rm, tree];
