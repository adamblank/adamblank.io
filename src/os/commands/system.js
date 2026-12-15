// Finding your way around, and the machine itself: help, man, apropos, which,
// type, history, clear, date, uptime, uname, hostname, whoami, who, finger,
// saver, reboot, exit.

import { createLess } from '../programs/less.js';
import { count } from './util.js';
import { createPower } from '../programs/power.js';

export const CATEGORIES = [
  ['scene', 'out the window'],
  ['files', 'files'],
  ['text', 'text'],
  ['system', 'the system'],
  ['fun', 'fun'],
];

// A command's manual page, as scrollback-style lines.
export function manPage(c) {
  const L = [];
  const head = (t) => { L.push({ t: '' }); L.push({ t, a: '3' }); };
  L.push({ t: `${c.name.toUpperCase()}(1)    Cabin OS manual`, a: '1' });
  head('NAME');
  L.push({ t: `  ${c.name} - ${c.summary}`, h: 4 });
  head('SYNOPSIS');
  L.push({ t: `  ${c.usage}`, h: 4 });
  if (c.aliases?.length) { head('ALSO TYPED AS'); L.push({ t: '  ' + c.aliases.join(', ') }); }
  head('DESCRIPTION');
  for (const p of c.man.split('\n')) L.push({ t: p ? '  ' + p : '' });
  if (c.see?.length) { head('SEE ALSO'); L.push({ t: '  ' + c.see.join(', '), h: 2 }); }
  return L;
}

const help = {
  name: 'help', category: 'system', builtin: true,
  summary: 'what you can type here',
  usage: 'help [command]',
  man: 'Lists the commands, grouped by what they do. `help <command>` gives a one-line summary of one; `man <command>` tells the whole story. Not everything is listed: some things are for finding (try `apropos`).',
  see: ['man', 'apropos'],
  run(ctx) {
    if (ctx.args[0]) {
      const c = ctx.reg.get(ctx.args[0]);
      if (!c) { ctx.err(`help: no help for ${ctx.args[0]}. try \`apropos ${ctx.args[0]}\``); return; }
      ctx.out(`${c.name} - ${c.summary}`);
      ctx.out(`usage: ${c.usage}`, '1');
      ctx.out(`more: man ${c.name}`, '1');
      return;
    }
    const L = [{ t: 'Cabin OS. Things to type:', a: '3' }];
    for (const [cat, title] of CATEGORIES) {
      const names = ctx.reg.list.filter(c => c.category === cat && !c.hidden).map(c => c.name);
      if (!names.length) continue;
      const lab = title + ': ';
      L.push({ t: lab + names.join(' '), a: '1'.repeat(lab.length) + '2'.repeat(names.join(' ').length), h: Math.min(lab.length, 4) });
    }
    L.push({ t: '`man <command>` tells you more.', a: '1' });
    ctx.page(L, 'help');
  },
};

const man = {
  name: 'man', category: 'system',
  summary: 'the manual page for a command',
  usage: 'man <command>',
  man: 'Shows the manual page for a command in the pager (q to quit, space for the next page, / to search).\n\nTry `man lamp`, or `man man` if you like recursion.',
  see: ['help', 'apropos', 'less'],
  run(ctx) {
    const name = ctx.args[0];
    if (!name) { ctx.err('what manual page do you want? try `man lamp`'); return; }
    const c = ctx.reg.get(name);
    if (!c) { ctx.err(`no manual entry for ${name}. try \`apropos ${name}\``); return; }
    const page = manPage(c);
    if (!ctx.tty) { for (const l of page) ctx.line(l); return; }
    ctx.launch(createLess(page, `man ${c.name}`));
  },
};

const apropos = {
  name: 'apropos', category: 'system',
  summary: 'search the manual for a word',
  usage: 'apropos <word>',
  man: 'Searches every command\'s name and summary (even the ones `help` doesn\'t list) for a word.\n\napropos light\napropos star',
  see: ['help', 'man'],
  run(ctx) {
    const w = (ctx.args.join(' ') || '').toLowerCase();
    if (!w) { ctx.err('apropos what? try `apropos light`'); return; }
    const hits = ctx.reg.list.filter(c => [c.name, c.summary, ...(c.aliases || [])].some(s => s.toLowerCase().includes(w)));
    if (!hits.length) { ctx.err(`apropos: nothing about ${w}. yet.`); return; }
    for (const c of hits) ctx.line({ t: `${c.name} (1) - ${c.summary}`, a: '3'.repeat(c.name.length) + '1'.repeat(6) + '2'.repeat(c.summary.length), h: 2 });
  },
};

// Where a command lives, by name.
function where(ctx, name) {
  const c = ctx.reg.get(name);
  if (!c) return null;
  return { c, alias: c.name !== name.toLowerCase(), path: `${c.dir || '/bin'}/${c.name}` };
}

