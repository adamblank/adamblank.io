// The scene's side of the Cabin OS host (see src/os/README.md, "The host"):
// the commands that reach out of the CRT and change the scene. Each call
// returns at once; the effect plays out over the next seconds. requestFrame
// wakes a paused scene, and active() tells main.js to keep drawing frames
// while any effect is still playing.
export function createControls({ lamp, heater, lake, sky, train, fireworks, cube, requestFrame = () => {} }) {
  const pick = (current, on) => (on === undefined ? !current : !!on);
  const kick = result => { requestFrame(); return result; };
  return {
    lamp: on => kick(lamp.setOn(pick(lamp.isOn(), on))),
    heater: on => kick(heater.setOn(pick(heater.isOn(), on))),
    townLights: on => kick(lake.setTown(pick(lake.townOn(), on))),
    firework: (n = 1) => kick(fireworks.fire(n)),
    train: () => kick(train.send()),
    iss: () => kick(sky.iss()),
    shootingStar: () => kick(sky.shoot()),
    // The Rubik's Cube: 'shuffle' | 'solve' | 'state' (see rubiks.js).
    cube: action => kick(cube.act(action)),
    // Not part of the host: for main.js.
    active: () => lamp.busy() || heater.busy() || lake.busy() || fireworks.active() || train.busy() || sky.busy() || cube.busy(),
  };
}
