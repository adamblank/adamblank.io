import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRegistry } from '../commands/index.js';
import { booted } from './helpers.js';

const reg = createRegistry();

test('every command is documented', () => {
  const names = new Set();
  for (const c of reg.list) {
    for (const k of ['name', 'summary', 'usage', 'man', 'category']) assert.equal(typeof c[k], 'string', `${c.name}.${k}`);
    assert.ok(c.summary.length > 5 && c.man.length > 10, c.name);
    assert.equal(typeof c.run, 'function');
    for (const n of [c.name, ...(c.aliases || [])]) { assert.ok(!names.has(n), 'duplicate ' + n); names.add(n); }
    for (const s of c.see || []) assert.ok(reg.get(s), `${c.name} sees missing ${s}`);
  }
  assert.ok(reg.list.some(c => c.hidden));
});

test('help lists the visible commands only, grouped', () => {
  const b = booted();
  const out = b.run('help');
  for (const c of reg.list) {
    if (c.hidden) assert.doesNotMatch(out, new RegExp(`\\b${c.name}\\b`), c.name);
    else assert.match(out, new RegExp(`\\b${c.name}\\b`), c.name);
  }
  assert.match(out, /out the window:/);
  assert.match(b.run('help lamp'), /lamp - switch the desk lamp/);
});

test('help uses the pager on a small screen', () => {
  const b = booted({ cols: 16, rows: 8 });
  b.run('help');
  assert.equal(b.os._program.name, 'less');
  b.key('q');
  assert.equal(b.os._program, null);
});

test('man opens every page in less', () => {
  const b = booted();
  for (const c of reg.list) {
    b.run('man ' + c.name);
    const p = b.os._program;
    assert.ok(p && p.name === 'less', c.name);
    b.os.frame();
    const text = p.rows.map(r => r.t).join('\n');
    assert.match(text, /NAME/); assert.match(text, /DESCRIPTION/);
    assert.ok(text.includes(c.summary.slice(0, 20)) || text.replace(/\n\s*/g, ' ').includes(c.summary), c.name);
    b.key('q');
  }
  assert.match(b.run('man'), /what manual page/);
  assert.match(b.run('man nothing'), /no manual entry/);
  assert.match(b.run('man lamp | grep SYNOPSIS'), /SYNOPSIS/);   // piped: plain text
});

test('apropos finds hidden commands; which and type', () => {
  const b = booted();
  assert.match(b.run('apropos superuser'), /^sudo/);
  assert.match(b.run('apropos editor'), /^vi/);
  assert.match(b.run('apropos light'), /lamp/);
  assert.match(b.run('apropos zzzzqq'), /nothing/);
  assert.equal(b.run('which lamp'), '/bin/lamp');
  assert.equal(b.run('which snake'), '/usr/games/snake');
  assert.equal(b.run('which sudo'), '/usr/local/bin/sudo');
  assert.equal(b.run('which lights'), 'lights: aliased to lamp');
  assert.match(b.run('which nope'), /no nope/);
  assert.equal(b.run('type lights'), 'lights is an alias for lamp');
  assert.equal(b.run('type cd'), 'cd is a shell builtin');
  assert.equal(b.run('type ls'), 'ls is /bin/ls');
  assert.equal(b.run('/usr/games/fortune').length > 0, true);
  assert.match(b.run('/etc/motd'), /permission denied/);
});