const which = {
  name: 'which', category: 'system',
  summary: 'where a command lives',
  usage: 'which <command>',
  man: 'Prints the file that runs when you type a command.',
  see: ['type', 'ls'],
  run(ctx) {
    if (!ctx.args.length) { ctx.err('which what? try `which snake`'); return; }
    for (const a of ctx.args) {
      const w = where(ctx, a);
      if (!w) ctx.err(`which: no ${a} in (/bin:/usr/games:/usr/local/bin)`);
      else if (w.alias) ctx.out(`${a}: aliased to ${w.c.name}`);
      else ctx.out(w.path);
    }
  },
};

const type = {
  name: 'type', category: 'system', builtin: true,
  summary: 'what kind of command something is',
  usage: 'type <command>',
  man: 'Says whether a name is an alias, a shell builtin, or a program (and where it lives).',
  see: ['which'],
  run(ctx) {
    if (!ctx.args.length) { ctx.err('type what? try `type lights`'); return; }
    for (const a of ctx.args) {
      const w = where(ctx, a);
      if (!w) ctx.err(`type: ${a}: not found`);
      else if (w.alias) ctx.out(`${a} is an alias for ${w.c.name}`);
      else if (w.c.builtin) ctx.out(`${a} is a shell builtin`);
      else ctx.out(`${a} is ${w.path}`);
    }
  },
};

const EARLIER = ['sudo make me a coffee', 'xyzzy', 'sl', 'ls -a'];

const history = {
  name: 'history', category: 'system', builtin: true,
  summary: 'the commands you typed before',
  usage: 'history [-c]',
  man: 'Lists the commands you have typed (they are remembered between visits). Up and down arrows walk through them at the prompt.\n\n-c  forget them all',
  see: ['clear'],
  run(ctx) {
    const h = ctx.shell.history;
    if (ctx.args[0] === '-c') { h.length = 0; ctx.shell.saveHistory(); ctx.os.ghostsGone = true; ctx.out('forgotten.'); return; }
    // On a first visit, a few things an earlier visitor typed (not saved; just hints).
    if (!ctx.os.hadHistory && !ctx.os.ghostsGone) {
      for (const l of EARLIER) ctx.line({ t: `   *  ${l}`, a: '1' });
      if (ctx.tty) ctx.out('   (* a previous visitor)', '1');
    }
    h.forEach((l, i) => ctx.out(`${String(i + 1).padStart(4)}  ${l}`));
  },
};

const clear = {
  name: 'clear', aliases: ['cls'], category: 'system',
  summary: 'clear the screen',
  usage: 'clear',
  man: 'Wipes the screen clean. Ctrl+L does the same.',
  run(ctx) { ctx.shell.clear(); },
};

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const two = n => String(n).padStart(2, '0');

const date = {
  name: 'date', category: 'system',
  summary: 'the date and time',
  usage: 'date',
  man: 'Prints the date and time where you are.',
  see: ['uptime'],
  run(ctx) {
    const d = ctx.now();
    ctx.out(`${DAYS[d.getDay()]} ${MONTHS[d.getMonth()]} ${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())} ${d.getFullYear()}`);
  },
};

const uptime = {
  name: 'uptime', category: 'system',
  summary: 'how long the cabin has been awake',
  usage: 'uptime',
  man: 'How long since the computer was switched on, how many people are logged in, and the load average (which is mostly the woodstove).',
  see: ['date', 'who'],
  run(ctx) {
    const d = ctx.now();
    const s = Math.floor(ctx.os.uptime());
    const up = s < 60 ? count(s, 'sec') : s < 3600 ? count(Math.floor(s / 60), 'min') : `${Math.floor(s / 3600)}:${two(Math.floor(s / 60) % 60)}`;
    ctx.out(`${two(d.getHours())}:${two(d.getMinutes())}  up ${up},  1 visitor,  load average: 0.08 (the woodstove)`);
  },
};

const uname = {
  name: 'uname', category: 'system',
  summary: 'what system this is',
  usage: 'uname [-a]',
  man: 'Names the operating system. -a tells you everything it knows.',
  see: ['hostname'],
  run(ctx) {
    ctx.out(ctx.args.some(a => a.startsWith('-') && a.includes('a')) ? 'CabinOS cabin 2.0.0 #1 woodstove amber-crt 640K' : 'CabinOS');
  },
};

const hostname = {
  name: 'hostname', category: 'system',
  summary: "this computer's name",
  usage: 'hostname',
  man: 'Prints the name of this computer (from /etc/hostname).',
  run(ctx) { ctx.out(ctx.fs.read(ctx.fs.lookup('/etc/hostname')).trim()); },
};

const whoami = {
  name: 'whoami', category: 'system',
  summary: 'who you are',
  usage: 'whoami',
  man: 'Prints your user name. You are a visitor, and a kind one.',
  see: ['who', 'finger'],
  run(ctx) {
    ctx.out('visitor');
    if (ctx.tty) ctx.out('(a visitor. welcome.)', '1');
  },
};

