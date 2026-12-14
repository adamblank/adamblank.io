// Pixel painting helpers for the view outside. Layers are painted texel by
// texel into small canvases at about one texel per render pixel (TPU texels per
// outside unit), then shown on flat, unlit planes.

// Texels per outside unit. At 1440x900 one render pixel is about 0.18 units.
export const TPU = 5.5;

// The camera looks across the outside group at a slight angle, so a line that
// is vertical on screen drifts in x with depth: screen x follows x + SKEW * z.
export const SKEW = 0.1;

export const hex = n => [(n >> 16) & 255, (n >> 8) & 255, n & 255];
export const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

// 4x4 ordered dither thresholds (0..1), for stepped pixel-art gradients.
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16);
export const bayer = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];
// t (0..1) reduced to `steps` flat steps, dithered between neighbours.
export const dstep = (t, steps, x, y) => Math.min(steps, Math.floor(t * steps + bayer(x, y))) / steps;

// A 1D roughness profile by midpoint displacement: n+1 samples, amplitude amp.
export function roughness(rand, n, amp, decay = 0.55) {
  const size = 1 << Math.ceil(Math.log2(Math.max(2, n)));
  const a = new Float32Array(size + 1);
  for (let step = size, s = amp; step > 1; step >>= 1, s *= decay) {
    for (let i = 0; i < size; i += step) a[i + step / 2] = (a[i] + a[i + step]) / 2 + (rand() * 2 - 1) * s;
  }
  return a;
}

// Smooth 1D value noise made of a few octaves, [[wavelength, amplitude], ...]
// in outside units: wide swells, knolls and saddles, small bumps.
export function wander(rand, octaves) {
  const tabs = octaves.map(([wl, a]) => ({ wl, a, o: rand() * 64, v: Array.from({ length: 256 }, () => rand() * 2 - 1) }));
  return x => {
    let s = 0;
    for (const t of tabs) {
      const u = x / t.wl + t.o, i = Math.floor(u), f = u - i, k = (1 - Math.cos(f * Math.PI)) / 2;
      const a = t.v[i & 255], b = t.v[(i + 1) & 255];
      s += t.a * (a + (b - a) * k);
    }
    return s;
  };
}

// 0 below a, 1 above b, smooth in between.
export const ramp = (x, a, b) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Smooth curve through control points [[x, y], ...] (cosine easing between them).
export function profile(points) {
  return x => {
    if (x <= points[0][0]) return points[0][1];
    for (let i = 1; i < points.length; i++) {
      const [xa, ya] = points[i - 1], [xb, yb] = points[i];
      if (x <= xb) { const t = (x - xa) / (xb - xa); return ya + (yb - ya) * (1 - Math.cos(t * Math.PI)) / 2; }
    }
    return points[points.length - 1][1];
  };
}

// A pixel buffer covering the outside rectangle x0..x1, yBase..yTop.
export function canvasLayer({ x0, x1, yBase, yTop, tpu = TPU }) {
  const W = Math.round((x1 - x0) * tpu), H = Math.round((yTop - yBase) * tpu);
  const data = new Uint8ClampedArray(W * H * 4);
  const L = {
    W, H, data, x0, x1, yBase, yTop, tpu,
    // Outside coordinates <-> texel coordinates.
    px: x => (x - x0) * tpu, py: y => (yTop - y) * tpu,
    wx: px => x0 + (px + 0.5) / tpu, wy: py => yTop - (py + 0.5) / tpu,
    set(x, y, c, a = 255) {
      x |= 0; y |= 0;
      if (x < 0 || y < 0 || x >= W || y >= H) return;
      const i = (y * W + x) * 4; data[i] = c[0]; data[i + 1] = c[1]; data[i + 2] = c[2]; data[i + 3] = a;
    },
    alpha(x, y) { x |= 0; y |= 0; return x < 0 || y < 0 || x >= W || y >= H ? 0 : data[(y * W + x) * 4 + 3]; },
    get(x, y) { const i = ((y | 0) * W + (x | 0)) * 4; return [data[i], data[i + 1], data[i + 2]]; },
    // Blend an opaque texel towards colour c by t.
    tint(x, y, c, t) {
      x |= 0; y |= 0;
      if (x < 0 || y < 0 || x >= W || y >= H) return;
      const i = (y * W + x) * 4;
      if (!data[i + 3]) return;
      data[i] += (c[0] - data[i]) * t; data[i + 1] += (c[1] - data[i + 1]) * t; data[i + 2] += (c[2] - data[i + 2]) * t;
    },
  };
  return L;
}

// Upload a painted layer as a texture.
export function layerTexture(THREE, L) {
  const c = document.createElement('canvas'); c.width = L.W; c.height = L.H;
  c.getContext('2d').putImageData(new ImageData(L.data, L.W, L.H), 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// A flat plane showing a painted layer at depth z (cut-out edges, no blending).
export function layerMesh(THREE, parent, L, z, extra = {}) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(L.W / L.tpu, L.H / L.tpu),
    new THREE.MeshBasicMaterial({ map: layerTexture(THREE, L), alphaTest: 0.5, fog: false, ...extra }));
  mesh.position.set(L.x0 + L.W / L.tpu / 2, L.yTop - L.H / L.tpu / 2, z);
  parent.add(mesh);
  return mesh;
}

