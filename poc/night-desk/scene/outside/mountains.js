// Three mountain ranges (far, middle, near) and the fir forests on them.
// Returns height lookups so other outdoor parts (the train) can sit on the hills.
export function buildMountains(kit, parent) {
  const { THREE, rand, rr, col } = kit;

  // A range of overlapping peaks with a little roughness, drawn as flat-shaded
  // vertical slices. Slopes that face the moon (to the right) catch the light.
  function range({ x0, x1, z, base, n, peaks, rough = 0.6, lit, shade, low, snow, snowLine, band = 3 }) {
    const ys = [];
    const noise = Array.from({ length: n + 1 }, () => rr(-rough, rough));
    for (let i = 0; i <= n; i++) {
      const x = x0 + (x1 - x0) * i / n;
      let y = base;
      for (const p of peaks) y = Math.max(y, p.h - Math.abs(x - p.x) * p.s);
      ys.push(y + (y > base + 0.5 ? noise[i] : 0));
    }
    const pos = [], colors = [];
    const cLit = col(lit), cShade = col(shade), cLow = col(low), cSnow = snow ? col(snow) : null;
    const push = (x, y, c) => { pos.push(x, y, z); colors.push(c.r, c.g, c.b); };
    const bottom = base - 30;
    for (let i = 0; i < n; i++) {
      const xa = x0 + (x1 - x0) * i / n, xb = x0 + (x1 - x0) * (i + 1) / n;
      const ya = ys[i], yb = ys[i + 1];
      const facesMoon = yb < ya - 0.05;
      let top = facesMoon ? cLit : cShade;
      if (cSnow && Math.max(ya, yb) > snowLine) top = facesMoon ? cSnow : cShade.clone().lerp(cSnow, 0.35);
      // A bright rim along the ridge, then a darker face down to the base.
      const mid = (facesMoon ? cLit : cShade).clone().lerp(cLow, facesMoon ? 0.45 : 0.6);
      const ma = Math.max(base, ya - band), mb = Math.max(base, yb - band);
      push(xa, ya, top); push(xa, ma, mid); push(xb, yb, top);
      push(xb, yb, top); push(xa, ma, mid); push(xb, mb, mid);
      push(xa, ma, mid); push(xa, base, cLow); push(xb, mb, mid);
      push(xb, mb, mid); push(xa, base, cLow); push(xb, base, cLow);
      push(xa, base, cLow); push(xa, bottom, cLow); push(xb, base, cLow);
      push(xb, base, cLow); push(xa, bottom, cLow); push(xb, bottom, cLow);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    parent.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true })));
    return x => { const t = (x - x0) / (x1 - x0) * n; const i = Math.max(0, Math.min(n - 1, Math.floor(t))); return ys[i] + (ys[i + 1] - ys[i]) * (t - i); };
  }
  const peaksAlong = (x0, x1, gap, hMin, hMax, sMin, sMax) => {
    const out = [];
    for (let x = x0; x < x1; x += rr(gap * 0.6, gap * 1.4)) out.push({ x, h: rr(hMin, hMax), s: rr(sMin, sMax) });
    return out;
  };

  const farAt = range({ x0: -170, x1: 180, z: -112, base: -6, n: 220, rough: 0.12,
    peaks: [...peaksAlong(-170, 180, 16, 4, 14, 0.7, 1.2), { x: -34, h: 28, s: 1.05 }, { x: -16, h: 21, s: 1.2 }, { x: 8, h: 15, s: 1.1 }, { x: 52, h: 17, s: 1.0 }],
    lit: 0xd896b8, shade: 0x4a3d82, low: 0x261f54, snow: 0xf0d4e6, snowLine: 17, band: 3 });
  const midAt = range({ x0: -150, x1: 160, z: -78, base: -6, n: 160, rough: 0.1,
    peaks: [...peaksAlong(-150, 160, 14, -1, 6, 0.5, 0.9), { x: -60, h: 9, s: 0.55 }, { x: 70, h: 7, s: 0.5 }],
    lit: 0x6c62a2, shade: 0x2c2c62, low: 0x1a1b44, band: 2 });
  const nearAt = range({ x0: -120, x1: 200, z: -40, base: -5, n: 90, rough: 0.06,
    peaks: [{ x: -40, h: 6, s: 0.32 }, { x: -70, h: 4, s: 0.3 }, { x: -17, h: 0.8, s: 0.3 }, { x: 8, h: 0.2, s: 0.3 }, ...peaksAlong(-120, 200, 20, -4.5, -1.5, 0.3, 0.5)],
    lit: 0x3e5d6c, shade: 0x203648, low: 0x122030, band: 1.5 });

  // Instanced firs: four-sided cones read as pixel-art trees at this size.
  function forest(list, colors) {
    const g = new THREE.ConeGeometry(0.5, 1, 4, 1);
    g.translate(0, 0.5, 0);
    const mesh = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial(), list.length);
    const o = new THREE.Object3D(), c = new THREE.Color();
    list.forEach((t, i) => {
      o.position.set(t.x, t.y, t.z);
      o.rotation.y = Math.PI / 4;
      o.scale.set(t.w, t.h, t.w);
      o.updateMatrix(); mesh.setMatrixAt(i, o.matrix);
      c.set(colors[Math.floor(rand() * colors.length)]); mesh.setColorAt(i, c);
    });
    parent.add(mesh);
  }
  {
    const trees = [];
    for (let i = 0; i < 520; i++) {
      const x = rr(-140, 150), z = -76 + rr(-1, 1);
      const top = midAt(x);
      const y = rr(-6, top - 0.5);
      if (top - y > 12) continue;
      trees.push({ x, y: y - 0.3, z: z + 0.5 + (top - y) * 0.05, w: rr(0.9, 1.3), h: rr(2.2, 3.4) });
    }
    forest(trees, [0x24305a, 0x2a3864, 0x1f2a50]);
  }
  {
    const trees = [];
    for (let i = 0; i < 520; i++) {
      const x = rr(-120, 200), top = nearAt(x);
      const y = rr(-5.5, top - 0.2);
      trees.push({ x, y: y - 0.2, z: -39 + rr(0, 1.5), w: rr(0.55, 0.85), h: rr(1.4, 2.4) });
    }
    forest(trees, [0x1b3340, 0x203b46, 0x173039, 0x24434a]);
  }
  // Close trees outside the right-hand pane.
  {
    const trees = [];
    for (let i = 0; i < 70; i++) {
      trees.push({ x: rr(4, 40), y: rr(-9, -6.5), z: rr(-26, -16), w: rr(1.2, 2), h: rr(4.5, 8) });
    }
    forest(trees, [0x16262c, 0x1b2e33, 0x12212a]);
  }

  return { farAt, midAt, nearAt };
}
