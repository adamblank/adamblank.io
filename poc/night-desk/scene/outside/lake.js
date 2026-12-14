// The lake, the small town on its far shore, and the reflections on the water.
export function buildLake(kit, parent) {
  const { THREE, rand, rr, flat, box } = kit;

  const lake = new THREE.Mesh(new THREE.PlaneGeometry(400, 60), flat(0x2c3270));
  lake.rotation.x = -Math.PI / 2;
  lake.position.set(0, -5.2, -80);
  parent.add(lake);

  const shimmer = [];   // reflections that wobble
  const windows = [];   // town windows that sometimes switch off
  const houseMat = flat(0x1d1a3a);
  const reflMat = flat(0xffc070, { transparent: true, opacity: 0.55 });
  for (let i = 0; i < 18; i++) {
    const x = rr(-2, 42), z = rr(-64, -58), w = rr(0.9, 1.6), h = rr(0.8, 1.3);
    box(parent, w, h, 0.8, houseMat, x, -5 + h / 2, z);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(w * 0.8, 0.7, 4), houseMat);
    roof.position.set(x, -5 + h + 0.3, z); roof.rotation.y = Math.PI / 4; parent.add(roof);
    const n = 1 + Math.floor(rand() * 2);
    for (let k = 0; k < n; k++) {
      const win = box(parent, 0.28, 0.28, 0.05, flat(0xffcf7a), x - w / 4 + k * w / 2.2, -5 + h * 0.55, z + 0.42);
      windows.push({ mesh: win, next: rr(4, 30) });
      const refl = new THREE.Mesh(new THREE.PlaneGeometry(0.3, rr(1.5, 3)), reflMat);
      refl.rotation.x = -Math.PI / 2;
      refl.position.set(win.position.x, -5.15, z + 2.2);
      parent.add(refl);
      shimmer.push({ mesh: refl, phase: rr(0, 6) });
    }
  }
  // Moon path on the water.
  const moonRefl = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 26), flat(0xb9a6d8, { transparent: true, opacity: 0.35 }));
  moonRefl.rotation.x = -Math.PI / 2; moonRefl.position.set(36, -5.18, -95);
  parent.add(moonRefl);
  shimmer.push({ mesh: moonRefl, phase: 1 });

  function update(t, dt) {
    for (const s of shimmer) s.mesh.scale.x = 0.7 + 0.3 * Math.sin(t * 2.2 + s.phase);
    for (const w of windows) {
      w.next -= dt;
      if (w.next < 0) { w.mesh.visible = !w.mesh.visible; w.next = w.mesh.visible ? rr(15, 50) : rr(3, 10); }
    }
  }
  return { update };
}
