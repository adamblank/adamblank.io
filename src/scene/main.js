// Builds the scene from its components and runs it.
//
// Each component is a build function in its own file. It adds its meshes to a
// parent group and returns an object that may have update(t, dt), which is
// called every frame. Each gets its own seeded kit (see kit.js), so the scene
// looks the same on every load.
//
//   outside/  the view through the window, built at full scale in one group
//     sky.js        gradient, stars, moon and its phases, shooting stars, meteor shower
//     mountains.js  three ranges and their forests
//     lake.js       lake, town lights, reflections, the town's party colours
//     mist.js       drifting mist, and fog on request
//     train.js      the little train and its tunnels, and a ghost train on request
//     fireworks.js  fireworks over the town, on request
//     snow.js       snowfall past the window, on request
//     aurora.js     the northern lights, on request
//     avalanche.js  snow pouring down the big peak, on request
//     morse.js      the town's windows blinking morse code, on request
//   room/     the cabin interior
//     room.js       walls, window frame, beam, room light
//     floor.js      floorboards, rug and furniture shadows
//     desk.js, bookshelf.js, plants.js, computer.js (+ terminal.js), lamp.js,
//     desk-items.js, heater.js, chair.js, end-table.js, snake-plant.js,
//     rubiks.js (the Rubik's Cube on the end table's lower shelf),
//     sill-snow.js (snow piling up on the windowsill while it snows)
//   camera.js       framing (the camera holds still, unless the visitor sits down)
//   controls.js     the scene commands the CRT's OS can call (lamp and its colours,
//                   heater, town lights, fireworks, train, space station, shooting star, cube,
//                   meteor shower, snow, aurora, moon phases, fog, avalanche, morse, party, ghost train,
//                   the coffee, the palette)
//   ambient.js      now and then, an outdoor event by itself (`ambient` in the OS)
//   palette.js      noir and gameboy palettes: a recolouring pass in WebGL (plus CSS for the rest)
//   ../os/          Cabin OS, the operating system on the CRT (see its README)
import * as THREE from './three.js';
import { setButton } from '../icons.js';
import { kitFor } from './kit.js';
import { OUTSIDE, DESK_Y, FLOOR_Y, WIN } from './layout.js';
import { createCamera } from './camera.js';
import { buildSky } from './outside/sky.js';
import { buildMountains } from './outside/mountains.js';
import { buildLake } from './outside/lake.js';
import { buildMist } from './outside/mist.js';
import { buildTrain } from './outside/train.js';
import { buildFireworks } from './outside/fireworks.js';
import { buildSnow } from './outside/snow.js';
import { buildAurora } from './outside/aurora.js';
import { buildAvalanche } from './outside/avalanche.js';
import { buildMorse } from './outside/morse.js';
import { createControls } from './controls.js';
import { createPalette } from './palette.js';
import { createAmbient } from './ambient.js';
import { buildRoom } from './room/room.js';
import { buildFloor } from './room/floor.js';
import { buildHeater } from './room/heater.js';
import { buildDesk } from './room/desk.js';
import { buildBookshelf } from './room/bookshelf.js';
import { buildPlants } from './room/plants.js';
import { buildComputer } from './room/computer.js';
import { buildLamp } from './room/lamp.js';
import { buildDeskItems } from './room/desk-items.js';
import { buildEndTable } from './room/end-table.js';
import { buildSnakePlant } from './room/snake-plant.js';
import { buildRubiks } from './room/rubiks.js';
import { buildChair } from './room/chair.js';
import { buildSillSnow } from './room/sill-snow.js';
import { createOS } from '../os/index.js';

