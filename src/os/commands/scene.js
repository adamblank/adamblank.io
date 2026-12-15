// The commands that reach out of the screen and change the scene, through the
// host (see README.md). Every host member is optional: if one is missing the
// command says so kindly. While seated, the visitor leans back (host.glance)
// so they can see what happened.

import { pick } from './util.js';

const ON = new Set(['on', '1', 'yes', 'up', 'true']);
const OFF = new Set(['off', '0', 'no', 'out', 'down', 'false']);

// undefined to toggle, true/false, or 'bad'.
function onOff(arg) {
  if (arg === undefined || arg === 'toggle') return undefined;
  const a = arg.toLowerCase();
  return ON.has(a) ? true : OFF.has(a) ? false : 'bad';
}

const LAMP_COLOURS = ['amber', 'blue', 'green', 'red', 'purple', 'pink', 'white'];
const LAMP_LINES = {
  amber: 'back to amber. warm and familiar.',
  blue: 'the lamp glows a cool moonlit blue.',
  green: 'green light washes over the desk. very retro-terminal.',
  red: 'a deep red glow. darkroom vibes.',
  purple: 'purple light. the cabin feels a little mysterious.',
  pink: 'pink! the mug approves.',
  white: 'crisp white light. time to get some reading done.',
};
const DISCO = 15;   // seconds of lamp disco

function lampColour(ctx, arg) {
  const name = (arg || '').toLowerCase();
  if (!ctx.has('lampColor')) { ctx.err("this lamp only does amber. it's an old lamp."); return; }
  if (!name) {
    const r = ctx.call('lampColor');
    ctx.out(`the lamp is ${r.ok && r.value ? r.value : 'amber'}. try one of: ${LAMP_COLOURS.join(', ')}.`);
    return;
  }
  const want = name === 'reset' || name === 'default' || name === 'warm' || name === 'orange' ? 'amber' : name === 'violet' ? 'purple' : name;
  if (!LAMP_COLOURS.includes(want)) { ctx.err(`${ctx.name}: no ${name} bulb in the drawer. try: ${LAMP_COLOURS.join(', ')}`); return; }
  ctx.call('lampColor', want);
  ctx.scene.lamp = true;
  ctx.out(LAMP_LINES[want]);
  if (want !== 'amber') ctx.out('(`lamp color amber` puts it back.)', '1');
  ctx.glance(3);
}

const lamp = {
  name: 'lamp', aliases: ['lights', 'light'], category: 'scene',
  summary: 'switch the desk lamp on or off, or change its colour',
  usage: 'lamp [on|off|disco|color <colour>]',
  man: `Switches the desk lamp. With no argument it toggles: on if it was off, off if it was on.\n\nlamp on\nlamp off\nlights out\nlamp disco          ${DISCO} seconds of every colour, then back\nlamp color blue     a new bulb, until you change it\nlamp color          which colour it is now\nlamp color amber    back to normal (also: reset)\n\nColours: ${LAMP_COLOURS.join(', ')}. \`colour\` works too.\n\nWith the lamp off, the screen and the stars do the work.`,
  see: ['town', 'party', 'scene'],
  run(ctx) {
    const a0 = (ctx.args[0] || '').toLowerCase();
    if (a0 === 'color' || a0 === 'colour') { lampColour(ctx, ctx.args[1]); return; }
    if (a0 === 'disco') {
      const r = ctx.call('lampDisco', DISCO);
      if (!r.ok) { ctx.err('the lamp has one colour and it is proud of it.'); return; }
      ctx.scene.lamp = true;
      ctx.out(pick(['disco! the lamp cycles through every colour it knows.', 'the lamp has found its groove. red, green, blue, again!',
        'the cabin turns into a very small disco.'], ctx.rand));
      ctx.out(`(${DISCO} seconds, then back to normal.)`, '1');
      ctx.glance(DISCO);
      return;
    }
    if (LAMP_COLOURS.includes(a0)) { lampColour(ctx, a0); return; }
    const want = onOff(ctx.args[0]);
    if (want === 'bad') { ctx.err(`${ctx.name}: on or off? (usage: lamp [on|off|disco|color <colour>])`); return; }
    const r = ctx.call('lamp', want);
    if (!r.ok) { ctx.err("the lamp's cord doesn't reach this desk right now."); return; }
    const on = typeof r.value === 'boolean' ? r.value : want ?? !ctx.scene.lamp;
    ctx.scene.lamp = on;
    ctx.out(on ? 'click. warm light pools across the desk.' : 'click. the room goes dark, and the window comes alive.');
    ctx.glance(3);
  },
};

const heater = {
  name: 'heater', aliases: ['heat', 'warmth'], category: 'scene',
  summary: 'the little space heater under the desk, on or off',
  usage: 'heater [on|off]',
  man: 'Switches the tower heater that hums under the desk. With no argument it toggles.\n\nheater on\nheater off\n\nIts slots glow and it slowly swings from side to side while it runs. Switched off, the elements cool over a few seconds and it coasts to a stop.',
  see: ['lamp', 'scene'],
  run(ctx) {
    const want = onOff(ctx.args[0]);
    if (want === 'bad') { ctx.err(`${ctx.name}: on or off? (usage: heater [on|off])`); return; }
    const r = ctx.call('heater', want);
    if (!r.ok) { ctx.err("the heater is unplugged. bring a sweater."); return; }
    const on = typeof r.value === 'boolean' ? r.value : want ?? !ctx.scene.heater;
    ctx.scene.heater = on;
    ctx.out(on ? 'tick, tick, whirr. warmth creeps back across the floor.' : 'click. the coils fade from orange to grey. sweater weather.');
    ctx.glance(4);
  },
};

