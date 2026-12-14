// Dracaena trifasciata. The pot and stiff, folded leaves are built once.
// Local origin is the centre of the saucer at its contact with the table.
import { batch } from './batch.js';

export function buildSnakePlant({ THREE, flat, canvasTex, rr }, parent, lamp) {
  // Bake the desk lamp into the fixed geometry. The outward blades screen
  // the interior of the rosette, leaving a cool fill on the window side.
  const source = parent.worldToLocal(lamp.getWorldPosition(new THREE.Vector3()));
  function shade(geometry, foliage = false) {
    const { position, normal } = geometry.attributes;
    const colors = geometry.attributes.color || new THREE.BufferAttribute(new Float32Array(position.count * 3).fill(1), 3);
    const p = new THREE.Vector3(), n = new THREE.Vector3(), dir = new THREE.Vector3();
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i);
      n.fromBufferAttribute(normal, i);
      dir.subVectors(source, p).normalize();
      const exposure = 1 - THREE.MathUtils.smoothstep(p.x, -0.55, 0.28);
      const occlusion = foliage ? THREE.MathUtils.smoothstep(p.y, 0.7, 1.65) : 1;
      const warm = Math.max(0, n.dot(dir)) * exposure * occlusion * (foliage ? 1.75 : 0.88);
      const fill = foliage ? 0.14 + 0.16 * occlusion : 0.13 + 0.09 * Math.max(0, n.y);
      colors.setXYZ(i, colors.getX(i) * (fill + lamp.color.r * warm),
        colors.getY(i) * (fill * 0.85 + lamp.color.g * warm),
        colors.getZ(i) * (fill * 1.3 + lamp.color.b * warm));
    }
    geometry.setAttribute('color', colors);
  }

  const pot = batch();
  const clay = 0xd78159, glaze = 0xffcf89;
  pot.cyl(0.57, 0.57, 0.012, 16, 0x492331, 0.055, 0.007, -0.025);
  pot.cyl(0.52, 0.47, 0.075, 16, 0x9e503a, 0, 0.05, 0);
  pot.cyl(0.525, 0.525, 0.025, 16, clay, 0, 0.085, 0);
  pot.cyl(0.47, 0.34, 0.59, 16, clay, 0, 0.39, 0);
  pot.cyl(0.445, 0.438, 0.035, 16, glaze, 0, 0.545, 0);
  pot.cyl(0.49, 0.48, 0.095, 16, 0xb45840, 0, 0.655, 0);
  pot.cyl(0.5, 0.5, 0.032, 16, glaze, 0, 0.71, 0);
  pot.cyl(0.443, 0.443, 0.02, 16, 0x392027, 0, 0.725, 0);
  const planter = pot.mesh(flat(0xffffff, { vertexColors: true }));
  shade(planter.geometry);
  parent.add(planter);

  // Jagged horizontal bands across each blade, with gold margins and a
  // cooler half turned toward the window. Each leaf samples a different run.
  const stripes = canvasTex(16, 128, g => {
    for (let y = 0; y < 128; y++) {
      const band = Math.sin(y * 1.17) + rr(-0.65, 0.65);
      for (let x = 0; x < 16; x++) {
        const pale = band + rr(-0.75, 0.75) > 0.58;
        g.fillStyle = x < 2 ? '#ae984a' : x > 14 ? '#62694b'
          : x < 8 ? (pale ? '#708553' : '#476339')
          : (pale ? '#42694d' : '#1a4039');
        g.fillRect(x, y, 1, 1);
      }
    }
  });
  const positions = [], uv = [], indices = [];
  // Tip offsets, height, width and rotation at the base. Shorter outer
  // blades grow in front of the upright centre of the rosette.
  const blades = [
    [-0.6, -0.24, 1.29, 0.25, 0.55], [0.34, -0.27, 1.41, 0.26, -0.3],
    [-0.15, -0.12, 1.65, 0.27, 0.12], [0.76, -0.08, 1.14, 0.24, -0.62],
    [-0.76, 0.14, 0.87, 0.24, 0.75], [0.12, 0.13, 1.19, 0.24, 0.28],
    [-0.37, 0.38, 1.08, 0.29, -0.48], [0.45, 0.41, 0.93, 0.27, 0.48],
    [0.03, 0.6, 0.71, 0.23, -0.2],
  ];
  for (const [dx, dz, h, width, angle] of blades) {
    const twist = rr(-0.8, 0.8), offset = rr(0, 0.5);
    for (let i = 0; i <= 12; i++) {
      const t = i / 12, a = angle + twist * t;
      const spread = 0.32 + 0.68 * t ** 1.45;
      const radius = width * 0.5 * (0.7 + 0.3 * Math.sin(Math.PI * t)) * Math.min(1, (1 - t) * 5);
      for (const side of [-1, 0, 1]) {
        const k = positions.length / 3;
        positions.push(dx * spread + side * radius * Math.cos(a), 0.72 + h * t,
          dz * spread + side * radius * Math.sin(a) + (1 - Math.abs(side)) * radius * 0.5);
        uv.push((side + 1) / 2, offset + h * t * 0.45);
        if (i && side > -1) indices.push(k - 4, k - 3, k, k - 4, k, k - 1);
      }
    }
  }
  const leaves = new THREE.BufferGeometry();
  leaves.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  leaves.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  leaves.setIndex(indices);
  // Separate normals on each side preserve the crease down the midrib.
  const folded = leaves.toNonIndexed();
  folded.computeVertexNormals();
  shade(folded, true);
  parent.add(new THREE.Mesh(folded, flat(0xffffff, { map: stripes, vertexColors: true, side: THREE.DoubleSide })));
}
