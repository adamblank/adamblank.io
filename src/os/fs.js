// The file system: a small tree of directories and files with Unix-style
// paths. System files are read-only; the visitor may write under their home,
// and those files are saved through host.storage so they outlast the visit.

import { systemTree } from './files.js';

export const HOME = '/home/visitor';
const STORE_KEY = 'cabinos.files';
const MAX_FILES = 40, MAX_SIZE = 4000;

function makeNode(name, spec, parent, owner) {
  const own = spec.owner || owner;
  if (spec.dir) {
    const node = { name, type: 'dir', children: new Map(), sys: true, owner: own, note: spec.note, parent };
    for (const [k, v] of Object.entries(spec.dir)) node.children.set(k, makeNode(k, v, node, own));
    return node;
  }
  return { name, type: 'file', content: spec.file, sys: true, owner: own, parent, cmd: spec.cmd };
}

export function createFS({ storage, trainLog = () => '', commands = [] } = {}) {
  const root = makeNode('', { dir: systemTree({ trainLog }) }, null, 'root');
  root.parent = root;

  const fs = {
    root, cwd: HOME, prev: HOME,
    normalize, lookup, resolve, pathOf, read, list, writable,
    writeFile, mkdir, remove, touch, walk, load, save,
  };

  // An absolute, tidy path for `p` seen from `cwd`. `~` is the visitor's home.
  function normalize(p, cwd = fs.cwd) {
    if (p === '~' || p.startsWith('~/')) p = HOME + p.slice(1);
    else if (/^~[a-z]+/.test(p)) p = '/home/' + p.slice(1);
    const parts = (p.startsWith('/') ? [] : cwd.split('/')).concat(p.split('/'));
    const out = [];
    for (const s of parts) {
      if (!s || s === '.') continue;
      if (s === '..') out.pop(); else out.push(s);
    }
    return '/' + out.join('/');
  }

  // A child by name; falls back to a case-insensitive match (visitors type CAPS).
  function child(dir, name) {
    const hit = dir.children.get(name);
    if (hit) return hit;
    const lower = name.toLowerCase();
    for (const [k, v] of dir.children) if (k.toLowerCase() === lower) return v;
    return null;
  }

  function lookup(p, cwd) {
    let node = root;
    for (const s of normalize(p, cwd).split('/')) {
      if (!s) continue;
      if (node.type !== 'dir') return null;
      node = child(node, s);
      if (!node) return null;
    }
    return node;
  }

  function pathOf(node) {
    const parts = [];
    while (node !== root) { parts.unshift(node.name); node = node.parent; }
    return '/' + parts.join('/');
  }

  // { node, path } with the path's real spelling, or { node: null, path }.
  function resolve(p, cwd) {
    const node = lookup(p, cwd);
    return { node, path: node ? pathOf(node) : normalize(p, cwd) };
  }

  function read(node) {
    if (node.type !== 'file') return '';
    const c = node.content;
    return typeof c === 'function' ? c() : c ?? '';
  }

  function list(dir, all = false) {
    return [...dir.children.keys()].filter(n => all || !n.startsWith('.')).sort((a, b) => a.localeCompare(b));
  }

  // Whether the visitor may create or change things at this absolute path.
  function writable(abs) {
    return abs === HOME || abs.startsWith(HOME + '/');
  }

  function countFiles() {
    let n = 0;
    walk(lookup(HOME), node => { if (!node.sys) n++; });
    return n;
  }

  // Splits a path into its parent directory and the last name, with checks.
  function place(p) {
    const abs = normalize(p);
    const i = abs.lastIndexOf('/');
    const dirPath = abs.slice(0, i) || '/', name = abs.slice(i + 1);
    const dir = lookup(dirPath);
    if (!name) return { err: 'that is the root of everything' };
    if (!dir || dir.type !== 'dir') return { err: `${dirPath}: no such directory` };
    return { dir, name, abs: pathOf(dir).replace(/\/$/, '') + '/' + name };
  }

  // Returns an error message or null.
  function writeFile(p, text, append = false) {
    const existing = lookup(p);
    if (existing && existing.type === 'dir') return `${p}: is a directory`;
    if (existing && pathOf(existing) === '/dev/null') return null;
    if (existing && existing.sys) {
      return `${p}: ${existing.owner === 'adam' ? "that's adam's" : 'the cabin needs that one'}; leave it be`;
    }
    if (existing) {
      const next = append ? read(existing) + text : text;
      if (next.length > MAX_SIZE) return `${p}: that's a long note; keep it under ${MAX_SIZE} characters`;
      existing.content = next;
      save();
      return null;
    }
    const at = place(p);
    if (at.err) return at.err;
    if (!writable(at.abs)) return `${pathOf(at.dir)} isn't yours to write in; try somewhere under ~`;
    if (countFiles() >= MAX_FILES) return 'your corner is full; rm something first';
    if (text.length > MAX_SIZE) return `that's a long note; keep it under ${MAX_SIZE} characters`;
    at.dir.children.set(at.name, { name: at.name, type: 'file', content: text, sys: false, owner: 'visitor', parent: at.dir });
    save();
    return null;
  }

  function touch(p) {
    const existing = lookup(p);
    if (existing) return null;
    return writeFile(p, '');
  }

  function mkdir(p, parents = false) {
    const existing = lookup(p);
    if (existing) return parents && existing.type === 'dir' ? null : `${p}: already exists`;
    const at = place(p);
    if (at.err) {
      if (parents && writable(normalize(p))) {
        const abs = normalize(p);
        const up = abs.slice(0, abs.lastIndexOf('/'));
        const e = mkdir(up, true);
        if (e) return e;
        return mkdir(abs, false);
      }
      return at.err;
    }
    if (!writable(at.abs)) return `${pathOf(at.dir)} isn't yours to change; try somewhere under ~`;
    if (countFiles() >= MAX_FILES) return 'your corner is full; rm something first';
    at.dir.children.set(at.name, { name: at.name, type: 'dir', children: new Map(), sys: false, owner: 'visitor', parent: at.dir });
    save();
    return null;
  }

  function remove(p, recursive = false) {
    const node = lookup(p);
    if (!node) return `${p}: no such file or directory`;
    if (node.sys) {
      const who = node.owner === 'adam' ? "it's adam's" : 'the cabin needs it';
      return `${p}: let's not; ${who}`;
    }
    if (node.type === 'dir' && !recursive) return `${p}: is a directory (use rm -r)`;
    if (pathOf(node) === pathOf(lookup(fs.cwd)) || fs.cwd.startsWith(pathOf(node) + '/')) fs.cwd = HOME;
    node.parent.children.delete(node.name);
    save();
    return null;
  }

  function walk(node, fn, path = pathOf(node)) {
    fn(node, path);
    if (node.type === 'dir') for (const [k, c] of node.children) walk(c, fn, (path === '/' ? '' : path) + '/' + k);
  }

  // Visitor files as { path: text | null (directory) }.
  function save() {
    if (!storage) return;
    const data = {};
    walk(lookup(HOME), (node, path) => {
      if (!node.sys) data[path.slice(HOME.length + 1)] = node.type === 'dir' ? null : node.content;
    });
    try { storage.set(STORE_KEY, JSON.stringify(data)); } catch { /* storage full or blocked */ }
  }

  function load() {
    if (!storage) return;
    let data;
    try { data = JSON.parse(storage.get(STORE_KEY) || '{}'); } catch { return; }
    if (!data || typeof data !== 'object') return;
    const home = lookup(HOME);
    const keys = Object.keys(data).sort((a, b) => a.split('/').length - b.split('/').length).slice(0, MAX_FILES);
    for (const rel of keys) {
      const parts = rel.split('/').filter(Boolean);
      if (!parts.length || parts.some(s => s === '.' || s === '..')) continue;
      let dir = home;
      for (const s of parts.slice(0, -1)) { dir = dir && dir.children.get(s); if (!dir || dir.type !== 'dir') break; }
      if (!dir || dir.type !== 'dir') continue;
      const name = parts[parts.length - 1];
      if (dir.children.has(name)) continue;
      const v = data[rel];
      if (v === null) dir.children.set(name, { name, type: 'dir', children: new Map(), sys: false, owner: 'visitor', parent: dir });
      else if (typeof v === 'string') dir.children.set(name, { name, type: 'file', content: v.slice(0, MAX_SIZE), sys: false, owner: 'visitor', parent: dir });
    }
  }

  // Every command appears as a file in its directory.
  for (const c of commands) {
    const dir = lookup(c.dir || '/bin');
    if (dir) dir.children.set(c.name, { name: c.name, type: 'file', content: null, sys: true, owner: 'root', parent: dir, cmd: c.name });
  }

  load();
  return fs;
}
