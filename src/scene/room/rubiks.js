// A Rubik's Cube on the end table, beside the snake plant. It is a real 3×3:
// 27 cubies whose positions and orientations are tracked, turned a face at a
// time. Cabin OS can shuffle it (quick twists on the table) and solve it (it
// lifts off, tumbles slowly while it undoes the shuffle, then settles back).
// Two instanced meshes (black bodies, coloured stickers) and a small shadow.
// Local origin is the centre of the tabletop, like the end table's.

const SIZE = 0.28;                // edge of the whole cube
const C = SIZE / 3;               // one cubie
const REST = { x: -0.7, z: 0.36, yaw: 0.42 };   // where it sits in the group; main.js moves it (shelf or tabletop)
const LIFT = SIZE * 1.35;         // how far the solving cube floats above the table
const SHADOW = 0.6, BRIGHT = 1.25; // shadow opacity at rest; sticker brightness (lifts them off the night)
// Faces: outward axis (0 x, 1 y, 2 z) and sign, and the sticker colour.
const FACES = {
  U: [1, 1, 0xf4f1e4], D: [1, -1, 0xf2c53a],
  R: [0, 1, 0xd8372f], L: [0, -1, 0xf17c26],
  F: [2, 1, 0x2f9a4b], B: [2, -1, 0x2d63c8],
};
const NAMES = Object.keys(FACES);
const SHUFFLE_MOVES = 20, SHUFFLE_TURN = 0.15;
const LIFT_TIME = 1.1, LAND_TIME = 1.2, HOLD_TIME = 0.35;

const ease = t => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
const easeOut = t => 1 - (1 - t) ** 3;

