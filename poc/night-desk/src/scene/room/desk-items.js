// Things on the desk besides the computer and lamp: a steaming pine-print mug
// on a coaster, two stacked hardcover books, a leather notebook with a fountain
// pen, and a floppy disk. Static parts are merged into as few meshes as possible.
import { DESK_Y } from '../layout.js';
import { batch } from './batch.js';

export function buildDeskItems(kit, parent) {
  const { THREE, toon, canvasTex } = kit;
  const vc = toon(0xffffff, { vertexColors: true });
  const Y = DESK_Y;

  // ---- Mug with a pine-tree print, on a cork coaster.
  const MX = 0.14, MZ = 0.58, MH = 0.42;
  const print = canvasTex(64, 32, (g, w, h) => {
    g.fillStyle = '#efe5d3'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#d9cdb6'; g.fillRect(0, h - 3, w, 3); g.fillRect(0, 0, w, 2);         // glaze bands
    const tree = (cx, base, th) => {                                                    // a layered pine
      g.fillStyle = '#2f4a3a';
      for (let k = 0; k < th; k++) { const hw = 1 + Math.floor(k * 0.55); g.fillRect(cx - hw, base - th + k, hw * 2 + 1, 1); }
      g.fillRect(cx, base, 1, 2);
    };
    for (const off of [0, 64]) {                                                        // centred on u=0 (the front)
      tree(off - 8, 22, 12); tree(off - 1, 23, 16); tree(off + 7, 22, 11); tree(off + 12, 21, 8);
    }
    g.fillStyle = '#c9b9a0'; g.fillRect(48, 24, 16, 1); g.fillRect(0, 24, 14, 1);       // ground line
    g.fillStyle = '#f6efe2'; g.fillRect(24, 4, 1, 14); g.fillRect(25, 5, 1, 10);        // shine
  });
  const mugMat = toon(0xffffff, { map: print });
  const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.18, MH, 14, 1, true), mugMat);
  mug.position.set(MX, Y + 0.04 + MH / 2, MZ); parent.add(mug);

  const items = batch();
  items.cyl(0.3, 0.3, 0.04, 14, 0x6b4426, MX, Y + 0.02, MZ);                            // coaster
  items.cyl(0.27, 0.27, 0.01, 14, 0x8a5a34, MX, Y + 0.043, MZ);
  items.cyl(0.18, 0.18, 0.02, 12, 0xd9cdb6, MX, Y + 0.05, MZ);                          // mug base
  items.cyl(0.175, 0.175, 0.01, 12, 0x3a1e10, MX, Y + 0.04 + MH - 0.03, MZ);            // coffee
  items.cyl(0.2, 0.2, 0.025, 14, 0xf6efe2, MX, Y + 0.04 + MH - 0.012, MZ, 0, 0, 0, true); // rim
  items.geo(new THREE.TorusGeometry(0.1, 0.03, 5, 10, Math.PI * 1.3), 0xefe5d3, MX + 0.2, Y + 0.25, MZ, 0, 0, -Math.PI * 0.65 + 0.0);
  // Floppy disk beside the keyboard.
  items.setParent(new THREE.Matrix4().makeRotationY(0.5).setPosition(-0.32, Y, 0.8));
  items.box(0.2, 0.012, 0.2, 0x2a3f6a, 0, 0.006, 0);
  items.box(0.1, 0.014, 0.07, 0xb9bec6, 0, 0.007, -0.05);
  items.box(0.12, 0.014, 0.08, 0xefe6d0, 0, 0.007, 0.05);
  items.box(0.08, 0.016, 0.012, 0x8a3a2a, 0, 0.008, 0.04);
  items.setParent(null);

  // ---- Books: green below, red above, bound in cloth with gold spine bands.
  function book(w, h, d, cover, edge, band, x, y, z, ry) {
    items.setParent(new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z));
    items.box(w, 0.022, d, cover, 0, 0.011, 0);                                          // bottom board
    items.box(w, 0.022, d, cover, 0, h - 0.011, 0);                                      // top board
    items.box(w - 0.05, h - 0.044, d - 0.06, 0xe9dcc0, -0.01, h / 2, -0.015);            // page block
    for (let i = 1; i < 4; i++) items.box(w - 0.04, 0.006, d - 0.055, 0xcdbd98, -0.01, 0.022 + i * (h - 0.044) / 4, -0.015); // page lines
    items.box(w, h, 0.045, cover, 0, h / 2, d / 2 - 0.0225);                              // spine, facing the viewer
    for (let i = 0; i < 4; i++) items.box(0.035, h + 0.012, 0.055, band, -w / 2 + 0.17 + i * (w - 0.34) / 3, h / 2, d / 2 - 0.02); // raised bands
    items.box(0.26, h * 0.5, 0.058, edge, 0.02, h / 2, d / 2 - 0.02);                    // title label
    items.box(0.2, 0.012, 0.062, band, 0.02, h / 2, d / 2 - 0.018);                      // gold on the label
    items.box(w - 0.12, 0.004, 0.006, band, 0, h + 0.002, d / 2 - 0.09);                 // gold rule on the cover
    items.box(w - 0.12, 0.004, 0.006, band, 0, h + 0.002, -d / 2 + 0.08);
    items.box(0.006, 0.004, d - 0.16, band, -w / 2 + 0.06, h + 0.002, 0);
    items.setParent(null);
  }
  book(0.88, 0.19, 0.62, 0x2f5a4a, 0x1f3f33, 0xe2b45c, 0.6, Y, -0.42, 0.1);
  book(0.78, 0.16, 0.56, 0x8a2f2a, 0x5e1f1c, 0xe2b45c, 0.58, Y + 0.19, -0.42, -0.14);

  // ---- Notebook: leather, with an elastic band, a ribbon and a fountain pen.
  items.setParent(new THREE.Matrix4().makeRotationY(-0.1).scale(new THREE.Vector3(0.88, 1, 0.88)).setPosition(1.08, Y, 0.62));
  items.box(1.0, 0.07, 0.7, 0x4a2a1c, 0, 0.035, 0);
  items.box(0.97, 0.05, 0.66, 0xe9dcc0, 0.02, 0.035, -0.005);                           // pages show at the edges
  items.box(1.0, 0.025, 0.7, 0x5c3524, 0, 0.0575, 0);                                   // cover
  items.box(0.04, 0.075, 0.7, 0x3a2014, -0.48, 0.035, 0);                               // spine
  items.box(0.9, 0.004, 0.6, 0x6a3f2a, 0, 0.071, 0);                                    // embossed panel
  items.box(0.035, 0.078, 0.72, 0x1e1a28, 0.3, 0.036, 0);                               // elastic band, over the cover
  items.box(0.022, 0.012, 0.16, 0xa83a30, 0.12, 0.012, 0.42);                           // ribbon bookmark
  items.box(0.1, 0.004, 0.005, 0xb8923c, 0.02, 0.0725, -0.29);                          // tiny gold mark
  // Fountain pen, lying across the cover.
  items.setParent(new THREE.Matrix4().makeRotationY(-0.1).scale(new THREE.Vector3(0.88, 1, 0.88)).setPosition(1.08, Y, 0.62));
  const pz = [0.1, 0.1 + 0.08];
  items.cyl(0.03, 0.03, 0.56, 7, 0x16121f, 0.05, 0.1, 0.12, 0, 0, Math.PI / 2 - 0.0, false);
  items.cyl(0.032, 0.032, 0.025, 7, 0xe2b45c, 0.34, 0.1, 0.12, 0, 0, Math.PI / 2);      // gold ring
  items.cyl(0.0, 0.026, 0.12, 7, 0xe2b45c, 0.42, 0.1, 0.12, 0, 0, -Math.PI / 2);        // nib
  items.box(0.2, 0.012, 0.014, 0xe2b45c, -0.15, 0.134, 0.12);                           // clip
  items.cyl(0.026, 0.026, 0.04, 7, 0xe2b45c, -0.25, 0.1, 0.12, 0, 0, Math.PI / 2);      // end cap
  items.setParent(null);
  parent.add(items.mesh(vc));

  // ---- Steam: two thin strands that curl as they rise, drawn as one ribbon mesh.
  const ROWS = 18, STRANDS = 2, STEAM_Y0 = Y + 0.5, STEAM_H = 1.1;
  const pos = new Float32Array(STRANDS * ROWS * 2 * 3), col = new Float32Array(STRANDS * ROWS * 2 * 4), idx = [];
  for (let s = 0; s < STRANDS; s++) for (let r = 0; r < ROWS - 1; r++) {
    const a = (s * ROWS + r) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  sg.setAttribute('color', new THREE.BufferAttribute(col, 4).setUsage(THREE.DynamicDrawUsage));
  sg.setIndex(idx);
  const steam = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  steam.frustumCulled = false;
  parent.add(steam);

  function update(t) {
    for (let s = 0; s < STRANDS; s++) {
      const ph = s * 2.1, x0 = MX + (s ? 0.07 : -0.05);
      for (let r = 0; r < ROWS; r++) {
        const k = r / (ROWS - 1), i = (s * ROWS + r) * 2;
        const sway = Math.sin(k * 8 - t * 1.6 + ph) * (0.015 + 0.11 * k) + Math.sin(t * 0.4 + ph) * 0.04 * k;
        const w = 0.012 + 0.022 * Math.sin(Math.min(1, k * 1.2) * Math.PI) ;
        const y = STEAM_Y0 + k * STEAM_H, z = MZ + 0.02;
        pos[i * 3] = x0 + sway - w; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
        pos[i * 3 + 3] = x0 + sway + w; pos[i * 3 + 4] = y; pos[i * 3 + 5] = z;
        const a = Math.sin(Math.min(1, k) * Math.PI) * 0.55 * (0.8 + 0.2 * Math.sin(t * 2 + k * 5 + ph));
        for (let v = 0; v < 2; v++) { const o = (i + v) * 4; col[o] = 0.93; col[o + 1] = 0.9; col[o + 2] = 0.97; col[o + 3] = a; }
      }
    }
    sg.attributes.position.needsUpdate = true; sg.attributes.color.needsUpdate = true;
  }
  update(0);
  return { update };
}
