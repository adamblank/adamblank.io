// Collects many small shapes (boxes, cylinders, ...) with per-vertex colours and
// merges them into one geometry, so a whole object costs a single draw call.
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import * as THREE from '../three.js';

export function batch() {
  const geos = [];
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), c = new THREE.Color();
  let parent = null;                       // optional transform applied to everything added next

  function put(g, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    e.set(rx, ry, rz); q.setFromEuler(e);
    m.compose(p.set(x, y, z), q, one);
    if (parent) m.premultiply(parent);
    g.applyMatrix4(m);
    c.set(color);
    const n = g.attributes.position.count, arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    geos.push(g);
  }
  return {
    // Everything added after this is moved by the matrix (or null to stop).
    setParent(mat) { parent = mat ? mat.clone() : null; },
    box: (w, h, d, color, x, y, z, rx, ry, rz) => put(new THREE.BoxGeometry(w, h, d), color, x, y, z, rx, ry, rz),
    cyl: (rt, rb, h, seg, color, x, y, z, rx, ry, rz, open) => put(new THREE.CylinderGeometry(rt, rb, h, seg, 1, !!open), color, x, y, z, rx, ry, rz),
    sphere: (r, ws, hs, color, x, y, z) => put(new THREE.SphereGeometry(r, ws, hs), color, x, y, z),
    geo: put,
    // A tapered box: front face wf x hf at z = zf, back face wb x hb at z = zb. Faces are coloured by
    // direction (top lighter, sides darker) so the shape reads as solid.
    frustum(wf, hf, wb, hb, zf, zb, x, y, color, top, left, ox = 0, oy = 0) {
      const g = new THREE.BoxGeometry(1, 1, 1), P = g.attributes.position;
      for (let i = 0; i < P.count; i++) {
        const t = P.getZ(i) + 0.5;                                   // 0 at the back, 1 at the front
        P.setXYZ(i, P.getX(i) * (wb + (wf - wb) * t) + ox * (1 - t), P.getY(i) * (hb + (hf - hb) * t) + oy * (1 - t), zb + (zf - zb) * t);
      }
      g.computeVertexNormals();
      const N = g.attributes.normal, n = P.count, arr = new Float32Array(n * 3), cc = new THREE.Color();
      for (let i = 0; i < n; i++) {
        cc.set(N.getY(i) > 0.5 ? top : N.getX(i) < -0.5 ? left : color);
        arr[i * 3] = cc.r; arr[i * 3 + 1] = cc.g; arr[i * 3 + 2] = cc.b;
      }
      g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
      g.translate(x, y, 0);
      if (parent) g.applyMatrix4(parent);
      geos.push(g);
    },
    rod(a, b, r, color, seg = 5) {
      const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
      const g = new THREE.CylinderGeometry(r, r, A.distanceTo(B), seg);
      const mid = A.clone().add(B).multiplyScalar(0.5);
      const qq = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
      const mm = new THREE.Matrix4().compose(mid, qq, one);
      const saved = parent; parent = saved ? mm.premultiply(saved) : mm;
      put(g, color); parent = saved;
    },
    // The merged mesh, with the given material (needs vertexColors).
    mesh(material) { const g = mergeGeometries(geos, false); geos.length = 0; return new THREE.Mesh(g, material); },
  };
}