// [command, host member, expected args]
const SCENE = [
  ['lamp', 'lamp', [undefined]],
  ['lamp on', 'lamp', [true]],
  ['lights out', 'lamp', [false]],
  ['heater', 'heater', [undefined]],
  ['lamp disco', 'lampDisco', [15]],
  ['lamp color blue', 'lampColor', ['blue']],
  ['lamp colour Pink', 'lampColor', ['pink']],
  ['lamp color reset', 'lampColor', ['amber']],
  ['lamp green', 'lampColor', ['green']],
  ['heater off', 'heater', [false]],
  ['heat on', 'heater', [true]],
  ['town off', 'townLights', [false]],
  ['town', 'townLights', [undefined]],
  ['blackout', 'townLights', [false]],
  ['firework', 'firework', [1]],
  ['fireworks', 'firework', [3]],
  ['firework 5', 'firework', [5]],
  ['firework 99', 'firework', [12]],
  ['firework --finale', 'firework', [12]],
  ['train', 'train', []],
  ['ghost', 'ghostTrain', []],
  ['ghost train', 'ghostTrain', []],
  ['ghosttrain', 'ghostTrain', []],
  ['iss', 'iss', []],
  ['shootingstar', 'shootingStar', []],
  ['wish', 'shootingStar', []],
  ['meteor', 'meteorShower', [9]],
  ['meteors', 'meteorShower', [9]],
  ['meteor shower', 'meteorShower', [9]],
  ['snow', 'snow', [undefined]],
  ['snow on', 'snow', [true]],
  ['flurries off', 'snow', [false]],
  ['aurora', 'aurora', [undefined]],
  ['aurora off', 'aurora', [false]],
  ['borealis on', 'aurora', [true]],
  ['aurora show', 'aurora', [true, 45]],
  ['avalanche', 'avalanche', []],
  ['morse', 'morse', ['sos']],
  ['morse Hello  World', 'morse', ['hello world']],
  ['sos', 'morse', ['sos']],
  ['party', 'party', [true, 30]],
  ['party on', 'party', [true]],
  ['fiesta off', 'party', [false]],
  ['fog', 'fog', [undefined]],
  ['fog on', 'fog', [true]],
  ['haze off', 'fog', [false]],
  ['moon full', 'moon', ['full']],
  ['moon new', 'moon', ['new']],
  ['moon half', 'moon', ['first quarter']],
  ['moon crescent', 'moon', ['waxing crescent']],
  ['moon gibbous', 'moon', ['waxing gibbous']],
  ['moon waning gibbous', 'moon', ['waning gibbous']],
  ['moon last quarter', 'moon', ['last quarter']],
  ['moon Waning-Crescent', 'moon', ['waning crescent']],
  ['moon next', 'moon', ['next']],
  ['shuffle', 'cube', ['shuffle']],
  ['scramble', 'cube', ['shuffle']],
  ['mix', 'cube', ['shuffle']],
  ['solve', 'cube', ['solve']],
  ['cube solve', 'cube', ['solve']],
  ['refill', 'coffee', ['refill']],
  ['pour', 'coffee', ['refill']],
  ['more coffee', 'coffee', ['refill']],
  ['coffee refill', 'coffee', ['refill']],
  ['noir on', 'palette', ['noir']],
  ['palette noir', 'palette', ['noir']],
  ['gameboy on', 'palette', ['gameboy']],
  ['gb on', 'palette', ['gameboy']],
  ['palette gb', 'palette', ['gameboy']],
  ['cozy', 'heater', [true]],
  ['look', 'glance', [6]],
  ['glance 10', 'glance', [10]],
];

test('scene commands call the right host member and glance', () => {
  for (const [cmd, member, args] of SCENE) {
    const b = booted();
    const out = b.run(cmd);
    const call = b.calls.find(c => c[0] === member && c[1] !== 'state');   // the cube's state is only asked
    assert.ok(call, `${cmd} should call ${member}`);
    assert.deepEqual(call.slice(1), args, cmd);
    assert.ok(b.calls.some(c => c[0] === 'glance'), `${cmd} should glance`);
    assert.ok(out.length > 0, cmd);
  }
});

test('scene commands are polite without the host member', () => {
  for (const [cmd, member] of SCENE) {
    const b = booted({ omit: [member] });
    let out;
    assert.doesNotThrow(() => { out = b.run(cmd); }, cmd);
    assert.ok(out.length > 0, cmd);
    assert.doesNotMatch(out, /went wrong/, cmd);
  }
  const bare = booted({ host: {} });
  for (const [cmd] of SCENE) assert.doesNotMatch(bare.run(cmd), /went wrong/);
  assert.match(bare.run('scene'), /unplugged/);
});

test('scene command answers and state', () => {
  const b = booted({ over: { train: () => 'busy', iss: () => 'busy' } });
  assert.equal(b.run('train'), 'a train is already on the line.');
  assert.match(b.run('iss'), /already overhead/);
  b.run('lamp off');
  assert.match(b.run('scene'), /lamp\s+off/);
  b.run('blackout');
  assert.match(b.run('scene'), /town\s+dark/);
  assert.match(b.run('lamp sideways'), /on or off/);
  assert.match(b.run('firework lots'), /how many/);
});

