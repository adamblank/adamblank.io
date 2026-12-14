// A compact tower heater on a fixed turntable under the right-hand drawer.
import { FLOOR_Y, WIN } from '../layout.js';
import { batch } from './batch.js';

export function buildHeater({ THREE, flat, canvasTex }, parent) {
  parent.position.set(0.64, FLOOR_Y, -0.15);
  const enamel = (x, y, z) => y > 0.8 ? 0x46383d : x < -0.45 ? 0x372d35 : 0x241d26;
  const material = flat(0xffffff, { vertexColors: true });
  const base = batch();
  base.cyl(0.36, 0.44, 0.14, 12, enamel, 0, 0.07, 0);
  base.cyl(0.26, 0.26, 0.06, 12, 0x19161c, 0, 0.17, 0);
  const tower = new THREE.Group();
  tower.scale.setScalar(0.86);
  tower.add(base.mesh(material));
  parent.add(tower);
  addOutlet(THREE, parent, material);

  // A squat, faceted tower with a single indicator and four warm slots.
  const body = batch();
  body.cyl(0.34, 0.34, 1.1, 10, enamel, 0, 0.75, 0);
  body.box(0.075, 0.05, 0.04, 0x94472b, 0, 1.17, 0.33);
  for (const a of [-0.66, -0.22, 0.22, 0.66]) {
    const slot = (radius, w, h, color) => body.box(w, h, 0.034, color,
      radius * Math.sin(a), 0.75, radius * Math.cos(a), 0, a, 0);
    slot(0.34, 0.125, 0.67, 0x170f18);
    slot(0.36, 0.08, 0.55, 0x702d1a);
    slot(0.365, 0.08, 0.32, 0xa34b24);
  }
  const head = body.mesh(material);
  tower.add(head);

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
  // A warm core at the vents diffuses into a broader haze out in front.
  warmth(1.05, 1.18, 0.33).position.set(0, 0.75, 0.4);
  warmth(1.62, 1.6, 0.16).position.set(0, 0.85, 0.69);
  warmth(1.95, 1.75, 0.08).position.set(0, 0.97, 1.06);
  const spill = warmth(2.05, 2.5, 0.4);
  spill.rotation.x = -Math.PI / 2;
  spill.position.set(0, 0.008, 0.86);

  return { update(t) {
    head.rotation.y = -0.24 + 0.58 * Math.sin(t * Math.PI / 6);
  } };
}

// Fixed wiring on the recessed wall, with heights measured from the floor.
function addOutlet(THREE, parent, material) {
  const wiring = batch();
  const x = -1.72, z = WIN.z + 0.045;
  wiring.box(0.34, 0.54, 0.05, 0x25191d, x, 0.78, z);
  wiring.box(0.31, 0.51, 0.02, 0x39292c, x, 0.78, z + 0.03);
  for (const y of [0.67, 0.89]) {
    wiring.box(0.21, 0.19, 0.03, 0x49383a, x, y, z + 0.05);
    wiring.box(0.15, 0.14, 0.13, 0x1d151c, x, y, z + 0.12);
    wiring.box(0.09, 0.08, 0.06, 0x312930, x, y, z + 0.21);
  }

  function cord(points) {
    const path = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
    wiring.geo(new THREE.TubeGeometry(path, 24, 0.019, 6), 0x3c383e);
  }
  // The computer lead disappears behind the drawers.
  cord([[x, 0.89, z + 0.23], [x + 0.1, 0.93, -0.57], [-1.32, 1.09, -0.48],
    [-1.2, 1.39, -0.41], [-1.3, 1.98, -0.52]]);
  // Slack rests on the floor before entering the back of the stationary base.
  const foot = parent.position;
  cord([[x, 0.67, z + 0.23], [x, 0.56, -0.27], [x + 0.08, 0.13, -0.15],
    [-1.32, 0.022, 0], [-0.83, 0.022, 0.06], [-0.36, 0.022, -0.05],
    [foot.x - 0.41, 0.022, foot.z - 0.32], [foot.x, 0.08, foot.z - 0.3]]);
  const mesh = wiring.mesh(material);
  mesh.position.set(-foot.x, 0, -foot.z);
  parent.add(mesh);
}
