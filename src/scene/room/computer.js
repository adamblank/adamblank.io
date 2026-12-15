// The computer: a late-90s beige desktop. A base unit, a CRT with a chamfered bezel
// shell and a deep tapered back, and a low wedge keyboard whose keys are drawn into a
// small texture (a key is only a render pixel or two tall, so boxes would just alias).
// The OS's screen is drawn on a separate 2D canvas laid exactly over the 3D glass,
// so it stays crisp; this module positions it and feeds the OS keystrokes. Everything
// stays in front of the window jamb (z > -0.5 where x < -2.15).
import { DESK_Y } from '../layout.js';
import { createRenderer } from './terminal.js';
import { batch } from './batch.js';

export function buildComputer(kit, parent, { stage, typingInput, liveRegion, requestFrame, now, os, seat }) {
  const { THREE, toon, flat, canvasTex } = kit;
  const vc = toon(0xffffff, { vertexColors: true });
  const BEIGE = 0xd9cdb2, LIGHT = 0xebe2cb, SIDE = 0xc4b696, DARK = 0xa99b7c, DEEP = 0x7d6e54, SLOT = 0x3a2e20;
  // Colour a solid by face direction: front beige, top lit, left (towards the camera) a step
  // darker, right and underside in shadow.
  const shade = (front = BEIGE, top = LIGHT, left = SIDE, other = DARK) => (x, y, z) =>
    y > 0.35 ? top : y < -0.35 ? other : x < -0.35 ? left : x > 0.35 ? other : z > 0 ? front : other;

  // A solid from a side profile ([z, y] points), extruded across x.
  function prism(pts, w) {
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(-z, y))), { depth: w, bevelEnabled: false });
    g.rotateY(Math.PI / 2); g.translate(-w / 2, 0, 0);
    return g;
  }
  // A tapered box between two axis-aligned rectangles ({x0, x1, y0, y1, z}), front and back.
  function taper(f, k) {
    const g = new THREE.BoxGeometry(1, 1, 1), P = g.attributes.position;
    for (let i = 0; i < P.count; i++) {
      const e = P.getZ(i) > 0 ? f : k;
      P.setXYZ(i, P.getX(i) < 0 ? e.x0 : e.x1, P.getY(i) < 0 ? e.y0 : e.y1, e.z);
    }
    g.computeVertexNormals();
    return g;
  }
  // A rectangle outline as a path, optionally with clipped corners.
  function outline(path, w, h, r = 0) {
    path.moveTo(-w / 2 + r, -h / 2); path.lineTo(w / 2 - r, -h / 2); path.lineTo(w / 2, -h / 2 + r);
    path.lineTo(w / 2, h / 2 - r); path.lineTo(w / 2 - r, h / 2); path.lineTo(-w / 2 + r, h / 2);
    path.lineTo(-w / 2, h / 2 - r); path.lineTo(-w / 2, -h / 2 + r); path.closePath();
    return path;
  }

  const MX = -1.3;                                  // monitor centre x
  const BASE_H = 0.3, Y0 = DESK_Y + BASE_H;         // the base unit's top
  const b = batch();

  // ---- Base unit: x -2.1..-0.5, z -0.46..0.34, with a chamfered top front edge.
  const FZ = 0.34, BZ = -0.46;
  b.geo(prism([[FZ, 0.03], [FZ, BASE_H - 0.03], [FZ - 0.03, BASE_H], [BZ, BASE_H], [BZ, 0.03]], 1.6), shade(), MX);
  b.geo(prism([[FZ - 0.02, 0], [FZ - 0.02, 0.03], [BZ + 0.02, 0.03], [BZ + 0.02, 0]], 1.56), shade(DEEP, DEEP, DEEP, DEEP), MX); // recessed plinth
  // Drive bays on the left: a 5.25" bay above a 3.5" floppy, each a flat panel with a dark slot.
  const BX = MX - 0.38;
  b.box(0.62, 0.07, 0.01, SIDE, BX, 0.235, FZ + 0.005);
  b.box(0.5, 0.016, 0.01, SLOT, BX - 0.03, 0.235, FZ + 0.01);
  b.box(0.05, 0.03, 0.01, DARK, BX + 0.26, 0.235, FZ + 0.012);
  b.box(0.62, 0.07, 0.01, SIDE, BX, 0.15, FZ + 0.005);
  b.box(0.3, 0.016, 0.01, SLOT, BX - 0.13, 0.155, FZ + 0.01);
  b.box(0.05, 0.022, 0.01, DARK, BX + 0.1, 0.145, FZ + 0.012);
  // Power button on the right, with the LEDs beside it (separate meshes, below).
  b.box(0.12, 0.08, 0.02, DARK, MX + 0.58, 0.19, FZ + 0.01);
  b.box(0.1, 0.06, 0.012, LIGHT, MX + 0.58, 0.19, FZ + 0.022);

  // ---- CRT. The bezel is a shell with chamfered outer and inner edges; the glass sits in the
  // recess; behind it a tapered housing that never pokes out past the bezel.
  const CY = Y0 + 0.7;                              // screen centre (= 1.0)
  const BW = 1.72, BH = 1.4, OW = 1.3, OH = 0.98;   // bezel outline, glass opening
  const ZF = 0.3, ZB = 0.17, CH = 0.03;             // bezel front and back, chamfer
  const shell = outline(new THREE.Shape(), BW - 2 * CH, BH - 2 * CH, 0.05);
  shell.holes.push(outline(new THREE.Path(), OW + 2 * CH, OH + 2 * CH, 0.02));
  const bezel = new THREE.ExtrudeGeometry(shell, { depth: ZF - ZB - 2 * CH, bevelEnabled: true, bevelThickness: CH, bevelSize: CH, bevelSegments: 1, curveSegments: 1 });
  b.geo(bezel, shade(), MX, CY, ZB + CH);
  // Housing: a frustum from just inside the bezel back to z -0.86, flat-bottomed on a swivel foot.
  const HF = { x0: MX - 0.83, x1: MX + 0.83, y0: CY - 0.65, y1: CY + 0.67, z: ZB + 0.01 };
  const HB = { x0: MX - 0.72, x1: MX + 0.72, y0: CY - 0.62, y1: CY + 0.53, z: -0.86 };
  b.geo(taper(HF, HB), shade(BEIGE, 0xe0d6bd, 0xbcae8e, DARK));
  b.geo(taper({ x0: MX - 0.48, x1: MX + 0.48, y0: CY - 0.52, y1: CY + 0.3, z: -0.84 }, { x0: MX - 0.4, x1: MX + 0.4, y0: CY - 0.48, y1: CY + 0.22, z: -0.94 }), shade(DARK, SIDE, DARK, DEEP)); // back cap
  b.box(1.0, 0.05, 0.7, DARK, MX, Y0 + 0.025, -0.2);                                // swivel foot
  // Vent slots on the left side: vertical, so they stay crisp single-pixel lines on screen.
  const sideX = z => HF.x0 + (HB.x0 - HF.x0) * (HF.z - z) / (HF.z - HB.z);
  const ry = Math.atan2(HF.x0 - HB.x0, HF.z - HB.z);
  // The side is foreshortened to ~8 render pixels, so one pixel is ~0.14 in z: three slots, two pixels apart.
  for (let i = 0; i < 3; i++) {
    const z = -0.1 - i * 0.28;
    b.box(0.01, 0.34, 0.11, SLOT, sideX(z) + 0.002, CY - 0.02, z, 0, ry, 0);
  }
  // Badge and power button on the lower bezel.
  const LY = CY - OH / 2 - (BH - OH) / 4;           // middle of the lower border
  b.box(0.14, 0.03, 0.01, 0xa08452, MX - 0.52, LY, ZF + 0.004);
  b.box(0.07, 0.05, 0.016, DARK, MX + 0.6, LY, ZF + 0.008);

  // The glass sits just behind the narrowest part of the opening.
  const SCREEN = { w: OW, h: OH, x: MX, y: CY, z: ZB + 0.018 };
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(OW + 0.04, OH + 0.04), flat(0x1d1206));
  glass.position.set(SCREEN.x, SCREEN.y, SCREEN.z);
  parent.add(glass);
  const screenLight = new THREE.PointLight(0xffa040, 2.2, 4, 1.6);
  screenLight.position.set(SCREEN.x, SCREEN.y, ZF + 0.6);
  parent.add(screenLight);

  // LEDs: power (steady green, on the base and the CRT) and disk activity (amber, blinks while typing).
  const lb = batch();
  lb.box(0.05, 0.025, 0.01, 0x6fd05f, MX + 0.42, 0.22, FZ + 0.006);
  lb.box(0.025, 0.025, 0.01, 0x6fd05f, MX + 0.5, LY, ZF + 0.006);
  parent.add(lb.mesh(flat(0xffffff, { vertexColors: true })));
  const diskMat = flat(0x3a2410);
  const disk = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.025, 0.01), diskMat);
  disk.position.set(MX + 0.42, 0.16, FZ + 0.006);
  parent.add(disk);
  const DISK_ON = new THREE.Color(0xffb040), DISK_OFF = new THREE.Color(0x3a2410);

  // ---- Keyboard: a low wedge, its case in the merged body, its keys a texture on the top.
  const KX = -1.35, KW = 1.5, KZ0 = 0.42, KZ1 = 0.9, KHB = 0.095, KHF = 0.045;
  const kbCase = 0xc8bb9c;
  b.geo(prism([[KZ1, 0], [KZ1, KHF], [KZ0, KHB], [KZ0, 0]], KW), shade(DARK, kbCase, SIDE, DEEP), KX);
  parent.add(b.mesh(vc));

  // Key layout in key units (15 per row), back row first.
  const L = (s, u = 1) => [...s].map(c => [c, u]);
  const ROWS = [
    [...L('`1234567890-='), ['Backspace', 2]],
    [['Tab', 1.5], ...L('QWERTYUIOP[]'), ['\\', 1.5]],
    [['Caps', 1.75], ...L("ASDFGHJKL;'"), ['Enter', 2.25]],
    [['Shift', 2.25], ...L('ZXCVBNM,./'), ['Shift2', 2.75]],
    [['Ctrl', 1.5], ['Alt', 1.5], [' ', 7], ['Alt2', 1.5], ['Menu', 1.5], ['Ctrl2', 2]],
  ];
  const TW = 96, TH = 12, U = 6, X0 = 3, Y1 = 1;   // texture size, texels per key unit, margins
  const keys = [], keyIndex = new Map();
  ROWS.forEach((row, r) => {
    let u = 0;
    for (const [name, w] of row) {
      const x0 = Math.round(X0 + u * U), x1 = Math.round(X0 + (u + w) * U) - 1;
      keyIndex.set(name, keys.length);
      keys.push({ x: x0, w: x1 - x0, y: Y1 + r * 2, mod: name.length > 1 || w > 1 });
      u += w;
    }
  });
  const kbTex = canvasTex(TW, TH, () => {});
  kbTex.wrapS = kbTex.wrapT = THREE.ClampToEdgeWrapping;
  const kg = kbTex.image.getContext('2d');
  const keyDown = new Float32Array(keys.length);
  const hex = n => '#' + n.toString(16).padStart(6, '0');
  function drawKey(i) {
    const k = keys[i], down = keyDown[i] > 0;
    kg.fillStyle = down ? '#8e7f62' : k.mod ? '#ddd2b8' : '#f2ead6'; kg.fillRect(k.x, k.y, k.w, 1);   // cap top
    kg.fillStyle = down ? '#54463a' : k.mod ? '#a99b7c' : '#bfb193'; kg.fillRect(k.x, k.y + 1, k.w, 1); // cap front
  }
  kg.fillStyle = hex(kbCase); kg.fillRect(0, 0, TW, TH);
  kg.fillStyle = '#7d6e54'; kg.fillRect(X0 - 1, Y1 - 0, 15 * U + 1, 10);           // the well the keys sit in
  keys.forEach((_, i) => drawKey(i));
  kbTex.needsUpdate = true;
  const kLen = Math.hypot(KZ1 - KZ0, KHB - KHF);
  const kbTop = new THREE.Mesh(new THREE.PlaneGeometry(KW - 0.02, kLen), toon(0xffffff, { map: kbTex }));
  kbTop.rotation.x = -Math.PI / 2 + Math.atan2(KHB - KHF, KZ1 - KZ0);
  kbTop.position.set(KX, DESK_Y + (KHB + KHF) / 2 + 0.003, (KZ0 + KZ1) / 2);
  parent.add(kbTop);
  // Shifted characters press the key they live on, plus Shift.
  const SHIFTED = { '~': '`', '!': '1', '@': '2', '#': '3', '$': '4', '%': '5', '^': '6', '&': '7', '*': '8', '(': '9', ')': '0', _: '-', '+': '=', '{': '[', '}': ']', '|': '\\', ':': ';', '"': "'", '<': ',', '>': '.', '?': '/' };
  let pressed = 0;                                  // how many keys are currently down

  // The OS's screen: a canvas laid over the glass, drawn by the renderer.
  const overlay = document.createElement('canvas');
  overlay.className = 'screen';
  overlay.setAttribute('aria-hidden', 'true');
  stage.appendChild(overlay);
  const crt = createRenderer(overlay);
  let lastKey = -10, rect = null, monitor = null, blink = 0, texel = 1, mode = 'saver', offK = 0;

  // The standing console: the same OS in a small readable panel, so the visitor can
  // run scene commands without sitting down (and see the window while they play out).
  // Standing, the OS's grid is the console's; the tiny CRT shows the corner it can fit.
  const consoleEl = document.createElement('canvas');
  consoleEl.className = 'console'; consoleEl.id = 'console';
  consoleEl.setAttribute('aria-hidden', 'true');
  stage.appendChild(consoleEl);
  const con = createRenderer(consoleEl);
  const termBtn = document.getElementById('term');
  let crtGrid = { cols: 16, rows: 8 }, conGrid = null, conOpen = false, conKey = '';
  const CON_ROWS = 9;
  function applyGrid() {
    const g = !seat.seated() && conGrid ? conGrid : crtGrid;
    os.resize(g.cols, g.rows);
  }
  // Size the console to the viewport, in screen texels of the scene's pixel size.
  function sizeConsole(pixel) {
    const sw = stage.clientWidth, sh = stage.clientHeight, portrait = sw / sh <= 0.8;
    const cssW = portrait ? Math.min(sw - 20, 560) : Math.min(sw * 0.44, 620);
    const key = cssW + 'x' + pixel;
    if (key === conKey) return;
    conKey = key;
    conGrid = con.resize(Math.floor((cssW - 6) / pixel), CON_ROWS * 10 + 6, true);
    const [w, h] = con.size();
    consoleEl.style.width = w * pixel + 'px'; consoleEl.style.height = h * pixel + 'px';
    applyGrid();
  }
  function showConsole(on) {
    on = on && !seat.seated();
    if (on === conOpen) return;
    conOpen = on;
    consoleEl.classList.toggle('open', on);
    termBtn?.setAttribute('aria-expanded', String(on));
    if (on) { os.wake(); applyGrid(); requestFrame(); }
  }
  // `look` while standing: the console steps aside so the view is clear; any key brings it back.
  let peekTimer = 0;
  function peek(seconds) {
    if (seat.seated() || !conOpen) return;
    showConsole(false);
    clearTimeout(peekTimer);
    peekTimer = setTimeout(() => { if (mode === 'text') showConsole(true); }, seconds * 1000);
  }
  termBtn?.addEventListener('click', () => {
    if (seat.seated()) seat.stand();
    const open = !conOpen;
    showConsole(open);
    if (open) typingInput.focus({ preventScroll: true });
    else typingInput.blur();
  });
  consoleEl.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); typingInput.focus({ preventScroll: true }); });

  function press(i) {
    if (i === undefined) return;
    if (keyDown[i] <= 0) pressed++;
    keyDown[i] = 0.14; drawKey(i); kbTex.needsUpdate = true;
  }
  function pressKey(name, ctrl) {
    const base = name.length === 1 ? (SHIFTED[name] || name.toUpperCase()) : name;
    press(keyIndex.get(base));
    if (name.length === 1 && /[A-Z!@#$%^&*()_+{}|:"<>?~]/.test(name)) press(keyIndex.get('Shift'));
    if (ctrl) press(keyIndex.get('Ctrl'));
    blink = 0.12;
  }
  // One key press for the OS (src/os/README.md); returns whether the OS used it.
  function send(ev) {
    clearTimeout(peekTimer);
    if (!seat.seated()) showConsole(true);
    os.wake();
    const used = os.key({ key: ev.key, ctrl: !!ev.ctrl, alt: !!ev.alt, shift: !!ev.shift, meta: !!ev.meta });
    pressKey(ev.key, ev.ctrl); lastKey = now(); requestFrame();
    return used;
  }

  // Keys. Standing, the tiny screen takes printable keys, Backspace and Enter, and leaves
  // Tab and the arrows to the page. Seated, the OS also gets the navigation keys, Escape
  // (which stands up when the OS has no use for it) and Ctrl+C / Ctrl+L.
  const SEATED_KEYS = new Set(['Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown', 'Home', 'End']);
  document.addEventListener('keydown', e => {
    const t = e.target;
    if (t && t !== document.body && t !== typingInput && t.matches('a, button, input, textarea, select, [contenteditable]')) return;
    if (e.isComposing) return;
    const ev = { key: e.key, ctrl: e.ctrlKey, alt: e.altKey, shift: e.shiftKey, meta: e.metaKey };
    if (seat.seated()) {
      seat.unglance();
      if (e.metaKey || e.altKey) return;
      if (e.ctrlKey) { if (/^[cl]$/i.test(e.key)) { e.preventDefault(); send(ev); } return; }
      if (e.key === 'Escape') { e.preventDefault(); if (!send(ev)) seat.stand(); return; }
      if (SEATED_KEYS.has(e.key)) { e.preventDefault(); send(ev); return; }
    } else if (conOpen) {
      // Standing with the console open: it gets the editing keys too; Escape closes it.
      if (e.metaKey || e.altKey) return;
      if (e.ctrlKey) { if (/^[cl]$/i.test(e.key)) { e.preventDefault(); send(ev); } return; }
      if (e.key === 'Escape') { e.preventDefault(); if (!os.key({ key: 'Escape' })) { showConsole(false); typingInput.blur(); } requestFrame(); return; }
      if (SEATED_KEYS.has(e.key)) { e.preventDefault(); send(ev); return; }
    } else if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Backspace' || e.key === 'Enter') { e.preventDefault(); send(ev); return; }
    if (t === typingInput) return;            // printable keys arrive through beforeinput
    if (e.key.length === 1) { send(ev); if (e.key === ' ') e.preventDefault(); }
  });
  // The hidden input: soft keyboards and input methods.
  typingInput.addEventListener('beforeinput', e => {
    if (e.inputType === 'insertText' && e.data) [...e.data].forEach(key => send({ key }));
    else if (e.inputType === 'deleteContentBackward') send({ key: 'Backspace' });
    else if (e.inputType === 'insertLineBreak') send({ key: 'Enter' });
    e.preventDefault();
  });

  // Pointer: clicking or tapping the monitor sits down (and brings up a soft keyboard);
  // clicking anywhere else in the room stands up. Seated, a swipe on the screen is an arrow key.
  const inMonitor = e => monitor && e.clientX >= monitor.x0 && e.clientX <= monitor.x1 && e.clientY >= monitor.y0 && e.clientY <= monitor.y1;
  let swipe = null;
  stage.addEventListener('pointerdown', e => {
    const onScreen = e.target === overlay, hit = onScreen || inMonitor(e);
    if (seat.seated() && !hit) { seat.stand(); return; }
    if (!hit) return;
    e.preventDefault();
    os.wake();
    typingInput.focus({ preventScroll: true });
    if (!seat.seated()) seat.sit(); else seat.unglance();
    swipe = onScreen && e.pointerType !== 'mouse' ? { x: e.clientX, y: e.clientY, id: e.pointerId } : null;
    requestFrame();
  });
  overlay.addEventListener('pointerup', e => {
    if (!swipe || swipe.id !== e.pointerId || !seat.seated()) return;
    const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y;
    swipe = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    send({ key: Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'ArrowRight' : 'ArrowLeft') : (dy > 0 ? 'ArrowDown' : 'ArrowUp') });
  });

  // Seated, the last few lines of output are mirrored for screen readers, at most about once a second.
  let liveNext = '', liveTimer = 0;
  function announce(fr) {
    if (!liveRegion || !(seat.seated() || conOpen) || fr.mode !== 'text') return;
    liveNext = fr.lines.filter((l, i) => i !== fr.cursor?.y && l.trim()).slice(-3).map(l => l.trim()).join('\n');
    if (!liveTimer) liveTimer = setTimeout(() => { liveTimer = 0; if (liveRegion.textContent !== liveNext) liveRegion.textContent = liveNext; }, 900);
  }

  const project = (camera, W, H, pixel, x, y, z) => {
    const v = new THREE.Vector3(x, y, z).project(camera);
    return [Math.round((v.x + 1) / 2 * W) * pixel, Math.round((1 - v.y) / 2 * H) * pixel];
  };
  // Lay the screen canvas over the projected glass, snapped to the pixel grid. `tex` is the
  // size of a screen texel in CSS pixels: given when the camera is at rest, it sizes the canvas
  // (and so the OS's text grid); left out while the camera moves, the canvas just scales.
  function place(camera, W, H, pixel, tex) {
    const [tl, tr, bl] = [[-1, 1], [1, 1], [-1, -1]].map(([sx, sy]) =>
      project(camera, W, H, pixel, SCREEN.x + sx * SCREEN.w / 2 * 0.94, SCREEN.y + sy * SCREEN.h / 2 * 0.92, SCREEN.z + 0.01));
    if (tex) {
      crtGrid = crt.resize(Math.round(Math.hypot(tr[0] - tl[0], tr[1] - tl[1]) / tex), Math.round(Math.hypot(bl[0] - tl[0], bl[1] - tl[1]) / tex));
      texel = tex;
      sizeConsole(pixel);
      if (seat.seated()) showConsole(false);
      applyGrid();
    }
    const [SW, SH] = crt.size();
    let a = (tr[0] - tl[0]) / SW, bb = (tr[1] - tl[1]) / SW, c = (bl[0] - tl[0]) / SH, d = (bl[1] - tl[1]) / SH;
    if (tex && Math.abs(bb) < 1e-6 && Math.abs(c) < 1e-6) { a = d = tex; }    // square on: whole texels
    overlay.style.width = SW + 'px'; overlay.style.height = SH + 'px';
    overlay.style.transform = `matrix(${a},${bb},${c},${d},${tl[0]},${tl[1]})`;
    // A big screen shrunk into the room view (glancing out of the window, standing up) is smoothed, not aliased.
    overlay.style.imageRendering = Math.hypot(a, bb) < texel * 0.9 ? 'auto' : '';
    rect = { x: tl[0] / pixel, y: tl[1] / pixel, w: SW * a / pixel, h: SH * d / pixel };
    // The whole monitor front, for clicks.
    const pts = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sy]) => project(camera, W, H, pixel, MX + sx * BW / 2, CY + sy * BH / 2, ZF));
    const sr = stage.getBoundingClientRect();
    monitor = { x0: sr.left + Math.min(...pts.map(p => p[0])), x1: sr.left + Math.max(...pts.map(p => p[0])), y0: sr.top + Math.min(...pts.map(p => p[1])), y1: sr.top + Math.max(...pts.map(p => p[1])) };
  }

  function update(t, dt) {
    // Keys spring back up.
    if (pressed > 0) {
      for (let i = 0; i < keyDown.length; i++) {
        if (keyDown[i] > 0) { keyDown[i] -= dt; if (keyDown[i] <= 0) { pressed--; drawKey(i); kbTex.needsUpdate = true; } }
      }
    }
    // The OS owns the cursor blink and the screensaver.
    os.tick(t);
    // A very slight CRT flicker and the disk light.
    screenLight.intensity = (2.2 + 0.08 * Math.sin(t * 23) + 0.06 * Math.sin(t * 7.3)) * (1 - 0.9 * offK);
    blink = Math.max(0, blink - dt);
    diskMat.color.copy(blink > 0 && Math.floor(t * 30) % 2 === 0 ? DISK_ON : DISK_OFF);
  }
  // Redraw the screen only when the OS's frame changed (or the screensaver moves on).
  function draw() {
    const t = now();
    if (!os.dirty && !crt.needsDraw(t) && !(conOpen && con.needsDraw(t))) return;
    const fr = os.frame();
    if (fr.mode === 'saver' && mode !== 'saver') {   // dozing off sends the visitor back to the room
      if (seat.seated()) seat.stand();
      showConsole(false);
    }
    mode = fr.mode;
    offK = fr.mode === 'off' ? fr.off ?? 1 : 0;   // switched off: the screen's glow on the room goes too
    crt.draw(fr, t);
    if (conOpen) con.draw(fr, t);
    announce(fr);
  }

  return {
    update,
    place,
    draw,
    keysMoving: () => pressed > 0 || blink > 0 || os.animating,
    overlay,
    consoleEl,
    peek,
    overlayRect: () => rect,
    focus: new THREE.Vector3(SCREEN.x, SCREEN.y, SCREEN.z),
  };
}
