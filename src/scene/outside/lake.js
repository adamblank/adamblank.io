// The lake, the small town on its far shore, and the life on and around it:
// windows that are lit (and now and then go dark), chimney smoke, a rowing
// boat with a lantern, and reflections that shimmer in broken streaks.
// The town's lights can be switched off and on (setTown); they go out and come
// back house by house in a quick ripple along the shore. The water also carries
// a few coloured streaks for fireworks (fireworkLights, set by fireworks.js).
// setSignal forces every window lit or dark at once, for morse code (morse.js).
// setParty turns the windows festive: colours stepping house by house, rippling
// along the shore, and the reflections follow.
import { TPU, hex, mix, profile, wander, canvasLayer, layerMesh } from './paint.js';
import { glow } from './sky.js';

const LAKE_Y = -5.2, SHORE_Z = -72;
const RIPPLE = 1.1;   // seconds for the switch to sweep along the shore
const FW = 4;         // firework reflections the water can carry at once

export function buildLake(kit, parent) {
  const { THREE, rand, rr } = kit;

  // ---- Town: houses painted on one layer along the far shore.
  const townZ = -70;
  const L = canvasLayer({ x0: -2, x1: 46, yBase: -6, yTop: 2 });
  const lights = [];   // windows: [x, y, z, phase]
  {
    const wall = [hex(0x3a3058), hex(0x44345e), hex(0x343460)], wallLit = hex(0x5e4a74), roof = [hex(0x1e1a3a), hex(0x2a1c38), hex(0x301e34)];
    const roofRim = hex(0x6a5a8a), win = hex(0xc26942);
    // The shore: a low bank rising gently in a cove, with dips where the water
    // runs back to the far shore. Houses stand on it, a few up the slope.
    const shore = profile([[-2, -4.2], [4, -4.8], [8, -5.4], [10, -4.9], [13, -4.55], [16, -4.45], [18.5, -4.8], [21, -5.4], [23, -5.1],
      [26, -4.7], [29, -4.5], [32, -4.8], [34, -5.5], [36.5, -4.8], [39, -4.6], [42, -5], [46, -4.9]]);
    const shoreN = wander(rand, [[1.6, 0.18], [0.6, 0.07]]);
    const groundAt = x => shore(x) + shoreN(x);
    const land = hex(0x16203c), landLit = hex(0x26305a), reed = hex(0x2a3050);
    for (let x = 0; x < L.W; x++) {
      const g = L.py(groundAt(L.wx(x)));
      for (let y = Math.ceil(g); y < L.H; y++) L.set(x, y, y - g < 1 ? landLit : land);
      // Reeds in the shallows here and there.
      if (rand() < 0.12 && groundAt(L.wx(x)) < -4.6) for (let y = 0; y < 2 + (rand() * 3 | 0); y++) L.set(x, L.py(LAKE_Y) - y, reed);
    }
    // Houses: [x (outside units), width px, wall height px]. Clustered in two hamlets
    // and a few strays up the slope.
    const houses = [];
    const cluster = (cx, n, spread, lift) => { for (let i = 0; i < n; i++) houses.push({ x: cx + (rand() + rand() - 1) * spread, w: Math.round(rr(7, 13)), h: Math.round(rr(5, 9)), lift: Math.round(rr(0, lift)) }); };
    cluster(5, 3, 3, 3); cluster(14.5, 7, 3.5, 4); cluster(27.5, 6, 3, 4); cluster(38.5, 3, 2, 3);
    houses.push({ x: 31.5, w: 8, h: 6, lift: 7 }, { x: 11, w: 7, h: 5, lift: 5 });
    houses.push({ x: 20, w: 5, h: 12, lift: 2, tower: true });
    for (const hs of houses) hs.yb = Math.round(L.py(groundAt(hs.x)) + 1 - hs.lift);
    houses.sort((a, b) => a.yb - b.yb);
    for (const hs of houses) {
      const x0 = Math.round(L.px(hs.x) - hs.w / 2), yb = hs.yb, yw = yb - hs.h;
      const wc = wall[Math.floor(rand() * wall.length)], rc = roof[Math.floor(rand() * roof.length)];
      for (let x = 0; x < hs.w; x++) for (let y = yw; y < yb; y++) L.set(x0 + x, y, x === hs.w - 1 ? wallLit : wc);
      // Ground under houses up the slope.
      for (let x = -2; x < hs.w + 2; x++) for (let y = yb; y < L.py(groundAt(L.wx(x0 + x))); y++) if (!L.alpha(x0 + x, y)) L.set(x0 + x, y, land);
      // Pitched roof (a steep spire on the tower).
      const rh = hs.tower ? 9 : Math.ceil(hs.w / 2) - 1;
      for (let r = 0; r <= rh; r++) {
        const half = Math.round((r / rh) * (hs.w / 2 + (hs.tower ? 0 : 1)));
        for (let dx = -half; dx <= half; dx++) L.set(x0 + hs.w / 2 + dx - 0.5, yw - rh + r - 1, Math.abs(dx) === half && dx > 0 ? roofRim : r === 0 ? roofRim : rc);
      }
      if (!hs.tower && rand() < 0.45) { const cx = x0 + Math.floor(hs.w * 0.7); L.set(cx, yw - rh, rc); L.set(cx, yw - rh - 1, rc); hs.chimney = [cx, yw - rh - 2]; }
      // Windows: dim panes in the texture, bright points drawn over them.
      for (let wx = x0 + 1 + Math.floor(rand() * 2); wx < x0 + hs.w - 1; wx += 3) {
        for (let wy = yw + 1; wy < yb - 1; wy += 3) {
          if (rand() < 0.3) continue;
          L.set(wx, wy, win);
          if (rand() < 0.85) lights.push([L.wx(wx), L.wy(wy), townZ + 0.2, rand() * 100]);
        }
      }
      // A door now and then.
      if (rand() < 0.4) { L.set(x0 + 1, yb - 1, win); L.set(x0 + 1, yb - 2, win); }
      hs.px0 = x0;
    }
    // A little jetty and a lamp post at its end.
    const jy = Math.round(L.py(LAKE_Y + 0.2));
    for (let x = L.px(20.5); x < L.px(24.5); x++) L.set(x, jy, hex(0x3a2c3a));
    for (let y = jy - 4; y < jy; y++) L.set(L.px(24.5), y, hex(0x2a2030));
    lights.push([L.wx(L.px(24.5)), L.wy(jy - 5), townZ + 0.2, -1]);
    houses.chimneys = houses.filter(h => h.chimney).map(h => [L.wx(h.chimney[0]), L.wy(h.chimney[1])]);
    var townMesh = layerMesh(THREE, parent, L, townZ);
    var paneColor = win;
    buildLake.chimneys = houses.chimneys;
  }
  const chimneys = buildLake.chimneys;

  // Window lights: bright pixels; each is lit most of the time, some flicker
  // warmly like firelight, and now and then one goes dark for a while.
  // townAge counts seconds since the town was last switched (from dt, so the
  // ripple also plays while the scene is paused). Each house's turn comes by
  // its place along the shore, with a little jitter.
  const lightState = `
    uniform float townAge, townOn, signal, partyAge, partyOn, partyT;
    float h(float n){ return fract(sin(n) * 43758.5453); }
    float sweepDelay(float x){ return 0.05 + clamp((x + 2.0) / 48.0, 0.0, 1.0) * ${RIPPLE.toFixed(2)} + 0.12 * h(floor(x * 0.6) + 3.0); }
    bool partying(float x){ return (partyAge >= sweepDelay(x)) == (partyOn > 0.5); }
    // Party colours: red, green, gold, blue, pink, in steps that run along the shore
    // (about one house per step), each block changing twice a second.
    vec3 partyC(float x){
      float i = mod(floor(partyT * 2.0 - floor(x / 1.6)), 5.0);
      return i < 1.0 ? vec3(1.0, 0.24, 0.2) : i < 2.0 ? vec3(0.3, 0.95, 0.38) : i < 3.0 ? vec3(1.0, 0.78, 0.22)
        : i < 4.0 ? vec3(0.32, 0.56, 1.0) : vec3(1.0, 0.36, 0.8);
    }
    bool isOff(float phase){
      if (signal >= 0.0) return false;
      float slot = floor((time + phase * 7.0) / 23.0);
      return phase >= 0.0 && h(slot + phase * 13.0) >= 0.86;
    }
    bool townDark(float x, float phase){
      if (phase < 0.0) return false;
      if (signal >= 0.0) return signal < 0.5;
      return (townAge >= sweepDelay(x)) != (townOn > 0.5);
    }`;
  // signal: -1 normal; 0 or 1 forces every window dark or lit (morse.js blinks it).
  // partyAge/partyOn: the festive colours sweep in and out like the switch; partyT is their clock.
  const shared = { time: { value: 0 }, townAge: { value: 1e4 }, townOn: { value: 1 }, signal: { value: -1 },
    partyAge: { value: 1e4 }, partyOn: { value: 0 }, partyT: { value: 0 } };
  const town = { on: true, age: 1e4 };
  // The painted panes (and doors) darken with their lights.
  {
    const win = new THREE.Color().setRGB(...paneColor.map(v => v / 255), THREE.SRGBColorSpace);
    const dark = new THREE.Color(0x2a2446);
    const v = c => `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`;
    const ox = townMesh.position.x;
    townMesh.material.onBeforeCompile = sh => {
      sh.uniforms.townAge = shared.townAge; sh.uniforms.townOn = shared.townOn; sh.uniforms.time = shared.time;
      for (const k of ['signal', 'partyAge', 'partyOn', 'partyT']) sh.uniforms[k] = shared[k];
      sh.vertexShader = 'varying float vTX;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vTX = position.x + ${ox.toFixed(3)};`);
      sh.fragmentShader = 'varying float vTX;\nuniform float time;\n' + lightState + '\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        if (distance(diffuseColor.rgb, ${v(win)}) < 0.03) {
          if (townDark(vTX, 0.0)) diffuseColor.rgb = ${v(dark)};
          else if (partying(vTX)) diffuseColor.rgb = partyC(vTX) * 0.45;
        }`);
    };
  }
  {
    const p = [], ph = [];
    for (const [x, y, z, k] of lights) { p.push(x, y, z); ph.push(k); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('phase', new THREE.Float32BufferAttribute(ph, 1));
    parent.add(new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: shared, fog: false,
      vertexShader: `attribute float phase; uniform float time; varying vec3 vC;
        ${lightState}
        void main(){
          float fl = h(floor(time * 9.0) + phase) * step(0.7, fract(phase * 3.3));
          vC = mix(vec3(1.0, 0.82, 0.48), vec3(1.0, 0.68, 0.36), fl) * vec3(1., 0.64, 0.36);
          if (phase < 0.0) vC = vec3(1.0, 0.92, 0.7) * vec3(1., 0.64, 0.36);
          else if (partying(position.x)) vC = partyC(position.x) * 0.45;
          gl_PointSize = 7.0;
          gl_Position = isOff(phase) || townDark(position.x, phase) ? vec4(2., 2., 2., 1.) : projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      fragmentShader: `varying vec3 vC; void main(){
        float d = length(gl_PointCoord - 0.5) * 7.0;
        float intensity = d < 0.75 ? 1.0 : d < 1.6 ? 0.22 : d < 2.6 ? 0.08 : 0.0;
        gl_FragColor = vec4(vC, intensity);
      }`,
    })));
    // A warm haze over the town.
    var haze = glow(THREE, 0xff7844, 0.35, 3);
    haze.scale.set(52, 9, 1); haze.position.set(20, -3.5, townZ + 0.5);
    parent.add(haze);
  }

  // ---- Chimney smoke: slow pale wisps, rising and fading (all on the GPU).
  {
    const p = [], ph = [];
    for (const [x, y] of chimneys) for (let i = 0; i < 6; i++) { p.push(x, y, townZ + 0.3); ph.push(i / 6 + rand() * 0.05); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('phase', new THREE.Float32BufferAttribute(ph, 1));
    parent.add(new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: shared, transparent: true, depthWrite: false, fog: false,
      vertexShader: `attribute float phase; uniform float time; varying float vA;
        void main(){ float age = fract(time / 9.0 + phase);
          vec3 p = position + vec3(age * 2.2 + sin(age * 6.0 + phase * 20.0) * 0.25, age * 3.2, 0.0);
          vA = (1.0 - age) * 0.45; gl_PointSize = floor(1.0 + age * 2.5);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
      fragmentShader: `varying float vA; void main(){ gl_FragColor = vec4(0.75, 0.68, 0.85, vA); }`,
    })));
  }

  // ---- The boat: a tiny rowing boat with a lantern, drifting along the lake.
  const boat = (() => {
    const B = canvasLayer({ x0: 0, x1: 9 / TPU, yBase: 0, yTop: 5 / TPU });
    const hull = hex(0x3a2630), rim = hex(0x6a4a50), man = hex(0x1a1428);
    for (let x = 1; x < 8; x++) B.set(x, 4, hull);
    for (let x = 0; x < 9; x++) B.set(x, 3, x === 0 || x === 8 ? rim : hull);
    B.set(3, 2, man); B.set(3, 1, man); B.set(4, 2, man);
    B.set(6, 2, hex(0x2a2030)); B.set(6, 1, hex(0xffd88a));
    const m = layerMesh(THREE, parent, B, -55);
    const g = glow(THREE, 0xffa860, 0.5, 2); g.scale.set(2.4, 2.4, 1);
    parent.add(g);
    return { m, g, x: 30 };
  })();

  // ---- The water: a shader paints the gradient, ripples and broken reflection
  // streaks under every light, each row of pixels changing a few times a second.
  // Store each source in landscape coordinates (x, z, streak length, phase).
  // The lantern travels with the boat. The crescent is over the mountains.
  const boatRefl = new THREE.Vector4(0, -55, 12.6, -2);
  const refl = [boatRefl];
  for (const [x, , z, phase] of lights) {
    refl.push(new THREE.Vector4(x, z, phase < 0 ? 50 : rr(22, 36), phase));
  }
  // Firework reflections: (x, z, streak length, strength) and a colour each.
  const fwPos = Array.from({ length: FW }, () => new THREE.Vector4(0, SHORE_Z + 1, 30, 0));
  const fwCol = Array.from({ length: FW }, () => new THREE.Vector3(1, 1, 1));
  const lakeMat = new THREE.ShaderMaterial({
    uniforms: { ...shared, lights: { value: refl }, fw: { value: fwPos }, fwC: { value: fwCol },
      aurora: { value: new THREE.Vector2(0, 0) }, moonlight: { value: 0 } }, fog: false,
    vertexShader: `varying vec2 water; varying float skew;
      void main(){
        water = position.xz;
        // Horizontal screen displacement per unit of depth, including the
        // camera yaw and the landscape group's compressed depth scale.
        skew = modelViewMatrix[2].x / modelViewMatrix[0].x;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `uniform float time, moonlight; uniform vec2 aurora; uniform vec4 lights[${refl.length}]; uniform vec4 fw[${FW}]; uniform vec3 fwC[${FW}];
      varying vec2 water; varying float skew;
      ${lightState}
      float bay(vec2 p){ int x = int(mod(p.x, 4.0)), y = int(mod(p.y, 4.0)); int i = y * 4 + x;
        float b[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.); return (b[i] + 0.5) / 16.0; }
      void main(){
        float z = water.y;
        float d = clamp((z - ${SHORE_Z.toFixed(1)}) , 0.0, 80.0);   // distance in front of the far shore
        float row = floor(gl_FragCoord.y);
        float xs = water.x + skew * z;   // lines up with screen columns
        float b = bay(gl_FragCoord.xy);
        // Gradient: the glowing sky reflected near the shore, darker towards us.
        float g = floor(clamp(d / 50.0, 0.0, 1.0) * 4.0 + b) / 4.0;
        vec3 c = mix(vec3(0.33, 0.27, 0.52), vec3(0.11, 0.12, 0.27), g);
        // A fuller moon lifts the water a little (one dithered step at most).
        c += vec3(0.05, 0.05, 0.09) * floor(moonlight * (1.0 - g * 0.6) * 2.0 + b) / 2.0;
        // The dark reflection of the ridges right under the shore.
        float rb = 3.2 + 1.4 * sin(xs * 0.23 + 0.7) + 0.9 * sin(xs * 0.67 + 2.1) + 0.5 * sin(xs * 1.9);
        if (d < rb) c = mix(c, vec3(0.10, 0.12, 0.24), d < rb - 1.5 ? 0.7 : 0.45);
        // Ripples: short lighter dashes on some rows, sliding slowly.
        float rh = h(row * 1.7);
        if (rh > 0.72) {
          float u = fract(xs * (0.04 + rh * 0.05) + rh * 9.0 + time * 0.03 * (rh - 0.86));
          if (u < 0.18) c = mix(c, vec3(0.42, 0.40, 0.70), 0.55);
        }
        // The northern lights (aurora: strength, clock), faint and broken, near the far shore
        // where the water mirrors the sky; their hem's waves line up with the sky's.
        if (aurora.x > 0.0 && d < 26.0) {
          float wave = 0.5 + 0.5 * sin(xs * 0.05 + 1.7 + aurora.y * 0.09);
          float env = smoothstep(-84.0, -60.0, xs) * (1.0 - 0.55 * smoothstep(6.0, 30.0, xs));
          float k = aurora.x * wave * env * (1.0 - d / 26.0) * step(0.3, h(row * 1.3 + floor(aurora.y * 2.0)));
          c += mix(vec3(0.30, 1.0, 0.62), vec3(0.62, 0.36, 1.0), d / 30.0) * 0.3 * floor(k * 3.0 + b) / 3.0;
        }
        // Reflections.
        if (z < ${SHORE_Z.toFixed(1)}) { gl_FragColor = vec4(c, 1.0); return; }
        float slot = floor(time * 3.0);
        for (int i = 0; i < ${refl.length}; i++) {
          vec4 L = lights[i];
          float dx = abs(xs - (L.x + skew * L.y));
          float t = (z - L.y) / L.z;
          if (dx > 0.5 || t < 0.0 || t > 1.0 || isOff(L.w) || townDark(L.x, L.w)) continue;
          float r = h(row * 3.1 + L.w * 17.0 + slot + float(i));
          float w = 0.18 * (0.3 + r) * (1.0 + t * 0.6);
          if (dx < w && r > 0.25 + t * 0.4) {
            c = mix(c, L.w >= 0.0 && partying(L.x) ? partyC(L.x) * 0.9 : vec3(1.0, 0.61, 0.32), (1.0 - t) * 0.85);
          }
        }
        // Fireworks: wider, broken streaks in the burst's colour.
        for (int i = 0; i < ${FW}; i++) {
          vec4 F = fw[i];
          if (F.w <= 0.0) continue;
          float dx = abs(xs - (F.x + skew * F.y));
          float t = (z - F.y) / F.z;
          if (dx > 4.0 || t < 0.0 || t > 1.0) continue;
          // A faint sheen on the water around the streak, in steps.
          c += fwC[i] * F.w * 0.16 * floor((1.0 - dx / 4.0) * (1.0 - t) * 3.0 + b) / 3.0;
          float r = h(row * 2.3 + float(i) * 5.1 + slot);
          float w = (0.45 + r * 0.8) * (1.0 + t * 0.6);
          if (dx < w && r > 0.12 + t * 0.45) c = mix(c, fwC[i], min(1.0, (1.0 - t) * F.w * 1.2));
        }
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  // Bake the placement into the vertices so the shader sees the same x/z
  // coordinates as the lights, including the lake's horizontal offset.
  // Stop just behind the foreground pines at z = -20. Extending the water
  // closer to the camera cuts a straight stripe across their trunks.
  const farZ = -79, nearZ = -20.05;
  const surface = new THREE.PlaneGeometry(140, nearZ - farZ)
    .rotateX(-Math.PI / 2).translate(6, LAKE_Y, (farZ + nearZ) / 2);
  parent.add(new THREE.Mesh(surface, lakeMat));

  function setTown(on) {
    if (on === town.on) return on;
    town.age = 0;
    town.on = on;
    shared.townOn.value = on ? 1 : 0;
    return on;
  }
  // Party: on/off; with seconds, it winds down by itself after that long.
  const party = { on: false, left: Infinity };
  function setParty(on, seconds) {
    party.left = on && seconds > 0 ? seconds : Infinity;
    if (on === party.on) return on;
    party.on = on;
    shared.partyOn.value = on ? 1 : 0;
    shared.partyAge.value = 0;
    return on;
  }
  // Still sweeping, or a timed party still running (a party left on freezes while paused).
  function partyBusy() { return shared.partyAge.value < RIPPLE + 0.3 || (party.on && party.left < Infinity); }
  function update(t, dt = 0) {
    shared.time.value = t;
    if (party.left < Infinity && (party.left -= dt) <= 0) setParty(false);
    if (shared.partyAge.value < 1e4) shared.partyAge.value += dt;
    if (party.on || shared.partyAge.value < RIPPLE + 0.3) shared.partyT.value += dt;
    if (town.age < 1e4) town.age += dt;
    shared.townAge.value = town.age;
    const sweep = Math.min(1, town.age / (RIPPLE + 0.2));
    const lit = shared.signal.value >= 0 ? shared.signal.value : town.on ? sweep : 1 - sweep;
    haze.material.uniforms.strength.value = 0.35 * (0.25 + 0.75 * lit);
    // The boat drifts slowly back and forth, bobbing.
    const x = 24 + Math.sin(t * 0.012) * 14;
    const bob = Math.round(Math.sin(t * 1.3) * 0.6) * 0.18;
    boat.m.position.set(x, LAKE_Y + 0.35 + bob, -55);
    boatRefl.x = x + 2 / TPU;   // lantern at column 6 of the nine-pixel hull
    boat.g.position.set(boatRefl.x, LAKE_Y + 0.75 + bob, -54.8);
  }
  // The northern lights' reflection: strength 0..1 and the aurora's clock.
  function setAurora(k, clock) { lakeMat.uniforms.aurora.value.set(k, clock); }
  // Moonlight on the water: 0 (a crescent or less) to 1 (full).
  function setMoonlight(k) { lakeMat.uniforms.moonlight.value = k; }
  // Every window at once: 1 lit, 0 dark, -1 back to normal (see morse.js).
  function setSignal(v) { shared.signal.value = v; }
  return {
    update, setTown, setAurora, setMoonlight, setSignal, setParty,
    partyOn: () => party.on,
    partyBusy,
    townOn: () => town.on,
    busy: () => town.age < RIPPLE + 0.3 || partyBusy(),
    fireworkLights: { pos: fwPos, col: fwCol },
  };
}
