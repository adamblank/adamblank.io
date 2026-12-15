// sl: the steam locomotive you get for typing `ls` too fast. The D51 and its
// coal car chug across the screen from right to left, wheels turning and smoke
// puffing, then the shell comes back. Any key skips it.

const ENGINE = [
  '      ====        ________                ___________ ',
  '  _D _|  |_______/        \\__I_I_____===__|_________| ',
  '   |(_)---  |   H\\________/ |   |        =|___ ___|   ',
  '   /     |  |   H  |  |     |   |         ||_| |_||   ',
  '  |      |  |   H  |__--------------------| [___] |   ',
  '  | ________|___H__/__|_____/[][]~\\_______|       |   ',
  '  |/ |   |-----------I_____I [][] []  D   |=======|__ ',
];
const WHEELS = [
  ['__/ =| o |=-~~\\  /~~\\  /~~\\  /~~\\ ____Y___________|__ ',
    ' |/-=|___|=    ||    ||    ||    |_____/~\\___/        ',
    '  \\_/      \\O=====O=====O=====O_/      \\_/            '],
  ['__/ =| o |=-~~\\  /~~\\  /~~\\  /~~\\ ____Y___________|__ ',
    ' |/-=|___|=O=====O=====O=====O   |_____/~\\___/        ',
    '  \\_/      \\__/  \\__/  \\__/  \\__/      \\_/            '],
  ['__/ =| o |=-O=====O=====O=====O \\ ____Y___________|__ ',
    ' |/-=|___|=    ||    ||    ||    |_____/~\\___/        ',
    '  \\_/      \\__/  \\__/  \\__/  \\__/      \\_/            '],
];
const COAL = [
  '                              ',
  '                              ',
  '    _________________         ',
  '   _|                \\_____A  ',
  ' =|                        |  ',
  ' -|                        |  ',
  '__|________________________|_ ',
  '|__________________________|_ ',
  '   |_D__D__D_|  |_D__D__D_|   ',
  '    \\_/   \\_/    \\_/   \\_/    ',
];
const SMOKE = ['(   )', '(  )', '( )', '()', 'O', '.'];
export const SL_WIDTH = ENGINE[0].length + COAL[0].length;
const HEIGHT = ENGINE.length + 3;   // engine and wheels
const UP = 4;                        // rows of smoke above the chimney

export function createSl({ seconds = 6 } = {}) {
  let api, start = null, x = null, t0 = 0, cols = 40, done = false;
  const puffs = [];                   // { x, age } in screen columns
  let lastPuff = -1;

  function speed() { return Math.max(18, (cols + SL_WIDTH) / seconds); }

  const sl = {
    name: 'sl',
    animating: true,
    busy: true,
    start(a) { api = a; cols = api.size()[0]; },
    key() { if (!done) { done = true; api.quit(); } return true; },
    tick(t) {
      if (done) return;
      if (start === null) { start = t; t0 = t; }
      if (t < t0) start = t;           // the clock jumped back
      t0 = t;
      [cols] = api.size();
      const el = t - start;
      x = Math.round(cols - el * speed());
      // A puff every few columns, from the chimney (column 7 of the engine).
      const step = Math.floor(el * speed() / 4);
      if (step !== lastPuff) { lastPuff = step; puffs.push({ x: x + 7, born: el }); if (puffs.length > 24) puffs.shift(); }
      if (x < -SL_WIDTH - 6) { done = true; api.quit(); return; }
      api.invalidate();
    },
    render(g) {
      cols = g.cols;
      const px = x ?? cols;
      // Centred with room for the smoke; on a short screen the wheels stay and the top is cut.
      const y0 = g.rows >= HEIGHT + UP ? Math.max(UP, Math.floor((g.rows - HEIGHT) / 2) + 1) : g.rows - HEIGHT;
      const frame = WHEELS[((Math.floor(-px / 2) % 3) + 3) % 3];
      const body = [...ENGINE, ...frame];
      body.forEach((l, i) => g.put(px, y0 + i, l, i < ENGINE.length ? '3' : '2'));
      COAL.forEach((l, i) => g.put(px + ENGINE[0].length, y0 + body.length - COAL.length + i, l, '2'));
      const now = t0 - (start ?? t0);
      for (const p of puffs) {
        const age = now - p.born, k = Math.min(SMOKE.length - 1, Math.floor(age * 3));
        const y = y0 - 1 - Math.min(UP - 1, Math.floor(age * 2.5));
        if (y >= 0 && age < 2.2) g.put(p.x + Math.floor(age * 3), y, SMOKE[k], '1');
      }
      return null;
    },
    get x() { return x; },
  };
  return sl;
}
