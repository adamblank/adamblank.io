// Bands of mist drifting slowly between the mountain layers.
export function buildMist(kit, parent) {
  const { THREE, rand, rr, canvasTex } = kit;

  const tex = canvasTex(64, 16, (g, w, h) => {
    for (let i = 0; i < 26; i++) {
      const x = rand() * w, y = h * (0.35 + rand() * 0.3), r = 3 + rand() * 7;
      g.fillStyle = `rgba(255,255,255,${0.12 + rand() * 0.18})`;
      g.beginPath(); g.ellipse(x, y, r * 1.8, r * 0.6, 0, 0, Math.PI * 2); g.fill();
    }
  });
  tex.wrapT = THREE.ClampToEdgeWrapping;

  const bands = [];
  const layers = [{ z: -95, y: -2, s: 140, o: 0.55 }, { z: -66, y: -3.5, s: 120, o: 0.5 }, { z: -48, y: -3.2, s: 100, o: 0.45 }, { z: -30, y: -4.6, s: 70, o: 0.35 }];
  for (const L of layers) {
    const t = tex.clone(); t.needsUpdate = true; t.repeat.set(2, 1);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(L.s * 2, L.s * 0.13),
      new THREE.MeshBasicMaterial({ map: t, color: 0xb7a6dc, transparent: true, opacity: L.o, depthWrite: false }));
    m.position.set(0, L.y, L.z);
    parent.add(m);
    bands.push({ tex: t, speed: rr(0.004, 0.01) * (rand() < 0.5 ? -1 : 1) });
  }

  function update(t, dt) {
    for (const b of bands) b.tex.offset.x = (b.tex.offset.x + b.speed * dt) % 1;
  }
  return { update };
}
