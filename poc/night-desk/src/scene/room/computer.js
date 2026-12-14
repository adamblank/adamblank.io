// The computer: a beige base unit, a CRT with a thick bezel and a keyboard whose
// keys press down. The terminal text is drawn on a separate 2D canvas laid
// exactly over the 3D screen, so it stays crisp; this module positions it and
// feeds it keystrokes. Everything stays in front of the window jamb (z > -0.5).
import { DESK_Y } from '../layout.js';
import { createTerminal } from './terminal.js';
import { batch } from './batch.js';

export function buildComputer(kit, parent, { stage, typingInput, requestFrame, now }) {
  const { THREE, toon, flat } = kit;
  const vc = toon(0xffffff, { vertexColors: true });
  const BEIGE = 0xd9cdb2, LIGHT = 0xe8dec6, DARK = 0xb8aa8c, DEEP = 0x8e7f62;

  const MX = -1.3;                    // monitor centre x
  const BASE_H = 0.3, Y0 = DESK_Y + BASE_H;
  const b = batch();

  // Base unit: z -0.46 .. 0.34.
  b.box(1.6, BASE_H, 0.8, BEIGE, MX, DESK_Y + BASE_H / 2, -0.06);
  b.box(1.6, 0.03, 0.8, LIGHT, MX, DESK_Y + BASE_H - 0.015, -0.06);                 // lit top edge
  b.box(1.6, 0.04, 0.8, DARK, MX, DESK_Y + 0.02, -0.06);                            // plinth
  const FZ = 0.34;                                                                  // base front face
  b.box(0.62, 0.1, 0.02, DARK, MX - 0.4, DESK_Y + 0.17, FZ + 0.005);                // floppy bezel
  b.box(0.5, 0.035, 0.02, 0x2a2218, MX - 0.4, DESK_Y + 0.18, FZ + 0.015);           // slot
  b.box(0.07, 0.03, 0.02, DEEP, MX - 0.08, DESK_Y + 0.14, FZ + 0.015);              // eject button
  for (let i = 0; i < 4; i++) b.box(0.26, 0.012, 0.01, DEEP, MX + 0.42, DESK_Y + 0.1 + i * 0.045, FZ + 0.005); // vents

  // CRT: bezel z 0.16..0.30, body -0.14..0.16, rear -0.46..-0.14. Screen opening 1.3 x 0.98.
  const CY = Y0 + 0.7;                                                              // = 1.0, as the screen centre
  const bz = 0.23;
  b.box(0.21, 1.4, 0.14, BEIGE, MX - 0.755, CY, bz);                                // left border
  b.box(0.21, 1.4, 0.14, BEIGE, MX + 0.755, CY, bz);
  b.box(1.3, 0.21, 0.14, BEIGE, MX, CY + 0.595, bz);                                // top border
  b.box(1.3, 0.21, 0.14, BEIGE, MX, CY - 0.595, bz);
  b.box(1.72, 0.03, 0.02, LIGHT, MX, CY + 0.695, bz + 0.06);                        // lit top lip
  b.box(0.03, 1.38, 0.02, LIGHT, MX - 0.845, CY, bz + 0.06);                        // lit left lip
  b.box(0.03, 1.38, 0.02, DARK, MX + 0.845, CY, bz + 0.06);
  b.box(1.72, 0.03, 0.02, DARK, MX, CY - 0.695, bz + 0.06);
  // Inner step around the glass.
  b.box(1.34, 0.025, 0.03, DEEP, MX, CY + 0.502, bz + 0.065);
  b.box(1.34, 0.025, 0.03, DARK, MX, CY - 0.502, bz + 0.065);
  b.box(0.025, 0.98, 0.03, DEEP, MX - 0.662, CY, bz + 0.065);
  b.box(0.025, 0.98, 0.03, DARK, MX + 0.662, CY, bz + 0.065);
  // Badge and a tiny power button on the lower bezel.
  b.box(0.2, 0.05, 0.015, 0xb8923c, MX - 0.4, CY - 0.595, bz + 0.075);
  b.box(0.08, 0.04, 0.02, DEEP, MX + 0.55, CY - 0.595, bz + 0.075);
  // Deep tapered housing: 1.5 x 1.22 behind the bezel, narrowing to 0.92 x 0.76 at the back (z -0.9).
  b.box(1.64, 1.32, 0.03, LIGHT, MX, CY, 0.3 + 0.0);                                // chamfered front step
  b.frustum(1.6, 1.3, 1.3, 1.08, 0.16, -0.3, MX - 0.04, CY + 0.0, BEIGE, LIGHT, 0xc9bc9d, 0.04, 0.02);
  b.frustum(1.3, 1.08, 1.12, 0.92, -0.3, -0.9, MX - 0.04, CY + 0.02, 0xcdc0a2, 0xe9dfc6, 0xa99b7c, -0.22, 0.08);
  // Vent slots on the slanted left face.
  for (let i = 0; i < 9; i++) b.box(0.012, 0.028, 0.26, 0x6e6048, MX - 0.785, CY - 0.4 + i * 0.075, -0.03, 0, -0.33, 0);
  for (let i = 0; i < 6; i++) b.box(0.012, 0.024, 0.2, 0x6e6048, MX - 0.76, CY - 0.25 + i * 0.07, -0.6, 0, -0.2, 0);
  // Sticky note on the right border, with scribbles.
  b.box(0.17, 0.17, 0.01, 0xf2d36b, MX + 0.76, CY + 0.05, bz + 0.077, 0, 0, 0.1);
  b.box(0.1, 0.014, 0.012, 0x8a6a2a, MX + 0.76, CY + 0.09, bz + 0.084, 0, 0, 0.1);
  b.box(0.08, 0.014, 0.012, 0x8a6a2a, MX + 0.755, CY + 0.05, bz + 0.084, 0, 0, 0.1);
  b.box(0.1, 0.014, 0.012, 0x8a6a2a, MX + 0.76, CY + 0.01, bz + 0.084, 0, 0, 0.1);
  parent.add(b.mesh(vc));

  const SCREEN = { w: 1.3, h: 0.98, x: MX, y: CY, z: bz + 0.025 };
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(SCREEN.w, SCREEN.h), flat(0x1d1206));
  glass.position.set(SCREEN.x, SCREEN.y, SCREEN.z);
  parent.add(glass);
  const screenLight = new THREE.PointLight(0xffa040, 2.2, 4, 1.6);
  screenLight.position.set(SCREEN.x, SCREEN.y, SCREEN.z + 0.6);
  parent.add(screenLight);

  // LEDs: power (steady green) and disk activity (amber, blinks while typing).
  const ledMat = flat(0x6fd05f), diskMat = flat(0x3a2410);
  const led = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, 0.02), ledMat);
  led.position.set(MX + 0.68, DESK_Y + 0.22, FZ + 0.015);
  const disk = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, 0.02), diskMat);
  disk.position.set(MX + 0.68, DESK_Y + 0.15, FZ + 0.015);
  parent.add(led, disk);
  const DISK_ON = new THREE.Color(0xffb040), DISK_OFF = new THREE.Color(0x3a2410);

  // Keyboard: a slightly tilted wedge, with all keys in one instanced mesh.
  const kb = new THREE.Group();
  kb.position.set(-1.4, DESK_Y + 0.04, 0.62);
  kb.rotation.x = 0.1;
  parent.add(kb);
  const kbb = batch();
  kbb.box(1.66, 0.1, 0.62, 0xb9ab8e, 0, 0.05, 0);
  kbb.box(1.66, 0.04, 0.05, 0xa89a7e, 0, 0.115, -0.3);                              // raised back lip
  kbb.box(1.7, 0.03, 0.04, 0xcfc3a6, 0, 0.012, 0.3);                                // front edge
  kb.add(kbb.mesh(vc));

  const rows = ['1234567890-=', 'QWERTYUIOP[]', "ASDFGHJKL;'", 'ZXCVBNM,./'];
  const P = 0.112, KW = 0.092, KH = 0.05, ROWZ = r => -0.205 + r * 0.108;
  const defs = [];                                                                  // [name, x, z, width, colour]
  rows.forEach((row, r) => [...row].forEach((ch, i) => defs.push([ch, -0.72 + r * 0.035 + i * P, ROWZ(r), KW, 0xefe6d0])));
  defs.push(['Backspace', -0.72 + 12 * P + 0.05, ROWZ(0), 0.2, 0xc9bc9d]);
  defs.push(['Enter', -0.72 + 11 * P + 0.035 * 2 + 0.07, ROWZ(2), 0.24, 0xe3b27a]);
  defs.push(['Shift', -0.72 - 0.09, ROWZ(3), 0.2, 0xc9bc9d]);
  defs.push(['Shift2', -0.72 + 10 * P + 0.035 * 3 + 0.12, ROWZ(3), 0.24, 0xc9bc9d]);
  for (let i = 0; i < 3; i++) defs.push(['Mod' + i, -0.72 + i * 0.16 - 0.04, ROWZ(4), 0.14, 0xc9bc9d]);
  defs.push([' ', -0.05, ROWZ(4), 0.62, 0xefe6d0]);
  defs.push(['Mod9', 0.42, ROWZ(4), 0.14, 0xc9bc9d]);
  defs.push(['Mod10', 0.58, ROWZ(4), 0.14, 0xc9bc9d]);
  const keyMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, KH, KW), toon(0xffffff), defs.length);
  kb.add(keyMesh);
  const keyIndex = new Map(), keyDown = new Float32Array(defs.length);
  const m4 = new THREE.Matrix4(), tmpC = new THREE.Color();
  const KY = 0.1 + KH / 2;
  defs.forEach(([name, x, z, w, colour], i) => {
    keyIndex.set(name, i);
    keyMesh.setColorAt(i, tmpC.set(colour));
  });
  const setKey = i => {
    const [, x, z, w] = defs[i];
    m4.makeScale(w, 1, 1); m4.setPosition(x, KY - (keyDown[i] > 0 ? 0.028 : 0), z);
    keyMesh.setMatrixAt(i, m4);
  };
  defs.forEach((_, i) => setKey(i));
  keyMesh.instanceMatrix.needsUpdate = true;
  let pressed = 0;                                                                  // how many keys are currently down

  // The terminal canvas, laid over the screen.
  const overlay = document.createElement('canvas');
  overlay.className = 'screen';
  overlay.setAttribute('aria-hidden', 'true');
  stage.appendChild(overlay);
  const term = createTerminal(overlay);
  let lastKey = -10, rect = null, blink = 0;

  function press(i) {
    if (i === undefined) return;
    if (keyDown[i] <= 0) pressed++;
    keyDown[i] = 0.14; setKey(i); keyMesh.instanceMatrix.needsUpdate = true;
  }
  function pressKey(name) {
    press(keyIndex.get(name.length === 1 ? name.toUpperCase() : name));
    if (name.length === 1 && /[A-Z!@#$%^&*()_+{}|:"<>?~]/.test(name)) press(keyIndex.get('Shift'));
    blink = 0.12;
  }
  const typeChar = ch => { term.type(ch); pressKey(ch); lastKey = now(); requestFrame(); };
  const backspace = () => { term.backspace(); pressKey('Backspace'); lastKey = now(); requestFrame(); };
  const enter = () => { term.enter(); pressKey('Enter'); lastKey = now(); requestFrame(); };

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
  overlay.addEventListener('pointerdown', e => { e.preventDefault(); term.wake(); typingInput.focus({ preventScroll: true }); requestFrame(); });

  // Lay the terminal canvas over the projected screen corners, snapped to the pixel grid.
  function place(camera, W, H, pixel) {
    const corners = [[-1, 1], [1, 1], [-1, -1]].map(([sx, sy]) => {
      const v = new THREE.Vector3(SCREEN.x + sx * SCREEN.w / 2 * 0.94, SCREEN.y + sy * SCREEN.h / 2 * 0.92, SCREEN.z + 0.01).project(camera);
      return [Math.round((v.x + 1) / 2 * W) * pixel, Math.round((1 - v.y) / 2 * H) * pixel];
    });
    const [tl, tr, bl] = corners;
    term.resize(Math.round(Math.hypot(tr[0] - tl[0], tr[1] - tl[1]) / pixel), Math.round(Math.hypot(bl[0] - tl[0], bl[1] - tl[1]) / pixel));
    const [SW, SH] = term.size();
    const a = (tr[0] - tl[0]) / SW, bb = (tr[1] - tl[1]) / SW, c = (bl[0] - tl[0]) / SH, d = (bl[1] - tl[1]) / SH;
    overlay.style.width = SW + 'px'; overlay.style.height = SH + 'px';
    overlay.style.transform = `matrix(${a},${bb},${c},${d},${tl[0]},${tl[1]})`;
    rect = { x: tl[0] / pixel, y: tl[1] / pixel, w: (tr[0] - tl[0]) / pixel, h: (bl[1] - tl[1]) / pixel };
  }

  function update(t, dt) {
    // Keys spring back up.
    if (pressed > 0) {
      for (let i = 0; i < keyDown.length; i++) {
        if (keyDown[i] > 0) { keyDown[i] -= dt; if (keyDown[i] <= 0) { pressed--; setKey(i); } }
      }
      keyMesh.instanceMatrix.needsUpdate = true;
    }
    // The cursor blinks; it stays solid while typing. The terminal also owns the screensaver.
    term.setCursor((t - lastKey) < 0.6 || Math.floor(t * 1.8) % 2 === 0);
    term.tick(t, lastKey);
    // A very slight CRT flicker and the disk light.
    screenLight.intensity = 2.2 + 0.08 * Math.sin(t * 23) + 0.06 * Math.sin(t * 7.3);
    blink = Math.max(0, blink - dt);
    diskMat.color.copy(blink > 0 && Math.floor(t * 30) % 2 === 0 ? DISK_ON : DISK_OFF);
  }

  return {
    update,
    place,
    draw: () => term.draw(),
    keysMoving: () => pressed > 0 || blink > 0 || term.animating(),
    overlay,
    overlayRect: () => rect,
  };
}
