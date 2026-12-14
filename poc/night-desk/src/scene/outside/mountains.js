// The mountains: two painted ranges (far, with snow, and middle, with firs)
// and the near hills, which stay as geometry so the train can run along them.
//
// The far and middle ranges are painted pixel by pixel into textures. Each peak
// is a pyramid seen from the front: a wandering spine splits a shaded face (left)
// from a moonlit face (right). Peaks are painted back to front, so nearer, lower
// peaks overlap taller ones behind them. Snow, a rim of moonlight on the ridges,
// gullies on the lit faces and banded haze towards the base add detail.
export function buildMountains(kit, parent) {
  const { THREE, rand, rr, col } = kit;

  // A 1D ridge roughness profile (midpoint displacement), in texels.
  function roughness(n, amp) {
    const size = 1 << Math.ceil(Math.log2(Math.max(2, n)));
    const a = new Float32Array(size + 1);
    for (let step = size, s = amp; step > 1; step >>= 1, s *= 0.55) {
      for (let i = 0; i < size; i += step) a[i + step / 2] = (a[i] + a[i + step]) / 2 + (rand() * 2 - 1) * s;
    }
    return a;
  }

  // Paint one range into a texture and place it at depth z (full-scale units).
  function paintRange({ x0, x1, yBase, yTop, z, tpu, peaks, pal, snowLine = Infinity, rough = 2, firs = 0 }) {
    const W = Math.round((x1 - x0) * tpu), H = Math.round((yTop - yBase) * tpu);
    const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
    const g = canvas.getContext('2d');
    const img = g.createImageData(W, H), data = img.data;
    const C = k => { const c = col(pal[k]); c.convertLinearToSRGB(); return [c.r * 255, c.g * 255, c.b * 255]; };
    const P = Object.fromEntries(Object.keys(pal).map(k => [k, C(k)]));
    const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    const colTop = new Float32Array(W).fill(H);      // highest painted row per column
    const ridgeNoise = roughness(W, rough);
    const shoulder = roughness(W, rough * 7);
    const snowNoise = roughness(W, rough * 2.5);
    const snowY = (yTop - snowLine) * tpu;
    const set = (x, y, c) => { const i = (y * W + x) * 4; data[i] = c[0]; data[i + 1] = c[1]; data[i + 2] = c[2]; data[i + 3] = 255; };

    // Far peaks first.
    for (const p of [...peaks].sort((a, b) => b.d - a.d)) {
      const ax = (p.x - x0) * tpu, ay = (yTop - p.h) * tpu;
      // The spine wanders a little as it runs down from the apex.
      // The spine runs down and slightly sideways, with a few kinks.
      const spine = new Float32Array(H); let off = 0, drift = p.lean;
      for (let y = 0; y < H; y++) {
        if (y > ay) { if (rand() < 0.06) drift = p.lean + rr(-0.5, 0.5); off += drift + (rand() - 0.5) * 0.8; }
        spine[y] = ax + off;
      }
      // A few gullies on the lit face, running down and towards the spine.
      const gullies = Array.from({ length: Math.floor(rr(1, 4)) }, () => ({ x: ax + rr(4, 30) * tpu / 6, y: ay + rr(3, 14), len: rr(8, 26), k: rr(0.35, 0.7) }));
      const span = (H - ay) / p.s;
      for (let x = Math.max(0, Math.floor(ax - span)); x < Math.min(W, Math.ceil(ax + span)); x++) {
        const dx = Math.abs(x - ax);
        const top = Math.max(0, Math.ceil(ay + dx * p.s + ridgeNoise[x] * Math.min(1, dx / 6) + shoulder[x] * Math.min(1, dx / 20)));
        for (let y = top; y < H; y++) {
          const lit = x >= spine[y];
          let c;
          if (y < snowY + snowNoise[x] * 1.5 + p.snow) c = lit ? P.snowLit : P.snowShade;
          else c = lit ? P.lit : P.shade;
          if (lit && y - top < 1) c = P.rim;
          else if (lit && x - spine[y] < 3 + (y - ay) * 0.08) c = mix(c, P.shade, 0.3);   // a darker band beside the spine gives the face some volume
          else if (!lit && x >= spine[y] - 1 && y > ay + 2) c = mix(c, P.lit, 0.25);   // soft edge along the spine
          if (lit) for (const q of gullies) {
            const dy = y - q.y;
            if (dy > 0 && dy < q.len && Math.abs(x - (q.x - dy * q.k)) < 0.6) c = mix(c, P.shade, 0.45);
          }
          // Haze: lower rows blend towards the sky, in a few flat steps.
          const t = Math.min(1, Math.max(0, (y - ay) / (H - ay)));
          const step = Math.min(3, Math.floor(t * 3.4));
          set(x, y, mix(c, P.haze, (step / 3) * pal.hazeAmt));
          if (y < colTop[x]) colTop[x] = y;
        }
      }
    }

    // Small firs on the lower slopes: a dark triangle with a moonlit right edge.
    for (let i = 0; i < firs; i++) {
      const x = Math.floor(rand() * W);
      if (colTop[x] >= H - 4) continue;
      const base = Math.floor(colTop[x] + rr(4, H - colTop[x]));
      const h = Math.floor(rr(3, 7));
      for (let k = 0; k < h; k++) {
        const half = Math.floor(k * 0.45), y = base - h + k;
        for (let dx = -half; dx <= half; dx++) {
          const xx = x + dx;
          if (xx < 0 || xx >= W || y < colTop[xx]) continue;
          set(xx, y, dx === half && k > 0 ? P.firLit : P.fir);
        }
      }
    }

    g.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(canvas);
    tex.magFilter = tex.minFilter = THREE.NearestFilter;
    tex.colorSpace = THREE.SRGBColorSpace;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, yTop - yBase),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.5 }));
    mesh.position.set((x0 + x1) / 2, (yTop + yBase) / 2, z);
    parent.add(mesh);
  }

  // Peaks at random spacing; d is depth order (higher is further back).
  const peaksAlong = (x0, x1, gap, hMin, hMax, sMin, sMax) => {
    const out = [];
    for (let x = x0; x < x1; x += rr(gap * 0.6, gap * 1.4)) out.push({ x, h: rr(hMin, hMax), s: rr(sMin, sMax), d: rand(), lean: rr(-0.45, 0.45), snow: rr(-2, 3) });
    return out;
  };
  const peak = (x, h, s, d) => ({ x, h, s, d, lean: rr(-0.4, 0.4), snow: rr(-1, 2) });

  // Far range: tall, snowy, pink where the moon catches it.
  paintRange({
    x0: -170, x1: 180, yBase: -12, yTop: 32, z: -112, tpu: 4, rough: 1.6, snowLine: 17,
    peaks: [...peaksAlong(-170, 180, 22, 3, 14, 0.55, 1.3),
      peak(-34, 28, 1.05, 2), peak(-16, 21, 1.2, 1.5), peak(8, 15, 1.1, 1.4), peak(52, 17, 1.0, 1.6),
      ...peaksAlong(-170, 180, 30, 0, 5, 0.5, 0.8).map(p => ({ ...p, d: -1 + p.d * 0.5 }))],
    pal: { lit: 0xc98cb0, shade: 0x45397c, rim: 0xf6c8dc, snowLit: 0xf2dcea, snowShade: 0x8f80c0, haze: 0x5c4688, hazeAmt: 0.75, fir: 0, firLit: 0 },
  });

  // Middle range: lower, darker, with firs.
  paintRange({
    x0: -150, x1: 160, yBase: -12, yTop: 12, z: -78, tpu: 4, rough: 1, firs: 900,
    peaks: [...peaksAlong(-150, 160, 16, -1, 6, 0.35, 0.8), peak(-60, 9, 0.55, 2), peak(70, 7, 0.5, 2)],
    pal: { lit: 0x5e58a0, shade: 0x2c2c62, rim: 0x8a80c4, snowLit: 0, snowShade: 0, haze: 0x3a3272, hazeAmt: 0.55, fir: 0x1e2850, firLit: 0x34407a },
  });

  // Near hills: geometry, because the train and its trestle sit on them.
  function range({ x0, x1, z, base, n, peaks, rough, lit, shade, low, band }) {
    const ys = [];
    const noise = Array.from({ length: n + 1 }, () => rr(-rough, rough));
    for (let i = 0; i <= n; i++) {
      const x = x0 + (x1 - x0) * i / n;
      let y = base;
      for (const p of peaks) y = Math.max(y, p.h - Math.abs(x - p.x) * p.s);
      ys.push(y + (y > base + 0.5 ? noise[i] : 0));
    }
    const pos = [], colors = [];
    const cLit = col(lit), cShade = col(shade), cLow = col(low);
    const push = (x, y, c) => { pos.push(x, y, z); colors.push(c.r, c.g, c.b); };
    for (let i = 0; i < n; i++) {
      const xa = x0 + (x1 - x0) * i / n, xb = x0 + (x1 - x0) * (i + 1) / n;
      const ya = ys[i], yb = ys[i + 1];
      const top = yb < ya - 0.05 ? cLit : cShade;
      const mid = top.clone().lerp(cLow, 0.55);
      const ma = Math.max(base, ya - band), mb = Math.max(base, yb - band);
      push(xa, ya, top); push(xa, ma, mid); push(xb, yb, top);
      push(xb, yb, top); push(xa, ma, mid); push(xb, mb, mid);
      push(xa, ma, mid); push(xa, base - 30, cLow); push(xb, mb, mid);
      push(xb, mb, mid); push(xa, base - 30, cLow); push(xb, base - 30, cLow);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    parent.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true })));
    return x => { const t = (x - x0) / (x1 - x0) * n; const i = Math.max(0, Math.min(n - 1, Math.floor(t))); return ys[i] + (ys[i + 1] - ys[i]) * (t - i); };
  }
  const nearAt = range({ x0: -120, x1: 200, z: -40, base: -5, n: 90, rough: 0.06, band: 1.5,
    peaks: [{ x: -40, h: 6, s: 0.32 }, { x: -70, h: 4, s: 0.3 }, { x: -17, h: 0.8, s: 0.3 }, { x: 8, h: 0.2, s: 0.3 },
      ...peaksAlong(-120, 200, 20, -4.5, -1.5, 0.3, 0.5)],
    lit: 0x3e5d6c, shade: 0x203648, low: 0x122030 });

  // Instanced firs on the near hills, and a few close ones outside the right pane.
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
      const x = rr(-120, 200), top = nearAt(x);
      const y = rr(-5.5, top - 0.2);
      trees.push({ x, y: y - 0.2, z: -39 + rr(0, 1.5), w: rr(0.55, 0.85), h: rr(1.4, 2.4) });
    }
    forest(trees, [0x1b3340, 0x203b46, 0x173039, 0x24434a]);
  }
  {
    const trees = [];
    for (let i = 0; i < 70; i++) trees.push({ x: rr(4, 40), y: rr(-9, -6.5), z: rr(-26, -16), w: rr(1.2, 2), h: rr(4.5, 8) });
    forest(trees, [0x16262c, 0x1b2e33, 0x12212a]);
  }

  return { nearAt };
}
