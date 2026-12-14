// The cabin itself: the window wall and its frame, the roof beam, the floor
// and the room's lighting. Also makes the wood textures the other
// interior parts share.
import { WIN, DESK_Y } from '../layout.js';

export function buildRoom(kit, parent) {
  const { THREE, planks, texMat, toon, box } = kit;

  const wood = {
    dark: planks('#4a2a1c', '#3a2016', '#5a3626', true),
    wall: planks('#5c3522', '#472818', '#6e4229', true),
    desk: planks('#8a5330', '#6e3f24', '#a2663c', false),
  };

  // Back wall with a wide window opening.
  {
    const wallMat = texMat(wood.wall, 6, 6);
    box(parent, 20, 14, 0.3, wallMat, WIN.x0 - 10, 3, WIN.z - 0.15);           // left of the window
    box(parent, 60, 6, 0.3, wallMat, 15, WIN.y1 + 3, WIN.z - 0.15);            // above
    box(parent, 60, 14, 0.3, wallMat, 15, WIN.y0 - 7, WIN.z - 0.15);           // below
    const frame = texMat(wood.dark, 1, 4, 0xc28a5c);
    const midY = (WIN.y0 + WIN.y1) / 2;
    box(parent, 0.4, WIN.y1 - WIN.y0 + 0.3, 0.9, frame, WIN.x0, midY, WIN.z);  // left jamb, deep so the angle shows it
    box(parent, 0.26, WIN.y1 - WIN.y0, 0.7, frame, WIN.mullionX, midY, WIN.z); // mullion
    box(parent, 60, 0.3, 0.5, frame, 27.6, WIN.y1, WIN.z);                     // head
    box(parent, 60, 0.16, 0.7, frame, 27.6, WIN.y0 - 0.02, WIN.z + 0.05);      // sill
    // A roof beam across the top-left corner.
    const beam = box(parent, 0.5, 9, 0.5, texMat(wood.dark, 1, 6, 0xb07a52), -3.6, 6.4, 0.2);
    beam.rotation.z = -1.05;
  }

  // Floor.
  box(parent, 40, 0.2, 12, texMat(wood.desk, 14, 4, 0x6a4a36), 4, DESK_Y - 4.25, 4.5);

  // Room light: a cool fill from the night outside. The lamp and the screen add warm light.
  parent.add(new THREE.HemisphereLight(0x6a5ab0, 0x2a1808, 1.1));
  const moonLight = new THREE.DirectionalLight(0x9c9cff, 0.9);
  moonLight.position.set(8, 6, -8);
  parent.add(moonLight);

  return { wood };
}
