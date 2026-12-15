// Draws the Cabin OS's frame (src/os/README.md) on the CRT: a text grid in amber
// phosphor, or the screensaver, into a small 2D canvas. It knows nothing about
// three.js or the shell; computer.js sizes it and hands it frames.
//
// Two bitmap fonts: a 3x5 capitals font for the tiny screen seen from across the
// room, and a 5x7 font with true lowercase and descenders for when the visitor
// sits down. The font is chosen by how many texels the screen has.

// ---- The small font: 3x5, capitals only, rows as 3-bit numbers (cell 4x6).
const SMALL = {
  A:[2,5,7,5,5],B:[6,5,6,5,6],C:[3,4,4,4,3],D:[6,5,5,5,6],E:[7,4,6,4,7],F:[7,4,6,4,4],G:[3,4,5,5,3],H:[5,5,7,5,5],
  I:[7,2,2,2,7],J:[1,1,1,5,2],K:[5,5,6,5,5],L:[4,4,4,4,7],M:[5,7,7,5,5],N:[6,5,5,5,5],O:[2,5,5,5,2],P:[6,5,6,4,4],
  Q:[2,5,5,6,3],R:[6,5,6,5,5],S:[3,4,2,1,6],T:[7,2,2,2,2],U:[5,5,5,5,7],V:[5,5,5,5,2],W:[5,5,7,7,5],X:[5,5,2,5,5],
  Y:[5,5,2,2,2],Z:[7,1,2,4,7],'0':[7,5,5,5,7],'1':[2,6,2,2,7],'2':[6,1,2,4,7],'3':[6,1,2,1,6],'4':[5,5,7,1,1],
  '5':[7,4,6,1,6],'6':[3,4,7,5,7],'7':[7,1,2,2,2],'8':[7,5,7,5,7],'9':[7,5,7,1,6],' ':[0,0,0,0,0],'.':[0,0,0,0,2],
  ',':[0,0,0,2,4],':':[0,2,0,2,0],';':[0,2,0,2,4],'!':[2,2,2,0,2],'?':[6,1,2,0,2],'-':[0,0,7,0,0],'_':[0,0,0,0,7],
  '/':[1,1,2,4,4],'\\':[4,4,2,1,1],"'":[2,2,0,0,0],'"':[5,5,0,0,0],'(':[1,2,2,2,1],')':[4,2,2,2,4],'[':[3,2,2,2,3],
  ']':[6,2,2,2,6],'<':[1,2,4,2,1],'>':[4,2,1,2,4],'=':[0,7,0,7,0],'+':[0,2,7,2,0],'*':[0,5,2,5,0],'#':[5,7,5,7,5],
  '@':[2,5,7,4,3],'$':[3,6,2,3,6],'%':[5,1,2,4,5],'&':[2,5,2,5,3],'~':[0,3,6,0,0],'`':[4,2,0,0,0],'^':[2,5,0,0,0],
  '|':[2,2,2,2,2],'{':[3,2,6,2,3],'}':[6,2,3,2,6],'·':[0,0,2,0,0],'•':[0,2,7,2,0],
};

