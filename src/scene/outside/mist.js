// Mist: soft, puffy banks settled in the valleys between the ridges, drifting
// slowly. One small cloud texture is shared by every bank; each samples it twice
// at different scales and speeds, so the shapes slowly change as they drift.
// Edges are stepped and dithered to keep the pixel look.
//
// On request, fog (setFog): the banks thicken and close their gaps, and a low
// bank rises off the lake and rolls over the viaduct, glowing warm around the
// town's lights and the train's headlamp. It eases in and out over a few
// seconds; while it's clear the fog bank is hidden and costs nothing.
const FOG_EASE = 5;   // seconds for the fog to roll in or lift

export function buildMist(kit, parent) {
  const { THREE, rand, rr } = kit;

  // A tiling bank of puffs: billowy top edge, thinning towards the bottom.
  const W = 256, H = 48;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  for (let i = 0; i < 70; i++) {
    const x = rand() * W, y = H * (0.42 + rand() * 0.3), r = 5 + rand() * 12;
    for (const ox of [-W, 0, W]) {
      const grd = g.createRadialGradient(x + ox, y, 0, x + ox, y, r);
      grd.addColorStop(0, `rgba(255,255,255,${0.35 + rand() * 0.25})`);
      grd.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grd;
      g.beginPath(); g.ellipse(x + ox, y, r * 1.6, r, 0, 0, Math.PI * 2); g.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false;

  const time = { value: 0 }, thick = { value: 0 };
  const vert = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
  const frag = `uniform sampler2D map; uniform float time, thick; uniform float speed; uniform float seed; uniform float amount; uniform vec3 color; uniform vec2 rep; uniform float patchy;
    varying vec2 vUv;
    float bay(vec2 p){ int x = int(mod(p.x, 4.0)), y = int(mod(p.y, 4.0)); int i = y * 4 + x;
      float b[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.); return (b[i] + 0.5) / 16.0; }
    float hs(float n){ return fract(sin(n) * 43758.5453); }
    float vn(float x){ float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(hs(i), hs(i + 1.0), f); }
    void main(){
      vec2 uv = vec2(vUv.x * rep.x, vUv.y);
      float a = texture2D(map, vec2(uv.x + time * speed + seed, uv.y)).a;
      float b = texture2D(map, vec2(uv.x * 0.63 - time * speed * 0.55 + seed * 1.7, uv.y * 0.9 + 0.05)).a;
      float m = max(a, b * 0.9) * 0.75 + a * b * 0.6;
      // Fade out at the far left and right ends of the bank, and at its bottom.
      m *= smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x) * smoothstep(0.0, 0.3, vUv.y);
      // Patchy banks: thick in places, thin or gone in others, the gaps drifting slowly.
      float px = vUv.x * rep.x * 60.0 + seed * 40.0 + time * speed * 25.0;
      float n = vn(px / 7.0) * 0.65 + vn(px / 2.6 + 17.0) * 0.35;
      // ...and a ragged top edge that rises and falls along the bank.
      float top = 0.55 + 0.45 * vn(px / 4.0 + 5.0);
      m *= mix(1.0, smoothstep(0.22, 0.62, n) * smoothstep(top, top - 0.35, vUv.y) * 1.5, patchy * (1.0 - thick * 0.8));
      // Fog: every bank thicker.
      m *= 1.0 + thick * 0.7;
      m = floor(m * amount * 4.0 + bay(gl_FragCoord.xy) * 0.999) / 4.0;
      if (m <= 0.0) discard;
      gl_FragColor = vec4(color, min(m, 0.85));
    }`;

  // Banks: centre x, base y, width, height, depth, drift speed, strength, colour.
  const banks = [
    { x: -31, y: 9.5, w: 56, h: 9, z: -106, amount: 0.9, color: 0xa086bc },
    { x: -33, y: 9, w: 50, h: 8, z: -95, amount: 0.95, color: 0x9c82bc },
    { x: -33, y: 5, w: 52, h: 8, z: -84, amount: 0.95, color: 0x8a78b2 },
    { x: -21, y: 7, w: 54, h: 9, z: -47, amount: 0.68, color: 0x9573bb, patchy: 0.65 },
    // Low wisps along the far shore, under the text: broken up, at a few depths.
    { x: 26, y: -5.2, w: 36, h: 3, z: -74, amount: 0.9, color: 0x8a78b0, patchy: 1 },
    { x: 44, y: -5.6, w: 30, h: 2.8, z: -84, amount: 0.9, color: 0x9080b8, patchy: 1 },
    { x: 22, y: -4.6, w: 18, h: 2.4, z: -95, amount: 0.8, color: 0x9a86bc, patchy: 0.8 },
    { x: -18, y: -3, w: 50, h: 9, z: -46, amount: 0.9, color: 0x7c70a6 },
  ];
  for (const B of banks) {
    const m = new THREE.ShaderMaterial({
      uniforms: {
        map: { value: tex }, time, thick, speed: { value: rr(0.0015, 0.004) * (rand() < 0.5 ? -1 : 1) }, seed: { value: rand() },
        amount: { value: B.amount }, color: { value: new THREE.Vector3(((B.color >> 16) & 255) / 255, ((B.color >> 8) & 255) / 255, (B.color & 255) / 255) },
        rep: { value: new THREE.Vector2(B.w / 60, 1) }, patchy: { value: B.patchy || 0 },
      },
      vertexShader: vert, fragmentShader: frag, transparent: true, depthWrite: false, fog: false,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(B.w, B.h), m);
    mesh.position.set(B.x, B.y + B.h / 2, B.z);
    parent.add(mesh);
  }

  // ---- Fog: a bank in front of the viaduct and the lake (the train runs at z -28.5,
  // the close pines stand at -20). Its top rises as the fog rolls in, billowing; near
  // the town and the headlamp it glows warm, as their light scatters in it.
  const FOG_Z = -24;
  const fogU = {
    map: { value: tex }, time, amount: { value: 0 },
    lamp: { value: new THREE.Vector4(0, 0, FOG_Z, 0) },   // headlamp x, y, z, strength
  };
  const fog = new THREE.Mesh(new THREE.PlaneGeometry(150, 34), new THREE.ShaderMaterial({
    uniforms: fogU, transparent: true, depthWrite: false, fog: false,
    vertexShader: `varying vec2 vP; varying vec2 skew;
      void main(){ vP = position.xy + vec2(${(6).toFixed(1)}, ${(4).toFixed(1)});
        // Screen shift per unit of depth (camera yaw and pitch), to line up things at other depths.
        skew = vec2(modelViewMatrix[2].x / modelViewMatrix[0].x, modelViewMatrix[2].y / modelViewMatrix[1].y);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform sampler2D map; uniform float time, amount; uniform vec4 lamp; varying vec2 vP; varying vec2 skew;
      float bay(vec2 p){ int x = int(mod(p.x, 4.0)), y = int(mod(p.y, 4.0)); int i = y * 4 + x;
        float b[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.); return (b[i] + 0.5) / 16.0; }
      float hs(float n){ return fract(sin(n) * 43758.5453); }
      float vn(float x){ float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(hs(i), hs(i + 1.0), f); }
      // Where something at depth z shows up, in this plane's coordinates.
      vec2 at(vec2 p, float z){ return p + skew * (z - (${FOG_Z.toFixed(1)})); }
      void main(){
        float x = vP.x, y = vP.y;
        // The top edge: rises with the fog, billows along its length and over time.
        float top = -9.0 + amount * 23.0 + 2.6 * sin(x * 0.09 + time * 0.12) + 2.2 * (vn(x * 0.15 - time * 0.2) - 0.5);
        float body = smoothstep(top, top - 7.0, y);
        // Puffs drifting through it, from the mist's cloud texture.
        float c = texture2D(map, vec2(x / 70.0 + time * 0.004, clamp((top - y) / 12.0, 0.05, 0.95))).a;
        float c2 = texture2D(map, vec2(x / 45.0 - time * 0.003 + 0.4, clamp((top - y) / 9.0 + 0.1, 0.05, 0.95))).a;
        float d = body * (0.5 + 0.9 * max(c, c2 * 0.8)) * amount;
        // Light scattered in the fog: the town (its windows at z -70) and the headlamp.
        vec2 town = at(vec2(20.0, -3.5), -70.0), hl = at(lamp.xy, lamp.z);
        float gt = exp(-pow((x - town.x) / 16.0, 2.0) - pow((y - town.y) / 4.5, 2.0)) * 0.9;
        float gl = lamp.w * exp(-dot(vec2(x, y) - hl, vec2(x, y) - hl) / 9.0);
        float warm = clamp(gt + gl, 0.0, 1.0);
        float q = floor(min(d, 1.0) * 4.0 + bay(gl_FragCoord.xy) * 0.999) / 4.0;
        float qw = floor(warm * amount * 3.0 + bay(gl_FragCoord.xy + 2.0) * 0.999) / 3.0;
        if (q <= 0.0 && qw <= 0.0) discard;
        vec3 col = mix(vec3(0.60, 0.55, 0.76), vec3(1.0, 0.74, 0.5), qw * 0.8);
        gl_FragColor = vec4(col, max(q * 0.66, qw * 0.5));
      }`,
  }));
  fog.position.set(6, 4, FOG_Z);
  fog.visible = false;
  parent.add(fog);

  const fogState = { on: false, k: 0, left: Infinity };
  let headlamp = null;
  function setFog(on, seconds) {
    fogState.on = !!on;
    fogState.left = fogState.on && seconds > 0 ? seconds : Infinity;
    if (fogState.on) fog.visible = true;
    return fogState.on;
  }
  function update(t, dt = 0) {
    time.value = t;
    if (!fog.visible) return;
    if (fogState.on && (fogState.left -= dt) <= 0) fogState.on = false;
    fogState.k = Math.max(0, Math.min(1, fogState.k + (fogState.on ? dt : -dt) / FOG_EASE));
    const e = fogState.k * fogState.k * (3 - 2 * fogState.k);
    fogU.amount.value = e;
    thick.value = e;
    if (headlamp) {
      const L = fogU.lamp.value;
      L.set(headlamp.position.x, headlamp.position.y, headlamp.position.z, headlamp.visible ? Math.min(1, headlamp.material.uniforms.strength.value * 1.6) : 0);
    }
    if (!fogState.on && fogState.k === 0) fog.visible = false;
  }
  return {
    update, setFog,
    // The train's headlamp glow (train.headlamp), so the fog can glow around it.
    trackLamp(mesh) { headlamp = mesh; },
    fogOn: () => fogState.on,
    // Any fog showing (including while it lifts).
    fogActive: () => fog.visible,
    // Rolling in or lifting, or a timed fog running: a paused scene keeps drawing.
    busy: () => fog.visible && (!fogState.on || fogState.k < 1 || fogState.left < Infinity),
  };
}
