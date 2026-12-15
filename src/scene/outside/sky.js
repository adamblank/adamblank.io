// The night sky: a dithered gradient with a warm glow along the horizon, wispy
// clouds low down, single-pixel stars, a few four-point sparkle stars, a
// moon (a crescent, unless asked for another phase) with a faint halo, the odd
// shooting star and a satellite. On request: a shooting star now (shoot), a
// meteor shower (shower), a pass of the space station (iss), a steady bright
// point with a blinking strobe, and the moon's phase (moon).
import { TPU, hex, mix, dstep, canvasLayer, layerTexture } from './paint.js';

const v3 = n => { const [r, g, b] = hex(n); return `vec3(${(r / 255).toFixed(3)}, ${(g / 255).toFixed(3)}, ${(b / 255).toFixed(3)})`; };

// The moon's phases, in order. k: where the terminator crosses (1 none lit .. -1 all lit),
// side: sunlight from the right (waxing) or left (waning), lit: how bright it is.
export const MOON_PHASES = {
  'new': { k: 2, side: 1, lit: 0 },
  'waxing crescent': { crescent: true, side: 1, lit: 0.25 },
  'first quarter': { k: 0, side: 1, lit: 0.5 },
  'waxing gibbous': { k: -0.55, side: 1, lit: 0.8 },
  'full': { k: -1.01, side: 1, lit: 1 },
  'waning gibbous': { k: -0.55, side: -1, lit: 0.8 },
  'last quarter': { k: 0, side: -1, lit: 0.5 },
  'waning crescent': { crescent: true, side: -1, lit: 0.25 },
};

