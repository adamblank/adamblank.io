// The bookshelf on the wall left of the window: books of every height and
// colour with banded spines, a few leaning or lying in stacks, and small
// things between them (a firefly jar, a candle, a picture, a little plant,
// a mug of pencils). Everything static is merged into two meshes.
import { collector } from './merge.js';

export function buildBookshelf(kit, parent, { wood }) {
  const { THREE, rand, rr, pick, texMat, toon } = kit;
  const sx = -5.2, HALF = 1.3, ZC = -0.75, ZF = ZC + 0.225;       // book centre z and spine plane
  const rows = [-0.65, 0.55, 1.75, 2.95, 4.15];                      // top surface of each board
  const TOP = 5.32;

  // Frame: back, sides, boards, cap, all one mesh using the wood texture.
  const frameMat = texMat(wood.light, 1, 1, 0xffffff); frameMat.vertexColors = true;
  const fr = collector({ tile: 0.9 });
  fr.box(2.6, 7.0, 0.1, 0x7a5030, sx, 2.0, -1.0);
  for (const dx of [-HALF, HALF]) fr.box(0.16, 7.0, 0.78, 0xf0b080, sx + dx, 2.0, -0.66);
  for (const sy of rows) {
    fr.box(2.6, 0.13, 0.72, 0xffc08a, sx, sy - 0.065, -0.64);
    fr.box(2.4, 0.07, 0.02, 0xd69c68, sx, sy - 0.16, -0.28);       // under-lip catching light
    fr.box(2.4, 0.3, 0.05, 0x24130a, sx, sy - 0.25, -0.96);        // shadow under the board
  }
  fr.box(2.8, 0.16, 0.86, 0xffc890, sx, TOP, -0.62);               // cap
  fr.box(2.9, 0.08, 0.9, 0xe0a070, sx, TOP + 0.12, -0.62);
  fr.build(frameMat, parent);

  // Items: vertex-coloured, lit by the toon ramp.
  let it = collector();
  const COL = [0x9a3430, 0x3a6e58, 0x34488a, 0xb8923e, 0x7a3a68, 0x4a7e90, 0xb4562e, 0x6a6a3c, 0xcdbd98, 0xa87444, 0x3c3c52, 0xc2573f];
  const BAND = [0xe6c970, 0xe9dcc0, 0xd2a050];

  const book = (x, sy, w, h, c, lean = 0) => {
    const bandC = pick(BAND), cx = x - Math.sin(lean) * h / 2, cy = sy + Math.cos(lean) * h / 2 + (lean ? w / 2 * Math.abs(Math.sin(lean)) : 0);
    // Spine details are placed in the book's own frame, so they lean with it.
    const loc = (ox, oy, oz) => [cx + ox * Math.cos(lean) - oy * Math.sin(lean), cy + ox * Math.sin(lean) + oy * Math.cos(lean), oz];
    it.box(w, h, 0.45, c, cx, cy, ZC, 0, 0, lean);
    const n = rand();
    if (w > 0.1) {
      for (const f of n < 0.5 ? [0.38, 0.32] : n < 0.8 ? [0.3] : []) it.box(w + 0.01, 0.035, 0.02, bandC, ...loc(0, h * f, ZF + 0.005), 0, 0, lean);
      it.box(w + 0.01, 0.035, 0.02, bandC, ...loc(0, -h * 0.38, ZF + 0.005), 0, 0, lean);
      if (rand() < 0.7 && w > 0.13) it.box(w * 0.5, rr(0.1, 0.2), 0.02, 0xefe2c4, ...loc(0, rr(-0.05, 0.12) * h, ZF + 0.005), 0, 0, lean);
    }
    return w;
  };
  const lying = (x, sy, w, n) => {
    let y = sy;
    for (let i = 0; i < n; i++) {
      const h = rr(0.12, 0.2), ww = w * rr(0.82, 1), dx = rr(-0.05, 0.06);
      it.box(ww, h, 0.46, pick(COL), x + w / 2 + dx, y + h / 2, ZC);
      it.box(ww - 0.05, h - 0.05, 0.02, 0xe9dcc0, x + w / 2 + dx + 0.01, y + h / 2, ZF + 0.005);   // page edges
      y += h;
    }
    return y;
  };

  // Small objects. Each returns its width; fireflies and the flame are animated.
  const glow = [];   // [x, y, z, size, kind]
  const objects = {
    jar(x, sy) {
      it.cyl(0.17, 0.17, 0.4, 8, 0xa8d4cc, x + 0.18, sy + 0.2, ZC + 0.03);
      it.cyl(0.18, 0.18, 0.06, 8, 0x8a6a3a, x + 0.18, sy + 0.43, ZC + 0.03);
      it.cyl(0.1, 0.12, 0.08, 6, 0x5a3a1a, x + 0.18, sy + 0.05, ZC + 0.03);
      for (let i = 0; i < 3; i++) glow.push([x + 0.1 + i * 0.08, sy + 0.14 + i * 0.1, ZC + 0.2, 0.05, 'fly', i]);
      return 0.4;
    },
    candle(x, sy) {
      it.cyl(0.14, 0.17, 0.07, 8, 0xc8913c, x + 0.17, sy + 0.035, ZC);
      it.cyl(0.07, 0.07, 0.32, 8, 0xf0e4c8, x + 0.17, sy + 0.23, ZC);
      glow.push([x + 0.17, sy + 0.44, ZC, 0.07, 'flame', 0]);
      return 0.38;
    },
    frame(x, sy) {
      it.box(0.36, 0.44, 0.04, 0x4a2a14, x + 0.2, sy + 0.22, ZC + 0.12, -0.12, 0, 0.04);
      it.box(0.26, 0.34, 0.02, 0x5a78b0, x + 0.2, sy + 0.23, ZC + 0.15, -0.12, 0, 0.04);
      it.box(0.26, 0.12, 0.022, 0x2f5a3a, x + 0.2, sy + 0.14, ZC + 0.155, -0.12, 0, 0.04);
      it.box(0.05, 0.08, 0.02, 0xf0d890, x + 0.27, sy + 0.34, ZC + 0.158, -0.12, 0, 0.04);
      return 0.45;
    },
    plant(x, sy) {
      it.cyl(0.17, 0.12, 0.24, 8, 0xc9a284, x + 0.2, sy + 0.12, ZC);
      it.cyl(0.18, 0.18, 0.04, 8, 0xe0bc9c, x + 0.2, sy + 0.25, ZC);
      for (let i = 0; i < 7; i++) {
        const a = -1.1 + i * 0.37;
        it.box(0.1, 0.26, 0.02, i % 2 ? 0x6f9a3c : 0x8fb84c, x + 0.2 + Math.sin(a) * 0.16, sy + 0.4 + Math.cos(a) * 0.1, ZC + (i % 3 - 1) * 0.04, 0, 0, -a);
      }
      return 0.42;
    },
    mug(x, sy) {
      it.cyl(0.14, 0.12, 0.28, 8, 0x5a7a8a, x + 0.17, sy + 0.14, ZC);
      for (let i = 0; i < 3; i++) it.box(0.025, 0.28, 0.025, [0xe6c970, 0xb4562e, 0x3a6e58][i], x + 0.1 + i * 0.07, sy + 0.38, ZC + (i - 1) * 0.02, 0, 0, (i - 1) * 0.12);
      return 0.36;
    },
    globe(x, sy) {
      it.cyl(0.1, 0.12, 0.05, 8, 0x4a2a14, x + 0.2, sy + 0.025, ZC);
      it.cyl(0.02, 0.02, 0.14, 4, 0xc8913c, x + 0.2, sy + 0.12, ZC);
      it.sphere(0.17, 8, 6, 0x4a78a0, x + 0.2, sy + 0.34, ZC);
      it.box(0.12, 0.1, 0.12, 0x6f9a3c, x + 0.18, sy + 0.36, ZC + 0.1);
      return 0.42;
    },
  };
  // Which small thing goes on which row.
  const plan = { 1: ['frame', 'mug'], 2: ['jar', 'candle'], 3: ['globe', 'plant'], 4: ['frame', 'candle'], 0: [] };

  const itReal = it;
  rows.forEach((sy, r) => {
    // The lowest board sits inside the desk top, so its books would poke up through the desk. Lay it out
    // as before (keeps the random sequence, hence every other row) but throw its geometry away.
    it = r === 0 ? collector() : itReal;
    const maxH = (r === rows.length - 1 ? TOP - 0.1 : rows[r + 1] - 0.15) - sy;
    let x = sx - HALF + 0.12;
    const end = sx + HALF - 0.1;
    const slots = [...plan[r]];
    let runs = 0;
    while (x < end - 0.15) {
      const roll = rand();
      if (slots.length && runs >= 1 && roll < 0.42) {
        const name = slots.shift(), w = objects[name](x, sy); x += w + 0.04;
      } else if (roll < 0.62 && end - x > 0.95) {
        const w = rr(0.7, 0.95), top = lying(x, sy, w, 2 + Math.floor(rand() * 3));
        if (rand() < 0.5 && slots.length) objects[slots.shift()](x + 0.1, top - 0.12);   // something sits on the stack
        x += w + 0.04;
      } else {
        const n = 3 + Math.floor(rand() * 6);
        for (let i = 0; i < n && x < end - 0.1; i++) {
          const w = rr(0.1, 0.23), h = Math.min(maxH, rr(0.55, 1.05));
          if (i === n - 1 && rand() < 0.55) {            // the last in a run leans on its neighbour
            const a = rand() < 0.5 ? 0.28 : -0.28;
            book(a > 0 ? x + w + h * 0.14 : x + w * 0.5, sy, w, h, pick(COL), a); x += w + h * 0.28 + 0.03;
          } else { book(x + w / 2, sy, w, h, pick(COL)); x += w + 0.012; }
        }
        runs++;
      }
    }
  });
  it = itReal;
  it.build(toon(0xffffff, { vertexColors: true }), parent);

  // Fireflies in the jar and candle flames: one instanced mesh of flat glow.
  const gm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1.5, 0.3), new THREE.MeshBasicMaterial({ color: 0xffffff }), glow.length || 1);
  gm.count = glow.length;
  gm.setColorAt(0, new THREE.Color(1, 1, 1));
  parent.add(gm);
  const o = new THREE.Object3D(), c = new THREE.Color();
  let acc = 0;
  function update(t, dt) {
    acc += dt; if (dt > 0 && acc < 1 / 24) return; acc = 0;
    glow.forEach(([x, y, z, s, kind, i], k) => {
      if (kind === 'fly') {
        const p = 0.5 + 0.5 * Math.sin(t * (0.9 + i * 0.37) + i * 2.1);
        o.position.set(x + Math.sin(t * 0.5 + i) * 0.03, y + Math.sin(t * 0.7 + i * 2) * 0.03, z);
        o.scale.setScalar(s); c.setRGB(1, 0.9, 0.35).multiplyScalar(0.25 + 0.75 * p * p);
      } else {
        const f = 0.85 + 0.15 * Math.sin(t * 11 + Math.sin(t * 3.1) * 2) + 0.06 * Math.sin(t * 23);
        o.position.set(x + Math.sin(t * 5) * 0.006, y + (f - 1) * 0.06, z);
        o.scale.set(s * 0.8, s * f, s); c.setRGB(1, 0.62 + 0.2 * f, 0.18);
      }
      o.updateMatrix(); gm.setMatrixAt(k, o.matrix); gm.setColorAt(k, c);
    });
    gm.instanceMatrix.needsUpdate = true; gm.instanceColor.needsUpdate = true;
  }
  update(1, 0);
  return { update };
}
