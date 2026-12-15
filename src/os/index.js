// Cabin OS: the operating system on the desk's CRT. A plain model with no DOM
// and no three.js: keys and time in, a text frame out, and a `host` for
// reaching the scene. See README.md for the contract.

import { createRegistry } from './commands/index.js';
import { createFS } from './fs.js';
import { createShell } from './shell.js';
import { Grid } from './screen.js';

const IDLE = 20;            // seconds of quiet before the screensaver
const BLINK = 0.53;         // cursor blink half-period
const MAX_LOG = 40;

// host.storage, made safe (it may be missing or throw); falls back to memory.
function safeStorage(s) {
  const mem = new Map();
  return {
    get(k) { try { if (s && s.get) return s.get(k) ?? null; } catch { /* blocked */ } return mem.get(k) ?? null; },
    set(k, v) { mem.set(k, v); try { if (s && s.set) s.set(k, v); } catch { /* full or blocked */ } },
  };
}

const two = n => String(n).padStart(2, '0');

export function createOS(host = {}) {
  host = host || {};
  const storage = safeStorage(host.storage);
  const reg = createRegistry();
  const trains = [];
  const fs = createFS({
    storage,
    commands: reg.list,
    trainLog: () => ['# trains past the cabin (your time)', ...(trains.length ? trains : ['(none yet tonight. type `train` to send one.)']),
      '', '# p.s. from the stationmaster: in an old cave, a magic word', '# made things happen. try it here: xyzzy'].join('\n'),
  });

  let cols = 16, rows = 8, now = 0, started = null;
  let saver = true, woken = false, lastActive = 0, pendingKey = null;
  let program = null, version = 1, frameVersion = 0, cached = null;
  let blinkAt = 0, blinkOn = true;
  const grid = new Grid(cols, rows);

  const nowDate = () => {
    try { const d = host.now && host.now(); if (d instanceof Date && !isNaN(d)) return d; } catch { /* fall through */ }
    return new Date();
  };
  const invalidate = () => { version++; };

  const hadHistory = !!storage.get('cabinos.history');
  // What commands and programs can reach (as `ctx.os` and friends).
  const sys = {
    fs, reg, host, storage,
    scene: { lamp: true, heater: true, town: true, snow: false, aurora: false, fog: false },
    now: nowDate, rand: Math.random,
    cols: () => cols, rows: () => rows,
    invalidate,
    program: () => program,
    launch(p) {
      program = p;
      p.start({ quit: quitProgram, invalidate, size: () => [cols, rows] });
      invalidate();
    },
    uptime: () => (started === null ? 0 : now - started),
    saverSoon() { lastActive = now - IDLE + 1.2; },
    reboot() { program = null; boot(); },
    hadHistory,   // false on a first visit: `history` shows what earlier visitors typed
  };
  function quitProgram() { program = null; invalidate(); }

  const shell = createShell(sys);

  // Boot checks read `label ...... ok`: a line ending in a status after dots (or plain " ok")
  // is re-padded so every status lines up at BOOT_W columns, with at least three dots.
  const BOOT_W = 28;
  function dots(t) {
    if (!/\s\.{2,}\s|\sok$/.test(t)) return t;
    const m = t.match(/^(.*?\S)\s+(?:\.+\s+)?([^\s.]\S*)$/);
    if (!m) return t;
    const [, label, status] = m;
    return `${label} ${'.'.repeat(Math.max(3, BOOT_W - label.length - status.length - 2))} ${status}`;
  }
  // The last boot check is a different bit of cheek each time.
  const BOOT_LAST = [
    [['warming the heater .. ok']],
    [['revving the engines . ok']],
    [['prepping the dundies  ok']],
    [['dividing by zero ...'], ['dbsnf... err', 0.6], ['never mind ........ ok']],
    [['hiding the stapler .. ok']],
    [['bears. beets. ok']],
    [['reticulating splines  ok']],
    [['feeding the sourdough ok']],
    [['waking the moose .... ok']],
    [['untangling the lights ok']],
    [['brewing coffee ..... 418'], ['fine, tea. ......... ok']],
    [['i declare bankruptcy!'], ['(that was a joke) . ok', 0.5]],
    [['counting the stars ... 3'], ['4... 5... ....... ok']],
    [['asking bears nicely . ok']],
    [['finding the remote .. ok']],
    [['turbo encabulator ... ok']],
    [['prefabulating amulite ok']],
    [['aligning the', 0.15], ['  spurving bearings . ok']],
    [['serenity now ........ ok']],
    [['ordering soup ...'], ['no soup for you!', 0.6], ['next! .............. ok']],
    [['yada yada yada ...... ok']],
    [['the cake ........... lie'], ['continuing anyway .. ok']],
    [['blowing on cartridge  ok']],
    [['it\'s dangerous to go', 0.15], ['alone. take this ... ok']],
    [['tasting the coffee .. ok']],
    [['smelling the pine ... ok']],
    [['petting the dog ..... ok']],
    [['feeling feelings .... ok']],
    [['whistling a tune .... ok']],
    [['solving the riemann'], ['hypothesis... again. ok']],
    [['enabling llm'], ['token maxing ........ ok']],
    [['deciding what to watch'], ['on netflix ...', 0.8], ['aborting', 0.6]],
    [['planning the dinner'], ['party ...'], ['snip snap snip snap', 0.5], ['snip snap ........... ok']],
    [['these pretzels are'], ['making me thirsty ... ok']],
    [['writing jerk store'], ['comebacks ........... ok']],
    [['checking the pez .... ok']],
    [['festivus ............ up'], ['grievances ....... aired']],
    [['do a barrel roll .... ok']],
    [['saving the princess ...'], ['she\'s in another castle', 0.6]],
    [['press start ......... ok']],
    [['hadouken! ........... ok']],
    [['stay a while'], ['and listen .......... ok']],
    [['inserting coin ...... ok']],
    [['loading the cloud ... ok'], ['(it\'s raining)']],
    [['rm -rf / .......... nope']],
    [['deleting system32 ...'], ['nice try ............ no']],
    [['defragging feelings . ok']],
    [['y2k compliant ....... ok']],
    [['blaming dns ......... ok']],
    [['works on my machine', 0.15], ['ship it ............. ok']],
    [['turning it off'], ['and on again ........ ok']],
    [['640k ought to be'], ['enough for ...... anyone']],
    [['napping ............. zz']],
    [['hugging the cat ..... ok']],
    [['watching the sunset . ok']],
    [['catching snowflakes . ok']],
    [['humming along ....... ok']],
    [['chopping firewood ... ok']],
    [['waxing the skis ..... ok']],
    [['looking for bigfoot .. 0']],
    [['darning the socks ... ok']],
    [['filling bird feeder . ok']],
    [['observing the cat ... ?'], ['collapsing waveform . ok']],
    [['p = np ............. hmm']],
    [['rounding pi to 3 .... ok']],
    [['proving 1 + 1 = 2 ... ok'], ['(took 379 pages)']],
  ].map(lines => lines.map(([t, delay = 0.25]) => ({ t: dots(t), a: '1', delay })));
  const pick = (list, rand) => list[Math.floor(rand() * list.length)];

  function boot() {
    shell.clear();
    const steps = [{ t: 'CABIN BIOS 1.2   (c) woodstove systems', a: '1', delay: 0.1 }];
    for (let k = 64; k <= 640; k += 64) steps.push({ t: `memory check  ${String(k).padStart(4, '0')}K`, a: '1', delay: 0.06, replace: k > 64 });
    steps.push(
      { t: 'memory check  0640K ok', a: '1', delay: 0.1, replace: true },
      { t: dots('keyboard .. ok'), a: '1', delay: 0.18 },
      { t: dots('mounting /home .. ok'), a: '1', delay: 0.18 },
      ...pick(BOOT_LAST, sys.rand),
      { t: '', delay: 0.3 },
      { t: 'CABIN OS 2.0', a: '3', delay: 0.1 },
      { t: '', delay: 0.15 },
    );
    for (const l of fs.read(fs.lookup('/etc/motd')).split('\n')) steps.push({ t: l, delay: 0.12 });
    if (hadHistory) steps.push({ t: 'Welcome back.', a: '1', delay: 0.15 });
    steps.push({ t: '', delay: 0.1 });
    shell.typeout(steps, () => {
      if (pendingKey) { const k = pendingKey; pendingKey = null; shell.key(k); }
    });
  }

  function wakeUp() {
    if (!saver) return;
    saver = false;
    lastActive = now;
    if (!woken) { woken = true; started = now; boot(); }
    invalidate();
  }

  const printable = ev => ev.key.length === 1 && !ev.ctrl && !ev.alt;

  function key(ev) {
    if (!ev || typeof ev.key !== 'string' || ev.meta) return false;
    lastActive = now;
    blinkAt = now;
    if (!blinkOn) { blinkOn = true; invalidate(); }
    if (saver) {
      const first = !woken;
      wakeUp();
      if (ev.key === 'Escape') return true;
      if (first) { if (printable(ev)) pendingKey = ev; return true; }
    }
    if (shell.busy) {
      shell.flush();
      if (ev.key === 'Escape' || ev.key === 'Enter' || ev.key === ' ' || (ev.ctrl && ev.key.toLowerCase() === 'c')) return true;
    }
    if (program) return program.key(ev) !== false;
    return shell.key(ev);
  }

  function tick(t) {
    if (typeof t !== 'number' || !isFinite(t)) return;
    now = t;
    shell.tick(t);
    if (program) program.tick(t);
    if (!saver && !shell.busy && !(program && program.busy) && t - lastActive > IDLE) { saver = true; invalidate(); }
    if (t < lastActive) lastActive = t;   // the clock was reset
    if (!saver) {
      const on = Math.floor(Math.max(0, t - blinkAt) / BLINK) % 2 === 0;
      if (on !== blinkOn) { blinkOn = on; invalidate(); }
    }
  }

  function resize(c, r) {
    c = Math.max(16, Math.floor(c) || 16); r = Math.max(8, Math.floor(r) || 8);
    if (c === cols && r === rows) return;
    cols = c; rows = r;
    invalidate();
  }

  function frame() {
    if (cached && frameVersion === version) return cached;
    if (grid.cols !== cols || grid.rows !== rows) grid.resize(cols, rows); else grid.clear();
    let cursor = { x: 0, y: 0, on: false }, mode = 'text';
    if (saver) mode = 'saver';
    else if (program) {
      const c = program.render(grid);
      if (c) cursor = { x: Math.min(cols - 1, c.x), y: c.y, on: !!c.on && blinkOn };
      if (program.mode === 'off') mode = 'off';
    } else {
      const c = shell.render(grid, blinkOn);
      cursor = { x: Math.min(cols - 1, c.x), y: Math.min(rows - 1, Math.max(0, c.y)), on: c.on };
    }
    cached = grid.frame(mode, cursor);
    if (mode === 'off') cached.off = program.off;
    frameVersion = version;
    return cached;
  }

  function notify(event, data = {}) {
    if (event !== 'train') return;
    const d = nowDate();
    const dir = data && typeof data.dir === 'string' ? `, heading ${data.dir}` : '';
    trains.push(`${two(d.getHours())}:${two(d.getMinutes())}  a train crossed the viaduct${dir}`);
    if (trains.length > MAX_LOG) trains.shift();
  }

  return {
    key, resize, tick, frame, notify,
    wake() { wakeUp(); lastActive = now; },
    get dirty() { return frameVersion !== version; },
    get animating() { return saver || shell.busy || !!(program && program.animating); },
    // Internals, for tests and debugging only (not part of the contract).
    _shell: shell, _fs: fs, _reg: reg, get _program() { return program; }, get _saver() { return saver; },
  };
}
