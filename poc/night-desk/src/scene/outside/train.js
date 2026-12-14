// A small red train. It comes out of a lit tunnel high on the near hill, runs
// down a curving wooden trestle and disappears into the forest; the next run
// climbs back up into the tunnel. Steam puffs from the engine's chimney and
// its headlamp throws a warm glow.
import { TPU, hex, mix, canvasLayer, layerMesh, layerTexture, pine } from './paint.js';
import { glow } from './sky.js';

const Z = -28.5;

export function buildTrain(kit, parent, { nearAt }) {
  const { THREE, rand, rr } = kit;

  // The route, left (tunnel) to right (into the trees).
  const pts = [[-42.5, 16.4], [-37, 16], [-31.5, 14.8], [-26.5, 12.8], [-22, 10.2], [-18, 7.2], [-14.5, 3.8], [-11.5, 0], [-9, -4]]
    .map(([x, y]) => new THREE.Vector3(x, y, Z));
  const curve = new THREE.CatmullRomCurve3(pts);
  const N = 400, trackY = new Float32Array(N + 1);
  const xA = pts[0].x, xB = pts[pts.length - 1].x;
  {
    const tmp = new THREE.Vector3();
    let j = 0;
    const samples = [];
    for (let i = 0; i <= 2000; i++) { curve.getPoint(i / 2000, tmp); samples.push([tmp.x, tmp.y]); }
    for (let i = 0; i <= N; i++) {
      const x = xA + (xB - xA) * i / N;
      while (j < samples.length - 2 && samples[j + 1][0] < x) j++;
      const [x0, y0] = samples[j], [x1, y1] = samples[j + 1];
      trackY[i] = y0 + (y1 - y0) * Math.max(0, Math.min(1, (x - x0) / ((x1 - x0) || 1)));
    }
  }
  const yAt = x => { const t = Math.max(0, Math.min(N, (x - xA) / (xB - xA) * N)); const i = Math.min(N - 1, Math.floor(t)); return trackY[i] + (trackY[i + 1] - trackY[i]) * (t - i); };
  const portalX = xA + 0.9;

  // ---- The trestle and tunnel portal, painted on one layer.
  {
    const L = canvasLayer({ x0: -50, x1: -6, yBase: -8, yTop: 22 });
    const rail = hex(0x9a8aa8), deck = hex(0x2c2230), post = hex(0x3a2c3c), postLit = hex(0x5e4a5a), brace = hex(0x322634);
    // Ground under the trestle, as seen from the front (the hill sits behind it).
    const ground = x => nearAt(x + 1.15) - 1.3;
    const x0 = Math.ceil(L.px(portalX + 0.4)), x1 = L.W;
    for (let x = x0; x < x1; x++) {
      const ty = Math.round(L.py(yAt(L.wx(x))));
      L.set(x, ty, rail); L.set(x, ty + 1, deck); L.set(x, ty + 2, deck);
    }
    // Posts every few texels, with cross braces between them.
    let prev = null;
    for (let x = x0 + 2; x < x1; x += 6) {
      const ty = Math.round(L.py(yAt(L.wx(x)))) + 3, gy = Math.round(L.py(ground(L.wx(x))));
      if (gy - ty < 2) { prev = null; continue; }
      for (let y = ty; y < gy; y++) { L.set(x, y, post); L.set(x + 1, y, postLit); }
      if (prev) {
        const [px, pty, pgy] = prev;
        const top = Math.max(ty, pty), bot = Math.min(gy, pgy);
        for (let y = top; y + 6 <= bot; y += 6) {
          for (let k = 0; k <= 4; k++) { L.set(px + 2 + k, y + Math.round(k * 1.5), brace); L.set(px + 2 + k, y + 6 - Math.round(k * 1.5), brace); }
          for (let k = px + 2; k < x; k++) L.set(k, y, brace);
        }
      }
      prev = [x, ty, gy];
    }
    // Little pines around the post feet.
    const pal = { body: hex(0x14303a), lit: hex(0x2a4e58), dark: hex(0x0e2228), tip: hex(0x2a4e58) };
    for (let i = 0; i < 26; i++) {
      const wx = rr(portalX + 3, -10), gy = L.py(ground(wx));
      pine(L, L.px(wx), gy + rr(1, 4), rr(5, 9), pal);
    }
    // The tunnel portal: a stone arch with a warm glow inside, set in the hillside.
    const px = Math.round(L.px(portalX)), py = Math.round(L.py(yAt(portalX))) + 2;
    const stone = hex(0x5a5670), stoneLit = hex(0x8a84a0), stoneDark = hex(0x3a3650), mortar = hex(0x2e2a40);
        // Opening: 9 texels wide, straight sides, a round top; a ring of stone around it.
    const inside = (dx, dy) => Math.abs(dx) <= 4.5 && (dy >= -6 || Math.hypot(dx, dy + 6) <= 4.6);
    for (let y = py - 14; y <= py; y++) for (let x = px - 8; x <= px + 8; x++) {
      const dx = x - px, dy = y - py;
      if (inside(dx, dy)) {
        // Lamplight inside, brightest low in the middle, dark up in the vault.
        const t = Math.max(0, 1 - Math.hypot(dx * 0.9, (dy + 2) * 0.8) / 7);
        L.set(x, y, mix(hex(0x24121a), hex(0xffb468), Math.round(t * 3) / 3));
      } else if (Math.abs(dx) <= 7 && (dy >= -6 ? true : Math.hypot(dx, dy + 6) <= 7)) {
        const block = (((x - px + 20) >> 1) + ((y - py + 20) >> 1)) % 3 === 0;
        L.set(x, y, block ? mortar : dx > 1 ? stoneLit : dx < -1 ? stoneDark : stone);
      }
    }
    // A lantern above the arch.
    L.set(px, py - 14, hex(0x2a2030)); L.set(px, py - 15, hex(0xffe0a0));
    layerMesh(THREE, parent, L, Z - 0.2);
    const g = glow(THREE, 0xffa050, 0.35, 3); g.scale.set(4, 4, 1);
    g.position.set(L.wx(px), L.wy(py - 3), Z + 0.3);
    parent.add(g);
    var tunnelGlow = g;
    const lg = glow(THREE, 0xffc070, 0.45, 2); lg.scale.set(2.2, 2.2, 1);
    lg.position.set(L.wx(px), L.wy(py - 15), Z + 0.3);
    parent.add(lg);
  }

  // ---- The train: a sprite sheet (engine and carriage), drawn as sheared quads
  // so pixel columns stay upright on the slope.
  const SW = 32, SH = 8;
  const S = canvasLayer({ x0: 0, x1: SW / TPU, yBase: 0, yTop: SH / TPU });
  {
    const red = hex(0xd0402c), redLit = hex(0xf06a44), dark = hex(0x6a1c1c), roof = hex(0x3a1820), win = hex(0xffd77a), wheel = hex(0x18121a), brass = hex(0xe0b050);
    // Carriage, x 0..10: roof, body with a row of windows, dark skirt, wheels.
    for (let x = 0; x < 10; x++) {
      S.set(x, 2, x === 0 || x === 9 ? roof : mix(roof, red, 0.3));
      for (let y = 3; y < 6; y++) S.set(x, y, y === 3 ? redLit : red);
      S.set(x, 6, dark);
    }
    for (const x of [1, 2, 4, 5, 7, 8]) S.set(x, 4, win);
    for (const x of [1, 8]) S.set(x, 7, wheel);
    // Engine, x 12..24, facing left: chimney, boiler, cab with a lit window.
    const e = 12;
    for (let x = 0; x < 12; x++) {
      const cab = x >= 8;
      for (let y = cab ? 1 : 3; y < 7; y++) S.set(e + x, y, y === 6 ? dark : (y === (cab ? 1 : 3) ? redLit : red));
    }
    S.set(e + 2, 1, roof); S.set(e + 2, 2, roof); S.set(e + 3, 2, roof); S.set(e + 2, 0, roof);   // chimney
    S.set(e + 9, 2, win); S.set(e + 10, 2, win); S.set(e + 9, 3, win);
    for (let x = 1; x < 7; x++) S.set(e + x, 4, x % 2 ? red : redLit);
    S.set(e, 4, brass); S.set(e, 5, hex(0xfff2c0));   // headlamp
    for (const x of [2, 5, 9]) S.set(e + x, 7, wheel);
  }
  const sheetTex = layerTexture(THREE, S);
  const cars = [{ w: 12, u0: 12, eng: true }, { w: 10, u0: 0 }, { w: 10, u0: 0 }, { w: 10, u0: 0 }];
  const NV = cars.length * 4;
  const pos = new Float32Array(NV * 3), uv = new Float32Array(NV * 2), idx = [];
  for (let i = 0; i < cars.length; i++) { const b = i * 4; idx.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  const tg = new THREE.BufferGeometry();
  tg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  tg.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  tg.setIndex(idx);
  const trainMesh = new THREE.Mesh(tg, new THREE.MeshBasicMaterial({ map: sheetTex, alphaTest: 0.5, fog: false, side: THREE.DoubleSide }));
  trainMesh.frustumCulled = false;
  parent.add(trainMesh);
  const head = glow(THREE, 0xffd890, 0.6, 3); head.scale.set(3.2, 2.2, 1);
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

  // Run state: s is the engine's distance along the track in outside x units.
  const PX = 1 / TPU, gap = PX;
  const lenAll = cars.reduce((a, c) => a + c.w * PX + gap, 0);
  const sMin = portalX - lenAll - 1, sMax = xB + 2;
  const state = { s: sMin + lenAll, dir: 1, wait: 2, speed: 2.4 };

  // Texture u for outside x t on a car spanning [a, a + w] (flipped for the engine running right).
  const carU = (c, a, w, flip, t) => { let f = (t - a) / w; if (flip) f = 1 - f; return (c.u0 + f * c.w) / SW; };
  const setV = (v, X, Y, U, V) => { pos[v * 3] = X; pos[v * 3 + 1] = Y; pos[v * 3 + 2] = Z; uv[v * 2] = U; uv[v * 2 + 1] = V; };
  const engine = { visible: false, cx: 0, cy: 0 };

  function place() {
    // Lay the cars out behind the engine. Going right (dir 1) the engine leads at
    // the right end, facing right; going left it leads at the left end.
    let x = state.s;
    let anyVisible = false;
    for (let i = 0; i < cars.length; i++) {
      const c = cars[i], w = c.w * PX;
      // Car spans [a, b] in x.
      let a, b;
      if (state.dir > 0) { b = x; a = x - w; x = a - gap; } else { a = x; b = x + w; x = b + gap; }
      let ca = Math.max(a, portalX), cb = Math.min(b, xB);
      const vis = cb > ca;
      const o = i * 4;
      if (!vis) { for (let k = 0; k < 12; k++) pos[o * 3 + k] = 0; continue; }
      anyVisible = true;
      // UVs: engine faces left in the sheet; flip it when running right.
      const flip = c.eng && state.dir > 0;
      const h = SH * PX;
      const ya = yAt(ca), yb = yAt(cb);
      const ua = carU(c, a, w, flip, ca), ub = carU(c, a, w, flip, cb);
      setV(o, ca, ya - PX, ua, 0); setV(o + 1, cb, yb - PX, ub, 0); setV(o + 2, cb, yb - PX + h, ub, 1); setV(o + 3, ca, ya - PX + h, ua, 1);
    }
    tg.attributes.position.needsUpdate = true; tg.attributes.uv.needsUpdate = true;
    // Headlamp and chimney positions.
    const front = state.s;
    head.visible = anyVisible && front > portalX + 0.2 && front < xB;
    head.position.set(front + state.dir * 0.6, yAt(front) + 2.2 * PX, Z + 0.4);
    const chim = state.dir > 0 ? state.s - 3 * PX : state.s + 3 * PX;
    engine.visible = anyVisible && chim > portalX + 0.3 && chim < xB - 0.5; engine.cx = chim; engine.cy = yAt(chim) + SH * PX;
    return engine;
  }

  function update(t, dt) {
    if (state.wait > 0) state.wait -= dt;
    else {
      state.s += state.dir * state.speed * dt * (0.75 + 0.25 * Math.min(1, Math.abs(yAt(state.s) - 16) / 4));
      if ((state.dir > 0 && state.s - lenAll > sMax) || (state.dir < 0 && state.s < sMin)) {
        state.dir = -state.dir; state.wait = rr(10, 22);
        state.s = state.dir > 0 ? sMin + lenAll : sMax + 1;
      }
    }
    const e = place();
    // Steam.
    nextPuff -= dt;
    if (e.visible && state.wait <= 0 && nextPuff <= 0) {
      nextPuff = 0.22;
      const k = puffI++ % NP;
      pp[k * 3] = e.cx; pp[k * 3 + 1] = e.cy; pp[k * 3 + 2] = Z + 0.5; pa[k] = 0;
      pv[k * 2] = -state.dir * 0.6 + rr(-0.2, 0.2); pv[k * 2 + 1] = rr(0.9, 1.3);
    }
    for (let k = 0; k < NP; k++) {
      if (pa[k] >= 1) continue;
      pa[k] = Math.min(1, pa[k] + dt / 2.2);
      pp[k * 3] += pv[k * 2] * dt; pp[k * 3 + 1] += pv[k * 2 + 1] * dt * (1 - pa[k] * 0.6);
    }
    sg.attributes.position.needsUpdate = true; sg.attributes.age.needsUpdate = true;
    // The tunnel lamp flickers a little.
    tunnelGlow.material.uniforms.strength.value = 0.33 + 0.06 * Math.sin(t * 7.3) * Math.sin(t * 2.1);
  }
  // For exporting stills: put the train at a fixed point on its run, with a
  // little steam already in the air.
  function placeAt(u) {
    state.wait = 0; state.dir = 1;
    state.s = portalX + (xB - portalX) * u;
    const e = place();
    for (let k = 0; k < 6; k++) {
      const age = k / 6;
      pa[k] = age; pp[k * 3] = e.cx - 0.6 * age * 2.2 - age * 2.4 * 2.2 * 0.6; pp[k * 3 + 1] = e.cy + age * 2.2; pp[k * 3 + 2] = Z + 0.5;
      pv[k * 2] = -0.6; pv[k * 2 + 1] = 1;
    }
    puffI = 6;
  }
  return { update, placeAt };
}
