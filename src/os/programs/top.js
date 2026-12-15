// top: the process table from `ps`, refreshed every second until q.

import { sceneNow, processes, processLines, psHeader } from '../commands/procs.js';

const two = n => String(n).padStart(2, '0');

export function createTop(ctx) {
  let api, last = -Infinity, rows = [], cpu = [], s = null, scroll = 0, view = 1;

  function refresh() {
    s = sceneNow(ctx);
    rows = processes(ctx, s);
    cpu = rows.map(([, name, run]) => (!run ? 0 : name === 'sh' ? 0.3 : name === 'train' ? 12 + ctx.rand() * 9 : name === 'init' ? 0.1 : 0.5 + ctx.rand() * 4));
  }

  const top = {
    name: 'top',
    animating: true,
    busy: false,
    start(a) { api = a; refresh(); },
    key(ev) {
      const k = ev.key.toLowerCase();
      if (k === 'q' || k === 'escape' || (ev.ctrl && k === 'c')) api.quit();
      else if (k === ' ' || k === 'enter') { refresh(); api.invalidate(); }
      else if (k === 'arrowdown' || k === 'j' || k === 'pagedown') { scroll += k === 'pagedown' ? view : 1; api.invalidate(); }
      else if (k === 'arrowup' || k === 'k' || k === 'pageup') { scroll = Math.max(0, scroll - (k === 'pageup' ? view : 1)); api.invalidate(); }
      return true;
    },
    tick(t) {
      if (t - last >= 1 || t < last) { last = t; refresh(); api.invalidate(); }
    },
    render(g) {
      const d = ctx.now(), up = Math.floor(ctx.os.uptime() / 60);
      const running = rows.filter(r => r[2]).length;
      const head = [
        `top - ${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())} up ${up} min, 1 visitor, load 0.08`,
        `Tasks: ${rows.length} total, ${running} running, ${rows.length - running} sleeping`,
      ];
      if (s.coffee !== null || s.moon) head.push([s.coffee !== null ? `Coffee: ${Math.round(s.coffee * 100)}%` : '', s.moon ? `Moon: ${s.moon}` : ''].filter(Boolean).join('   '));
      // A short screen (the standing console) keeps only the clock line, and scrolls the table.
      const compact = g.rows < 14;
      let y = 0;
      for (const h of compact ? head.slice(0, 1) : head) g.put(0, y++, h.slice(0, g.cols), '2');
      if (!compact) y++;
      const hd = psHeader(g.cols, true);
      if (hd) g.bar(y++, hd, '4');
      const lines = processLines(rows, g.cols, cpu);
      view = Math.max(1, g.rows - 1 - y);
      scroll = Math.max(0, Math.min(scroll, lines.length - view));
      for (const l of lines.slice(scroll)) { if (y >= g.rows - 1) break; g.put(0, y++, l.t.slice(0, g.cols), l.a); }
      g.bar(g.rows - 1, lines.length > view ? ' q quit  arrows scroll' : ' q quit   space refresh', '4');
      return null;
    },
  };
  return top;
}
