// Colour palettes for the whole scene, done in CSS so they cost no draw calls:
// the page's body carries data-palette, and index.html's styles filter the
// scene canvas, the CRT and the still with it ('noir': black and white, with
// grain and a vignette; 'gameboy': the classic handheld's four greens, through
// the #gb SVG filter).
// The name, the links and the standing console keep their own colours.
export const PALETTES = ['color', 'noir', 'gameboy'];

export function createPalette(el = document.body) {
  let current = 'color';
  return {
    get: () => current,
    // Returns the palette now showing; an unknown name changes nothing.
    set(name) {
      if (!PALETTES.includes(name)) return current;
      current = name;
      if (name === 'color') delete el.dataset.palette; else el.dataset.palette = name;
      return current;
    },
  };
}