const town = {
  name: 'town', aliases: ['townlights'], category: 'scene',
  summary: "the lakeside town's windows, on or off",
  usage: 'town [on|off]',
  man: 'Lights or darkens the windows of the little town across the lake (and their reflections in the water). With no argument it toggles.\n\ntown on\ntown off\n\nSee also `blackout`, `party`, and `morse` to make them blink a message.',
  see: ['blackout', 'morse', 'party', 'lamp', 'scene'],
  run(ctx) {
    const want = onOff(ctx.args[0]);
    if (want === 'bad') { ctx.err(`${ctx.name}: on or off? (usage: town [on|off])`); return; }
    setTown(ctx, want);
  },
};

function setTown(ctx, want, offLine) {
  const r = ctx.call('townLights', want);
  if (!r.ok) { ctx.err("the town isn't answering tonight."); return; }
  const on = typeof r.value === 'boolean' ? r.value : want ?? !ctx.scene.town;
  ctx.scene.town = on;
  ctx.out(on ? 'one by one, the windows across the lake light up.' : offLine || 'the town goes dark. bedtime by the lake.');
  ctx.glance(4);
}

const MORSE_MAX = 24;

const morse = {
  name: 'morse', aliases: ['signal', 'sos'], category: 'scene',
  summary: 'the town blinks a message in morse code',
  usage: 'morse [message]',
  man: `Asks the town across the lake to spell out a message in morse code: every window goes dark for a moment, then they all flash together, short for a dot, long for a dash, and the town comes back on when it's done. The code is printed here so you can follow along.\n\nmorse            ... --- ... (sos)\nmorse hello\nmorse good night\n\nLetters, digits and a little punctuation (. , ? ! ' / ( ) & : ; = + - " @), up to ${MORSE_MAX} characters. Anything else is skipped.`,
  see: ['town', 'scene'],
  run(ctx) {
    const asked = (ctx.name === 'sos' ? 'sos' : ctx.args.join(' ') || 'sos').toLowerCase().replace(/\s+/g, ' ').trim();
    const r = ctx.call('morse', asked);
    if (!r.ok) { ctx.err("the town's switchboard is closed for the night."); return; }
    const v = r.value;
    if (v === 'busy') { ctx.out('the town is still signalling. let it finish its sentence.'); ctx.glance(5); return; }
    if (v && typeof v === 'object' && !v.text) { ctx.err(`${ctx.name}: nothing morse can spell. try letters and digits.`); return; }
    const text = v && v.text ? v.text : asked;
    ctx.out(pick(['the windows across the lake go dark, then start to blink:', 'the town clears its throat and starts to blink:',
      'across the water, every window flashes in time:'], ctx.rand));
    ctx.out(`"${text}"`, '3');
    if (v && v.code) ctx.out(v.code, '3');
    if (text !== asked) ctx.out(asked.length > MORSE_MAX ? `(the wire takes ${MORSE_MAX} characters at most.)` : "(skipped what morse can't spell.)", '1');
    const secs = v && v.seconds ? v.seconds : 8;
    ctx.glance(Math.min(30, Math.ceil(secs) + 1));
  },
};

const PARTY = 30;   // seconds of a party with no argument

const party = {
  name: 'party', aliases: ['fiesta', 'celebrate'], category: 'scene',
  summary: 'the town across the lake throws a party',
  usage: 'party [on|off]',
  man: `The town across the lake throws a party: its windows swap their warm glow for reds, greens, golds and blues, stepping from house to house so the colours ripple along the shore, and the lake mirrors every one.\n\nparty       a ${PARTY}-second party, then back to the usual glow\nparty on    until you say so\nparty off   everyone goes home\n\nTry it with \`firework 5\`.`,
  see: ['town', 'firework', 'scene'],
  run(ctx) {
    const a = ctx.args[0];
    const want = a === undefined ? true : onOff(a);
    if (want === 'bad' || want === undefined) { ctx.err(`${ctx.name}: on or off? (usage: party [on|off])`); return; }
    const timed = a === undefined;
    const r = timed ? ctx.call('party', true, PARTY) : ctx.call('party', want);
    if (!r.ok) { ctx.err('the town has an early night planned. no party.'); return; }
    const on = typeof r.value === 'boolean' ? r.value : want;
    ctx.scene.party = on && !timed;
    if (!on) ctx.out('the music stops, the colours fade, and the town goes back to its warm glow.');
    else {
      ctx.out(pick(['the town is throwing a party! every window changes colour.', 'red, green, gold, blue: the windows across the lake start to dance.',
        'somebody across the lake found the party lights.'], ctx.rand));
      if (timed) ctx.out(`(a ${PARTY}-second party. \`party on\` keeps it going.)`, '1');
    }
    ctx.glance(on ? 7 : 4);
  },
};

const blackout = {
  name: 'blackout', category: 'scene',
  summary: 'turn off every light in town',
  usage: 'blackout',
  man: 'Switches off the lights of the lakeside town all at once, so the stars have the sky to themselves. `town on` brings them back.',
  see: ['town', 'lamp'],
  run(ctx) { setTown(ctx, false, 'lights out across the lake. the stars look closer now.'); },
};

const firework = {
  name: 'firework', aliases: ['fireworks'], category: 'scene',
  summary: 'launch fireworks over the lake',
  usage: 'firework [n] [--finale]',
  man: 'Launches fireworks over the lake: one, or n of them (up to 12). `fireworks` with no number sends three.\n\nfirework\nfirework 5\nfirework --finale   everything at once',
  see: ['wish', 'scene'],
  run(ctx) {
    const finale = ctx.args.some(a => /^-*finale$/i.test(a));
    const num = ctx.args.find(a => /^\d+$/.test(a));
    if (ctx.args.length && !finale && !num) { ctx.err(`${ctx.name}: how many? (usage: firework [n])`); return; }
    let n = finale ? 12 : num ? parseInt(num, 10) : ctx.name === 'fireworks' ? 3 : 1;
    if (n < 1) { ctx.out('zero fireworks. very peaceful.'); return; }
    const capped = n > 12;
    n = Math.min(12, n);
    const r = ctx.call('firework', n);
    if (!r.ok) { ctx.err('the fireworks are damp. maybe another night.'); return; }
    const sent = typeof r.value === 'number' ? r.value : n;
    if (capped) ctx.out('(twelve is plenty; the neighbours are asleep.)', '1');
    if (finale) ctx.out('the grand finale! ' + 'boom '.repeat(3).trim() + '...');
    else if (sent <= 1) ctx.out(sent ? 'whoosh... pop!' : 'the sky is still busy; give it a moment.');
    else ctx.out(`${sent} fireworks over the lake. ooh. aah.`);
    ctx.glance(finale ? 9 : 6);
  },
};

