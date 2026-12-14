// The night sky: a gradient backdrop, twinkling stars, the moon and an
// occasional shooting star. Lives in the outside group (full-scale units).
export function buildSky(kit, parent) {
  const { THREE, rand, rr, col, canvasTex } = kit;

  // Gradient backdrop, lighter and warmer towards the horizon.
  {
    const g = new THREE.PlaneGeometry(320, 110, 1, 22);
    const pos = g.attributes.position, colors = [];
    const stops = [[-12, col(0x8a5a96)], [4, col(0x6a4d92)], [18, col(0x41347a)], [42, col(0x221d52)], [100, col(0x141136)]];
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i) + 43;
      let k = 0; while (k < stops.length - 2 && y > stops[k + 1][0]) k++;
      const [y0, c0] = stops[k], [y1, c1] = stops[k + 1];
      c.copy(c0).lerp(c1, Math.min(1, Math.max(0, (y - y0) / (y1 - y0))));
      colors.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    const sky = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
    sky.position.set(0, 43, -125);
    parent.add(sky);
  }

  // Stars: single pixels (a few doubled) that twinkle at their own pace.
  const starUniforms = { time: { value: 0 } };
  {
    const n = 420, p = [], ph = [], sz = [];
    for (let i = 0; i < n; i++) {
      p.push(rr(-150, 150), rr(6, 95), -120);
      ph.push(rr(0, Math.PI * 2));
      sz.push(rand() < 0.08 ? 2 : 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('phase', new THREE.Float32BufferAttribute(ph, 1));
    g.setAttribute('size', new THREE.Float32BufferAttribute(sz, 1));
    const m = new THREE.ShaderMaterial({
      uniforms: starUniforms, transparent: true, depthWrite: false, fog: false,
      vertexShader: `attribute float phase; attribute float size; uniform float time; varying float vA;
        void main(){ vA = 0.55 + 0.45 * sin(time * (0.6 + fract(phase) * 1.6) + phase * 7.0);
          gl_PointSize = size; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `varying float vA; void main(){ gl_FragColor = vec4(vec3(1.0, 0.96, 0.86), vA); }`,
    });
    parent.add(new THREE.Points(g, m));
  }

  // A crescent moon.
  {
    const tex = canvasTex(16, 16, (g) => {
      g.fillStyle = '#ffe9b0';
      g.beginPath(); g.arc(8, 8, 7, 0, Math.PI * 2); g.fill();
      g.globalCompositeOperation = 'destination-out';
      g.beginPath(); g.arc(4.5, 6, 7, 0, Math.PI * 2); g.fill();
    });
    const moon = new THREE.Mesh(new THREE.PlaneGeometry(5, 5), new THREE.MeshBasicMaterial({ map: tex, transparent: true, fog: false }));
    moon.position.set(58, 52, -118);
    parent.add(moon);
  }

  // Shooting star: a short streak, hidden most of the time.
  const shooting = { t: -1, next: 14 };
  const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(-4, -1.6, 0)]);
  const streak = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xfff6d8, transparent: true, opacity: 0, fog: false }));
  parent.add(streak);

  function update(t, dt) {
    starUniforms.time.value = t;
    shooting.next -= dt;
    if (shooting.next < 0 && shooting.t < 0) { shooting.t = 0; streak.position.set(rr(-30, 50), rr(30, 50), -110); }
    if (shooting.t >= 0) {
      shooting.t += dt;
      const k = shooting.t / 0.9;
      streak.position.x -= dt * 26; streak.position.y -= dt * 10;
      streak.material.opacity = Math.sin(Math.min(1, k) * Math.PI) * 0.9;
      if (k >= 1) { shooting.t = -1; shooting.next = rr(18, 45); streak.material.opacity = 0; }
    }
  }
  return { update };
}
