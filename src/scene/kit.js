// Shared building blocks: seeded randomness, colours, materials, small pixel
// textures and helpers for placing simple shapes.
import * as THREE from './three.js';

// One shared three-step ramp for every toon material.
const gradientMap = new THREE.DataTexture(new Uint8Array([70, 150, 255]), 3, 1, THREE.RedFormat);
gradientMap.minFilter = gradientMap.magFilter = THREE.NearestFilter;
gradientMap.needsUpdate = true;

// Each component gets its own kit, seeded from its name, so changing how much
// randomness one component uses never changes how another one looks.
export function kitFor(name) {
  let h = 7;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) % 2147483647;
  return createKit(h || 7);
}

export function createKit(seed = 7) {
  // Seeded random, so the exported stills and the live scene always match.
  let s = seed;
  const rand = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  const rr = (a, b) => a + (b - a) * rand();
  const pick = list => list[Math.floor(rand() * list.length)];

  const col = hex => new THREE.Color(hex);

  // Three-step toon shading gives the flat, banded pixel-art light.
  const toon = (color, extra = {}) => new THREE.MeshToonMaterial({ color, gradientMap, ...extra });
  const flat = (color, extra = {}) => new THREE.MeshBasicMaterial({ color, ...extra });

  // Small procedural textures, sampled without smoothing.
  function canvasTex(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.magFilter = t.minFilter = THREE.NearestFilter;
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }
  const planks = (base, dark, light, vertical) => canvasTex(16, 16, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    g.fillStyle = dark;
    for (let i = 0; i < 16; i += 4) vertical ? g.fillRect(i, 0, 1, h) : g.fillRect(0, i, w, 1);
    g.fillStyle = light;
    for (let i = 0; i < 6; i++) {
      const x = Math.floor(rand() * 16), y = Math.floor(rand() * 16);
      vertical ? g.fillRect(x, y, 1, 3) : g.fillRect(x, y, 3, 1);
    }
  });
  // A toon material using a repeated copy of a texture.
  const texMat = (tex, rx, ry, color = 0xffffff) => {
    const t = tex.clone(); t.needsUpdate = true; t.repeat.set(rx, ry);
    return toon(color, { map: t });
  };

  // A box of the given size, centred at (x, y, z), added to parent.
  const box = (parent, w, h, d, mat, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z); parent.add(m); return m;
  };
  // A cylinder running from point a to point b.
  const rod = (parent, a, b, r, mat) => {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, A.distanceTo(B), 6), mat);
    m.position.copy(A).add(B).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
    parent.add(m); return m;
  };

  return { THREE, rand, rr, pick, col, toon, flat, canvasTex, planks, texMat, box, rod };
}
