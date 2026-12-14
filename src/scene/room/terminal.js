// The text terminal shown on the CRT: its lines, a few commands, and drawing
// with a 3x5 pixel font into a small 2D canvas. Knows nothing about three.js.

const FONT = {
  A:[2,5,7,5,5],B:[6,5,6,5,6],C:[3,4,4,4,3],D:[6,5,5,5,6],E:[7,4,6,4,7],F:[7,4,6,4,4],G:[3,4,5,5,3],H:[5,5,7,5,5],
  I:[7,2,2,2,7],J:[1,1,1,5,2],K:[5,5,6,5,5],L:[4,4,4,4,7],M:[5,7,7,5,5],N:[6,5,5,5,5],O:[2,5,5,5,2],P:[6,5,6,4,4],
  Q:[2,5,5,6,3],R:[6,5,6,5,5],S:[3,4,2,1,6],T:[7,2,2,2,2],U:[5,5,5,5,7],V:[5,5,5,5,2],W:[5,5,7,7,5],X:[5,5,2,5,5],
  Y:[5,5,2,2,2],Z:[7,1,2,4,7],'0':[7,5,5,5,7],'1':[2,6,2,2,7],'2':[6,1,2,4,7],'3':[6,1,2,1,6],'4':[5,5,7,1,1],
  '5':[7,4,6,1,6],'6':[3,4,7,5,7],'7':[7,1,2,2,2],'8':[7,5,7,5,7],'9':[7,5,7,1,6],' ':[0,0,0,0,0],'.':[0,0,0,0,2],
  ',':[0,0,0,2,4],':':[0,2,0,2,0],';':[0,2,0,2,4],'!':[2,2,2,0,2],'?':[6,1,2,0,2],'-':[0,0,7,0,0],'_':[0,0,0,0,7],
  '/':[1,1,2,4,4],'\\':[4,4,2,1,1],"'":[2,2,0,0,0],'"':[5,5,0,0,0],'(':[1,2,2,2,1],')':[4,2,2,2,4],'[':[3,2,2,2,3],
  ']':[6,2,2,2,6],'<':[1,2,4,2,1],'>':[4,2,1,2,4],'=':[0,7,0,7,0],'+':[0,2,7,2,0],'*':[0,5,2,5,0],'#':[5,7,5,7,5],
  '@':[2,5,7,4,3],'$':[3,6,2,3,6],'%':[5,1,2,4,5],'&':[2,5,2,5,3],'~':[0,3,6,0,0],'`':[4,2,0,0,0],'^':[2,5,0,0,0],
  '|':[2,2,2,2,2],'{':[3,2,6,2,3],'}':[6,2,3,2,6],
};
const CELL_W = 4, CELL_H = 6, PAD_X = 2, PAD_Y = 2;

const REPLIES = {
  HELP: ['TRY LS, WHOAMI, DATE, HELLO, COFFEE, SAVER OR CLEAR.'],
  COFFEE: ['*SIP* STILL WARM.'],
  LS: ['WRITING/', 'PROJECTS/', 'ABOUT.TXT'],
  DIR: ['WRITING/', 'PROJECTS/', 'ABOUT.TXT'],
  WHOAMI: ['A KIND VISITOR.'],
  HELLO: ['HI THERE!'], HI: ['HI THERE!'],
  'CAT ABOUT.TXT': ['ADAM WRITES SOFTWARE AND WALKS TRAILS.'],
};

