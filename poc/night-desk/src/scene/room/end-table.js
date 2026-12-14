// A round walnut side table. Local origin is the centre of the tabletop.
import { batch } from './batch.js';

export function buildEndTable({ toon, rr }, parent, height) {
  const b = batch();
  const walnut = 0x965333, edge = 0xce8350, dark = 0x4f2c26;
  b.cyl(1, 1, 0.12, 24, walnut, 0, -0.06, 0);
  // Short grain streaks on the exposed wood around the saucer.
  for (let i = 0; i < 42; i++) {
    const z = rr(-0.93, 0.93), half = Math.sqrt(0.94 ** 2 - z ** 2);
    const w = rr(0.06, 0.28);
    const x = rr(-half + w / 2, half - w / 2);
    if (Math.hypot(x, z) > 0.58) b.box(w, 0.004, 0.022, i % 2 ? 0xb76a42 : 0x743924, x, 0, z);
  }
  b.cyl(1.01, 1.01, 0.035, 24, edge, 0, -0.03, 0);
  b.cyl(0.98, 0.92, 0.055, 24, dark, 0, -0.145, 0);
  b.cyl(0.88, 0.85, 0.22, 24, walnut, 0, -0.27, 0);
  b.cyl(0.86, 0.86, 0.03, 24, edge, 0, -0.38, 0);
  for (const x of [-0.53, 0.53]) for (const z of [-0.53, 0.53]) {
    b.cyl(0.092, 0.063, height - 0.3, 8, walnut, x, -(height + 0.3) / 2, z);
    b.cyl(0.11, 0.11, 0.13, 8, dark, x, -0.48, z);
    b.cyl(0.1, 0.1, 0.035, 8, edge, x, -0.56, z);
  }
  b.cyl(0.81, 0.79, 0.09, 20, walnut, 0, 0.65 - height, 0);
  // Carry a little amber light across the desk-facing edge of the table.
  const table = b.mesh(toon(0xffffff, { vertexColors: true }));
  const { position, color } = table.geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const light = Math.max(0, -position.getX(i)) * Math.max(0, 1 + position.getY(i));
    color.setX(i, color.getX(i) * (1 + 1.25 * light));
    color.setY(i, color.getY(i) * (1 + 0.6 * light));
  }
  parent.add(table);
}