const train = {
  name: 'train', category: 'scene',
  summary: 'send the next train across the viaduct',
  usage: 'train',
  man: 'Sends the next train out of the tunnel and across the stone viaduct, now. Trains that pass are written down in /var/log/train.log.\n\nFor the one that isn\'t on the timetable, see `ghost`.',
  see: ['ghost', 'scene'],
  run(ctx) {
    const r = ctx.call('train');
    if (!r.ok) { ctx.err('the tracks are quiet tonight. no trains running.'); return; }
    if (r.value === 'busy') { ctx.out('a train is already on the line.'); ctx.glance(5); return; }
    const d = ctx.now();
    const hh = d.getHours(), mm = String(d.getMinutes()).padStart(2, '0');
    ctx.out(`the ${hh % 12 || 12}:${mm} is on its way. listen for it on the viaduct.`);
    ctx.glance(10);
  },
};

const ghost = {
  name: 'ghost', aliases: ['ghosttrain'], category: 'scene',
  summary: 'a ghost train crosses the viaduct',
  usage: 'ghost [train]',
  man: "Sends the ghost train. Pale, blue-green and see-through, with no headlamp and no steam, it glides up out of the mist, across the stone viaduct, and fades into the tunnel without a sound. It flickers now and then.\n\nghost\nghost train\nghosttrain\n\nIt only runs when the line is clear: if the real train is out, the ghost waits for it to come home, then goes. The real train keeps to its timetable.",
  see: ['train', 'scene'],
  run(ctx) {
    const a = ctx.args.join(' ').toLowerCase();
    if (a && a !== 'train') { ctx.err(`${ctx.name}: usage: ghost [train]`); return; }
    const r = ctx.call('ghostTrain');
    if (!r.ok) { ctx.err('no ghosts on this line. the timetable is very strict.'); return; }
    if (r.value === 'busy') { ctx.out('a ghost is already on the line. one at a time.'); ctx.glance(5); return; }
    if (r.value === 'queued') {
      const d = ctx.now(), hh = d.getHours(), mm = String(d.getMinutes()).padStart(2, '0');
      ctx.out(`the ghost train waits for the ${hh % 12 || 12}:${mm} to pass...`);
      ctx.out('(it will follow as soon as the line is clear. keep an eye on the viaduct.)', '1');
      ctx.glance(6);
      return;
    }
    ctx.out(pick(['a pale train slips out of the mist with no light and no sound.', 'something glides along the viaduct. no headlamp. no steam.',
      'the rails hum, but nothing on the timetable is due...'], ctx.rand));
    ctx.out('(watch the viaduct. it never reaches the station.)', '1');
    ctx.glance(18);
  },
};

const iss = {
  name: 'iss', category: 'scene',
  summary: 'the space station passes overhead',
  usage: 'iss',
  man: 'Sends the International Space Station across the night sky. Look for a steady point of light with a blinking beacon, moving faster than any star.',
  see: ['shootingstar', 'scene'],
  run(ctx) {
    const r = ctx.call('iss');
    if (!r.ok) { ctx.err('the station is on the other side of the world right now.'); return; }
    ctx.out(r.value === 'busy' ? 'the station is already overhead. give it a wave.' : 'the space station is passing over. look for the blinking light.');
    ctx.glance(12);
  },
};

const shootingstar = {
  name: 'shootingstar', aliases: ['star'], category: 'scene',
  summary: 'a shooting star, right now',
  usage: 'shootingstar',
  man: 'Sends a shooting star across the sky. For making a wish, see `wish`.',
  see: ['wish', 'meteor', 'iss'],
  run(ctx) {
    const r = ctx.call('shootingStar');
    if (!r.ok) { ctx.err('the sky is too cloudy for shooting stars.'); return; }
    ctx.out(r.value === false ? 'the sky is resting; try again in a moment.' : 'there! did you see it?');
    ctx.glance(4);
  },
};

const meteor = {
  name: 'meteor', aliases: ['meteors', 'perseids', 'geminids'], category: 'scene',
  summary: 'a meteor shower, shooting stars everywhere',
  usage: 'meteor [shower]',
  man: 'Starts a meteor shower: for about nine seconds shooting stars streak out from one point high in the sky to the right, a few at a time, some bright, some barely there.\n\nmeteor\nmeteors\nmeteor shower\n\nPlenty to wish on. For just one, see `shootingstar`.',
  see: ['shootingstar', 'wish', 'scene'],
  run(ctx) {
    const a = ctx.args.join(' ').toLowerCase();
    if (a && a !== 'shower') { ctx.err(`${ctx.name}: usage: meteor [shower]`); return; }
    const r = ctx.call('meteorShower', 9);
    if (!r.ok) { ctx.err('too cloudy for meteors tonight. the sky owes you one.'); return; }
    if (r.value === 'busy') ctx.out('the shower is still going. it will run a little longer.');
    else {
      ctx.out(pick(['a meteor shower! streaks of light, everywhere at once.', 'look up: the sky is raining stars.',
        "here they come, one after another. don't blink."], ctx.rand));
      ctx.out('(plenty to wish on.)', '1');
    }
    ctx.glance(10);
  },
};

const WISHES = [
  'make it a good one.',
  'your wish is safe with the stars.',
  'I hope it finds you.',
  "the stars are listening. they're good at keeping secrets.",
];

