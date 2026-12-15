// The brass desk lamp: weighted base, a two-bar articulated arm with joints, a
// domed shade with a glowing bulb, and a warm pool of light on the desk.
// It can be switched off and on (setOn): everything it lights fades over
// about 0.4 s, with a little flicker as the bulb comes back.
//
// Its light can change colour (setColour: amber, blue, green, red, purple, pink,
// white), and disco() cycles the colours for a while before going back. Each
// colour is a per-channel ratio to the amber it was painted with, applied to the
// light, the shade's inside, the bulb, the glows and (more gently) the room's fill
// and the unlit materials with lamplight painted in; at amber everything is as built.
import { DESK_Y } from '../layout.js';
import { batch } from './batch.js';

// calm(): true to keep the disco gentle (prefers-reduced-motion): slow steps that fade.
export function buildLamp(kit, parent, { calm = () => false } = {}) {
  const { THREE, toon, flat, canvasTex } = kit;
  const BRASS = 0xc8913c, LIGHTB = 0xe6b862, DARKB = 0x8e5e22, DEEPB = 0x6a4216;
  const b = batch();

  const LX = -0.05, LZ = -0.2, Y = DESK_Y;
  // Weighted base: stacked discs with a collar.
  b.cyl(0.3, 0.32, 0.06, 14, DARKB, LX, Y + 0.03, LZ);
  b.cyl(0.26, 0.29, 0.06, 14, BRASS, LX, Y + 0.09, LZ);
  b.cyl(0.2, 0.24, 0.05, 14, LIGHTB, LX, Y + 0.145, LZ);
  b.cyl(0.1, 0.12, 0.12, 8, BRASS, LX, Y + 0.23, LZ);
  const hub = [LX, Y + 0.3, LZ];

  // Lower arm: two parallel bars (articulated), joined by knobs at each end.
  const elbow = [LX - 0.12, Y + 1.18, LZ - 0.0];
  for (const dz of [-0.045, 0.045]) b.rod([hub[0], hub[1], hub[2] + dz], [elbow[0], elbow[1], elbow[2] + dz], 0.026, BRASS, 6);
  const knob = (p, r) => b.cyl(r, r, 0.16, 8, DARKB, p[0], p[1], p[2], Math.PI / 2, 0, 0);
  knob(hub, 0.07); knob(elbow, 0.075);
  b.cyl(0.035, 0.035, 0.2, 6, LIGHTB, hub[0], hub[1], hub[2], Math.PI / 2, 0, 0);
  // Upper arm to the head.
  const head = [LX + 0.36, Y + 1.78, LZ + 0.05];
  for (const dz of [-0.04, 0.04]) b.rod([elbow[0], elbow[1], elbow[2] + dz], [head[0], head[1], head[2] + dz], 0.024, BRASS, 6);
  knob(head, 0.065);
  b.sphere(0.05, 6, 4, LIGHTB, elbow[0], elbow[1], elbow[2] + 0.09);

  // The shade hangs from the head, opening down and to the right, tilted toward the viewer.
  const dir = new THREE.Vector3(0.24, -0.8, 0.58).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
  const shadeXf = new THREE.Matrix4().compose(new THREE.Vector3(head[0] + dir.x * 0.1, head[1] + dir.y * 0.1, head[2] + dir.z * 0.1), q, new THREE.Vector3(1, 1, 1));
  // Dome profile: from the crown (radius 0) out to the lip.
  const dome = [];
  for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI / 2; dome.push(new THREE.Vector2(0.001 + 0.5 * Math.sin(a), 0.34 * Math.cos(a) - 0.34)); }
  const lathe = flip => new THREE.LatheGeometry((flip ? dome.slice().reverse() : dome).map(p => p.clone()), 14);
  b.setParent(shadeXf);
  b.geo(lathe(true), BRASS, 0, 0.1, 0);
  b.cyl(0.52, 0.52, 0.04, 14, LIGHTB, 0, -0.25, 0, 0, 0, 0, true);                // rolled rim
  b.cyl(0.11, 0.14, 0.15, 8, DARKB, 0, 0.15, 0);                                     // neck cap
  b.setParent(null);
  const lampMesh = b.mesh(toon(0xffffff, { vertexColors: true }));
  parent.add(lampMesh);

  // The shade's inside, lit warm (a flat colour, seen through the opening).
  const inner = new THREE.Mesh(lathe(false), flat(0xffc878));
  inner.matrixAutoUpdate = false;
  inner.matrix.copy(shadeXf).multiply(new THREE.Matrix4().makeTranslation(0, 0.1, 0)).multiply(new THREE.Matrix4().makeScale(0.97, 0.97, 0.97));
  parent.add(inner);

  // Bulb and halo.
  const bulbPos = new THREE.Vector3(0, -0.21, 0).applyMatrix4(shadeXf);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.155, 8, 6), flat(0xfff4cf));
  bulb.position.copy(bulbPos); parent.add(bulb);
  const haloTex = canvasTex(32, 32, (g, w, h) => {
    [[16, 'rgba(255,105,40,0.055)'], [12, 'rgba(255,130,45,0.095)'], [8, 'rgba(255,155,70,0.14)']].forEach(([r, c]) => {
      g.fillStyle = c; g.beginPath(); g.arc(16, 16, r, 0, 7); g.fill();
    });
  });
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  halo.scale.set(1.65, 1.45, 1); halo.position.copy(bulbPos).add(new THREE.Vector3(0, 0, 0.62)); parent.add(halo);

  // Warm pool on the desk (banded, additive).
  const poolTex = canvasTex(64, 48, g => {
    [[30, 0.07], [26, 0.07], [21, 0.08], [16, 0.09], [10, 0.1]].forEach(([r, a]) => {
      g.fillStyle = `rgba(255,150,60,${a})`; g.beginPath(); g.ellipse(32, 24, r, r * 0.76, 0, 0, 7); g.fill();
    });
  });
  const poolMat = new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2.4), poolMat);
  pool.rotation.x = -Math.PI / 2; pool.position.set(LX + 0.33, DESK_Y + 0.004, LZ + 0.45); parent.add(pool);

  const light = new THREE.PointLight(0xffad60, 5.6, 8, 1.5);
  light.position.set(bulbPos.x, bulbPos.y - 0.16, bulbPos.z + 0.5);
  parent.add(light);

  // Colours, as ratios to amber in linear light (amber is 1, 1, 1).
  const AMBER = light.color.clone();
  const COLOURS = { amber: 0xffad60, blue: 0x5c8cff, green: 0x62e07a, red: 0xff4a3a, purple: 0xa874ff, pink: 0xff70c4, white: 0xfff0e0 };
  const RATIO = {};
  for (const [name, hexc] of Object.entries(COLOURS)) {
    const c = new THREE.Color(hexc);
    RATIO[name] = new THREE.Vector3(c.r / AMBER.r, c.g / AMBER.g, c.b / AMBER.b);
  }
  const DISCO = ['red', 'green', 'blue', 'pink', 'white', 'purple', 'green', 'red', 'blue', 'amber', 'pink', 'purple'];
  // ratio: the colour showing; it eases from `from` to RATIO[to] over `fade` seconds.
  const hue = { set: 'amber', to: 'amber', ratio: RATIO.amber.clone(), from: RATIO.amber.clone(), k: 1, fade: 0.3, disco: 0, step: 0, i: 0 };
  function goTo(name, fade) { hue.from.copy(hue.ratio); hue.to = name; hue.k = 0; hue.fade = fade; }
  // A colour by name: it stays until changed (any disco stops). Returns the name, or null if unknown.
  function setColour(name) {
    if (!(name in COLOURS)) return null;
    hue.set = name; hue.disco = 0;
    goTo(name, 0.35);
    return name;
  }
  // Cycle the colours for that long, then back to the set colour.
  function disco(seconds = 15) {
    hue.disco = seconds; hue.step = 0; hue.i = 0;
    if (!sw.on) setOn(true);
    return 'started';
  }
  function stepColour(dt) {
    if (hue.disco > 0) {
      hue.disco -= dt; hue.step -= dt;
      if (hue.disco <= 0) goTo(hue.set, 0.5);
      else if (hue.step <= 0) {
        const gentle = calm();
        hue.step = gentle ? 1.6 : 0.36;
        goTo(DISCO[hue.i++ % DISCO.length], gentle ? 0.8 : 0.06);
      }
    }
    if (hue.k < 1) {
      hue.k = Math.min(1, hue.k + dt / hue.fade);
      hue.ratio.lerpVectors(hue.from, RATIO[hue.to], hue.k);
    }
  }
  const r3 = new THREE.Vector3(), cast = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), lo = new THREE.Vector3(0.4, 0.4, 0.4), hi = new THREE.Vector3(1.6, 1.6, 1.6);
  const tmp = new THREE.Color(), tint = new THREE.Color();
  const tinted = (out, base, v, max = 1) => out.setRGB(Math.min(max, base.r * v.x), Math.min(max, base.g * v.y), Math.min(max, base.b * v.z));

  // On/off: `level` eases towards the target; switching on starts with a
  // brief stutter before it settles.
  const OFF = { bulb: new THREE.Color(0x4a3a2c), inner: new THREE.Color(0x3a2416), fill: 0.42, tint: new THREE.Color(0x8e88cc) };
  const ON = { bulb: bulb.material.color.clone(), inner: inner.material.color.clone(), fill: 0, tint: new THREE.Color() };
  // fill: the room's ambient light, which the lamp mostly provides; it dims
  // towards moonlight with the lamp off. baked: unlit materials whose colours
  // already include the lamp's light, so they darken with it.
  let fill = null, baked = [], bakedBase = [];
  function attach(opts) {
    fill = opts.fill || null; ON.fill = fill ? fill.intensity : 0; if (fill) ON.tint.copy(fill.color);
    baked = opts.baked || []; bakedBase = baked.map(m => m.color.clone());
  }
  const sw = { on: true, level: 1, age: 9, settled: true };
  function setOn(on) {
    if (on === sw.on) return sw.on;
    sw.on = on; sw.age = 0; sw.settled = false;
    return on;
  }
  function apply(t) {
    const L = sw.level, R = hue.ratio;
    const k = 1 + 0.03 * Math.sin(t * 1.3) + 0.015 * Math.sin(t * 9.1);
    light.intensity = 5.6 * k * L;
    tinted(light.color, AMBER, R, Infinity);
    halo.material.opacity = (0.9 + 0.1 * Math.sin(t * 1.3)) * L;
    poolMat.opacity = (0.9 + 0.1 * Math.sin(t * 1.3 + 1)) * L;
    halo.material.color.setRGB(R.x, R.y, R.z); poolMat.color.setRGB(R.x, R.y, R.z);
    halo.visible = pool.visible = L > 0.002;   // (the light stays, so shaders need no recompiling)
    r3.copy(one).lerp(R, 0.5);
    bulb.material.color.lerpColors(OFF.bulb, tinted(tmp, ON.bulb, r3), Math.min(1, L * 1.3));
    inner.material.color.lerpColors(OFF.inner, tinted(tmp, ON.inner, R), L);
    if (fill) {
      fill.intensity = ON.fill * (OFF.fill + (1 - OFF.fill) * L);
      fill.color.lerpColors(OFF.tint, tinted(tint, ON.tint, r3.copy(one).lerp(R, 0.3)), L);
    }
    // The painted-in lamplight: dims with the lamp, and takes on a little of its colour.
    cast.copy(one).lerp(R, 0.35).clamp(lo, hi).multiplyScalar(0.44 * L).addScalar(0.56);
    for (let i = 0; i < baked.length; i++) {
      const c = baked[i].color, b0 = bakedBase[i];
      c.setRGB(b0.r * cast.x, b0.g * cast.y, b0.b * cast.z);
    }
  }
  // A hard flicker as the page loads: each step holds the lamp off (0) or on (1)
  // for a fixed time, then it stays on.
  const flick = { steps: null, step: 0.3, t: 0 };
  function flicker(steps = [0, 1, 0, 1], step = 0.3) {
    flick.steps = steps; flick.step = step; flick.t = 0;
    sw.on = true; sw.settled = true; sw.level = steps[0];
  }
  function update(t, dt = 0) {
    if (flick.steps) {
      // Clamped: a slow (or oddly stamped) first frame shouldn't swallow or stall the flicker.
      flick.t += Number.isFinite(dt) ? Math.min(Math.max(dt, 0), 0.1) : 0;
      const i = Math.max(0, Math.floor(flick.t / flick.step));
      if (i >= flick.steps.length) { flick.steps = null; sw.level = 1; }
      else sw.level = flick.steps[i];
    } else if (!sw.settled) {
      sw.age += dt;
      const p = Math.min(1, sw.age / 0.4), e = p * p * (3 - 2 * p);
      if (sw.on) {
        // Two quick dips while the filament catches.
        const stutter = sw.age < 0.3 ? (sw.age % 0.12 < 0.05 ? 0.25 : 1) : 1;
        sw.level = e * stutter;
      } else sw.level = 1 - e;
      if (p >= 1) { sw.level = sw.on ? 1 : 0; sw.settled = true; }
    }
    stepColour(dt);
    apply(t);
  }
  return {
    update, light, setOn, attach, setColour, disco, flicker,
    isOn: () => sw.on,
    colour: () => hue.set,
    colours: Object.keys(COLOURS),
    discoOn: () => hue.disco > 0,
    // True while the lamp is fading or changing colour.
    busy: () => !!flick.steps || !sw.settled || hue.k < 1 || hue.disco > 0,
  };
}
