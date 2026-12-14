// The chair in the front-left corner, with a knitted blanket over its back.
export function buildChair(kit, parent) {
  const { canvasTex, texMat, toon, box } = kit;

  const knit = canvasTex(16, 16, (g) => {
    g.fillStyle = '#7a2238'; g.fillRect(0, 0, 16, 16);
    g.fillStyle = '#e9d6c0';
    for (let x = 0; x < 16; x += 2) { g.fillRect(x, 3 + (x % 4 ? 1 : 0), 1, 1); g.fillRect(x, 11 - (x % 4 ? 1 : 0), 1, 1); }
    g.fillRect(0, 7, 16, 1);
  });
  box(parent, 1.8, 1.6, 0.25, toon(0x4a2a1c), -4.4, 0.0, 1.8).rotation.y = 0.5;
  box(parent, 1.6, 1.3, 0.3, texMat(knit, 3, 3), -4.3, 0.2, 2.0).rotation.set(0.12, 0.5, 0.06);
  return {};
}