const wish = {
  name: 'wish', category: 'scene',
  summary: 'make a wish on a shooting star',
  usage: 'wish [your wish]',
  man: 'Close your eyes, make a wish, and a shooting star crosses the sky. You can type the wish or keep it to yourself; either way, nobody else will know.',
  see: ['shootingstar'],
  run(ctx) {
    const r = ctx.call('shootingStar');
    if (!r.ok) { ctx.err('no stars falling tonight; the wish will keep.'); return; }
    ctx.out('a shooting star!');
    ctx.out(pick(WISHES, ctx.rand));
    ctx.glance(4);
  },
};

const snow = {
  name: 'snow', aliases: ['snowfall', 'flurries'], category: 'scene',
  summary: 'let it snow outside the window',
  usage: 'snow [on|off]',
  man: 'Starts the snow falling past the window: fine flakes far out over the lake, fatter ones drifting by just outside the glass. With no argument it toggles.\n\nsnow on\nsnow off\n\nLeave it falling and it piles up on the windowsill, deepest in the corners. Stopped, the last flakes still in the air drift down before the sky clears, and the drift on the sill slowly melts away.',
  see: ['fog', 'avalanche', 'scene'],
  run(ctx) {
    const want = onOff(ctx.args[0]);
    if (want === 'bad') { ctx.err(`${ctx.name}: on or off? (usage: snow [on|off])`); return; }
    const r = ctx.call('snow', want);
    if (!r.ok) { ctx.err('not a cloud in the sky. no snow tonight.'); return; }
    const on = typeof r.value === 'boolean' ? r.value : want ?? !ctx.scene.snow;
    ctx.scene.snow = on;
    ctx.out(on ? pick(['the first flakes drift past the window. it is snowing.', 'snow, soft and slow, settling over the valley.',
      'flakes come tumbling out of the dark. hot cocoa weather.'], ctx.rand)
      : 'the snow eases off. a last few flakes wander down.');
    ctx.glance(on ? 6 : 5);
  },
};

const fog = {
  name: 'fog', aliases: ['mist', 'haze'], category: 'scene',
  summary: 'roll the fog in over the lake',
  usage: 'fog [on|off]',
  man: "Rolls a fog in off the lake: the mist in the valleys thickens and a low bank rises over the water and the stone viaduct. The town's windows and the train's headlamp glow through it. With no argument it toggles.\n\nfog on\nfog off\n\nIt takes a few seconds to roll in, and as long to lift.",
  see: ['snow', 'train', 'scene'],
  run(ctx) {
    const want = onOff(ctx.args[0]);
    if (want === 'bad') { ctx.err(`${ctx.name}: on or off? (usage: fog [on|off])`); return; }
    const r = ctx.call('fog', want);
    if (!r.ok) { ctx.err('the air is crystal clear tonight. no fog to be had.'); return; }
    const on = typeof r.value === 'boolean' ? r.value : want ?? !ctx.scene.fog;
    ctx.scene.fog = on;
    ctx.out(on ? pick(['fog rolls in off the lake. the town glows through it.', 'a thick fog creeps over the water and swallows the viaduct.',
      'the valley fills with fog, soft as wool.'], ctx.rand)
      : 'the fog thins and lifts. the lake comes back.');
    ctx.glance(on ? 7 : 6);
  },
};

const avalanche = {
  name: 'avalanche', category: 'scene',
  summary: 'snow comes pouring down the mountain',
  usage: 'avalanche',
  man: "Shakes loose the snow under the big peak: a white cloud pours down the snowfield, spreads, slows and settles into the forest at the treeline, high above the lake. Nobody gets hurt; the town is far below and sleeps right through it.",
  see: ['snow', 'scene'],
  run(ctx) {
    const r = ctx.call('avalanche');
    if (!r.ok) { ctx.err('the snowpack is holding firm tonight.'); return; }
    if (r.value === 'busy') ctx.out('the snow is still coming down. give it a moment to settle.');
    else {
      ctx.out(pick(['a crack, a hush, and the snowfield slides: a white wave pours down the mountain.',
        'rumble... the snow lets go below the summit and pours toward the trees.'], ctx.rand));
      ctx.out('it settles in the forest, high above the lake. the town sleeps on, untroubled.', '1');
    }
    ctx.glance(8);
  },
};

const SHOW = 45;   // seconds of a timed aurora show

const aurora = {
  name: 'aurora', aliases: ['borealis', 'northernlights'], category: 'scene',
  summary: 'the northern lights, over the mountains',
  usage: 'aurora [on|off|show]',
  man: `Hangs the northern lights in the sky behind the mountains: green curtains with violet tops, rippling slowly, and a faint shimmer on the lake. With no argument it toggles.\n\naurora on\naurora off\naurora show   a ${SHOW}-second show that fades away by itself\n\nBest with the lamp off.`,
  see: ['snow', 'lamp', 'scene'],
  run(ctx) {
    const a = (ctx.args[0] || '').toLowerCase();
    const show = a === 'show';
    const want = show ? true : onOff(ctx.args[0]);
    if (want === 'bad') { ctx.err(`${ctx.name}: on, off or show? (usage: aurora [on|off|show])`); return; }
    const r = show ? ctx.call('aurora', true, SHOW) : ctx.call('aurora', want);
    if (!r.ok) { ctx.err('the sky is quiet tonight. no lights over the mountains.'); return; }
    const on = typeof r.value === 'boolean' ? r.value : want ?? !ctx.scene.aurora;
    ctx.scene.aurora = on && !show;
    if (!on) ctx.out('the green curtains fade back into the stars.');
    else {
      ctx.out(pick(['curtains of green light ripple over the mountains.', 'the northern lights! green and violet, swaying over the peaks.',
        'the sky behind the mountains starts to glow green, then dance.'], ctx.rand));
      if (show) ctx.out(`(a ${SHOW}-second show. best with the lamp off.)`, '1');
    }
    ctx.glance(on ? (show ? 12 : 8) : 5);
  },
};

