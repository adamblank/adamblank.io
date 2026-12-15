// Snow on the windowsill: while it snows, a soft drift builds up along the
// outer edge of the sill (beyond the glass), first in the corners of each pane
// and in their middles, then all along; when the snow stops it slowly melts,
// the thin stretches going first, with a darker, wet look as it goes.
//
// One mesh, a box strip lit by the room's lights like the sill under it,
// raised per vertex in the shader from a height profile and the drift's level.
// Hidden (no draw call) while the sill is bare.
import { WIN } from '../layout.js';

const BUILD = 45;    // seconds of snowfall to reach full depth
const MELT = 60;     // seconds to melt from full depth
const MAX_H = 0.16;  // the deepest drift, in room units (the sill board is 0.17 thick)

export function buildSillSnow(kit, parent) {
  const { THREE, rr, toon } = kit;
  const sillY = WIN.y0 + 0.12;
  // The panes' open stretches of sill: from the jamb to the centre post, and past it.
  const panes = [[WIN.x0 + 0.2, WIN.mullionX - 0.13], [WIN.mullionX + 0.13, WIN.x1]];
  const x0 = panes[0][0], x1 = panes[1][1];
  // Depth: the back of the sill (z -1.51) to about where the glass would be.
  const zBack = WIN.z - 0.5, zFront = WIN.z - 0.08;

  // A height profile, 0..1, sampled along x: deep in the corners and the middle of
  // each pane, lumpy, nothing where the post stands.
  const N = 220;
  const g = new THREE.BoxGeometry(x1 - x0, 1, zFront - zBack, N, 1, 2);
  g.translate((x0 + x1) / 2, 0.5, (zBack + zFront) / 2);
  const pos = g.attributes.position, prof = new Float32Array(pos.count);
  const bumps = Array.from({ length: 60 }, () => [rr(x0, x1), rr(0.25, 0.9), rr(0.05, 0.16)]);
  // Mounds: the middle of the left pane, and along the right one (it runs on out of view).
  const mounds = [[(panes[0][0] + panes[0][1]) / 2, 0.55], [4.4, 0.5], [8.5, 0.55], [13, 0.5], [18, 0.5], [24, 0.5]];
  const p = x => {
    const pane = panes.find(([a, b]) => x >= a - 1e-3 && x <= b + 1e-3);
    if (!pane) return 0;
    const [a, b] = pane, d = Math.min(x - a, b - x);
    // Piled against the frame in the corners, heaped in mounds, thin between.
    let v = 0.2 + 0.8 * Math.exp(-d / 0.3);
    for (const [c, w] of mounds) v = Math.max(v, 0.85 * Math.exp(-(((x - c) / w) ** 2)) + 0.1);
    for (const [c, k, s] of bumps) v += 0.16 * k * Math.exp(-(((x - c) / s) ** 2) * 0.5);
    v -= 0.08;
    // Rounded off right at the frame.
    return Math.max(0, Math.min(1, v)) * Math.min(1, 0.4 + d / 0.06);
  };
  for (let i = 0; i < pos.count; i++) prof[i] = p(pos.getX(i));
  g.setAttribute('prof', new THREE.BufferAttribute(prof, 1));

  const u = { level: { value: 0 }, wet: { value: 0 } };
  const mat = toon(0xffffff, { emissive: 0x2a2a48 });   // snow keeps a little of the night's glow
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = `attribute float prof; uniform float level; varying float vH, vFront;\n` + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      // Full height where the profile is deep; thin stretches only once the level is high,
      // so drifts build in the corners first and melt there last.
      float hgt = ${MAX_H.toFixed(3)} * max(0.0, prof + level - 1.0);
      // The front lower than the back: a drift leaning on the glass.
      float front = clamp((position.z - (${zBack.toFixed(3)})) / ${(zFront - zBack).toFixed(3)}, 0.0, 1.0);
      transformed.y = ${sillY.toFixed(3)} + position.y * hgt * (1.0 - 0.55 * front * front) - 0.004;
      vH = hgt / ${MAX_H.toFixed(3)};
      vFront = normal.z;`);
    sh.fragmentShader = `uniform float wet; varying float vH, vFront;\n` + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      // The face towards the room is in its own shadow: a cooler lavender under the bright top.
      diffuseColor.rgb *= mix(vec3(1.0), vec3(0.7, 0.68, 0.86), clamp(vFront, 0.0, 1.0));
      // Melting: thin parts go grey-blue and wet first.
      diffuseColor.rgb *= mix(vec3(1.0), vec3(0.62, 0.64, 0.78), wet * (1.0 - smoothstep(0.1, 0.6, vH)));`);
  };
  mat.customProgramCacheKey = () => 'sill-snow';
  const mesh = new THREE.Mesh(g, mat);
  mesh.visible = false;
  mesh.frustumCulled = false;
  parent.add(mesh);

  let level = 0, wet = 0;
  // snowing: whether flakes are falling right now (from snow.js).
  function update(t, dt = 0, snowing = false) {
    if (snowing) { level = Math.min(1, level + dt / BUILD); wet = Math.max(0, wet - dt / 4); }
    else if (level > 0) { level = Math.max(0, level - dt / MELT); wet = Math.min(1, wet + dt / 6); }
    mesh.visible = level > 0.02;
    u.level.value = level;
    u.wet.value = wet;
  }
  return {
    update,
    level: () => level,
    // Debugging and stills: set the drift's depth (0..1) at once.
    setLevel(v) { level = Math.max(0, Math.min(1, v)); update(0, 0, false); },
  };
}