// ---- The large font: 5x7 with descenders, drawn as rows of '#' (cell 6x10).
// Capitals and digits sit on rows 0-6 (baseline under row 6), lowercase has a
// five-row x-height (rows 2-6), and g j p q y , _ reach down into rows 7-8.
const LARGE = {
  A:'.###.|#...#|#...#|#####|#...#|#...#|#...#', B:'####.|#...#|#...#|####.|#...#|#...#|####.',
  C:'.###.|#...#|#....|#....|#....|#...#|.###.', D:'####.|#...#|#...#|#...#|#...#|#...#|####.',
  E:'#####|#....|#....|####.|#....|#....|#####', F:'#####|#....|#....|####.|#....|#....|#....',
  G:'.###.|#...#|#....|#.###|#...#|#...#|.####', H:'#...#|#...#|#...#|#####|#...#|#...#|#...#',
  I:'.###.|..#..|..#..|..#..|..#..|..#..|.###.', J:'..###|...#.|...#.|...#.|...#.|#..#.|.##..',
  K:'#...#|#..#.|#.#..|##...|#.#..|#..#.|#...#', L:'#....|#....|#....|#....|#....|#....|#####',
  M:'#...#|##.##|#.#.#|#.#.#|#...#|#...#|#...#', N:'#...#|#...#|##..#|#.#.#|#..##|#...#|#...#',
  O:'.###.|#...#|#...#|#...#|#...#|#...#|.###.', P:'####.|#...#|#...#|####.|#....|#....|#....',
  Q:'.###.|#...#|#...#|#...#|#.#.#|#..#.|.##.#', R:'####.|#...#|#...#|####.|#.#..|#..#.|#...#',
  S:'.####|#....|#....|.###.|....#|....#|####.', T:'#####|..#..|..#..|..#..|..#..|..#..|..#..',
  U:'#...#|#...#|#...#|#...#|#...#|#...#|.###.', V:'#...#|#...#|#...#|#...#|#...#|.#.#.|..#..',
  W:'#...#|#...#|#...#|#.#.#|#.#.#|#.#.#|.#.#.', X:'#...#|#...#|.#.#.|..#..|.#.#.|#...#|#...#',
  Y:'#...#|#...#|.#.#.|..#..|..#..|..#..|..#..', Z:'#####|....#|...#.|..#..|.#...|#....|#####',
  a:'.....|.....|.###.|....#|.####|#...#|.####', b:'#....|#....|#.##.|##..#|#...#|#...#|####.',
  c:'.....|.....|.###.|#....|#....|#...#|.###.', d:'....#|....#|.##.#|#..##|#...#|#...#|.####',
  e:'.....|.....|.###.|#...#|#####|#....|.###.', f:'..##.|.#..#|.#...|###..|.#...|.#...|.#...',
  g:'.....|.....|.####|#...#|#...#|#...#|.####|....#|.###.', h:'#....|#....|#.##.|##..#|#...#|#...#|#...#',
  i:'..#..|.....|.##..|..#..|..#..|..#..|.###.', j:'...#.|.....|..##.|...#.|...#.|...#.|...#.|#..#.|.##..',
  k:'#....|#....|#..#.|#.#..|##...|#.#..|#..#.', l:'.##..|..#..|..#..|..#..|..#..|..#..|.###.',
  m:'.....|.....|##.#.|#.#.#|#.#.#|#.#.#|#.#.#', n:'.....|.....|#.##.|##..#|#...#|#...#|#...#',
  o:'.....|.....|.###.|#...#|#...#|#...#|.###.', p:'.....|.....|####.|#...#|#...#|#...#|####.|#....|#....',
  q:'.....|.....|.####|#...#|#...#|#...#|.####|....#|....#', r:'.....|.....|#.##.|##..#|#....|#....|#....',
  s:'.....|.....|.####|#....|.###.|....#|####.', t:'.#...|.#...|###..|.#...|.#...|.#..#|..##.',
  u:'.....|.....|#...#|#...#|#...#|#..##|.##.#', v:'.....|.....|#...#|#...#|#...#|.#.#.|..#..',
  w:'.....|.....|#...#|#...#|#.#.#|#.#.#|.#.#.', x:'.....|.....|#...#|.#.#.|..#..|.#.#.|#...#',
  y:'.....|.....|#...#|#...#|#...#|#...#|.####|....#|.###.', z:'.....|.....|#####|...#.|..#..|.#...|#####',
  0:'.###.|#...#|#..##|#.#.#|##..#|#...#|.###.', 1:'..#..|.##..|..#..|..#..|..#..|..#..|.###.',
  2:'.###.|#...#|....#|...#.|..#..|.#...|#####', 3:'#####|...#.|..#..|...#.|....#|#...#|.###.',
  4:'...#.|..##.|.#.#.|#..#.|#####|...#.|...#.', 5:'#####|#....|####.|....#|....#|#...#|.###.',
  6:'..##.|.#...|#....|####.|#...#|#...#|.###.', 7:'#####|....#|...#.|..#..|.#...|.#...|.#...',
  8:'.###.|#...#|#...#|.###.|#...#|#...#|.###.', 9:'.###.|#...#|#...#|.####|....#|...#.|.##..',
  '!':'..#..|..#..|..#..|..#..|..#..|.....|..#..', '"':'.#.#.|.#.#.|.#.#.',
  '#':'.#.#.|.#.#.|#####|.#.#.|#####|.#.#.|.#.#.', '$':'..#..|.####|#.#..|.###.|..#.#|####.|..#..',
  '%':'##...|##..#|...#.|..#..|.#...|#..##|...##', '&':'.##..|#..#.|#.#..|.#...|#.#.#|#..#.|.##.#',
  "'":'..#..|..#..|.#...', '(':'...#.|..#..|.#...|.#...|.#...|..#..|...#.', ')':'.#...|..#..|...#.|...#.|...#.|..#..|.#...',
  '*':'.....|..#..|#.#.#|.###.|#.#.#|..#..', '+':'.....|..#..|..#..|#####|..#..|..#..',
  ',':'.....|.....|.....|.....|.....|.##..|..#..|.#...', '-':'.....|.....|.....|#####',
  '.':'.....|.....|.....|.....|.....|.##..|.##..', '/':'.....|....#|...#.|..#..|.#...|#....',
  ':':'.....|.##..|.##..|.....|.##..|.##..', ';':'.....|.##..|.##..|.....|.##..|..#..|.#...',
  '<':'...#.|..#..|.#...|#....|.#...|..#..|...#.', '=':'.....|.....|#####|.....|#####',
  '>':'.#...|..#..|...#.|....#|...#.|..#..|.#...', '?':'.###.|#...#|....#|...#.|..#..|.....|..#..',
  '@':'.###.|#...#|....#|.##.#|#.#.#|#.#.#|.###.', '[':'.###.|.#...|.#...|.#...|.#...|.#...|.###.',
  '\\':'.....|#....|.#...|..#..|...#.|....#', ']':'.###.|...#.|...#.|...#.|...#.|...#.|.###.',
  '^':'..#..|.#.#.|#...#', _:'.....|.....|.....|.....|.....|.....|.....|#####', '`':'.#...|..#..|...#.',
  '{':'..##.|.#...|.#...|#....|.#...|.#...|..##.', '|':'..#..|..#..|..#..|..#..|..#..|..#..|..#..|..#..',
  '}':'.##..|...#.|...#.|....#|...#.|...#.|.##..', '~':'.....|.....|.#...|#.#.#|...#.',
  '·':'.....|.....|.....|..#..', '•':'.....|.....|.###.|.###.|.###.', ' ':'',
};

