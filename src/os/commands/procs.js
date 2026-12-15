// The scene as processes: ps and top list what's running out there, kill
// switches things off, weather reads the sky, and ping reaches the moon.

import { opts, pick } from './util.js';
import { createTop } from '../programs/top.js';

const two = n => String(n).padStart(2, '0');
const hhmm = d => `${two(d.getHours())}:${two(d.getMinutes())}`;

// What the scene is doing right now: the host's live snapshot (host.state) where
// there is one, else what the OS remembers from its own commands.
export function sceneNow(ctx) {
  const s = { ...ctx.scene, lampColor: '', moon: '', train: '', trainWait: 0, ghost: false };
  const r = ctx.call('state');
  if (r.ok && r.value && typeof r.value === 'object') {
    Object.assign(s, r.value);
    for (const k of ['lamp', 'heater', 'town', 'snow', 'aurora', 'fog']) if (typeof r.value[k] === 'boolean') ctx.scene[k] = r.value[k];
  }
  if (!s.moon) { const m = ctx.call('moon'); if (m.ok && typeof m.value === 'string') s.moon = m.value; }
  if (!s.lampColor) { const c = ctx.call('lampColor'); s.lampColor = c.ok && typeof c.value === 'string' ? c.value : 'amber'; }
  const c = ctx.call('coffee', 'level');
  s.coffee = c.ok && typeof c.value === 'number' ? c.value : null;
  const cube = ctx.call('cube', 'state');
  s.cube = cube.ok && cube.value && typeof cube.value === 'object' ? cube.value : null;
  const a = ctx.call('ambient');
  s.ambient = a.ok && typeof a.value === 'boolean' ? a.value : null;
  return s;
}

const pct = v => `${Math.round(v * 100)}%`;

// The process table: [pid, name, running, state].
export function processes(ctx, s = sceneNow(ctx)) {
  const later = new Date(ctx.now().getTime() + (s.trainWait || 0) * 1000);
  const train = s.train === 'out' ? 'on the line' : s.train === 'waiting' ? `in the tunnel, next at ${hhmm(later)}` : 'keeping to its timetable';
  const rows = [
    [1, 'init', true, 'cabin os 2.0'],
    [7, 'sh', true, 'you, typing'],
    [12, 'lampd', s.lamp, s.lamp ? `on, ${s.lampColor || 'amber'}` : 'off'],
    [13, 'heaterd', s.heater, s.heater ? 'on, humming' : 'off'],
    [21, 'townlights', s.town || s.party, s.party ? 'partying' : s.town ? 'lit' : 'dark'],
    [33, 'train', s.train === 'out', train],
  ];
  if (s.ghost) rows.push([34, 'ghost', true, 'on the line (boo)']);
  rows.push(
    [40, 'snowd', s.snow, s.snow ? 'falling' : 'sleeping'],
    [41, 'fogd', s.fog, s.fog ? 'over the lake' : 'sleeping'],
    [42, 'aurora', s.aurora, s.aurora ? 'dancing' : 'sleeping'],
  );
  if (s.moon) rows.push([50, 'moon', true, s.moon]);
  if (s.coffee !== null) rows.push([60, 'coffee', s.coffee > 0.02, s.coffee > 0.02 ? `${pct(s.coffee)}, ${s.coffee > 0.5 ? 'hot' : 'warm'}` : 'dregs']);
  if (s.cube) rows.push([70, 'cube', !!s.cube.busy, s.cube.busy ? 'turning' : s.cube.solved ? 'solved' : `scrambled, ${s.cube.moves} twists`]);
  if (s.ambient !== null) rows.push([80, 'ambientd', s.ambient, s.ambient ? 'watching the valley' : 'off']);
  return rows;
}

// ps-style lines for a width; `cpu` adds a %CPU column (top).
export function processLines(rows, cols, cpu = null) {
  if (cols < 32) return rows.map(([, name, , st]) => ({ t: `${name}: ${st}`, a: '3'.repeat(name.length + 1) + '1'.repeat(st.length + 1) }));
  return rows.map(([pid, name, run, st], i) => {
    const c = cpu ? `${cpu[i].toFixed(1).padStart(4)} ` : '';
    const t = `${String(pid).padStart(5)} ${run ? 'R' : 'S'} ${c}${name.padEnd(11)}${st}`;
    return { t, a: '1'.repeat(8 + c.length) + (run ? '3' : '2').repeat(11) + '2'.repeat(st.length), h: 8 + c.length + 11 };
  });
}
export const psHeader = (cols, cpu) => (cols < 32 ? null : `  PID S ${cpu ? '%CPU ' : ''}COMMAND    STATE`);

