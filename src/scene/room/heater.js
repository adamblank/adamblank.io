// A compact tower heater on a fixed turntable under the right-hand drawer.
import { FLOOR_Y } from '../layout.js';
import { batch } from './batch.js';

export function buildHeater({ THREE, flat, canvasTex }, parent) {
  parent.position.set(0.22, FLOOR_Y, 0.22);
  // Charcoal casing with a narrow reflection along the curved left edge.
  const enamel = (x, y, z) => y > 0.8 ? 0x514950 : z < 0 ? 0x18151f
    : x < -0.82 ? 0x302d37 : x < -0.48 ? 0x514952 : x < 0.2 ? 0x302d36 : 0x201d28;
  const material = flat(0xffffff, { vertexColors: true });
  const base = batch();
  base.cyl(0.46, 0.47, 0.04, 24, 0x110e16, 0, 0.02, 0);
  base.cyl(0.39, 0.46, 0.1, 24, enamel, 0, 0.09, 0);
  base.cyl(0.37, 0.38, 0.025, 24, 0x110e16, 0, 0.15, 0);
  const foot = base.mesh(material);
  foot.scale.z = 0.85;
  parent.add(foot);

  const body = batch();
  body.cyl(0.331, 0.39, 0.13, 24, enamel, 0, 0.225, 0);
  body.cyl(0.32, 0.331, 0.19, 24, enamel, 0, 0.385, 0);
  body.cyl(0.32, 0.32, 0.82, 24, enamel, 0, 0.89, 0);
  body.cyl(0.318, 0.318, 0.025, 24, 0x100e15, 0, 1.31, 0);
  body.cyl(0.32, 0.32, 0.135, 24, enamel, 0, 1.39, 0);
  body.cyl(0.304, 0.304, 0.012, 24, 0x100e16, 0, 1.46, 0);

  // Wrap the heating element and its vertical guard around the front.
  function arc(radius, height, color) {
    const panel = new THREE.CylinderGeometry(radius, radius, height, 20, 1, true, -1.14, 2.28);
    body.geo(panel, color, 0, 0.89, 0);
  }
  arc(0.325, 0.76, 0x110e16);
  arc(0.329, 0.67, 0x722719);
  arc(0.333, 0.51, 0xbc4c21);
  arc(0.337, 0.3, 0xe07834);
  for (let i = -5; i <= 5; i++) {
    const a = i * 0.22;
    body.box(0.038, 0.76, 0.045, 0x211923, 0.35 * Math.sin(a), 0.89, 0.35 * Math.cos(a), 0, a, 0);
  }

  // A row of buttons and a red LED readout on the oval lid.
  for (const x of [-0.2, -0.12, 0, 0.12, 0.2]) {
    body.box(0.055, 0.01, 0.075, 0x71636a, x, 1.47, 0.1);
  }
  for (const x of [-0.045, 0.045]) {
    body.box(0.064, 0.014, 0.09, 0xdb3740, x, 1.47, -0.09);
  }
  const head = body.mesh(material);
  // Flatten the circular sections into an oval before rotating the tower.
  head.geometry.scale(1, 1, 0.74);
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
  warmth(1.12, 1.55, 0.18).position.set(0, 0.89, 0.29);
  const spill = warmth(1.85, 2.25, 0.46);
  spill.rotation.x = -Math.PI / 2;
  spill.position.set(0, 0.008, 0.86);

  return { update(t) {
    head.rotation.y = -0.24 + 0.58 * Math.sin(t * Math.PI / 6);
  } };
}
