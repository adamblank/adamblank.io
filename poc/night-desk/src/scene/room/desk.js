// The desk: top, front panel with drawers, and the end panel.
// Uses the wood textures made in room.js.
import { DESK_Y } from '../layout.js';

export function buildDesk(kit, parent, { wood }) {
  const { texMat, toon, box } = kit;
  box(parent, 10.2, 0.16, 1.9, texMat(wood.desk, 6, 1), -1.3, DESK_Y - 0.08, -0.02);
  box(parent, 10.2, 4, 0.1, texMat(wood.wall, 5, 2, 0x9a6a48), -1.3, DESK_Y - 2.15, 0.9);
  box(parent, 0.12, 4.2, 1.9, toon(0x6a3c22), 3.8, DESK_Y - 2.1, -0.02);
  const drawer = toon(0x7a4a2c), handle = toon(0xd2a050);
  for (const x of [-1.9, 0.2]) {
    box(parent, 1.4, 0.45, 0.06, drawer, x, DESK_Y - 0.55, 0.96);
    box(parent, 0.3, 0.05, 0.04, handle, x, DESK_Y - 0.5, 1.0);
  }
  return {};
}
