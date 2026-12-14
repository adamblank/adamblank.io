// A small train that runs between two tunnels on the near hills, then waits
// out of sight for a while before the next run.
export function buildTrain(kit, parent, { nearAt }) {
  const { THREE, rr, flat, box } = kit;

  const pts = [[-36, -0.4], [-28, -1.3], [-20, -2.1], [-12, -2.6], [-4, -2.5], [4, -2.0], [9, -1.6]]
    .map(([x, y]) => new THREE.Vector3(x, y, -28.5));
  const curve = new THREE.CatmullRomCurve3(pts);

  // Track, and trestle posts wherever the track is well above the ground.
  parent.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 80, 0.07, 3), flat(0x3a2a34)));
  const postMat = flat(0x2a2030);
  for (let u = 0.04; u < 0.98; u += 0.035) {
    const p = curve.getPointAt(u);
    const ground = nearAt(p.x);
    if (p.y - ground > 0.6) box(parent, 0.12, p.y - ground + 1, 0.12, postMat, p.x, (p.y + ground - 1) / 2, p.z - 0.1);
  }
  // Tunnel mouths at both ends, each with a small lamp.
  const portalMat = flat(0x3a4250), glowMat = flat(0xffb05a);
  for (const u of [0.02, 0.985]) {
    const p = curve.getPointAt(u);
    box(parent, 1.5, 1.3, 0.4, portalMat, p.x, p.y + 0.45, p.z + 0.4);
    box(parent, 0.14, 0.14, 0.1, glowMat, p.x - 0.5, p.y + 0.95, p.z + 0.68);
  }

  // Three cars; the first has a headlight.
  const cars = [];
  const carMat = flat(0xd04a30), roofMat = flat(0x7a2a24), winMat = flat(0xffdc8a);
  for (let i = 0; i < 3; i++) {
    const g = new THREE.Group();
    box(g, 0.85, 0.4, 0.4, carMat, 0, 0.3, 0);
    box(g, 0.9, 0.08, 0.45, roofMat, 0, 0.54, 0);
    box(g, 0.65, 0.12, 0.42, winMat, 0, 0.36, 0);
    if (i === 0) box(g, 0.12, 0.12, 0.12, flat(0xfff2c0), -0.62, 0.3, 0);
    g.scale.set(3, 3, 7.5);   // undo the landscape's depth squash so the cars keep their shape
    parent.add(g);
    cars.push(g);
  }

  const state = { u: -0.05, wait: 2, speed: 0.05 };
  const tmpV = new THREE.Vector3(), tmpT = new THREE.Vector3();

  function update(t, dt) {
    if (state.wait > 0) state.wait -= dt;
    else {
      state.u += dt * state.speed;
      if (state.u > 1.2) { state.u = -0.2; state.wait = rr(8, 20); }
    }
    cars.forEach((car, i) => {
      const u = state.u - i * 0.055;
      car.visible = state.wait <= 0 && u >= 0.04 && u <= 0.97;
      if (!car.visible) return;
      curve.getPointAt(u, tmpV);
      curve.getTangentAt(u, tmpT);
      car.position.copy(tmpV);
      car.rotation.set(0, 0, Math.atan2(tmpT.y, tmpT.x) + Math.PI);
    });
  }
  // For exporting stills: put the train at a fixed point on its run.
  function placeAt(u) { state.wait = 0; state.u = u; }
  return { update, placeAt };
}
