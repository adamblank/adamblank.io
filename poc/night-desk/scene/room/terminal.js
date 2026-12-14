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
  HELP: ['TRY LS, WHOAMI, DATE, HELLO OR CLEAR.'],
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
  };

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
    if (cmd === 'DATE') {
      state.lines.push(new Date().toLocaleString('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit' }).toUpperCase());
    } else {
      state.lines.push(...(REPLIES[cmd] || ['HMM. TRY HELP.']));
    }
    if (state.lines.length > 200) state.lines.splice(0, state.lines.length - 200);
  }

  function type(ch) { state.input += ch.toUpperCase().slice(0, 1); state.cursorOn = true; state.dirty = true; }
  function backspace() { state.input = state.input.slice(0, -1); state.dirty = true; }
  function enter() { run(state.input); state.input = ''; state.dirty = true; }
  function setCursor(on) { if (on !== state.cursorOn) { state.cursorOn = on; state.dirty = true; } }

  function draw() {
    if (!state.dirty) return;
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
    // Scanlines and a dim border.
    g.fillStyle = 'rgba(0,0,0,0.22)';
    for (let y = 1; y < H; y += 2) g.fillRect(0, y, W, 1);
    g.fillStyle = '#7a4c16';
    g.globalAlpha = 0.35;
    g.fillRect(0, 0, W, 1); g.fillRect(0, H - 1, W, 1); g.fillRect(0, 0, 1, H); g.fillRect(W - 1, 0, 1, H);
    g.globalAlpha = 1;
    state.dirty = false;
  }

  return { resize, type, backspace, enter, setCursor, draw, size: () => [W, H] };
}
