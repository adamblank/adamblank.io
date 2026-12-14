// A small red train. It comes out of a lit tunnel high on the near hill, sweeps
// round the hillside on a curving stone viaduct and runs down into the forest;
// the next run climbs back up into the tunnel. Steam puffs from the engine's
// chimney and its headlamp throws a warm glow.
//
// The line is modelled in plan (heading and grade along its length) and seen
// from slightly above and to the left, then painted texel by texel: the far
// parapet and the arches on a layer behind the train, the near parapet and a
// few pines on a layer in front of it.
import { TPU, hex, mix, dstep, ramp, profile, canvasLayer, layerMesh, layerTexture, pine } from './paint.js';
import { glow } from './sky.js';

const Z = -28.5;
const PX = 1 / TPU;

// ---- The route. Heading in plan (degrees: 0 runs towards the viewer, 90 runs
// right) and grade, both eased along the length s from the tunnel mouth (s 0).
const HEAD = profile([[-8, 30], [0, 30], [5, 80], [14, 88], [22, 34], [32, 116], [46, 98], [54, 90]]);
const GRADE = profile([[0, 0], [8, -0.1], [22, -0.27], [32, -0.18], [47, -0.12]]);
const S0 = -8, S1 = 54;
// Forced perspective in the painted landscape beyond the bend.
const scaleAt = s => 1 - 0.55 * ramp(s, 24, S1);
const VA = 0.12, VB = 0.32;              // view: screen x gains VA and y loses VB per unit towards the viewer
const HW = 0.75;                         // half the deck's width
const PORTAL = [-41.5, 12.8];            // the tunnel mouth, where the track centre meets it

