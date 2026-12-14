// Helpers for building many small boxes (or cylinders) into one mesh with
// vertex colours, so a whole bookshelf or chair costs one or two draw calls.
import * as THREE from '../three.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1);
const C = new THREE.Color();

// A collector: add shapes, then build() makes one mesh.
export function collector({ tile = 0 } = {}) {
  const geos = [];
  // Colour a geometry, place it (position, euler rotation) and remember it.
  function put(geo, color, x, y, z, rx = 0, ry = 0, rz = 0) {
    E.set(rx, ry, rz); Q.setFromEuler(E); P.set(x, y, z);
    M.compose(P, Q, S); geo.applyMatrix4(M);
    C.set(color);
    const n = geo.attributes.position.count, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { col[i * 3] = C.r; col[i * 3 + 1] = C.g; col[i * 3 + 2] = C.b; }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    if (!tile) geo.deleteAttribute('uv');
    geos.push(geo);
  }
  const api = {
    box(w, h, d, color, x, y, z, rx, ry, rz) {
      const g = new THREE.BoxGeometry(w, h, d);
      if (tile) {
        // Scale the texture by real size, so grain stays the same size on every board.
        const uv = g.attributes.uv, f = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
        for (let i = 0; i < uv.count; i++) { const [a, b] = f[Math.floor(i / 4)]; uv.setXY(i, uv.getX(i) * a / tile, uv.getY(i) * b / tile); }
      }
      put(g, color, x, y, z, rx, ry, rz); return api;
    },
    cyl(rt, rb, h, seg, color, x, y, z, rx, ry, rz) {
      put(new THREE.CylinderGeometry(rt, rb, h, seg), color, x, y, z, rx, ry, rz); return api;
    },
    sphere(r, w, h, color, x, y, z) {
      put(new THREE.SphereGeometry(r, w, h), color, x, y, z); return api;
    },
    build(material, parent) {
      const g = mergeGeometries(geos, false);
      geos.forEach(x => x.dispose());
      const m = new THREE.Mesh(g, material); parent.add(m); return m;
    },
  };
  return api;
}
