// The ambient director: now and then, something happens outside by itself.
// Starting 30 s after the live scene starts, then every 1.5 to 4 minutes, it
// picks one outdoor event at random (the big ones rarer): a spell of snow or
// fog, an aurora show, a meteor shower, an avalanche, the ghost train, a party
// in town, the town blinking a message in morse, or (rarely) a lamp disco.
//
// It keeps out of the way: nothing while the scene is paused, the tab is hidden
// or the visitor prefers reduced motion (main.js doesn't start it for stills or
// captures); one event at a time, never one that's already showing; and nothing
// the visitor switched off from the OS in the last few minutes (noteOff).
// `?ambient=fast` shortens every wait, for testing. The OS's `ambient` command
// switches it on and off.

const MIN = 60;
const QUIET_AFTER_OFF = 5 * MIN;   // seconds to leave an effect alone after the visitor turns it off
const WORDS = ['easter egg', 'welcome to my page'];

export function createAmbient({ controls, isRunning, reducedMotion, enabled = true, fast = false, rand = Math.random, onEvent = () => {} }) {
  const k = fast ? 0.1 : 1;   // fast: every wait a tenth as long (durations stay real, but short)
  const between = (a, b) => a + rand() * (b - a);
  const offAt = {};            // effect -> when the visitor last switched it off (ms)
  let on = enabled, timer = 0, busyUntil = 0, last = '', lampOffByVisitor = false;
  const quiet = name => offAt[name] && Date.now() - offAt[name] < QUIET_AFTER_OFF * 1000 * k;

  // [name, weight, try(): seconds it will take, or 0 if it can't run now]
  const EVENTS = [
    ['snow', 3, o => {
      if (o.snow || o.snowing || quiet('snow')) return 0;
      const s = between(60, 120) * (fast ? 0.25 : 1); controls.snow(true, s); return s + 9;
    }],
    ['fog', 3, o => {
      if (o.fog || o.foggy || quiet('fog')) return 0;
      const s = between(45, 90) * (fast ? 0.25 : 1); controls.fog(true, s); return s + 6;
    }],
    ['aurora', 2, o => {
      if (o.aurora || o.auroraShowing || quiet('aurora')) return 0;
      controls.aurora(true, 45); return 50;
    }],
    ['meteor', 2, o => (o.skyBusy || controls.meteorShower(9) === 'busy' ? 0 : 11)],
    ['avalanche', 0.6, o => (o.avalanche || controls.avalanche() === 'busy' ? 0 : 10)],
    ['ghost', 0.6, o => {
      if (o.ghostTrain) return 0;
      const r = controls.ghostTrain();
      return r === 'started' ? 28 : r === 'queued' ? 75 : 0;
    }],
    ['party', 1.5, o => {
      if (o.party || o.morse || quiet('party') || quiet('town')) return 0;
      controls.party(true, 30); return 32;
    }],
    ['morse', 1.5, o => {
      if (o.morse || o.party || quiet('town')) return 0;
      const r = controls.morse(WORDS[Math.floor(rand() * WORDS.length)]);
      return r && typeof r === 'object' && r.text ? Math.ceil(r.seconds) + 2 : 0;
    }],
    // Rare, and only while the lamp is as it came: on, and amber.
    ['disco', 0.8, () => {
      if (lampOffByVisitor || controls.lampColor() !== 'amber') return 0;
      controls.lampDisco(15); return 16;
    }],
  ];

  const blocked = () => !on || !isRunning() || document.hidden || reducedMotion.matches;

  function happen() {
    const o = controls.outdoors();
    // Weighted order, without repeating the last one first; the first that can run, runs.
    const pool = EVENTS.filter(e => e[0] !== last).map(e => [e, -Math.log(1 - rand()) / e[1]]).sort((a, b) => a[1] - b[1]).map(p => p[0]);
    for (const [name, , tryIt] of pool) {
      const secs = tryIt(o);
      if (!secs) continue;
      last = name; busyUntil = Date.now() + secs * 1000;
      onEvent(name, secs);
      return true;
    }
    return false;
  }

  function schedule(seconds) { clearTimeout(timer); timer = setTimeout(tick, seconds * 1000 * k); }
  function tick() {
    if (blocked() || Date.now() < busyUntil) { schedule(20); return; }   // try again a little later
    happen();
    schedule(between(1.5 * MIN, 4 * MIN));
  }
  schedule(30);

  return {
    // On or off (undefined: just ask). Returns whether it's on.
    set(want) { if (want !== undefined) on = !!want; return on; },
    isOn: () => on,
    // The visitor switched an effect off from the OS: leave it alone for a while.
    noteOff(name) { offAt[name] = Date.now(); },
    // The visitor switched the lamp on or off from the OS (no discos while they keep it off).
    noteLamp(isOn) { lampOffByVisitor = !isOn; },
    // For testing: run one event now (whatever the rules about time), returning its name or ''.
    now: () => (happen() ? last : ''),
  };
}