// The moon's phases, in order (host.moon takes these names, or 'next').
const PHASES = ['new', 'waxing crescent', 'first quarter', 'waxing gibbous', 'full', 'waning gibbous', 'last quarter', 'waning crescent'];
const PHASE_WORDS = {
  new: 'new', dark: 'new', crescent: 'waxing crescent', waxing: 'waxing crescent', waning: 'waning crescent',
  half: 'first quarter', quarter: 'first quarter', first: 'first quarter', 'first quarter': 'first quarter',
  last: 'last quarter', third: 'last quarter', 'third quarter': 'last quarter', 'last quarter': 'last quarter',
  'half waning': 'last quarter', 'waning half': 'last quarter', 'waxing half': 'first quarter',
  gibbous: 'waxing gibbous', full: 'full',
};
function phaseFor(words) {
  const w = words.join(' ').toLowerCase().replace(/[-_]/g, ' ').replace(/\s+/g, ' ').trim();
  return PHASES.includes(w) ? w : PHASE_WORDS[w];
}
const MOON_LINES = {
  'new': 'the moon slips into shadow. a dark night; the stars take over.',
  'waxing crescent': 'a thin crescent, smiling over the mountains.',
  'first quarter': 'half a moon, lit from the west. first quarter.',
  'waxing gibbous': 'nearly full. the moon swells over the peaks.',
  'full': 'a full moon rises, round and bright. the lake glows silver.',
  'waning gibbous': 'just past full, a little shy on one side.',
  'last quarter': 'half a moon again, the other half this time. last quarter.',
  'waning crescent': 'a sliver of an old moon, up late like you.',
};

const moon = {
  name: 'moon', aliases: ['phase'], category: 'scene',
  summary: "see or change the moon's phase",
  usage: 'moon [phase|next]',
  man: "Tells you the moon's phase, or changes it. The phases, in order:\n\nnew, waxing crescent, first quarter, waxing gibbous,\nfull, waning gibbous, last quarter, waning crescent\n\nmoon            the phase tonight\nmoon full       a full moon\nmoon half       first quarter (also: quarter)\nmoon crescent   a waxing crescent\nmoon gibbous    a waxing gibbous\nmoon next       on to the next phase\n\nThe fuller the moon, the brighter its halo and the light on the lake.",
  see: ['aurora', 'scene'],
  run(ctx) {
    if (!ctx.has('moon')) { ctx.err('clouds over the moon tonight. try again later.'); return; }
    if (!ctx.args.length) {
      const r = ctx.call('moon');
      const ph = r.ok && PHASES.includes(r.value) ? r.value : null;
      if (!ph) { ctx.err('clouds over the moon tonight. try again later.'); return; }
      ctx.out(`tonight's moon: ${ph}.`);
      ctx.out(`(${PHASES.indexOf(ph) + 1} of ${PHASES.length}. try \`moon full\` or \`moon next\`.)`, '1');
      return;
    }
    const next = ctx.args.length === 1 && ctx.args[0].toLowerCase() === 'next';
    const want = next ? 'next' : phaseFor(ctx.args);
    if (!want) { ctx.err(`${ctx.name}: which phase? new, crescent, quarter, gibbous, full, waning ..., or next`); return; }
    const r = ctx.call('moon', want);
    if (!r.ok) { ctx.err('clouds over the moon tonight. try again later.'); return; }
    const ph = PHASES.includes(r.value) ? r.value : want;
    ctx.out(MOON_LINES[ph] || 'the moon changes its mind.');
    ctx.glance(4);
  },
};

// The whole scene's palette (host.palette): 'color' is its own; the others are
// CSS filters over the window, the room and this screen.
const PALETTES = {
  color: { what: 'the colours of a real night', on: ['the colour seeps back into the cabin.', 'colour again: amber lamp, blue night, warm town.'] },
  noir: { what: 'black and white, an old detective picture', on: ['the colour drains out of the night. somewhere, a saxophone.',
    'black and white. it was a cold night, and the coffee was colder.', 'the cabin turns to silver and shadow, like an old picture show.'] },
  gameboy: { what: 'four shades of green, like a 1989 handheld', on: ['*ding!* the night comes up in four shades of green.',
    'press start. the cabin is a green handheld game now.', 'pea-soup green, all the way to the mountains. 8-bit night.'] },
};
const PALETTE_WORDS = { colour: 'color', colors: 'color', colours: 'color', normal: 'color', reset: 'color', default: 'color', off: 'color',
  bw: 'noir', mono: 'noir', grey: 'noir', gray: 'noir', film: 'noir', gb: 'gameboy', dmg: 'gameboy', green: 'gameboy', handheld: 'gameboy' };

function currentPalette(ctx) {
  const r = ctx.call('palette');
  return r.ok && PALETTES[r.value] ? r.value : 'color';
}

function setPalette(ctx, name) {
  const r = ctx.call('palette', name);
  if (!r.ok) { ctx.err('this window only comes in colour.'); return; }
  const now = PALETTES[r.value] ? r.value : name;
  ctx.out(pick(PALETTES[now].on, ctx.rand));
  if (now !== 'color') ctx.out('(`color` brings the colour back.)', '1');
  ctx.glance(4);
}

// `noir`, `gameboy`: [on|off], or toggle.
function togglePalette(ctx, name) {
  const want = onOff(ctx.args[0]);
  if (want === 'bad') { ctx.err(`${ctx.name}: on or off? (usage: ${ctx.name} [on|off])`); return; }
  if (!ctx.has('palette')) { ctx.err('this window only comes in colour.'); return; }
  const on = want === undefined ? currentPalette(ctx) !== name : want;
  if (!on && currentPalette(ctx) !== name) { ctx.out(`it isn't ${name} right now.`); return; }
  setPalette(ctx, on ? name : 'color');
}

