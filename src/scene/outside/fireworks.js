// Fireworks over the lakeside town: rockets rise from behind the houses with a
// spark trail, burst into peonies, rings and drooping gold willows in a few
// warm palettes, and the sparks fall, cool and fade. Each burst flashes a soft
// glow on the sky and lays a coloured, broken streak on the water.
//
// All particles live in one fixed pool drawn as a single THREE.Points of
// single-pixel sparks. Nothing is allocated per frame; while nothing is in the
// air the points are hidden and cost no draw call.
import { glow } from './sky.js';

const MAX = 1024;          // particles in the pool
const MAX_SHELLS = 5;      // rockets in the air (or bursting) at once
const QUEUE = 12;          // launches waiting their turn
const Z = -71.2;           // just behind the town's houses (z -70)
const BASE_Y = -4.4;       // launch height, hidden by the rooftops

// Kinds of particle.
const ROCKET = 0, TRAIL = 1, SPARK = 2, GLITTER = 3, EMBER = 4;

const PALETTES = [
  [[1.0, 0.78, 0.36]],                       // gold
  [[1.0, 0.44, 0.52], [1.0, 0.8, 0.5]],      // rose with a gold core
  [[1.0, 0.36, 0.2], [1.0, 0.64, 0.24]],     // red and amber
  [[1.0, 0.56, 0.84], [1.0, 0.94, 0.86]],    // pink and white
  [[0.82, 0.56, 1.0], [1.0, 0.76, 0.42]],    // violet and gold
  [[1.0, 0.62, 0.26]],                       // amber
];

