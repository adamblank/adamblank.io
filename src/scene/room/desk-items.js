// Things on the desk besides the computer and lamp: a steaming Java mug
// on a coaster, two stacked hardcover books, and a leather notebook with a fountain
// pen. Static parts are merged into as few meshes as possible.
//
// The coffee is its own small mesh so it can move: it goes down slowly while the
// page is open (full to a thin layer in about fifteen minutes, the steam thinning
// as it goes and stopping near the bottom), and coffee('refill') tops it back up.
import { DESK_Y } from '../layout.js';
import { batch } from './batch.js';

export function buildDeskItems(kit, parent) {
  const { THREE, toon, canvasTex } = kit;
  const BX = -2.84, BZ = 0.33;          // books to the left of the CRT
  const NX = 1.24, NZ = 0.64, PX = 1.95, PZ = 0.88;
  const vc = toon(0xffffff, { vertexColors: true });
  const Y = DESK_Y;

  // ---- Java mug on a cork coaster. Wrap the print across the cylinder's
  // UV seam and turn it four texels toward the camera.
  const MX = 0.37, MZ = 0.63, MH = 0.42;
  const print = canvasTex(100, 34, (g, w, h) => {
    g.fillStyle = '#fff3da'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#d9cdb6'; g.fillRect(0, 0, w, 1); g.fillRect(0, h - 2, w, 2);
    const java = [
      '          rr',
      '          rr',
      '         rr',
      '       rrr',
      '      rrr     rr',
      '     rrr    rrr',
      '     rr   rrr',
      '      rr  rr',
      '       rr  rr',
      '        r   r',
      '    b      r   bbb',
      '  bb          b  bb',
      '   bbbbbbbbbb    bb',
      '                bb',
      '    bb        bb',
      '     bbbbbbbb',
      '      b',
      '       bbbbb',
      '  bbb          bb',
      ' bb             bb',
      '  bbbbbbbbbbbbbb',
      '        bbbbb',
    ];
    java.forEach((line, y) => {
      for (let x = 0; x < line.length; x++) {
        if (line[x] === ' ') continue;
        g.fillStyle = line[x] === 'r' ? '#e33215' : '#1167ac';
        g.fillRect((w + x - 14) % w, y + 6, 1, 1);
      }
    });
  });
  const mugMat = toon(0xffffff, { map: print });
  const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.18, MH, 14, 1, true), mugMat);
  mug.position.set(MX, Y + 0.04 + MH / 2, MZ); parent.add(mug);

  const items = batch();
  items.cyl(0.3, 0.3, 0.04, 14, 0x6b4426, MX, Y + 0.02, MZ);                            // coaster
  items.cyl(0.27, 0.27, 0.01, 14, 0x8a5a34, MX, Y + 0.043, MZ);
  items.cyl(0.18, 0.18, 0.02, 12, 0xd9cdb6, MX, Y + 0.05, MZ);                          // mug base
  // The coffee sits a little below a thick white lip, so the rim reads against the wood behind.
  const TOP = Y + 0.04 + MH, LIP = 0.15, DROP = 0.045;
  items.cyl(0.2, 0.2, 0.025, 14, 0xf6efe2, MX, TOP - 0.012, MZ, 0, 0, 0, true);            // rim band
  items.geo(new THREE.RingGeometry(LIP, 0.2, 14), 0xfff8ea, MX, TOP + 0.001, MZ, -Math.PI / 2); // lip
  // The mug's inner wall: open cylinders turned inside out (winding reversed), from the lip
  // down to the bottom, in bands that darken with depth, with a faint stain at the brim line;
  // the coffee hides what's below it. Seen from the room the mouth is a few pixels tall, so the
  // coffee only goes down as far as still shows: at its lowest a thin crescent at the back.
  const innerWall = (y0, y1, color) => {
    const wall = new THREE.CylinderGeometry(LIP, LIP, y1 - y0, 14, 1, true);
    const ix = wall.index.array;
    for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 2]; ix[i + 2] = t; }
    const nm = wall.attributes.normal.array;
    for (let i = 0; i < nm.length; i++) nm[i] = -nm[i];
    items.geo(wall, color, MX, (y0 + y1) / 2, MZ);
  };
  const FULL = TOP - DROP, EMPTY = FULL - 0.03;   // the coffee's surface, full and nearly empty
  innerWall(FULL, TOP, 0xd8c9ad);
  innerWall(FULL - 0.008, FULL, 0xa8865c);
  innerWall(FULL - 0.05, FULL - 0.008, 0xc6b597);
  innerWall(Y + 0.07, FULL - 0.05, 0xa89678);
  items.geo(new THREE.TorusGeometry(0.1, 0.03, 5, 10, Math.PI * 1.3), 0xefe5d3, MX + 0.2, Y + 0.25, MZ, 0, 0, -Math.PI * 0.65 + 0.0);

  // ---- Books: green below, yellow above, bound in cloth with raised spine bands.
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
  book(0.88, 0.19, 0.62, 0x2f5a4a, 0x1f3f33, 0xe2b45c, BX, Y, BZ, 0.1);
  book(0.78, 0.16, 0.56, 0xffe24b, 0x73391c, 0xfff0a4, BX + 0.04, Y + 0.19, BZ, -0.68);

  // ---- Moleskine-style notebook: matte black hardcover with rounded corners, cream page edge,
  // a vertical elastic band, a red ribbon bookmark; lying closed at a slight angle.
  const rrect = (w, d, r) => {
    const sh = new THREE.Shape(), x = -w / 2, y = -d / 2;
    sh.moveTo(x + r, y); sh.lineTo(x + w - r, y); sh.quadraticCurveTo(x + w, y, x + w, y + r);
    sh.lineTo(x + w, y + d - r); sh.quadraticCurveTo(x + w, y + d, x + w - r, y + d);
    sh.lineTo(x + r, y + d); sh.quadraticCurveTo(x, y + d, x, y + d - r);
    sh.lineTo(x, y + r); sh.quadraticCurveTo(x, y, x + r, y); return sh;
  };
  const slab = (w, d, r, h, color, x, y, z) => {            // rounded slab sitting on y
    const g = new THREE.ExtrudeGeometry(rrect(w, d, r), { depth: h, bevelEnabled: false, curveSegments: 3 });
    items.geo(g, color, x, y + h, z, Math.PI / 2, 0, 0);
  };
  const NW = 0.86, ND = 0.58, NH = 0.13;
  items.setParent(new THREE.Matrix4().makeRotationY(-0.4).setPosition(NX, Y, NZ));
  slab(NW, ND, 0.07, 0.03, 0x15141a, 0, 0, 0);                                    // back board
  slab(NW - 0.05, ND - 0.05, 0.05, NH - 0.05, 0xf0e4c6, -0.005, 0.03, 0);        // cream page block
  for (let i = 1; i < 3; i++) slab(NW - 0.046, ND - 0.046, 0.05, 0.006, 0xd2c29c, -0.005, 0.03 + i * 0.03, 0); // page lines
  slab(NW, ND, 0.07, 0.035, 0x1d1c24, 0, NH - 0.035, 0);                           // front cover
  items.box(0.05, NH, ND - 0.02, 0x0d0c11, -NW / 2 + 0.02, NH / 2, 0);              // spine
  items.box(NW - 0.2, 0.004, ND - 0.14, 0x25242d, -0.04, NH + 0.002, 0);             // slightly lighter matte panel
  items.box(0.04, NH + 0.012, ND + 0.014, 0x08080b, NW / 2 - 0.13, NH / 2, 0);        // elastic band, wraps cover
  items.box(0.03, 0.014, 0.26, 0xd0402f, 0.12, 0.012, ND / 2 + 0.1);                // ribbon bookmark on the desk
  items.box(0.022, 0.02, 0.03, 0xb8332c, 0.12, 0.03, ND / 2 - 0.02);                 // ribbon leaving the pages
  items.setParent(null);
  // Pen resting beside it on the desk.
  items.setParent(new THREE.Matrix4().makeRotationY(0.3).setPosition(PX, Y, PZ));
  items.cyl(0.032, 0.032, 0.5, 7, 0x2a3a5c, 0, 0.026, 0, 0, 0, Math.PI / 2);
  items.cyl(0.028, 0.028, 0.025, 7, 0xe2b45c, 0.15, 0.026, 0, 0, 0, Math.PI / 2);   // gold ring
  items.cyl(0.0, 0.022, 0.1, 7, 0xe2b45c, 0.3, 0.026, 0, 0, 0, -Math.PI / 2);       // nib
  items.cyl(0.028, 0.028, 0.03, 7, 0xe2b45c, -0.25, 0.026, 0, 0, 0, Math.PI / 2);    // end cap
  items.setParent(null);
  parent.add(items.mesh(vc));

  // ---- The coffee: a dark disc that moves down the mug as it's drunk.
  const cb = batch();
  cb.cyl(LIP, LIP, 0.01, 12, 0x3a1e10, MX, FULL, MZ);
  const coffee = cb.mesh(vc);
  parent.add(coffee);
  const DRAIN = 15 * 60;                        // seconds from full to a thin layer
  const cup = { level: 1, from: 1, fill: 1, puff: 0 };   // fill < 1 while a refill is pouring
  function setLevel(k) { cup.level = Math.max(0, Math.min(1, k)); coffee.position.y = (EMPTY - FULL) * (1 - cup.level); }
  // 'refill': top it up ('refilling', or 'full' if it nearly is); 'sip': a little lower;
  // 'level': how full, 0 (a thin layer) to 1.
  function act(action) {
    if (action === 'refill') {
      if (cup.level > 0.97 && cup.fill >= 1) return 'full';
      cup.from = cup.level; cup.fill = 0;
      return 'refilling';
    }
    if (action === 'sip') { if (cup.fill >= 1) setLevel(cup.level - 0.05); return +cup.level.toFixed(2); }
    if (action === 'level') return +cup.level.toFixed(2);
    return 'bad';
  }
  const REFILL = 1.5;

  // ---- Steam: two thin strands that curl as they rise, drawn as one ribbon mesh.
  const ROWS = 18, STRANDS = 2, STEAM_Y0 = Y + 0.5, STEAM_H = 0.96;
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

  function update(t, dt = 0) {
    if (cup.fill < 1) {
      cup.fill = Math.min(1, cup.fill + dt / REFILL);
      const e = cup.fill * cup.fill * (3 - 2 * cup.fill);
      setLevel(cup.from + (1 - cup.from) * e);
      cup.puff = Math.sin(cup.fill * Math.PI);
    } else {
      if (cup.level > 0) setLevel(cup.level - dt / DRAIN);
      cup.puff = Math.max(0, cup.puff - dt);
    }
    // Steam thins as the coffee goes down and stops when it's nearly gone; a refill puffs it back.
    const heat = Math.min(1, Math.max(0, (cup.level - 0.08) / 0.55));
    const strength = heat * heat * (3 - 2 * heat) * (1 + 0.6 * cup.puff);
    steam.visible = strength > 0.01;
    if (!steam.visible) return;
    for (let s = 0; s < STRANDS; s++) {
      const ph = s * 2.1, x0 = MX + (s ? 0.07 : -0.05);
      for (let r = 0; r < ROWS; r++) {
        const k = r / (ROWS - 1), i = (s * ROWS + r) * 2;
        const sway = Math.sin(k * 8 - t * 1.6 + ph) * (0.015 + 0.11 * k) + Math.sin(t * 0.4 + ph) * 0.04 * k;
        const w = 0.016 + 0.032 * Math.sin(Math.min(1, k * 1.2) * Math.PI) ;
        const y = STEAM_Y0 + k * STEAM_H, z = MZ + 0.02;
        pos[i * 3] = x0 + sway - w; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
        pos[i * 3 + 3] = x0 + sway + w; pos[i * 3 + 4] = y; pos[i * 3 + 5] = z;
        const a = Math.min(0.8, Math.sin(Math.min(1, k) * Math.PI) * 0.55 * (0.8 + 0.2 * Math.sin(t * 2 + k * 5 + ph)) * strength);
        for (let v = 0; v < 2; v++) { const o = (i + v) * 4; col[o] = 1; col[o + 1] = 0.75; col[o + 2] = 0.62; col[o + 3] = a; }
      }
    }
    sg.attributes.position.needsUpdate = true; sg.attributes.color.needsUpdate = true;
  }
  update(0);
  return {
    update, coffee: act,
    // True while a refill is pouring (or its steam still puffing).
    busy: () => cup.fill < 1 || cup.puff > 0,
  };
}
