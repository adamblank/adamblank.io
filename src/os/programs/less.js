// less: a pager for long text (files, man pages, long help). Takes lines in
// scrollback form ({ t, a?, h? }) and wraps them to the screen.

import { wrapLine, clean } from '../screen.js';

export function createLess(content, title = '') {
  content = content.map(l => (typeof l === 'string' ? { t: clean(l) } : { ...l, t: clean(l.t) }));
  let api, rows = [], wrappedFor = -1, top = 0, view = 1;
  let searching = null, query = '', message = '';

  function wrapTo(cols) {
    if (wrappedFor === cols) return;
    // Keep roughly the same place when the width changes.
    const frac = rows.length ? top / rows.length : 0;
    rows = [];
    for (const l of content) wrapLine(l, cols, rows);
    top = Math.round(frac * rows.length);
    wrappedFor = cols;
  }
  const maxTop = () => Math.max(0, rows.length - view);
  const go = n => { top = Math.max(0, Math.min(maxTop(), n)); };

  function find(from, dir) {
    if (!query) return;
    const q = query.toLowerCase();
    for (let i = from; i >= 0 && i < rows.length; i += dir) {
      if (rows[i].t.toLowerCase().includes(q)) { go(i); return; }
    }
    message = 'pattern not found';
  }

  const less = {
    name: 'less',
    animating: false,
    busy: false,
    start(a) { api = a; },
    key(ev) {
      const k = ev.key;
      message = '';
      if (searching !== null) {
        if (k === 'Enter') { query = searching; searching = null; find(top, 1); }
        else if (k === 'Escape' || (ev.ctrl && k.toLowerCase() === 'c')) searching = null;
        else if (k === 'Backspace') { if (!searching.length) searching = null; else searching = searching.slice(0, -1); }
        else if (k.length === 1 && !ev.ctrl && !ev.meta && !ev.alt) searching += clean(k);
        api.invalidate();
        return true;
      }
      const page = Math.max(1, view - 1);
      if (k === 'q' || k === 'Q' || k === 'Escape' || (ev.ctrl && k.toLowerCase() === 'c')) { api.quit(); return true; }
      else if (k === 'ArrowDown' || k === 'j' || k === 'Enter' || k === 'e') go(top + 1);
      else if (k === 'ArrowUp' || k === 'k' || k === 'y') go(top - 1);
      else if (k === ' ' || k === 'PageDown' || k === 'f' || k === 'z') {
        if (top >= maxTop() && k === ' ') { api.quit(); return true; }
        go(top + page);
      }
      else if (k === 'b' || k === 'PageUp') go(top - page);
      else if (k === 'd') go(top + (page >> 1 || 1));
      else if (k === 'u') go(top - (page >> 1 || 1));
      else if (k === 'g' || k === 'Home' || k === '<') go(0);
      else if (k === 'G' || k === 'End' || k === '>') go(maxTop());
      else if (k === '/') searching = '';
      else if (k === 'n') find(top + 1, 1);
      else if (k === 'N') find(top - 1, -1);
      else if (k === 'h' || k === 'H') message = 'q quit, space page, / search';
      api.invalidate();
      return true;
    },
    tick() {},
    render(g) {
      view = Math.max(1, g.rows - 1);
      wrapTo(g.cols);
      go(top);
      const q = query.toLowerCase();
      for (let y = 0; y < view; y++) {
        const r = rows[top + y];
        if (!r) { g.put(0, y, '~', '1'); continue; }
        let a = r.a;
        if (q) {
          const low = r.t.toLowerCase();
          let i = low.indexOf(q);
          if (i >= 0) {
            const arr = a.split('');
            while (i >= 0) { for (let j = i; j < i + q.length; j++) arr[j] = '4'; i = low.indexOf(q, i + q.length); }
            a = arr.join('');
          }
        }
        g.put(0, y, r.t, a);
      }
      const y = g.rows - 1;
      if (searching !== null) {
        const s = ('/' + searching).slice(-(g.cols - 1));
        g.put(0, y, s, '3');
        return { x: s.length, y, on: true };
      }
      const end = top >= maxTop();
      const pos = rows.length <= view ? '(all)' : end ? '(END)' : `${Math.round(((top + view) / rows.length) * 100)}%`;
      let s = message || `${title} ${pos}`;
      const hint = '  q to quit';
      if (s.length + hint.length <= g.cols && !message) s += hint;
      if (s.length > g.cols) s = pos;
      g.bar(y, s, '4');
      return null;
    },
    // For tests.
    get top() { return top; },
    get rows() { return rows; },
  };
  return less;
}
