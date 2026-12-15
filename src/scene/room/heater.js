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
  // The indicator and the glowing slots are their own mesh, so they can cool
  // to a dull brown when the heater is switched off (Cabin OS: `heater off`).
  const vents = batch();
  vents.box(0.075, 0.05, 0.04, 0x94472b, 0, 1.17, 0.33);
  for (const a of [-0.66, -0.22, 0.22, 0.66]) {
    const slot = (radius, w, h, color) => vents.box(w, h, 0.034, color,
      radius * Math.sin(a), 0.75, radius * Math.cos(a), 0, a, 0);
    slot(0.34, 0.125, 0.67, 0x170f18);
    slot(0.36, 0.08, 0.55, 0x702d1a);
    slot(0.365, 0.08, 0.32, 0xa34b24);
  }
  const head = body.mesh(material);
  tower.add(head);
  const ventMat = flat(0xffffff, { vertexColors: true });
  head.add(vents.mesh(ventMat));
  const COLD = new THREE.Color(0x4a3a3c), HOT = new THREE.Color(0xffffff);

  // Soft stepped falloff on the grille and floor. Both follow the swivel.
  const glow = canvasTex(32, 32, g => {
    for (let r = 16; r > 0; r -= 2) {
      g.fillStyle = 'rgba(255, 85, 24, 0.12)';
      g.beginPath(); g.arc(16, 16, r, 0, Math.PI * 2); g.fill();
    }
  });
  const glows = [];
  function warmth(w, h, opacity) {
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), flat(0xffffff, {
      map: glow, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    head.add(plane);
    glows.push([plane, opacity]);
    return plane;
  }
  // A warm core at the vents diffuses into a broader haze out in front.
  warmth(1.05, 1.18, 0.33).position.set(0, 0.75, 0.4);
  warmth(1.62, 1.6, 0.16).position.set(0, 0.85, 0.69);
  warmth(1.95, 1.75, 0.08).position.set(0, 0.97, 1.06);
  const spill = warmth(2.05, 2.5, 0.4);
  spill.rotation.x = -Math.PI / 2;
  spill.position.set(0, 0.008, 0.86);

  // On/off: the elements cool over a couple of seconds and warm up a little slower;
  // the swivel coasts to a stop and picks up where it left off.
  let on = true, heat = 1, phase = 0, last = null;
  function apply() {
    for (const [plane, opacity] of glows) { plane.material.opacity = opacity * heat; plane.visible = heat > 0.01; }
    ventMat.color.copy(COLD).lerp(HOT, heat);
  }
  return {
    update(t, dt) {
      if (last === null) { phase = t; last = t; }
      dt = dt ?? t - last; last = t;
      const target = on ? 1 : 0;
      if (heat !== target) {
        heat = on ? Math.min(1, heat + dt / 2.6) : Math.max(0, heat - dt / 1.8);
        apply();
      }
      phase += dt * Math.min(1, heat * 1.5);
      head.rotation.y = -0.24 + 0.58 * Math.sin(phase * Math.PI / 6);
    },
    setOn(v) { on = !!v; return on; },
    isOn: () => on,
    busy: () => heat !== (on ? 1 : 0),
  };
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
