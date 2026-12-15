// The adventure engine: a small interpreter for the world in world.json. No
// DOM, no three.js, no screen: text commands in, lines of text out. The OS
// program (program.js) puts it on the CRT. The data format, in short:
//
//   rooms:  { id: { name, desc, exits, items, dark, zone, flavor, see, listen, smell } }
//   items:  { id: { name, a, words, desc, here, read, fixed, npc, light, chat, talk } }
//   rules:  [ { v, o, w, t, at, if, else, say, do, seq, id, once } ]   first match wins
//   hints:  [ { if, say } ]                                            first match wins
//   endings, achievements, flags (set at the start), intro, help, flavor (per zone)
//
// Text is a string, or an array of variants: [cond, text] pairs and a plain
// string as the fallback; the first that holds is used. `*word*` is bright.
// Conditions are space-separated tokens, all must hold; `a|b` is either; `!` negates:
//   has:x  here:x  at:r1,r2  in:x:room  gone:x  seen:room  lit  rand:0.3  flag
// Effects: set:f clr:f get:x drop:x del:x put:x:room go:room look hint
//          score:N:key ach:id end:id host:member:args.. glance:N

const DIRS = {
  n: 'north', s: 'south', e: 'east', w: 'west', ne: 'northeast', nw: 'northwest', se: 'southeast', sw: 'southwest',
  u: 'up', d: 'down', in: 'in', out: 'out',
};
const DIR_WORDS = {
  north: 'n', south: 's', east: 'e', west: 'w', northeast: 'ne', northwest: 'nw', southeast: 'se', southwest: 'sw',
  up: 'u', down: 'd', inside: 'in', outside: 'out', exit: 'out', leave: 'out', upstairs: 'u', downstairs: 'd', ascend: 'u', descend: 'd',
  ...Object.fromEntries(Object.keys(DIRS).map(k => [k, k])),
};
// Words for each verb. Two-word phrases are matched first.
const VERBS = {
  look: ['look', 'l'],
  examine: ['examine', 'x', 'inspect', 'check', 'describe', 'look at', 'study', 'watch', 'look through', 'view'],
  go: ['go', 'walk', 'run', 'head', 'travel', 'hike', 'proceed'],
  take: ['take', 'get', 'grab', 'pick up', 'pick', 'collect', 'steal', 'acquire'],
  drop: ['drop', 'discard', 'put down', 'throw away', 'toss'],
  inventory: ['inventory', 'i', 'inv', 'invent', 'items'],
  use: ['use', 'apply', 'operate'],
  open: ['open', 'unlock', 'unwrap'],
  close: ['close', 'shut', 'lock'],
  read: ['read', 'skim', 'consult'],
  talk: ['talk', 'talk to', 'speak', 'speak to', 'speak with', 'talk with', 'chat', 'chat with', 'ask', 'greet', 'tell', 'hello', 'hi'],
  give: ['give', 'offer', 'hand', 'trade', 'show'],
  feed: ['feed'],
  eat: ['eat', 'taste', 'bite', 'devour', 'nibble'],
  drink: ['drink', 'sip', 'quaff', 'slurp'],
  light: ['light', 'ignite', 'kindle', 'burn', 'strike'],
  on: ['turn on', 'switch on', 'start', 'activate', 'power', 'power on', 'boot'],
  off: ['turn off', 'switch off', 'extinguish', 'blow out', 'put out', 'douse', 'snuff', 'stop'],
  wait: ['wait', 'z', 'rest a moment', 'linger', 'stay'],
  search: ['search', 'look under', 'look in', 'look inside', 'look behind', 'rummage', 'dig', 'feel', 'lift'],
  push: ['push', 'press', 'move', 'shove', 'slide', 'roll'],
  pull: ['pull', 'tug', 'yank', 'drag'],
  climb: ['climb', 'scale', 'clamber'],
  ring: ['ring', 'toll', 'chime', 'bong'],
  sit: ['sit', 'sit down', 'sit at', 'sit on', 'sit in', 'rock'],
  water: ['water'],
  stand: ['stand', 'stand up', 'get up'],
  sleep: ['sleep', 'nap', 'lie down', 'snooze', 'doze'],
  listen: ['listen', 'hear', 'listen to'],
  smell: ['smell', 'sniff'],
  pet: ['pet', 'stroke', 'pat', 'hug', 'cuddle', 'scratch'],
  wear: ['wear', 'don', 'put on', 'strap on'],
  buy: ['buy', 'purchase', 'pay', 'pay for'],
  order: ['order', 'request'],
  say: ['say', 'answer', 'reply', 'shout out', 'whisper'],
  type: ['type', 'enter command'],
  write: ['write', 'sign', 'scribble', 'write in'],
  play: ['play'],
  solve: ['solve', 'unscramble', 'fix up'],
  shuffle: ['shuffle', 'scramble', 'mix up', 'twist'],
  shake: ['shake', 'jiggle', 'rattle'],
  follow: ['follow', 'track', 'chase', 'pursue'],
  board: ['board', 'ride', 'catch', 'get on', 'hop on', 'climb aboard', 'get in', 'enter'],
  step: ['step', 'shuffle left', 'sidestep'],
  chop: ['chop', 'split', 'cut', 'hack'],
  fix: ['fix', 'repair', 'mend', 'hammer', 'nail', 'stomp'],
  make: ['make', 'brew', 'cook', 'prepare', 'boil'],
  sudo: ['sudo'],
  fill: ['fill', 'refill', 'top up'],
  pour: ['pour', 'tip', 'spill'],
  put: ['put', 'insert', 'place', 'set', 'stick'],
  knock: ['knock', 'knock on'],
  xyzzy: ['xyzzy'], plugh: ['plugh'],
  dance: ['dance', 'boogie', 'jig'], sing: ['sing', 'hum', 'whistle'],
  swear: ['swear', 'curse', 'damn', 'shit', 'fuck', 'dammit', 'darn', 'heck'],
  jump: ['jump', 'hop', 'leap'], yell: ['yell', 'shout', 'scream', 'yodel', 'holler'],
  think: ['think', 'ponder', 'meditate'], kiss: ['kiss', 'smooch'],
  attack: ['attack', 'kill', 'hit', 'punch', 'fight', 'kick', 'slay', 'stab'],
  pray: ['pray'], laugh: ['laugh', 'lol', 'giggle'], cry: ['cry', 'sob', 'weep'], wave: ['wave'],
  score: ['score', 'points'], hint: ['hint', 'hints', 'clue', 'stuck', 'help me'],
  help: ['help', '?', 'commands', 'verbs'], save: ['save'], load: ['load', 'restore'],
  restart: ['restart', 'new game', 'reset'], quit: ['quit', 'q', 'bye', 'logout'],
  undo: ['undo', 'oops'], again: ['again', 'g'], achievements: ['achievements', 'trophies', 'ach', 'awards', 'endings'],
  map: ['map'], exits: ['exits'], diagnose: ['diagnose', 'health', 'status'],
};
const PHRASES = [];   // [words[], verb], longest first
for (const [v, ws] of Object.entries(VERBS)) for (const w of ws) PHRASES.push([w.split(' '), v]);
PHRASES.sort((a, b) => b[0].length - a[0].length);
const PREPS = new Set(['to', 'with', 'on', 'onto', 'in', 'into', 'at', 'from', 'under', 'through', 'using', 'inside', 'about', 'for', 'over', 'across', 'off']);
const ARTICLES = new Set(['the', 'a', 'an', 'some', 'my', 'your', 'this', 'that', 'these', 'those', 'please', 'of']);
const META = new Set(['score', 'hint', 'help', 'save', 'load', 'restart', 'quit', 'undo', 'again', 'achievements', 'inventory', 'map', 'diagnose']);