// onEvent(name, data): news from the scene, e.g. ('train', { dir: 'down' }).
// Returns the scene controls (see controls.js), or nothing if WebGL failed.
export function start({ params, capture, reducedMotion, onEvent }) {
  const stage = document.getElementById('stage');
  const pauseBtn = document.getElementById('pause');
  const levelBtn = document.getElementById('level');
  const typingInput = document.getElementById('typing');
  const liveRegion = document.getElementById('crt-live');

  const canvas = document.createElement('canvas');
  canvas.className = 'scene';
  canvas.setAttribute('aria-hidden', 'true');
  stage.appendChild(canvas);
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'low-power', preserveDrawingBuffer: capture });
  } catch (e) { canvas.remove(); return; }
  renderer.setPixelRatio(1);

  const scene = new THREE.Scene();
  const cam = createCamera(params);

  // The view outside: modelled at full scale, then shrunk and set behind the window.
  // It keeps some real depth, so the layers sit at believable distances.
  const outside = new THREE.Group();
  const os = cam.num('os', OUTSIDE.scale);
  outside.scale.set(os, os, os * cam.num('od', OUTSIDE.depth));
  outside.position.set(cam.num('ox', OUTSIDE.x), cam.num('oy', OUTSIDE.y), cam.num('oz', OUTSIDE.z));
  scene.add(outside);

  let clock = 0, running = !reducedMotion.matches;
  const now = () => clock;

  const sky = buildSky(kitFor('sky'), outside);
  const mountains = buildMountains(kitFor('mountains'), outside);
  const lake = buildLake(kitFor('lake'), outside);
  const mist = buildMist(kitFor('mist'), outside);
  const events = [];
  const emit = (name, data) => {
    if (params.has('debug')) events.push([name, data]);
    try { onEvent?.(name, data); } catch (e) { console.warn(e); }
    cabinOS.notify(name, data);        // e.g. the train log in /var/log
  };
  const train = buildTrain(kitFor('train'), outside, mountains, { onEvent: emit });
  mist.trackLamp(train.headlamp);
  const fireworks = buildFireworks(kitFor('fireworks'), outside, { water: lake.fireworkLights });
  const snow = buildSnow(kitFor('snow'), outside);
  const aurora = buildAurora(kitFor('aurora'), outside, { lake });
  const avalanche = buildAvalanche(kitFor('avalanche'), outside);
  const morse = buildMorse(lake);
  // Each room component builds into its own named group, so
  // debugging tools can tell which component a mesh belongs to.
  const part = name => { const g = new THREE.Group(); g.name = name; scene.add(g); return g; };
  const room = buildRoom(kitFor('room'), part('room'));
  const desk = buildDesk(kitFor('desk'), part('desk'), room);
  const heater = buildHeater(kitFor('heater'), part('heater'));
  const bookshelf = buildBookshelf(kitFor('bookshelf'), part('bookshelf'), room);
  const plants = buildPlants(kitFor('plants'), part('plants'));
  // Snow drifts on the windowsill while it snows, and melts after.
  const sillSnow = buildSillSnow(kitFor('sill-snow'), part('sill-snow'));
  const drift = { update: (t, dt) => sillSnow.update(t, dt, snow.isOn()) };
  // ---- The OS on the CRT, and sitting down at it. The OS reaches the scene through
  // `host` (src/os/README.md); sit, stand and glance are the camera's part of it.
  const host = {
    open: url => window.open(url, '_blank', 'noopener'),
    now: () => new Date(),
    // `say`: the browser's speech synthesis, low and a little slow, a robot if one is installed.
    say(text) {
      const synth = window.speechSynthesis;
      if (!synth || typeof SpeechSynthesisUtterance === 'undefined') return 'unsupported';
      synth.cancel();
      const u = new SpeechSynthesisUtterance(String(text).slice(0, 200));
      const voices = synth.getVoices();
      const robot = voices.find(v => /zarvox|trinoids|ralph|fred|robot/i.test(v.name)) || voices.find(v => /^en/i.test(v.lang));
      if (robot) u.voice = robot;
      u.pitch = 0.35; u.rate = 0.9;
      synth.speak(u);
      return 'speaking';
    },
    storage: {   // read when the OS starts, so it must be here from the beginning
      get: k => { try { return localStorage.getItem('cabin-os:' + k); } catch { return null; } },
      set: (k, v) => { try { localStorage.setItem('cabin-os:' + k, v); } catch { /* private mode */ } },
    },
  };
  const cabinOS = createOS(host);
  let seated = false, glanceTimer = 0;
  const jumpCut = () => reducedMotion.matches;
  function moveTo(on) { cam.setSeat(on, jumpCut()); placeScreen(); requestFrame(); }
  function setSeated(on) {
    clearTimeout(glanceTimer); glanceTimer = 0;
    if (on !== seated) {
      seated = on;
      document.body.classList.toggle('seated', on);   // fades the name and links out
      if (!on) typingInput.blur();
    }
    moveTo(on);
  }
  Object.assign(host, {
    sit: () => setSeated(true),
    stand: () => setSeated(false),
    // Lean back so the window is in view for a while, then return to the screen.
    glance(seconds = 3) {
      if (!seated) return;
      clearTimeout(glanceTimer);
      moveTo(false);
      glanceTimer = setTimeout(() => { glanceTimer = 0; if (seated) moveTo(true); }, (seconds + (jumpCut() ? 0 : 0.8)) * 1000);
    },
  });
  const seat = {
    seated: () => seated, sit: host.sit, stand: host.stand,
    unglance() { if (glanceTimer) { clearTimeout(glanceTimer); glanceTimer = 0; moveTo(true); } },
  };
  const computer = buildComputer(kitFor('computer'), part('computer'), { stage, typingInput, liveRegion, requestFrame, now, os: cabinOS, seat });
  cam.setFocus(computer.focus);
  const lamp = buildLamp(kitFor('lamp'), part('lamp'), { calm: () => reducedMotion.matches });
  const deskItems = buildDeskItems(kitFor('deskitems'), part('deskitems'));
  const chair = buildChair(kitFor('chair'), part('chair'));
  const table = part('end-table');
  table.position.set(5.92, DESK_Y - 0.72, 0.32);
  buildEndTable(kitFor('end-table'), table, table.position.y - FLOOR_Y);
  const snakePlant = part('snake-plant');
  snakePlant.position.copy(table.position);
  buildSnakePlant(kitFor('snake-plant'), snakePlant, lamp.light);
  // The cube lives on the end table's lower shelf, under the snake plant, when the framing
  // shows that shelf (tall windows); otherwise on the tabletop beside the pot. See placeCube.
  // (end-table.js: the shelf is centred 0.65 above the floor and 0.09 thick.)
  const rubiks = part('rubiks');
  const cubeKit = kitFor('rubiks');
  const cube = buildRubiks(cubeKit, rubiks, capture ? cubeKit.rand : Math.random);
  const CUBE_SPOTS = {
    shelf: { x: table.position.x - 0.12, y: FLOOR_Y + 0.65 + 0.045, z: table.position.z + 0.2 },
    top: { x: table.position.x - 0.7, y: table.position.y, z: table.position.z + 0.36 },
    // Phones can't see the end table, so the cube sits on the chair's seat (chair.js: seat top
    // at SEAT + 0.125 in the chair's frame), towards its front-right corner.
    chair: (() => {
      const v = new THREE.Vector3(0.45, -1.72 + 0.125, 0.75).applyEuler(chair.frame.rotation).add(chair.frame.position);
      return { x: v.x, y: v.y, z: v.z };
    })(),
  };
  buildFloor(kitFor('floor'), part('floor'), chair, table);
  // The lamp dims the room's fill light and the unlit parts that have its light painted in.
  const baked = [];
  let fill = null;
  for (const g of scene.children) {
    if (!['room', 'floor', 'plants', 'snake-plant'].includes(g.name)) continue;
    g.traverse(o => {
      if (o.isHemisphereLight) fill = o;
      const m = o.material;
      if (m?.isMeshBasicMaterial && !m.transparent && !baked.includes(m)) baked.push(m);
    });
  }
  lamp.attach({ fill, baked });
  const palette = createPalette(renderer);
  const parts = [sky, mountains, morse, lake, mist, train, fireworks, snow, aurora, avalanche, room, drift, desk, heater, bookshelf, plants, computer, lamp, deskItems, chair, cube];
  const controls = createControls({ lamp, heater, lake, sky, train, fireworks, cube, snow, aurora, mist, avalanche, morse, deskItems, palette, requestFrame });
  // The scene commands the OS can call (the rest of its host is above).
  const { lamp: lampCtl, lampColor, lampDisco, heater: heaterCtl, townLights, firework, train: sendTrain, iss, shootingStar, cube: cubeCtl, snow: snowCtl, aurora: auroraCtl, moon, meteorShower, fog, avalanche: avalancheCtl, morse: morseCtl, party, ghostTrain, coffee, palette: paletteCtl, state, winkStar } = controls;
  host.look = seconds => (seated ? host.glance(seconds) : computer.peek(seconds));
  Object.assign(host, { lamp: lampCtl, lampColor, lampDisco, heater: heaterCtl, townLights, firework, train: sendTrain, iss, shootingStar, cube: cubeCtl, snow: snowCtl, aurora: auroraCtl, moon, meteorShower, fog, avalanche: avalancheCtl, morse: morseCtl, party, ghostTrain, coffee, palette: paletteCtl, state, winkStar });

  // Fireworks go up where they can be seen: over the town, right of the window's centre post.
  const probe = new THREE.Vector3();
  function aimFireworks() {
    probe.set(WIN.mullionX + 0.3, 1, WIN.z + 0.5).project(cam.camera);
    const left = probe.x + 0.06;
    let x0 = Infinity, x1 = -Infinity;
    for (let x = 2; x <= 44; x += 1) {
      outside.localToWorld(probe.set(x, 9, fireworks.Z)).project(cam.camera);
      if (probe.x > left && probe.x < 0.92) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
    }
    if (x0 <= x1) fireworks.setRange(x0 + 1.5, x1 - 1.5);
  }

  // Pixel size: the scene renders small and is scaled up without smoothing.
  let pixel = 2, W = 0, H = 0;
  function resize() {
    const cssW = stage.clientWidth, cssH = stage.clientHeight;
    const portrait = cssW / cssH <= 0.8;
    // Keep the train and town legible on phones without rendering at device pixel ratio.
    pixel = portrait ? Math.max(1, Math.round(cssW / 390)) : Math.max(2, Math.round(cssH / 440));
    if (capture) pixel = Number(params.get('pixel') || pixel);
    W = Math.ceil(cssW / pixel); H = Math.ceil(cssH / pixel);
    renderer.setSize(W, H, false);
    canvas.style.width = W * pixel + 'px'; canvas.style.height = H * pixel + 'px';
    cam.frame(W, H, portrait);
    outside.updateMatrixWorld();
    aimFireworks();
    placeCube();
    placeScreen();
    requestFrame();
  }
  // Shelf if the whole cube (and its float while solving) is on screen standing up, clear of
  // the corner buttons; otherwise the tabletop. Only decided from the standing view.
  let cubeSpot = '';
  function placeCube() {
    if (cam.seatAmount() !== 0 && cubeSpot) return;
    const s = CUBE_SPOTS.shelf, pad = 64 / stage.clientHeight * 2;   // ~64 CSS px for the buttons
    const lo = probe.set(s.x, s.y, s.z).project(cam.camera).clone();
    const hi = probe.set(s.x, s.y + 0.75, s.z).project(cam.camera);
    const fits = lo.y > -1 + pad && hi.y < 1 && Math.abs(lo.x) < 0.97;
    const portrait = stage.clientWidth / stage.clientHeight <= 0.8;
    const spot = portrait ? 'chair' : fits ? 'shelf' : 'top';
    if (spot === cubeSpot) return;
    cubeSpot = spot;
    const p = CUBE_SPOTS[spot];
    rubiks.position.set(p.x, p.y, p.z);
    cube.setRest(0, 0);
    rubiks.userData.spot = spot;
  }
  // The screen's texels match the scene's pixels; seated on a phone they grow a little
  // (to whole device pixels), so the text stays readable. At rest the screen's canvas
  // (and the OS's text grid) is sized to fit; while the camera moves or glances it keeps its size.
  const seatTexel = () => (pixel > 1 ? pixel : Math.round(devicePixelRatio * 1.7) / devicePixelRatio || 2);
  function placeScreen() {
    const a = cam.seatAmount();
    computer.place(cam.camera, W, H, pixel, a === 1 ? seatTexel() : a === 0 && !seated ? pixel : 0);
  }

  function update(t, dt) {
    if (cam.step()) placeScreen();
    for (const p of parts) p.update?.(t, dt);
  }
  function draw() {
    computer.draw();
    renderer.render(scene, cam.camera);
    palette.draw(W, H);   // noir / gameboy: a recolouring pass, only while one is on
  }

  // While paused, typing still redraws single frames, and an effect asked for
  // from the CRT (the lamp, fireworks…) plays out at full rate. The clock stays
  // put, so the rest of the scene holds still meanwhile.
  let pendingFrame = false, rafId = 0, lastStamp = 0, fxStamp = 0;
  function requestFrame() {
    if (running || pendingFrame) return;
    pendingFrame = true;
    requestAnimationFrame(stamp => {
      pendingFrame = false;
      const fx = controls.active();
      const dt = fx && fxStamp ? Math.min(0.1, (stamp - fxStamp) / 1000) : 0.016;
      fxStamp = fx ? stamp : 0;
      update(clock, dt);
      draw();
      if (controls.active() || cam.moving()) requestFrame();
      else if (computer.keysMoving()) setTimeout(requestFrame, 60);
    });
  }
  function loop(stamp) {
    const dt = Math.min(0.1, (stamp - lastStamp) / 1000 || 0);
    lastStamp = stamp; clock += dt;
    update(clock, dt);
    draw();
    rafId = running ? requestAnimationFrame(loop) : 0;
  }
  function setRunning(on) {
    running = on;
    if (on) setButton(pauseBtn, 'pause', 'Pause the animation');
    else setButton(pauseBtn, 'play', 'Play the animation');
    if (on && !rafId) { lastStamp = performance.now(); rafId = requestAnimationFrame(loop); }
  }
  let userPaused = false;
  pauseBtn.addEventListener('click', () => { userPaused = running; setRunning(!running); });
  reducedMotion.addEventListener('change', () => { if (!userPaused) setRunning(!reducedMotion.matches); });
  addEventListener('resize', resize);
  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault(); setRunning(false); canvas.remove(); computer.overlay.remove(); computer.consoleEl.remove(); pauseBtn.hidden = true; levelBtn.hidden = true; document.getElementById('term').hidden = true;
  });

  // Draw a first frame, then swap it in over the still.
  try {
    if (capture) { clock = Number(params.get('t') || 20); train.placeAt(Number(params.get('u') || 0.42)); }
    resize();
    update(clock, 0);
    draw();
  } catch (err) {
    console.warn('Scene failed, keeping the still.', err);
    canvas.remove(); computer.overlay.remove(); computer.consoleEl.remove();
    return;
  }
  // Memory and draw-call counts, for checking that new detail stays cheap.
  function stats() {
    const i = renderer.info;
    return { drawCalls: i.render.calls, triangles: i.render.triangles, geometries: i.memory.geometries, textures: i.memory.textures,
      jsHeapMB: performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(1) : null };
  }
  if (params.has('debug')) {
    window.sceneStats = stats; window.sceneDebug = { scene, camera: cam.camera, THREE, sillSnow };
    window.sceneControls = controls; window.sceneEvents = events;
  }
  canvas.classList.add('ready');
  computer.overlay.classList.add('ready');

  if (capture) {
    // Export: the scene plus the screen text, at native pixel size.
    window.exportStill = () => {
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
      g.drawImage(canvas, 0, 0);
      const r = computer.overlayRect();
      g.drawImage(computer.overlay, r.x, r.y, r.w, r.h);
      return c.toDataURL('image/png');
    };
    window.sceneReady = true;
    window.sceneStats = stats;
    return controls;
  }
  // As the page loads the lamp is on, and the room eases up into its light (not for reduced motion).
  if (!reducedMotion.matches) { lamp.warmUp(1.6); requestFrame(); }
  // Now and then something happens outside by itself (not in captures, which returned above).
  const ambient = createAmbient({
    controls, isRunning: () => running, reducedMotion,
    enabled: host.storage.get('cabinos.ambient') !== 'off', fast: params.get('ambient') === 'fast',
    onEvent: (event, seconds) => emit('ambient', { event, seconds: Math.round(seconds) }),
  });
  host.ambient = on => ambient.set(on);
  // What the visitor switches off from the OS, the director leaves alone for a while.
  for (const [member, name] of [['snow', 'snow'], ['fog', 'fog'], ['aurora', 'aurora'], ['party', 'party'], ['townLights', 'town']]) {
    const f = host[member];
    host[member] = (...args) => { const r = f(...args); if (r === false) ambient.noteOff(name); return r; };
  }
  const lampFn = host.lamp;
  host.lamp = (...args) => { const r = lampFn(...args); if (typeof r === 'boolean') ambient.noteLamp(r); return r; };
  if (params.has('debug')) window.sceneAmbient = ambient;
  pauseBtn.hidden = false;
  levelBtn.hidden = false;
  const termBtn = document.getElementById('term');
  setButton(termBtn, 'terminal', 'Open the cabin terminal (or just start typing)');
  termBtn.hidden = false;
  setRunning(running);
  return controls;
}