const ps = {
  name: 'ps', category: 'system',
  summary: "what's running in the cabin and out the window",
  usage: 'ps [aux]',
  man: 'Lists the processes: everything in the cabin and out of the window that is running (R) or sleeping (S) right now, with its state: the lamp, the heater, the town, the train (and when the next one leaves), the snow, the fog, the northern lights, the moon, the coffee and the cube.\n\nps\nps aux     the same, the cabin has nothing to hide\ntop        the same, live\nkill snow  stop something',
  see: ['top', 'kill', 'scene'],
  run(ctx) {
    const rows = processes(ctx);
    const head = psHeader(ctx.cols);
    if (head) ctx.out(head, '3');
    for (const l of processLines(rows, ctx.cols)) ctx.line(l);
  },
};

const top = {
  name: 'top', aliases: ['htop'], category: 'system',
  summary: 'the processes, live',
  usage: 'top',
  man: 'Like `ps`, but it stays on screen and refreshes every second, so you can watch the train leave and the coffee go down. q quits.',
  see: ['ps', 'kill'],
  run(ctx) {
    if (!ctx.tty) { ps.run(ctx); return; }
    ctx.launch(createTop(ctx));
  },
};

// What `kill <name>` switches off: the host member, the OS's own note of it, and what happens.
const KILLABLE = {
  snow: { member: 'snow', key: 'snow', done: 'snowd terminated. the snow eases off; a last few flakes wander down.' },
  fog: { member: 'fog', key: 'fog', done: 'fogd terminated. the fog thins and lifts. the lake comes back.' },
  aurora: { member: 'aurora', key: 'aurora', done: 'aurora terminated. the green curtains fade back into the stars.' },
  party: { member: 'party', key: 'party', done: 'party terminated. everyone goes home; the town glows warm again.' },
  lamp: { member: 'lamp', key: 'lamp', done: 'lampd terminated. click. the room goes dark.' },
  heater: { member: 'heater', key: 'heater', done: 'heaterd terminated. the coils fade to grey. sweater weather.' },
  town: { member: 'townLights', key: 'town', done: 'townlights terminated. the town goes dark. bedtime by the lake.' },
};
const ALIASES = { snowd: 'snow', snowfall: 'snow', fogd: 'fog', mist: 'fog', borealis: 'aurora', lampd: 'lamp', light: 'lamp', lights: 'lamp',
  heaterd: 'heater', heat: 'heater', townlights: 'town', ambientd: 'ambient', ghosttrain: 'ghost', mug: 'coffee', java: 'coffee' };

function killOne(ctx, what, nine, s) {
  const pids = Object.fromEntries(processes(ctx, s).map(([pid, name]) => [String(pid), name]));
  let name = (pids[what] || what).toLowerCase();
  name = ALIASES[name] || name;
  if (name === 'moon') { ctx.out("you can't kill the moon."); return; }
  if (name === 'train') { ctx.out('the train ignores you and keeps to its timetable.'); return; }
  if (name === 'ghost') { ctx.out("you can't kill what's already dead. it'll fade on its own."); return; }
  if (name === 'init' || name === 'sh' || name === 'cabin') { ctx.out(`kill: ${name}: the cabin keeps running. nice try.`); return; }
  if (name === 'owl') { ctx.out('the owl looks at you. you look at the owl. nobody kills anybody.'); return; }
  if (name === 'stars' || name === 'star') { ctx.out('the stars were here first. they stay.'); return; }
  if (name === 'cube') { ctx.out("the cube can't be killed, only solved. try `solve`."); return; }
  if (name === 'coffee') {
    if (!nine) { ctx.out("the coffee won't die that easily. (it would take a -9.)"); return; }
    const lvl = ctx.call('coffee', 'level');
    if (!lvl.ok) { ctx.err('kill: coffee: no such process. (the pot is empty.)'); return; }
    for (let i = 0; i < 40; i++) { const r = ctx.call('coffee', 'sip'); if (!r.ok || !(r.value > 0)) break; }
    ctx.out('SIGKILL sent to coffee. you drink the whole mug in one go. bold.');
    ctx.out('(the mug is empty. `refill` brings it back.)', '1');
    ctx.glance(3);
    return;
  }
  if (name === 'ambient') {
    const r = ctx.call('ambient', false);
    if (!r.ok) { ctx.err('kill: ambient: no such process'); return; }
    ctx.storage.set('cabinos.ambient', 'off');
    ctx.out('ambientd terminated. the valley holds still now. (`ambient on` wakes it.)');
    return;
  }
  const k = KILLABLE[name];
  if (!k) { ctx.err(`kill: ${what}: no such process. (try \`ps\`.)`); return; }
  const running = k.key === 'party' ? s.party : s[k.key];
  if (running === false) { ctx.err(`kill: ${what}: no such process (it's not running)`); return; }
  const r = ctx.call(k.member, false);
  if (!r.ok) { ctx.err(`kill: ${what}: operation not permitted`); return; }
  ctx.scene[k.key] = false;
  ctx.out(k.done);
  ctx.glance(4);
}

