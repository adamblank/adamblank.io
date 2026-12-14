// The computer: a beige base unit, a CRT and a keyboard whose keys press down.
// The terminal text is drawn on a separate 2D canvas laid exactly over the 3D
// screen, so it stays crisp; this module positions it and feeds it keystrokes.
import { DESK_Y } from '../layout.js';
import { createTerminal } from './terminal.js';

export function buildComputer(kit, parent, { stage, typingInput, requestFrame, now }) {
  const { THREE, toon, flat, box } = kit;
  const beige = toon(0xd9cdb2), beigeDark = toon(0xb8aa8c);

  // Base unit, CRT and screen.
  const MON = { x: -2.6, z: -0.25 };
  box(parent, 1.7, 0.32, 1.2, beige, MON.x, DESK_Y + 0.16, MON.z);
  box(parent, 0.5, 0.05, 0.02, beigeDark, MON.x - 0.5, DESK_Y + 0.18, MON.z + 0.61);                       // drive slot
  box(parent, 0.06, 0.06, 0.02, toon(0x7ad06a, { emissive: 0x3a8a2a }), MON.x + 0.6, DESK_Y + 0.18, MON.z + 0.61); // power light
  box(parent, 1.62, 1.32, 1.1, beige, MON.x, DESK_Y + 0.32 + 0.66, MON.z - 0.05);
  box(parent, 1.36, 1.08, 0.35, beigeDark, MON.x, DESK_Y + 0.32 + 0.68, MON.z - 0.75);
  const SCREEN = { w: 1.3, h: 0.98, x: MON.x, y: DESK_Y + 0.32 + 0.68, z: MON.z + 0.51 };
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(SCREEN.w, SCREEN.h), flat(0x2a1a08));
  glass.position.set(SCREEN.x, SCREEN.y, SCREEN.z);
  parent.add(glass);
  const screenLight = new THREE.PointLight(0xffa040, 2.2, 4, 1.6);
  screenLight.position.set(SCREEN.x, SCREEN.y, SCREEN.z + 0.6);
  parent.add(screenLight);

  // Keyboard.
  const KB = { x: -2.55, z: 0.55 };
  box(parent, 1.55, 0.08, 0.55, beige, KB.x, DESK_Y + 0.04, KB.z);
  const keys = new Map();
  {
    const rows = ['1234567890-=', 'QWERTYUIOP[]', "ASDFGHJKL;'", 'ZXCVBNM,./'];
    const kg = new THREE.BoxGeometry(0.085, 0.05, 0.085);
    const keyMat = toon(0xeee5d0), keyDark = toon(0xa89a80);
    rows.forEach((row, r) => {
      [...row].forEach((ch, i) => {
        const m = new THREE.Mesh(kg, keyMat);
        m.position.set(KB.x - 0.66 + r * 0.04 + i * 0.105, DESK_Y + 0.105, KB.z - 0.19 + r * 0.1);
        parent.add(m); keys.set(ch, m);
      });
    });
    const wide = (key, w, x, r) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, 0.085), keyDark);
      m.position.set(x, DESK_Y + 0.105, KB.z - 0.19 + r * 0.1); parent.add(m); keys.set(key, m);
    };
    wide('Enter', 0.2, KB.x + 0.62, 2);
    wide('Backspace', 0.16, KB.x + 0.66, 0);
    wide('Shift', 0.22, KB.x - 0.62, 3);
    wide(' ', 0.6, KB.x - 0.05, 4);
    keys.forEach(m => { m.userData.y0 = m.position.y; m.userData.down = 0; });
  }

  // The terminal canvas, laid over the screen.
  const overlay = document.createElement('canvas');
  overlay.className = 'screen';
  overlay.setAttribute('aria-hidden', 'true');
  stage.appendChild(overlay);
  const term = createTerminal(overlay);
  let lastKey = -10, rect = null;

  function pressKey(name) {
    const m = keys.get(name.length === 1 ? name.toUpperCase() : name);
    if (m) m.userData.down = 0.14;
    const shift = keys.get('Shift');
    if (name.length === 1 && /[A-Z!@#$%^&*()_+{}|:"<>?~]/.test(name)) shift.userData.down = 0.14;
  }
  const typeChar = ch => { term.type(ch); pressKey(ch); lastKey = now(); requestFrame(); };
  const backspace = () => { term.backspace(); pressKey('Backspace'); requestFrame(); };
  const enter = () => { term.enter(); pressKey('Enter'); requestFrame(); };

  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target;
    if (t && t !== document.body && t !== typingInput && t.matches('a, button, input, textarea, select, [contenteditable]')) return;
    if (e.key === 'Backspace') { backspace(); e.preventDefault(); return; }
    if (e.key === 'Enter') { enter(); e.preventDefault(); return; }
    if (t === typingInput) return;            // printable keys arrive through beforeinput
    if (e.key.length === 1) { typeChar(e.key); if (e.key === ' ') e.preventDefault(); }
  });
  typingInput.addEventListener('beforeinput', e => {
    if (e.inputType === 'insertText' && e.data) [...e.data].forEach(typeChar);
    else if (e.inputType === 'deleteContentBackward') backspace();
    else if (e.inputType === 'insertLineBreak') enter();
    e.preventDefault();
  });
  // On touch screens, tapping the monitor brings up the keyboard.
  overlay.addEventListener('pointerdown', e => { e.preventDefault(); typingInput.focus({ preventScroll: true }); });

  // Lay the terminal canvas over the projected screen corners, snapped to the pixel grid.
  function place(camera, W, H, pixel) {
    const corners = [[-1, 1], [1, 1], [-1, -1]].map(([sx, sy]) => {
      const v = new THREE.Vector3(SCREEN.x + sx * SCREEN.w / 2 * 0.94, SCREEN.y + sy * SCREEN.h / 2 * 0.92, SCREEN.z + 0.01).project(camera);
      return [Math.round((v.x + 1) / 2 * W) * pixel, Math.round((1 - v.y) / 2 * H) * pixel];
    });
    const [tl, tr, bl] = corners;
    term.resize(Math.round(Math.hypot(tr[0] - tl[0], tr[1] - tl[1]) / pixel), Math.round(Math.hypot(bl[0] - tl[0], bl[1] - tl[1]) / pixel));
    const [SW, SH] = term.size();
    const a = (tr[0] - tl[0]) / SW, b = (tr[1] - tl[1]) / SW, c = (bl[0] - tl[0]) / SH, d = (bl[1] - tl[1]) / SH;
    overlay.style.width = SW + 'px'; overlay.style.height = SH + 'px';
    overlay.style.transform = `matrix(${a},${b},${c},${d},${tl[0]},${tl[1]})`;
    rect = { x: tl[0] / pixel, y: tl[1] / pixel, w: (tr[0] - tl[0]) / pixel, h: (bl[1] - tl[1]) / pixel };
  }

  function update(t, dt) {
    // Keys spring back up.
    keys.forEach(m => { if (m.userData.down > 0) m.userData.down -= dt; m.position.y = m.userData.y0 - (m.userData.down > 0 ? 0.03 : 0); });
    // The cursor blinks; it stays solid while typing.
    term.setCursor((t - lastKey) < 0.6 || Math.floor(t * 1.8) % 2 === 0);
  }

  return {
    update,
    place,
    draw: () => term.draw(),
    keysMoving: () => [...keys.values()].some(m => m.userData.down > 0),
    overlay,
    overlayRect: () => rect,
  };
}
