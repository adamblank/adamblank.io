// Text helpers for the CRT: the allowed characters, word wrapping with
// attributes, column layout, and a small character grid for full-screen
// programs. See README.md for the frame format.

export const SPECIAL = '█▀▄·•─│┌┐└┘';
const ALLOWED = new Set(SPECIAL);
for (let c = 32; c < 127; c++) ALLOWED.add(String.fromCharCode(c));

export const isAllowed = ch => ALLOWED.has(ch);

// Replaces anything the renderer can't draw: tabs become spaces, the rest '?'.
export function clean(s) {
  s = String(s);
  let ok = true;
  for (const ch of s) if (!ALLOWED.has(ch)) { ok = false; break; }
  if (ok) return s;
  let out = '';
  for (const ch of s) out += ch === '\t' ? '    ' : ALLOWED.has(ch) ? ch : '?';
  return out;
}

export const pad = (s, n) => (s.length >= n ? s.slice(0, n) : s + ' '.repeat(n - s.length));

function attrFor(a, from, to) {
  return a.length === 1 ? a.repeat(to - from) : a.slice(from, to);
}

// One scrollback line is { t: text, a: attr char or a string as long as t,
// h: hanging indent for continuation rows (optional) }. Wraps it into rows no
// wider than `cols`, at spaces where possible; continuation rows keep the
// line's own leading indent (or `h`). `chars: true` breaks anywhere (echoed input).
export function wrapLine(line, cols, out = []) {
  const t = line.t, a = line.a || '2';
  if (t.length <= cols) { out.push({ t, a: attrFor(a, 0, t.length) }); return out; }
  if (line.chars) {                     // typed input: break anywhere, like the prompt did
    for (let i = 0; i < t.length; i += cols) out.push({ t: t.slice(i, i + cols), a: attrFor(a, i, Math.min(t.length, i + cols)) });
    return out;
  }
  let ind = line.h ?? /^ */.exec(t)[0].length;
  if (ind > cols / 2) ind = cols >= 8 ? 2 : 0;
  const lead = ' '.repeat(ind), leadA = '2'.repeat(ind);
  let i = 0, first = true;
  while (i < t.length) {
    const avail = first ? cols : cols - ind;
    const pre = first ? '' : lead, preA = first ? '' : leadA;
    if (t.length - i <= avail) { out.push({ t: pre + t.slice(i), a: preA + attrFor(a, i, t.length) }); break; }
    let brk = t.lastIndexOf(' ', i + avail);
    let end, next;
    if (brk > i + (first ? ind : 0)) { end = brk; next = brk + 1; } else { end = i + avail; next = end; }
    out.push({ t: pre + t.slice(i, end), a: preA + attrFor(a, i, end) });
    i = next;
    while (t[i] === ' ' && i < t.length) i++;
    first = false;
  }
  return out;
}

// Lays names out in columns across `cols`, like ls.
export function columns(names, cols) {
  if (!names.length) return [];
  const w = Math.max(...names.map(n => n.length)) + 2;
  const per = Math.max(1, Math.floor((cols + 2) / w));
  if (per === 1) return names.slice();
  const rows = Math.ceil(names.length / per);
  const out = [];
  for (let r = 0; r < rows; r++) {
    let line = '';
    for (let c = 0; c < per; c++) {
      const n = names[c * rows + r];
      if (n === undefined) continue;
      const last = (c + 1) * rows + r >= names.length;
      line += last ? n : pad(n, w);
    }
    out.push(line.trimEnd());
  }
  return out;
}

// A cols x rows grid of characters and attributes, for full-screen programs.
export class Grid {
  constructor(cols, rows) { this.resize(cols, rows); }
  resize(cols, rows) { this.cols = cols; this.rows = rows; this.clear(); }
  clear(attr = '0') {
    if (this.ch && this.ch.length === this.rows && this.ch[0]?.length === this.cols) {
      for (let y = 0; y < this.rows; y++) { this.ch[y].fill(' '); this.at[y].fill(attr); }
      return;
    }
    this.ch = []; this.at = [];
    for (let y = 0; y < this.rows; y++) { this.ch.push(new Array(this.cols).fill(' ')); this.at.push(new Array(this.cols).fill(attr)); }
  }
  put(x, y, str, attr = '2') {
    if (y < 0 || y >= this.rows) return;
    str = clean(str);
    let i = 0;
    for (const ch of str) {
      const cx = x + i++;
      if (cx < 0) continue;
      if (cx >= this.cols) break;
      this.ch[y][cx] = ch;
      this.at[y][cx] = attr.length === 1 ? attr : (attr[i - 1] || '2');
    }
  }
  // A whole row, padded to the width (used for status bars).
  bar(y, str, attr = '4') { this.put(0, y, pad(clean(str), this.cols), attr); }
  frame(mode = 'text', cursor = { x: 0, y: 0, on: false }) {
    return {
      mode, cols: this.cols, rows: this.rows,
      lines: this.ch.map(r => r.join('')),
      attrs: this.at.map(r => r.join('')),
      cursor,
    };
  }
}

// Splits text into lines, cleaned for the screen.
export const lines = text => clean(text).split('\n');
