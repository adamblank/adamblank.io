// Pothos ivy cascading from the top-left beam, and the potted pothos on the
// desk that spills over the front edge. All leaves are one instanced mesh of a
// two-tone heart (lit half and shaded half); the vines are one dynamic ribbon
// mesh. Both sway gently, updated about 30 times a second.
import { DESK_Y } from '../layout.js';
import { collector } from './merge.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export function buildPlants(kit, parent) {
  const { THREE, rand, rr, pick, toon } = kit;

  // One leaf: a pothos heart with a drawn-out pointed tip and a notched base, two half
  // hearts (lit and shaded) meeting at the midrib. Local +y is the stem end, -y the tip.
  function half(sign, tone) {
    const s = new THREE.Shape();
    s.moveTo(0, -0.26);
    s.bezierCurveTo(sign * 0.07, -0.15, sign * 0.2, -0.09, sign * 0.2, 0.02);
    s.bezierCurveTo(sign * 0.2, 0.11, sign * 0.1, 0.15, sign * 0.05, 0.11);
    s.lineTo(0, 0.06);
    s.lineTo(0, -0.26);
    const g = new THREE.ShapeGeometry(s, 4);
    const n = g.attributes.position.count, col = new Float32Array(n * 3).fill(tone);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const uv = g.attributes.uv, pos = g.attributes.position;
    for (let i = 0; i < n; i++) uv.setXY(i, (pos.getX(i) + 0.2) / 0.4, (pos.getY(i) + 0.26) / 0.42);
    return g;
  }
  const leafGeo = mergeGeometries([half(-1, 1), half(1, 0.66)]);

  // Tiny variegation texture: green ground, cream-yellow streaks fanning off the midrib.
  const tc = document.createElement('canvas'); tc.width = tc.height = 32;
  {
    const g = tc.getContext('2d');
    g.fillStyle = '#8fb860'; g.fillRect(0, 0, 32, 32);
    // 1px pale midrib plus two diagonal cream/yellow streaks feathering out from it.
    const px = (x, y, c) => { g.fillStyle = c; g.fillRect(x, y, 1, 1); };
    g.fillStyle = '#6fa23f'; g.fillRect(0, 0, 32, 3); g.fillRect(0, 29, 32, 3);
    for (const sd of [-1, 1]) {
      for (let k = 0; k < 9; k++) { px(16 + sd * (2 + k), 7 + k, '#f4efb0'); px(16 + sd * (3 + k), 7 + k, '#f4efb0'); }
      for (let k = 0; k < 7; k++) px(16 + sd * (1 + k), 18 + k, '#e6dc70');
      for (let k = 0; k < 5; k++) px(16 + sd * (3 + k), 14 + k, '#f4efb0');
    }
    for (let y = 3; y < 30; y++) px(16, y, '#fff4c0');
  }
  const leafTex = new THREE.CanvasTexture(tc);
  leafTex.magFilter = THREE.NearestFilter; leafTex.minFilter = THREE.NearestFilter;
  if (THREE.SRGBColorSpace) leafTex.colorSpace = THREE.SRGBColorSpace;
  const leafMat = toon(0xffffff, { side: THREE.DoubleSide, vertexColors: true, map: leafTex });

  const GREENS = [0x9cc04c, 0xb2d05a, 0x86b044, 0xc2dc68, 0x92b84a];
  const leaves = [];   // { strand, i, side, rot, s, z }
  const strands = [];  // { n, base: Float32Array(n*3), phase, amp }

  // A strand follows a curve through the waypoints, with a leaf at each step.
  function strand(way, step, { scale = 1, amp = 0.05, skip = 0, taper = 0.3, tip = null, bright = 0.85 } = {}) {
    const curve = new THREE.CatmullRomCurve3(way.map(p => new THREE.Vector3(...p)));
    const n = Math.max(3, Math.round(curve.getLength() / step));
    const pts = curve.getSpacedPoints(n);
    const st = { n: n + 1, base: new Float32Array((n + 1) * 3), phase: rand() * 6.28, amp, leaves: [] };
    pts.forEach((p, i) => { st.base[i * 3] = p.x; st.base[i * 3 + 1] = p.y; st.base[i * 3 + 2] = p.z; });
    const si = strands.push(st) - 1;
    for (let i = skip; i <= n; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n, i + 1)];
      const side = i % 2 ? 1 : -1;
      // Leaves hang tip-down, following the strand and sagging with gravity.
      let dx = (b.x - a.x) * 2 + side * 0.5, dy = (b.y - a.y) * 2 - 0.9;
      leaves.push({ si, i, side, rot: Math.atan2(dx, -dy) + rr(-0.35, 0.35), s: scale * rr(0.85, 1.2) * ((1 - taper) + taper * (1 - i / (n + 1))), z: rr(-0.12, 0.14), br: bright });
    }
    // A big leaf on the end of a short stem: its notch sits on the stem tip.
    if (tip) leaves.push({ si, i: n, side: 0, rot: tip.rot, s: tip.s, z: rr(-0.1, 0.12), ox: Math.sin(tip.rot) * 0.07 * tip.s, oy: -Math.cos(tip.rot) * 0.07 * tip.s });
  }

  // Ivy: strands hanging from the beam, a fuller cascade to the right.
  {
    const BY = 5.82, BZ = 0.52;
    for (let k = 0; k < 7; k++) {
      const ax = -6.8 + k * 0.42 + rr(-0.08, 0.08);
      const L = rr(0.5, 1.6) + (k % 3 === 1 ? rr(1.2, 2.2) : 0);
      const ph = rand() * 6, way = [], seg = 6;
      for (let j = 0; j <= seg; j++) way.push([ax + Math.sin(j * 1.1 + ph) * 0.16 + j * 0.02, BY - (L * j) / seg - 0.05, BZ + rr(-0.12, 0.28)]);
      strand(way, 0.2, { scale: 1.05, amp: 0.07 });
    }
    // A leafy curtain along the beam itself.
    for (let k = 0; k < 2; k++) {
      const way = [];
      for (let j = 0; j <= 7; j++) way.push([-7.2 + j * 0.5 + k * 0.15, BY - 0.02 - Math.sin(j * 1.3 + k) * 0.1 - 0.12 * k, BZ + 0.1 + k * 0.12]);
      strand(way, 0.22, { scale: 1.1, amp: 0.03 });
    }
  }

  // Desk pothos: a pot, a canopy of arching strands, and trailers that cross the desk and hang over the front.
  const PX = 1.75, PZ = -0.2, EDGE = 0.95, HANG_Z = 1.3;
  {
    const pot = collector();
    pot.cyl(0.36, 0.28, 0.5, 10, 0xd7bfae, PX, DESK_Y + 0.27, PZ)
       .cyl(0.4, 0.37, 0.1, 10, 0xe8d2c0, PX, DESK_Y + 0.5, PZ)
       .cyl(0.32, 0.32, 0.03, 10, 0x3a2412, PX, DESK_Y + 0.55, PZ)
       .cyl(0.18, 0.26, 0.05, 8, 0x4e3220, PX, DESK_Y + 0.58, PZ)   // soil mound
       .cyl(0.44, 0.44, 0.05, 12, 0xa8703c, PX, DESK_Y + 0.025, PZ)   // wooden saucer
       .box(0.14, 0.14, 0.02, 0xa88a96, PX - 0.12, DESK_Y + 0.28, PZ + 0.35);   // a painted patch
    pot.build(toon(0xffffff, { vertexColors: true }), parent);

    // Fountain of short stems from the soil, each carrying one big leaf angled outwards.
    for (let b = 0; b < 9; b++) {
      const a = (b / 9) * Math.PI * 2 + rr(-0.25, 0.25), ca = Math.cos(a), sa = Math.sin(a), h = rr(0.25, 0.5);
      const r = rr(0.12, 0.3);
      const way = [[PX + ca * 0.06, DESK_Y + 0.58, PZ + sa * 0.06], [PX + ca * r, DESK_Y + 0.58 + h, PZ + sa * r * 0.6]];
      const ang = Math.atan2(ca * 1.0 + rr(-0.2, 0.2), -(rr(-0.15, 0.35)));
      strand(way, 5, { amp: 0.03, skip: 99, tip: { rot: ang, s: rr(0.95, 1.25) } });
    }
    // Arching vines with alternating leaves that shrink towards the tips.
    for (let b = 0; b < 5; b++) {
      const a = (b / 5) * Math.PI * 2 + rr(-0.3, 0.3), ca = Math.cos(a), sa = Math.sin(a), R = rr(0.5, 0.8);
      const way = [[PX + ca * 0.1, DESK_Y + 0.58, PZ + sa * 0.1],
        [PX + ca * 0.25, DESK_Y + rr(0.7, 0.9), PZ + sa * 0.18],
        [PX + ca * R * 0.75, DESK_Y + rr(0.6, 0.85), PZ + sa * R * 0.4],
        [PX + ca * R, DESK_Y + rr(0.3, 0.5), PZ + sa * R * 0.5 + 0.1]];
      strand(way, 0.2, { scale: 0.95, taper: 0.5, amp: 0.045, skip: 1 });
    }
    // Trailers heading for the front edge, and one off the right-hand side.
    // Three trailers: two hang over the front edge with bare stem between sparse alternating
    // leaves, one runs along the desk top.
    [[0.6, 0.12, 0], [1.2, -0.1, 1]].forEach(([dx, w, t]) => {
      const x = PX + dx;
      // Leaves hang about 0.2 below their stem, so the stem rides that high over the desk top,
      // rolls over the front edge, and drops well in front of the drawer pulls (z ≈ 1.02).
      strand([[PX + 0.15, DESK_Y + 0.62, PZ + 0.1], [PX + 0.35 + dx * 0.3, DESK_Y + 0.62, PZ + 0.25], [x, DESK_Y + 0.26, PZ + 0.7],
        [x + w * 0.2, DESK_Y + 0.22, EDGE - 0.1], [x + w * 0.3, DESK_Y + 0.1, EDGE + 0.2], [x + w * 0.4, DESK_Y - 1.0 - t * 0.2, HANG_Z],
        [x + w * 0.2, DESK_Y - 1.9 - t * 0.35, HANG_Z]], 0.36, { scale: 1.05, taper: 0.55, amp: 0.035, skip: 2, bright: 1.2 });
    });
    strand([[PX + 0.2, DESK_Y + 0.62, PZ + 0.05], [PX + 0.6, DESK_Y + 0.5, PZ + 0.1], [PX + 1.0, DESK_Y + 0.28, PZ + 0.25], [PX + 1.35, DESK_Y + 0.22, PZ + 0.35]],
      0.34, { scale: 0.95, taper: 0.55, amp: 0.03, skip: 2, bright: 1.2 });
  }

  // Meshes.
  const mesh = new THREE.InstancedMesh(leafGeo, leafMat, leaves.length);
  mesh.frustumCulled = false;
  const c = new THREE.Color();
  leaves.forEach((l, i) => { c.set(pick(GREENS)); c.multiplyScalar(l.br === undefined ? 1 : l.br + 0.15); mesh.setColorAt(i, c); });
  parent.add(mesh);

  // Vine ribbons: two vertices per point, widened in x.
  let total = 0; for (const s of strands) total += s.n;
  const vpos = new Float32Array(total * 2 * 3), idx = [];
  let off = 0;
  for (const s of strands) {
    s.off = off;
    for (let i = 0; i < s.n - 1; i++) { const a = (off + i) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    off += s.n;
  }
  const vg = new THREE.BufferGeometry();
  vg.setAttribute('position', new THREE.BufferAttribute(vpos, 3).setUsage(THREE.DynamicDrawUsage));
  vg.setIndex(idx);
  const vines = new THREE.Mesh(vg, new THREE.MeshBasicMaterial({ color: 0x3e5a28, side: THREE.DoubleSide }));
  vines.frustumCulled = false;
  parent.add(vines);

  const o = new THREE.Object3D();
  let acc = 1;
  function update(t, dt) {
    acc += dt; if (dt > 0 && acc < 1 / 30) return; acc = 0;
    for (const s of strands) {
      for (let i = 0; i < s.n; i++) {
        const f = i / (s.n - 1);
        const dx = Math.sin(t * 0.9 + s.phase + i * 0.3) * s.amp * f + Math.sin(t * 0.35 + s.phase) * s.amp * 0.5 * f;
        const v = (s.off + i) * 6, b = i * 3;
        vpos[v] = s.base[b] + dx - 0.018; vpos[v + 1] = s.base[b + 1]; vpos[v + 2] = s.base[b + 2];
        vpos[v + 3] = s.base[b] + dx + 0.018; vpos[v + 4] = s.base[b + 1]; vpos[v + 5] = s.base[b + 2];
      }
    }
    leaves.forEach((l, n) => {
      const s = strands[l.si], b = l.i * 3, f = l.i / (s.n - 1);
      const dx = Math.sin(t * 0.9 + s.phase + l.i * 0.3) * s.amp * f + Math.sin(t * 0.35 + s.phase) * s.amp * 0.5 * f;
      o.position.set(s.base[b] + dx + (l.ox !== undefined ? l.ox : l.side * 0.09), s.base[b + 1] + (l.oy !== undefined ? l.oy : -0.03), s.base[b + 2] + l.z);
      o.rotation.set(0, 0, l.rot + dx * 2.2 * l.side);
      o.scale.setScalar(l.s);
      o.updateMatrix(); mesh.setMatrixAt(n, o.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    vg.attributes.position.needsUpdate = true;
  }
  update(0, 0);
  return { update };
}
