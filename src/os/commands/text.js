// Text tools that work on files or on what's piped in: grep, head, tail, wc, sort.

import { opts, inputs } from './util.js';

const grep = {
  name: 'grep', category: 'text',
  summary: 'find lines that match a word',
  usage: 'grep [-i] [-v] [-n] [-c] pattern [file...]',
  man: 'Prints the lines that contain the pattern (a word, or a regular expression).\n\n-i  ignore upper and lower case\n-v  print the lines that do NOT match\n-n  number the lines\n-c  only count them\n\nTry `cat /usr/share/quotes.txt | grep -i dwight`.',
  see: ['cat', 'wc', 'sort'],
  run(ctx) {
    const { flags, rest } = opts(ctx.args);
    if (!rest.length) { ctx.err('grep: grep for what? try `grep -i bear /usr/share/quotes.txt`'); return; }
    const [pat, ...files] = rest;
    let re;
    const f = flags.has('i') ? 'gi' : 'g';
    try { re = new RegExp(pat, f); } catch { re = new RegExp(pat.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), f); }
    const ins = inputs(ctx, files, 'grep');
    if (!ins) return;
    const many = ins.length > 1;
    let total = 0;
    for (const { name, lines } of ins) {
      let n = 0;
      lines.forEach((l, i) => {
        re.lastIndex = 0;
        const hit = re.test(l);
        if (hit === flags.has('v')) return;
        n++;
        if (flags.has('c')) return;
        const pre = (many ? name + ':' : '') + (flags.has('n') ? i + 1 + ':' : '');
        ctx.line({ t: pre + l, a: '1'.repeat(pre.length) + (hit && ctx.tty ? highlight(l, re) : '2'.repeat(l.length)) });
      });
      if (flags.has('c')) ctx.out((many ? name + ':' : '') + n);
      total += n;
    }
    ctx.status = total ? 0 : 1;
  },
};

// Bright attributes on the matched parts of a line.
function highlight(line, re) {
  const a = new Array(line.length).fill('2');
  re.lastIndex = 0;
  let m;
  while ((m = re.exec(line))) {
    if (!m[0].length) { re.lastIndex++; continue; }
    for (let i = m.index; i < m.index + m[0].length; i++) a[i] = '3';
  }
  return a.join('');
}

function headTail(which) {
  return {
    name: which, category: 'text',
    summary: which === 'head' ? 'the first lines of a file' : 'the last lines of a file',
    usage: `${which} [-n N] [file...]`,
    man: `Prints the ${which === 'head' ? 'first' : 'last'} 10 lines of a file or of piped text.\n\n-n N, -N  print N lines instead\n\nTry \`${which} -3 /usr/share/quotes.txt\`.`,
    see: [which === 'head' ? 'tail' : 'head', 'cat'],
    run(ctx) {
      const { values, rest } = opts(ctx.args, 'n');
      const n = Math.max(0, parseInt(values.n ?? '10', 10) || 0);
      const ins = inputs(ctx, rest, which);
      if (!ins) return;
      ins.forEach(({ name, lines }, i) => {
        if (ins.length > 1) { if (i) ctx.out(''); ctx.out(`==> ${name} <==`, '3'); }
        if (lines.length && lines[lines.length - 1] === '' && ins[0].name !== '') lines = lines.slice(0, -1);
        for (const l of which === 'head' ? lines.slice(0, n) : lines.slice(Math.max(0, lines.length - n))) ctx.out(l);
      });
    },
  };
}

const wc = {
  name: 'wc', category: 'text',
  summary: 'count lines, words and characters',
  usage: 'wc [-l] [-w] [-c] [file...]',
  man: 'Counts the lines, words and characters in files or piped text.\n\n-l  lines only\n-w  words only\n-c  characters only\n\nHow many quotes are there? `wc -l /usr/share/quotes.txt`.',
  see: ['grep'],
  run(ctx) {
    const { flags, rest } = opts(ctx.args);
    const ins = inputs(ctx, rest, 'wc');
    if (!ins) return;
    const pick = ['l', 'w', 'c'].filter(f => flags.has(f));
    const show = pick.length ? pick : ['l', 'w', 'c'];
    for (const { name, lines } of ins) {
      const text = lines.join('\n');
      const c = { l: lines.length - (lines[lines.length - 1] === '' ? 1 : 0), w: text.split(/\s+/).filter(Boolean).length, c: text.length };
      const nums = show.map(k => (show.length > 1 ? String(c[k]).padStart(5) : String(c[k])));
      ctx.out(nums.join(' ') + (name ? ' ' + name : ''));
    }
  },
};

const sort = {
  name: 'sort', category: 'text',
  summary: 'sort lines',
  usage: 'sort [-r] [-n] [-u] [file...]',
  man: 'Sorts lines alphabetically.\n\n-r  reverse\n-n  by number\n-u  drop repeated lines\n-f  ignore case',
  see: ['grep', 'head'],
  run(ctx) {
    const { flags, rest } = opts(ctx.args);
    const ins = inputs(ctx, rest, 'sort');
    if (!ins) return;
    let all = ins.flatMap(i => i.lines).filter((l, i, a) => l !== '' || i < a.length - 1);
    const key = flags.has('f') ? s => s.toLowerCase() : s => s;
    all.sort(flags.has('n') ? (a, b) => parseFloat(a) - parseFloat(b) || key(a).localeCompare(key(b)) : (a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0));
    if (flags.has('r')) all.reverse();
    if (flags.has('u')) all = all.filter((l, i) => i === 0 || l !== all[i - 1]);
    for (const l of all) ctx.out(l);
  },
};

export default [grep, headTail('head'), headTail('tail'), wc, sort];