const FONTS = {
  small: { cw: 4, ch: 6, mx: 1, my: 2, cursor: [3, 5], pad: 2, upper: true,
    glyph: c => SMALL[c] && (p => SMALL[c].forEach((row, y) => { for (let x = 0; x < 3; x++) if (row & (4 >> x)) p(x, y); })) },
  large: { cw: 6, ch: 10, mx: 2, my: 4, cursor: [5, 9], pad: 3, upper: false,
    glyph: c => LARGE[c] !== undefined && (p => LARGE[c].split('|').forEach((row, y) => { for (let x = 0; x < 5; x++) if (row[x] === '#') p(x, y); })) },
};
// Box drawing and blocks fill the whole cell, so neighbours join up.
const SPECIAL = {
  '█': (r, f) => r(0, 0, f.cw, f.ch), '▀': (r, f) => r(0, 0, f.cw, f.ch >> 1), '▄': (r, f) => r(0, f.ch >> 1, f.cw, f.ch - (f.ch >> 1)),
  '─': (r, f) => r(0, f.my, f.cw, 1), '│': (r, f) => r(f.mx, 0, 1, f.ch),
  '┌': (r, f) => { r(f.mx, f.my, f.cw - f.mx, 1); r(f.mx, f.my, 1, f.ch - f.my); },
  '┐': (r, f) => { r(0, f.my, f.mx + 1, 1); r(f.mx, f.my, 1, f.ch - f.my); },
  '└': (r, f) => { r(f.mx, f.my, f.cw - f.mx, 1); r(f.mx, 0, 1, f.my + 1); },
  '┘': (r, f) => { r(0, f.my, f.mx + 1, 1); r(f.mx, 0, 1, f.my + 1); },
};

