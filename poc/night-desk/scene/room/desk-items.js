// Things on the desk besides the computer and lamp: a steaming mug on a
// coaster, a stack of books, and a notebook with a pen.
import { DESK_Y } from '../layout.js';

export function buildDeskItems(kit, parent) {
  const { THREE, toon, box } = kit;

  // Mug and coaster.
  const MX = -0.35, MZ = 0.4;
  const coaster = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.04, 10), toon(0x5a3420));
  coaster.position.set(MX, DESK_Y + 0.02, MZ); parent.add(coaster);
  const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.42, 10), toon(0xeee4d2));
  mug.position.set(MX, DESK_Y + 0.25, MZ); parent.add(mug);
  box(parent, 0.08, 0.06, 0.12, toon(0x2f4a3a), MX, DESK_Y + 0.27, MZ + 0.2);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.035, 4, 8), toon(0xeee4d2));
  handle.position.set(MX + 0.23, DESK_Y + 0.25, MZ); parent.add(handle);

  // Steam: a few soft puffs that rise, drift and fade.
  const steam = [];
  const puff = new THREE.CircleGeometry(0.07, 6);
  for (let i = 0; i < 7; i++) {
    const m = new THREE.Mesh(puff, new THREE.MeshBasicMaterial({ color: 0xe8e0ef, transparent: true, opacity: 0, depthWrite: false }));
    parent.add(m); steam.push({ mesh: m, t: i / 7 });
  }

  // Books, notebook and pen.
  box(parent, 1.1, 0.2, 0.7, toon(0x8a2f2a), 0.55, DESK_Y + 0.1, -0.25);
  box(parent, 1.02, 0.03, 0.62, toon(0xe9dcc0), 0.58, DESK_Y + 0.1, -0.2);
  box(parent, 1.0, 0.18, 0.66, toon(0x2f5a4a), 0.6, DESK_Y + 0.29, -0.24).rotation.y = 0.08;
  box(parent, 1.0, 0.07, 0.7, toon(0x4a2a1c), 0.45, DESK_Y + 0.035, 0.52).rotation.y = -0.12;
  const pen = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.7, 5), toon(0x1e1a28));
  pen.position.set(0.5, DESK_Y + 0.1, 0.5); pen.rotation.set(Math.PI / 2, 0, 1.2); parent.add(pen);

  function update(t, dt) {
    for (const p of steam) {
      p.t = (p.t + dt * 0.18) % 1;
      const k = p.t;
      p.mesh.position.set(MX + Math.sin(k * 6 + t) * 0.08 * k, DESK_Y + 0.5 + k * 1.2, MZ);
      p.mesh.scale.setScalar(0.5 + k * 1.4);
      p.mesh.material.opacity = Math.sin(k * Math.PI) * 0.16;
    }
  }
  return { update };
}
