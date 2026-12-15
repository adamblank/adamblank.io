// The scene's side of the Cabin OS host (see src/os/README.md, "The host"):
// the commands that reach out of the CRT and change the scene. Each call
// returns at once; the effect plays out over the next seconds. requestFrame
// wakes a paused scene, and active() tells main.js to keep drawing frames
// while any effect is still playing.
export function createControls({ lamp, heater, lake, sky, train, fireworks, cube, snow, aurora, mist, avalanche, morse, deskItems, palette, requestFrame = () => {} }) {
  const pick = (current, on) => (on === undefined ? !current : !!on);
  const kick = result => { requestFrame(); return result; };
  return {
    lamp: on => kick(lamp.setOn(pick(lamp.isOn(), on))),
    // The lamp's colour: a name from lamp.colours ('amber' is its own; 'reset' means amber),
    // which also switches it on, or nothing to ask. Returns the colour set (unknown names change nothing).
    lampColor: name => {
      if (name === undefined) return lamp.colour();
      if (lamp.setColour(name === 'reset' ? 'amber' : name)) lamp.setOn(true);
      return kick(lamp.colour());
    },
    // The lamp cycles through its colours for that long, then goes back: 'started'.
    lampDisco: (seconds = 15) => kick(lamp.disco(seconds)),
    heater: on => kick(heater.setOn(pick(heater.isOn(), on))),
    townLights: on => kick(lake.setTown(pick(lake.townOn(), on))),
    firework: (n = 1) => kick(fireworks.fire(n)),
    train: () => kick(train.send()),
    // A ghost train glides across the viaduct into the tunnel: 'started' | 'queued' (it waits for the
    // real train to finish its run) | 'busy' (a ghost is already out or waiting).
    ghostTrain: () => kick(train.ghost()),
    iss: () => kick(sky.iss()),
    shootingStar: () => kick(sky.shoot()),
    // xyzzy: one star winks.
    winkStar: () => kick(sky.wink()),
    // Many shooting stars from one radiant, for some seconds: 'started' | 'busy'.
    meteorShower: (seconds = 9) => kick(sky.shower(seconds)),
    // The coffee in the Java mug, which goes down slowly while the page is open: 'refill'
    // ('refilling' | 'full'), 'sip' or 'level' (the default) return how full it is, 0 to 1.
    coffee: (action = 'level') => kick(deskItems.coffee(action)),
    // The Rubik's Cube: 'shuffle' | 'solve' | 'state' (see rubiks.js).
    cube: action => kick(cube.act(action)),
    // Weather: on/off, or undefined to toggle; with seconds, it stops by itself. Returns the new state.
    snow: (on, seconds) => kick(snow.setOn(pick(snow.isOn(), on), seconds)),
    // The northern lights; with seconds, a show that fades out by itself.
    aurora: (on, seconds) => kick(aurora.setOn(pick(aurora.isOn(), on), seconds)),
    // An avalanche down the big peak's snowfield, settling in the trees: 'started' | 'busy'.
    avalanche: () => kick(avalanche.start()),
    // The town's windows blink a message in morse code ('sos' by default; up to 24 characters,
    // unsupported ones dropped): { text, code, seconds } as sent, or 'busy' while one is going.
    morse: message => kick(morse.send(message)),
    // The town throws a party: its windows cycle through festive colours, house by house,
    // and the lake follows. Same convention as fog; with seconds, it winds down by itself.
    party: (on, seconds) => kick(lake.setParty(pick(lake.partyOn(), on), seconds)),
    // Fog over the lake and the viaduct; with seconds, it lifts by itself after that long.
    fog: (on, seconds) => kick(mist.setFog(pick(mist.fogOn(), on), seconds)),
    // The moon: a phase name ('new' … 'waning crescent', see sky.js), 'next', or nothing
    // to ask. Returns the phase showing (unknown names leave it as it is).
    moon: phase => {
      if (phase === undefined) return sky.moonPhase();
      const now = sky.moon(phase);
      lake.setMoonlight(sky.moonlight());
      return kick(now);
    },
    // The whole scene's palette: 'color' (its own), 'noir' or 'gameboy', or nothing to ask.
    // Returns the palette showing (unknown names change nothing). CSS only, no draw calls.
    palette: name => (name === undefined ? palette.get() : kick(palette.set(name))),
    // A read-only snapshot of what the scene is doing, for ps, top and weather.
    state: () => {
      const tr = train.status();
      return { lamp: lamp.isOn(), lampColor: lamp.colour(), heater: heater.isOn(), town: lake.townOn(), party: lake.partyOn(),
        snow: snow.isOn(), fog: mist.fogOn(), aurora: aurora.isOn(), moon: sky.moonPhase(),
        train: tr.out ? 'out' : 'waiting', trainWait: tr.wait, ghost: train.ghostOn() };
    },
    // Not part of the host. For main.js: something is still playing out.
    active: () => lamp.busy() || heater.busy() || lake.busy() || fireworks.active() || train.busy() || sky.busy() || cube.busy()
      || snow.busy() || aurora.busy() || mist.busy() || avalanche.busy() || morse.busy() || deskItems.busy(),
    // For anything that drives the scene by itself: which outdoor effects are showing.
    outdoors: () => ({ snow: snow.isOn(), snowing: snow.active(), aurora: aurora.isOn(), auroraShowing: aurora.active(), moon: sky.moonPhase(), skyBusy: sky.busy(), fog: mist.fogOn(), foggy: mist.fogActive(), avalanche: avalanche.busy(), morse: morse.busy(), party: lake.partyOn(), ghostTrain: train.ghostOn() }),
  };
}
