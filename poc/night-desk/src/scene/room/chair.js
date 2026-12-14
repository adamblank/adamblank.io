// The wooden chair in the front-left corner, seen from behind, with a
// fair-isle knit blanket (crimson and cream, fringed) draped over its back.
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
  chair.position.set(-4.35, 0, 1.75);
  chair.rotation.y = 0.5;
  parent.add(chair);

  // Chair frame, local x across, z toward the viewer.
  const W = toon(0xffffff, { vertexColors: true });
  const f = collector();
  const wood = 0xa8683a, hi = 0xc88650, dk = 0x7a4626, SEAT = -1.5;
  for (const dx of [-0.72, 0.72]) {
    f.box(0.16, 2.9, 0.16, wood, dx, SEAT + 1.2, 0);                      // back posts
    f.box(0.2, 0.12, 0.2, hi, dx, 1.0, 0);                                 // finials
    f.box(0.14, 1.2, 0.14, dk, dx, SEAT - 0.45, 0.9);                      // front legs
  }
  f.box(1.6, 0.2, 0.14, hi, 0, 0.78, 0);                                   // top rail
  f.box(1.6, 0.14, 0.12, wood, 0, 0.2, 0);                                 // mid rail
  for (const dx of [-0.42, -0.14, 0.14, 0.42]) f.box(0.08, 0.7, 0.07, dk, dx, 0.5, 0);   // slats
  f.box(1.7, 0.18, 1.1, wood, 0, SEAT, 0.45);                              // seat
  f.build(W, chair);

  // The blanket: a grid that follows a cross-section over the top rail, longer on the viewer's side.
  const prof = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.15, -0.22), new THREE.Vector3(0, 0.45, -0.17), new THREE.Vector3(0, 0.88, -0.08),
    new THREE.Vector3(0, 0.95, 0.04), new THREE.Vector3(0, 0.85, 0.15), new THREE.Vector3(0, 0.3, 0.2), new THREE.Vector3(0, -0.5, 0.26),
    new THREE.Vector3(0, -0.95, 0.3)]).getSpacedPoints(16);
  const COLS = 14, ROWS = prof.length - 1, BW = 1.85;
  const pos = [], uv = [], ind = [];
  for (let r = 0; r <= ROWS; r++) for (let c = 0; c <= COLS; c++) {
    const u = c / COLS, p = prof[r], fold = Math.sin(u * 9 + r * 0.4) * 0.025 * (r / ROWS);
    // The front hangs shorter than the back: the texture runs along the whole profile.
    pos.push((u - 0.5) * BW + Math.sin(r * 0.5) * 0.03, p.y, p.z + fold);
    uv.push(u * 1.0, 1 - (r / ROWS) * 0.99);
  }
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const a = r * (COLS + 1) + c, b = a + 1, d = a + COLS + 1, e = d + 1;
    ind.push(a, d, b, b, d, e);
  }
  const bg = new THREE.BufferGeometry();
  bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  bg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  bg.setIndex(ind); bg.computeVertexNormals();
  const blanket = new THREE.Mesh(bg, knitMat);
  blanket.position.set(0.05, 0.0, 0);
  blanket.rotation.z = 0.04;
  chair.add(blanket);
  return {};
}
