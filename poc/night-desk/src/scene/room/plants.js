// Ivy hanging from the roof beam, and a potted plant on the desk.
// Both use instanced heart-shaped leaves that sway a little.
import { DESK_Y } from '../layout.js';

export function buildPlants(kit, parent) {
  const { THREE, rr, toon } = kit;

  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, -0.16);
  leafShape.bezierCurveTo(0.2, -0.04, 0.16, 0.12, 0.06, 0.12);
  leafShape.bezierCurveTo(0.02, 0.12, 0, 0.08, 0, 0.06);
  leafShape.bezierCurveTo(0, 0.08, -0.02, 0.12, -0.06, 0.12);
  leafShape.bezierCurveTo(-0.16, 0.12, -0.2, -0.04, 0, -0.16);
  const leafGeo = new THREE.ShapeGeometry(leafShape, 3);
  leafGeo.scale(0.55, 0.55, 1);

  const groups = [];
  function leaves(list, colors) {
    const mesh = new THREE.InstancedMesh(leafGeo, toon(0xffffff, { side: THREE.DoubleSide }), list.length);
    const c = new THREE.Color();
    list.forEach((l, i) => { c.set(colors[i % colors.length]); mesh.setColorAt(i, c); });
    parent.add(mesh);
    groups.push({ mesh, list });
  }

  // Ivy: a few strands of different lengths.
  {
    const ivy = [];
    for (let s = 0; s < 7; s++) {
      const ax = -4.7 + s * 0.3 + rr(-0.08, 0.08), ay = 6.4 - s * 0.25, len = Math.floor(rr(10, 26) - s * 1.5);
      for (let i = 0; i < len; i++) ivy.push({ x: ax + Math.sin(i * 0.9) * 0.07, y: ay - i * 0.1, z: 0.5, s: rr(0.85, 1.25), r: rr(-0.5, 0.5), sway: i * 0.012 });
    }
    leaves(ivy, [0x7d9a3c, 0x93ad4a, 0x5f7f34, 0xa6bb5a]);
  }

  // Potted plant: stems radiating from the pot, drooping towards their tips.
  {
    const PX = 1.75, PZ = -0.2;
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.26, 0.5, 8), toon(0xc9b6a0));
    pot.position.set(PX, DESK_Y + 0.25, PZ); parent.add(pot);
    const plant = [];
    for (let b = 0; b < 14; b++) {
      const a = (b / 14) * Math.PI * 2 + rr(-0.2, 0.2), len = Math.floor(rr(5, 11));
      for (let i = 0; i < len; i++) {
        const r = 0.1 + i * 0.075, droop = i > 3 ? (i - 3) * 0.07 : -i * 0.04;
        plant.push({ x: PX + Math.cos(a) * r, y: DESK_Y + 0.6 - droop + 0.12, z: PZ + Math.sin(a) * r * 0.6 + 0.1, s: rr(0.95, 1.35), r: a, sway: 0.01 + i * 0.006 });
      }
    }
    leaves(plant, [0x7d9a3c, 0x93ad4a, 0x6a8a36, 0xa6bb5a]);
  }

  const o = new THREE.Object3D();
  function update(t) {
    for (const { mesh, list } of groups) {
      list.forEach((l, i) => {
        const s = Math.sin(t * 0.9 + l.x * 2 + l.y) * l.sway * 40;
        o.position.set(l.x + s * 0.02, l.y, l.z);
        o.rotation.set(0, 0, l.r + s * 0.15);
        o.scale.setScalar(l.s);
        o.updateMatrix(); mesh.setMatrixAt(i, o.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
  return { update };
}
