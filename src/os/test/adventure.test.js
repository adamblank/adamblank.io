import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createGame, buildWorld, parse } from '../programs/adventure/engine.js';
import { createAdventure } from '../programs/adventure/program.js';
import { Grid, isAllowed } from '../screen.js';
import { booted, fakeStorage } from './helpers.js';

const RAW = JSON.parse(fs.readFileSync(new URL('../programs/adventure/world.json', import.meta.url), 'utf8'));
const W = buildWorld(RAW);

function game(opts = {}) {
  const calls = [];
  const g = createGame(W, {
    rand: () => 0.99, storage: opts.storage || fakeStorage(),
    call: (m, ...a) => { calls.push([m, ...a]); return { ok: true, value: m === 'moon' ? 'full' : true }; },
  });
  g.start({ resume: false });
  const run = line => g.input(line).map(l => l.t).join('\n');
  const play = lines => lines.map(run).join('\n');
  return { g, calls, run, play };
}

// The three walkthroughs, one per ending.
const COZY = ['take mug', 's', 'search armchair', 'e', 'open drawer', 'w', 'w', 'take wood', 'e', 'light stove',
  'w', 's', 's', 'w', 's', 'give dundie to storekeeper', 'n', 'e', 'n', 'n', 'e', 'e', 'make coffee', 'fill mug', 'w', 'n', 'sit'];
const AURORA = ['s', 'w', 'take snowshoes', 'look under step', 's', 's', 'w', 'order soup', 'step left', 'w',
  'buy ticket', 'board train', 'out', 'up', 'give soup to hermit', 'up', 'up', 'wait'];
const GHOST = ['read notebook', 'read notebook', 's', 'take cube', 'solve cube', 'n', 'put cube in box', 's', 'up', 'open trunk', 'd',
  'e', 'open drawer', 'w', 'light lantern', 'w', 's', 's', 'w', 'n', 'unlock door with key', 'up', 'ring bell', 'd', 's', 'w',
  'talk to stationmaster', 'talk to stationmaster', 'e', 'e', 'e', 'e', 'wait', 'give letter to conductor'];

test('adventure parser: verbs, synonyms, articles, prepositions, directions', () => {
  assert.deepEqual(parse('n'), { verb: 'go', dir: 'n', words: [], rest: '' });
  assert.equal(parse('go north').dir, 'n');
  assert.equal(parse('climb up').dir, 'u');
  assert.equal(parse('exit').dir, 'out');
  const p = parse('Give the old LETTER to the conductor!');
  assert.equal(p.verb, 'give'); assert.equal(p.oText, 'old letter'); assert.equal(p.wText, 'conductor');
  assert.equal(parse('pick up the mug').verb, 'take');
  assert.equal(parse('pick the mug up').oText, 'mug');
  assert.equal(parse('turn the lamp off').verb, 'off');
  assert.equal(parse('look at the CRT').verb, 'examine');
  assert.equal(parse('x crt').oText, 'crt');
  assert.equal(parse('talk to the fox').oText, 'fox');
  assert.equal(parse("solve rubik's cube").oText, 'rubiks cube');
  assert.equal(parse('frobnicate the mug').verb, null);
  assert.equal(parse('look up').oText, 'up');
});

