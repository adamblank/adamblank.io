// The secrets: xyzzy (a star winks), 42, and the Konami code, which the shell
// spots at the prompt (up up down down left right left right b a). A hidden
// file in ~ (ls -a) starts a little hunt: ~/.secret, then the bottom of
// /var/log/train.log, then xyzzy, which points at the code.

const xyzzy = {
  name: 'xyzzy', aliases: ['plugh'], category: 'fun', hidden: true, dir: '/usr/local/bin',
  summary: 'a magic word from an old cave adventure',
  usage: 'xyzzy',
  man: 'A magic word. Say it and see.',
  run(ctx) {
    ctx.out('Nothing happens.');
    if (!ctx.call('winkStar').ok) return;
    ctx.out('...though over the mountain, one star winks at you.', '1');
    ctx.out('(it blinks a pattern: up, up, down, down, left, right, left, right, b, a. try it at the prompt.)', '1');
    ctx.glance(4);
  },
};

const answer = {
  name: '42', category: 'fun', hidden: true, dir: '/usr/local/bin',
  summary: 'the answer to life, the universe and everything',
  usage: '42',
  man: 'The answer. Deep Thought took seven and a half million years over it.',
  run(ctx) { ctx.out('the answer. now, what was the question?'); },
};

// The Konami code's reward; the shell calls `secret` when the code is entered.
const konami = {
  name: 'konami', category: 'fun', hidden: true, dir: '/usr/local/bin',
  summary: 'the old cheat code (up up down down left right left right b a)',
  usage: 'up up down down left right left right b a',
  man: "Not a command you type by name: enter the code at the prompt with the arrow keys, then b, then a. The whole valley celebrates.",
  see: ['xyzzy'],
  run(ctx) { ctx.out("it only works if you enter the code. (up, up, down, down...)"); },
  secret(ctx) {
    ctx.out('^ ^ v v < > < > B A', '3');
    ctx.out('+30 lives. the whole valley celebrates!');
    const fw = ctx.call('firework', 12), party = ctx.call('party', true, 30), disco = ctx.call('lampDisco', 15);
    if (party.ok) ctx.scene.party = false;     // timed: it winds down by itself
    if (!fw.ok && !party.ok && !disco.ok) { ctx.out('(the valley is asleep. it will celebrate quietly.)', '1'); return; }
    ctx.out("(you found the last secret. thanks for visiting the cabin.)", '1');
    ctx.glance(12);
  },
};

export default [xyzzy, answer, konami];
