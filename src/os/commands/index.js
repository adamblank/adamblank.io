// The command registry. Each command is
// { name, aliases?, summary, usage, man, see?, hidden?, builtin?, category, dir?, run(ctx) }.
// Commands live in /bin unless they say otherwise (games in /usr/games,
// hidden ones in /usr/local/bin).

import scene from './scene.js';
import files from './files.js';
import text from './text.js';
import system from './system.js';
import fun from './fun.js';
import teapot from './teapot.js';
import unix from './unix.js';
import procs from './procs.js';
import display from './display.js';
import secrets from './secrets.js';
import adventure from './adventure.js';

export function createRegistry() {
  const list = [...scene, ...files, ...text, ...system, ...fun, ...teapot, ...unix, ...procs, ...display, ...secrets, ...adventure];
  const byName = new Map();
  for (const c of list) {
    byName.set(c.name, c);
    for (const a of c.aliases || []) byName.set(a, c);
  }
  return {
    list,
    get: name => byName.get(String(name).toLowerCase()) || null,
    // Names to offer for completion: commands and aliases, not the hidden ones.
    names: () => [...byName.entries()].filter(([, c]) => !c.hidden).map(([n]) => n).sort(),
    all: () => [...byName.keys()],
  };
}