// Amber phosphor: background, then attributes '1' dim, '2' normal, '3' bright; '4' is inverse.
const BG = '#1d1206', DIM = '#a3661f', NORMAL = '#ffb547', BRIGHT = '#ffe2a6', GLOW = '#ff8a1a';

export function createRenderer(canvas) {
  const g = canvas.getContext('2d');
  let W = 66, H = 50, font = FONTS.small, cols = 16, rows = 8, ox = 2, oy = 2;
  let stale = true, lastSaver = -1;
  const atlases = new Map();               // font + colour -> a strip of every glyph

  // Each font's characters, in atlas order. Anything unknown is drawn as '?'.
  for (const f of Object.values(FONTS)) {
    f.chars = [...Object.keys(f.upper ? SMALL : LARGE), ...Object.keys(SPECIAL)];
    f.index = new Map(f.chars.map((c, i) => [c, i]));
  }
  const indexOf = (f, c) => f.index.get(c) ?? f.index.get(f.upper ? c.toUpperCase() : c) ?? f.index.get('?');
  function atlas(f, color) {
    const key = f.cw + color;
    let a = atlases.get(key);
    if (a) return a;
    a = document.createElement('canvas');
    a.width = f.cw * f.chars.length; a.height = f.ch;
    const ag = a.getContext('2d');
    ag.fillStyle = color;
    f.chars.forEach((c, i) => {
      const x0 = i * f.cw;
      if (SPECIAL[c]) SPECIAL[c]((x, y, w, h) => ag.fillRect(x0 + x, y, w, h), f);
      else f.glyph(c)((x, y) => ag.fillRect(x0 + x, y, 1, 1));
    });
    atlases.set(key, a);
    return a;
  }

  // The canvas size in texels. Picks the font and returns the text grid it fits.
  // `large` asks for the readable font even on a short screen (the standing console).
  function resize(w, h, large = false) {
    w = Math.max(30, w); h = Math.max(22, h);
    if (w === W && h === H && canvas.width === W) return { cols, rows };
    W = w; H = h;
    const L = FONTS.large;
    const fits = (c, r) => Math.floor((W - 2 * L.pad) / L.cw) >= c && Math.floor((H - 2 * L.pad) / L.ch) >= r;
    font = (large ? fits(20, 4) : fits(28, 12)) ? L : FONTS.small;
    const f = font;
    cols = Math.floor((W - f.pad * 2 + 1) / f.cw);
    rows = Math.floor((H - f.pad * 2 + 1) / f.ch);
    // The small font keeps its corner padding; the large grid is centred on the glass.
    ox = f === L ? Math.floor((W - cols * f.cw + 1) / 2) : f.pad;
    oy = f === L ? Math.floor((H - rows * f.ch + 1) / 2) : f.pad;
    // On the smallest screens, trim the padding to fit the OS's minimum of eight rows.
    if (rows < 8 && Math.floor((H - 1) / f.ch) >= 8) { rows = 8; oy = Math.floor((H - rows * f.ch + 1) / 2); }
    canvas.width = W; canvas.height = H;
    stale = true;
    return { cols, rows };
  }

  function drawText(fr) {
    g.fillStyle = BG; g.fillRect(0, 0, W, H);
    const f = font, cw = f.cw, ch = f.ch;
    // If the frame is taller than the screen, its bottom rows (where the prompt is) are shown.
    const all = Math.min(fr.rows, fr.lines.length), n = Math.min(rows, all), skip = all - n, m = Math.min(cols, fr.cols);
    for (let r = 0; r < n; r++) {
      const line = fr.lines[r + skip], at = fr.attrs[r + skip] || '';
      const y = oy + r * ch;
      for (let c = 0; c < m; c++) {
        const a = at[c] || '2', chr = line[c] || ' ';
        if (a === '0') continue;
        const x = ox + c * cw;
        if (a === '4') { g.fillStyle = NORMAL; g.fillRect(x, y, cw, ch); }
        if (chr === ' ') continue;
        const i = indexOf(f, chr) * cw;
        if (a === '3' && f === FONTS.large) {   // a faint phosphor bloom around bright text
          g.globalAlpha = 0.28;
          const glow = atlas(f, GLOW);
          for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) g.drawImage(glow, i, 0, cw, ch, x + dx, y + dy, cw, ch);
          g.globalAlpha = 1;
        }
        g.drawImage(atlas(f, a === '4' ? BG : a === '1' ? DIM : a === '3' ? BRIGHT : NORMAL), i, 0, cw, ch, x, y, cw, ch);
      }
    }
    // The cursor: a solid block over the glyph area, the character under it in reverse.
    const cur = fr.cursor;
    if (cur && cur.on && cur.x < m && cur.y >= skip && cur.y < all) {
      const x = ox + cur.x * cw, y = oy + (cur.y - skip) * ch;
      g.fillStyle = NORMAL; g.fillRect(x, y, f.cursor[0], f.cursor[1]);
      const chr = fr.lines[cur.y][cur.x];
      if (chr && chr !== ' ') g.drawImage(atlas(f, BG), indexOf(f, chr) * cw, 0, cw, ch, x, y, cw, ch);
    }
  }

  // Draw a frame. The caller only calls this when the frame changed or needsDraw() says so.
  function draw(fr, t) {
    if (fr && fr.mode === 'off') {
      if (!offFrom) {                      // keep the last picture, to squash it
        offFrom = document.createElement('canvas');
        offFrom.width = W; offFrom.height = H;
        offFrom.getContext('2d').drawImage(canvas, 0, 0);
      }
      drawOff(fr.off ?? 1);
      lastSaver = -1;
    } else {
      offFrom = null;
      if (!fr || fr.mode === 'saver') { drawSaver(t); lastSaver = t; }
      else { drawText(fr); lastSaver = -1; }
    }
    finish();
    stale = false;
  }

  // Switching off: the picture squashes to a bright line, the line shrinks to a dot, the dot fades.
  let offFrom = null;
  function drawOff(p) {
    g.fillStyle = '#090502'; g.fillRect(0, 0, W, H);
    const cx = W / 2, cy = H / 2;
    if (p < 0.45) {
      const k = p / 0.45, h = Math.max(1, Math.round(H * (1 - k) * (1 - k)));
      const y = Math.round(cy - h / 2);
      if (offFrom.width === W && offFrom.height === H) g.drawImage(offFrom, 0, y, W, h);
      g.globalAlpha = Math.min(1, 0.15 + k * 0.85);
      g.fillStyle = BRIGHT; g.fillRect(0, y, W, h);
      g.globalAlpha = 1;
    } else if (p < 0.75) {
      const k = (p - 0.45) / 0.3, w = Math.max(2, Math.round(W * (1 - k) * (1 - k)));
      g.fillStyle = GLOW; g.globalAlpha = 0.5; g.fillRect(Math.round(cx - w / 2), Math.round(cy) - 1, w, 3); g.globalAlpha = 1;
      g.fillStyle = '#fff6e0'; g.fillRect(Math.round(cx - w / 2), Math.round(cy), w, 1);
    } else if (p < 1) {
      const k = (p - 0.75) / 0.25;
      g.fillStyle = GLOW; g.globalAlpha = (1 - k) * 0.45; g.fillRect(Math.round(cx) - 2, Math.round(cy) - 1, 5, 3);
      g.fillStyle = '#fff6e0'; g.globalAlpha = 1 - k; g.fillRect(Math.round(cx) - 1, Math.round(cy), 2, 1);
      g.globalAlpha = 1;
    }
  }
  // True after a resize, and every few hundred ms while the screensaver runs.
  const needsDraw = t => stale || (lastSaver >= 0 && (t - lastSaver > 0.22 || t < lastSaver));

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

  function finish() {
    // Scanlines (lighter behind the large font, so it stays easy to read), rounded corners and a dim border.
    g.fillStyle = font === FONTS.large ? 'rgba(0,0,0,0.13)' : 'rgba(0,0,0,0.22)';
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
  }

  return { resize, draw, needsDraw, size: () => [W, H], grid: () => ({ cols, rows }) };
}
