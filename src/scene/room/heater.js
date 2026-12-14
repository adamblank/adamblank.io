// A small radiant heater on a fixed turntable under the right-hand drawer.
import { FLOOR_Y } from '../layout.js';
import { batch } from './batch.js';

export function buildHeater({ THREE, flat, canvasTex }, parent) {
  parent.position.set(0.22, FLOOR_Y, 0.22);
  const enamel = (x, y, z) => y > 0.5 ? 0x69443b : z > 0.5 ? 0x492e30 : 0x291d25;
  const material = flat(0xffffff, { vertexColors: true });
  const base = batch();
  base.cyl(0.44, 0.46, 0.08, 16, 0x170f19, 0, 0.04, 0);
  base.cyl(0.36, 0.43, 0.07, 16, enamel, 0, 0.115, 0);
  base.cyl(0.21, 0.21, 0.08, 12, 0x21161b, 0, 0.19, 0);
  parent.add(base.mesh(material));

  const body = batch();
  body.box(0.84, 0.92, 0.44, enamel, 0, 0.68, 0);
  body.box(0.74, 0.98, 0.39, enamel, 0, 0.68, 0);
  for (const x of [-0.21, 0.21]) {
    body.cyl(0.075, 0.085, 0.07, 8, 0x352129, x, 1.2, 0);
    body.box(0.03, 0.01, 0.07, 0xac7653, x, 1.24, 0.03);
  }
  // Recessed firebox, three ceramic bars and the wire guard.
  body.box(0.72, 0.72, 0.04, 0x1c1017, 0, 0.67, 0.23);
  body.box(0.64, 0.64, 0.02, 0x692419, 0, 0.67, 0.26);
  for (const y of [0.47, 0.67, 0.87]) {
    body.box(0.6, 0.14, 0.02, 0xa93817, 0, y, 0.28);
    body.box(0.54, 0.075, 0.02, 0xe57935, 0, y, 0.3);
  }
  for (const x of [-0.23, -0.08, 0.08, 0.23]) {
    body.box(0.032, 0.68, 0.03, 0x55241e, x, 0.67, 0.335);
  }
  const head = body.mesh(material);
  parent.add(head);

  // Soft stepped falloff on the grille and floor. Both follow the swivel.
  const glow = canvasTex(32, 32, g => {
    for (let r = 16; r > 0; r -= 2) {
      g.fillStyle = 'rgba(255, 85, 24, 0.12)';
      g.beginPath(); g.arc(16, 16, r, 0, Math.PI * 2); g.fill();
    }
  });
  function warmth(w, h, opacity) {
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), flat(0xffffff, {
      map: glow, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    head.add(plane);
    return plane;
  }
  warmth(1.55, 1.5, 0.22).position.set(0, 0.67, 0.36);
  const spill = warmth(1.85, 2.25, 0.46);
  spill.rotation.x = -Math.PI / 2;
  spill.position.set(0, 0.008, 0.86);

  return { update(t) {
    head.rotation.y = -0.24 + 0.58 * Math.sin(t * Math.PI / 6);
  } };
}
