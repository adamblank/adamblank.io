// The cabin itself: log walls, the window and its frame, the roof beams, the
// wainscot under the window, the floor and the room's lighting. Also makes the
// wood textures the other interior parts share.
import { WIN, FLOOR_Y } from '../layout.js';

export function buildRoom(kit, parent) {
  const { THREE, rand, rr, canvasTex, planks, texMat, toon, flat, box } = kit;

  // A log wall: four horizontal logs per tile, each lit on top, dark at the
  // joint, with grain streaks, the odd knot and a few end-cracks.
  const log = canvasTex(32, 32, (g, w, h) => {
    const tones = ['#a8693a', '#9c5f34', '#b4733f', '#a2653a'];
    for (let r = 0; r < 4; r++) {
      const y0 = r * 8;
      g.fillStyle = tones[r]; g.fillRect(0, y0, w, 8);
      g.fillStyle = '#d99a58'; g.fillRect(0, y0, w, 1);                 // lit top edge
      g.fillStyle = '#c08046'; g.fillRect(0, y0 + 1, w, 1);
      g.fillStyle = '#7a4424'; g.fillRect(0, y0 + 6, w, 1);              // shadow under the curve
      g.fillStyle = '#4a2410'; g.fillRect(0, y0 + 7, w, 1);              // joint
      for (let i = 0; i < 7; i++) {                                      // grain streaks
        const x = Math.floor(rand() * w), y = y0 + 2 + Math.floor(rand() * 4), l = 3 + Math.floor(rand() * 7);
        g.fillStyle = rand() < 0.5 ? '#8a5430' : '#c28a52'; g.fillRect(x, y, l, 1);
      }
      if (rand() < 0.6) {                                                // knot
        const x = 4 + Math.floor(rand() * 24);
        g.fillStyle = '#6a3a1c'; g.fillRect(x, y0 + 3, 2, 2);
        
      }
    }
  });
  const wood = {
    dark: planks('#4a2a1c', '#3a2016', '#5a3626', true),
    wall: planks('#5c3522', '#472818', '#6e4229', true),
    desk: planks('#8a5330', '#6e3f24', '#a2663c', false),
    log,
    light: planks('#a2643a', '#80482a', '#c0804c', true),
  };

  // Walls. Logs left of the window, vertical wainscot planks below it.
  const logMat = texMat(log, 5, 9, 0xffe0b8);
  box(parent, 20, 18, 0.3, logMat, WIN.x0 - 10, 5, WIN.z - 0.15);
  box(parent, 60, 6, 0.3, logMat, 15, WIN.y1 + 3, WIN.z - 0.15);
  const calm = canvasTex(16, 16, (g, w, h) => {
    g.fillStyle = '#8a5242'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#5a3228'; g.fillRect(0, 0, 1, h); g.fillRect(8, 0, 1, h);
    g.fillStyle = '#a06250'; g.fillRect(1, 0, 1, h); g.fillRect(9, 0, 1, h);
  });
  // Continue the vertical boards past the left jamb behind the desk opening.
  const wainscot = texMat(calm, 46, 1, 0x8fb5e0);
  box(parent, 46, 14, 0.3, wainscot, WIN.x0 - 1 + 23, WIN.y0 - 7, WIN.z - 0.13);

  // Window frame: thick, warm and deep, with trim boards on the room side.
  const frame = texMat(wood.light, 1, 5, 0xf0b080);
  const trim = texMat(wood.light, 1, 5, 0xffc890);
  // The jamb and centre post rest directly on the sill.
  const sillY = WIN.y0 + 0.12, headY = WIN.y1 - 0.25;
  const H = headY - sillY, midY = sillY + H / 2;
  box(parent, 0.5, H, 0.9, frame, WIN.x0 - 0.05, midY, WIN.z);
  box(parent, 0.3, H, 0.1, trim, WIN.x0 - 0.45, midY, WIN.z + 0.5);
  box(parent, 0.26, H, 0.8, frame, WIN.mullionX, midY, WIN.z);
  box(parent, 0.36, H, 0.1, trim, WIN.mullionX, midY, WIN.z + 0.45);

  // Horizontal grain follows the head, projecting sill and recessed apron.
  const width = WIN.x1 - WIN.x0 + 0.6, centre = WIN.x1 - width / 2;
  // Short grain marks keep the ledge a single board, without plank seams.
  const grain = canvasTex(64, 16, (g, w, h) => {
    g.fillStyle = '#945534'; g.fillRect(0, 0, w, h);
    for (const [x, y, length] of [[4, 2, 15], [32, 3, 8], [44, 6, 18], [8, 9, 7], [19, 10, 20], [37, 13, 11]]) {
      g.fillStyle = y % 2 ? '#a46241' : '#844a30';
      g.fillRect(x, y, length, 1);
    }
  });
  const sill = texMat(grain, width / 2, 1, 0xffe4c6);
  sill.emissive.setHex(0x100d20);
  const apron = toon(0x693824);
  box(parent, width, 0.5, 0.9, sill, centre, WIN.y1, WIN.z);
  box(parent, width, 0.17, 1.12, sill, centre, sillY - 0.085, WIN.z + 0.05);
  box(parent, width, 0.31, 0.24, apron, centre, sillY - 0.325, WIN.z + 0.12);

  // Roof beams across the top left: a main beam, two rafters coming forward
  // and a diagonal brace down to the window jamb.
  const beamMat = texMat(wood.light, 1, 8, 0xe0a070);
  const beamMatH = texMat(wood.light, 8, 1, 0xe0a070);
  const beam = box(parent, 8.6, 0.6, 0.7, beamMatH, -6.7, 6.15, 0.1);          // main beam
  beam.rotation.set(0, 0, 0);
  const brace = box(parent, 0.4, 3.9, 0.5, beamMat, -4.02, 6.65, -0.1);        // diagonal brace
  brace.rotation.z = -0.78;
  box(parent, 0.5, 0.5, 0.5, beamMat, -9.0, 4.6, -0.5);                          // post stub on the far left
  box(parent, 8.6, 0.06, 0.72, flat(0xa87040), -6.7, 5.86, 0.1);                 // lit lower edge

  // Skirting board at the foot of the wall.
  box(parent, 40, 0.27, 0.1, apron, 4, FLOOR_Y + 0.135, WIN.z + 0.05);

  // Room light: warm sky-fill from the lamp-lit ceiling, a cool moon rim from the window.
  parent.add(new THREE.HemisphereLight(0xb2a1d0, 0x502438, 1.38));
  const moonLight = new THREE.DirectionalLight(0x8c8cff, 0.8);
  moonLight.position.set(8, 6, -8);
  parent.add(moonLight);

  // Dust motes drifting in the lamplight: one Points draw call, a few dozen specks.
  const N = 16, mp = new Float32Array(N * 3), seed = [];
  for (let i = 0; i < N; i++) seed.push([rr(-0.6, 0.2), rr(0.2, 1.6), rr(-0.3, 0.5), rand() * 6.28, rr(0.03, 0.09)]);
  const mg = new THREE.BufferGeometry();
  mg.setAttribute('position', new THREE.BufferAttribute(mp, 3).setUsage(THREE.DynamicDrawUsage));
  const motes = new THREE.Points(mg, new THREE.PointsMaterial({ color: 0xffd9a0, size: 2, sizeAttenuation: false, transparent: true, opacity: 0.4, depthWrite: false }));
  motes.frustumCulled = false;
  parent.add(motes);
  function update(t) {
    for (let i = 0; i < N; i++) {
      const [x, y, z, ph, v] = seed[i], rise = (t * v + ph) % 2.6;
      mp[i * 3] = x + Math.sin(t * 0.3 + ph) * 0.12; mp[i * 3 + 1] = 0.3 + ((y + rise) % 1.6); mp[i * 3 + 2] = z + Math.cos(t * 0.25 + ph) * 0.2;
    }
    mg.attributes.position.needsUpdate = true;
  }
  update(0);

  return { wood, update };
}
