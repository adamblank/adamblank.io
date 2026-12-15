// Shared test helpers: a fake host that records calls, fake storage, and
// shortcuts for typing into the OS.
import { createOS } from '../index.js';

export function fakeStorage(init = {}) {
  const m = new Map(Object.entries(init));
  return { get: k => (m.has(k) ? m.get(k) : null), set: (k, v) => m.set(k, String(v)), map: m };
}

// A host with every member; `omit` drops some, `over` replaces some.
export function fakeHost({ omit = [], over = {}, storage = fakeStorage() } = {}) {
  const calls = [];
  const rec = (name, fn) => (...args) => { calls.push([name, ...args]); return fn(...args); };
  let ambient = true, palette = 'color', lamp = true, lampColor = 'amber', cup = 1, heat = true, town = true, party = false, scrambled = 0, snow = false, aurora = false, fog = false, moon = 'waxing crescent';
  const PHASES = ['new', 'waxing crescent', 'first quarter', 'waxing gibbous', 'full', 'waning gibbous', 'last quarter', 'waning crescent'];
  const host = {
    lamp: rec('lamp', on => (lamp = on === undefined ? !lamp : on)),
    lampColor: rec('lampColor', c => {
      if (['amber', 'blue', 'green', 'red', 'purple', 'pink', 'white'].includes(c)) lampColor = c;
      return lampColor;
    }),
    lampDisco: rec('lampDisco', () => 'started'),
    ambient: rec('ambient', on => (on === undefined ? ambient : (ambient = !!on))),
    palette: rec('palette', p => (p === undefined || !['color', 'noir', 'gameboy'].includes(p) ? palette : (palette = p))),
    coffee: rec('coffee', (a = 'level') => {
      if (a === 'refill') { const was = cup; cup = 1; return was > 0.97 ? 'full' : 'refilling'; }
      if (a === 'sip') cup = Math.max(0, cup - 0.05);
      return a === 'sip' || a === 'level' ? cup : 'bad';
    }),
    heater: rec('heater', on => (heat = on === undefined ? !heat : on)),
    townLights: rec('townLights', on => (town = on === undefined ? !town : on)),
    firework: rec('firework', (n = 1) => Math.min(n, 12)),
    train: rec('train', () => 'sent'),
    ghostTrain: rec('ghostTrain', () => 'started'),
    iss: rec('iss', () => 'passing'),
    shootingStar: rec('shootingStar', () => true),
    winkStar: rec('winkStar', () => true),
    say: rec('say', () => 'speaking'),
    meteorShower: rec('meteorShower', () => 'started'),
    avalanche: rec('avalanche', () => 'started'),
    party: rec('party', on => (party = on === undefined ? !party : on)),
    morse: rec('morse', (m = 'sos') => {
      const text = m.replace(/[^a-z0-9 .?]/g, '').slice(0, 24);
      return { text, code: text ? '... --- ...' : '', seconds: 6.6 };
    }),
    snow: rec('snow', on => (snow = on === undefined ? !snow : on)),
    aurora: rec('aurora', on => (aurora = on === undefined ? !aurora : on)),
    fog: rec('fog', on => (fog = on === undefined ? !fog : on)),
    moon: rec('moon', p => {
      if (p === 'next') moon = PHASES[(PHASES.indexOf(moon) + 1) % PHASES.length];
      else if (PHASES.includes(p)) moon = p;
      return moon;
    }),
    // The Rubik's Cube: shuffles add 20 twists, solve undoes them.
    cube: rec('cube', action => {
      if (action === 'state') return { solved: !scrambled, moves: scrambled, busy: false, eta: scrambled ? 8 : 0 };
      if (action === 'shuffle') { scrambled += 20; return 'shuffling'; }
      if (action === 'solve') { const was = scrambled; scrambled = 0; return was ? 'solving' : 'solved'; }
      return 'bad';
    }),
    state: () => ({ lamp, lampColor, heater: heat, town, party, snow, fog, aurora, moon, train: 'waiting', trainWait: 95, ghost: false }),
    glance: rec('glance', () => {}),
    stand: rec('stand', () => {}),
    sit: rec('sit', () => {}),
    open: rec('open', () => {}),
    now: () => new Date(2026, 11, 14, 21, 5, 9),
    storage,
    ...over,
  };
  for (const k of omit) delete host[k];
  return { host, calls, storage };
}

// A booted OS, ready at the prompt.
export function booted(opts = {}) {
  const h = opts.host ? { host: opts.host, calls: [], storage: opts.host.storage } : fakeHost(opts);
  const os = createOS(h.host);
  os.resize(opts.cols || 60, opts.rows || 24);
  const t = { now: 100 };
  os.tick(t.now);
  os.key({ key: 'Escape' });          // wake from the screensaver: boot starts
  os.key({ key: 'Escape' });          // skip the boot
  const api = {
    os, host: h.host, calls: h.calls, storage: h.storage,
    key: (key, mods = {}) => os.key({ key, ...mods }),
    type(s) { for (const ch of s) os.key({ key: ch }); },
    run(cmd) {
      const before = os._shell.scrollback.length;
      api.type(cmd); os.key({ key: 'Enter' });
      return os._shell.scrollback.slice(before + 1).map(l => l.t).join('\n');
    },
    tick(dt) { t.now += dt; os.tick(t.now); },
    screen: () => os.frame().lines.join('\n'),
    get t() { return t.now; },
  };
  return api;
}
