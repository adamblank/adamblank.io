// The camera: orthographic, looking at the desk from the left at a gentle
// angle, with two framings (wide and tall) and a little parallax from a slow
// drift and, on desktop, the mouse.
//
// While tuning, the URL can override: yaw, pitch, vh (view height), tx/ty/tz (target).
import * as THREE from './three.js';

export function createCamera(params) {
  const num = (k, d) => (params.has(k) ? Number(params.get(k)) : d);
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -200, 200);
  const view = { yaw: 0, pitch: 0, viewH: 8, target: new THREE.Vector3(), aspect: 1 };
  const look = { x: 0, y: 0, sx: 0, sy: 0 };   // pointer position (-1..1) and its smoothed value

  addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    look.x = e.clientX / innerWidth * 2 - 1;
    look.y = e.clientY / innerHeight * 2 - 1;
  });

  // Choose the framing for a canvas of w x h pixels.
  function frame(w, h, portrait) {
    const aspect = w / h;
    view.aspect = aspect;
    view.yaw = num('yaw', -14);
    view.pitch = num('pitch', 0.28);
    if (portrait) {
      view.viewH = num('vh', 9.5) * Math.min(1.25, Math.max(1, 0.46 / aspect));
      view.target.set(num('tx', -2.2), num('ty', 2.6), num('tz', 0));
    } else {
      view.viewH = num('vh', 7.4) * Math.max(1, 1.6 / aspect);
      view.target.set(num('tx', 0.6), num('ty', 2.6), num('tz', 0));
    }
    aim(0, 0);
  }

  // Point the camera, offset by a small yaw and pitch (degrees).
  function aim(dYaw, dPitch) {
    const yaw = THREE.MathUtils.degToRad(view.yaw + dYaw);
    const pitch = Math.atan(view.pitch) + THREE.MathUtils.degToRad(dPitch);
    const viewW = view.viewH * view.aspect;
    camera.left = -viewW / 2; camera.right = viewW / 2; camera.top = view.viewH / 2; camera.bottom = -view.viewH / 2;
    const dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    camera.position.copy(view.target).addScaledVector(dir, 60);
    camera.lookAt(view.target);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  // Parallax: ease towards the mouse, plus a very slow drift.
  function update(t, dt) {
    if (dt <= 0) return false;
    const k = 1 - Math.exp(-dt * 2.5);
    look.sx += (look.x - look.sx) * k; look.sy += (look.y - look.sy) * k;
    aim(look.sx * 2.5 + Math.sin(t * 0.11) * 1.2, -look.sy * 1.2 + Math.sin(t * 0.07) * 0.4);
    return true;
  }

  return { camera, frame, update, num };
}