const noir = {
  name: 'noir', aliases: ['filmnoir', 'bw'], category: 'scene',
  summary: 'the whole scene in black and white',
  usage: 'noir [on|off]',
  man: 'Turns the night into an old black and white picture: the window, the room and this screen go to silver and shadow, with a little film grain and dark corners. With no argument it toggles.\n\nnoir on\nnoir off\ncolor       the colour comes back\n\nThe name and the links stay as they are. For other looks, see `gameboy` and `palette`.',
  see: ['gameboy', 'palette', 'scene'],
  run(ctx) { togglePalette(ctx, 'noir'); },
};

const gameboy = {
  name: 'gameboy', aliases: ['gb', 'dmg'], category: 'scene',
  summary: 'the scene in four shades of handheld green',
  usage: 'gameboy [on|off]',
  man: 'Shows the night the way a 1989 handheld would: everything in four shades of pea-soup green, from the darkest olive to the pale screen. With no argument it toggles.\n\ngameboy on\ngameboy off\ngb, dmg     the same\ncolor       the colour comes back\n\nOne palette at a time: it replaces `noir`, and `noir` replaces it.',
  see: ['palette', 'noir', 'scene'],
  run(ctx) { togglePalette(ctx, 'gameboy'); },
};

const palette = {
  name: 'palette', aliases: ['color', 'colour', 'palettes'], category: 'scene',
  summary: 'change the colours of the whole scene',
  usage: 'palette [name]',
  man: 'Lists the palettes the scene can be shown in, or switches to one. Only one at a time; the name and the links keep their colours.\n\npalette          the list, and which is on\npalette noir     black and white (same as `noir`)\npalette gameboy  four greens (same as `gameboy`)\npalette color    the colours of a real night\ncolor            the same',
  see: ['noir', 'gameboy', 'scene'],
  run(ctx) {
    if (!ctx.has('palette')) { ctx.err('this window only comes in colour.'); return; }
    let arg = (ctx.args[0] || '').toLowerCase();
    if (!arg && (ctx.name === 'color' || ctx.name === 'colour')) arg = 'color';
    if (!arg) {
      const cur = currentPalette(ctx);
      ctx.out('palettes:', '3');
      for (const [name, p] of Object.entries(PALETTES)) {
        const t = `${name === cur ? '*' : ' '} ${name.padEnd(9)}${p.what}`;
        ctx.line({ t, a: '3'.repeat(11) + '1'.repeat(Math.max(0, t.length - 11)), h: 11 });
      }
      ctx.out('(`palette <name>` to switch.)', '1');
      return;
    }
    const name = PALETTES[arg] ? arg : PALETTE_WORDS[arg];
    if (!name) { ctx.err(`${ctx.name}: no ${arg} palette. try: ${Object.keys(PALETTES).join(', ')}`); return; }
    setPalette(ctx, name);
  },
};

// A mood: several host members at once. Each one is optional; whatever the
// cabin can't do is skipped quietly.
const cozy = {
  name: 'cozy', aliases: ['cosy', 'hygge', 'snug'], category: 'scene',
  summary: 'warm lamp, heater on, snow falling, fresh coffee',
  usage: 'cozy',
  man: "Makes the cabin as cozy as it gets, all at once: the lamp on and back to amber, the heater humming, the fog lifted, snow starting to fall (and to pile up on the windowsill), the colours back if you'd changed them, and a fresh cup of coffee, steaming.\n\ncozy\ncosy\nhygge\n\nUndo any of it the usual way: `snow off`, `heater off`, `lamp off`.",
  see: ['lamp', 'heater', 'snow', 'refill', 'scene'],
  run(ctx) {
    const done = [];
    const tryCall = (member, ...args) => { const r = ctx.call(member, ...args); if (r.ok) done.push(member); return r; };
    if (ctx.has('palette') && currentPalette(ctx) !== 'color') tryCall('palette', 'color');
    if (tryCall('lamp', true).ok) ctx.scene.lamp = true;
    if (ctx.has('lampColor')) tryCall('lampColor', 'amber');
    if (tryCall('heater', true).ok) ctx.scene.heater = true;
    if (tryCall('fog', false).ok) ctx.scene.fog = false;
    if (tryCall('snow', true).ok) ctx.scene.snow = true;
    const cup = ctx.has('coffee') ? ctx.call('coffee', 'refill') : { ok: false };
    if (!done.length && !cup.ok) { ctx.err("the cabin is as cozy as it's going to get. (nothing here answers.)"); return; }
    const bits = [];
    if (done.includes('lamp')) bits.push('the lamp glows amber');
    if (done.includes('heater')) bits.push('the heater ticks on');
    if (done.includes('snow')) bits.push('snow starts to fall');
    if (cup.ok) bits.push(cup.value === 'full' ? 'your coffee is still hot' : 'a fresh cup steams on the desk');
    if (bits.length) ctx.out(bits.join(', ').replace(/, ([^,]*)$/, ' and $1') + '.');
    ctx.out(pick(['you pull the blanket a little tighter.', 'you pull the blanket a little tighter. nowhere to be tonight.',
      'you pull the blanket a little tighter and listen to the snow.'], ctx.rand), '1');
    ctx.glance(8);
  },
};

const ambient = {
  name: 'ambient', aliases: ['director', 'autopilot'], category: 'scene',
  summary: 'things happen outside by themselves, now and then',
  usage: 'ambient [on|off]',
  man: "Every few minutes, something happens outside by itself: a spell of snow or fog, the northern lights, a meteor shower, an avalanche on the big peak, the ghost train, a party in town, the town blinking a message in morse, or, once in a long while, a lamp disco. One thing at a time, never while the scene is paused or you prefer less motion, and never something you just switched off.\n\nambient       is it on?\nambient on\nambient off   only what you ask for\n\nIt's on unless you turn it off; the cabin remembers.",
  see: ['snow', 'fog', 'aurora', 'meteor', 'scene'],
  run(ctx) {
    const a = ctx.args[0];
    const want = a === undefined ? undefined : onOff(a);
    if (want === 'bad' || (a !== undefined && want === undefined)) { ctx.err(`${ctx.name}: on or off? (usage: ambient [on|off])`); return; }
    const r = ctx.call('ambient', want);
    if (!r.ok) { ctx.err('nothing happens out there by itself tonight. it is all up to you.'); return; }
    const on = typeof r.value === 'boolean' ? r.value : want ?? true;
    if (want === undefined) {
      ctx.out(on ? 'ambient is on: now and then, something happens outside by itself.' : 'ambient is off: nothing happens outside unless you ask.');
      ctx.out(`(\`ambient ${on ? 'off' : 'on'}\` to change it.)`, '1');
      return;
    }
    ctx.storage.set('cabinos.ambient', on ? 'on' : 'off');
    ctx.out(on ? 'the valley will surprise you now and then. keep an eye on the window.' : "the valley holds still. only what you ask for, from now on.");
  },
};