const SIGNALS = 'HUP INT QUIT KILL TERM STOP CONT COFFEE';

const kill = {
  name: 'kill', category: 'system',
  summary: 'stop something that is running',
  usage: 'kill [-9] <name|pid>...',
  man: 'Stops a process from `ps`, by name or number: out there, that means switching it off.\n\nkill snow      the snow stops\nkill fog       the fog lifts\nkill aurora    the lights fade\nkill party     everyone goes home\nkill lamp      lights out\nkill heater    sweater weather\nkill 40        the same as kill snow\nkill -l        the signals\n\nSome things cannot be killed. Some need a -9.',
  see: ['ps', 'top', 'killall'],
  run(ctx) {
    const { flags, values, rest } = opts(ctx.args, 's');
    if (flags.has('l')) { ctx.out(SIGNALS); return; }
    if (!rest.length) { ctx.err('kill: usage: kill [-9] <name|pid>  (see `ps`)'); return; }
    const nine = values.n === '9' || ['kill', 'sigkill', '9'].includes(String(values.s || '').toLowerCase()) || ctx.args.some(a => /^-(sig)?kill$/i.test(a));
    const s = sceneNow(ctx);
    for (const what of rest) killOne(ctx, what, nine, s);
  },
};

const killall = {
  name: 'killall', aliases: ['pkill'], category: 'system', hidden: true,
  summary: 'stop everything with a name',
  usage: 'killall <name>',
  man: 'Like `kill`, by name. Without one, it would stop everything, and the cabin is not that kind of place.',
  see: ['kill', 'ps'],
  run(ctx) {
    const { values, rest } = opts(ctx.args, 's');
    if (!rest.length) { ctx.out("killall: everything? the cabin would go cold and dark. let's not."); ctx.out('(try `kill snow`, or see `ps`.)', '1'); return; }
    const s = sceneNow(ctx);
    for (const what of rest) killOne(ctx, what, values.n === '9', s);
  },
};

// ---- weather: a forecast from what's actually out the window.
const weather = {
  name: 'weather', aliases: ['forecast', 'wttr'], category: 'scene',
  summary: 'the forecast, from the window',
  usage: 'weather',
  man: 'Reads the weather off the window: the temperature, the snow, the fog over the lake, the northern lights, the moon, and how warm it is inside. Every word of it is true (the temperature is a guess).',
  see: ['snow', 'fog', 'aurora', 'moon', 'ps'],
  run(ctx) {
    const s = sceneNow(ctx), d = ctx.now(), h = d.getHours();
    let t = h >= 10 && h < 16 ? 1 : h >= 7 && h < 19 ? -2 : -4;
    if (s.snow) t -= 1;
    if (s.aurora) t -= 2;
    if (s.fog) t += 1;
    const outside = `${t} C, ${s.snow ? 'light snow' : s.fog ? 'foggy' : 'clear'}, ${s.snow ? 'a breeze off the peaks' : 'calm'}`;
    const lake = s.fog ? 'fog over the water' : s.party ? 'reflecting a party' : s.town ? 'still, the town mirrored in it' : 'still and dark';
    const full = s.moon === 'full' || s.moon === 'waxing gibbous' || s.moon === 'waning gibbous';
    const sky = s.aurora ? 'aurora likely (look up now)' : s.snow ? 'clouds; no stars for a while' : full ? 'stars out; too bright for aurora' : 'stars out; aurora possible later';
    const inside = s.heater ? '19 C, heater on' : '14 C, sweater weather';
    const tonight = s.snow ? 'more snow by morning. a night for cocoa.' : s.fog ? 'fog lifting toward dawn.'
      : s.aurora ? 'the lights should dance a while yet.' : pick(['clear and cold. a good night for stars.', 'cold and still. the lake may freeze at the edges.'], ctx.rand);
    const rows = [['outside', outside], ['the lake', lake], ['the sky', sky]];
    if (s.moon) rows.push(['the moon', s.moon]);
    rows.push(['inside', inside], ['tonight', tonight]);
    ctx.out(`cabin weather, ${hhmm(d)}`, '3');
    for (const [k, v] of rows) ctx.line({ t: `  ${k.padEnd(10)}${v}`, a: '1'.repeat(12) + '2'.repeat(v.length), h: 12 });
  },
};

