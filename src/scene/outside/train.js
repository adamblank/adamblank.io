// A small red train. It comes out of a lit tunnel high on the near hill, sweeps
// round the hillside on a curving stone viaduct and runs down into the forest;
// the next run climbs back up into the tunnel. Steam puffs from the engine's
// chimney and its headlamp throws a warm glow.
//
// send() starts the next run now if the line is free; onEvent('train', { dir })
// reports each departure ('down' when it leaves the tunnel, 'up' when it sets
// off back up from the forest).
//
// ghost() sends a ghost train while the real one waits off the line: the same
// cars, drawn pale blue-green and see-through with no headlamp and no steam,
// glide up out of the far mist, across the viaduct and fade into the tunnel,
// flickering now and then. The real train's timetable holds until it's gone.
// Asked while the real train is out, the ghost waits for it to finish its run.
//
// The perspective projection is shared by the painted stonework, rails and
// moving cars. The near parapet and scattered trees sit in front of the train.
import { TPU, hex, mix, bayer, dstep, ramp, profile, canvasLayer, layerMesh, layerTexture, pine } from './paint.js';
import { glow } from './sky.js';

const Z = -28.5;
const PX = 1 / TPU;

// s is horizontal distance in the painting, g is distance travelled along
// the railway. Integrate 1 / scale to lay out equally spaced piers in g.
// The inverse gives the train's projected position at a constant line speed.
const PORTAL = [-41.5, 12.8];
const RUN = 55;
const FALL_OFF = 0.013;
const scaleAt = s => 1 - FALL_OFF * s;
const distanceAt = s => -Math.log(scaleAt(s)) / FALL_OFF;
const project = g => -Math.expm1(-FALL_OFF * g) / FALL_OFF;
// Keep the shallow descent across the viaduct. As the line turns away,
// the last stretch appears to rise slightly toward the wooded ridge.
const railY = s => PORTAL[1] - 0.115 * s - 3.85 * ramp(s, 5, 49) + 2.2 * ramp(s, 40, RUN);

