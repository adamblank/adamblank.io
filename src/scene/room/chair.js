// The wooden chair in the front-left corner, seen from behind, with a
// fair-isle knit blanket (crimson and cream, fringed) draped over its back.
import { FLOOR_Y } from '../layout.js';
import { collector } from './merge.js';

export function buildChair(kit, parent) {
  const { THREE, canvasTex, toon } = kit;

  // Fair-isle: diamonds, chevrons and checks in bands, with a fringe along the bottom.
  const R = '#9a2c42', Rd = '#641a30', Cr = '#f0e2c8', Mu = '#dca84a';
  const knit = canvasTex(64, 96, (g, w) => {
    g.fillStyle = R; g.fillRect(0, 0, w, 92);
    for (let by = 0; by < 92; by += 28) {
    const px = (x, y, c) => { if (by + y < 92) { g.fillStyle = c; g.fillRect(x, by + y, 1, 1); } };
    for (let x = 0; x < w; x++) {
      px(x, 0, Cr); px(x, 1, Cr); px(x, 2, Rd);
      for (let y = 3; y < 10; y++) {                       // diamonds
        const dx = Math.abs((x % 8) - 3.5), dy = Math.abs(y - 6);
        if (dx + dy <= 3) px(x, y, Cr); if (dx + dy <= 1) px(x, y, Rd);
      }
      px(x, 10, x % 2 ? Cr : R); px(x, 11, x % 2 ? R : Mu);
      const zz = Math.abs((x % 8) - 4);                    // chevrons
      px(x, 12 + zz, Cr); px(x, 13 + zz, Cr); px(x, 17 - Math.min(zz, 2), Rd);
      px(x, 19, x % 2 ? R : Cr); px(x, 20, x % 2 ? Mu : R);
      for (let y = 21; y < 27; y++) {                      // stars
        const dx = Math.abs((x % 8) - 3.5), dy = Math.abs(y - 24);
        if (Math.min(dx, dy) < 1 && dx + dy < 3.2) px(x, y, y % 2 ? Cr : Mu);
      }
      px(x, 27, Cr);
    }
    }
    g.clearRect(0, 92, w, 4);
    for (let x = 0; x < w; x += 2) { g.fillStyle = x % 4 ? Cr : '#d9c6a4'; g.fillRect(x, 92, 1, 4); }
  });
  const knitMat = toon(0xffffff, { map: knit, side: THREE.DoubleSide, alphaTest: 0.5 });

  const chair = new THREE.Group();
  chair.position.set(-4.2, 0.45, 2.05);
  chair.rotation.y = 0.5;
  parent.add(chair);

  // Chair frame, local x across, z toward the viewer. Back posts at z 0, seat reaches forward.
  const W = toon(0xffffff, { vertexColors: true });
  const f = collector();
  const wood = 0xa8683a, hi = 0xc88650, dk = 0x7a4626, SEAT = -1.72, PX = 0.72;
  const foot = FLOOR_Y - chair.position.y, leg = SEAT - foot;
  for (const dx of [-PX, PX]) {
    f.box(0.16, 3.3, 0.16, wood, dx, SEAT + 1.3, 0);                       // back posts
    f.cyl(0.1, 0.1, 0.1, 8, hi, dx, 1.2, 0);                               // turned collar
    f.sphere(0.11, 8, 6, hi, dx, 1.34, 0);                                 // rounded finial
    f.box(0.15, leg, 0.15, dk, dx, foot + leg / 2, 0);                        // back legs
    f.box(0.15, leg, 0.15, dk, dx, foot + leg / 2, 0.95);                     // front legs
    f.box(0.1, 0.1, 0.95, dk, dx, foot + 0.53, 0.47);                      // side stretchers
  }
  f.box(2 * PX, 0.1, 0.1, dk, 0, foot + 0.53, 0.95);                       // front stretcher
  const arch = x => 0.78 + 0.07 * (1 - (x / PX) ** 2);                      // gently curved crest rail
  for (let k = 0; k < 8; k++) {
    const x0 = -PX + (k / 8) * 2 * PX, x1 = x0 + 0.18, xm = (x0 + x1) / 2;
    f.box(0.2, 0.26, 0.17, k % 2 ? hi : 0xb87642, xm, arch(xm), 0, 0, 0, Math.atan2(arch(x1) - arch(x0), 0.18));
  }
  f.box(2 * PX, 0.12, 0.12, wood, 0, -0.5, 0);                             // lower back rail
  for (const dx of [-0.5, -0.25, 0, 0.25, 0.5]) f.box(0.09, 0.8, 0.08, dk, dx, 0.2, 0);   // spindles
  f.box(1.7, 0.2, 1.15, wood, 0, SEAT, 0.5);                               // seat
  f.box(1.74, 0.05, 1.19, hi, 0, SEAT + 0.1, 0.5);                         // seat top lip
  f.box(1.5, 0.14, 1, dk, 0, SEAT - 0.15, 0.48);                         // seat apron
  f.build(W, chair);

  // The blanket: a two-layer shell over the top rail (back short, front long), clear of the wood.
  const P = (y, z) => new THREE.Vector3(0, y, z);
  const prof = new THREE.CatmullRomCurve3([P(0.2, -0.25), P(0.6, -0.24), P(1.0, -0.2), P(1.15, -0.1),
    P(1.19, 0.04), P(1.1, 0.18), P(0.88, 0.24), P(0.4, 0.26), P(-0.05, 0.28), P(-0.25, 0.29)]).getSpacedPoints(24);
  let top = 0; prof.forEach((p, r) => { if (p.y > prof[top].y) top = r; });
  const COLS = 14, ROWS = prof.length - 1, BW = 0.62, CX = 0.27, TH = 0.06;
  const pos = [], uv = [], ind = [];
  const layer = (off) => {
    const base = pos.length / 3;
    for (let r = 0; r <= ROWS; r++) {
      const a = prof[Math.max(r - 1, 0)], b = prof[Math.min(r + 1, ROWS)];
      let tz = b.z - a.z, ty = b.y - a.y; const l = Math.hypot(tz, ty) || 1; tz /= l; ty /= l;
      const t = Math.max(0, (r - top) / (ROWS - top));       // front hang: slanted hem, left corner higher
      for (let c = 0; c <= COLS; c++) {
        const u = c / COLS, p = prof[r], w = Math.sin(u * 7 + r * 0.45) * 0.02 * Math.min(1, r / 4);
        const drop = t * (0.35 * u + 0.08 * Math.sin(u * 9)) , sh = -0.12 * t * t;
        pos.push(CX + (u - 0.5) * BW + sh + Math.sin(r * 0.5) * 0.02, p.y + tz * off * TH - drop, p.z - ty * off * TH + w + t * 0.02);
        uv.push(u, 1 - (r / ROWS) * 0.99);
      }
    }
    return base;
  };
  const o = layer(1), i = layer(-1);
  const q = (a, b, c, d) => ind.push(a, c, b, b, c, d);
  for (const base of [o, i]) for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const a = base + r * (COLS + 1) + c; q(a, a + 1, a + COLS + 1, a + COLS + 2);
  }
  for (let r = 0; r < ROWS; r++) for (const c of [0, COLS]) {      // side edges
    const a = r * (COLS + 1) + c, d = a + COLS + 1; q(o + a, i + a, o + d, i + d);
  }
  const bg = new THREE.BufferGeometry();
  bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  bg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  bg.setIndex(ind); bg.computeVertexNormals();
  chair.add(new THREE.Mesh(bg, knitMat));
  const feet = [];
  for (const x of [-PX, PX]) for (const z of [0, 0.95]) {
    feet.push(chair.localToWorld(new THREE.Vector3(x, foot, z)));
  }
  return { feet, frame: chair };
}