// ---- ping: a reply from the moon takes 1.28 seconds (each way).
function target(ctx, host) {
  const h = host.toLowerCase();
  if (['localhost', 'cabin', '127.0.0.1', '::1', 'home', 'me'].includes(h)) return { name: h, addr: '127.0.0.1', ms: () => 0.03 + ctx.rand() * 0.04, ttl: 64, every: 1, note: 'pong' };
  if (h === 'moon' || h === 'the-moon') return { name: 'moon', addr: '384,400 km', ms: () => 1281 + ctx.rand() * 4, ttl: 1, every: 1.28 };
  if (h === 'town' || h === 'lake') return { name: h, addr: 'across the lake', ms: () => 9 + ctx.rand() * 6, ttl: 12, every: 1 };
  if (h === 'train' || h === 'viaduct') {
    const s = sceneNow(ctx);
    if (s.train === 'waiting') return { name: h, addr: 'in the tunnel', lost: 'no reply: the train is in the tunnel', every: 1 };
    return { name: h, addr: 'on the viaduct', ms: () => 30 + ctx.rand() * 40, ttl: 8, every: 1, note: 'toot' };
  }
  if (h === 'teapot' || h === 'stove') return { name: h, addr: '127.0.0.1', ms: () => 0.4 + ctx.rand() * 0.2, ttl: 64, every: 1, note: "418 I'm a teapot" };
  if (h === 'owl') return { name: h, addr: 'the pines', ms: () => 300 + ctx.rand() * 200, ttl: 3, every: 1, note: 'hoo' };
  return { name: host, addr: host, lost: 'request timed out (the nearest wire is in town)', every: 1 };
}

const ping = {
  name: 'ping', category: 'system',
  summary: 'see if something out there answers',
  usage: 'ping [-c count] <host>',
  man: 'Sends a few echo requests and waits for the replies. The cabin is not on the internet, but some things nearby answer:\n\nping moon        about 1.28 seconds each way\nping localhost   the cabin itself\nping town        across the lake\nping train       when it is out of the tunnel\n\n-c count   how many (4, up to 10). Any key stops it.',
  see: ['curl', 'hostname'],
  run(ctx) {
    const { values, rest } = opts(ctx.args, 'c');
    if (!rest.length) { ctx.err('ping: usage: ping [-c count] <host>  (try `ping moon`)'); return; }
    const n = Math.max(1, Math.min(10, parseInt(values.c, 10) || 4));
    const tg = target(ctx, rest[0]);
    const lines = [{ t: `PING ${tg.name} (${tg.addr}): 56 data bytes`, delay: 0 }];
    let got = 0, sum = 0;
    for (let i = 0; i < n; i++) {
      if (tg.lost) { lines.push({ t: tg.lost, a: '1', delay: tg.every }); continue; }
      const ms = tg.ms(); got++; sum += ms;
      const time = ms < 10 ? ms.toFixed(3) : ms.toFixed(1);
      lines.push({ t: `64 bytes from ${tg.name}: icmp_seq=${i} ttl=${tg.ttl} time=${time} ms${tg.note ? `  (${tg.note})` : ''}`, delay: i ? tg.every : tg.every * 0.5 });
    }
    lines.push({ t: '', delay: 0.3 }, { t: `--- ${tg.name} ping statistics ---`, a: '1', delay: 0 },
      { t: `${n} packets transmitted, ${got} received, ${Math.round((1 - got / n) * 100)}% packet loss`, delay: 0 });
    if (got) lines.push({ t: `round-trip avg ${(sum / got).toFixed(sum / got < 10 ? 3 : 1)} ms`, a: '1', delay: 0 });
    if (tg.note === 'pong') lines.push({ t: '(fancy a game? type `pong`.)', a: '1', delay: 0 });
    if (!ctx.tty) { for (const l of lines) ctx.out(l.t, l.a || '2'); return; }
    ctx.typeout(lines.map(l => ({ t: l.t, a: l.a || '2', delay: l.delay })));
  },
};

export default [ps, top, kill, killall, weather, ping];
