// Switching the CRT off (shutdown, poweroff, halt, reboot): the picture
// collapses to a bright line, the line to a dot, the dot fades, and the glass
// stays dark a moment before the machine boots again. The frame's mode is
// 'off' with `off` going 0 → 1 over the collapse (see README.md); the renderer
// draws the effect from the last picture it showed.

export const COLLAPSE = 0.9;   // seconds from picture to dark

export function createPower({ dark = 3, onDone } = {}) {
  let api, start = null, now = 0, done = false;

  function finish() {
    if (done) return;
    done = true;
    api.quit();
    onDone?.();
  }

  const power = {
    name: 'power',
    mode: 'off',
    animating: true,
    busy: true,
    get off() { return start === null ? 0 : Math.min(1, (now - start) / COLLAPSE); },
    start(a) { api = a; },
    // Once it's dark, any key is the power button.
    key() { if (power.off >= 1) finish(); return true; },
    tick(t) {
      if (done) return;
      if (start === null || t < start) start = t;
      now = t;
      if (t - start >= COLLAPSE + dark) { finish(); return; }
      if (t - start <= COLLAPSE + 0.1) api.invalidate();
    },
    render() { return null; },
  };
  return power;
}