export function buildTrain(kit, parent, { nearAt }) {
  const { THREE, rand, rr } = kit;

  // Integrate the plan. For each sample: screen x, y of the track centre; the
  // near face's screen x and deck height; heading.
  const DS = 0.02, NS = Math.round((S1 - S0) / DS) + 1;
  const cx = new Float32Array(NS), cy = new Float32Array(NS), fx = new Float32Array(NS), fy = new Float32Array(NS), ph = new Float32Array(NS);
  {
    let X = 0, D = 0, E = 0, ox = 0, oy = 0;
    for (let i = 0; i < NS; i++) {
      const s = S0 + i * DS, p = HEAD(s) * Math.PI / 180;
      const nx = -Math.cos(p), nd = Math.sin(p);       // the face towards the viewer
      cx[i] = X + VA * D; cy[i] = E - VB * D;
      fx[i] = X + HW * nx + VA * (D + HW * nd); fy[i] = E - VB * (D + HW * nd);
      ph[i] = p;
      if (Math.abs(s) < DS / 2) { ox = PORTAL[0] - cx[i]; oy = PORTAL[1] - cy[i]; }
      X += Math.sin(p) * DS; D += Math.cos(p) * DS; E += GRADE(s) * DS;
    }
    // Shift so s 0 sits at the portal.
    for (let i = 0; i < NS; i++) { cx[i] += ox; cy[i] += oy; fx[i] += ox; fy[i] += oy; }
  }
  const iAt = s => Math.max(0, Math.min(NS - 1, Math.round((s - S0) / DS)));

  // Weight arc length by inverse scale so distance, car spacing and speed
  // all compress together as the line recedes toward the village.
  const NR = 1200;
  const rx = new Float32Array(NR), ry = new Float32Array(NR), rs = new Float32Array(NR);
  let sigTotal = 0, sigPortal = 0;
  {
    const sig = new Float32Array(NS);
    for (let i = 1; i < NS; i++) sig[i] = sig[i - 1] + Math.hypot(cx[i] - cx[i - 1], fy[i] - fy[i - 1]) / scaleAt(S0 + i * DS);
    sigTotal = sig[NS - 1]; sigPortal = sig[iAt(0)];
    let j = 0;
    for (let k = 0; k < NR; k++) {
      const g = sigTotal * k / (NR - 1);
      while (j < NS - 2 && sig[j + 1] < g) j++;
      const f = Math.max(0, Math.min(1, (g - sig[j]) / ((sig[j + 1] - sig[j]) || 1)));
      rx[k] = cx[j] + (cx[j + 1] - cx[j]) * f; ry[k] = fy[j] + (fy[j + 1] - fy[j]) * f + 2 * PX;
      rs[k] = S0 + (j + f) * DS;
    }
  }
  const at = { x: 0, y: 0, s: 0 };
  function pointAt(g) {
    const t = Math.max(0, Math.min(NR - 1, g / sigTotal * (NR - 1))), k = Math.min(NR - 2, Math.floor(t)), f = t - k;
    at.x = rx[k] + (rx[k + 1] - rx[k]) * f; at.y = ry[k] + (ry[k + 1] - ry[k]) * f; at.s = rs[k] + (rs[k + 1] - rs[k]) * f;
    return at;
  }

  // ---- The viaduct and tunnel portal.
  // The embankment rises to meet the rails at the wooded edge of town.
  const ground = x => Math.max(nearAt(x + 1.15) - 1.3, -6 + 9 * ramp(x, -15, 7));
  const P = {
    lit: hex(0x625b82), face: hex(0x6a6488), shade: hex(0x454062), deep: hex(0x272539), mortar: hex(0x34304a),
    cope: hex(0x9687ac), copeShade: hex(0x6a6488), vous: hex(0x8a84aa), vousShade: hex(0x55507a), ballast: hex(0x2a2430),
    rail: hex(0x6e6890), haze: hex(0x2e3a58), mist: hex(0x56588a),
  };
  const B = canvasLayer({ x0: -46, x1: 13, yBase: -9, yTop: 22 });
  const F = canvasLayer({ x0: -46, x1: 13, yBase: -9, yTop: 22 });
  const moon = [0.62, 0.5];
  const SPAN = 3.0, PIER = 0.8, R = (SPAN - PIER) / 2, FIRST = 1.6;   // arches, in s
  const SPAND = 0.55;                                                   // deck to arch crown
  {
    // For each texel column, the s at which the near face crosses it.
    const colS = new Float32Array(B.W).fill(NaN);
    for (let i = iAt(0.15); i < NS; i++) {
      const c = Math.floor(B.px(fx[i]));
      if (c >= 0 && c < B.W && isNaN(colS[c])) colS[c] = S0 + i * DS;
    }
    const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
    // Is (s, v) inside an arch opening? v: depth below the deck at the near face, in units.
    const opening = (s, v, vGround) => {
      if (s < FIRST) return false;
      const k = Math.floor((s - FIRST) / SPAN), du = s - FIRST - k * SPAN - SPAN / 2;
      const half = R - Math.max(0, v - SPAND - R) * 0.03;              // piers batter outwards
      if (Math.abs(du) >= half || v >= vGround + 0.6) return false;
      if (vGround < SPAND + R * 0.9) return false;                      // too low for an arch here
      return v > SPAND + R - Math.sqrt(Math.max(0, R * R - du * du));
    };
    for (let x = 0; x < B.W; x++) {
      const s = colS[x];
      if (isNaN(s)) continue;
      const i = iAt(s), p = ph[i], wx = B.wx(x);
      const deckN = fy[i];
      const light = Math.max(0, -Math.cos(p) * moon[0] + Math.sin(p) * moon[1]) / Math.hypot(...moon);
      const vGround = deckN - ground(wx);
      const base = light > 0.55 ? P.lit : light > 0.25 ? P.face : P.shade;
      const ws = 0.22 + 1.1 * Math.cos(p);                              // depth of the arch barrel we can see
      // Far parapet, ballast and rail, then the near parapet (in front of the train).
      const yDeck = Math.round(B.py(deckN));
      const scale = scaleAt(s);
      const rail = yDeck - 3;
      for (let j = 1; j <= Math.round(3 * scale); j++) B.set(x, rail - j, j === 1 ? P.ballast : P.shade);
      B.set(x, rail, P.rail);
      F.set(x, yDeck - 2, light > 0.25 ? P.cope : P.copeShade);
      F.set(x, yDeck - 1, base);
      // String course: a lit lip and the shadow under it.
      B.set(x, yDeck, light > 0.25 ? P.vous : P.vousShade); B.set(x, yDeck + 1, P.deep);
      // The face, down into the ground.
      const yG = Math.round(B.py(ground(wx))) + 3;
      for (let y = yDeck + 2; y < Math.min(B.H, yG); y++) {
        const v = (yDeck - y) / -TPU;
        const sR = colS[Math.min(B.W - 1, x + 1)];
        if (opening(s, v, vGround)) {
          // Looking through: the barrel's side shows on the right of each opening.
          if (!opening(s + ws, v, vGround)) B.set(x, y, v > vGround - 1 ? mix(P.deep, P.haze, dstep(Math.min(1, (v - vGround + 1)), 2, x, y)) : P.deep);
          continue;
        }
        // Voussoirs round each arch.
        let c = base;
        const k = Math.floor((s - FIRST) / SPAN), du = s - FIRST - k * SPAN - SPAN / 2, dv = v - SPAND - R;
        const rr2 = Math.hypot(du, Math.min(0, dv));
        if (s >= FIRST && vGround >= SPAND + R * 0.9 && dv < 0.1 && rr2 >= R && rr2 < R + 0.42) {
          const ang = Math.atan2(-dv, du);
          c = (Math.floor(ang / 0.2) & 1) ? (light > 0.25 ? P.vous : P.vousShade) : mix(light > 0.25 ? P.vous : P.vousShade, base, 0.4);
        } else {
          // Coursed stone: rows of blocks with staggered joints, each block a slightly different tone.
          const row = Math.floor((y + 1) / 3), along = s * TPU / 5 + (row & 1) * 0.5, blk = Math.floor(along);
          const t = hash(row, blk);
          c = t < 0.3 ? mix(base, P.shade, 0.35) : t > 0.8 ? mix(base, P.lit, 0.4) : base;
          if ((y + 1) % 3 === 0 || along - blk < 0.2 / Math.max(0.4, Math.sin(p))) c = mix(c, P.mortar, 0.45);
        }
        if (!isNaN(sR) && opening(sR, v, vGround) && light > 0.25) c = mix(c, P.cope, 0.45);
        // Darker and hazier towards the foot.
        const d = Math.min(1, Math.max(0, (v - 1.5) / Math.max(2, vGround)));
        c = mix(c, P.haze, dstep(d, 3, x, y) * 0.75);
        B.set(x, y, c);
      }
    }
    // Soften the far stonework into the same violet haze as the town.
    for (let x = 0; x < B.W; x++) {
      const haze = 0.55 * ramp(B.wx(x), -19, 8);
      if (!haze) continue;
      for (let y = 0; y < B.H; y++) {
        B.tint(x, y, P.haze, haze);
        F.tint(x, y, P.haze, haze);
      }
    }
    // Pines round the pier feet.
    const pal = { body: hex(0x14303a), lit: hex(0x2a4e58), dark: hex(0x0e2228), tip: hex(0x2a4e58) };
    for (let i = 0; i < 40; i++) {
      const wx = rr(-38, -8), gy = B.py(ground(wx));
      pine(B, B.px(wx), gy + rr(2, 5), rr(5, 10), pal);
    }

    // The tunnel portal: a stone headwall with a round-arched mouth, dark low
    // down where the track goes in and lit warm up in the vault.
    const px = Math.round(B.px(PORTAL[0])), py = Math.round(B.py(fy[iAt(0)])) - 3;   // rail row at the mouth
    const wall = hex(0x5e5a78), wallLit = hex(0x7e78a0), wallDark = hex(0x403c58), joint = hex(0x34304a);
    const inside = (dx, dy) => Math.abs(dx) <= 5 && (dy >= -7 || Math.hypot(dx, dy + 7) <= 5.2);
    const ring = (dx, dy) => Math.abs(dx) <= 7 && (dy >= -7 || Math.hypot(dx, dy + 7) <= 7.2);
    for (let y = py - 17; y <= py + 3; y++) for (let x = px - 11; x <= px + 11; x++) {
      const dx = x - px, dy = y - py;
      // Headwall with battered sides; wing walls stepping down either side.
      const hw = 8 + Math.max(0, dy + 12) * 0.25;
      const wing = Math.abs(dx) > hw && Math.abs(dx) <= 11 && dy > -8 + (Math.abs(dx) - hw) * 2;
      if (dy < -16 || (Math.abs(dx) > hw && !wing)) continue;
      if (Math.abs(dx) > 8 && dy < -15) continue;
      if (inside(dx, dy) && dy <= 0) {
        // Lamplight on the vault deep inside, fading to black where the rails go in.
        const t = Math.max(0, Math.min(1, (-dy - 2.5) / 8)) * (1 - Math.abs(dx) / 9);
        const warm = [hex(0x0c070c), hex(0x3a1a18), hex(0x9a5030), hex(0xffb468)];
        B.set(x, y, warm[Math.round(dstep(t, 3, x, y) * 3)]);
      } else if (ring(dx, dy) && dy <= 0 && !inside(dx, dy)) {
        // Voussoirs, lit on the right, with a pale keystone.
        const ang = Math.atan2(-(dy + 7), dx), k = Math.floor(ang / 0.33);
        const key = Math.abs(dx) <= 1 && dy < -12;
        B.set(x, y, key ? hex(0x9687ac) : (k & 1) ? (dx > 0 ? wallLit : wall) : mix(dx > 0 ? wallLit : wall, joint, 0.35));
      } else if (dy === -16) {
        B.set(x, y, hex(0x9a92bc));                                   // coping
      } else if (dy === -15) {
        B.set(x, y, joint);
      } else {
        const row = Math.floor((dy + 40) / 3), blk = Math.floor((dx + 40 + (row & 1) * 2) / 4);
        let c = (row * 7 + blk * 3) % 5 === 0 ? wallDark : dx > 3 ? wallLit : wall;
        if ((dy + 40) % 3 === 0 || (dx + 40 + (row & 1) * 2) % 4 === 0) c = mix(c, joint, 0.5);
        if (wing && dy === Math.ceil(-8 + (Math.abs(dx) - hw) * 2)) c = hex(0x8a82ac);
        B.set(x, y, c);
      }
    }
    // Pines either side, so the headwall sits in the hillside.
    const tpal = { body: hex(0x14303a), lit: hex(0x2a4e58), dark: hex(0x0e2228), tip: hex(0x2a4e58) };
    for (const [ox, oy, th] of [[-11, 3, 12], [-14, 1, 15], [-9, 5, 8], [11, 5, 9], [14, 4, 13]]) pine(B, px + ox, py + oy, th, tpal);
    // A lantern on a bracket above the keystone.
    B.set(px + 1, py - 15, hex(0x2a2030)); B.set(px + 1, py - 17, hex(0x2a2030)); B.set(px + 1, py - 18, hex(0xffe0a0)); B.set(px + 1, py - 19, hex(0x2a2030));
    var lampPos = [B.wx(px + 1), B.wy(py - 18)], mouthPos = [B.wx(px), B.wy(py - 10)];
  }

  // Pines in front, where the line runs down out of sight.
  {
    const pal = [
      { body: hex(0x0f2228), lit: hex(0x24424a), dark: hex(0x0a1820), tip: hex(0x2a4a52) },
      { body: hex(0x12262c), lit: hex(0x2a4a50), dark: hex(0x0c1a22), tip: hex(0x2a4a52) },
    ];
    // Break up the piers and tuck the far end of the track behind a grove.
    const trees = [];
    for (let i = 0; i < 30; i++) {
      const p = pointAt(sigPortal + rr(0.15, 0.95) * (sigTotal - sigPortal));
      const wx = p.x + rr(-1, 1), base = ground(wx) + rr(-0.8, 0.2);
      trees.push({ x: F.px(wx), base: F.py(base), h: rr(2.5, 5.5) * TPU * scaleAt(p.s) });
    }
    for (let x = 7; x < 11; x += 0.45) {
      trees.push({ x: F.px(x), base: F.py(ground(x) - 2), h: rr(3.6, 5.2) * TPU });
    }
    trees.sort((a, b) => a.base - b.base);
    for (const t of trees) pine(F, t.x, t.base, t.h, pal[rand() < 0.5 ? 0 : 1], 0.8);
  }
  layerMesh(THREE, parent, B, Z - 0.08);
  layerMesh(THREE, parent, F, Z + 0.08);
  const tunnelGlow = glow(THREE, 0xffa050, 0.35, 3); tunnelGlow.scale.set(2.4, 2.0, 1);
  tunnelGlow.position.set(...[mouthPos[0], mouthPos[1]], Z + 0.3);
  parent.add(tunnelGlow);
  const lg = glow(THREE, 0xffc070, 0.45, 2); lg.scale.set(2.2, 2.2, 1);
  lg.position.set(lampPos[0], lampPos[1], Z + 0.3);
  parent.add(lg);

  // ---- The train: a sprite sheet (engine and carriage). Each car is two
  // sheared quads (split where it enters the tunnel, so the part inside fades
  // into the dark); pixel columns stay upright.
  const SW = 32, SH = 8;
  const S = canvasLayer({ x0: 0, x1: SW / TPU, yBase: 0, yTop: SH / TPU });
  {
    const red = hex(0xd0402c), redLit = hex(0xf06a44), dark = hex(0x6a1c1c), roof = hex(0x3a1820), win = hex(0xffd77a), wheel = hex(0x18121a), brass = hex(0xe0b050);
    for (let x = 0; x < 10; x++) {
      S.set(x, 2, x === 0 || x === 9 ? roof : mix(roof, red, 0.3));
      for (let y = 3; y < 6; y++) S.set(x, y, y === 3 ? redLit : red);
      S.set(x, 6, dark);
    }
    for (const x of [1, 2, 4, 5, 7, 8]) S.set(x, 4, win);
    for (const x of [1, 8]) S.set(x, 7, wheel);
    const e = 12;
    for (let x = 0; x < 12; x++) {
      const cab = x >= 8;
      for (let y = cab ? 1 : 3; y < 7; y++) S.set(e + x, y, y === 6 ? dark : (y === (cab ? 1 : 3) ? redLit : red));
    }
    S.set(e + 2, 1, roof); S.set(e + 2, 2, roof); S.set(e + 3, 2, roof); S.set(e + 2, 0, roof);
    S.set(e + 9, 2, win); S.set(e + 10, 2, win); S.set(e + 9, 3, win);
    for (let x = 1; x < 7; x++) S.set(e + x, 4, x % 2 ? red : redLit);
    S.set(e, 4, brass); S.set(e, 5, hex(0xfff2c0));
    for (const x of [2, 5, 9]) S.set(e + x, 7, wheel);
  }
  const sheet = layerTexture(THREE, S);
  const cars = [{ w: 12, u0: 12, eng: true }, { w: 10, u0: 0 }, { w: 10, u0: 0 }, { w: 10, u0: 0 }];
  const NQ = cars.length * 2, NV = NQ * 4;
  const pos = new Float32Array(NV * 3), uv = new Float32Array(NV * 2), col = new Float32Array(NV * 3).fill(1), idx = [];
  for (let q = 0; q < NQ; q++) { const b = q * 4; idx.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  const tg = new THREE.BufferGeometry();
  tg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  tg.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  tg.setAttribute('color', new THREE.BufferAttribute(col, 3));
  tg.setIndex(idx);
  const trainMesh = new THREE.Mesh(tg, new THREE.MeshBasicMaterial({ map: sheet, alphaTest: 0.5, fog: false, side: THREE.DoubleSide, vertexColors: true }));
  trainMesh.frustumCulled = false;
  parent.add(trainMesh);
  const head = glow(THREE, 0xffd890, 0.6, 3);
  parent.add(head);

  // ---- Steam: a small pool of puffs, recycled.
  const NP = 18;
  const pp = new Float32Array(NP * 3), pa = new Float32Array(NP).fill(1);
  const pv = new Float32Array(NP * 2);
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
  sg.setAttribute('age', new THREE.BufferAttribute(pa, 1));
  const steam = new THREE.Points(sg, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false,
    vertexShader: `attribute float age; varying float vA;
      void main(){ vA = age >= 1.0 ? 0.0 : (1.0 - age) * 0.8; gl_PointSize = age >= 1.0 ? 0.0 : floor(1.0 + age * 3.5);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying float vA; void main(){ vec2 p = gl_PointCoord - 0.5; if (dot(p, p) > 0.3) discard;
      float a = floor(vA * 3.0 + 0.5) / 3.0; if (a <= 0.0) discard; gl_FragColor = vec4(0.86, 0.82, 0.94, a); }`,
  }));
  steam.frustumCulled = false;
  parent.add(steam);
  let nextPuff = 0, puffI = 0;

  // Run state: g is the engine's front, in screen arc length along the line.
  const gap = PX;
  const lenAll = cars.reduce((a, c) => a + c.w * PX + gap, 0);
  const DEEP = 0.7;                                   // how far into the tunnel the train stays visible
  const gIn = sigPortal - DEEP * 0.45, gOut = sigTotal - 0.2;
  const gMin = gIn - lenAll - 0.5, gMax = gOut + 0.5;
  const state = { g: gMin + lenAll, dir: 1, wait: 2, speed: 2.2 };

  const carU = (c, flip, f) => (c.u0 + (flip ? 1 - f : f) * c.w) / SW;
  const h = SH * PX;
  // The car's "up": straight up on gentle grades (pixel columns stay upright),
  // turning to square with the track on steep ones so cars keep their shape.
  const up = { x: 0, y: 1 };
  function setUp(ga, gb) {
    const A = pointAt(ga), xa = A.x, ya = A.y, Bp = pointAt(gb);
    const dx = Bp.x - xa, dy = Bp.y - ya, l = Math.hypot(dx, dy) || 1;
    const k = Math.max(0, Math.min(1, (Math.abs(dy) / (Math.abs(dx) || 1e-3) - 0.22) / 0.3));
    const nx = -dy / l * k, ny = 1 + (dx / l - 1) * k, n = Math.hypot(nx, ny);
    up.x = nx / n; up.y = ny / n;
  }
  function setV(v, X, Y, U, V, s) {
    pos[v * 3] = X; pos[v * 3 + 1] = Y; pos[v * 3 + 2] = Z; uv[v * 2] = U; uv[v * 2 + 1] = V;
    // Fading into the dark just inside the tunnel mouth.
    const k = s >= 0.15 ? scaleAt(s) : Math.max(0.04, 1 + (s - 0.15) * 3);
    col[v * 3] = col[v * 3 + 1] = col[v * 3 + 2] = k;
  }
  function quad(q, c, flip, ga, gb, f0, f1) {
    const o = q * 4;
    if (gb <= ga) { for (let k = 0; k < 12; k++) pos[o * 3 + k] = 0; return; }
    const A = pointAt(ga), xa = A.x, ya = A.y, sa = A.s;
    const Bp = pointAt(gb), xb = Bp.x, yb = Bp.y, sb = Bp.s;
    const ua = carU(c, flip, f0), ub = carU(c, flip, f1), height = h * scaleAt((sa + sb) / 2), hx = up.x * height, hy = up.y * height;
    setV(o, xa, ya, ua, 0, sa); setV(o + 1, xb, yb, ub, 0, sb); setV(o + 2, xb + hx, yb + hy, ub, 1, sb); setV(o + 3, xa + hx, ya + hy, ua, 1, sa);
  }

  const engine = { visible: false, cx: 0, cy: 0, scale: 1 };
  function place() {
    // Cars trail behind the engine: going down (dir 1) the engine leads at the
    // far end of the line; going up it leads at the tunnel end.
    let g = state.g, anyVisible = false;
    for (let i = 0; i < cars.length; i++) {
      const c = cars[i], w = c.w * PX;
      let a, b;
      if (state.dir > 0) { b = g; a = g - w; g = a - gap; } else { a = g; b = g + w; g = b + gap; }
      const flip = c.eng && state.dir > 0;
      const ca = Math.max(a, gIn), cb = Math.min(b, gOut);
      if (cb <= ca) { quad(i * 2, c, flip, 0, 0); quad(i * 2 + 1, c, flip, 0, 0); continue; }
      anyVisible = true;
      setUp(ca, cb);
      // Split at the tunnel mouth.
      const m = Math.max(ca, Math.min(cb, sigPortal + 0.35));
      quad(i * 2, c, flip, ca, m, (ca - a) / w, (m - a) / w);
      quad(i * 2 + 1, c, flip, m, cb, (m - a) / w, (cb - a) / w);
    }
    tg.attributes.position.needsUpdate = true; tg.attributes.uv.needsUpdate = true; tg.attributes.color.needsUpdate = true;
    const front = state.g, F0 = pointAt(front);
    head.visible = anyVisible && front > sigPortal + 0.2 && front < gOut;
    const scale = scaleAt(F0.s);
    head.scale.set(3.2 * scale, 2.2 * scale, 1);
    const F1 = pointAt(front + state.dir * 0.6);
    head.position.set(F1.x, F1.y + 2.2 * PX * scale, Z + 0.4);
    const chimG = state.g - state.dir * 3 * PX, C = pointAt(chimG);
    engine.visible = anyVisible && chimG > sigPortal + 0.3 && chimG < gOut - 0.5;
    engine.scale = scaleAt(C.s);
    engine.cx = C.x; engine.cy = C.y + h * engine.scale;
    return engine;
  }

  function update(t, dt) {
    if (state.wait > 0) state.wait -= dt;
    else {
      // A little slower on the steep parts.
      const A = pointAt(state.g), y0 = A.y, B2 = pointAt(state.g + 0.3);
      const slope = Math.abs(B2.y - y0) / 0.3;
      state.g += state.dir * state.speed * dt * (1 - 0.3 * Math.min(1, slope * 1.5)) * (state.g < sigPortal + 4 ? 0.8 : 1);
      if ((state.dir > 0 && state.g - lenAll > gOut + 0.5) || (state.dir < 0 && state.g < gMin)) {
        state.dir = -state.dir; state.wait = rr(10, 22);
        state.g = state.dir > 0 ? gMin + lenAll : gMax;
      }
    }
    const e = place();
    nextPuff -= dt;
    if (e.visible && state.wait <= 0 && nextPuff <= 0) {
      nextPuff = 0.22;
      const k = puffI++ % NP;
      pp[k * 3] = e.cx; pp[k * 3 + 1] = e.cy; pp[k * 3 + 2] = Z + 0.5; pa[k] = 0;
      pv[k * 2] = (-state.dir * 0.6 + rr(-0.2, 0.2)) * e.scale; pv[k * 2 + 1] = rr(0.9, 1.3) * e.scale;
    }
    for (let k = 0; k < NP; k++) {
      if (pa[k] >= 1) continue;
      pa[k] = Math.min(1, pa[k] + dt / 2.2);
      pp[k * 3] += pv[k * 2] * dt; pp[k * 3 + 1] += pv[k * 2 + 1] * dt * (1 - pa[k] * 0.6);
    }
    sg.attributes.position.needsUpdate = true; sg.attributes.age.needsUpdate = true;
    tunnelGlow.material.uniforms.strength.value = 0.33 + 0.06 * Math.sin(t * 7.3) * Math.sin(t * 2.1);
  }
  // For exporting stills: put the train at a fixed point on its run, with a
  // little steam already in the air.
  function placeAt(u) {
    state.wait = 0; state.dir = 1;
    // Capture by fraction of the route, independent of perspective and speed.
    const target = u * S1;
    let k = 0;
    while (k < NR - 1 && rs[k] < target) k++;
    state.g = Math.min(gOut, sigTotal * k / (NR - 1));
    const e = place();
    for (let k = 0; k < 6; k++) {
      const age = k / 6;
      pa[k] = age; pp[k * 3] = e.cx - age * 4.5 * e.scale; pp[k * 3 + 1] = e.cy + age * 2.2 * e.scale; pp[k * 3 + 2] = Z + 0.5;
      pv[k * 2] = -0.6; pv[k * 2 + 1] = 1;
    }
    puffI = 6;
  }
  return { update, placeAt };
}
