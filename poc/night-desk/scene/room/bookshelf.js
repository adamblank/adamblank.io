// The bookshelf on the wall left of the window.
export function buildBookshelf(kit, parent, { wood }) {
  const { THREE, rand, rr, texMat, toon, box } = kit;

  const shelfMat = texMat(wood.dark, 1, 1, 0xa0704a);
  const sx = -5.2;
  box(parent, 2.6, 7, 0.6, toon(0x2a1810), sx, 2.2, -0.95);       // back
  box(parent, 0.14, 7, 0.7, shelfMat, sx - 1.3, 2.2, -0.75);      // sides
  box(parent, 0.14, 7, 0.7, shelfMat, sx + 1.3, 2.2, -0.75);

  const bookColors = [0x8a2f2a, 0x2f5a4a, 0x2e3f6e, 0x9a7a3a, 0x6a3058, 0x3f6a7a, 0xa04a2a, 0x4a4a3a];
  const books = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), toon(0xffffff), 80);
  const o = new THREE.Object3D(), c = new THREE.Color();
  let k = 0;
  for (const sy of [0.55, 1.75, 2.95, 4.15]) {
    box(parent, 2.6, 0.12, 0.7, shelfMat, sx, sy - 0.06, -0.75);
    let x = sx - 1.18;
    while (x < sx + 1.1 && k < 80) {
      const w = rr(0.12, 0.2), h = rr(0.6, 0.95);
      o.position.set(x + w / 2, sy + h / 2, -0.78);
      o.rotation.set(0, 0, rand() < 0.08 ? 0.18 : 0);
      o.scale.set(w, h, 0.5);
      o.updateMatrix(); books.setMatrixAt(k, o.matrix);
      c.set(bookColors[Math.floor(rand() * bookColors.length)]); books.setColorAt(k, c);
      x += w + 0.015; k++;
    }
  }
  books.count = k;
  parent.add(books);
  return {};
}
