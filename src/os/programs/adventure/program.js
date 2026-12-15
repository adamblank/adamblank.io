// adventure on the CRT: a status line (where you are, score, moves), the
// scrolling transcript, and a prompt. The world is loaded (and parsed) only
// when the game starts: `load` returns a promise of the world data.

import { wrapLine, clean, pad } from '../../screen.js';
import { createGame } from './engine.js';

const MAX_LINES = 400, MAX_INPUT = 120;

export function createAdventure({ load, world = null, storage = null, call = () => ({ ok: false }), rand = Math.random, fresh = false } = {}) {
  let api, game = null, error = '';
  let lines = [], wrapped = [], wrapCols = -1;
  let input = '', history = [], histIdx = 0, scrollOff = 0;

  function push(ls) {
    for (const l of ls) lines.push({ t: clean(l.t), a: l.a.length === l.t.length ? l.a : l.a.slice(0, l.t.length).padEnd(l.t.length, '2') });
    if (lines.length > MAX_LINES) lines.splice(0, lines.length - MAX_LINES);
    wrapCols = -1;
    scrollOff = 0;
    api?.invalidate();
  }

  function begin(data) {
    game = createGame(data, { storage, call, rand });
    push(game.start({ resume: !fresh }));
  }

  function submit() {
    const line = input.trim();
    input = '';
    push([{ t: '> ' + line, a: '3' + '3' + '2'.repeat(line.length) }]);
    if (!line) return;
    if (history[history.length - 1] !== line) history.push(line);
    if (history.length > 50) history.shift();
    histIdx = history.length;
    const out = game.input(line);
    if (game.quit) { api.quit(); return; }
    push(out);
    push([{ t: '', a: '' }]);
  }

  const adv = {
    name: 'adventure',
    animating: false,
    busy: false,
    start(a) {
      api = a;
      if (world) { begin(world); return; }
      push([{ t: 'Loading the valley...', a: '1' }]);
      Promise.resolve().then(load).then(data => { lines = []; begin(data); }, e => { error = String(e && e.message || e); api.invalidate(); });
    },
    key(ev) {
      const k = ev.key;
      if (ev.ctrl && (k === 'c' || k === 'C')) { api.quit(); return true; }
      if (!game) { if (k === 'Escape' || k === 'q') api.quit(); return true; }
      if (k === 'Escape') {
        if (input) { input = ''; api.invalidate(); return true; }
        return false;                              // let the scene stand up; the game keeps its place
      }
      if (k === 'Enter') submit();
      else if (k === 'Backspace') input = input.slice(0, -1);
      else if (k === 'ArrowUp') { if (histIdx > 0) { histIdx--; input = history[histIdx]; } }
      else if (k === 'ArrowDown') { if (histIdx < history.length) { histIdx++; input = history[histIdx] || ''; } }
      else if (k === 'PageUp') scrollOff += 5;
      else if (k === 'PageDown') scrollOff = Math.max(0, scrollOff - 5);
      else if (k === 'End') scrollOff = 0;
      else if (k.length === 1 && !ev.ctrl && !ev.alt && !ev.meta) { if (input.length < MAX_INPUT) input += clean(k); }
      else return true;
      api.invalidate();
      return true;
    },
    tick() {},
    render(g) {
      const W = g.cols, H = g.rows;
      // The status line.
      let st = game ? game.status() : { room: 'adventure', score: 0, max: 0, moves: 0 };
      let right = '';
      if (game) right = W >= 44 ? `score ${st.score}/${st.max}  moves ${st.moves} ` : W >= 28 ? `${st.score}/${st.max} ` : '';
      const left = ' ' + st.room;
      g.bar(0, pad(left, Math.max(0, W - right.length)) + right, '4');
      if (error) { g.put(0, 2, `couldn't load: ${error}`.slice(0, W), '2'); return null; }
      // The transcript, wrapped to the width, bottom-aligned above the prompt.
      if (wrapCols !== W) {
        wrapped = [];
        for (const l of lines) wrapLine({ ...l, a: l.a || '2' }, W, wrapped);
        wrapCols = W;
      }
      const view = H - 2;
      const maxOff = Math.max(0, wrapped.length - view);
      if (scrollOff > maxOff) scrollOff = maxOff;
      const start = Math.max(0, wrapped.length - view - scrollOff);
      for (let y = 0; y < view; y++) {
        const r = wrapped[start + y];
        if (r) g.put(0, 1 + y, r.t, r.a || '2');
      }
      // The prompt: the end of the input when it's longer than the line.
      const y = H - 1;
      if (scrollOff) { g.bar(y, ` -- more below: PgDn --`, '1'); return null; }
      const prompt = '> ';
      const room = W - prompt.length - 1;
      const shown = input.length > room ? input.slice(input.length - room) : input;
      g.put(0, y, prompt, '3');
      g.put(prompt.length, y, shown, '2');
      return { x: prompt.length + shown.length, y, on: true };
    },
    // For tests.
    get game() { return game; },
    get transcript() { return lines.map(l => l.t); },
  };
  return adv;
}