const SAVE_KEY = 'cabinos.adventure.save', AUTO_KEY = 'cabinos.adventure.auto';
const ACH_KEY = 'cabinos.adventure.ach', ENDS_KEY = 'cabinos.adventure.endings';

// Normalises the raw data once: word lists, rule verb lists, the total score.
export function buildWorld(raw) {
  const world = { ...raw, built: true, items: {}, rooms: {}, rules: [], maxScore: 0 };
  for (const [id, r] of Object.entries(raw.rooms)) world.rooms[id] = { id, items: [], exits: {}, ...r };
  for (const [id, it] of Object.entries(raw.items)) {
    const words = new Set();
    for (const w of [...(it.words || []), it.name || id]) {
      const n = norm(w);
      words.add(n);
      for (const t of n.split(' ')) if (t) words.add(t);
    }
    world.items[id] = { id, ...it, wordSet: words, phrases: [...(it.words || []), it.name || id].map(norm) };
  }
  const seen = new Set();
  const scan = list => {
    for (const e of list || []) {
      const p = e.split(':');
      if (p[0] === 'score' && !seen.has(p[2])) { seen.add(p[2]); world.maxScore += Number(p[1]) || 0; }
    }
  };
  (raw.rules || []).forEach((r, i) => {
    const rule = { ...r, id: r.id || `r${i}`, v: [].concat(r.v || []), o: r.o === undefined ? undefined : [].concat(r.o), w: r.w === undefined ? undefined : [].concat(r.w) };
    if (r.at) rule.at = [].concat(r.at);
    if (r.t) rule.t = [].concat(r.t).map(t => norm(t).split(' ').filter(w => !ARTICLES.has(w)).join(' '));
    world.rules.push(rule);
    scan(r.do);
    for (const s of r.seq || []) if (s && typeof s === 'object') scan(s.do);
  });
  return world;
}

export function norm(s) {
  return String(s).toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9?\s-]/g, ' ').replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
}

