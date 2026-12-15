// Snow, on request: flakes drifting down past the window, from far over the
// lake (single dim pixels, slow) to just outside the glass (a few brighter
// two-pixel flakes, quicker). One THREE.Points, moved entirely in the vertex
// shader from a clock, so nothing is allocated or uploaded per frame; hidden
// (no draw call) while it isn't snowing.
//
// Each flake loops from the top of the sky to below the sill. Starting, flakes
// join in mid-air over a few seconds; stopping, no flake starts a new fall, so
// the last ones drift out of view, and any slow far ones left thin away.
// The snow keeps its own clock (from dt), so it also plays while the scene is paused.

const COUNT = 2200;
const TOP = 62, BOTTOM = -13;   // outside units: above the highest stars, below the window sill
const JOIN = 3;                 // seconds for the snow to thicken when it starts
const LINGER = 4, THIN = 5;     // after stopping: seconds of falling out, then thinning away

export function buildSnow(kit, parent) {
  const { THREE, rand, rr } = kit;
  const pos = [], seed = [];
  for (let i = 0; i < COUNT; i++) {
    // Depth: most far out over the lake (in front of the ridges), some in front
    // of the near hill, a few right by the window.
    const r = rand();
    const near = r > 0.88, mid = !near && r > 0.5;
    const z = near ? rr(-16, -9) : mid ? rr(-38, -21) : rr(-76, -44);
    pos.push(rr(-50, 78), 0, z);
    // phase (0..1 along the fall), speed (units/s), size (px), brightness
    const speed = near ? rr(7, 10) : mid ? rr(3.4, 5) : rr(2, 3.2);
    seed.push(rand(), speed, near ? 2 : 1, near ? rr(0.85, 1) : mid ? rr(0.7, 0.85) : rr(0.5, 0.68));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('seed', new THREE.Float32BufferAttribute(seed, 4));
  const u = { clock: { value: 0 }, tOn: { value: 0 }, tOff: { value: 1e6 } };
  const span = (TOP - BOTTOM).toFixed(1);
  const points = new THREE.Points(g, new THREE.ShaderMaterial({
    uniforms: u, fog: false,
    vertexShader: `attribute vec4 seed; uniform float clock, tOn, tOff; varying float vB;
      float h(float n){ return fract(sin(n) * 43758.5453); }
      float cyc(float t){ return floor(seed.x + t * seed.y / ${span}); }
      void main(){
        float u = seed.x + clock * seed.y / ${span}, c = floor(u), r = h(seed.x * 91.7);
        // Starting: flakes already mid-fall join in one by one; new falls all show.
        bool on = c > cyc(tOn) || r < (clock - tOn) / ${JOIN.toFixed(1)};
        // Stopping: no new falls; what's left thins away after a while.
        on = on && c <= cyc(tOff) && r > (clock - tOff - ${LINGER.toFixed(1)}) / ${THIN.toFixed(1)};
        vec3 p = position;
        p.y = ${TOP.toFixed(1)} - fract(u) * ${span};
        // A lazy side-to-side sway, and a slight drift to the right.
        float w = 0.35 + r * 0.5;
        p.x += sin(clock * w + seed.x * 40.0) * (0.5 + seed.z * 0.6) + fract(u) * 3.0;
        vB = seed.w;
        gl_PointSize = seed.z;
        gl_Position = on ? projectionMatrix * modelViewMatrix * vec4(p, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: `varying float vB; void main(){ gl_FragColor = vec4(mix(vec3(0.36, 0.34, 0.56), vec3(0.96, 0.95, 1.0), vB), 1.0); }`,
  }));
  points.frustumCulled = false;
  points.visible = false;
  parent.add(points);

  const st = { on: false, clock: 0, left: Infinity };
  // seconds (optional): stop by itself after that long.
  function setOn(on, seconds) {
    on = !!on;
    st.left = on && seconds > 0 ? seconds : Infinity;
    if (on === st.on) return on;
    st.on = on;
    if (on) {
      // Flakes still falling out from last time keep going; the rest join in.
      if (!points.visible) u.tOn.value = st.clock;
      else u.tOn.value = Math.min(st.clock, u.tOff.value);
      u.tOff.value = 1e6;
      points.visible = true;
    } else u.tOff.value = st.clock;
    return on;
  }
  // Seconds until the effect stops changing by itself: filling in, or falling out.
  const settling = () => (st.on ? JOIN - (st.clock - u.tOn.value) : LINGER + THIN - (st.clock - u.tOff.value));
  function update(t, dt = 0) {
    if (!points.visible) return;
    st.clock += dt;
    u.clock.value = st.clock;
    if (st.on && (st.left -= dt) <= 0) setOn(false);
    if (!st.on && settling() <= 0) points.visible = false;
  }
  return {
    update, setOn,
    isOn: () => st.on,
    // Snowing, or the last flakes still falling.
    active: () => points.visible,
    // Still changing on its own (starting, stopping, or timed to stop), so a paused scene keeps drawing.
    busy: () => points.visible && (settling() > 0 || (st.on && st.left < Infinity)),
  };
}