test('meteor shower: busy, usage', () => {
  const b = booted({ over: { meteorShower: () => 'busy' } });
  assert.match(b.run('meteors'), /still going/);
  assert.match(b.run('meteor storm'), /usage: meteor/);
  assert.match(b.run('scene'), /meteors\s+meteor/);
  assert.match(booted({ omit: ['meteorShower'] }).run('meteor'), /too cloudy/);
});

test('morse: prints the code, notes what it skipped, waits its turn', () => {
  const b = booted();
  assert.match(b.run('morse'), /"sos"\n\.\.\. --- \.\.\./);
  assert.match(b.run('morse hi ~there'), /skipped/);
  assert.match(b.run('morse ' + 'a'.repeat(30)), /24 characters/);
  assert.match(b.run('morse ~~~'), /nothing morse can spell/);
  assert.ok(b.calls.filter(c => c[0] === 'glance').every(c => c[1] <= 30));
  assert.match(b.run('scene'), /morse\s+morse <message>/);
  assert.match(b.run('man morse | cat'), /dash/);
  assert.match(booted({ over: { morse: () => 'busy' } }).run('morse'), /still signalling/);
  assert.match(booted({ omit: ['morse'] }).run('morse'), /switchboard/);
});

test('party: timed by default, on until off', () => {
  const b = booted();
  assert.match(b.run('scene'), /party\s+off\s+party \[on\|off\]/);
  assert.match(b.run('party'), /30-second/);
  assert.match(b.run('scene'), /party\s+off/);
  b.run('party on');
  assert.match(b.run('scene'), /party\s+on/);
  assert.match(b.run('party off'), /goes home|warm glow/);
  assert.match(b.run('party sideways'), /on or off/);
  assert.match(b.run('man party | cat'), /ripple/);
  assert.match(booted({ omit: ['party'] }).run('party'), /early night/);
});

test('ghost train: waits for a clear line', () => {
  const b = booted();
  assert.match(b.run('ghost'), /viaduct/);
  assert.match(b.run('ghost bus'), /usage: ghost \[train\]/);
  assert.match(b.run('scene'), /ghost\s+ghost/);
  assert.match(b.run('man ghost | cat'), /no headlamp/);
  assert.match(booted({ over: { ghostTrain: () => 'busy' } }).run('ghost train'), /already on the line/);
  assert.match(booted({ over: { ghostTrain: () => 'queued' } }).run('ghost'), /waits for the 9:05 to pass\.\.\./);
  assert.match(booted({ omit: ['ghostTrain'] }).run('ghost'), /no ghosts/);
});

test('lamp colours and disco', () => {
  const b = booted();
  assert.match(b.run('lamp color'), /lamp is amber/);
  assert.match(b.run('lamp color teal'), /no teal bulb/);
  assert.match(b.run('lamp color red'), /darkroom/);
  assert.match(b.run('lamp color'), /lamp is red/);
  assert.match(b.run('scene'), /bulb\s+red\s+lamp color <c>/);
  assert.match(b.run('lamp disco'), /15 seconds/);
  assert.match(b.run('lamp off'), /dark/);
  assert.match(b.run('lamp sideways'), /on or off/);
  assert.match(b.run('man lamp | cat'), /disco/);
  assert.match(booted({ omit: ['lampColor'] }).run('lamp color blue'), /only does amber/);
  assert.match(booted({ omit: ['lampDisco'] }).run('lamp disco'), /one colour/);
});

test('coffee: sips, then refills; more coffee', () => {
  const b = booted();
  assert.match(b.run('scene'), /coffee\s+hot\s+refill/);
  assert.match(b.run('refill'), /already full/);
  assert.match(b.run('coffee'), /\*sip\* still warm/);
  const outs = [1, 2, 3, 4].map(() => b.run('coffee'));
  assert.ok(outs.some(o => /pour|glug|fresh/.test(o)), 'a refill once it has gone down');
  assert.ok(b.calls.some(c => c[0] === 'coffee' && c[1] === 'sip'));
  assert.match(b.run('man refill | cat'), /quarter of an hour/);
  assert.match(b.run('more /etc/motd | head -1'), /./);
  assert.match(booted({ omit: ['coffee'] }).run('coffee'), /still warm/);
  assert.match(booted({ omit: ['coffee'] }).run('refill'), /pot is empty/);
});

