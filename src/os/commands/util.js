// Small helpers shared by the commands.

// Splits `-la`, `-n 5`, `-5` style options from the other arguments.
// `valued` lists options that take a value (e.g. 'n').
export function opts(args, valued = '') {
  const flags = new Set(), values = {}, rest = [];
  let done = false;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (done || !a.startsWith('-') || a === '-') { rest.push(a); continue; }
    if (a === '--') { done = true; continue; }
    if (a.startsWith('--')) { flags.add(a.slice(2).toLowerCase()); continue; }
    if (/^-\d+$/.test(a)) { values.n = a.slice(1); continue; }
    for (let j = 1; j < a.length; j++) {
      const f = a[j];
      if (valued.includes(f)) {
        const v = a.slice(j + 1) || args[++i];
        values[f] = v;
        break;
      }
      flags.add(f);
    }
  }
  return { flags, values, rest };
}

// The text a command should work on: the named files, else what was piped in.
// Returns [{ name, lines }] or null after printing an error.
export function inputs(ctx, files, cmd) {
  if (!files.length) {
    if (ctx.stdin) return [{ name: '', lines: ctx.stdin }];
    ctx.err(`${cmd}: which file? try \`${cmd} ~/readme.txt\` or pipe something in`);
    return null;
  }
  const out = [];
  for (const f of files) {
    const t = readText(ctx, f, cmd);
    if (t !== null) out.push({ name: f, lines: t.split('\n') });
  }
  return out;
}

// A file's text, or null after printing why not.
export function readText(ctx, path, cmd) {
  const { node } = ctx.fs.resolve(path);
  if (!node) { ctx.err(`${cmd}: ${path}: no such file or directory`); return null; }
  if (node.type === 'dir') { ctx.err(`${cmd}: ${path}: is a directory`); return null; }
  if (node.cmd) return `${node.cmd}: a program. run it, or read \`man ${node.cmd}\`.`;
  return ctx.fs.read(node);
}

export const pick = (list, rand = Math.random) => list[Math.floor(rand() * list.length) % list.length];

export function count(n, word) { return `${n} ${word}${n === 1 ? '' : 's'}`; }
