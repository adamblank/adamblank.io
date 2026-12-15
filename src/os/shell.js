// The shell: the prompt and line editor, history, tab completion, running
// commands (with pipes, redirection and globs), the scrollback, and text that
// types itself out (boot, rm -rf /).

import { parse } from './parse.js';
import { clean, wrapLine, columns, isAllowed } from './screen.js';
import { HOME } from './fs.js';
import { createLess } from './programs/less.js';

const MAX_SCROLL = 300, MAX_INPUT = 240, MAX_HISTORY = 100;
const HISTORY_KEY = 'cabinos.history';
const ARG_IS_COMMAND = new Set(['man', 'which', 'type', 'help', 'sudo', 'apropos']);

export function createShell(sys) {
  const { fs, reg, storage } = sys;
  let scroll = [], wrapped = [], wrapCols = -1;
  let input = '', cur = 0, scrollOff = 0;
  let history = [], histIdx = 0, draft = '';
  let misses = 0, status = 0;
  let queue = [], nextAt = 0, onDone = null, now = 0;

  try { const h = JSON.parse(storage.get(HISTORY_KEY) || '[]'); if (Array.isArray(h)) history = h.filter(s => typeof s === 'string').slice(-MAX_HISTORY); } catch { /* fresh start */ }
  histIdx = history.length;

  // ---- scrollback ----
  function push(line) {
    const l = { t: clean(line.t ?? ''), a: line.a || '2', h: line.h, chars: line.chars };
    if (l.a.length > 1 && l.a.length !== l.t.length) l.a = l.a.slice(0, l.t.length).padEnd(l.t.length, '2');
    scroll.push(l);
    if (scroll.length > MAX_SCROLL + 50) { scroll.splice(0, scroll.length - MAX_SCROLL); wrapCols = -1; }
    else if (wrapCols > 0) wrapLine(l, wrapCols, wrapped);
    sys.invalidate();
  }
  const print = (t, a = '2') => { for (const s of String(t).split('\n')) push({ t: s, a }); };
  function clear() { scroll = []; wrapped = []; scrollOff = 0; sys.invalidate(); }

  function wrappedRows(cols) {
    if (wrapCols !== cols) {
      wrapped = [];
      for (const l of scroll) wrapLine(l, cols, wrapped);
      wrapCols = cols;
    }
    return wrapped;
  }

  // ---- the prompt ----
  function prompt(cols = sys.cols()) {
    const cwd = fs.cwd;
    const short = cwd === HOME ? '~' : cwd.startsWith(HOME + '/') ? '~' + cwd.slice(HOME.length) : cwd;
    if (cols >= 40) {
      let p = short;
      const room = Math.floor(cols / 2) - 16;
      if (p.length > room) p = '..' + p.slice(p.length - Math.max(4, room - 2));
      return `visitor@cabin:${p}$ `;
    }
    let base = short === '~' || short === '/' ? short : short.slice(short.lastIndexOf('/') + 1);
    if (base.length > cols / 3) base = base.slice(0, Math.max(2, Math.floor(cols / 3) - 2)) + '..';
    return `${base}$ `;
  }

  // ---- history ----
  function saveHistory() {
    try { storage.set(HISTORY_KEY, JSON.stringify(history.slice(-MAX_HISTORY))); } catch { /* ignore */ }
  }
  function remember(line) {
    if (line.trim() && history[history.length - 1] !== line) {
      history.push(line);
      if (history.length > MAX_HISTORY) history.splice(0, history.length - MAX_HISTORY);
      saveHistory();
    }
    histIdx = history.length; draft = '';
  }

  // ---- typing out ----
  function typeout(steps, done) {
    queue.push(...steps);
    if (done) onDone = done;
    if (queue.length === steps.length) nextAt = now + (queue[0].delay || 0);
    sys.invalidate();
  }
  function applyStep(s) {
    if (s.replace && scroll.length) { scroll.pop(); wrapCols = -1; }
    if (s.fn) s.fn();
    if (s.t !== undefined) push(s);
  }
  function finishQueue() {
    const d = onDone; onDone = null;
    sys.invalidate();
    if (d) d();
  }
  function tick(t) {
    now = t;
    if (!queue.length) return;
    if (nextAt > t + 5) nextAt = t;          // the clock jumped back
    while (queue.length && t >= nextAt) {
      applyStep(queue.shift());
      if (queue.length) nextAt += queue[0].delay || 0;
    }
    if (!queue.length) finishQueue();
  }
  function flush() {
    while (queue.length) applyStep(queue.shift());
    finishQueue();
  }

  // ---- running commands ----
  function expandGlobs(words) {
    const out = [];
    for (const w of words) {
      if (!w.glob) { out.push(w.v); continue; }
      const slash = w.v.lastIndexOf('/');
      const dirPart = slash >= 0 ? w.v.slice(0, slash + 1) : '';
      const pat = w.v.slice(slash + 1);
      const dir = fs.lookup(dirPart || '.');
      if (!dir || dir.type !== 'dir' || dirPart.includes('*')) { out.push(w.v); continue; }
      const re = new RegExp('^' + pat.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$', 'i');
      const hits = fs.list(dir, pat.startsWith('.')).filter(n => re.test(n)).map(n => dirPart + n);
      if (hits.length) out.push(...hits); else out.push(w.v);
    }
    return out;
  }

  function call(member, ...args) {
    const f = sys.host && sys.host[member];
    if (typeof f !== 'function') return { ok: false };
    try { return { ok: true, value: f.apply(sys.host, args) }; } catch (error) { return { ok: false, error }; }
  }

  function makeCtx(words, stdin, tty, out) {
    const ctx = {
      name: words[0].toLowerCase(), args: words.slice(1), stdin, tty,
      cols: sys.cols(), rows: sys.rows(),
      fs, reg, shell, os: sys, host: sys.host, storage, scene: sys.scene,
      now: sys.now, rand: sys.rand, status: 0,
      out(t, a = '2') { for (const s of String(t).split('\n')) out.push({ t: s, a }); },
      line(l) { out.push(l); },
      err(t) { push({ t: String(t), a: '2' }); ctx.status = 1; },
      call, has: m => typeof (sys.host && sys.host[m]) === 'function',
      glance(s) { call('glance', s); },
      launch(p) { if (tty) sys.launch(p); },
      typeout(steps) { typeout(steps); },
      page(lines, title) {
        if (!tty) { for (const l of lines) out.push(l); return; }
        const n = lines.reduce((s, l) => s + wrapLine(l, ctx.cols).length, 0);
        if (n <= ctx.rows - 1) { for (const l of lines) out.push(l); return; }
        sys.launch(createLess(lines, title));
      },
    };
    return ctx;
  }

  function editDistance(a, b) {
    if (Math.abs(a.length - b.length) > 2) return 9;
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
    return d[a.length][b.length];
  }

  function notFound(name) {
    misses++;
    status = 127;
    push({ t: `cabin: ${name}: command not found` });
    const low = name.toLowerCase();
    const node = fs.lookup(name);
    if (node && node.type === 'file') { push({ t: `(it's a file; try \`cat ${name}\`)`, a: '1' }); return; }
    if (node && node.type === 'dir') { push({ t: `(it's a directory; try \`cd ${name}\`)`, a: '1' }); return; }
    let best = null, bd = 9;
    for (const n of reg.names()) { const d = editDistance(low, n); if (d < bd) { bd = d; best = n; } }
    if (best && bd <= (low.length > 4 ? 2 : 1)) push({ t: `did you mean \`${best}\`?`, a: '1' });
    else if (misses >= 2) push({ t: 'type `help` to see what this cabin can do.', a: '1' });
  }

  function findCommand(name) {
    if (name.includes('/')) {
      const node = fs.lookup(name);
      if (node && node.cmd) return reg.get(node.cmd);
      if (node) return { denied: true };
      return null;
    }
    return reg.get(name);
  }

  function runPipeline(p) {
    let stdin = null;
    for (let i = 0; i < p.cmds.length; i++) {
      const words = expandGlobs(p.cmds[i]);
      const last = i === p.cmds.length - 1;
      const tty = last && !p.out;
      const out = [];
      const c = findCommand(words[0]);
      if (!c) { notFound(words[0]); stdin = []; continue; }
      if (c.denied) { push({ t: `cabin: ${words[0]}: permission denied` }); status = 126; stdin = []; continue; }
      misses = 0;
      const ctx = makeCtx(words, stdin, tty, out);
      try { c.run(ctx); status = ctx.status || 0; } catch (e) {
        push({ t: `${ctx.name}: something went wrong (${e && e.message ? e.message : e})` });
        status = 1;
      }
      stdin = out.map(l => l.t);
      if (tty) for (const l of out) push(l);
    }
    if (p.out) {
      const node = fs.lookup(p.out.file);
      let text = stdin.join('\n');
      if (p.out.append && node && node.type === 'file' && fs.read(node) && text) text = '\n' + text;
      const e = fs.writeFile(p.out.file, text, p.out.append);
      if (e) push({ t: 'cabin: ' + e });
    }
  }

  function run(line) {
    const env = { HOME, USER: 'visitor', PWD: fs.cwd, SHELL: '/bin/sh', HOSTNAME: 'cabin', '?': String(status) };
    const { pipelines, error } = parse(line, env);
    if (error) { push({ t: 'cabin: ' + error }); status = 2; return; }
    for (const p of pipelines) {
      runPipeline(p);
      if (sys.program() || queue.length) break;
    }
  }

  function submit() {
    const line = input;
    push({ t: prompt() + line, a: '3'.repeat(prompt().length) + '2'.repeat(line.length), chars: true });
    input = ''; cur = 0;
    remember(line);
    if (line.trim()) run(line);
  }

  // ---- tab completion ----
  function complete() {
    const before = input.slice(0, cur);
    const word = /(\S*)$/.exec(before)[1];
    const start = cur - word.length;
    const pre = before.slice(0, start).trim();
    const segment = pre.split(/[|;&]/).pop().trim();
    const segWords = segment ? segment.split(/\s+/) : [];
    const isCmd = !segWords.length;
    const argCmd = segWords.length === 1 && ARG_IS_COMMAND.has(segWords[0].toLowerCase());
    let cands = [];
    if ((isCmd || argCmd) && !word.includes('/')) {
      const w = word.toLowerCase();
      cands = reg.names().filter(n => n.startsWith(w)).map(n => ({ text: n, suffix: ' ', show: n }));
    } else {
      const slash = word.lastIndexOf('/');
      const dirPart = slash >= 0 ? word.slice(0, slash + 1) : '';
      const base = word.slice(slash + 1);
      const dir = fs.lookup(dirPart || '.');
      if (dir && dir.type === 'dir') {
        const names = fs.list(dir, base.startsWith('.'));
        let hits = names.filter(n => n.startsWith(base));
        if (!hits.length) hits = names.filter(n => n.toLowerCase().startsWith(base.toLowerCase()));
        const onlyDirs = segWords[0] && segWords[0].toLowerCase() === 'cd';
        for (const n of hits) {
          const isDir = dir.children.get(n).type === 'dir';
          if (onlyDirs && !isDir) continue;
          cands.push({ text: dirPart + n, suffix: isDir ? '/' : ' ', show: n + (isDir ? '/' : '') });
        }
      }
    }
    if (!cands.length) return;
    const replace = s => { input = input.slice(0, start) + s + input.slice(cur); cur = start + s.length; };
    if (cands.length === 1) { replace(cands[0].text + cands[0].suffix); return; }
    let lcp = cands[0].text;
    for (const c of cands) { let i = 0; while (i < lcp.length && i < c.text.length && lcp[i] === c.text[i]) i++; lcp = lcp.slice(0, i); }
    if (lcp.length > word.length) { replace(lcp); return; }
    push({ t: prompt() + input, a: '3'.repeat(prompt().length) + '2'.repeat(input.length), chars: true });
    for (const l of columns(cands.map(c => c.show), sys.cols())) push({ t: l, a: '1' });
  }

  // ---- the Konami code: spotted at the prompt without getting in the way of the
  // arrows (history, the cursor) or typing; once complete, the line is put back.
  const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
  let trail = [];
  function konami(ev) {
    const k = ev.key.length === 1 ? ev.key.toLowerCase() : ev.key;
    trail.push({ k, input, cur, histIdx, draft });
    if (trail.length > KONAMI.length) trail.shift();
    if (trail.length < KONAMI.length || trail.some((t, i) => t.k !== KONAMI[i]) || ev.ctrl) return false;
    ({ input, cur, histIdx, draft } = trail[0]);
    trail = [];
    const c = reg.get('konami');
    if (!c || !c.secret) return false;
    const out = [];
    const ctx = makeCtx(['konami'], null, true, out);
    try { c.secret(ctx); } catch { /* the code is just for fun */ }
    for (const l of out) push(l);
    return true;
  }

  // ---- keys ----
  function key(ev) {
    const k = ev.key;
    if (ev.alt) return false;
    if (konami(ev)) { scrollOff = 0; sys.invalidate(); return true; }
    if (ev.ctrl) {
      const c = k.toLowerCase();
      if (c === 'c') { push({ t: prompt() + input + '^C', a: '3'.repeat(prompt().length) + '2'.repeat(input.length + 2), chars: true }); input = ''; cur = 0; histIdx = history.length; }
      else if (c === 'l') clear();
      else if (c === 'a') cur = 0;
      else if (c === 'e') cur = input.length;
      else if (c === 'u') { input = input.slice(cur); cur = 0; }
      else if (c === 'k') input = input.slice(0, cur);
      else if (c === 'w') { const b = input.slice(0, cur).replace(/\S*\s*$/, ''); input = b + input.slice(cur); cur = b.length; }
      else return false;
      scrollOff = 0;
      sys.invalidate();
      return true;
    }
    if (k === 'PageUp' || k === 'PageDown') {
      const page = Math.max(1, sys.rows() - 2);
      const total = wrappedRows(sys.cols()).length + 1;
      scrollOff = Math.max(0, Math.min(Math.max(0, total - sys.rows()), scrollOff + (k === 'PageUp' ? page : -page)));
      sys.invalidate();
      return true;
    }
    if (k === 'Escape') return false;
    scrollOff = 0;
    if (k === 'Enter') submit();
    else if (k === 'Backspace') { if (cur > 0) { input = input.slice(0, cur - 1) + input.slice(cur); cur--; } }
    else if (k === 'Delete') input = input.slice(0, cur) + input.slice(cur + 1);
    else if (k === 'ArrowLeft') cur = Math.max(0, cur - 1);
    else if (k === 'ArrowRight') cur = Math.min(input.length, cur + 1);
    else if (k === 'Home') cur = 0;
    else if (k === 'End') cur = input.length;
    else if (k === 'ArrowUp') {
      histIdx = Math.min(histIdx, history.length);
      if (histIdx > 0) { if (histIdx === history.length) draft = input; histIdx--; input = history[histIdx]; cur = input.length; }
    } else if (k === 'ArrowDown') {
      histIdx = Math.min(histIdx, history.length);
      if (histIdx < history.length) { histIdx++; input = histIdx === history.length ? draft : history[histIdx]; cur = input.length; }
    } else if (k === 'Tab') complete();
    else if (k.length === 1) {
      if (!isAllowed(k) || input.length >= MAX_INPUT) return true;
      input = input.slice(0, cur) + k + input.slice(cur); cur++;
    } else return false;
    sys.invalidate();
    return true;
  }

  // ---- drawing ----
  function render(g, cursorOn) {
    const cols = g.cols, rows = g.rows;
    const body = wrappedRows(cols);
    let tail = [], cx = 0, cy = -1;
    if (!queue.length) {
      const p = prompt(cols);
      const text = p + input, attr = '3'.repeat(p.length) + '2'.repeat(input.length);
      const idx = p.length + cur;
      const n = Math.max(Math.ceil(text.length / cols), Math.floor(idx / cols) + 1, 1);
      for (let i = 0; i < n; i++) tail.push({ t: text.slice(i * cols, (i + 1) * cols), a: attr.slice(i * cols, (i + 1) * cols) });
      cx = idx % cols; cy = Math.floor(idx / cols);
    }
    const total = body.length + tail.length;
    const off = Math.min(scrollOff, Math.max(0, total - rows));
    const first = Math.max(0, total - rows - off);
    for (let y = 0; y < rows; y++) {
      const i = first + y;
      const r = i < body.length ? body[i] : tail[i - body.length];
      if (r) g.put(0, y, r.t, r.a);
    }
    if (cy < 0 || off) return { x: 0, y: 0, on: false };
    const y = body.length + cy - first;
    return { x: cx, y, on: cursorOn && y >= 0 && y < rows };
  }

  const shell = {
    key, tick, render, typeout, flush, push, print, clear, run, prompt, saveHistory,
    get busy() { return queue.length > 0; },
    get history() { return history; },
    get input() { return input; },
    get cursor() { return cur; },
    get scrollback() { return scroll; },
    set input(v) { input = v; cur = v.length; },
  };
  return shell;
}
