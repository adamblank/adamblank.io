// The desk: a thick plank top with a front lip, a front panel with four
// drawers (panels, brass pulls), and the end panel.
import { DESK_Y } from '../layout.js';
import { batch } from './batch.js';

export function buildDesk(kit, parent, { wood }) {
  const { THREE, texMat, toon, box, canvasTex, rand } = kit;

  // Plank top: four boards running along x, with grain streaks and a few knots.
  const grain = canvasTex(64, 64, (g, w, h) => {
    const tones = ['#8f5731', '#845029', '#96603a', '#8a5430'];
    for (let i = 0; i < 4; i++) {
      g.fillStyle = tones[i]; g.fillRect(0, i * 16, w, 16);
      for (let k = 0; k < 14; k++) {
        const y = i * 16 + 1 + Math.floor(rand() * 14), x = Math.floor(rand() * w), len = 8 + Math.floor(rand() * 26);
        g.fillStyle = rand() < 0.5 ? '#a8693d' : '#74441f';
        for (let j = 0; j < len; j++) g.fillRect((x + j) % w, y, 1, 1);
      }
      g.fillStyle = '#5e3318'; g.fillRect(0, i * 16, w, 1);          // seam
      g.fillStyle = '#b57b4a'; g.fillRect(0, i * 16 + 1, w, 1);      // lit edge of the board
    }
    for (const [kx, ky] of [[40, 22], [14, 51]]) {                    // knots
      g.fillStyle = '#5e3318'; g.fillRect(kx, ky, 4, 2); g.fillRect(kx + 1, ky - 1, 2, 4);
      g.fillStyle = '#4a2610'; g.fillRect(kx + 1, ky, 2, 2);
    }
  });
  const t = grain.clone(); t.needsUpdate = true; t.repeat.set(6, 1);
  const side = toon(0x7d4a2a);
  const top = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.22, 1.9), [side, side, toon(0xffffff, { map: t }), side, side, side]);
  top.position.set(-1.3, DESK_Y - 0.11, -0.02); parent.add(top);

  box(parent, 10.2, 4, 0.1, texMat(wood.wall, 5, 2, 0x9a6a48), -1.3, DESK_Y - 2.25, 0.84);
  box(parent, 0.12, 4.2, 1.9, toon(0x6a3c22), 3.8, DESK_Y - 2.1, -0.02);

  // Trim, drawers and pulls in one merged mesh.
  const b = batch();
  const FZ = 0.9;                                                      // front edge of the top
  b.box(10.2, 0.025, 0.05, 0xc58a52, -1.3, DESK_Y + 0.0, FZ + 0.01);   // lit bevel on the front edge
  b.box(10.2, 0.03, 0.04, 0x4e2a16, -1.3, DESK_Y - 0.235, FZ - 0.02); // shadow line under the lip
  b.box(10.2, 0.16, 0.06, 0x6a3c22, -1.3, DESK_Y - 0.33, FZ + 0.0);   // apron under the lip
  for (const x of [-4.0, -1.9, 0.2, 2.3]) {
    b.box(1.7, 0.62, 0.06, 0x5a3118, x, DESK_Y - 0.78, FZ + 0.0);     // dark recess
    b.box(1.6, 0.52, 0.06, 0x84512d, x, DESK_Y - 0.78, FZ + 0.03);     // drawer front
    b.box(1.34, 0.3, 0.02, 0x92602f, x, DESK_Y - 0.78, FZ + 0.07);    // raised panel
    b.box(1.34, 0.02, 0.025, 0xb5794a, x, DESK_Y - 0.64, FZ + 0.075); // lit top edge of the panel
    b.box(1.34, 0.02, 0.025, 0x5e3318, x, DESK_Y - 0.92, FZ + 0.075); // shadowed bottom edge
    b.box(0.34, 0.07, 0.03, 0xa67a2c, x, DESK_Y - 0.66, FZ + 0.1);    // brass backplate
    b.box(0.26, 0.03, 0.04, 0xe2b45c, x, DESK_Y - 0.66, FZ + 0.12);   // pull
    b.box(0.03, 0.05, 0.03, 0xc8913c, x - 0.12, DESK_Y - 0.66, FZ + 0.11);
    b.box(0.03, 0.05, 0.03, 0xc8913c, x + 0.12, DESK_Y - 0.66, FZ + 0.11);
  }
  parent.add(b.mesh(toon(0xffffff, { vertexColors: true })));
  return {};
}