export function buildFireworks(kit, parent, { water } = {}) {
  const { THREE, rand, rr } = kit;

  const pos = new Float32Array(MAX * 3), col = new Float32Array(MAX * 3), size = new Float32Array(MAX);
  const vel = new Float32Array(MAX * 3), base = new Float32Array(MAX * 3);
  const age = new Float32Array(MAX).fill(1), life = new Float32Array(MAX).fill(0);
  const kind = new Uint8Array(MAX), drag = new Float32Array(MAX), grav = new Float32Array(MAX), seed = new Float32Array(MAX);
  const owner = new Int8Array(MAX).fill(-1);
  let alive = 0, cursor = 0;

  const geo = new THREE.BufferGeometry();
  const aPos = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage);
  const aCol = new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage);
  const aSize = new THREE.BufferAttribute(size, 1).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', aPos); geo.setAttribute('color', aCol); geo.setAttribute('size', aSize);
  const points = new THREE.Points(geo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float size; attribute vec3 color; varying vec3 vC;
      void main(){ vC = color; gl_PointSize = size;
        gl_Position = size <= 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec3 vC; void main(){ gl_FragColor = vec4(vC, 1.0); }`,
  }));
  points.frustumCulled = false;
  points.visible = false;
  parent.add(points);

  // One soft flash on the sky, at the latest burst.
  const flash = glow(THREE, 0xffffff, 0, 3);
  flash.visible = false;
  parent.add(flash);
  const flashState = { t: 9, dur: 0.45, strength: 0 };

  function spawn(k, x, y, vx, vy, lf, r, g, b, own = -1) {
    // Find a free slot, starting where the last search ended.
    let i = -1;
    for (let n = 0; n < MAX; n++) {
      const j = (cursor + n) % MAX;
      if (age[j] >= life[j]) { i = j; break; }
    }
    if (i < 0) i = cursor;   // pool full: reuse the oldest-ish slot
    else alive++;
    cursor = (i + 1) % MAX;
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = Z + (k === TRAIL ? 0.05 : 0);
    vel[i * 3] = vx; vel[i * 3 + 1] = vy; vel[i * 3 + 2] = 0;
    base[i * 3] = r; base[i * 3 + 1] = g; base[i * 3 + 2] = b;
    age[i] = 0; life[i] = lf; kind[i] = k; seed[i] = rand(); owner[i] = own;
    drag[i] = k === TRAIL || k === EMBER ? 2.5 : 1.9; grav[i] = k === TRAIL ? -1.2 : 2.6;
    return i;
  }

  // Shells: a rocket on its way up, then its burst while the sparks live.
  const shells = Array.from({ length: MAX_SHELLS }, () => ({ live: false, burst: false, head: -1, t: 0, x: 0, y: 0, apex: 0, type: 0, pal: null, nextTrail: 0, slot: -1 }));
  const queue = new Float32Array(QUEUE).fill(-1);   // seconds until each waiting launch
  let range = [6, 40];

  function launch(sh) {
    sh.live = true; sh.burst = false; sh.t = 0;
    sh.x = rr(range[0], range[1]);
    sh.apex = rr(7, 12.5);
    sh.type = rand();
    sh.pal = PALETTES[Math.floor(rand() * PALETTES.length)];
    const vy = Math.sqrt(2 * 9 * (sh.apex - BASE_Y));
    sh.head = spawn(ROCKET, sh.x, BASE_Y, rr(-0.5, 0.5), vy, 9, 1, 0.86, 0.6, shells.indexOf(sh));
    grav[sh.head] = 9; drag[sh.head] = 0;
    sh.nextTrail = 0;
  }

  // Directions: points on a sphere seen flat (denser towards the middle), or a tilted ring.
  function burst(sh) {
    const hx = pos[sh.head * 3], hy = pos[sh.head * 3 + 1];
    life[sh.head] = 0; alive--;
    sh.burst = true; sh.t = 0; sh.x = hx; sh.y = hy;
    const [c0, c1 = c0] = sh.pal;
    const type = sh.type < 0.22 ? 'ring' : sh.type < 0.45 ? 'willow' : 'peony';
    const own = shells.indexOf(sh);
    if (type === 'ring') {
      const n = 40, tilt = rr(0.35, 0.75), rot = rr(0, Math.PI), sp = rr(8.5, 9.5);
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2, cx = Math.cos(a), cy = Math.sin(a) * tilt;
        const vx = cx * Math.cos(rot) - cy * Math.sin(rot), vy = cx * Math.sin(rot) + cy * Math.cos(rot);
        spawn(SPARK, hx, hy, vx * sp, vy * sp, rr(1.4, 1.8), ...c0, own);
      }
      for (let k = 0; k < 14; k++) { const a = rand() * 6.283, s = rr(0.5, 1.6); spawn(GLITTER, hx, hy, Math.cos(a) * s, Math.sin(a) * s, rr(1.0, 1.5), ...c1, own); }
      sh.dur = 1.8;
    } else if (type === 'willow') {
      const gold = [1.0, 0.72, 0.32];
      for (let k = 0; k < 64; k++) {
        const z = rr(-1, 1), a = rand() * 6.283, r = Math.sqrt(1 - z * z), sp = rr(6.0, 7.0);
        const i = spawn(GLITTER, hx, hy, Math.cos(a) * r * sp, Math.sin(a) * r * sp + 0.6, rr(2.4, 3.0), ...gold, own);
        drag[i] = 1.9; grav[i] = 3.2;
      }
      sh.dur = 3.0;
    } else {
      const n = 96, sp = rr(8.6, 10.2);
      for (let k = 0; k < n; k++) {
        const z = rr(-1, 1), a = rand() * 6.283, r = Math.sqrt(1 - z * z), s = sp * rr(0.92, 1.05);
        spawn(rand() < 0.15 ? GLITTER : SPARK, hx, hy, Math.cos(a) * r * s, Math.sin(a) * r * s, rr(1.5, 2.1), ...c0, own);
      }
      if (c1 !== c0) for (let k = 0; k < 28; k++) {
        const z = rr(-1, 1), a = rand() * 6.283, r = Math.sqrt(1 - z * z), s = sp * 0.45;
        spawn(SPARK, hx, hy, Math.cos(a) * r * s, Math.sin(a) * r * s, rr(1.1, 1.4), ...c1, own);
      }
      sh.dur = 2.1;
    }
    // Flash and a streak on the water.
    flashState.t = 0; flashState.strength = type === 'willow' ? 0.16 : 0.22;
    flash.material.uniforms.color.value.set(...(type === 'willow' ? [1, 0.72, 0.32] : c0));
    flash.position.set(hx, hy, Z - 0.3);
    flash.scale.set(13, 13, 1);
    sh.color = type === 'willow' ? [1, 0.72, 0.32] : c0;
    sh.slot = -1;
    if (water) {
      for (let s = 0; s < water.pos.length; s++) {
        if (!shells.some(o => o.live && o.slot === s)) { sh.slot = s; break; }
      }
      if (sh.slot >= 0) {
        water.pos[sh.slot].set(hx, -71.5, rr(26, 34), 0);
        water.col[sh.slot].set(...sh.color);
      }
    }
  }

  function update(t, dt) {
    if (!active()) return;
    dt = Math.min(dt, 0.05);
    // Waiting launches.
    for (let q = 0; q < QUEUE; q++) {
      if (queue[q] < 0) continue;
      queue[q] -= dt;
      if (queue[q] > 0) continue;
      const sh = shells.find(s => !s.live);
      if (sh) { queue[q] = -1; launch(sh); } else queue[q] = 0.2;
    }
    // Shells.
    for (const sh of shells) {
      if (!sh.live) continue;
      sh.t += dt;
      if (!sh.burst) {
        const i = sh.head;
        sh.nextTrail -= dt;
        if (sh.nextTrail <= 0) { sh.nextTrail = 0.035; spawn(TRAIL, pos[i * 3] + rr(-0.06, 0.06), pos[i * 3 + 1] - 0.1, rr(-0.2, 0.2), rr(-0.6, 0), rr(0.35, 0.6), 1, 0.7, 0.36); }
        if (vel[i * 3 + 1] < 1.6) burst(sh);
      } else {
        const k = sh.t / sh.dur;
        if (sh.slot >= 0) water.pos[sh.slot].w = k < 1 ? 0.75 * Math.pow(1 - k, 1.5) * Math.min(1, sh.t * 8) : 0;
        if (k >= 1) { sh.live = false; if (sh.slot >= 0) water.pos[sh.slot].w = 0; sh.slot = -1; }
      }
    }
    // Flash.
    flashState.t += dt;
    const f = Math.max(0, 1 - flashState.t / flashState.dur);
    flash.visible = f > 0;
    flash.material.uniforms.strength.value = flashState.strength * f * f;
    // Particles.
    let any = false;
    for (let i = 0; i < MAX; i++) {
      if (age[i] >= life[i]) { if (size[i] !== 0) size[i] = 0; continue; }
      any = true;
      age[i] += dt;
      if (age[i] >= life[i]) { size[i] = 0; alive--; continue; }
      const d = Math.exp(-drag[i] * dt);
      vel[i * 3] *= d; vel[i * 3 + 1] = vel[i * 3 + 1] * d - grav[i] * dt;
      pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt;
      const p = age[i] / life[i], k = kind[i];
      let br, r = base[i * 3], g = base[i * 3 + 1], b = base[i * 3 + 2], s = 1;
      if (k === ROCKET) { br = 0.95; s = 1; }
      else if (k === TRAIL || k === EMBER) { br = 0.55 * (1 - p) * (1 - p); g *= 1 - 0.4 * p; b *= 1 - 0.7 * p; }
      else {
        // White-hot at first, then the colour, cooling to a dull red as it fades.
        const hot = Math.max(0, 1 - age[i] / 0.14);
        r += (1 - r) * hot; g += (0.97 - g) * hot; b += (0.88 - b) * hot;
        const cool = Math.max(0, (p - 0.55) / 0.45);
        g *= 1 - 0.55 * cool; b *= 1 - 0.8 * cool;
        br = p < 0.55 ? 1 : 1 - cool * cool * 0.85;
        br *= 1 - 0.25 * p;
        if (age[i] < 0.12) s = 2;
        // Glitter crackles on and off as it dies.
        if (k === GLITTER && p > 0.35 && Math.sin(t * 40 + seed[i] * 60 + age[i] * 23) < 0.1) br *= 0.15;
        // Willow sparks shed a few embers that hang behind them.
        if (k === GLITTER && grav[i] > 3 && rand() < dt * 5) spawn(EMBER, pos[i * 3], pos[i * 3 + 1], 0, -0.3, 0.6, r, g * 0.9, b * 0.7);
      }
      size[i] = s;
      col[i * 3] = r * br; col[i * 3 + 1] = g * br; col[i * 3 + 2] = b * br;
    }
    points.visible = any;
    aPos.needsUpdate = aCol.needsUpdate = aSize.needsUpdate = true;
  }

  function active() {
    if (alive > 0 || flash.visible) return true;
    for (let q = 0; q < QUEUE; q++) if (queue[q] >= 0) return true;
    return shells.some(s => s.live);
  }

  // Launch n fireworks, staggered; returns how many were queued.
  function fire(n = 1) {
    n = Math.max(0, Math.min(QUEUE, Math.floor(Number(n) || 0)));
    let queued = 0, delay = 0;
    for (let q = 0; q < QUEUE && queued < n; q++) {
      if (queue[q] >= 0) continue;
      queue[q] = delay; queued++;
      delay += rr(0.35, 0.9);
    }
    return queued;
  }

  // The outside x range to launch from (what is visible through the window).
  function setRange(x0, x1) {
    if (x1 - x0 < 4) { const m = (x0 + x1) / 2; x0 = m - 2; x1 = m + 2; }
    range = [x0, x1];
  }

  return { update, fire, setRange, active, Z };
}
