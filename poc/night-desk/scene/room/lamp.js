// The brass desk lamp, leaning over the keyboard, and its warm light.
import { DESK_Y } from '../layout.js';

export function buildLamp(kit, parent) {
  const { THREE, toon, flat, rod } = kit;
  const brass = toon(0xc8913c), brassDark = toon(0x9a6424);

  const LX = -1.0, LZ = -0.3;
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.36, 0.1, 10), brass);
  base.position.set(LX, DESK_Y + 0.05, LZ); parent.add(base);
  const elbow = [LX + 0.25, DESK_Y + 1.2, LZ - 0.05], head = [LX - 0.55, DESK_Y + 1.75, LZ + 0.05];
  rod(parent, [LX, DESK_Y + 0.08, LZ], elbow, 0.04, brassDark);
  rod(parent, elbow, head, 0.04, brassDark);
  const joint = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 4), brass);
  joint.position.set(...elbow); parent.add(joint);

  // The shade hangs from the head and opens down and to the left.
  const shade = new THREE.Group();
  shade.position.set(...head);
  shade.rotation.z = 0.75;
  parent.add(shade);
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.4, 0.5, 10, 1, true), toon(0xd39a3e, { side: THREE.DoubleSide }));
  cone.position.y = -0.3; shade.add(cone);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), flat(0xfff4cf));
  bulb.position.y = -0.48; shade.add(bulb);

  const light = new THREE.PointLight(0xffb15a, 4.5, 8, 1.5);
  light.position.set(head[0] - 0.4, head[1] - 0.6, head[2] + 0.5);
  parent.add(light);
  return {};
}