test('noir and palettes', () => {
  const b = booted();
  assert.match(b.run('palette'), /\* color/);
  assert.match(b.run('scene'), /palette\s+color\s+noir\|gameboy/);
  assert.match(b.run('noir'), /saxophone|black and white|silver/);
  assert.match(b.run('palette'), /\* noir/);
  assert.match(b.run('noir'), /colour/);
  assert.match(b.run('noir off'), /isn't noir/);
  assert.match(b.run('gameboy'), /green/);
  assert.match(b.run('noir'), /saxophone|black and white|silver/);   // one replaces the other
  assert.match(b.run('palette'), /\* noir/);
  assert.match(b.run('gb'), /green/);
  assert.match(b.run('palette'), /\* gameboy/);
  assert.match(b.run('dmg off'), /colour/);
  b.run('noir on');
  b.run('color');
  assert.ok(b.calls.some(c => c[0] === 'palette' && c[1] === 'color'));
  assert.match(b.run('palette sepia'), /no sepia palette/);
  assert.match(b.run('noir sideways'), /on or off/);
  assert.match(b.run('man noir | cat'), /grain/);
  assert.match(booted({ omit: ['palette'] }).run('palette'), /only comes in colour/);
});

test('cozy: lamp, heater, snow, coffee, colour, no fog', () => {
  const b = booted();
  b.run('lamp off'); b.run('heater off'); b.run('fog on'); b.run('gameboy'); b.run('lamp color blue');
  for (let i = 0; i < 5; i++) b.run('coffee');
  b.calls.length = 0;
  const out = b.run('cozy');
  assert.match(out, /blanket a little tighter/);
  assert.match(out, /lamp glows amber.*heater.*snow.*fresh cup/);
  const has = (...c) => b.calls.some(x => JSON.stringify(x) === JSON.stringify(c));
  for (const c of [['lamp', true], ['lampColor', 'amber'], ['heater', true], ['fog', false], ['snow', true], ['coffee', 'refill'], ['palette', 'color']]) assert.ok(has(...c), c.join(' '));
  assert.match(b.run('scene'), /snow\s+falling/);
  assert.match(b.run('scene'), /fog\s+clear/);
  assert.match(b.run('cosy'), /still hot/);
  assert.match(booted({ host: {} }).run('cozy'), /as cozy as/);
  assert.match(booted({ omit: ['snow', 'heater'] }).run('hygge'), /lamp glows amber and your coffee is still hot/);
});

test('ambient: status, on and off, remembered', () => {
  const b = booted();
  assert.match(b.run('ambient'), /ambient is on/);
  assert.match(b.run('scene'), /ambient\s+on\s+ambient \[on\|off\]/);
  assert.match(b.run('ambient off'), /holds still/);
  assert.equal(b.storage.get('cabinos.ambient'), 'off');
  assert.ok(b.calls.some(c => c[0] === 'ambient' && c[1] === false));
  assert.match(b.run('ambient'), /ambient is off/);
  assert.match(b.run('ambient on'), /surprise/);
  assert.equal(b.storage.get('cabinos.ambient'), 'on');
  assert.match(b.run('ambient sideways'), /on or off/);
  assert.match(b.run('ambient toggle'), /on or off/);
  assert.match(b.run('man ambient | cat'), /never something you just switched off/);
  assert.match(booted({ omit: ['ambient'] }).run('ambient'), /up to you/);
});

test('fog: rolls in and lifts', () => {
  const b = booted();
  assert.match(b.run('scene'), /fog\s+clear\s+fog \[on\|off\]/);
  assert.match(b.run('fog'), /fog/);
  assert.match(b.run('scene'), /fog\s+rolling/);
  assert.match(b.run('fog off'), /lifts/);
  assert.match(b.run('fog sideways'), /on or off/);
  assert.match(b.run('man fog | cat'), /headlamp/);
  assert.match(booted({ omit: ['fog'] }).run('fog'), /crystal clear/);
});

test('avalanche: reassuring, and busy while it settles', () => {
  const b = booted();
  assert.match(b.run('avalanche'), /town sleeps on, untroubled/);
  assert.match(b.run('scene'), /mountain\s+avalanche/);
  assert.match(booted({ over: { avalanche: () => 'busy' } }).run('avalanche'), /still coming down/);
  assert.match(booted({ omit: ['avalanche'] }).run('avalanche'), /holding firm/);
});

test('snow: toggles, reports and stops', () => {
  const b = booted();
  assert.match(b.run('scene'), /snow\s+off\s+snow \[on\|off\]/);
  assert.match(b.run('snow'), /flake|snow/);
  assert.match(b.run('scene'), /snow\s+falling/);
  assert.match(b.run('snow off'), /eases off/);
  assert.match(b.run('snow sideways'), /on or off/);
  assert.match(b.run('man snow | cat'), /last flakes/);
  assert.match(booted({ omit: ['snow'] }).run('snow'), /no snow tonight/);
});

test('aurora: on, off, a timed show', () => {
  const b = booted();
  assert.match(b.run('scene'), /aurora\s+off/);
  assert.match(b.run('aurora on'), /green|northern/);
  assert.match(b.run('scene'), /aurora\s+on/);
  assert.match(b.run('aurora off'), /fade back/);
  assert.match(b.run('aurora show'), /45-second show/);
  assert.match(b.run('scene'), /aurora\s+off/);    // a show ends by itself
  assert.match(b.run('aurora sideways'), /on, off or show/);
  assert.match(b.run('man aurora | cat'), /violet/);
  assert.match(booted({ omit: ['aurora'] }).run('aurora show'), /sky is quiet/);
});

test('moon: phases, short forms, next, and asking', () => {
  const b = booted();
  assert.match(b.run('moon'), /tonight's moon: waxing crescent/);
  assert.match(b.run('scene'), /moon\s+crescent\s+moon <phase>/);
  assert.match(b.run('moon full'), /full moon/);
  assert.match(b.run('moon'), /tonight's moon: full\./);
  assert.match(b.run('scene'), /moon\s+full/);
  assert.match(b.run('moon next'), /past full/);
  assert.match(b.run('moon'), /waning gibbous/);
  b.run('moon last');
  assert.match(b.run('scene'), /moon\s+last qtr/);
  assert.match(b.run('moon blue'), /which phase/);
  assert.equal(b.calls.filter(c => c[0] === 'moon' && c[1] === 'blue').length, 0);
  assert.match(b.run('man moon | cat'), /waxing gibbous/);
  assert.match(booted({ omit: ['moon'] }).run('moon'), /clouds over the moon/);
  assert.match(booted({ omit: ['moon'] }).run('scene'), /moon\s+unplugged/);
});

test("the Rubik's Cube: shuffle, state, solve", () => {
  const b = booted();
  assert.match(b.run('cube'), /solved/);
  assert.match(b.run('scene'), /cube\s+solved\s+shuffle\|solve/);
  assert.match(b.run('solve'), /already solved/);
  assert.ok(b.run('shuffle').length > 0);
  assert.match(b.run('cube'), /scrambled, 20 twists/);
  assert.match(b.run('scene'), /cube\s+scrambled/);
  const out = b.run('solve');
  assert.match(out, /lifts off the table/);
  assert.match(out, /20 moves to go/);
  assert.match(b.run('cube'), /solved/);
  assert.match(b.run('cube sideways'), /shuffle or solve/);
  assert.match(b.run('man solve | cat'), /lifts a little off the table/);
  assert.equal(b.run('which scramble'), 'scramble: aliased to shuffle');

  const busy = booted({ over: { cube: a => (a === 'state' ? { solved: false, moves: 3, busy: true, eta: 5 } : 'busy') } });
  assert.match(busy.run('shuffle'), /still turning/);
  assert.match(busy.run('solve'), /already working on it/);
  assert.match(busy.run('cube'), /busy turning/);
  assert.match(busy.run('scene'), /cube\s+turning/);
  const queued = booted({ over: { cube: a => (a === 'state' ? { solved: false, moves: 3, busy: true, eta: 5 } : 'queued') } });
  assert.match(queued.run('solve'), /once the shuffling stops/);
  assert.match(queued.run('shuffle'), /as soon as it's done/);
  const bare = booted({ omit: ['cube'] });
  assert.match(bare.run('cube'), /rolled under the table/);
  assert.match(bare.run('scene'), /cube\s+unplugged/);
});

test('train notifications go to the log', () => {
  const b = booted();
  assert.match(b.run('cat /var/log/train.log'), /none yet/);
  b.os.notify('train', { dir: 'down' });
  b.os.notify('weather', {});
  assert.match(b.run('cat /var/log/train.log'), /21:05 {2}a train crossed the viaduct, heading down/);
});