test('adventure: movement, look, take and drop, inventory, unknown words, darkness', () => {
  const { g, run } = game();
  assert.equal(g.state.room, 'desk');
  assert.match(run('look'), /At the Desk[\s\S]*Exits: south/);
  assert.match(run('n'), /can't go|no way|block/i);
  assert.match(run('take the java mug'), /Taken/);
  assert.match(run('i'), /Java mug \(cold dregs\)/);
  assert.match(run('take mug'), /already have/);
  assert.match(run('take crt'), /small moose/);
  assert.match(run('take window'), /scenery/);
  assert.match(run('x pothos'), /pothos/);
  assert.match(run('s'), /The Hearth/);
  assert.match(run('drop mug'), /Dropped/);
  assert.match(run('look'), /Java mug is here/);
  assert.match(run('get it'), /Taken/);
  assert.match(run('frobnicate'), /don't know the word "frobnicate"/);
  assert.match(run('mug'), /What do you want to do with the Java mug/);
  assert.match(run('take unicorn'), /unicorn/);
  assert.match(run('xyzzy'), /Fool/);
  assert.match(run('dance'), /./);
  assert.equal(g.state.moves > 5, true);
  assert.match(run('climb ladder'), /Sleeping Loft/);
  assert.match(run('d. water plant'), /splash/);
  assert.match(run('n. go to the hearth'), /The Hearth/);
  assert.match(run('map'), /valley/);
  // Several commands at once.
  assert.match(run('n. s'), /At the Desk[\s\S]*The Hearth/);
  // The tunnel is dark without the lantern, and the grue moves you on.
  g.state.room = 'viaduct'; g.state.flags.push('moose_gone');
  assert.match(run('e'), /pitch dark/);
  assert.doesNotMatch(run('wait'), /teeth/);
  assert.doesNotMatch(run('wait'), /teeth/);
  assert.match(run('wait'), /too many teeth/);
  assert.equal(g.state.room, 'viaduct');
});

test('adventure: the cube, the box, the key and the bell (a puzzle chain)', () => {
  const { g, run, calls } = game();
  run('s'); run('take cube');
  assert.match(run('solve cube'), /more scrambled/);         // you don't know the moves yet
  run('n');
  assert.match(run('read notebook'), /to-do list/);
  assert.match(run('read notebook'), /R U R' U'/);
  run('s');
  assert.match(run('solve cube'), /Solved/);
  assert.deepEqual(calls.find(c => c[0] === 'cube'), ['cube', 'solve']);
  run('n');
  assert.match(run('put cube in box'), /brass key/);
  assert.ok(g.has('key'));
  run('s'); run('w'); run('s'); run('s'); run('w'); run('n');
  assert.match(run('u'), /unlock the tower door/);
  assert.equal(g.state.room, 'belfry');
  assert.match(run('ring bell'), /moose jumps/);
  assert.ok(calls.some(c => c[0] === 'party' && c[1] === true));
  run('d'); run('s'); run('e'); run('e');
  assert.doesNotMatch(run('look'), /moose stands/);
});

test('adventure: each ending is reachable by its walkthrough', () => {
  for (const [route, end, host] of [[COZY, 'cozy', 'coffee'], [AURORA, 'aurora', 'aurora'], [GHOST, 'ghost', 'ghostTrain']]) {
    const { g, play, calls, run } = game();
    const out = play(route);
    assert.equal(g.over, end, `${end}: ${out.slice(-600)}`);
    assert.match(out, /THE END/);
    assert.ok(calls.some(c => c[0] === host), `${end} pokes the scene`);
    assert.match(run('look'), /story is over/);
    assert.match(run('undo'), /Undone/);
    assert.equal(g.over, null);
  }
});

test('adventure: the soup rules, the teapot, sudo, hints', () => {
  const { g, run } = game();
  run('s'); run('e');
  assert.match(run('make coffee in teapot'), /418/);
  assert.match(run('make me a coffee'), /Make it yourself/);
  assert.match(run('sudo make me a coffee'), /no coffee beans/);
  assert.match(run('hint'), /drawer/);
  g.state.room = 'square';
  assert.match(run('talk to soup man'), /NO SMALL TALK/);
  assert.match(run('order soup'), /holds it out/);
  assert.match(run('look'), /NO SOUP FOR YOU/);
  run('order soup');
  assert.match(run('step to the left'), /got soup/);
  assert.ok(g.has('soup'));
});

test('adventure: save, load, the autosave, and achievements persist', () => {
  const storage = fakeStorage();
  const a = game({ storage });
  a.run('take mug'); a.run('s');
  assert.match(a.run('save'), /Saved/);
  a.run('n'); a.run('drop mug');
  assert.match(a.run('load'), /Loaded[\s\S]*The Hearth/);
  assert.equal(a.g.state.room, 'hearth');
  assert.ok(a.g.has('mug'));
  a.run('n'); a.run('xyzzy');
  // A new game resumes the autosave; achievements are remembered.
  const b = createGame(W, { storage, rand: () => 0.99 });
  const text = b.start().map(l => l.t).join('\n');
  assert.match(text, /Picking up where you left off/);
  assert.equal(b.state.room, 'desk');
  assert.match(b.input('achievements').map(l => l.t).join('\n'), /Magic Word/);
  assert.match(b.input('score').map(l => l.t).join('\n'), /of \d+ points/);
});

test('adventure world: every exit, item, room, flag and ending checks out', () => {
  const rooms = new Set(Object.keys(W.rooms)), items = new Set(Object.keys(W.items));
  assert.ok(rooms.size >= 15 && rooms.size <= 25, `${rooms.size} rooms`);
  assert.ok(rooms.has(W.start));
  const flagsSet = new Set(W.flags || []), flagsUsed = new Map();
  const placed = new Set();
  const conds = [], effects = [];
  for (const r of Object.values(W.rooms)) for (const i of r.items) { assert.ok(items.has(i), `room ${r.id}: item ${i}`); placed.add(i); }
  // Exits point at real rooms.
  const edges = new Map([...rooms].map(r => [r, new Set()]));
  for (const r of Object.values(W.rooms)) {
    for (const [d, ex] of Object.entries(r.exits)) {
      for (const o of [].concat(ex)) {
        const to = typeof o === 'string' ? o : o.to;
        assert.ok(rooms.has(to), `${r.id} ${d} -> ${to}`);
        edges.get(r.id).add(to);
        if (o.if) conds.push([o.if, `${r.id}.${d}`]);
        if (o.when) conds.push([o.when, `${r.id}.${d}`]);
      }
    }
  }
  // Rules: objects are items, rooms are rooms; collect conditions and effects.
  const texts = [];
  for (const r of W.rules) {
    for (const o of [...(r.o || []), ...(r.w || [])]) if (o !== null && o !== '*' && o !== '') assert.ok(items.has(o), `rule ${r.id}: item ${o}`);
    for (const a of r.at || []) assert.ok(rooms.has(a), `rule ${r.id}: room ${a}`);
    if (r.if) conds.push([r.if, r.id]);
    for (const e of r.do || []) effects.push([e, r]);
    for (const s of r.seq || []) if (typeof s === 'object') for (const e of s.do || []) effects.push([e, r]);
    texts.push(r.say, r.else, ...(r.seq || []).map(s => (typeof s === 'string' ? s : s.say)));
  }
  for (const h of W.hints) { conds.push([h.if, 'hint']); texts.push(h.say); }
  const ends = new Set();
  for (const [e, r] of effects) {
    const [k, a, b] = e.split(':');
    if (['get', 'drop', 'del', 'put'].includes(k)) assert.ok(items.has(a), `effect ${e}`);
    if (['get', 'drop', 'put'].includes(k)) placed.add(a);
    if (k === 'put' || k === 'go') { const to = k === 'go' ? a : b; assert.ok(rooms.has(to), `effect ${e}`); for (const at of r.at || []) edges.get(at)?.add(to); }
    if (k === 'set') flagsSet.add(a);
    if (k === 'end') { assert.ok(W.endings[a], `ending ${a}`); ends.add(a); }
    if (k === 'ach') assert.ok(W.achievements[a], `achievement ${a}`);
    if (k === 'score') assert.ok(Number(a) > 0 && b, `score ${e}`);
    assert.ok(['set', 'clr', 'get', 'drop', 'del', 'put', 'go', 'look', 'hint', 'score', 'ach', 'end', 'glance', 'host'].includes(k), `effect ${e}`);
  }
  // Conditions name real things, and every flag tested is set somewhere.
  for (const [c, where] of conds) {
    for (const tok of [].concat(c).join(' ').split(/\s+/).filter(Boolean)) {
      for (let at of tok.split('|')) {
        at = at.replace(/^!/, '');
        const [k, a, b] = at.split(':');
        if (['has', 'here', 'gone'].includes(k)) assert.ok(items.has(a), `${where}: ${at}`);
        else if (k === 'in') { assert.ok(items.has(a), `${where}: ${at}`); assert.ok(rooms.has(b), `${where}: ${at}`); }
        else if (k === 'at') for (const x of a.split(',')) assert.ok(rooms.has(x), `${where}: ${at}`);
        else if (k === 'seen') assert.ok(rooms.has(a), `${where}: ${at}`);
        else if (!['lit', 'rand', 'moves'].includes(k)) flagsUsed.set(at, where);
      }
    }
  }
  for (const [f, where] of flagsUsed) if (f !== 'ended_cozy') assert.ok(flagsSet.has(f), `flag ${f} (in ${where}) is never set`);
  // Every item can be had: placed at the start or by some effect.
  for (const i of items) assert.ok(placed.has(i), `item ${i} can never appear`);
  // Every room is reachable from the start.
  const seen = new Set([W.start]), q = [W.start];
  while (q.length) for (const n of edges.get(q.shift())) if (!seen.has(n)) { seen.add(n); q.push(n); }
  assert.deepEqual([...rooms].filter(r => !seen.has(r)), []);
  // Every ending is reachable from some rule, and is played through above.
  assert.deepEqual([...ends].sort(), Object.keys(W.endings).sort());
  // Text only uses characters the CRT can draw.
  for (const r of Object.values(W.rooms)) texts.push(r.name, r.desc, r.darkDesc, ...Object.values(r.see || {}));
  for (const i of Object.values(W.items)) texts.push(i.name, i.desc, i.here, i.read, ...(i.chat || []));
  const flat = x => (Array.isArray(x) ? x.flatMap(flat) : x === undefined || x === null ? [] : [String(x)]);
  for (const t of flat(texts)) for (const ch of t) assert.ok(ch === '\n' || isAllowed(ch), `bad character ${JSON.stringify(ch)} in: ${t.slice(0, 60)}`);
  assert.ok(W.maxScore >= 50, `max score ${W.maxScore}`);
});

test('adventure: a pile of random commands never throws', () => {
  const words = ['take', 'drop', 'x', 'open', 'light', 'give', 'talk to', 'use', 'eat', 'n', 's', 'e', 'w', 'u', 'd', 'in', 'out', 'wait', 'read', 'push', 'sit', 'ring', 'board', 'follow', 'hint', 'undo', 'search'];
  const nouns = ['', 'mug', 'fox', 'cube', 'lantern', 'bell', 'moose', 'train', 'all', 'it', 'soup to hermit', 'letter to conductor', 'stove'];
  let seed = 7;
  const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const { run } = game();
  for (let i = 0; i < 800; i++) {
    const out = run(`${words[Math.floor(r() * words.length)]} ${nouns[Math.floor(r() * nouns.length)]}`);
    assert.equal(typeof out, 'string');
  }
});

test('adventure on the CRT: loads lazily, status line, typing, small screens, quit', async () => {
  const storage = fakeStorage();
  let loaded = 0;
  const p = createAdventure({ load: () => { loaded++; return Promise.resolve(RAW); }, storage, rand: () => 0.99, fresh: true });
  const st = { quit: false, cols: 40, rows: 12 };
  p.start({ quit: () => { st.quit = true; }, invalidate() {}, size: () => [st.cols, st.rows] });
  const draw = () => { const g = new Grid(st.cols, st.rows); const c = p.render(g); return { f: g.frame(), c }; };
  assert.match(draw().f.lines[1] + draw().f.lines[2], /Loading/);
  await new Promise(r => setTimeout(r, 0));
  assert.equal(loaded, 1);
  let { f, c } = draw();
  assert.match(f.lines[0], /At the Desk/);
  assert.equal(f.attrs[0][0], '4');
  assert.match(f.lines[st.rows - 1], /^> /);
  for (const ch of 'take mug') p.key({ key: ch });
  assert.match(draw().f.lines[st.rows - 1], /> take mug/);
  p.key({ key: 'Enter' });
  ({ f, c } = draw());
  assert.match(f.lines.join('\n'), /Taken/);
  assert.equal(c.y, st.rows - 1);
  p.key({ key: 'ArrowUp' });
  assert.match(draw().f.lines[st.rows - 1], /> take mug/);
  assert.equal(p.key({ key: 'Escape' }), true);      // clears the line
  assert.equal(p.key({ key: 'Escape' }), false);     // then lets the visitor stand up
  // The smallest screen still works.
  st.cols = 16; st.rows = 8;
  ({ f } = draw());
  assert.equal(f.lines.length, 8);
  assert.ok(f.lines.every(l => l.length === 16));
  for (const ch of 'quit') p.key({ key: ch });
  p.key({ key: 'Enter' });
  assert.equal(st.quit, true);
});

test('adventure from the shell: aliases, man page, piped, and back to the prompt', async () => {
  const b = booted();
  assert.match(b.run('adventure | cat'), /needs the whole screen/);
  assert.match(b.run('man adventure | cat'), /CABIN QUEST/);
  b.run('zork');
  assert.equal(b.os._program.name, 'adventure');
  await new Promise(r => setTimeout(r, 10));
  assert.match(b.screen(), /At the Desk/);
  b.type('xyzzy'); b.key('Enter');
  assert.ok(b.calls.some(c => c[0] === 'winkStar'));
  b.type('quit'); b.key('Enter');
  assert.equal(b.os._program, null);
  b.run('adv');
  await new Promise(r => setTimeout(r, 10));
  assert.match(b.screen(), /Picking up where you left off/);
  b.key('c', { ctrl: true });
  assert.equal(b.os._program, null);
});