export function buildTrain(kit, parent, { nearAt }, { onEvent } = {}) {
  const { THREE, rand, rr } = kit;
  const at = { x: 0, y: 0, s: 0 };
  function pointAt(g) {
    const s = project(g);
    at.x = PORTAL[0] + s; at.y = railY(s); at.s = s;
    return at;
  }

  // Cut a shelf into the hillside at the portal. Across the ravine the
  // piers descend into the forest, then shorten against the far hillside.
  const bank = profile([[0, 1], [8, 1.5], [19, 4.6], [29, 3.8], [36, 2.65], [42, 1.3], [47, 0.62], [RUN, 0.4]]);
  const ground = s => railY(s) - bank(s);
  const P = {
    lit: hex(0x514c6a), shade: hex(0x454062), deep: hex(0x272539), mortar: hex(0x34304a),
    cope: hex(0x8c80a2), vous: hex(0x71698b), ballast: hex(0x2a2430),
    rail: hex(0xa28fac), haze: hex(0x262644), mist: hex(0x56588a),
  };
  const B = canvasLayer({ x0: -46, x1: 18, yBase: -4, yTop: 22 });
  const F = canvasLayer({ x0: -46, x1: 18, yBase: -4, yTop: 22 });
  const SPAN = 3.8, PIER = 0.82, R = (SPAN - PIER) / 2, FIRST = 7;
  const SPAND = 0.48;
  {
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
      const wx = B.wx(x), run = wx - PORTAL[0];
      if (run < 0 || run > RUN) continue;
      const scale = scaleAt(run), s = distanceAt(run), sR = distanceAt(run + PX);
      const yRail = Math.round(B.py(railY(run)));
      const yDeck = yRail + Math.round(2 * scale);
      const yG = Math.round(B.py(ground(run)));
      const vGround = (yG - yDeck) * PX / scale;
      const base = mix(P.lit, P.shade, ramp(run, 8, 34));
      const ws = 0.24 + 0.25 * ramp(run, 8, 34);
      // A cut of dark earth under the track ties the abutments into the
      // hillside. Taper it into the ridge above the first houses.
      const foot = Math.round(B.py(Math.min(ground(run) - 0.6, nearAt(wx) - 1)));
      const depth = Math.min(foot, yG + Math.round((14 + hash(x, 0) * 5) * (1 - ramp(run, 34, 49))));
      for (let y = yG; y <= depth; y++) {
        // Let the valley mist show through below the far footings.
        const mist = ramp(y, yG, depth + 1) * ramp(run, 23, 36);
        if (bayer(x, y) < mist) continue;
        const shade = hash(x, y) < 0.25 ? 0x24344a : 0x18263a;
        B.set(x, y, mix(hex(shade), P.mist, 0.34 * ramp(run, 30, RUN) + 0.55 * mist));
      }
      // Keep the wheel contact line fixed as the deck narrows to one pixel.
      if (scale > 0.66) B.set(x, yRail - 1, P.ballast);
      B.set(x, yRail, mix(P.rail, P.mist, ramp(run, 37, RUN)));
      for (let y = yRail + 1; y <= yDeck; y++) F.set(x, y, y === yDeck ? P.deep : base);
      for (let y = yDeck + 1; y <= yG; y++) {
        const v = (y - yDeck) * PX / scale;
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
          c = (Math.floor(ang / 0.2) & 1) ? P.vous : mix(P.vous, base, 0.4);
        } else {
          // Coursed stone: rows of blocks with staggered joints, each block a slightly different tone.
          const row = Math.floor((y + 1) / 3), along = s * TPU / 5 + (row & 1) * 0.5, blk = Math.floor(along);
          const t = hash(row, blk);
          c = t < 0.3 ? mix(base, P.shade, 0.35) : t > 0.8 ? mix(base, P.lit, 0.4) : base;
          if ((y + 1) % 3 === 0 || along - blk < 0.2) c = mix(c, P.mortar, 0.45);
        }
        if (opening(sR, v, vGround)) c = mix(c, P.cope, 0.45);
        // Darker and hazier towards the foot.
        const d = Math.min(1, Math.max(0, (v - 1.5) / Math.max(2, vGround)));
        c = mix(c, P.haze, dstep(d, 3, x, y) * 0.75);
        B.set(x, y, c);
      }
    }
    // The tunnel portal: a stone headwall with a round-arched mouth, dark low
    // down where the track goes in and lit warm up in the vault.
    const px = Math.round(B.px(PORTAL[0])), py = Math.round(B.py(railY(0)));   // rail row at the mouth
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
        B.set(x, y, key ? hex(0x8c80a2) : (k & 1) ? (dx > 0 ? wallLit : wall) : mix(dx > 0 ? wallLit : wall, joint, 0.35));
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
    // Low scrub along the footings, thinning to distant wooded banks.
    const trees = [];
    for (let s = 2.6; s < RUN; s += rr(0.45, 1.25)) {
      const scale = scaleAt(s);
      const base = ground(s) - rr(0.2, 1.5) * scale;
      const h = Math.min(railY(s) - base - 0.36 * scale, rr(0.65, 3.5) * scale);
      trees.push({ x: F.px(PORTAL[0] + s), base: F.py(base), h: h * TPU });
    }
    // Uneven clumps below the distant arches tie the piers into the bank.
    for (let s = 28; s < 44; s += rr(0.3, 0.8)) {
      const taper = 1 - 0.55 * ramp(s, 35, 44);
      const base = ground(s) - rr(0.5, 1.2) * taper;
      trees.push({ x: F.px(PORTAL[0] + s), base: F.py(base), h: rr(1.2, 2.5) * taper * TPU });
    }
    // A shoulder of the ridge hides the end of the track. Keep its lower
    // edge above the village so the forest never paints over the rooftops.
    const ridge = profile([[41, 3.1], [46, 3.6], [50, 4.1], [54, 5.1], [58, 3.1]]);
    for (let x = 0; x < F.W; x++) {
      const s = F.wx(x) - PORTAL[0];
      if (s < 41 || s > 58) continue;
      const bottom = F.py(3.1);
      for (let y = Math.round(F.py(ridge(s))); y < bottom; y++) {
        if (bayer(x, y) > ramp(y, bottom - 5, bottom)) F.set(x, y, pal[0].body);
      }
    }
    for (let s = 42; s < 58; s += rr(0.28, 0.62)) {
      const height = rr(0.7, 1.7) * ramp(s, 45, 53) * (1 - ramp(s, 55, 58));
      if (height > 0.4) trees.push({ x: F.px(PORTAL[0] + s), base: F.py(ridge(s) - 0.3), h: height * TPU });
    }
    trees.sort((a, b) => a.base - b.base);
    for (const t of trees) pine(F, t.x, t.base, t.h, pal[rand() < 0.5 ? 0 : 1], 0.8);
  }
  // Distant trees, earth and masonry share the same atmospheric perspective.
  for (let x = 0; x < B.W; x++) {
    const run = B.wx(x) - PORTAL[0];
    if (run < 12) continue;
    const haze = 0.54 * ramp(run, 12, RUN);
    for (let y = 0; y < B.H; y++) {
      B.tint(x, y, P.haze, haze);
      F.tint(x, y, P.haze, haze);
    }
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
  const trainMat = new THREE.MeshBasicMaterial({ map: sheet, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, vertexColors: true });
  // The ghost: the same sprite sheet in three flat steps of pale blue-green, by brightness.
  const ghostMat = trainMat.clone();
  ghostMat.onBeforeCompile = sh => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      { float l = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
        diffuseColor.rgb = l < 0.22 ? vec3(0.22, 0.42, 0.46) : l < 0.6 ? vec3(0.48, 0.80, 0.76) : vec3(0.82, 1.0, 0.94); }`);
  };
  const trainMesh = new THREE.Mesh(tg, trainMat);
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
      void main(){ vA = age >= 1.0 ? 0.0 : (1.0 - age) * 0.8;
        float scale = clamp(1.0 - (position.x - (${PORTAL[0].toFixed(1)})) * ${FALL_OFF}, 0.0, 1.0);
        gl_PointSize = floor(1.0 + age * 3.5 * scale);
        vA *= scale;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying float vA; void main(){ vec2 p = gl_PointCoord - 0.5; if (dot(p, p) > 0.3) discard;
      float a = floor(vA * 3.0 + 0.5) / 3.0; if (a <= 0.0) discard; gl_FragColor = vec4(0.86, 0.82, 0.94, a); }`,
  }));
  steam.frustumCulled = false;
  parent.add(steam);
  let nextPuff = 0, puffI = 0;

  // Run state: g is the engine's front, in distance along the railway.
  const gap = PX;
  const lenAll = cars.reduce((a, c) => a + c.w * PX + gap, 0);
  const DEEP = 0.7;                                   // how far into the tunnel the train stays visible
  const gIn = -DEEP * 0.45, gOut = distanceAt(RUN);
  const gMin = gIn - lenAll - 0.5, gMax = gOut + 0.5;
  const state = { g: gMin + lenAll, dir: 1, wait: 2, speed: 2.2 };

  const carU = (c, flip, f) => (c.u0 + (flip ? 1 - f : f) * c.w) / SW;
  const h = SH * PX;
  function setV(v, X, Y, U, V, s) {
    pos[v * 3] = X; pos[v * 3 + 1] = Y; pos[v * 3 + 2] = Z; uv[v * 2] = U; uv[v * 2 + 1] = V;
    // Fading into the dark just inside the tunnel mouth.
    const k = s >= 0.15 ? Math.sqrt(scaleAt(s)) : Math.max(0.04, 1 + (s - 0.15) * 3);
    col[v * 3] = col[v * 3 + 1] = col[v * 3 + 2] = k;
  }
  function quad(q, c, flip, ga, gb, f0, f1) {
    const o = q * 4;
    if (gb <= ga) { for (let k = 0; k < 12; k++) pos[o * 3 + k] = 0; return; }
    const A = pointAt(ga), xa = A.x, ya = A.y, sa = A.s;
    const Bp = pointAt(gb), xb = Bp.x, yb = Bp.y, sb = Bp.s;
    const ua = carU(c, flip, f0), ub = carU(c, flip, f1);
    setV(o, xa, ya, ua, 0, sa); setV(o + 1, xb, yb, ub, 0, sb); setV(o + 2, xb, yb + h * scaleAt(sb), ub, 1, sb); setV(o + 3, xa, ya + h * scaleAt(sa), ua, 1, sa);
  }

  const engine = { visible: false, cx: 0, cy: 0, scale: 1 };
  function place(run = state) {
    // Cars trail behind the engine: going down (dir 1) the engine leads at the
    // far end of the line; going up it leads at the tunnel end.
    let g = run.g, anyVisible = false;
    for (let i = 0; i < cars.length; i++) {
      const c = cars[i], w = c.w * PX;
      let a, b;
      if (run.dir > 0) { b = g; a = g - w; g = a - gap; } else { a = g; b = g + w; g = b + gap; }
      const flip = c.eng && run.dir > 0;
      const ca = Math.max(a, gIn), cb = Math.min(b, gOut);
      if (cb <= ca) { quad(i * 2, c, flip, 0, 0); quad(i * 2 + 1, c, flip, 0, 0); continue; }
      anyVisible = true;
      // Split at the tunnel mouth.
      const m = Math.max(ca, Math.min(cb, 0.35));
      quad(i * 2, c, flip, ca, m, (ca - a) / w, (m - a) / w);
      quad(i * 2 + 1, c, flip, m, cb, (m - a) / w, (cb - a) / w);
    }
    tg.attributes.position.needsUpdate = true; tg.attributes.uv.needsUpdate = true; tg.attributes.color.needsUpdate = true;
    // Fade into the mist behind the trees at the far bend.
    const mid = project(run.g - run.dir * lenAll / 2);
    trainMesh.material.opacity = 1 - ramp(mid, 48, RUN);
    const front = run.g, F0 = pointAt(front);
    head.visible = anyVisible && front > 0.2 && front < gOut && !run.ghost;
    const scale = scaleAt(F0.s);
    head.material.uniforms.strength.value = 0.6 * scale * trainMesh.material.opacity;
    head.scale.set(3.2 * scale, 2.2 * scale, 1);
    const F1 = pointAt(front + run.dir * 0.6);
    head.position.set(F1.x, F1.y + 2.2 * PX * scale, Z + 0.4);
    const chimG = run.g - run.dir * 3 * PX, C = pointAt(chimG);
    engine.visible = anyVisible && chimG > 0.3 && chimG < gOut - 0.5 && !run.ghost;
    engine.scale = scaleAt(C.s);
    engine.cx = C.x; engine.cy = C.y + h * engine.scale;
    return engine;
  }

  let sent = false;
  function depart() {
    onEvent?.('train', { dir: state.dir > 0 ? 'down' : 'up' });
  }
  // Start the waiting train now; 'busy' while one is on the line.
  function send() {
    if (state.wait <= 0 || ghost.on) return 'busy';
    state.wait = 0; sent = true;
    depart();
    return 'sent';
  }
  // The ghost train: its own run up the line, on the real train's mesh while that one waits.
  const GHOST_FROM = distanceAt(46), GHOST_SPEED = 2.6, GHOST_FADE = 2.5;
  const ghost = { on: false, ghost: true, g: 0, dir: -1, age: 0 };
  let ghostQueued = false;
  function startGhost() {
    ghostQueued = false;
    Object.assign(ghost, { on: true, g: GHOST_FROM, age: 0 });
    trainMesh.material = ghostMat;
  }
  function sendGhost() {
    if (ghost.on || ghostQueued) return 'busy';
    if (state.wait <= 0) { ghostQueued = true; return 'queued'; }
    startGhost();
    return 'started';
  }
  const flick = n => { const s = Math.sin(n * 12.9898) * 43758.5453; return s - Math.floor(s); };
  function update(t, dt) {
    if (ghost.on) {
      // The real train's timetable holds while the ghost is out.
      if (state.wait > 0) state.wait = Math.max(0.8, state.wait - dt);
      ghost.age += dt;
      ghost.g -= GHOST_SPEED * dt;
      if (ghost.g < gMin) { ghost.on = false; trainMesh.material = trainMat; }
    } else if (state.wait > 0 && ghostQueued) {
      startGhost();   // the real train is home: the ghost that was waiting goes now
    } else if (state.wait > 0) {
      state.wait -= dt;
      if (state.wait <= 0) depart();
    } else {
      state.g += state.dir * state.speed * dt;
      if ((state.dir > 0 && state.g - lenAll > gOut + 0.5) || (state.dir < 0 && state.g < gMin)) {
        state.dir = -state.dir; state.wait = rr(10, 22); sent = false;
        state.g = state.dir > 0 ? gMin + lenAll : gMax;
      }
    }
    const e = place(ghost.on ? ghost : state);
    if (ghost.on) {
      // See-through, fading up out of the mist, with a faint flicker and now and then a deeper one.
      const f = flick(Math.floor(ghost.age * 10)), dip = f > 0.93 ? 0.35 : f > 0.75 ? 0.8 : 1;
      trainMesh.material.opacity *= 0.58 * Math.min(1, ghost.age / GHOST_FADE) * dip;
    }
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
    state.g = distanceAt(u * RUN);
    const e = place();
    for (let k = 0; k < 6; k++) {
      const age = k / 6;
      pa[k] = age; pp[k * 3] = e.cx - age * 4.5 * e.scale; pp[k * 3 + 1] = e.cy + age * 2.2 * e.scale; pp[k * 3 + 2] = Z + 0.5;
      pv[k * 2] = -0.6; pv[k * 2 + 1] = 1;
    }
    puffI = 6;
  }
  return {
    update, placeAt, send,
    // The headlamp's glow (a mesh: position, visible, and its strength uniform), for the fog.
    headlamp: head,
    // A ghost train up the line and into the tunnel: 'started'; 'queued' while the real
    // train is on the line (it goes as soon as that one is home); 'busy' if a ghost is
    // already out or waiting.
    ghost: sendGhost,
    ghostOn: () => ghost.on || ghostQueued,
    // Where the real train is: out on the line, or waiting in a tunnel with `wait` seconds to go.
    status: () => ({ out: state.wait <= 0, wait: Math.max(0, state.wait) }),
    // True while a train sent on request (or a ghost, or one waiting) is still to finish.
    busy: () => sent || ghost.on || ghostQueued,
  };
}
