// The brass desk lamp: weighted base, a two-bar articulated arm with joints, a
// domed shade with a glowing bulb, and a warm pool of light on the desk.
// It can be switched off and on (setOn): everything it lights fades over
// about 0.4 s, with a little flicker as the bulb comes back.
import { DESK_Y } from '../layout.js';
import { batch } from './batch.js';

export function buildLamp(kit, parent) {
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
    const L = sw.level;
    const k = 1 + 0.03 * Math.sin(t * 1.3) + 0.015 * Math.sin(t * 9.1);
    light.intensity = 5.6 * k * L;
    halo.material.opacity = (0.9 + 0.1 * Math.sin(t * 1.3)) * L;
    poolMat.opacity = (0.9 + 0.1 * Math.sin(t * 1.3 + 1)) * L;
    halo.visible = pool.visible = L > 0.002;   // (the light stays, so shaders need no recompiling)
    bulb.material.color.lerpColors(OFF.bulb, ON.bulb, Math.min(1, L * 1.3));
    inner.material.color.lerpColors(OFF.inner, ON.inner, L);
    if (fill) { fill.intensity = ON.fill * (OFF.fill + (1 - OFF.fill) * L); fill.color.lerpColors(OFF.tint, ON.tint, L); }
    const b = 0.56 + 0.44 * L;
    for (let i = 0; i < baked.length; i++) baked[i].color.copy(bakedBase[i]).multiplyScalar(b);
  }
  function update(t, dt = 0) {
    if (!sw.settled) {
      sw.age += dt;
      const p = Math.min(1, sw.age / 0.4), e = p * p * (3 - 2 * p);
      if (sw.on) {
        // Two quick dips while the filament catches.
        const stutter = sw.age < 0.3 ? (sw.age % 0.12 < 0.05 ? 0.25 : 1) : 1;
        sw.level = e * stutter;
      } else sw.level = 1 - e;
      if (p >= 1) { sw.level = sw.on ? 1 : 0; sw.settled = true; }
    }
    apply(t);
  }
  return {
    update, light, setOn, attach,
    isOn: () => sw.on,
    // True while the lamp is fading.
    busy: () => !sw.settled,
  };
}