export function createTerminal(canvas) {
  const g = canvas.getContext('2d');
  let W = 66, H = 50, COLS = 16, ROWS = 8;
  const state = {
    lines: ['CABIN OS 1.0', '', 'HELLO, VISITOR.', 'TYPE SOMETHING.', ''],
    input: '',
    cursorOn: true,
    dirty: true,
    now: 0, lastActive: -Infinity, saver: true, lastFrame: -1,   // start on the screensaver; the first key wakes the terminal
  };
  const IDLE = 20;                       // seconds of quiet before the screensaver

  // The canvas size in texels; the caller matches it to the scene's pixel size.
  function resize(w, h) {
    w = Math.max(30, w); h = Math.max(22, h);
    if (w === W && h === H && canvas.width === W) return;
    W = w; H = h;
    COLS = Math.floor((W - PAD_X * 2 + 1) / CELL_W);
    ROWS = Math.floor((H - PAD_Y * 2 + 1) / CELL_H);
    canvas.width = W; canvas.height = H;
    state.dirty = true;
  }

  // Word wrap to the current width, breaking long words if needed.
  function wrap(text) {
    if (!text.length) return [''];
    const out = []; let line = '';
    for (const word of text.split(' ')) {
      let w = word;
      while (w.length > COLS) { if (line) { out.push(line); line = ''; } out.push(w.slice(0, COLS)); w = w.slice(COLS); }
      if (!line) line = w;
      else if (line.length + 1 + w.length <= COLS) line += ' ' + w;
      else { out.push(line); line = w; }
    }
    out.push(line);
    return out;
  }

  function run(raw) {
    const cmd = raw.trim().toUpperCase().replace(/\s+/g, ' ');
    state.lines.push('>' + raw);
    if (!cmd) return;
    if (cmd === 'CLEAR' || cmd === 'CLS') { state.lines = []; return; }
    if (cmd === 'SAVER') { state.lines.push('ZZZ...'); state.lastActive = state.now - IDLE + 1.2; return; }
    if (cmd === 'DATE') {
      state.lines.push(new Date().toLocaleString('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit' }).toUpperCase());
    } else {
      state.lines.push(...(REPLIES[cmd] || ['HMM. TRY HELP.']));
    }
    if (state.lines.length > 200) state.lines.splice(0, state.lines.length - 200);
  }

  function wake() { state.lastActive = state.now; if (state.saver) { state.saver = false; state.dirty = true; } }
  // Called every frame: starts and animates the screensaver after a quiet spell.
  function tick(t) {
    state.now = t;
    const on = t - state.lastActive > IDLE;
    if (on !== state.saver) { state.saver = on; state.dirty = true; }
    if (on && t - state.lastFrame > 0.22) state.dirty = true;
  }
  function type(ch) { wake(); state.input += ch.toUpperCase().slice(0, 1); state.cursorOn = true; state.dirty = true; }
  function backspace() { wake(); state.input = state.input.slice(0, -1); state.dirty = true; }
  function enter() { wake(); run(state.input); state.input = ''; state.dirty = true; }
  function setCursor(on) { if (!state.saver && on !== state.cursorOn) { state.cursorOn = on; state.dirty = true; } }

  // A tiny pixel-art mountain at dusk: twinkling stars, a drifting sun, snow on the peak, pines.
  function drawSaver(t) {
    const horizon = Math.floor(H * 0.74);
    const bands = ['#1a0e05', '#2a1608', '#3d200b', '#5a2f0f', '#7d4113', '#a65a1a'];
    bands.forEach((c, i) => { g.fillStyle = c; g.fillRect(0, Math.floor(i * horizon / bands.length), W, Math.ceil(horizon / bands.length) + 1); });
    for (let i = 0; i < 14; i++) {
      const sx = (i * 37 + 11) % W, sy = (i * 53 + 5) % Math.floor(H * 0.35);
      if ((Math.floor(t * 1.5) + i) % 4) { g.fillStyle = '#ffd9a0'; g.fillRect(sx, sy, 1, 1); }
    }
    const sunX = Math.floor(W * 0.78 - Math.sin(t * 0.05) * 3), sunY = Math.floor(H * 0.3 + Math.sin(t * 0.07) * 2), sr = Math.max(3, Math.floor(H * 0.09));
    g.fillStyle = '#7d4113'; g.fillRect(sunX - sr - 1, sunY - 1, sr * 2 + 2, 3);
    g.fillStyle = '#ffd27a';
    for (let dy = -sr; dy <= sr; dy++) { const dx = Math.floor(Math.sqrt(sr * sr - dy * dy)); g.fillRect(sunX - dx, sunY + dy, dx * 2 + 1, 1); }
    // Clouds drift slowly across.
    g.fillStyle = '#c9742a';
    for (let i = 0; i < 2; i++) { const cx = Math.floor(((t * 1.2 + i * W * 0.55) % (W + 16)) - 8); g.fillRect(cx, Math.floor(H * (0.2 + i * 0.12)), 8, 1); g.fillRect(cx + 2, Math.floor(H * (0.2 + i * 0.12)) - 1, 4, 1); }
    const px = Math.floor(W * 0.38), peak = Math.floor(H * 0.2);
    for (let x = 0; x < W; x++) {                          // far ridge, then the main mountain
      const far = horizon - Math.floor(H * 0.18 + Math.abs(Math.sin(x * 0.21)) * 3 - (x > W * 0.55 ? 2 : 0));
      g.fillStyle = '#8a4a1a'; g.fillRect(x, far, 1, horizon - far + 1);
      const m = peak + Math.floor(Math.abs(x - px) * 0.95 + Math.sin(x * 0.9) * 0.8);
      if (m < horizon) {
        g.fillStyle = x < px ? '#e0903a' : '#9a521c'; g.fillRect(x, m, 1, horizon - m + 1);
        if (m < peak + Math.floor(H * 0.15)) { g.fillStyle = x < px ? '#ffe9b8' : '#e8b878'; g.fillRect(x, m, 1, Math.floor(H * 0.1) - (x % 3 === 0 ? 1 : 0) - Math.floor(Math.abs(x - px) * 0.3)); }
      }
    }
    g.fillStyle = '#120a04'; g.fillRect(0, horizon, W, H - horizon);   // lake shore and pines
    for (let x = 1; x < W; x += 5) {
      const h = 5 + ((x * 7) % 4);
      for (let k = 0; k < h; k++) { const hw = Math.floor(k / 2); g.fillRect(x - hw, horizon - h + k + 1, hw * 2 + 1, 1); }
    }
    g.fillStyle = '#a65a1a'; g.globalAlpha = 0.5;                     // shimmer on the water
    for (let y = horizon + 2; y < H - 1; y += 3) g.fillRect(sunX - 2 + ((y + Math.floor(t * 2)) % 3), y, 3, 1);
    g.globalAlpha = 1;
  }

  function draw() {
    if (!state.dirty) return;
    if (state.saver) { drawSaver(state.now); state.lastFrame = state.now; finish(); return; }
    g.fillStyle = '#1d1206'; g.fillRect(0, 0, W, H);
    const shown = state.lines.flatMap(wrap);
    // The input line scrolls sideways so the cursor stays visible.
    const inputLine = ('>' + state.input).slice(-(COLS - 1));
    const visible = [...shown, inputLine].slice(-ROWS);
    g.fillStyle = '#ffb547';
    visible.forEach((text, r) => {
      [...text].forEach((ch, i) => {
        const glyph = FONT[ch] || FONT[ch.toUpperCase()] || FONT['?'];
        for (let y = 0; y < 5; y++) for (let x = 0; x < 3; x++) {
          if (glyph[y] & (4 >> x)) g.fillRect(PAD_X + i * CELL_W + x, PAD_Y + r * CELL_H + y, 1, 1);
        }
      });
      if (r === visible.length - 1 && state.cursorOn) g.fillRect(PAD_X + text.length * CELL_W, PAD_Y + r * CELL_H, 3, 5);
    });
    finish();
  }

  function finish() {
    // Scanlines, rounded corners and a dim border.
    g.fillStyle = 'rgba(0,0,0,0.22)';
    for (let y = 1; y < H; y += 2) g.fillRect(0, y, W, 1);
    g.fillStyle = '#7a4c16';
    g.globalAlpha = 0.35;
    g.fillRect(0, 0, W, 1); g.fillRect(0, H - 1, W, 1); g.fillRect(0, 0, 1, H); g.fillRect(W - 1, 0, 1, H);
    g.globalAlpha = 1;
    g.fillStyle = '#0e0803';
    for (const [cx, cy] of [[0, 0], [W - 1, 0], [0, H - 1], [W - 1, H - 1]]) {
      const sx = cx ? -1 : 1, sy = cy ? -1 : 1;
      g.fillRect(cx, cy, 1, 1); g.fillRect(cx + sx, cy, 1, 1); g.fillRect(cx, cy + sy, 1, 1);
    }
    state.dirty = false;
  }

  return { resize, type, backspace, enter, setCursor, draw, wake, tick, animating: () => state.saver, size: () => [W, H] };
}
