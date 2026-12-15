// adventure: Cabin Quest, a text adventure in the valley outside the window.
// The world is data (programs/adventure/world.json), loaded only when the game starts.

import { createAdventure } from '../programs/adventure/program.js';

export const loadWorld = () => import('../programs/adventure/world.json', { with: { type: 'json' } }).then(m => m.default);

const adventure = {
  name: 'adventure', aliases: ['adv', 'zork', 'quest'], category: 'fun', dir: '/usr/games',
  summary: 'Cabin Quest: a text adventure in the valley',
  usage: 'adventure [new]',
  man: [
    'CABIN QUEST. You are at the desk. Your coffee is cold. Somewhere out there: a fox, a moose, a soup man with rules, a hermit with a roommate nobody has seen, a train that stopped running in 1913, and the best seat in the house for the northern lights.',
    '',
    'Type what you want to do in a word or two: look, take mug, n, s, e, w, up, down, examine notebook, give X to Y, talk to Y, wait. `hint` when stuck, `help` for the verbs, `score`, `achievements`, `save`, `load`, `undo`, `quit`.',
    '',
    'Your place is kept when you quit; `adventure new` starts over. About fifteen minutes to the end, if you take it slow. Three endings. Some things you do in the game happen out of the window, too.',
    '',
    'Grues are not included. Mostly.',
  ].join('\n'),
  see: ['snake', 'pong', 'xyzzy'],
  run(ctx) {
    if (!ctx.tty) { ctx.err('adventure: needs the whole screen'); return; }
    const fresh = ['new', 'restart', '-n'].includes((ctx.args[0] || '').toLowerCase());
    ctx.launch(createAdventure({ load: loadWorld, storage: ctx.storage, call: ctx.call, rand: ctx.rand, fresh }));
  },
};

export default [adventure];
