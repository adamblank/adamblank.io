// A stand-in for the Cabin OS (see README.md), so the renderer and the sit-down
// camera move can be built before the real OS exists. It honours the contract:
// keys in, a text frame out. Commands: help, sit, exit, fill, look, saver, clear;
// anything else is echoed.
const IDLE = 20;                         // seconds of quiet before the screensaver

export function createOS(host = {}) {
  let cols = 16, rows = 8, now = 0, lastActive = -Infinity, saver = true;
  let input = '', fill = false, dirty = true, frame = null, blinkOn = true;
  const log = [['CABIN OS (mock)', '3'], ['', '2'], ['Hello, visitor.', '2'], ['Type something.', '1'], ['', '2']];
  const say = (text, a = '2') => log.push([text, a]);

  function wrap(text) {
    const out = [];
    for (let s = text; ; s = s.slice(cols)) { out.push(s.slice(0, cols)); if (s.length <= cols) break; }
    return out;
  }
  function run(cmd) {
    say('$ ' + cmd, '3');
    const c = cmd.trim().toLowerCase();
    if (!c) return;
    if (c === 'help') say('help sit exit fill look saver clear', '2');
    else if (c === 'sit') { say('You pull up the chair.', '1'); host.sit?.(); }
    else if (c === 'exit') { say('You get up.', '1'); host.stand?.(); }
    else if (c === 'look') { say('You glance out the window...', '1'); host.glance?.(4); }
    else if (c === 'fill') fill = true;
    else if (c === 'clear') log.length = 0;
    else if (c === 'saver') lastActive = now - IDLE + 1;
    else say('you typed: ' + cmd, '2');
  }
  const changed = () => { dirty = true; frame = null; };

  // A test card: a box, every printable character and every attribute.
  function fillFrame() {
    const lines = [], attrs = [];
    const ascii = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('') + '█▀▄·•─│┌┐└┘';
    for (let r = 0; r < rows; r++) {
      let s, a;
      const inner = t => '│' + t.padEnd(cols - 2).slice(0, cols - 2) + '│';
      if (r === 0) { s = '┌' + '─'.repeat(cols - 2) + '┐'; a = '3'.repeat(cols); }
      else if (r === rows - 1) { s = '└' + '─'.repeat(cols - 2) + '┘'; a = '3'.repeat(cols); }
      else if (r === 1) {
        const segs = [['│ ', '2'], ['dim ', '1'], ['normal ', '2'], ['bright', '3'], [' ', '2'], ['inverse', '4'], [' hidden:', '2'], ['xxxx', '0']];
        s = segs.map(([t]) => t).join(''); a = segs.map(([t, k]) => k.repeat(t.length)).join('');
        s = inner(s.slice(1)); a = a.padEnd(cols - 1, '2').slice(0, cols - 1) + '2';
      } else if (r === 2) { s = inner(' The quick brown fox jumps over the lazy dog. gjpqy, 0123456789'); a = '2'.repeat(cols); }
      else { const k = ((r - 3) * (cols - 2)) % ascii.length; s = inner((ascii + ascii).slice(k, k + cols - 2)); a = String(1 + (r % 4)).repeat(cols); }
      lines.push(s.padEnd(cols).slice(0, cols)); attrs.push(a.padEnd(cols, '2').slice(0, cols));
    }
    return { mode: 'text', cols, rows, lines, attrs, cursor: { x: 0, y: 0, on: false } };
  }

  function build() {
    if (saver) return { mode: 'saver', cols, rows, lines: Array(rows).fill(' '.repeat(cols)), attrs: Array(rows).fill('0'.repeat(cols)), cursor: { x: 0, y: 0, on: false } };
    if (fill) return fillFrame();
    const out = [];
    for (const [text, a] of log) for (const l of wrap(text)) out.push([l, a]);
    // The prompt line scrolls sideways so the cursor stays visible.
    const prompt = ('$ ' + input).slice(-(cols - 1));
    out.push([prompt, '2']);
    const shown = out.slice(-rows);
    while (shown.length < rows) shown.push(['', '2']);
    const cy = Math.min(out.length, rows) - 1;
    return {
      mode: 'text', cols, rows,
      lines: shown.map(([l]) => l.padEnd(cols)), attrs: shown.map(([l, a]) => (l.startsWith('$ ') ? '33' + a.repeat(cols - 2) : a.repeat(cols))),
      cursor: { x: prompt.length, y: cy, on: blinkOn },
    };
  }

  return {
    key(ev) {
      const k = ev.key;
      lastActive = now;
      if (saver) { saver = false; changed(); }
      if (fill) { fill = false; changed(); return true; }
      if (ev.ctrl && (k === 'c' || k === 'C')) { say('$ ' + input + '^C', '3'); input = ''; changed(); return true; }
      if (ev.ctrl && (k === 'l' || k === 'L')) { log.length = 0; changed(); return true; }
      if (ev.ctrl || ev.meta || ev.alt) return false;
      if (k === 'Enter') { run(input); input = ''; }
      else if (k === 'Backspace') input = input.slice(0, -1);
      else if (k.length === 1) input += k;
      else return false;
      if (log.length > 200) log.splice(0, log.length - 200);
      blinkOn = true; changed();
      return true;
    },
    resize(c, r) { c = Math.max(16, c); r = Math.max(8, r); if (c !== cols || r !== rows) { cols = c; rows = r; changed(); } },
    tick(t) {
      now = t;
      const on = t - lastActive > IDLE;
      if (on !== saver) { saver = on; changed(); }
      const b = t - lastActive < 0.6 || Math.floor(t * 1.8) % 2 === 0;
      if (b !== blinkOn) { blinkOn = b; changed(); }
    },
    frame() { dirty = false; return (frame ??= build()); },
    get dirty() { return dirty; },
    get animating() { return saver; },
    notify() {},
    wake() { lastActive = now; if (saver) { saver = false; changed(); } },
  };
}
