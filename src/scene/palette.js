// Colour palettes for the whole scene. The scene itself is recoloured in WebGL:
// after each frame is drawn, the canvas is copied to a texture and drawn back
// through a palette shader (one extra draw call, only while a palette is on).
// CSS filters on a WebGL canvas aren't dependable everywhere (Safari skips SVG
// ones), so they only do the light work: the CRT's text overlay, the still,
// and noir's grain and vignette (index.html, keyed on body[data-palette]).
//   noir     black and white, a little more contrast (+ grain and a vignette in CSS)
//   gameboy  the classic handheld's four greens, #0f380f to #9bbc0f, with a light
//            ordered dither at the band edges
// The name, the links and the standing console keep their own colours.
import * as THREE from './three.js';

export const PALETTES = ['color', 'noir', 'gameboy'];
const MODE = { noir: 1, gameboy: 2 };

const fragmentShader = /* glsl */ `
  uniform sampler2D frame;
  uniform vec2 size;
  uniform int mode;
  float bayer4(vec2 p) {
    int x = int(mod(p.x, 4.0)), y = int(mod(p.y, 4.0));
    int i = x + y * 4;
    int m[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);
    return (float(m[i]) + 0.5) / 16.0;
  }
  void main() {
    vec3 c = texture2D(frame, gl_FragCoord.xy / size).rgb;   // the canvas's own (sRGB) values
    float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
    if (mode == 1) {
      float g = clamp(((l - 0.5) * 1.35 + 0.5) * 1.12, 0.0, 1.0);
      gl_FragColor = vec4(vec3(g), 1.0);
      return;
    }
    // Brightness spread so the night's darks use all four shades.
    float s = l * 1.6 + (bayer4(gl_FragCoord.xy) - 0.5) * 0.06;
    vec3 col = s < 0.25 ? vec3(0.059, 0.220, 0.059) : s < 0.5 ? vec3(0.188, 0.384, 0.188)
      : s < 0.75 ? vec3(0.545, 0.675, 0.059) : vec3(0.608, 0.737, 0.059);
    gl_FragColor = vec4(col, 1.0);
  }`;

export function createPalette(renderer, el = document.body) {
  let current = 'color', tex = null;
  const material = new THREE.ShaderMaterial({
    uniforms: { frame: { value: null }, size: { value: new THREE.Vector2() }, mode: { value: 0 } },
    vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader, depthTest: false, depthWrite: false,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  const pass = new THREE.Scene();
  pass.add(quad);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  return {
    get: () => current,
    // Returns the palette now showing; an unknown name changes nothing.
    set(name) {
      if (!PALETTES.includes(name)) return current;
      current = name;
      if (name === 'color') { delete el.dataset.palette; tex?.dispose(); tex = null; } else el.dataset.palette = name;
      material.uniforms.mode.value = MODE[name] || 0;
      return current;
    },
    // After the scene is drawn: recolour the frame (w × h, the canvas's drawing size).
    draw(w, h) {
      if (current === 'color') return;
      if (!tex || tex.image.width !== w || tex.image.height !== h) {
        tex?.dispose();
        tex = new THREE.FramebufferTexture(w, h);
        tex.minFilter = tex.magFilter = THREE.NearestFilter;
      }
      renderer.copyFramebufferToTexture(tex);
      material.uniforms.frame.value = tex;
      material.uniforms.size.value.set(w, h);
      const { calls, triangles } = renderer.info.render;   // keep the scene's counts in the stats
      renderer.render(pass, cam);
      renderer.info.render.calls += calls; renderer.info.render.triangles += triangles;
    },
  };
}