// The Rubik's Cube on the end table, by the snake plant. host.cube(action):
// 'shuffle' and 'solve' answer 'shuffling' | 'solving' | 'solved' | 'queued' | 'busy';
// 'state' answers { solved, moves, busy, eta }.
function cubeState(ctx) {
  const r = ctx.call('cube', 'state');
  return r.ok && r.value && typeof r.value === 'object' ? r.value : null;
}
const NO_CUBE = "the cube has rolled under the table somewhere. no luck tonight.";

const shuffle = {
  name: 'shuffle', aliases: ['scramble', 'mix'], category: 'scene',
  summary: "scramble the Rubik's Cube on the end table",
  usage: 'shuffle',
  man: "Picks up the Rubik's Cube from the little table under the snake plant and gives it twenty quick random twists, click-clack, until the colours are all over the place. Shuffle again to make it worse.\n\nshuffle\nscramble\n\nTo put it right, see `solve`. `cube` tells you how it's doing.",
  see: ['solve', 'cube', 'scene'],
  run(ctx) {
    const r = ctx.call('cube', 'shuffle');
    if (!r.ok) { ctx.err(NO_CUBE); return; }
    const v = r.value;
    if (v === 'busy') ctx.out("hands off for a second; it's still turning.");
    else if (v === 'queued') ctx.out("it'll get a good shuffle as soon as it's done.");
    else ctx.out(pick(['click-clack-click. twenty quick twists, and the colours scatter.',
      'clack, clack, clack. a proper mess now.', 'you fidget with the cube until no face matches.'], ctx.rand));
    ctx.glance(4);
  },
};

const solve = {
  name: 'solve', category: 'scene',
  summary: "the Rubik's Cube solves itself",
  usage: 'solve',
  man: "Asks the Rubik's Cube on the end table to put itself right. It lifts a little off the table, turns slowly in the air so you can see every side, and undoes its twists one by one, then settles back down, solved.\n\nsolve\n\nThe longer the scramble, the quicker it twists. Already solved? It floats for a moment anyway, quite pleased with itself.",
  see: ['shuffle', 'cube', 'scene'],
  run(ctx) {
    const before = cubeState(ctx);
    const r = ctx.call('cube', 'solve');
    if (!r.ok) { ctx.err(NO_CUBE); return; }
    const v = r.value, st = cubeState(ctx);
    const secs = st && st.eta ? st.eta : 8;
    if (v === 'busy') { ctx.out("it's already working on it. patience."); ctx.glance(Math.min(12, secs)); return; }
    if (v === 'queued') ctx.out("once the shuffling stops, it'll set itself right.");
    else if (v === 'solved') ctx.out("it's already solved. it does a little victory float anyway.");
    else {
      ctx.out('the cube lifts off the table and starts to think it over...');
      const n = before && before.moves;
      if (n) ctx.out(`(${n} move${n === 1 ? '' : 's'} to go)`, '1');
    }
    ctx.glance(Math.min(14, secs + 1));
  },
};

const cube = {
  name: 'cube', aliases: ['rubiks'], category: 'scene',
  summary: "how the Rubik's Cube is doing",
  usage: 'cube [shuffle|solve]',
  man: "Tells you how the Rubik's Cube on the end table is doing: solved, or how many twists from home.\n\ncube           its state\ncube shuffle   same as `shuffle`\ncube solve     same as `solve`",
  see: ['shuffle', 'solve', 'scene'],
  run(ctx) {
    const a = (ctx.args[0] || '').toLowerCase();
    if (['shuffle', 'scramble', 'mix'].includes(a)) return shuffle.run(ctx);
    if (a === 'solve') return solve.run(ctx);
    if (a && a !== 'state' && a !== 'status') { ctx.err(`${ctx.name}: shuffle or solve? (usage: cube [shuffle|solve])`); return; }
    const st = cubeState(ctx);
    if (!st) { ctx.err(NO_CUBE); return; }
    if (st.busy) ctx.out('the cube is busy turning. watch the end table.');
    else if (st.solved) ctx.out('the cube is solved: six tidy faces. try `shuffle`.');
    else ctx.out(`the cube is scrambled, ${st.moves} twist${st.moves === 1 ? '' : 's'} from home. try \`solve\`.`);
  },
};

// The Java mug on the desk: the coffee goes down slowly while you're here.
// host.coffee('refill') answers 'refilling' | 'full'; 'level' and 'sip' answer 0..1.
export function refillCoffee(ctx) {
  const r = ctx.call('coffee', 'refill');
  if (!r.ok) { ctx.err('the pot is empty. the kettle is thinking about it.'); return; }
  if (r.value === 'full') ctx.out("it's already full to the brim. drink up first.");
  else ctx.out(pick(['you pour a fresh cup. the steam curls up again.', 'glug, glug, glug. full to the brim, and hot.',
    'a fresh pour. the whole cabin smells of coffee.'], ctx.rand));
  ctx.glance(3);
}