// Splits one command into { verb, words (after the verb), o, w, dir, rest }.
export function parse(line) {
  let toks = norm(line).split(' ').filter(Boolean);
  if (!toks.length) return null;
  // "turn the lamp on" -> "turn on the lamp"
  if ((toks[0] === 'turn' || toks[0] === 'switch') && ['on', 'off'].includes(toks[toks.length - 1]) && toks.length > 2) {
    toks = [toks[0], toks[toks.length - 1], ...toks.slice(1, -1)];
  }
  if (toks[0] === 'pick' && toks[toks.length - 1] === 'up' && toks.length > 2) toks = ['pick', 'up', ...toks.slice(1, -1)];
  let verb = null, n = 0;
  for (const [ws, v] of PHRASES) {
    if (ws.length <= toks.length && ws.every((w, i) => toks[i] === w)) { verb = v; n = ws.length; break; }
  }
  if (!verb && DIR_WORDS[toks[0]] && toks.length === 1) return { verb: 'go', dir: DIR_WORDS[toks[0]], words: [], rest: '' };
  if (!verb) return { verb: null, word: toks[0], words: toks, rest: toks.join(' ') };
  let rest = toks.slice(n);
  const raw = rest.join(' ');
  if (verb === 'go' || (verb === 'climb' && rest.length === 1 && DIR_WORDS[rest[0]])) {
    const d = rest.filter(w => !ARTICLES.has(w) && w !== 'to');
    if (d.length === 1 && DIR_WORDS[d[0]]) return { verb: 'go', dir: DIR_WORDS[d[0]], words: d, rest: raw };
    if (verb === 'go' && !d.length) return { verb: 'go', dir: null, words: [], rest: '' };
    if (verb === 'go') return { verb: 'go', dir: null, words: d, rest: d.join(' ') };
  }
  if (verb === 'climb' && !rest.length) return { verb: 'go', dir: 'u', words: [], rest: '' };
  if (verb === 'board' && !rest.length && toks[0] === 'enter') return { verb: 'go', dir: 'in', words: [], rest: '' };
  if (verb === 'look' && rest.length) {           // "look north", "look up", "look at x"
    const d = rest.filter(w => !ARTICLES.has(w));
    if (d.length === 1 && DIR_WORDS[d[0]] && !['in', 'out'].includes(d[0])) return { verb: 'examine', o: null, oText: d[0], words: d, rest: d[0] };
    verb = 'examine';
  }
  const words = rest.filter(w => !ARTICLES.has(w));
  let o = [], w = null;
  for (const t of words) {
    if (w === null && PREPS.has(t) && o.length) { w = []; continue; }
    if (w === null && PREPS.has(t) && !o.length) continue;   // "talk to x", "look at x"
    (w || o).push(t);
  }
  return { verb, words, oText: o.join(' '), wText: w ? w.join(' ') : '', rest: words.join(' '), raw };
}

const bool = s => (s === 'true' ? true : s === 'false' ? false : s !== '' && !isNaN(Number(s)) ? Number(s) : s);

