// Floorboards, a low woven rug and pools of shadow under the furniture.
// Paint them together at the room's pixel scale, without a shadow pass.
import { FLOOR_Y, WIN } from '../layout.js';

export function buildFloor({ THREE, canvasTex, flat, rr, pick }, parent, chair, table) {
  const width = 20, depth = 10, scale = 32;
  const map = canvasTex(width * scale, depth * scale, (g, w, h) => {
    // Texture rows run from the back wall towards the viewer.
    for (let y = 0; y < h; y += 18) {
      for (let x = -Math.floor(rr(0, 100)); x < w;) {
        const len = Math.floor(rr(86, 160));
        g.fillStyle = pick(['#653a2c', '#60342b', '#593028', '#68372b']);
        g.fillRect(x, y, len, 18);
        g.fillStyle = '#351e20';
        g.fillRect(x, y, len, 1); g.fillRect(x, y, 1, 18);
        g.fillStyle = '#804732';
        g.fillRect(x + 1, y + 1, len - 1, 1);
        for (let i = 0; i < 8; i++) {
          g.fillStyle = i % 2 ? '#532a25' : '#75402e';
          g.fillRect(x + Math.floor(rr(1, len - 32)), y + Math.floor(rr(3, 17)), Math.floor(rr(4, 31)), 1);
        }
        x += len;
      }
    }

    // A narrow ochre border picks up the colours of the blanket.
    const left = 144, back = 69, rw = 248, rd = 132;
    for (const [inset, color] of [[0, '#341827'], [2, '#772e39'], [5, '#b67c4b'],
      [7, '#502035'], [12, '#a16547'], [13, '#692536']]) {
      g.fillStyle = color;
      g.fillRect(left + inset, back + inset, rw - 2 * inset, rd - 2 * inset);
    }
    for (let x = left + 18; x < left + rw - 15; x += 10) {
      g.fillStyle = '#d1945a';
      g.fillRect(x, back + 9, 3, 1); g.fillRect(x + 1, back + 8, 1, 3);
    }
    for (let y = back + 2; y < back + rd; y += 3) {
      g.fillStyle = '#986653';
      g.fillRect(left - 4, y, 4, 1); g.fillRect(left + rw, y, 4, 1);
    }

    g.scale(scale, scale);
    g.translate(width / 2, -WIN.z);
    function shadow(x, z, rx, rz, alpha) {
      g.save();
      g.translate(x, z); g.scale(rx, rz);
      const shade = g.createRadialGradient(0, 0, 0, 0, 0, 1);
      shade.addColorStop(0, `rgba(16, 8, 22, ${alpha})`);
      shade.addColorStop(1, 'rgba(16, 8, 22, 0)');
      g.fillStyle = shade; g.fillRect(-1, -1, 2, 2);
      g.restore();
    }
    shadow(-1.3, -0.4, 8, 3.8, 0.92);
    for (const x of [-4, 2.3]) shadow(x, 0.6, 1.65, 1.12, 0.84);
    const centre = new THREE.Box3().setFromPoints(chair.feet).getCenter(new THREE.Vector3());
    shadow(centre.x, centre.z, 1.85, 1.25, 0.75);
    for (const { x, z } of chair.feet) shadow(x, z, 0.36, 0.24, 0.88);
    const { x, z } = table.position;
    shadow(x, z, 1.7, 1.55, 0.85);
    for (const dx of [-0.53, 0.53]) for (const dz of [-0.53, 0.53]) {
      shadow(x + dx, z + dz, 0.26, 0.2, 0.86);
    }
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), flat(0xffffff, { map }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, FLOOR_Y, WIN.z + depth / 2);
  parent.add(floor);
}
