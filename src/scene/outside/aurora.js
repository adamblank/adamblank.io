// The northern lights, on request: green curtains with violet tops, rippling
// slowly in the sky behind the mountains (in front of the stars, behind the
// moon), their light stepped into a few dithered bands. One plane with one
// shader; hidden (no draw call) while the sky is dark. The lake carries a
// faint, broken reflection (lake.setAurora).
//
// setOn(on, seconds): fades in over a few seconds; with seconds, it fades
// out again by itself afterwards (a timed show). Its own clock (from dt) keeps
// the fades playing while the scene is paused.

const FADE = 4;   // seconds to fade in or out

export function buildAurora(kit, parent, { lake } = {}) {
  const { THREE } = kit;
  const u = { time: { value: 0 }, amount: { value: 0 } };
  const m = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec2 vP; void main(){ vP = position.xy + vec2(6.0, 34.0);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float time, amount; varying vec2 vP;
      float bay(vec2 p){ int x = int(mod(p.x, 4.0)), y = int(mod(p.y, 4.0)); int i = y * 4 + x;
        float b[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.); return (b[i] + 0.5) / 16.0; }
      float hs(float n){ return fract(sin(n) * 43758.5453); }
      float vn(float x){ float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(hs(i), hs(i + 1.0), f); }
      // One curtain: a wavy hem at 'base', rays rising 'height' above it, brightest at the hem.
      vec4 curtain(float x, float y, float base, float height, float s){
        float b = base + 3.5 * sin(x * 0.05 + s + time * 0.09) + 1.6 * sin(x * 0.13 - time * 0.16 + s * 2.0);
        float dy = y - b;
        float h = height * (0.55 + 0.6 * vn(x * 0.06 + s * 5.0 + time * 0.03));
        float up = dy > 0.0 ? 1.0 - dy / h : 1.0 + dy / 0.9;
        up = clamp(up, 0.0, 1.0);
        // Rays: vertical streaks that slide slowly along the curtain.
        float r = 0.35 + 0.65 * vn(x * 0.8 + s * 11.0 + time * 0.25) * (0.6 + 0.4 * vn(x * 0.21 - time * 0.07 + s));
        float k = up * up * r;
        return vec4(mix(vec3(0.30, 1.0, 0.62), vec3(0.62, 0.36, 1.0), clamp(dy / h * 1.3, 0.0, 1.0)), k);
      }
      void main(){
        float x = vP.x, y = vP.y;
        // Brightest over the left pane and the peak (climbing over its left slope); fainter
        // behind the name on the right.
        float env = smoothstep(-84.0, -60.0, x) * (1.0 - 0.8 * smoothstep(6.0, 30.0, x)) * smoothstep(78.0, 60.0, x);
        vec4 a = curtain(x, y, 15.0 + clamp((-x - 18.0) * 0.6, 0.0, 12.0), 20.0, 1.7), b = curtain(x + 30.0, y, 21.0, 15.0, 4.2);
        float k = min(1.0, max(a.a, b.a * 0.7) * env * 1.35) * amount;
        vec3 c = a.a >= b.a * 0.7 ? a.rgb : b.rgb;
        // Stepped into flat bands, dithered between them.
        float q = floor(k * 4.0 + bay(gl_FragCoord.xy) * 0.999) / 4.0;
        if (q <= 0.0) discard;
        gl_FragColor = vec4(c * q * 0.62, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(150, 52), m);
  mesh.position.set(6, 34, -120);   // stars at -123, moon at -118, far peaks at -112
  mesh.visible = false;
  parent.add(mesh);

  const st = { on: false, k: 0, clock: 0, left: Infinity };
  function setOn(on, seconds) {
    st.on = !!on;
    st.left = st.on && seconds > 0 ? seconds : Infinity;
    if (st.on) mesh.visible = true;
    return st.on;
  }
  function update(t, dt = 0) {
    if (!mesh.visible) return;
    st.clock += dt;
    if (st.on && (st.left -= dt) <= 0) st.on = false;
    st.k = Math.max(0, Math.min(1, st.k + (st.on ? dt : -dt) / FADE));
    const e = st.k * st.k * (3 - 2 * st.k);
    u.time.value = st.clock;
    u.amount.value = e;
    lake?.setAurora(e, st.clock);
    if (!st.on && st.k === 0) mesh.visible = false;
  }
  return {
    update, setOn,
    isOn: () => st.on,
    // In the sky at all (including fading out).
    active: () => mesh.visible,
    // Fading in or out, or a timed show running, so a paused scene keeps drawing.
    busy: () => mesh.visible && (!st.on || st.k < 1 || st.left < Infinity),
  };
}
