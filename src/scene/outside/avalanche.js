// An avalanche, on request: a rush of snow breaks loose below the big peak and
// pours down its lit snowfield, a puffy white cloud that slides, spreads, slows
// and settles into the treeline, far above the lake and the town.
//
// One THREE.Points of chunky snow puffs. Every puff's path is worked out once,
// when the avalanche starts (one buffer upload), and the vertex shader moves it
// from a clock, so nothing is allocated per frame. Hidden when it's over. The
// cloud sits just in front of the far range (z -112) and behind the forested
// ridges (z -100 and nearer), so it disappears into the trees as it settles.

const N = 360;            // puffs
const RUN = 4.6;          // seconds the front takes to come down
const LIFE = 3.2;         // longest a puff lingers
const Z = -111.4;
// The path down the snowfield: from under the summit to the treeline (outside units).
const PATH = [[-28.6, 27.4], [-29.8, 24.2], [-31.2, 21.2], [-32.6, 18.6], [-33.4, 16.6]];

export function buildAvalanche(kit, parent) {
  const { THREE, rand, rr } = kit;
  const lens = [];
  let total = 0;
  for (let i = 1; i < PATH.length; i++) { const l = Math.hypot(PATH[i][0] - PATH[i - 1][0], PATH[i][1] - PATH[i - 1][1]); lens.push(l); total += l; }
  // A point (and the downhill direction) a fraction u along the path.
  const along = (u, out) => {
    let d = Math.max(0, Math.min(1, u)) * total;
    for (let i = 0; i < lens.length; i++) {
      if (d <= lens[i] || i === lens.length - 1) {
        const [ax, ay] = PATH[i], [bx, by] = PATH[i + 1], k = Math.min(1, d / lens[i]);
        out[0] = ax + (bx - ax) * k; out[1] = ay + (by - ay) * k;
        out[2] = (bx - ax) / lens[i]; out[3] = (by - ay) / lens[i];
        return out;
      }
      d -= lens[i];
    }
    return out;
  };
  // The front slows as it runs out: eased, fast at first.
  const front = t => 1 - (1 - Math.min(1, t / RUN)) ** 2;

  // Per puff: start (x, y), velocity (vx, vy), birth time, life, size, shade.
  const pos = new Float32Array(N * 3), vel = new Float32Array(N * 2), when = new Float32Array(N * 2), look = new Float32Array(N * 2);
  const g = new THREE.BufferGeometry();
  const aPos = new THREE.BufferAttribute(pos, 3), aVel = new THREE.BufferAttribute(vel, 2);
  const aWhen = new THREE.BufferAttribute(when, 2), aLook = new THREE.BufferAttribute(look, 2);
  g.setAttribute('position', aPos); g.setAttribute('vel', aVel); g.setAttribute('when', aWhen); g.setAttribute('look', aLook);
  const u = { clock: { value: 0 } };
  const points = new THREE.Points(g, new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, fog: false,
    vertexShader: `attribute vec2 vel, when, look; uniform float clock; varying float vA; varying float vShade;
      void main(){
        float age = clock - when.x, k = age / when.y;
        if (age < 0.0 || k >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        // Thrown out with the rush, dragged to a stop, the powder lifting a little and spreading.
        float drag = (1.0 - exp(-age * 1.6)) / 1.6;
        vec3 p = position + vec3(vel * drag, 0.0) + vec3(0.0, age * 0.35, 0.0);
        vA = (1.0 - k * k) * (k < 0.06 ? k / 0.06 : 1.0);
        vShade = look.y;
        gl_PointSize = floor(look.x * (1.0 + k * 1.4) + 0.5);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `varying float vA; varying float vShade;
      float bay(vec2 p){ int x = int(mod(p.x, 4.0)), y = int(mod(p.y, 4.0)); int i = y * 4 + x;
        float b[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.); return (b[i] + 0.5) / 16.0; }
      void main(){
        // Round-ish puffs: the corners of the bigger squares cut off.
        vec2 c = abs(gl_PointCoord - 0.5);
        if (c.x + c.y > 0.75) discard;
        // Fading out by dithering away, in steps.
        if (floor(vA * 3.0 + bay(gl_FragCoord.xy) * 0.999) <= 0.0) discard;
        // Bright powder, cooler lavender in the shadowed puffs.
        gl_FragColor = vec4(mix(vec3(0.70, 0.66, 0.86), vec3(0.98, 0.96, 1.0), vShade), 1.0);
      }`,
  }));
  points.frustumCulled = false;
  points.visible = false;
  parent.add(points);

  const st = { t: -1, end: 0 };
  const P = [0, 0, 0, 0];
  function start() {
    if (st.t >= 0) return 'busy';
    let last = 0;
    for (let i = 0; i < N; i++) {
      // Births follow the front down; most early, while it's fast and fresh.
      const b = RUN * (i / N) ** 1.25;
      const f = front(b);
      along(f, P);
      const [x, y, dx, dy] = P;
      // Wider as it goes, and heaped where it piles up at the bottom.
      const spread = 0.35 + f * 1.6;
      const nx = -dy, ny = dx, side = (rand() * 2 - 1) * spread;
      pos[i * 3] = x + nx * side + rr(-0.2, 0.2);
      pos[i * 3 + 1] = y + ny * side + rr(-0.2, 0.3);
      pos[i * 3 + 2] = Z + rr(-0.3, 0.3);
      // Thrown downhill with the rush (slowing as the front slows), and out to the sides.
      const speed = (1 - f) * rr(3, 6) + 0.4;
      vel[i * 2] = dx * speed + nx * side * rr(0.3, 0.9);
      vel[i * 2 + 1] = dy * speed + ny * side * rr(0.3, 0.9) + rr(0, 0.8);
      const life = rr(1.6, LIFE) * (0.7 + 0.3 * (1 - f)) + f * 0.8;
      when[i * 2] = b; when[i * 2 + 1] = life;
      look[i * 2] = rand() < 0.3 ? 3 : rand() < 0.6 ? 2 : 1;
      look[i * 2 + 1] = rand() < 0.68 ? 1 : 0;
      last = Math.max(last, b + life);
    }
    aPos.needsUpdate = aVel.needsUpdate = aWhen.needsUpdate = aLook.needsUpdate = true;
    st.t = 0; st.end = last;
    u.clock.value = 0;
    points.visible = true;
    return 'started';
  }
  function update(t, dt = 0) {
    if (st.t < 0) return;
    st.t += dt;
    u.clock.value = st.t;
    if (st.t > st.end) { st.t = -1; points.visible = false; }
  }
  return {
    update, start,
    // Snow still coming down.
    busy: () => st.t >= 0,
  };
}
