// The desk: a thick plank top with a front lip, a front panel with four
// drawers (panels, brass pulls), and the end panel.
import { DESK_Y, FLOOR_Y } from '../layout.js';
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

  // Keep the space below the middle drawers open for the chair.
  const panel = texMat(wood.wall, 4, 1, 0x9a6a48);
  box(parent, 10.2, 0.92, 1.76, panel, -1.3, DESK_Y - 0.68, -0.01);

  // Trim, drawers and pulls in one merged mesh.
  const b = batch();
  const FZ = 0.9;                                                      // front edge of the top
  b.box(10.2, 0.025, 0.05, 0xc58a52, -1.3, DESK_Y + 0.0, FZ + 0.01);   // lit bevel on the front edge
  b.box(10.2, 0.03, 0.04, 0x4e2a16, -1.3, DESK_Y - 0.235, FZ - 0.02); // shadow line under the lip
  b.box(10.2, 0.16, 0.06, 0x6a3c22, -1.3, DESK_Y - 0.33, FZ + 0.0);   // apron under the lip
  function drawer(x, y) {
    b.setParent(new THREE.Matrix4().makeTranslation(x, y, 0));
    b.box(1.7, 0.62, 0.06, 0x5a3118, 0, 0, FZ + 0.0);     // dark recess
    b.box(1.6, 0.52, 0.06, 0x84512d, 0, 0, FZ + 0.03);     // drawer front
    b.box(1.34, 0.3, 0.02, 0x92602f, 0, 0, FZ + 0.07);    // raised panel
    b.box(1.34, 0.02, 0.025, 0xb5794a, 0, 0.14, FZ + 0.075); // lit top edge of the panel
    b.box(1.34, 0.02, 0.025, 0x5e3318, 0, -0.14, FZ + 0.075); // shadowed bottom edge
    b.box(0.34, 0.07, 0.03, 0xa67a2c, 0, 0.12, FZ + 0.1);    // brass backplate
    b.box(0.26, 0.03, 0.04, 0xe2b45c, 0, 0.12, FZ + 0.12);   // pull
    b.box(0.03, 0.05, 0.03, 0xc8913c, -0.12, 0.12, FZ + 0.11);
    b.box(0.03, 0.05, 0.03, 0xc8913c, 0.12, 0.12, FZ + 0.11);
    b.setParent(null);
  }
  for (const x of [-4, -1.9, 0.2, 2.3]) drawer(x, DESK_Y - 0.78);
  const height = DESK_Y - 1.14 - FLOOR_Y;
  // Recessed back beneath the desktop, shaded by the drawers.
  b.box(4.4, height - 0.26, 0.08, 0x381e1b, -0.85, FLOOR_Y + (height + 0.26) / 2, -0.72);
  for (const x of [-4, 2.3]) {
    b.box(1.96, height, 1.74, 0x613521, x, FLOOR_Y + height / 2, -0.01);
    for (const y of [-1.52, -2.26]) drawer(x, DESK_Y + y);
    b.box(2.04, 0.16, 1.89, 0x774127, x, FLOOR_Y + 0.3, 0.01);
    b.box(2, 0.22, 1.79, 0x44221b, x, FLOOR_Y + 0.11, 0);
  }
  parent.add(b.mesh(toon(0xffffff, { vertexColors: true })));
  return {};
}
