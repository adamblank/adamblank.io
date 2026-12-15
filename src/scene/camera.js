// The camera: orthographic, looking at the desk from the left at a gentle
// angle, with two framings (wide and tall). It holds still, except when the
// visitor sits down at the computer: then it eases in until the CRT fills most
// of the view, straight on, and eases back out when they stand up.
//
// While tuning, the URL can override: yaw, pitch, vh (view height), tx/ty/tz (target).
import * as THREE from './three.js';

const SEAT_TIME = 0.8;                   // seconds to sit down or stand up

export function createCamera(params) {
  const num = (k, d) => (params.has(k) ? Number(params.get(k)) : d);
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -200, 200);
  const pose = () => ({ yaw: 0, pitch: 0, viewH: 8, target: new THREE.Vector3() });
  const stand = pose(), sit = pose(), view = pose();
  const focus = new THREE.Vector3(-1.3, 1, 0.2);   // the screen's centre (computer.js sets it)
  let aspect = 1, seat = 0, seatTo = 0, lastMs = 0;

  // The room view, for a canvas of the given aspect.
  function standing(portrait) {
    stand.yaw = num('yaw', -14);
    stand.pitch = num('pitch', 0.28);
    if (portrait) {
      // Hold the desk width steady as phone browser bars change height.
      // Limit the pullback on very tall phones and keep sky above the desk on tablets.
      const height = THREE.MathUtils.clamp(7.5 / aspect, 11.6, 15);
      stand.viewH = num('vh', height);
      stand.target.set(num('tx', 0.32), num('ty', 2.85), num('tz', 0));
    } else {
      stand.viewH = num('vh', 6.85) * Math.max(1, 1.6 / aspect);
      // Show the floor under the furniture as the desktop view grows taller.
      const drop = 0.46 * (1 - THREE.MathUtils.smoothstep(aspect, 0.8, 1.12));
      stand.target.set(num('tx', 0.9), num('ty', 2.34 - drop), num('tz', 0));
    }
  }
  // Seated: square on to the screen, which fills most of the view with a little bezel
  // and keyboard around it. On tall screens it sits high, clear of a soft keyboard; on
  // short ones (a phone on its side) the glass fills the height.
  function seated(portrait, h) {
    sit.yaw = 0;
    sit.pitch = 0.06;
    sit.viewH = Math.max(h < 300 ? 1.2 : 1.62, (portrait ? 1.36 : 2.1) / aspect);
    sit.target.copy(focus);
    sit.target.y -= portrait ? 0.2 * sit.viewH : 0.08;
  }

  function apply(v) {
    const yaw = THREE.MathUtils.degToRad(v.yaw);
    const pitch = Math.atan(v.pitch);
    const viewW = v.viewH * aspect;
    camera.left = -viewW / 2; camera.right = viewW / 2; camera.top = v.viewH / 2; camera.bottom = -v.viewH / 2;
    const dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    camera.position.copy(v.target).addScaledVector(dir, 60);
    camera.lookAt(v.target);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
  // Blend the two poses. The zoom is geometric and the screen glides steadily
  // from where it was in the room to the middle of the view.
  const n0 = new THREE.Vector3(), n1 = new THREE.Vector3();
  function blend() {
    const e = seat * seat * (3 - 2 * seat);
    if (e <= 0) return apply(stand);
    if (e >= 1) return apply(sit);
    view.yaw = THREE.MathUtils.lerp(stand.yaw, sit.yaw, e);
    view.pitch = THREE.MathUtils.lerp(stand.pitch, sit.pitch, e);
    view.viewH = Math.exp(THREE.MathUtils.lerp(Math.log(stand.viewH), Math.log(sit.viewH), e));
    n0.subVectors(focus, stand.target).divideScalar(stand.viewH);
    n1.subVectors(focus, sit.target).divideScalar(sit.viewH);
    view.target.copy(focus).addScaledVector(n0.lerp(n1, e), -view.viewH);
    apply(view);
  }

  // Choose the framings for a canvas of w x h pixels.
  function frame(w, h, portrait) {
    aspect = w / h;
    standing(portrait);
    seated(portrait, h);
    blend();
  }

  // Sit (true) or stand (false); `instant` jump-cuts (reduced motion).
  function setSeat(on, instant) {
    seatTo = on ? 1 : 0;
    lastMs = performance.now();
    if (instant) { seat = seatTo; blend(); }
  }
  // Advance the move; returns true while the camera is moving.
  function step(ms = performance.now()) {
    if (seat === seatTo) return false;
    const dt = Math.min(0.25, Math.max(0, ms - lastMs) / 1000);   // a slow frame skips ahead
    lastMs = ms;
    seat = seatTo > seat ? Math.min(seatTo, seat + dt / SEAT_TIME) : Math.max(seatTo, seat - dt / SEAT_TIME);
    blend();
    return true;
  }

  return {
    camera, frame, num, setSeat, step,
    setFocus: v => focus.copy(v),
    seatAmount: () => seat,                  // 0 standing .. 1 seated
    moving: () => seat !== seatTo,
  };
}
