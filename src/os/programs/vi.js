// vi: the editor everyone gets stuck in. It swallows every key; only `:q`,
// `:q!`, `:wq`, `:x` (and ZZ) get you out. Nothing is ever saved: it's a trap,
// not an editor. `i` lets you type for the fun of it.

const QUIT = new Set(['q', 'q!', 'wq', 'wq!', 'x', 'x!', 'qa', 'qa!', 'wqa', 'xa', 'quit', 'quit!', 'exit']);
const ESC_LINE = "you're in vim now. we're all in vim now.";

export function createVi(file = '') {
  let api, mode = 'normal', cmd = '', status = file ? `"${file}" [New File]` : '', lastZ = false, stray = 0;
  const text = [''];

  function quit() { api.quit(); }
  function hint() { if (++stray >= 6 && stray % 6 === 0) status = 'hint: type :q! and press Enter'; }

  const vi = {
    name: 'vi',
    animating: false,
    busy: false,
    start(a) { api = a; },
    key(ev) {
      const k = ev.key;
      if (ev.ctrl && k.toLowerCase() === 'c') {
        status = 'Type  :qa!  and press <Enter> to abandon all changes and exit Vim';
        mode = mode === 'insert' ? 'normal' : mode; cmd = '';
      } else if (mode === 'command') {
        if (k === 'Enter') {
          const c = cmd.trim();
          mode = 'normal'; cmd = '';
          if (QUIT.has(c)) { quit(); return true; }
          if (c === 'w' || c.startsWith('w ')) status = "E212: Can't open file for writing (it's a pencil-only cabin)";
          else if (c === 'help' || c === 'h') status = 'E149: Sorry, no help for this. (try :q!)';
          else if (c) status = `E492: Not an editor command: ${c}`;
          hint();
        } else if (k === 'Escape') { mode = 'normal'; cmd = ''; status = ESC_LINE; }
        else if (k === 'Backspace') { if (!cmd) mode = 'normal'; else cmd = cmd.slice(0, -1); }
        else if (k.length === 1 && !ev.ctrl && !ev.alt && cmd.length < 40) cmd += k;
      } else if (mode === 'insert') {
        if (k === 'Escape') { mode = 'normal'; status = ESC_LINE; }
        else if (k === 'Enter') { if (text.length < 200) text.push(''); }
        else if (k === 'Backspace') {
          const last = text.length - 1;
          if (text[last]) text[last] = text[last].slice(0, -1); else if (last > 0) text.pop();
        } else if (k.length === 1 && !ev.ctrl && !ev.alt && text[text.length - 1].length < 200) text[text.length - 1] += k;
      } else {
        if (k === ':') { mode = 'command'; cmd = ''; status = ''; }
        else if (k === 'Escape') status = ESC_LINE;
        else if (k === 'Z') { if (lastZ) { quit(); return true; } lastZ = true; return true; }
        else if (k === 'i' || k === 'a' || k === 'o' || k === 'A' || k === 'I' || k === 'O') { mode = 'insert'; status = '-- INSERT --'; if (k === 'o' || k === 'O') text.push(''); }
        else if (k.length === 1) { status = ''; hint(); }
      }
      lastZ = false;
      api.invalidate();
      return true;            // nothing gets out, not even Escape
    },
    tick() {},
    render(g) {
      const body = g.rows - 1;
      const shown = text.slice(Math.max(0, text.length - body));
      for (let y = 0; y < body; y++) {
        if (y < shown.length) g.put(0, y, shown[y].slice(-g.cols), '2');
        else g.put(0, y, '~', '1');
      }
      const y = g.rows - 1;
      if (mode === 'command') {
        const s = (':' + cmd).slice(-(g.cols - 1));
        g.put(0, y, s, '3');
        return { x: s.length, y, on: true };
      }
      g.put(0, y, status.slice(0, g.cols), status === ESC_LINE || status.startsWith('-- ') ? '3' : '2');
      const ly = shown.length - 1, lx = Math.min(g.cols - 1, shown[ly].length);
      return { x: lx, y: ly, on: true };
    },
    get mode() { return mode; },
    get status() { return status; },
  };
  return vi;
}
