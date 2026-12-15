// Woven into the floor texture before the furniture shadows. Draw one quarter
// in whole stitches and reflect it about the centre of the 248 x 132 rug.
export function paintRug(g, cx, cy) {
  const navy = '#22213f', blue = '#39436a', red = '#862f37', wine = '#541d30';
  const flax = '#bd906c', gold = '#b46939', sage = '#475348', rose = '#a94138';
  g.save();
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    g.setTransform(sx, 0, 0, sy, cx, cy);
    const rect = (x, y, w, h, color) => {
      g.fillStyle = color;
      g.fillRect(x, y, w, h);
    };
    function diamond(x, y, rx, ry, color) {
      for (let i = -ry; i <= ry; i++) {
        const r = Math.round(rx * (1 - Math.abs(i) / ry));
        rect(x - r, y + i, 2 * r + 1, 1, color);
      }
    }
    function flower(x, y, petals, centre) {
      rect(x - 2, y - 5, 5, 11, petals);
      rect(x - 5, y - 2, 11, 5, petals);
      diamond(x, y, 3, 3, navy);
      diamond(x, y, 2, 2, centre);
    }

    // Red guard band with alternating rosettes, narrow bindings and fringe.
    for (const [inset, color] of [[0, wine], [1, flax], [3, wine], [4, red],
      [16, wine], [17, flax], [19, blue], [21, navy]]) {
      rect(0, 0, 124 - inset, 66 - inset, color);
    }
    for (let y = 0; y < 65; y += 8) rect(124, y, 6, 5, '#a27860');
    for (let i = 0; i <= 6; i++) {
      const petals = i % 2 ? blue : '#9d5945';
      flower(9 + i * 17, 56, petals, flax);
      if (i < 3) flower(114, 8 + i * 16, petals, flax);
      if (i < 6) diamond(17 + i * 17, 56, 3, 2, gold);
    }

    // Curling stems and tulips between the medallion and the corner sprays.
    for (let x = 9; x <= 93; x++) {
      const y = Math.round(31 + 6 * Math.cos((x - 9) * Math.PI / 21));
      rect(x, y, 2, 2, '#926651');
    }
    for (const x of [20, 62, 85]) {
      diamond(x, 31, 8, 5, sage);
      flower(x, 31, x === 62 ? gold : red, flax);
    }
    diamond(96, 39, 6, 5, blue);
    diamond(96, 39, 3, 3, gold);
    diamond(69, 11, 15, 9, '#643c40');
    diamond(69, 11, 11, 7, wine);
    flower(69, 11, '#96503d', gold);
    flower(94, 12, blue, flax);
    diamond(48, 13, 6, 4, blue);
    diamond(48, 13, 3, 2, flax);

    // Scalloped red centre with pointed ends and a nested floral star.
    for (const [inset, color] of [[0, flax], [2, red], [10, wine], [12, navy],
      [17, gold], [19, rose], [22, blue], [26, flax]]) {
      for (let y = 0; y < 34 - inset; y++) {
        const t = y / (34 - inset);
        const width = (40 - inset) * (1 - t * 0.8 + 0.12 * Math.cos(4 * Math.PI * t));
        rect(0, y, Math.round(width), 1, color);
      }
    }
    diamond(34, 4, 5, 3, gold);
    rect(0, 0, 5, 4, wine);
  }
  g.restore();

  // At the low camera angle a screen pixel spans roughly three to four rows
  // of stitches. Average along that axis once, leaving the columns, floorboards
  // and nearest-neighbour pixel scaling sharp.
  const x = cx - 130, y = cy - 66;
  const rug = g.getImageData(x, y - 2, 260, 136);
  const pixels = rug.data, row = rug.width * 4;
  const source = pixels.slice();
  for (let i = 2 * row; i < pixels.length - 2 * row; i++) {
    pixels[i] = (source[i - 2 * row] + 2 * source[i - row] + 2 * source[i]
      + 2 * source[i + row] + source[i + 2 * row]) / 8;
  }
  g.putImageData(rug, x, y - 2);
}
