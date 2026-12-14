// Mist: soft, puffy banks settled in the valleys between the ridges, drifting
// slowly. One small cloud texture is shared by every bank; each samples it twice
// at different scales and speeds, so the shapes slowly change as they drift.
// Edges are stepped and dithered to keep the pixel look.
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

  const time = { value: 0 };
  const vert = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
  const frag = `uniform sampler2D map; uniform float time; uniform float speed; uniform float seed; uniform float amount; uniform vec3 color; uniform vec2 rep;
    varying vec2 vUv;
    float bay(vec2 p){ int x = int(mod(p.x, 4.0)), y = int(mod(p.y, 4.0)); int i = y * 4 + x;
      float b[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.); return (b[i] + 0.5) / 16.0; }
    void main(){
      vec2 uv = vec2(vUv.x * rep.x, vUv.y);
      float a = texture2D(map, vec2(uv.x + time * speed + seed, uv.y)).a;
      float b = texture2D(map, vec2(uv.x * 0.63 - time * speed * 0.55 + seed * 1.7, uv.y * 0.9 + 0.05)).a;
      float m = max(a, b * 0.9) * 0.75 + a * b * 0.6;
      // Fade out at the far left and right ends of the bank, and at its bottom.
      m *= smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x) * smoothstep(0.0, 0.3, vUv.y);
      m = floor(m * amount * 4.0 + bay(gl_FragCoord.xy) * 0.999) / 4.0;
      if (m <= 0.0) discard;
      gl_FragColor = vec4(color, min(m, 0.85));
    }`;

  // Banks: centre x, base y, width, height, depth, drift speed, strength, colour.
  const banks = [
    { x: -31, y: 9.5, w: 56, h: 9, z: -106, amount: 0.9, color: 0xa086bc },
    { x: -33, y: 9, w: 50, h: 8, z: -95, amount: 0.95, color: 0x9c82bc },
    { x: -33, y: 5, w: 52, h: 8, z: -84, amount: 0.95, color: 0x8a78b2 },
    { x: 34, y: -5.2, w: 76, h: 3, z: -76, amount: 0.5, color: 0x8a78b0 },
    { x: -18, y: -3, w: 50, h: 9, z: -46, amount: 0.9, color: 0x7c70a6 },
  ];
  for (const B of banks) {
    const m = new THREE.ShaderMaterial({
      uniforms: {
        map: { value: tex }, time, speed: { value: rr(0.0015, 0.004) * (rand() < 0.5 ? -1 : 1) }, seed: { value: rand() },
        amount: { value: B.amount }, color: { value: new THREE.Vector3(((B.color >> 16) & 255) / 255, ((B.color >> 8) & 255) / 255, (B.color & 255) / 255) },
        rep: { value: new THREE.Vector2(B.w / 60, 1) },
      },
      vertexShader: vert, fragmentShader: frag, transparent: true, depthWrite: false, fog: false,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(B.w, B.h), m);
    mesh.position.set(B.x, B.y + B.h / 2, B.z);
    parent.add(mesh);
  }

  function update(t) { time.value = t; }
  return { update };
}