export function buildSky(kit, parent) {
  const { THREE, rand, rr } = kit;

  // ---- Gradient, computed per pixel and dithered into flat bands.
  {
    const stops = [[-6, 0xf2a072], [3, 0xe07a76], [8, 0xb05a88], [14, 0x7a4688], [21, 0x4a3478], [30, 0x2e2662], [42, 0x1e1b4e], [60, 0x151338]];
    let fn = '';
    for (let i = 1; i < stops.length; i++) {
      const [ya, ca] = stops[i - 1], [yb, cb] = stops[i];
      fn += `${i > 1 ? 'else ' : ''}if (y < ${yb.toFixed(1)}) c = mix(${v3(ca)}, ${v3(cb)}, q((y - ${ya.toFixed(1)}) / ${(yb - ya).toFixed(1)}));\n`;
    }
    const m = new THREE.ShaderMaterial({
      fog: false, depthWrite: false,
      vertexShader: `varying vec2 vP; void main(){ vP = position.xy + vec2(0.0, 28.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `varying vec2 vP;
        float bay(vec2 p){ int x = int(mod(p.x, 4.0)), y = int(mod(p.y, 4.0)); int i = y * 4 + x;
          float b[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.); return (b[i] + 0.5) / 16.0; }
        float d; float q(float t){ return clamp(floor(clamp(t, 0.0, 1.0) * 5.0 + d) / 5.0, 0.0, 1.0); }
        void main(){
          d = bay(gl_FragCoord.xy);
          // The glow is strongest behind the middle of the range.
          float y = vP.y + max(vP.x + 5.0, 0.0) * 0.35;   // the glow sinks towards the right, behind the text
          vec3 c = ${v3(stops[stops.length - 1][1])};
          ${fn}
          // Far below the horizon (only seen under the near bank): dark ground.
          if (vP.y < -12.0) c = ${v3(0x0a171e)};
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(160, 130), m);
    sky.position.set(6, 28, -125);   // reaches down behind the far shore, past the lake's far edge
    sky.renderOrder = -10;
    parent.add(sky);
  }

  // ---- Wispy clouds, lit pink from below, drifting very slowly.
  const clouds = (() => {
    const L = canvasLayer({ x0: -62, x1: 8, yBase: 8, yTop: 30 });
    const top = hex(0x5a3c84), mid = hex(0x8a5292), under = hex(0xe08a9a), warm = hex(0xf2b0a0);
    for (let i = 0; i < 22; i++) {
      const cx = rand() * L.W * 0.9, cy = L.H * (0.25 + rand() * 0.7), len = rr(12, 60), th = rand() < 0.5 ? 1 : 2;
      const warmth = cy / L.H; // lower clouds are lit more warmly
      for (let k = 0; k < 3; k++) {
        const sx = cx + rr(-len * 0.3, len * 0.3), sy = Math.round(cy + k - 1), sl = len * (k === 1 ? 1 : rr(0.3, 0.7));
        for (let x = 0; x < sl; x++) {
          for (let t = 0; t < th; t++) {
            const xx = Math.round(sx + x), yy = sy + t;
            if (xx > L.W - 6 - rand() * 20) continue;
            if (yy < 0 || yy >= L.H) continue;
            const edge = x < 2 || x > sl - 3;
            if (edge && rand() < 0.5) continue;
            let c = k === 0 ? top : k === 1 ? mid : (warmth > 0.6 ? warm : under);
            if (k === 1 && warmth > 0.7 && t === th - 1) c = under;
            L.set(xx, yy, c, k === 1 ? 200 : 150);
          }
        }
      }
    }
    const m = new THREE.Mesh(new THREE.PlaneGeometry(70, 22),
      new THREE.MeshBasicMaterial({ map: layerTexture(THREE, L), transparent: true, depthWrite: false, fog: false, opacity: 0.85 }));
    m.position.set(-27, 19, -121);
    parent.add(m);
    return m;
  })();

  // ---- Stars: single pixels that twinkle at their own pace, thinning towards the horizon.
  const starUniforms = { time: { value: 0 }, wink: { value: 0 }, winkI: { value: 3 } };
  {
    const p = [], ph = [], cl = [];
    const tint = [[1, 0.96, 0.86], [0.85, 0.9, 1], [1, 0.85, 0.75], [1, 1, 1]];
    for (let i = 0; i < 700; i++) {
      const x = rr(-58, 72), y = rr(14, 60);
      if (rand() > (y - 14) / 22) continue;     // fewer stars low in the sky
      p.push(x, y, -123);
      ph.push(rr(0, 100));
      const t = tint[Math.floor(rand() * tint.length)], b = rr(0.45, 1);
      cl.push(t[0] * b, t[1] * b, t[2] * b);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('phase', new THREE.Float32BufferAttribute(ph, 1));
    g.setAttribute('tint', new THREE.Float32BufferAttribute(cl, 3));
    const m = new THREE.ShaderMaterial({
      uniforms: starUniforms, transparent: true, depthWrite: false, fog: false,
      vertexShader: `attribute float phase; attribute vec3 tint; uniform float time; varying vec3 vC;
        void main(){ float s = sin(time * (0.5 + fract(phase) * 1.8) + phase * 7.0);
          vC = tint * (0.6 + 0.4 * s) + vec3(0.0); gl_PointSize = 1.0;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `varying vec3 vC; void main(){ gl_FragColor = vec4(vC, 1.0); }`,
      blending: THREE.AdditiveBlending,
    });
    parent.add(new THREE.Points(g, m));
  }

  // ---- Sparkle stars: a bright pixel with four arms that grow and shrink.
  {
    const spots = [[-36, 39.9], [-25.7, 32.6], [2.1, 33.1], [-8.7, 39], [25.2, 37.5], [59.5, 13.5], [15.7, 39.4], [-16.2, 22], [59, 35.4], [-30.4, 26.3]];
    const p = [], ph = [], ix = [];
    spots.forEach(([x, y], i) => { p.push(x, y, -122); ph.push(rr(0, 6.28)); ix.push(i); });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('phase', new THREE.Float32BufferAttribute(ph, 1));
    g.setAttribute('idx', new THREE.Float32BufferAttribute(ix, 1));
    const m = new THREE.ShaderMaterial({
      uniforms: starUniforms, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute float phase; attribute float idx; uniform float time; uniform float wink; uniform float winkI;
        varying float vArm; varying float vW;
        void main(){ float s = 0.5 + 0.5 * sin(time * (0.7 + fract(phase * 3.1) * 0.6) + phase);
          vW = abs(idx - winkI) < 0.5 ? wink : 0.0;
          vArm = max(floor(s * s * 3.0 + 0.5), floor(vW * 3.0 + 0.5)); gl_PointSize = 7.0;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `varying float vArm; varying float vW;
        void main(){ vec2 p = floor(gl_PointCoord * 7.0) - 3.0; float a = abs(p.x), b = abs(p.y);
          float on = 0.0;
          if (a + b == 0.0) on = 1.0;
          else if ((a == 0.0 || b == 0.0) && max(a, b) <= vArm) on = max(a, b) == vArm && vArm > 1.0 ? 0.45 : 0.8;
          else if (a == 1.0 && b == 1.0 && vArm >= 2.0) on = 0.25;
          if (on == 0.0) discard;
          gl_FragColor = vec4(vec3(1.0, 0.95, 0.85) * on * (1.0 + vW * 1.5), 1.0); }`,
    });
    parent.add(new THREE.Points(g, m));
  }

  // ---- The moon, high over the left pane (clear of the name and links), with a faint
  // stepped halo. A waxing crescent unless asked for another phase (setMoon); the
  // fuller it is, the stronger its halo and the light on the lake.
  const MOON_X = -7, MOON_Y = 28;
  const moonL = canvasLayer({ x0: 0, x1: 18 / TPU, yBase: 0, yTop: 18 / TPU });
  const moonTex = layerTexture(THREE, moonL);
  const moonMesh = new THREE.Mesh(new THREE.PlaneGeometry(18 / TPU, 18 / TPU),
    new THREE.MeshBasicMaterial({ map: moonTex, transparent: true, alphaTest: 0.5, fog: false }));
  moonMesh.position.set(MOON_X, MOON_Y, -118);
  parent.add(moonMesh);
  const halo = glow(THREE, 0x8a78c8, 0.32, 3);
  halo.scale.set(16, 16, 1);
  halo.position.set(MOON_X + 0.5, MOON_Y, -118.5);
  parent.add(halo);
  let moonPhase = 'waxing crescent', moonlight = 0;
  // The darker seas, seen once more than a crescent is lit: [x, y, radius] in texels.
  const MARIA = [[6.2, 6, 1.9], [9.8, 5.2, 1.4], [7.2, 10.4, 2.1], [11.2, 9.2, 1.3], [4.6, 9.4, 1.1]];
  setMoon(moonPhase);

  function setMoon(phase) {
    const P = MOON_PHASES[phase];
    if (!P) return moonPhase;
    moonPhase = phase;
    const L = moonL;
    L.data.fill(0);
    const lit = hex(0xfff0c0), mid = hex(0xf6d494), dim = hex(0xd8a878), mare = hex(0xf0d8a8);
    // Sunlight comes from the lower right (waxing) or the upper left (waning), as on the crescent.
    const sx = 0.812 * P.side, sy = 0.583 * P.side;
    for (let y = 0; y < 18; y++) for (let x = 0; x < 18; x++) {
      const dx = x - 8.5, dy = y - 8.5, d = Math.hypot(dx, dy);
      if (d > 8.2) continue;
      if (P.crescent) {
        // The original crescent (mirrored for a waning one): the disc less a shifted disc.
        const mx = P.side > 0 ? x : 17 - x, my = P.side > 0 ? y : 17 - y;
        const d2 = Math.hypot(mx - 5.3, my - 6.2);
        if (d2 > 7.4) L.set(x, y, d2 < 8.6 ? dim : d > 7.2 ? mid : lit);
        continue;
      }
      if (P.k > 1) {   // new moon: only a faint, dark disc
        L.set(x, y, d > 7.2 ? hex(0x4a447e) : hex(0x2e2a5c));
        continue;
      }
      // Along the sunlight (a) and across it (b), as fractions of the radius.
      const a = (dx * sx + dy * sy) / 8.2, b = (-dx * sy + dy * sx) / 8.2;
      const edge = a - P.k * Math.sqrt(Math.max(0, 1 - b * b));
      if (edge < 0) continue;
      const sea = MARIA.some(([mx, my, r]) => Math.hypot(x - mx, y - my) < r);
      L.set(x, y, edge < 0.14 ? dim : d > 7.2 ? mid : sea ? mare : lit);
    }
    moonTex.image.getContext('2d').putImageData(new ImageData(L.data, L.W, L.H), 0, 0);
    moonTex.needsUpdate = true;
    // Halo and moonlight: as today for the crescent, stronger towards full, none at new.
    const f = P.lit, more = Math.max(0, f - 0.25) / 0.75;
    halo.visible = f > 0;
    halo.material.uniforms.strength.value = 0.32 + 0.26 * more;
    halo.scale.set(16 + 9 * more, 16 + 9 * more, 1);
    moonlight = more;
    return phase;
  }

  // ---- Shooting stars: short streaks with fading tails, now and then, or on request;
  // a meteor shower sends many from one radiant. A fixed pool of streaks drawn as one
  // LineSegments (head bright, tail dim; the colour scales them out, as it's additive).
  // Nothing allocated per frame; hidden while the sky is still.
  const POOL = 16;
  const streaks = Array.from({ length: POOL }, () => ({ t: -1, life: 0.8, x: 0, y: 0, vx: 0, vy: 0, len: 5, b: 1, warm: 0 }));
  const sPos = new Float32Array(POOL * 6), sCol = new Float32Array(POOL * 6);
  const sg = new THREE.BufferGeometry();
  const sPosA = new THREE.BufferAttribute(sPos, 3).setUsage(THREE.DynamicDrawUsage);
  const sColA = new THREE.BufferAttribute(sCol, 3).setUsage(THREE.DynamicDrawUsage);
  sg.setAttribute('position', sPosA); sg.setAttribute('color', sColA);
  const streak = new THREE.LineSegments(sg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, fog: false, blending: THREE.AdditiveBlending, depthWrite: false }));
  streak.visible = false;
  streak.frustumCulled = false;
  parent.add(streak);
  const shooting = { next: 9, live: 0 };
  // A meteor shower: meteors fly out from a radiant high on the right, for a few seconds.
  const RADIANT = { x: 58, y: 62 };
  const shower = { left: 0, next: 0 };

  // Launch one streak (head at x, y, moving at vx, vy). Returns false if the pool is full.
  function launch(x, y, vx, vy, len, life, b = 1, warm = 0) {
    const S = streaks.find(q => q.t < 0);
    if (!S) return false;
    Object.assign(S, { t: 0, x, y, vx, vy, len, life, b, warm });
    shooting.live++;
    streak.visible = true;
    return true;
  }
  // The classic: down and to the left, quick.
  function startShooting(fast) {
    return launch(fast ? rr(-5, 40) : rr(-30, 60), fast ? rr(31, 37) : rr(32, 50), -30, -12, 5.4, 0.8);
  }
  function shoot() { return startShooting(true); }
  function meteor() {
    // Somewhere over the visible sky (in landscape the frame's top edge runs from about
    // y 36 over the moon to 50 at the right), flying straight away from the radiant.
    const x = rr(-42, 66), y = rr(21, 37) + Math.max(0, x) * 0.2 + (rand() < 0.25 ? rr(0, 14) : 0);
    let dx = x - RADIANT.x, dy = y - RADIANT.y;
    const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
    const speed = rr(26, 44), life = rr(0.45, 0.9), bright = rand() < 0.2;
    return launch(x, y, dx * speed, dy * speed, rr(4, 7.5) * (bright ? 1.4 : 1), life, bright ? 1.2 : rr(0.7, 0.95), rand() < 0.3 ? 1 : 0);
  }
  function startShower(seconds = 9) {
    if (shower.left > 0) { shower.left = Math.max(shower.left, seconds); return 'busy'; }
    shower.left = seconds; shower.next = 0;
    return 'started';
  }
  function updateStreaks(dt) {
    if (shower.left > 0) {
      shower.left -= dt; shower.next -= dt;
      // Thick in the middle of the shower, a few stragglers at the ends.
      while (shower.next <= 0 && shower.left > 0) { meteor(); shower.next += rr(0.03, 0.16); }
    }
    if (!shooting.live) return;
    for (let i = 0; i < POOL; i++) {
      const S = streaks[i], o = i * 6;
      if (S.t < 0) continue;
      S.t += dt;
      const k = S.t / S.life;
      if (k >= 1) { S.t = -1; shooting.live--; for (let j = 0; j < 6; j++) sCol[o + j] = 0; continue; }
      S.x += S.vx * dt; S.y += S.vy * dt;
      const sp = Math.hypot(S.vx, S.vy) || 1, tail = S.len * Math.min(1, k * 3);
      const f = Math.sin(Math.min(1, k) * Math.PI) * S.b;
      sPos[o] = S.x; sPos[o + 1] = S.y; sPos[o + 2] = -121;
      sPos[o + 3] = S.x - S.vx / sp * tail; sPos[o + 4] = S.y - S.vy / sp * tail; sPos[o + 5] = -121;
      // Head: warm white (or a faint green for some); tail: a dim violet.
      sCol[o] = f * (S.warm ? 0.75 : 1); sCol[o + 1] = f * 0.97; sCol[o + 2] = f * (S.warm ? 0.7 : 0.88);
      sCol[o + 3] = f * 0.3; sCol[o + 4] = f * 0.25; sCol[o + 5] = f * 0.5;
    }
    sPosA.needsUpdate = true; sColA.needsUpdate = true;
    if (!shooting.live) streak.visible = false;
  }

  // ---- A satellite, a dim dot crossing the sky slowly.
  const satG = new THREE.BufferGeometry();
  satG.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0], 3));
  const sat = new THREE.Points(satG, new THREE.PointsMaterial({ color: 0xcfc8e8, size: 1, sizeAttenuation: false, fog: false }));
  sat.visible = false;
  parent.add(sat);
  const satState = { t: -1, next: 25, dur: 50, y0: 0, y1: 0 };

  // ---- The space station: a bright steady point (a pixel with faint arms)
  // and a strobe trailing it that double-blinks. It rises in the west, arcs
  // across and reddens as it slips into the Earth's shadow.
  const issG = new THREE.BufferGeometry();
  issG.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0], 3));
  const issU = { bright: { value: 0 }, strobe: { value: 0 }, tint: { value: new THREE.Vector3(1, 0.97, 0.9) } };
  const issPoint = new THREE.Points(issG, new THREE.ShaderMaterial({
    uniforms: issU, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
    vertexShader: `void main(){ gl_PointSize = 8.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float bright, strobe; uniform vec3 tint;
      void main(){ vec2 p = abs(floor(gl_PointCoord * 8.0) - 3.5); float a = max(p.x, p.y), m = min(p.x, p.y);
        vec2 q = floor(gl_PointCoord * 8.0) - 3.5;
        vec3 c = vec3(0.0);
        if (a == 0.5) c = tint * bright;                                   // a 2x2 core
        else if (a == 1.5 && m == 0.5) c = tint * bright * 0.3;            // soft edge
        else if (q.x == -2.5 && q.y == 1.5) c = vec3(1.0, 0.3, 0.26) * strobe;
        if (max(c.r, max(c.g, c.b)) <= 0.0) discard;
        gl_FragColor = vec4(c, 1.0); }`,
  }));
  issPoint.visible = false;
  issPoint.frustumCulled = false;
  parent.add(issPoint);
  const iss = { t: -1, dur: 11 };
  // Low enough to cross the short landscape sky, over the name in the right pane.
  const ISS_PATH = { x0: -46, x1: 68, y0: 23, y1: 26, arc: 9 };
  function startISS() {
    if (iss.t >= 0) return 'busy';
    iss.t = 0; issPoint.visible = true;
    // The satellite gives way.
    if (satState.t >= 0) { satState.t = -1; sat.visible = false; }
    satState.next = Math.max(satState.next, 30);
    return 'passing';
  }
  function updateISS(dt) {
    if (iss.t < 0) return;
    iss.t += dt;
    const k = iss.t / iss.dur;
    if (k >= 1) { iss.t = -1; issPoint.visible = false; return; }
    const { x0, x1, y0, y1, arc } = ISS_PATH;
    issPoint.position.set(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k + arc * Math.sin(k * Math.PI), -122.4);
    // Brightens as it rises; the last stretch reddens and fades.
    const rise = Math.min(1, k / 0.12), set = Math.max(0, (k - 0.78) / 0.22);
    issU.bright.value = rise * (1 - set * set);
    issU.tint.value.set(1, 0.97 - 0.45 * set, 0.9 - 0.75 * set);
    const ph = iss.t % 1.3;
    issU.strobe.value = (ph < 0.06 || (ph > 0.16 && ph < 0.22)) ? Math.min(1, rise * 1.5) * (1 - set) : 0;
  }

  function update(t, dt) {
    starUniforms.time.value = t;
    clouds.position.x = -27 + Math.sin(t * 0.01) * 0.6;   // a barely-there drift
    // Now and then a shooting star by itself (not during a shower).
    shooting.next -= dt;
    if (shooting.next < 0 && shower.left <= 0) { if (!shooting.live) startShooting(false); shooting.next = rr(14, 40); }
    updateStreaks(dt);
    satState.next -= dt;
    if (satState.next < 0 && satState.t < 0 && iss.t < 0) { satState.t = 0; satState.y0 = rr(38, 52); satState.y1 = satState.y0 + rr(-8, 4); sat.visible = true; }
    if (satState.t >= 0) {
      satState.t += dt;
      const k = satState.t / satState.dur;
      sat.position.set(-60 + 132 * k, satState.y0 + (satState.y1 - satState.y0) * k, -122.5);
      sat.material.opacity = 1;
      if (k >= 1) { satState.t = -1; satState.next = rr(60, 140); sat.visible = false; }
    }
    updateISS(dt);
    if (winkT !== null) {
      winkT += dt;
      if (winkT < 0) return;
      const k = winkT / WINK;
      starUniforms.wink.value = k < 0.55 ? Math.sin(Math.PI * k / 0.55) : k < 0.6 || k >= 1 ? 0 : 0.6 * Math.sin(Math.PI * (k - 0.6) / 0.4);
      if (k >= 1) winkT = null;
    }
  }
  // xyzzy: one sparkle star (over the mountain's second peak) winks: bright, then a smaller second blink.
  // It waits a moment first, so a seated visitor has leant back from the screen to see it.
  const WINK = 1.6;
  let winkT = null;
  function wink() { winkT = -1; return true; }
  const PHASES = Object.keys(MOON_PHASES);
  return {
    update, shoot, iss: startISS, wink,
    // A meteor shower for some seconds: 'started', or 'busy' (one is on; it runs longer).
    shower: startShower,
    // The moon: a phase name from MOON_PHASES, or 'next'. Returns the phase now showing.
    moon: phase => setMoon(phase === 'next' ? PHASES[(PHASES.indexOf(moonPhase) + 1) % PHASES.length] : phase),
    moonPhase: () => moonPhase,
    // 0 for the crescent (or less), up to 1 at full: for the light on the lake.
    moonlight: () => moonlight,
    // True while an on-demand sight is in the sky.
    busy: () => iss.t >= 0 || shooting.live > 0 || shower.left > 0 || winkT !== null,
  };
}

// A soft glow quad (unit size), its falloff in a few dithered steps. Additive.
export function glow(THREE, color, strength = 0.5, steps = 3) {
  const c = new THREE.Vector3(...hex(color).map(v => v / 255));
  const m = new THREE.ShaderMaterial({
    uniforms: { color: { value: c }, strength: { value: strength } },
    transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform vec3 color; uniform float strength; varying vec2 vUv;
      float bay(vec2 p){ int x = int(mod(p.x, 4.0)), y = int(mod(p.y, 4.0)); int i = y * 4 + x;
        float b[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.); return (b[i] + 0.5) / 16.0; }
      void main(){ float d = length(vUv - 0.5) * 2.0; float f = clamp(1.0 - d, 0.0, 1.0); f = f * f;
        f = floor(f * ${steps.toFixed(1)} + bay(gl_FragCoord.xy)) / ${steps.toFixed(1)};
        if (f <= 0.0) discard;
        gl_FragColor = vec4(color * f * strength, 1.0); }`,
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m);
}
