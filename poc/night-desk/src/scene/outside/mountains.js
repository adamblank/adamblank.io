// The mountains, back to front, all painted texel by texel into small textures:
//   far range (z -112)   snowy peaks catching a pink alpenglow
//   ridges (z -100..-78) three forested ridges, hazier and bluer with distance,
//                        with mist settling in the valleys between them
//   near hill (z -40)    the dark forested hill the train tunnels into
//   close pines (z -20)  big dark silhouettes in front of the lake
// nearAt(x) gives the near hill's height, which the train's trestle stands on.
import { TPU, hex, mix, dstep, roughness, profile, wander, ramp, canvasLayer, atlasMeshes, forestRidge, pine } from './paint.js';

export function buildMountains(kit, parent) {
  const { THREE, rand, rr } = kit;
  const painted = [];   // [layer, z], uploaded together at the end

  // ---- Far range: peaks seen from the front. A wandering spine splits the
  // glowing west face (left) from the shaded east face (right).
  {
    const L = canvasLayer({ x0: -62, x1: 74, yBase: -2, yTop: 33 });
    const P = {
      lit: hex(0xb4729a), shade: hex(0x3e3576), rim: hex(0xffd6dc), snowLit: hex(0xf6d2de), snowShade: hex(0x9a88c8),
      snowWarm: hex(0xffc2a8), snowDim: hex(0xc4a2c8), snowDeep: hex(0x7c6cac), rock: hex(0x342c62), rockLit: hex(0x7a4c84),
      forest: hex(0x4e4584), forestAlt: hex(0x463e7c), forestLit: hex(0x7064aa), forestDark: hex(0x3a3470),
    };
    const litMask = new Uint8Array(L.W * L.H);
    const ridgeNoise = roughness(rand, L.W, 4, 0.62);
    const shoulder = roughness(rand, L.W, 9);
    const snowNoise = roughness(rand, L.W, 6, 0.6);
    const colTop = new Float32Array(L.W).fill(L.H);
    // Fine streaks: rock showing through the snow, snow lingering in gullies.
    const streakN = roughness(rand, L.W * 2, 1, 0.85);
    const streak = u => streakN[Math.max(0, Math.min(streakN.length - 1, Math.floor(u)))];
    const peaks = [];
    const peak = (x, h, s, d) => peaks.push({ x, h, s, d, lean: rr(-0.35, 0.35), snow: rr(-1, 2) });
    // Main massif on the left pane, lower peaks to the right (behind the text).
    // Tallest on the left, stepping down to the right so the text panel sits on open sky.
    peak(-29, 30, 0.72, 1); peak(-36, 25.5, 0.8, 1.5); peak(-21, 26, 0.75, 1.2); peak(-13, 22.5, 0.7, 1.4);
    peak(-46, 21, 0.65, 2); peak(-55, 17, 0.6, 2.2); peak(-5, 17, 0.7, 1.6); peak(2, 10, 0.65, 1.7);
    for (let x = -60; x < 6; x += rr(4, 8)) peak(x, Math.min(rr(5, 11) + 6, 22 - (x + 10) * 0.9), rr(0.5, 0.8), rr(2.5, 4));
    peaks.sort((a, b) => b.d - a.d);
    for (const p of peaks) {
      const ax = L.px(p.x), ay = L.py(p.h);
      const spine = new Float32Array(L.H); let off = 0, drift = p.lean;
      for (let y = 0; y < L.H; y++) {
        if (y > ay) { if (rand() < 0.07) drift = p.lean + rr(-0.6, 0.6); off += drift + (rand() - 0.5) * 0.9; }
        spine[y] = ax + off;
      }
      const gullies = Array.from({ length: 4 + Math.floor(rand() * 7) }, () => { const side = rand() < 0.6 ? -1 : 1; return { x: ax + side * rr(2, 30), y: ay + rr(3, 22), len: rr(6, 26), k: side * rr(0.3, 0.9) }; });
      const span = (L.H - ay) / p.s;
      const snowY = ay + 10 + p.snow * 3 + p.h * 0.9;
      for (let x = Math.max(0, Math.floor(ax - span)); x < Math.min(L.W, Math.ceil(ax + span)); x++) {
        const dx = Math.abs(x - ax);
        // Never above a line falling to the right, so the range steps down towards the text.
        const top = Math.max(0, Math.ceil(ay + dx * p.s + ridgeNoise[x] * Math.min(1, dx / 4) + shoulder[x] * Math.min(1, dx / 24)),
          Math.ceil(L.py(26 - (L.wx(x) + 15) * 1.2 + ridgeNoise[x] * 0.6)));
        for (let y = top; y < L.H; y++) {
          const lit = x < spine[y];
          const sy = snowY + snowNoise[x] * 1.2 + ((x * 7 + y * 3) % 11 < 3 ? 3 : 0);
          const n = streak(x + L.W * 0.5 + (y - ay) * (x < ax ? 0.7 : -0.7));
          const snow = y < sy ? !(n > 0.3 && y - top > 2) : (n < -0.35 && y < sy + 16);
          let c = snow ? (lit ? P.snowLit : P.snowShade) : (lit ? P.lit : P.shade);
          // Warm alpenglow on the upper lit faces, cooling downwards.
          if (lit && snow) c = mix(P.snowWarm, P.snowLit, dstep(Math.min(1, (y - top) / 14), 3, x, y));
          if (lit && y - top < 1) c = P.rim;
          else if (!lit && y - top < 1 && snow) c = mix(P.snowShade, P.rim, 0.35);
          else if (lit && spine[y] - x < 2.5 + (y - ay) * 0.06) c = mix(c, P.shade, 0.35);
          for (const q of gullies) {
            const dy = y - q.y;
            if (dy > 0 && dy < q.len && Math.abs(x - (q.x + dy * q.k)) < 0.7) c = mix(c, lit ? P.shade : P.snowShade, snow ? 0.5 : 0.35);
          }
          L.set(x, y, c);
          litMask[y * L.W + x] = lit ? 1 : 0;
          if (y < colTop[x]) colTop[x] = y;
        }
      }
    }
    // The treeline: rock and snow give way to forest at a fairly steady height,
    // with snow tongues running down the gullies into the trees.
    const tlN = roughness(rand, L.W, 2.6, 0.62);
    const tl = new Float32Array(L.W);
    const dip = new Float32Array(L.W);
    for (let i = 0; i < 22; i++) {
      const cx = rr(0, L.W), hw = rr(2.5, 6), d = rr(8, 22);
      for (let x = Math.max(0, Math.floor(cx - hw)); x < Math.min(L.W, Math.ceil(cx + hw)); x++) dip[x] = Math.max(dip[x], d * (1 - Math.abs(x - cx) / hw));
    }
    for (let x = 0; x < L.W; x++) tl[x] = L.py(17.5 - L.wx(x) * 0.03) + tlN[x] * TPU;
    // Just above the treeline: broken rock patched with old snow, so the
    // forest edge reads against something lighter on both faces.
    const patchN = roughness(rand, L.W * 2, 1, 0.7);
    for (let x = 0; x < L.W; x++) {
      for (let y = Math.max(colTop[x] + 2, Math.floor(tl[x] - 14)); y < Math.min(L.H, tl[x]); y++) {
        const lit = litMask[y * L.W + x];
        const n = patchN[Math.min(patchN.length - 1, Math.floor(x + L.W * 0.5 + (y - tl[x]) * 1.2))] + (tl[x] - y) * 0.03;
        if (n > 0.15) continue;
        L.set(x, y, n < -0.25 ? (lit ? P.rockLit : P.rock) : (lit ? P.snowDim : P.snowDeep));
      }
    }
    // Snow gullies: the treeline dips in Vs where snow fills the gullies.
    for (let x = 0; x < L.W; x++) {
      if (dip[x] < 1 || tl[x] - colTop[x] < 12) continue;
      for (let y = Math.floor(tl[x]); y < Math.min(L.H, tl[x] + dip[x]); y++) {
        const lit = litMask[Math.max(0, Math.floor(tl[x]) - 1) * L.W + x];
        const edge = y >= tl[x] + dip[x] - 1;
        L.set(x, y, edge ? (lit ? P.rockLit : P.rock) : lit ? P.snowDim : P.snowDeep);
      }
      tl[x] += dip[x];
    }
    // Forest floor below the treeline.
    for (let x = 0; x < L.W; x++) {
      for (let y = Math.max(colTop[x], Math.ceil(tl[x])); y < L.H; y++) L.set(x, y, P.forest);
    }
    // Pines: a ragged fringe along the treeline and the skyline of the forested
    // foothills, then the slopes below, back to front.
    const trees = [];
    for (let x = rand() * 2; x < L.W; x += rr(2, 4)) {
      const g = Math.max(colTop[x | 0], tl[x | 0]);
      if (g >= L.H - 1) continue;
      const h = rr(5, 9);
      trees.push({ x, base: g + h * rr(0.3, 0.75), h });
    }
    for (let i = 0; i < 1400; i++) {
      const x = rand() * L.W, g = Math.max(colTop[x | 0], tl[x | 0]);
      if (g >= L.H - 1) continue;
      const h = rr(4, 7);
      trees.push({ x, base: g + h * 0.8 + rand() * (L.H - g), h });
    }
    trees.sort((a, b) => a.base - b.base);
    const fpal = [{ body: P.forest, lit: P.forestLit, dark: P.forestDark, tip: P.forest }, { body: P.forestAlt, lit: P.forestLit, dark: P.forestDark, tip: P.forestAlt }];
    for (const t of trees) pine(L, t.x, t.base, t.h, fpal[rand() < 0.55 ? 0 : 1], 1.35, 99);
    painted.push([L, -112]);
  }

  // ---- Forested ridges. Each is darker, greener and more saturated than the one behind.
  // On the left they climb the massif; right of the window post they step down
  // through shoulders and foothills into a low, rolling far shore under the text.
  // Right of x ~9 the profiles were set so the skylines sit just below the
  // "Latest writing" link at 1440x900 (the view looks across at a slight angle,
  // so a level line rises towards the right on screen).
  const ridges = [
    { z: -100, x0: -62, x1: 72, yTop: 23, yBase: -9,
      pts: [[-62, 16], [-50, 19], [-40, 17], [-30, 18.5], [-20, 16.5], [-12, 17.5], [-5, 13.5], [-1, 12.5], [4, 7], [8, 4.6],
        [11.5, 0.9], [13.2, 0], [14.8, -0.9], [16.3, -1.2], [18, -2.1], [20, -3], [21.7, -2.8], [24.3, -4], [27.6, -4.7], [31.4, -5],
        [35.1, -4.5], [38.9, -3.9], [42.2, -3.7], [45.5, -4.3], [48.8, -5.3], [52.1, -6], [55.9, -5.6], [58.7, -5.5], [64.4, -6.4], [72, -6.6]],
      body: 0x3a3672, lit: 0x5e5a9c, dark: 0x2c2a62, trees: 1500, h: [4, 7], far: 0.55 },
    { z: -90, x0: -62, x1: 72, yTop: 20.5, yBase: -9,
      pts: [[-62, 14], [-52, 16.5], [-42, 14], [-33, 16.5], [-22, 13.5], [-14, 13], [-8, 10.5], [-3, 6], [2, 4.5], [7, 2.6],
        [11.5, 0.6], [13.6, -0.5], [15.7, -1.4], [18.1, -2.2], [20.4, -2.1], [23.3, -3.3], [26.6, -3.9], [30.4, -4.5], [34.1, -4.3],
        [37.9, -4.1], [41.7, -4.6], [45.4, -5.3], [49.2, -5.1], [53.9, -6], [57.7, -5.8], [63.4, -6.4], [72, -6.6]],
      body: 0x282c60, lit: 0x48548c, dark: 0x1e2052, trees: 1300, h: [5, 9], far: 0.6 },
    { z: -78, x0: -62, x1: 72, yTop: 18, yBase: -7,
      pts: [[-62, 11], [-50, 12.5], [-40, 10], [-30, 12], [-18, 9.5], [-10, 7.5], [-5, 5.5], [0, 3.5], [5, 2.2],
        [10.3, 0.2], [12.6, -0.9], [15.5, -1.8], [18.3, -2.5], [21.6, -3.1], [25.4, -3.3], [29.2, -3.7], [33.9, -3.8], [38.6, -4.4],
        [43.3, -4.5], [48, -4.8], [52.7, -4.7], [56.5, -4.8], [62.2, -4.8], [72, -4.8]],
      body: 0x1c2a4c, lit: 0x36527a, dark: 0x141c38, trees: 1100, h: [6, 11], far: 0.6,
      // Clearings on the slope behind the town.
      meadow: [[13.5, 2.2], [27.5, 2.6], [39, 1.6]] },
  ];
  for (const R of ridges) {
    const L = canvasLayer(R);
    const ridge = profile(R.pts);
    const wob = roughness(rand, 256, 0.8);
    // Right of the post, layered noise: long swells, knolls and saddles, small bumps.
    const swell = wander(rand, [[9, 0.8], [3.4, 0.4], [1.3, 0.14]]);
    const f = x => {
      const k = ramp(x, 8, 13);
      return ridge(x) + (1 - k) * wob[Math.max(0, Math.min(256, Math.floor((x - R.x0) / (R.x1 - R.x0) * 256)))] + k * Math.min(0.35, swell(x));
    };
    const body = hex(R.body), lit = hex(R.lit), dark = hex(R.dark);
    const alt = mix(body, dark, 0.3), edge = mix(body, lit, 0.6);
    // Forest density: patchy on the far shore, thinning into clearings.
    const dens = wander(rand, [[6, 0.5], [2.2, 0.25]]);
    const meadows = R.meadow || [];
    const clear = x => meadows.reduce((m, [c, w]) => Math.max(m, 1 - Math.abs(x - c) / w), 0);
    const hazeN = wander(rand, [[7, 1.1], [2.5, 0.5]]);
    forestRidge(kit, L, {
      ridge: f, top: body, low: body, lowDepth: 40, trees: R.trees, hMin: R.h[0], hMax: R.h[1], spread: 1.4, wf: 1.3, tierMin: 10,
      pickPal: () => { const b = rand() < 0.6 ? body : alt; return { body: b, lit: edge, dark, tip: b }; },
      // Smaller trees further right, so the far shore reads as distant.
      sizeAt: x => 1 - ramp(x, 9, 30) * (1 - R.far),
      density: x => x < 9 ? 1 : Math.max(0.05, Math.min(1, 0.75 + dens(x) - clear(x) * 1.2)),
      meadow: meadows.length ? (x, d) => clear(x) * 1.6 - 0.4 - d * 0.02 : null, meadowCol: mix(lit, hex(0x6a6a8a), 0.4),
      // Valley mist only near the lake, well below every skyline: in uneven wisps.
      haze: hex(0x5a5290), hazeFrom: x => -3 + hazeN(x) * ramp(x, 6, 12) - ramp(x, 10, 30) * 1.2, hazeLen: 24,
      hazeAmt: x => 0.35 * (x < 8 ? 1 : Math.max(0.1, Math.min(1.3, 0.8 + hazeN(x * 1.7 + 30)))),
    });
    painted.push([L, R.z]);
  }

  // ---- Near hill (z -40): high on the left, where the tunnel is, dropping
  // to the lake on the right.
  const nearRidge = profile([[-62, 24], [-52, 24.5], [-45, 22.5], [-39, 19], [-33, 13], [-27, 7.5], [-21, 3.5], [-14, 1], [-7, -2], [0, -6], [8, -9], [72, -9]]);
  const nearWob = roughness(rand, 128, 0.5);
  const nearAt = x => nearRidge(x) + (x < -2 ? nearWob[Math.max(0, Math.min(128, Math.floor((x + 62) / 64 * 128)))] : 0);
  {
    const L = canvasLayer({ x0: -62, x1: 2, yTop: 30, yBase: -10 });
    const body = hex(0x18343e), lit = hex(0x2e5660), dark = hex(0x10242e), alt = hex(0x1c3c44), alt2 = hex(0x14303a);
    forestRidge(kit, L, {
      ridge: nearAt, top: hex(0x18303a), low: hex(0x0e1e28), lowDepth: 60, trees: 900, hMin: 10, hMax: 19, spread: 1.2, wf: 1.05,
      pickPal: () => { const r = rand(); return { body: r < 0.35 ? body : r < 0.7 ? alt : alt2, lit, dark, tip: lit }; },
      haze: hex(0x5a5890), hazeStart: 40, hazeLen: 60, hazeAmt: 0.35,
    });
    painted.push([L, -40]);
  }

  // ---- Close pines (z -20): a cluster at the bottom of the left pane, where the
  // trestle runs into the forest, and on the right a wooded bank in front of the
  // lake: clumps of pines with gaps, a few tall ones at the right edge, thinning
  // and lowering towards the middle, under the text.
  {
    const L = canvasLayer({ x0: -40, x1: 70, yTop: 18, yBase: -14 });
    const pal = [
      { body: hex(0x0f2228), lit: hex(0x24424a), dark: hex(0x0a1820), tip: hex(0x2a4a52) },
      { body: hex(0x12262c), lit: hex(0x2a4a50), dark: hex(0x0c1a22), tip: hex(0x2a4a52) },
      { body: hex(0x0d1e26), lit: hex(0x1e3a44), dark: hex(0x08141a), tip: hex(0x24424a) },
    ];
    // The bank: dips under the water in places, rises in low knolls elsewhere.
    const bank = profile([[-40, -1], [-30, 2], [-20, 1.5], [-10, 0], [-4, -5], [2, -6], [6, -4.9], [9, -4.4], [12, -5.7], [16, -4.6], [19, -5.9],
      [22, -4.9], [25, -4.3], [28.5, -4.6], [32, -5.7], [35.5, -4.6], [39, -4.2], [42, -4.4], [46, -3.6], [52, -3], [60, -2.6], [70, -2.4]]);
    const bankN = wander(rand, [[3, 0.35], [1, 0.12]]);
    const ground = x => bank(x) + bankN(x) * ramp(x, -4, 4);
    const groundCol = hex(0x0a171e), rockCol = hex(0x1a2a34), rockLit = hex(0x2c4250);
    for (let x = 0; x < L.W; x++) for (let y = Math.ceil(L.py(ground(L.wx(x)))); y < L.H; y++) L.set(x, y, groundCol);
    // A few rocks at the waterline.
    for (const rx of [6.5, 15, 23.5, 31, 37]) {
      const cx = L.px(rx + rr(-1, 1)), w = rr(2, 5), cy = L.py(-5.2) + 1;
      for (let dx = -w; dx <= w; dx++) {
        const hgt = Math.round((1 - (dx / w) ** 2) * w * 0.6);
        for (let y = 0; y <= hgt; y++) L.set(cx + dx, cy - y, y === hgt && dx > 0 ? rockLit : rockCol);
      }
    }
    const trees = [];
    const add = (x, base, h, wf = 0.9) => trees.push({ x: L.px(x), base: L.py(base), h: h * TPU, wf });
    for (let i = 0; i < 70; i++) { const x = rr(-40, -6); add(x, ground(x) - rr(0, 3), rr(2.2, 5.5)); }
    // Clumps: [centre, half-width, count, min height, max height].
    const clumps = [[8.5, 1.5, 3, 1.2, 2.6], [16, 1.2, 3, 1.4, 2.8], [24, 2, 5, 1.4, 3.8], [28.6, 0.8, 2, 2.6, 4.4], [35.4, 1.6, 6, 1.8, 5.2],
      [40.8, 1.4, 5, 2.4, 5.8], [44.8, 1.8, 7, 3, 6.6], [50, 3, 12, 4, 8], [56, 5, 14, 4, 8]];
    for (const [c, w, n, h0, h1] of clumps) {
      for (let i = 0; i < n; i++) {
        const x = c + (rand() + rand() - 1) * w;
        // Taller in the middle of a clump, smaller ones in front at the edges.
        const mid = 1 - Math.abs(x - c) / (w + 0.5);
        add(x, ground(x) + rr(0, 1.1) * (1 - mid * 0.5), rr(h0, h1) * (0.65 + mid * 0.45), rr(0.75, 1.05));
      }
    }
    // A low, uneven line of firs between the sill and the reflections.
    for (let x = -5; x < 58; x += rr(0.35, 0.95)) {
      add(x, ground(x) - rr(0.5, 2), rr(1.6, 4.2), rr(0.7, 1));
    }
    // Feature trees at the right edge, beside the text.
    add(47.6, ground(47.6) + 0.3, 10.5, 0.85); add(50.2, ground(50.2) + 0.6, 12, 0.8); add(53, ground(53) + 0.2, 9.5, 0.9);
    // Saplings and shrubs along the waterline.
    for (let i = 0; i < 40; i++) { const x = rr(4, 60); if (ground(x) > -5) add(x, ground(x) + rr(0.3, 1.2), rr(0.6, 1.6), 1.1); }
    trees.sort((a, b) => a.base - b.base);
    for (const t of trees) pine(L, t.x, t.base, t.h, pal[Math.floor(rand() * pal.length)], t.wf);
    painted.push([L, -20]);
  }

  atlasMeshes(THREE, parent, painted);
  return { nearAt };
}