const refill = {
  name: 'refill', aliases: ['pour', 'topup'], category: 'scene',
  summary: 'top up the coffee in the Java mug',
  usage: 'refill',
  man: "Tops up the Java mug on the desk. The coffee rises back to just under the white lip and the steam puffs up again.\n\nrefill\npour\nmore coffee\ncoffee      a sip, or a refill once it's gone down a bit\n\nThe coffee goes down slowly while you're here: in about a quarter of an hour it's down to the dregs, and the steam has stopped.",
  see: ['coffee', 'lamp', 'scene'],
  run(ctx) { refillCoffee(ctx); },
};

function coffeeWord(ctx) {
  const r = ctx.call('coffee', 'level');
  if (!r.ok || typeof r.value !== 'number') return '';
  return r.value > 0.75 ? 'hot' : r.value > 0.3 ? 'half' : 'dregs';
}

const VIEWS = [
  'the lake is still. a light flickers in town.',
  'snow on the peaks, catching the starlight.',
  'somewhere down the valley, a dog barks once.',
  'the mist settles over the water.',
  'the stars are out in force tonight.',
];

const look = {
  name: 'look', aliases: ['glance'], category: 'scene',
  summary: 'lean back and look out the window',
  usage: 'look [seconds]',
  man: 'Looks out of the window for a while (6 seconds, or as many as you say, up to 30): seated, you lean back from the screen; standing, the console steps aside. Any key brings you back.',
  see: ['scene'],
  run(ctx) {
    const s = Math.min(30, Math.max(1, parseInt(ctx.args[0], 10) || 6));
    const r = ctx.has('look') ? ctx.call('look', s) : ctx.call('glance', s);
    if (!r.ok) { ctx.out('you look up from the screen. ' + pick(VIEWS, ctx.rand)); return; }
    ctx.out('you lean back and look out the window...');
    ctx.out(pick(VIEWS, ctx.rand), '1');
  },
};

function ambientWord(ctx) {
  const r = ctx.call('ambient');
  return r.ok && typeof r.value === 'boolean' ? (r.value ? 'on' : 'off') : '';
}

function paletteWord(ctx) {
  const r = ctx.call('palette');
  return r.ok && typeof r.value === 'string' ? r.value : '';
}

function cubeWord(ctx) {
  const st = cubeState(ctx);
  return !st ? '' : st.busy ? 'turning' : st.solved ? 'solved' : 'scrambled';
}

function lampWord(ctx) {
  const r = ctx.call('lampColor');
  return r.ok && typeof r.value === 'string' ? r.value : '';
}

function moonWord(ctx) {
  const r = ctx.call('moon');
  if (!r.ok || !PHASES.includes(r.value)) return '';
  return { 'first quarter': '1st qtr', 'last quarter': 'last qtr' }[r.value] || r.value.split(' ').pop();
}

const scene = {
  name: 'scene', aliases: ['ctl'], category: 'scene',
  summary: 'everything you can change from here',
  usage: 'scene',
  man: 'Lists the things outside the screen that you can change from this computer, with what they are doing as far as the cabin knows, and the command for each.',
  see: ['lamp', 'heater', 'town', 'morse', 'party', 'firework', 'train', 'ghost', 'iss', 'wish', 'meteor', 'snow', 'aurora', 'fog', 'avalanche', 'moon', 'shuffle', 'solve', 'refill', 'noir', 'gameboy', 'palette', 'cozy', 'ambient', 'look'],
  run(ctx) {
    const s = ctx.scene;
    const rows = [
      ['lamp', 'lamp', s.lamp ? 'on' : 'off', 'lamp [on|off]'],
      ['bulb', 'lampColor', lampWord(ctx), 'lamp color <c>'],
      ['disco', 'lampDisco', '', 'lamp disco'],
      ['heater', 'heater', s.heater ? 'on' : 'off', 'heater [on|off]'],
      ['town', 'townLights', s.town ? 'lit' : 'dark', 'town [on|off]'],
      ['morse', 'morse', '', 'morse <message>'],
      ['party', 'party', s.party ? 'on' : 'off', 'party [on|off]'],
      ['fireworks', 'firework', '', 'firework [n]'],
      ['train', 'train', '', 'train'],
      ['ghost', 'ghostTrain', '', 'ghost'],
      ['station', 'iss', '', 'iss'],
      ['stars', 'shootingStar', '', 'wish'],
      ['meteors', 'meteorShower', '', 'meteor'],
      ['snow', 'snow', s.snow ? 'falling' : 'off', 'snow [on|off]'],
      ['aurora', 'aurora', s.aurora ? 'on' : 'off', 'aurora [on|off]'],
      ['fog', 'fog', s.fog ? 'rolling' : 'clear', 'fog [on|off]'],
      ['mountain', 'avalanche', '', 'avalanche'],
      ['moon', 'moon', moonWord(ctx), 'moon <phase>'],
      ['cube', 'cube', cubeWord(ctx), 'shuffle|solve'],
      ['coffee', 'coffee', coffeeWord(ctx), 'refill'],
      ['palette', 'palette', paletteWord(ctx), 'noir|gameboy'],
      ['ambient', 'ambient', ambientWord(ctx), 'ambient [on|off]'],
      ['window', 'glance', '', 'look'],
    ];
    ctx.out('from this desk you can change:', '3');
    for (const [what, member, state, cmd] of rows) {
      const has = ctx.has(member);
      if (ctx.cols < 32) {
        const t = has ? cmd + (state ? ': ' + state : '') : `${cmd}: unplugged`;
        ctx.line({ t, a: '3'.repeat(cmd.length) + '1'.repeat(t.length - cmd.length) });
        continue;
      }
      const st = has ? state : 'unplugged';
      const head = `${what.padEnd(10)}${st.padEnd(10)}`;
      ctx.line({ t: head + cmd, a: '2'.repeat(10) + (has ? '1' : '1').repeat(10) + (has ? '3' : '1').repeat(cmd.length), h: 4 });
    }
  },
};

export default [lamp, heater, town, morse, party, blackout, firework, train, ghost, iss, shootingstar, wish, meteor, snow, fog, avalanche, aurora, moon, noir, gameboy, palette, cozy, ambient, shuffle, solve, cube, refill, look, scene];