// `scramble`: a random function to scramble it with on load (a seeded one for the stills),
// or nothing to start solved.
export function buildRubiks({ THREE, toon, flat }, parent, scramble) {
  const anchor = new THREE.Group();          // resting place and turn on the table
  anchor.position.set(REST.x, 0, REST.z);
  anchor.rotation.y = REST.yaw;
  parent.add(anchor);
  const lift = new THREE.Group();            // rises while solving
  anchor.add(lift);
  const body = new THREE.Group();            // the cube's centre; tumbles while solving
  body.position.y = SIZE / 2;
  lift.add(body);

  // A soft contact shadow that thins out as the cube lifts.
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(SIZE * 0.78, 12),
    flat(0x14080c, { transparent: true, opacity: SHADOW, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.004;
  shadow.scale.set(1, 0.92, 1);
  anchor.add(shadow);

  // ---- Cubies and stickers. pos: integer grid (-1..1); quat: orientation.
  const cubies = [];
  for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
    cubies.push({ pos: new THREE.Vector3(x, y, z), quat: new THREE.Quaternion() });
  }
  const stickers = [];   // { cubie, local matrix, axis, sign, face }
  const sm = new THREE.Matrix4(), sq = new THREE.Quaternion(), sp = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  const AXES = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)];
  const Z = new THREE.Vector3(0, 0, 1);
  cubies.forEach((c, i) => {
    for (const f of NAMES) {
      const [axis, sign] = FACES[f];
      if (c.pos.getComponent(axis) !== sign) continue;
      const n = AXES[axis].clone().multiplyScalar(sign);
      sq.setFromUnitVectors(Z, n);
      sp.copy(n).multiplyScalar(C * 0.5 + 0.001);
      stickers.push({ cubie: i, local: new THREE.Matrix4().compose(sp.clone(), sq.clone(), one), axis, sign, face: f });
    }
  });

  const bodyMat = toon(0x17141a);
  const cubieMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(C * 0.97, C * 0.97, C * 0.97), bodyMat, cubies.length);
  const stickerMat = toon(0xffffff);
  stickerMat.color.setScalar(BRIGHT);
  const stickerMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(C * 0.8, C * 0.8), stickerMat, stickers.length);
  const col = new THREE.Color();
  stickers.forEach((s, i) => stickerMesh.setColorAt(i, col.set(FACES[s.face][2])));
  for (const m of [cubieMesh, stickerMesh]) { m.frustumCulled = false; body.add(m); }

  // ---- Turning a layer. A move is { face, turns } with turns 1, -1 or 2
  // (clockwise as seen from that face, anticlockwise, half turn).
  const turnQ = new THREE.Quaternion(), tq = new THREE.Quaternion(), tp = new THREE.Vector3(), cm = new THREE.Matrix4();
  let move = null, moveT = 0, moveDur = 0;
  const inLayer = (c, m) => Math.round(c.pos.getComponent(FACES[m.face][0])) === FACES[m.face][1];
  function turnAxis(m, angle) {
    const [axis, sign] = FACES[m.face];
    return turnQ.setFromAxisAngle(AXES[axis], -sign * angle);
  }
  function write() {
    const q = move ? turnAxis(move, ease(Math.min(1, moveT / moveDur)) * Math.PI / 2 * move.turns) : null;
    cubies.forEach((c, i) => {
      tp.copy(c.pos).multiplyScalar(C); tq.copy(c.quat);
      if (q && inLayer(c, move)) { tp.applyQuaternion(q); tq.premultiply(q); }
      cm.compose(tp, tq, one);
      cubieMesh.setMatrixAt(i, cm);
    });
    stickers.forEach((s, i) => {
      cubieMesh.getMatrixAt(s.cubie, sm);
      stickerMesh.setMatrixAt(i, sm.multiply(s.local));
    });
    cubieMesh.instanceMatrix.needsUpdate = true;
    stickerMesh.instanceMatrix.needsUpdate = true;
  }
  // Quarter-turn orientations only have components 0, ±1/2, ±1/√2 and ±1: snap to them.
  const SNAP = [0, 0.5, Math.SQRT1_2, 1];
  const snap = v => Math.sign(v) * SNAP.reduce((a, b) => (Math.abs(Math.abs(v) - b) < Math.abs(Math.abs(v) - a) ? b : a));
  function finishMove(m) {
    const q = turnAxis(m, Math.PI / 2 * m.turns);
    for (const c of cubies) {
      if (!inLayer(c, m)) continue;
      c.pos.applyQuaternion(q).round();
      c.quat.premultiply(q);
      c.quat.set(snap(c.quat.x), snap(c.quat.y), snap(c.quat.z), snap(c.quat.w)).normalize();
    }
  }
  // Solved when every face shows one colour (centres may be turned; that doesn't show).
  const seen = {}, nrm = new THREE.Vector3();
  function solved() {
    for (const f of NAMES) seen[f] = null;
    for (const s of stickers) {
      const c = cubies[s.cubie];
      nrm.set(0, 0, 0).setComponent(s.axis, s.sign).applyQuaternion(c.quat).round();
      const key = nrm.x ? (nrm.x > 0 ? 'R' : 'L') : nrm.y ? (nrm.y > 0 ? 'U' : 'D') : (nrm.z > 0 ? 'F' : 'B');
      if (seen[key] === null) seen[key] = s.face;
      else if (seen[key] !== s.face) return false;
    }
    return true;
  }

  // History of turns since solved, kept short: a turn of the same face merges
  // with the last one, and one that cancels it removes it.
  const history = [];
  function record(m) {
    const last = history[history.length - 1];
    if (last && last.face === m.face) {
      const t = (((last.turns + m.turns) % 4) + 4) % 4;
      if (t === 0) history.pop(); else last.turns = t === 3 ? -1 : t;
    } else history.push({ face: m.face, turns: m.turns });
  }

  // ---- What the cube is doing: idle, shuffling, solving (lift, turn, land).
  let mode = 'idle', phase = '', phaseT = 0, pending = null;
  const queue = [];
  let turnTime = SHUFFLE_TURN, spin = 0, glow = 0, hop = 0;
  const tumble = new THREE.Quaternion(), tumbleFrom = new THREE.Quaternion(), tumbleTo = new THREE.Quaternion(), euler = new THREE.Euler();
  let rand = Math.random;

  function startShuffle() {
    mode = 'shuffling'; queue.length = 0;
    let prev = '';
    for (let i = 0; i < SHUFFLE_MOVES; i++) {
      let f;
      do f = NAMES[Math.floor(rand() * 6)]; while (f === prev);
      prev = f;
      queue.push({ face: f, turns: rand() < 0.5 ? 1 : -1 });
    }
    turnTime = SHUFFLE_TURN;
  }
  function startSolve() {
    mode = 'solving'; phase = 'lift'; phaseT = 0; spin = 0;
    queue.length = 0;
    for (let i = history.length - 1; i >= 0; i--) queue.push({ face: history[i].face, turns: history[i].turns === 2 ? 2 : -history[i].turns });
    // Long histories play faster, so a solve stays around ten seconds at most.
    turnTime = Math.min(0.32, Math.max(0.08, 7 / Math.max(1, queue.length)));
  }
  function nextMove() {
    move = queue.shift() || null; moveT = 0;
    if (move) moveDur = turnTime * (move.turns === 2 ? 1.5 : 1);
  }
  function stepMoves(dt) {
    if (!move) nextMove();
    if (!move) return true;
    moveT += dt;
    if (moveT >= moveDur) {
      finishMove(move); record(move);
      nextMove();
      if (!move) { write(); return true; }
    }
    write();
    return false;
  }
  function begin(action) {
    hop = 0; glow = 0; lift.position.y = 0;
    if (action === 'shuffle') startShuffle(); else startSolve();
  }
  function idle() {
    mode = 'idle'; move = null;
    if (pending) { const p = pending; pending = null; begin(p); }
  }

  function update(t, dt) {
    if (mode === 'idle' && !glow && !hop) return;
    dt = Math.min(0.1, dt || 0);
    if (mode === 'shuffling') {
      // Fidgeted with: a small hop and wobble on each twist.
      const k = move ? Math.sin(Math.PI * Math.min(1, moveT / moveDur)) : 0;
      lift.position.y = 0.018 * k;
      lift.rotation.z = 0.05 * k * (move && FACES[move.face][1] > 0 ? 1 : -1);
      if (stepMoves(dt)) { lift.position.y = 0; lift.rotation.z = 0; idle(); }
    } else if (mode === 'solving') {
      phaseT += dt;
      // The whole cube turns slowly while it floats: a steady spin with a
      // nodding tilt, so the top, the sides and the underside come round.
      spin += dt * 1.1;
      const amt = phase === 'lift' ? ease(Math.min(1, phaseT / LIFT_TIME)) : 1;
      euler.set(0.55 * Math.sin(spin * 0.8) * amt, spin * amt, 0.35 * Math.sin(spin * 0.55 + 1) * amt);
      if (phase !== 'land') tumble.setFromEuler(euler);
      const bob = 0.012 * Math.sin(phaseT * 3.2);
      if (phase === 'lift') {
        const k = ease(Math.min(1, phaseT / LIFT_TIME));
        lift.position.y = LIFT * k;
        if (phaseT >= LIFT_TIME) { phase = 'turn'; phaseT = 0; }
      } else if (phase === 'turn') {
        lift.position.y = LIFT + bob;
        if (phaseT > 0.15 && stepMoves(dt)) { phase = 'hold'; phaseT = 0; }
      } else if (phase === 'hold') {
        lift.position.y = LIFT + bob;
        if (phaseT >= HOLD_TIME) { phase = 'land'; phaseT = 0; tumbleFrom.copy(tumble); tumbleTo.copy(restQ(tumble)); }
      } else if (phase === 'land') {
        // Unwind to a quarter turn of its resting yaw and settle onto the table.
        const k = Math.min(1, phaseT / LAND_TIME);
        tumble.slerpQuaternions(tumbleFrom, tumbleTo, ease(k));
        lift.position.y = LIFT * (1 - ease(k)) + (1 - k) * bob;
        if (k >= 1) { lift.position.y = 0; tumble.copy(tumbleTo); hop = 1; glow = 1; idle(); }
      }
      body.quaternion.copy(tumble);
    }
    // The final beat: a little bounce and a warm flush on the stickers.
    if (hop && mode === 'idle') {
      hop = Math.max(0, hop - dt / 0.5);
      lift.position.y = 0.045 * Math.sin(Math.PI * (1 - hop));
    }
    if (glow && mode === 'idle') glow = Math.max(0, glow - dt / 1.6);
    stickerMat.color.setScalar(BRIGHT * (1 + 0.7 * glow * glow));
    shadow.material.opacity = SHADOW * (1 - 0.6 * Math.min(1, lift.position.y / LIFT));
    const s = 1 - 0.25 * Math.min(1, lift.position.y / LIFT);
    shadow.scale.set(s, s * 0.92, 1);
  }
  // The nearest orientation that rests flat (a multiple of a quarter turn about y)
  // to the one it ends the tumble in, so the landing never spins it far.
  const rq = new THREE.Quaternion(), up = new THREE.Vector3();
  function restQ(from) {
    // Pick which face ends up on top: the cube axis now nearest to up.
    let best = 0, bd = -2, bs = 1;
    for (let a = 0; a < 3; a++) {
      up.copy(AXES[a]).applyQuaternion(from);
      if (Math.abs(up.y) > bd) { bd = Math.abs(up.y); best = a; bs = Math.sign(up.y); }
    }
    // Rotate that axis straight up, keeping as much of the current heading as possible.
    up.copy(AXES[best]).multiplyScalar(bs).applyQuaternion(from);
    rq.setFromUnitVectors(up, AXES[1]).multiply(from);
    // Then square the yaw to a quarter turn.
    euler.setFromQuaternion(rq, 'YXZ');
    const yaw = Math.round(euler.y / (Math.PI / 2)) * (Math.PI / 2);
    const fix = tq.setFromAxisAngle(AXES[1], yaw - euler.y);
    return rq.premultiply(fix);
  }

  // Roughly how long the current (and any queued) animation has left, in seconds.
  function eta() {
    if (mode === 'idle') return 0;
    const turns = queue.length * turnTime + (move ? moveDur - moveT : 0);
    const extra = mode === 'solving' ? (phase === 'lift' ? LIFT_TIME - phaseT : 0) + HOLD_TIME + LAND_TIME : 0;
    const next = pending === 'solve' ? 3 + (history.length + queue.length) * 0.3 : pending ? SHUFFLE_MOVES * SHUFFLE_TURN : 0;
    return turns + extra + next;
  }

  // Someone has been fidgeting with it: every load starts from a fresh scramble.
  if (scramble) {
    rand = scramble; startShuffle(); rand = Math.random;
    for (const m of queue) { finishMove(m); record(m); }
    queue.length = 0; mode = 'idle';
  }
  write();
  return {
    update,
    // 'shuffle' | 'solve' | 'state'. While busy, one different request can wait its turn.
    act(action) {
      if (action === 'state') return { solved: solved(), moves: history.length, busy: mode !== 'idle', eta: +eta().toFixed(1) };
      if (action !== 'shuffle' && action !== 'solve') return 'bad';
      if (mode !== 'idle') {
        if (pending || mode === (action === 'shuffle' ? 'shuffling' : 'solving')) return 'busy';
        pending = action;
        return 'queued';
      }
      if (action === 'solve' && solved()) history.length = 0;
      begin(action);
      return action === 'shuffle' ? 'shuffling' : queue.length ? 'solving' : 'solved';
    },
    busy: () => mode !== 'idle' || glow > 0 || hop > 0,
    // Where it rests, in the group's space (the group's origin is the surface it sits on).
    setRest(x, z) { anchor.position.x = x; anchor.position.z = z; },
  };
}