export function createGame(raw, opts = {}) {
  const world = raw.built ? raw : buildWorld(raw);
  const rand = opts.rand || Math.random;
  const call = opts.call || (() => ({ ok: false }));
  const storage = opts.storage || null;
  const sget = k => { try { return storage?.get(k) ?? null; } catch { return null; } };
  const sset = (k, v) => { try { storage?.set(k, v); } catch { /* full */ } };
  const loadSet = k => { try { const a = JSON.parse(sget(k) || '[]'); return new Set(Array.isArray(a) ? a : []); } catch { return new Set(); } };
  const achieved = loadSet(ACH_KEY), endingsSeen = loadSet(ENDS_KEY);

  let S;            // the state: everything a save holds
  let out = [];     // lines produced by the current command
  let undoStack = [], lastLine = '', it = null;

  function fresh() {
    const loc = {};
    for (const [rid, r] of Object.entries(world.rooms)) for (const i of r.items) loc[i] = rid;
    for (const [id, item] of Object.entries(world.items)) if (item.at && !(id in loc)) loc[id] = item.at;
    return { v: 1, room: world.start, prev: world.start, loc, flags: [...(world.flags || [])], score: {}, moves: 0, visited: [world.start], seq: {}, done: [], dark: 0, over: null, hints: 0 };
  }

  // ---- output ----
  // `*x*` marks bright text; the markers are removed.
  function say(text, attr = '2') {
    if (text === undefined || text === null) return;
    for (const para of String(subst(text)).split('\n')) {
      let t = '', a = '', bright = false;
      for (const ch of para) {
        if (ch === '*') { bright = !bright; continue; }
        t += ch; a += bright ? '3' : attr;
      }
      out.push({ t, a });
    }
  }
  const dim = t => say(t, '1');
  function subst(s) {
    return String(s).replace(/\{(\w+)\}/g, (m, k) => {
      if (k === 'score') return String(score());
      if (k === 'max') return String(world.maxScore);
      if (k === 'moves') return String(S.moves);
      if (k === 'rank') return rank();
      if (k === 'moon') { const r = call('moon'); return r.ok && typeof r.value === 'string' ? r.value : 'waxing crescent'; }
      return m;
    });
  }

  // ---- state helpers ----
  const flag = f => S.flags.includes(f);
  const setFlag = (f, on) => { const i = S.flags.indexOf(f); if (on && i < 0) S.flags.push(f); if (!on && i >= 0) S.flags.splice(i, 1); };
  const room = () => world.rooms[S.room];
  const where = id => S.loc[id] ?? null;
  const has = id => where(id) === 'inv';
  const present = id => has(id) || where(id) === S.room;
  const score = () => Object.values(S.score).reduce((a, b) => a + b, 0);
  function lit(r = room()) {
    if (!r.dark) return true;
    for (const [id, item] of Object.entries(world.items)) if (item.light && present(id) && test(item.light)) return true;
    return false;
  }
  function visible() {     // ids in scope: inventory, and the room's items when you can see them
    const ids = [];
    const canSee = lit();
    for (const [id, l] of Object.entries(S.loc)) if (l === 'inv' || (l === S.room && canSee)) ids.push(id);
    return ids;
  }

  function test(c) {
    if (!c) return true;
    if (Array.isArray(c)) return c.every(test);
    return String(c).split(/\s+/).filter(Boolean).every(tok => tok.split('|').some(atom));
  }
  function atom(tok) {
    if (tok[0] === '!') return !atom(tok.slice(1));
    const [k, a, b] = tok.split(':');
    switch (k) {
      case 'has': return has(a);
      case 'here': return present(a);
      case 'at': return a.split(',').includes(S.room);
      case 'in': return where(a) === b;
      case 'gone': return where(a) === null;
      case 'seen': return S.visited.includes(a);
      case 'lit': return lit();
      case 'rand': return rand() < Number(a);
      case 'moves': return S.moves >= Number(a);
      default: return flag(tok);
    }
  }
  function T(x) {
    if (x === undefined || x === null) return undefined;
    if (!Array.isArray(x)) return x;
    for (const v of x) {
      if (Array.isArray(v)) { if (test(v[0])) return T(v[1]); } else return v;
    }
    return undefined;
  }

  function run(effects) {
    for (const e of [].concat(effects || [])) {
      const p = e.split(':');
      const [k, a, b] = p;
      switch (k) {
        case 'set': setFlag(a, true); break;
        case 'clr': setFlag(a, false); break;
        case 'get': S.loc[a] = 'inv'; break;
        case 'drop': S.loc[a] = S.room; break;
        case 'del': S.loc[a] = null; break;
        case 'put': S.loc[a] = b; break;
        case 'go': moveTo(a); break;
        case 'look': describe(); break;
        case 'hint': dim(currentHint()); break;
        case 'score':
          if (!S.score[b]) { S.score[b] = Number(a); dim(`(+${a} points: ${score()} of ${world.maxScore})`); }
          break;
        case 'ach': award(a); break;
        case 'end': finish(a); break;
        case 'glance': call('glance', Number(a) || 5); break;
        case 'host': call(a, ...p.slice(2).map(bool)); break;
        default: break;
      }
    }
  }

  function award(id) {
    const ach = world.achievements?.[id];
    if (!ach || S.done.includes('ach:' + id)) return;
    S.done.push('ach:' + id);
    const isNew = !achieved.has(id);
    achieved.add(id);
    sset(ACH_KEY, JSON.stringify([...achieved]));
    say(`*achievement${isNew ? '' : ' (again)'}: ${ach.title}*`, '1');
    dim(ach.text);
  }

  const RANKS = ['Tourist', 'Day Tripper', 'Weekender', 'Local', 'Trail Guide', 'Old Hand', 'Keeper of the Cabin'];
  function rank() {
    const f = world.maxScore ? score() / world.maxScore : 0;
    return RANKS[Math.min(RANKS.length - 1, Math.floor(f * (RANKS.length - 1) + 0.0001))];
  }

  function finish(id) {
    const e = world.endings[id];
    S.over = id;
    endingsSeen.add(id);
    sset(ENDS_KEY, JSON.stringify([...endingsSeen]));
    say('');
    say(`*~ ${e.title} ~*`);
    say(T(e.text));
    say('');
    say(`*THE END.* You scored ${score()} of ${world.maxScore} in ${S.moves} moves: ${rank()}.`);
    const n = Object.keys(world.endings).length;
    dim(`Endings found: ${[...endingsSeen].filter(k => world.endings[k]).length} of ${n}. ` +
      (endingsSeen.size < n ? 'There are others out there.' : 'You found them all. The cabin is proud of you.'));
    dim('Type `restart` to play again, `undo` to step back, or `quit`.');
    sset(AUTO_KEY, '');
  }

  // ---- describing ----
  function itemName(id, def = false) {
    const it = world.items[id];
    if (def) return it.a === '' ? it.name : `the ${it.name}`;
    const a = it.a ?? (/^[aeiou]/i.test(it.name) ? 'an' : 'a');
    return a ? `${a} ${it.name}` : it.name;
  }
  function list(names) {
    if (names.length < 2) return names.join('');
    return names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1];
  }
  function exitsOf(r) {
    const outs = [], seenTo = new Set();
    for (const [d, ex] of Object.entries(r.exits)) {
      const opt = pickExit(ex);
      if (!opt || (opt.hide && !test(opt.if)) || seenTo.has(opt.to)) continue;
      seenTo.add(opt.to);
      outs.push(DIRS[d] || d);
    }
    return outs;
  }
  function pickExit(ex) {
    const opts = [].concat(ex).map(o => (typeof o === 'string' ? { to: o } : o));
    return opts.find(o => !o.when || test(o.when)) || null;
  }

  function describe(brief = false, exits = true) {
    const r = room();
    say(`*${T(r.name)}*`);
    if (!lit(r)) {
      say(T(r.darkDesc) || 'It is pitch dark. You are likely to be eaten by a grue.');
      return;
    }
    if (!brief) say(T(r.desc));
    else if (r.brief) say(T(r.brief));
    const plain = [];
    for (const id of Object.keys(S.loc)) {
      if (S.loc[id] !== S.room) continue;
      const item = world.items[id];
      if (item.quiet && test(item.quiet === true ? '' : item.quiet)) continue;
      const here = T(item.here);
      if (here) say(here); else if (!item.quiet) plain.push(itemName(id));
    }
    if (plain.length) say(`You can see ${list(plain)} here.`);
    flavor(r, 0.4);
    if (exits) showExits();
  }
  function showExits() {
    if (!lit()) return;
    const ex = exitsOf(room());
    if (ex.length) dim(`Exits: ${ex.join(', ')}.`);
  }
  function flavor(r, p) {
    const pool = [...(r.flavor || []), ...((r.zone && world.flavor?.[r.zone]) || [])].filter(f => !Array.isArray(f) || test(f[0]));
    if (pool.length && rand() < p) {
      const f = pool[Math.floor(rand() * pool.length)];
      say(Array.isArray(f) ? f[1] : f, '1');
    }
  }

  function moveTo(id) {
    if (!world.rooms[id]) return;
    if (lit()) S.prev = S.room;
    S.room = id;
    S.dark = 0;
    const first = !S.visited.includes(id);
    if (first) S.visited.push(id);
    describe(!first, false);
    for (const r of world.rules) {
      if (!r.v.includes('enter') || !r.at || !r.at.includes(id)) continue;
      if (r.once && S.done.includes(r.id)) continue;
      if (!test(r.if)) continue;
      fire(r);
      if (S.over || S.room !== id) return;
    }
    showExits();
    if (world.achievements?.cartographer && S.visited.length === Object.keys(world.rooms).length) award('cartographer');
  }

  // ---- nouns ----
  function resolve(text, scope) {
    if (!text) return { id: null };
    if (['it', 'them', 'him', 'her'].includes(text) && it && scope.includes(it)) return { id: it };
    const toks = text.split(' ');
    const head = toks[toks.length - 1];
    let best = [], bestScore = 0;
    for (const id of scope) {
      const item = world.items[id];
      let sc = 0;
      if (item.phrases.includes(text)) sc = 100;
      else if (item.wordSet.has(head)) sc = 1 + toks.filter(t => item.wordSet.has(t)).length;
      if (sc > bestScore) { best = [id]; bestScore = sc; } else if (sc && sc === bestScore) best.push(id);
    }
    if (best.length > 1) {
      const inv = best.filter(has);
      if (inv.length === 1) best = inv;
    }
    if (best.length === 1) { it = best[0]; return { id: best[0] }; }
    if (best.length > 1) return { id: null, ambiguous: best };
    // scenery: words in the room's `see` map
    const r = room();
    if (r.see && lit()) {
      for (const [k, v] of Object.entries(r.see)) {
        const keys = k.split('|').map(norm);
        if (keys.includes(text) || keys.includes(head)) return { id: null, scenery: v, word: head };
      }
    }
    if (world.see) {
      for (const [k, v] of Object.entries(world.see)) {
        const [keys, cond] = k.split('@');
        if (cond && !test(cond.replace(/,/g, ' '))) continue;
        if (keys.split('|').map(norm).some(w => w === text || w === head)) return { id: null, scenery: v, word: head };
      }
    }
    return { id: null };
  }

  // ---- rules ----
  function matches(r, c) {
    if (!r.v.includes(c.verb)) return false;
    if (r.at && !r.at.includes(S.room)) return false;
    if (r.o !== undefined) {
      if (r.o[0] === '*') { if (!c.o) return false; }
      else if (r.o[0] === '') { if (c.o || c.oText) return false; }
      else if (!r.o.includes(c.o)) return false;
    }
    if (r.w !== undefined) {
      if (r.w[0] === '*') { if (!c.w) return false; }
      else if (r.w[0] === '') { if (c.w || c.wText) return false; }
      else if (!r.w.includes(c.w)) return false;
    }
    if (r.t && !r.t.includes(c.rest || '')) return false;
    return true;
  }
  function fire(r) {
    if (r.once) S.done.push(r.id);
    if (r.seq) {
      const n = S.seq[r.id] || 0;
      const e = r.seq[r.loop ? n % r.seq.length : Math.min(n, r.seq.length - 1)];
      S.seq[r.id] = n + 1;
      if (typeof e === 'string') say(e); else { say(T(e.say)); run(e.do); }
    }
    say(T(r.say));
    run(r.do);
  }
  function tryRules(c) {
    for (const r of world.rules) {
      if (r.v.includes('enter')) continue;
      if (!matches(r, c)) continue;
      if (r.once && S.done.includes(r.id)) continue;
      if (!test(r.if)) {
        if (r.else !== undefined) { say(T(r.else)); return true; }
        continue;
      }
      fire(r);
      return true;
    }
    return false;
  }

  // ---- hints ----
  function currentHint() {
    for (const h of world.hints || []) if (test(h.if)) return T(h.say);
    return 'You seem to be doing fine. Wander, look at things, talk to everyone.';
  }

  // ---- the verbs ----
  function go(dir, where = '') {
    if (!dir && where) {      // "go to town": a neighbouring place by name
      const ws = where.split(' ').filter(w => !['to', 'the', 'into', 'towards', 'toward'].includes(w));
      for (const [d, ex] of Object.entries(room().exits)) {
        const o = pickExit(ex);
        if (!o || (o.hide && !test(o.if))) continue;
        const name = norm(T(world.rooms[o.to].name)) + ' ' + o.to;
        if (ws.length && ws.every(w => name.split(' ').includes(w))) { go(d); return; }
      }
    }
    if (!dir) { say('Which way? (north, south, east, west, up, down, in, out)'); return; }
    const r = room();
    const ex = r.exits[dir] && pickExit(r.exits[dir]);
    if (!ex || (ex.hide && !test(ex.if))) {
      if (!lit(r)) { say('You stumble about in the dark and bark your shin on something. Best go back the way you came.'); return; }
      say(T(r.noexit) || pick(world.noexit || ["You can't go that way."]));
      return;
    }
    if (ex.if && !test(ex.if)) { say(T(ex.no) || "You can't go that way."); return; }
    if (ex.say) say(T(ex.say));
    run(ex.do);
    moveTo(ex.to);
  }
  const pick = a => a[Math.floor(rand() * a.length)];

  function defaults(c) {
    const item = c.o && world.items[c.o];
    const nm = item ? itemName(c.o, true) : '';
    switch (c.verb) {
      case 'look': describe(); return;
      case 'examine':
        if (!c.oText) { describe(); return; }
        if (c.oText === 'up' || c.oText === 'sky') { say(T(room().sky) || T(world.sky) || 'The night sky, thick with stars.'); return; }
        if (DIR_WORDS[c.oText]) { say('You see nothing special that way.'); return; }
        say(T(item.desc) || `Nothing special about ${nm}.`);
        return;
      case 'read': say(T(item.read) || `There's nothing written on ${nm}.`); return;
      case 'search': say(T(item.search) || `You search ${nm} and find nothing of interest.`); return;
      case 'take':
        if (has(c.o)) { say('You already have that.'); return; }
        if (item.npc) { say(T(item.take) || `${cap(nm)} would rather you didn't.`); return; }
        if (item.fixed) { say(typeof item.fixed === 'string' || Array.isArray(item.fixed) ? T(item.fixed) : "That's not going anywhere."); return; }
        S.loc[c.o] = 'inv'; say(T(item.take) || 'Taken.'); return;
      case 'drop':
        if (!has(c.o)) { say("You aren't carrying that."); return; }
        S.loc[c.o] = S.room; say('Dropped.'); return;
      case 'talk':
        if (item.chat) { const k = 'chat:' + c.o, n = S.seq[k] || 0; S.seq[k] = n + 1; say(T(item.chat[n % item.chat.length])); return; }
        if (item.talk) { say(T(item.talk)); return; }
        say(item.npc ? `${cap(nm)} has nothing to say to you.` : `You talk to ${nm} for a while. It's a good listener.`);
        return;
      case 'give':
        if (!has(c.o)) { say("You aren't carrying that."); return; }
        if (!c.w) { say(`Give ${nm} to whom?`); return; }
        say(world.items[c.w].npc ? `${cap(itemName(c.w, true))} doesn't seem interested in ${nm}.` : "That doesn't take gifts.");
        return;
      case 'feed': say(item.npc ? `You have nothing ${nm} wants to eat. (Try giving something.)` : 'That would be a waste of food.'); return;
      case 'eat': say(T(item.eat) || "That's not food. Not even cabin-fever food."); return;
      case 'drink': say(T(item.drink) || "You can't drink that."); return;
      case 'open': say(T(item.open) || `You can't open ${nm}.`); return;
      case 'close': say(`You can't close ${nm}.`); return;
      case 'light': case 'on': say(`You can't ${c.verb === 'on' ? 'switch on' : 'light'} ${nm}.`); return;
      case 'off': say(`You can't switch off ${nm}.`); return;
      case 'push': case 'pull': say(T(item.push) || 'Nothing happens.'); return;
      case 'pet': say(item.npc ? `${cap(nm)} tolerates this with great dignity.` : `You give ${nm} a pat. It doesn't purr.`); return;
      case 'wear': say(`You can't wear ${nm}.`); return;
      case 'smell': say(T(item.smell) || `${cap(nm)} smells faintly of woodsmoke. Everything here does.`); return;
      case 'use': say(c.w ? 'Nothing happens.' : `How do you want to use ${nm}? Try a more specific verb: open, read, light, give, wear...`); return;
      case 'put': case 'fill': case 'pour': say(c.w ? "That doesn't fit there." : `${cap(c.verb)} ${nm} where?`); return;
      case 'attack': say(item.npc ? "Violence isn't the answer. Not in a cozy game." : `You punch ${nm}. ${cap(nm)} wins.`); return;
      case 'kiss': say(item.npc ? `${cap(nm)} looks deeply alarmed.` : `You kiss ${nm}. Nobody saw. Probably.`); return;
      case 'climb': say(`You can't climb ${nm}.`); return;
      case 'water': say(item.npc ? `${cap(nm)} gives you a very wet look.` : `You give ${nm} a splash. It didn't need it, but it appreciates the thought.`); return;
      default: say(`You can't ${c.verb} ${nm}.`);
    }
  }
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

  // Verbs with no object (or no item needed).
  function bare(c) {
    const r = room();
    switch (c.verb) {
      case 'look': describe(); return true;
      case 'inventory': {
        const inv = Object.keys(S.loc).filter(has);
        if (!inv.length) { say("You're empty-handed. Even your pockets have given up."); return true; }
        say('You are carrying:');
        for (const id of inv) say('  ' + (T(world.items[id].inv) || itemName(id)));
        return true;
      }
      case 'wait': say(pick(['Time passes.', 'You wait. The snow does not.', 'A minute goes by, unhurried.'])); flavor(r, 0.9); return true;
      case 'listen': say(T(r.listen) || 'Snow-hush. Somewhere, a stove ticks.'); return true;
      case 'smell': say(T(r.smell) || 'Pine, cold air and a little woodsmoke.'); return true;
      case 'sit': say('There is nowhere especially comfy to sit here.'); return true;
      case 'stand': say('You are standing. Good posture, too.'); return true;
      case 'sleep': say("It's a bit early for that, and there's coffee to be had."); return true;
      case 'xyzzy': say('A hollow voice says "Fool."'); return true;
      case 'plugh': say('A hollow voice says "Plugh." It sounds a little embarrassed.'); return true;
      case 'dance': say(pick(['You dance a little jig. The snow is unimpressed.', 'You do the Elaine. It is exactly as bad as you remember.'])); return true;
      case 'sing': say(pick(['You sing a verse of "Let It Snow". It obliges, eventually.', 'You hum a few bars. A distant owl harmonises, badly.'])); return true;
      case 'swear': say(pick(['Serenity now!', 'Language! The moose is listening.', 'Such language, in a cozy game.'])); return true;
      case 'jump': say('You jump on the spot. Nothing changes, except your heart rate.'); return true;
      case 'yell': say('Your voice rolls across the valley and comes back, smaller.'); return true;
      case 'think': say(currentHint()); return true;
      case 'pray': say('You ask for guidance. The universe suggests typing `hint`.'); return true;
      case 'laugh': say('You laugh. Somewhere, a fox laughs back. Or coughs. Hard to say with foxes.'); return true;
      case 'cry': say("There, there. It's a cozy game. Have a coffee."); return true;
      case 'wave': say('You wave. Nobody waves back, but it felt friendly.'); return true;
      case 'kiss': say('You blow a kiss at the night. It freezes and tinkles to the ground.'); return true;
      case 'attack': say('You shadowbox the cold. The cold wins on points.'); return true;
      case 'knock': say('Knock knock. Nobody answers. Classic.'); return true;
      case 'say': say(c.rest ? `You say "${c.rest}". Nobody answers.` : 'Say what?'); return true;
      case 'type': say('There is no keyboard here. (Well, there is. But not in here.)'); return true;
      case 'make': say("Make what? You're not much of a maker without the right things."); return true;
      case 'sudo': say("You're not in the sudoers file. This incident will be reported."); return true;
      case 'step': say('You step to one side. Then back. Nobody notices.'); return true;
      case 'board': say("There's nothing here to board."); return true;
      case 'follow': say('Follow what? Your nose?'); return true;
      case 'ring': say('Ring what?'); return true;
      case 'climb': go('u'); return true;
      case 'talk': case 'pet': case 'feed': {
        const npcs = visible().filter(id => world.items[id].npc && !has(id));
        if (npcs.length === 1) { c.o = npcs[0]; c.oText = npcs[0]; if (!tryRules(c)) defaults(c); return true; }
        say(npcs.length ? `Which one? ${cap(list(npcs.map(i => itemName(i, true))))}?` : "There's nobody here but you. And possibly a grue.");
        return true;
      }
      case 'search': say('You poke around and find nothing new.'); return true;
      case 'exits': { const ex = exitsOf(r); say(lit() && ex.length ? `Exits: ${ex.join(', ')}.` : 'No obvious exits.'); return true; }
      case 'map': say(T(world.map) || 'You never were much of a map person.'); return true;
      case 'diagnose': say(T(world.diagnose) || 'You are in fine shape.'); return true;
      default: return false;
    }
  }

  function meta(c) {
    switch (c.verb) {
      case 'help': for (const l of world.help) dim(l); return true;
      case 'score':
        say(`You have ${score()} of ${world.maxScore} points in ${S.moves} moves. That makes you a ${rank()}.`);
        return true;
      case 'hint': S.hints++; dim(currentHint()); return true;
      case 'achievements': {
        const all = Object.entries(world.achievements || {});
        say(`Achievements: ${all.filter(([k]) => achieved.has(k)).length} of ${all.length}.`);
        for (const [k, a] of all) if (achieved.has(k)) say(`  *${a.title}*: ${a.text}`);
        const left = all.filter(([k]) => !achieved.has(k)).length;
        if (left) dim(`  (${left} more to find)`);
        const ends = Object.entries(world.endings);
        say(`Endings: ${ends.filter(([k]) => endingsSeen.has(k)).length} of ${ends.length}.`);
        for (const [k, e] of ends) if (endingsSeen.has(k)) say(`  *${e.title}*`);
        return true;
      }
      case 'save': sset(SAVE_KEY, JSON.stringify(S)); say('Saved. (`load` brings you back here.)'); return true;
      case 'load': {
        const s = sget(SAVE_KEY);
        if (!s || !restore(s)) { say('There is no saved game.'); return true; }
        say('Loaded.'); describe(); return true;
      }
      case 'restart': undoStack.push(JSON.stringify(S)); S = fresh(); say(T(world.intro)); say(''); describe(); return true;
      case 'undo': {
        const prev = undoStack.pop();
        if (!prev) { say("You can't undo any further."); return true; }
        S = JSON.parse(prev); say('Undone.'); describe(); return true;
      }
      default: return false;
    }
  }

  function restore(s) {
    try {
      const st = JSON.parse(s);
      if (!st || !world.rooms[st.room] || typeof st.loc !== 'object') return false;
      S = { ...fresh(), ...st };
      return true;
    } catch { return false; }
  }

  // One command (no '.' or 'then' in it).
  function one(line) {
    const c = parse(line);
    if (!c) return;
    if (c.verb === 'again') { if (lastLine) one(lastLine); else say('Again what?'); return; }
    lastLine = line;
    if (c.verb === 'quit') { quitRequested = true; return; }
    if (S.over && !['restart', 'undo', 'load', 'score', 'achievements', 'help', 'hint'].includes(c.verb)) {
      dim('The story is over. Type `restart`, `undo` or `quit`.');
      return;
    }
    if (c.verb !== 'undo' && !META.has(c.verb)) { undoStack.push(JSON.stringify(S)); if (undoStack.length > 30) undoStack.shift(); }
    if (META.has(c.verb) && c.verb !== 'inventory' && meta(c)) return;
    if (c.verb === null) {
      const r = resolve(c.rest, visible());
      if (r.id) say(`What do you want to do with ${itemName(r.id, true)}?`);
      else say(`I don't know the word "${c.word}". (Try \`help\`.)`);
      return;
    }
    S.moves++;
    turn(c);
    if (!S.over) afterTurn();
  }

  function turn(c) {
    if (c.verb === 'go') {
      if (tryRules({ ...c, o: null, rest: c.dir || '' })) return;
      go(c.dir, c.rest); return;
    }
    const scope = visible();
    const ro = resolve(c.oText, scope), rw = resolve(c.wText, scope);
    c.o = ro.id; c.w = rw.id;
    if (tryRules(c)) return;
    if (c.verb === 'feed' && c.o && c.w) { c.verb = 'give'; [c.o, c.w] = [c.w, c.o]; if (tryRules(c)) return; }
    if (c.verb === 'take' && c.oText === 'all') { takeAll(scope); return; }
    if (c.verb === 'drop' && c.oText === 'all') { say("Let's not. You'll only have to pick it all up again."); return; }
    if (!c.oText) {
      if (bare(c)) return;
      say(`${cap(c.verb)} what?`); return;
    }
    for (const r of [ro, rw]) {
      if (r.ambiguous) { say(`Which do you mean: ${list(r.ambiguous.map(i => itemName(i, true)))}?`); return; }
    }
    if (!c.o) {
      if (c.verb === 'climb') { go('u'); return; }
      if (ro.scenery) {
        if (['examine', 'read', 'search', 'look'].includes(c.verb)) say(T(ro.scenery));
        else if (c.verb === 'take') say("That's part of the scenery.");
        else say(`You can't do much with the ${ro.word}.`);
        return;
      }
      if (c.verb === 'water') { say("You give it a splash. It didn't need it, but it appreciates the thought."); return; }
      if (c.verb === 'examine' && (['up', 'sky'].includes(c.oText) || DIR_WORDS[c.oText])) { defaults(c); return; }
      if (c.verb === 'say' || c.verb === 'type' || c.verb === 'sudo' || c.verb === 'make' || c.verb === 'order' || c.verb === 'step') { bare(c) || say("You can't do that."); return; }
      if (!lit()) { say("It's too dark to see that."); return; }
      say(pick([`You don't see any ${c.oText} here.`, `There's no ${c.oText} here.`]));
      return;
    }
    if (c.wText && !c.w) {
      if (!lit()) { say("It's too dark to see that."); return; }
      say(`You don't see any ${c.wText} here.`); return;
    }
    defaults(c);
  }

  function takeAll(scope) {
    const got = scope.filter(id => S.loc[id] === S.room && !world.items[id].fixed && !world.items[id].npc);
    if (!got.length) { say('There is nothing here to take.'); return; }
    for (const id of got) {
      if (tryRules({ verb: 'take', o: id, oText: id, rest: id })) continue;
      S.loc[id] = 'inv'; say(`${cap(world.items[id].name)}: taken.`);
    }
  }

  function afterTurn() {
    if (!lit()) {
      S.dark++;
      if (S.dark >= 4) {
        say('Something with far too many teeth breathes on the back of your neck. You decide, firmly, to be somewhere else.');
        award('grue');
        S.dark = 0;
        moveTo(S.prev);
      }
    } else S.dark = 0;
  }

  let quitRequested = false;
  const game = {
    world,
    // Runs a line (may hold several commands split by '.' or 'then'); returns the lines to print.
    input(line) {
      out = [];
      const parts = String(line).split(/\.(?!\d)|\bthen\b|;/i).map(s => s.trim()).filter(Boolean);
      for (const p of parts) { one(p); if (quitRequested) break; }
      if (!S.over) sset(AUTO_KEY, JSON.stringify(S));
      return out;
    },
    // The opening text; resumes the autosave if there is one.
    start({ resume = true } = {}) {
      out = [];
      const auto = resume && sget(AUTO_KEY);
      if (auto && restore(auto) && S.moves > 0) {
        dim('(Picking up where you left off. Type `restart` for a new game.)');
        say('');
        describe();
      } else {
        S = fresh();
        say(T(world.intro));
        say('');
        describe();
      }
      return out;
    },
    get state() { return S; },
    set state(s) { S = s; },
    get quit() { const q = quitRequested; quitRequested = false; return q; },
    get over() { return S.over; },
    status: () => ({ room: T(room().name), score: score(), max: world.maxScore, moves: S.moves, dark: !lit() }),
    hint: currentHint,
    test, lit, present, has,
  };
  S = fresh();
  return game;
}