const who = {
  name: 'who', category: 'system',
  summary: "who's around",
  usage: 'who',
  man: 'Lists the people logged in to the cabin.',
  see: ['finger', 'whoami'],
  run(ctx) {
    ctx.out('visitor  tty1    just now');
    ctx.out('adam     trail   out walking', '1');
  },
};

const finger = {
  name: 'finger', category: 'system',
  summary: 'about a user (and their plans)',
  usage: 'finger [user]',
  man: 'Tells you about a user: their name, their home, and their .plan file, if they have one.\n\nfinger adam',
  see: ['who'],
  run(ctx) {
    const u = (ctx.args[0] || '').toLowerCase();
    if (!u) { who.run(ctx); return; }
    if (u === 'visitor') { ctx.out("Login: visitor    Name: you"); ctx.out("You're here. That's plenty."); return; }
    if (u !== 'adam') { ctx.err(`finger: ${u}: no such user.`); return; }
    ctx.out('Login: adam         Name: Adam Blank');
    ctx.out('Directory: /home/adam   Shell: /bin/sh');
    ctx.out('Last seen: out on the trail', '1');
    ctx.out('GitHub: github.com/adamblank   (open github)', '1');
    ctx.out('Plan:', '3');
    for (const l of ctx.fs.read(ctx.fs.lookup('/home/adam/.plan')).split('\n')) ctx.out(l);
  },
};

const saver = {
  name: 'saver', category: 'system',
  summary: 'rest the screen',
  usage: 'saver',
  man: 'Starts the screensaver now. Any key brings you back. (It also starts by itself after a quiet spell.)',
  run(ctx) { ctx.out('zzz...'); ctx.os.saverSoon(); },
};

// The CRT switches off (collapse to a line, then a dot) and boots again.
function powerCycle(ctx, lines, dark) {
  if (!ctx.tty) { ctx.err(`${ctx.name}: needs the screen`); return; }
  const steps = lines.map((t, i) => ({ t, a: i ? '1' : '3', delay: i ? 0.25 : 0.1 }));
  steps.push({ delay: 0.7, fn: () => ctx.os.launch(createPower({ dark, onDone: () => ctx.os.reboot() })) });
  ctx.typeout(steps);
}

const reboot = {
  name: 'reboot', category: 'system',
  summary: 'switch it off and on again',
  usage: 'reboot',
  man: 'Restarts the computer: the picture collapses to a line and a dot, and it boots again. Nothing is lost: your files and history stay.',
  see: ['shutdown'],
  run(ctx) {
    powerCycle(ctx, ['Broadcast message from visitor@cabin:', 'the system is going down for reboot NOW!'], 1.2);
  },
};

const shutdown = {
  name: 'shutdown', aliases: ['poweroff', 'halt'], category: 'system',
  summary: 'switch the computer off',
  usage: 'shutdown [-h now]',
  man: "Switches the computer off, the old way: the picture collapses to a bright line, then a dot, which fades. After a moment's rest (or any key) it starts up again, because a cabin computer is never really off.\n\nshutdown\npoweroff\nhalt",
  see: ['reboot', 'saver'],
  run(ctx) {
    if (ctx.args.includes('-c')) { ctx.err('shutdown: no shutdown scheduled. (the cabin never really sleeps.)'); return; }
    const what = ctx.name === 'halt' ? 'halt' : 'poweroff';
    powerCycle(ctx, ['Broadcast message from visitor@cabin:', `the system is going down for ${what} NOW!`, 'sending all processes the TERM signal... ok', 'saving the coffee... ok'], 3);
  },
};

const sit = {
  name: 'sit', aliases: ['chair', 'login'], category: 'system', builtin: true,
  summary: 'pull up a chair at the computer',
  usage: 'sit',
  man: 'Sits you down at the desk, face to face with the screen: a bigger screen for reading files, `man` pages and playing `snake`. `exit` (or Escape) gets you up again. You can also click the monitor.',
  see: ['exit', 'snake'],
  run(ctx) {
    if (!ctx.call('sit').ok) { ctx.out('the chair is taken by a sleeping cat. try clicking the screen.'); return; }
    ctx.out('you pull up the chair. the screen glows a little brighter.');
  },
};

const exit = {
  name: 'exit', aliases: ['logout', 'quit'], category: 'system', builtin: true,
  summary: 'leave the desk',
  usage: 'exit',
  man: 'Logs you out and you get up from the desk. The cabin will keep the lamp on.',
  run(ctx) {
    if (!ctx.call('stand').ok) { ctx.out("there's nowhere you need to be. stay a while."); return; }
    ctx.out('logout. thanks for stopping by.');
  },
};

export default [help, man, apropos, which, type, history, clear, date, uptime, uname, hostname, whoami, who, finger, saver, reboot, shutdown, sit, exit];
