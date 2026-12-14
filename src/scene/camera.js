// The camera: orthographic, looking at the desk from the left at a gentle
// angle, with two framings (wide and tall). It holds still: it only moves
// when the window is resized.
//
// While tuning, the URL can override: yaw, pitch, vh (view height), tx/ty/tz (target).
import * as THREE from './three.js';

export function createCamera(params) {
  const num = (k, d) => (params.has(k) ? Number(params.get(k)) : d);
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -200, 200);
  const view = { yaw: 0, pitch: 0, viewH: 8, target: new THREE.Vector3(), aspect: 1 };

  // Choose the framing for a canvas of w x h pixels.
  function frame(w, h, portrait) {
    const aspect = w / h;
    view.aspect = aspect;
    view.yaw = num('yaw', -14);
    view.pitch = num('pitch', 0.28);
    if (portrait) {
      // Hold the desk width steady as phone browser bars change height.
      // Limit the pullback on very tall phones and keep sky above the desk on tablets.
      const height = THREE.MathUtils.clamp(7.5 / aspect, 11.6, 15);
      view.viewH = num('vh', height);
      view.target.set(num('tx', 0.32), num('ty', 2.85), num('tz', 0));
    } else {
      view.viewH = num('vh', 6.85) * Math.max(1, 1.6 / aspect);
      // Show the floor under the furniture as the desktop view grows taller.
      const drop = 0.46 * (1 - THREE.MathUtils.smoothstep(aspect, 0.8, 1.12));
      view.target.set(num('tx', 0.9), num('ty', 2.34 - drop), num('tz', 0));
    }
    const yaw = THREE.MathUtils.degToRad(view.yaw);
    const pitch = Math.atan(view.pitch);
    const viewW = view.viewH * view.aspect;
    camera.left = -viewW / 2; camera.right = viewW / 2; camera.top = view.viewH / 2; camera.bottom = -view.viewH / 2;
    const dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    camera.position.copy(view.target).addScaledVector(dir, 60);
    camera.lookAt(view.target);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  return { camera, frame, num };
}