// One pixel-art pine: a spire, tiers that step outwards, a moonlit right edge
// and a darker left edge. (x, base) is the bottom centre in texels.
// Trees shorter than tierMin are plain stepped triangles (cleaner when small).
export function pine(L, x, base, h, pal, wf = 1, tierMin = 7) {
  x = Math.round(x); base = Math.round(base); h = Math.max(2, Math.round(h));
  const top = base - h;
  const tier = h < tierMin ? 99 : Math.max(2, Math.round(h / 4));
  const trunk = h >= 9 ? 1 : 0;
  for (let r = 0; r < h - trunk; r++) {
    const local = r % tier;
    let half = Math.floor(r * 0.34 * wf + (local === tier - 1 ? 1 : 0) - (r > 0 && local === 0 && r > tier ? 1 : 0));
    if (tier === 99) half = Math.floor(r * 0.45 * wf);
    const y = top + r;
    for (let dx = -half; dx <= half; dx++) {
      let c = pal.body;
      if (dx === half && half > 0) c = pal.lit;
      else if (dx === -half && half > 1) c = pal.dark;
      else if (r === 0) c = pal.tip || pal.lit;
      L.set(x + dx, y, c);
    }
  }
  if (trunk) L.set(x, base - 1, pal.dark);
}

// Fill a forested ridge into L: ground below the ridge line (a function of
// outside x), then many overlapping pines, nearest (lowest base) last. The
// ground shades from `top` to `low` with depth; lower parts fade into `haze`.
export function forestRidge(kit, L, o) {
  const { rand, rr } = kit;
  const ry = new Float32Array(L.W);
  for (let x = 0; x < L.W; x++) ry[x] = L.py(o.ridge(L.wx(x)));
  for (let x = 0; x < L.W; x++) {
    for (let y = Math.max(0, Math.ceil(ry[x])); y < L.H; y++) {
      const d = Math.min(1, (y - ry[x]) / (o.lowDepth || 30));
      let c = mix(o.top, o.low, dstep(d, 4, x, y));
      // Clearings: a paler meadow where the forest thins.
      if (o.meadow) { const m = o.meadow(L.wx(x), y - ry[x]); if (m > 0) c = mix(c, o.meadowCol, dstep(m, 3, x, y) * 0.55); }
      L.set(x, y, c);
    }
  }
  // Trees, back to front.
  const trees = [];
  for (let i = 0; i < o.trees; i++) {
    const x = rand() * L.W, r = ry[Math.min(L.W - 1, x | 0)];
    if (r >= L.H - 1) continue;
    if (o.density && rand() > o.density(L.wx(x))) continue;
    const h = rr(o.hMin, o.hMax) * (o.sizeAt ? o.sizeAt(L.wx(x)) : 1);
    // Bases sit just below the ridge line or further down the slope.
    const base = r + h * rr(0.55, 0.95) + Math.pow(rand(), o.spread || 1.6) * (L.H - r);
    if (base - h > L.H) continue;
    trees.push({ x, base, h: h * (1 + (base - r) / L.H * (o.grow || 0)) });
  }
  // A row along the skyline, so the ridge reads as a serrated line of pines.
  for (let x = rand() * 3; x < L.W; x += rr(1.5, o.hMin * 0.6 + 1.5) * (o.density && rand() < 0.2 ? 2.5 : 1)) {
    const h = rr(o.hMin, o.hMax) * rr(0.8, 1.15) * (o.density && rand() < 0.08 ? 1.4 : 1) * (o.sizeAt ? o.sizeAt(L.wx(x)) : 1), r = ry[Math.min(L.W - 1, x | 0)];
    if (r >= L.H - 1) continue;
    if (o.density && rand() > Math.min(1, o.density(L.wx(x)) * 1.6)) continue;
    trees.push({ x, base: r + h * rr(0.35, 0.7), h });
  }
  trees.sort((a, b) => a.base - b.base);
  for (const t of trees) pine(L, t.x, t.base, t.h, o.pickPal(t), o.wf || 1, o.tierMin || 7);
  // Haze towards the bottom of the layer (mist sitting in the valley behind the next ridge).
  if (o.haze) {
    for (let x = 0; x < L.W; x++) {
      for (let y = 0; y < L.H; y++) {
        const by = o.hazeFrom != null ? L.py(o.hazeFrom(L.wx(x))) : ry[x] + o.hazeStart;
        const t = Math.max(0, Math.min(1, (y - by) / o.hazeLen));
        const amt = typeof o.hazeAmt === 'function' ? o.hazeAmt(L.wx(x)) : o.hazeAmt;
        if (t > 0 && amt > 0) L.tint(x, y, o.haze, dstep(t, 5, x, y) * amt);
      }
    }
  }
  return ry;
}

// Several painted layers sharing one texture: stacked into one canvas, each
// shown on its own plane at depth z. Saves a texture per layer.
export function atlasMeshes(THREE, parent, layers) {
  const AW = Math.max(...layers.map(([L]) => L.W));
  const AH = layers.reduce((a, [L]) => a + L.H + 1, 0);
  const c = document.createElement('canvas'); c.width = AW; c.height = AH;
  const g = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map: tex, alphaTest: 0.5, fog: false });
  let oy = 0;
  return layers.map(([L, z]) => {
    g.putImageData(new ImageData(L.data, L.W, L.H), 0, oy);
    const geo = new THREE.PlaneGeometry(L.W / L.tpu, L.H / L.tpu);
    const uv = geo.attributes.uv, vt = 1 - oy / AH, vb = 1 - (oy + L.H) / AH;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * L.W / AW, vb + uv.getY(i) * (vt - vb));
    oy += L.H + 1;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(L.x0 + L.W / L.tpu / 2, L.yTop - L.H / L.tpu / 2, z);
    parent.add(mesh);
    return mesh;
  });
}
