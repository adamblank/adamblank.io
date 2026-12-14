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
    // The colour is a hex value, or a function of each vertex's normal (so a solid's faces can
    // take deliberate light steps: top lighter, sides darker).
    const N = typeof color === 'function' ? (g.attributes.normal || (g.computeVertexNormals(), g.attributes.normal)) : null;
    if (!N) c.set(color);
    const n = g.attributes.position.count, arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      if (N) c.set(color(N.getX(i), N.getY(i), N.getZ(i)));
      arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b;
    }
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
    mesh(material) {
      // Extruded shapes are non-indexed; if any are, unindex the rest so they merge.
      if (geos.some(x => !x.index)) geos.forEach((x, i) => { if (x.index) geos[i] = x.toNonIndexed(); });
      const g = mergeGeometries(geos, false); geos.length = 0; return new THREE.Mesh(g, material); },
  };
}
