// The teapot on the stove, which speaks HTCPCP (RFC 2324, the 1998 April
// Fools' coffee pot protocol): `curl` and `brew`. Ask it for coffee and it
// answers 418 I'm a teapot; ask it for tea and it obliges.

import { LINKS } from '../files.js';
import { opts } from './util.js';

const TEAPOT = [
  '         _',
  '      .-(_)-.',
  '     /       \\  __',
  ' ,--|  short  |/ /',
  '( ( |   and   | /',
  ' `--|  stout  |/',
  '     \\_______/',
];
const SERVER = 'Server: cabin-stove/1.0 (HTCPCP)';

// One HTTP response: status line and headers (dim), then the body.
function respond(ctx, { status, type = 'text/plain', body = [], art = false }, headOnly) {
  ctx.out(`HTTP/1.1 ${status}`, '3');
  ctx.out(`Content-Type: ${type}`, '1');
  ctx.out(SERVER, '1');
  if (headOnly) return;
  ctx.out('');
  if (art && ctx.cols >= 22) for (const l of TEAPOT) ctx.out(l, '3');
  for (const l of body) ctx.out(l);
}

const TEAPOT_418 = {
  status: "418 I'm a teapot", type: 'message/teapot', art: true,
  body: ["I'm a teapot. I brew tea, not coffee.", '(RFC 2324, the Hyper Text Coffee Pot Control Protocol.)', 'for coffee, ask the cabin firmly: `sudo make me a coffee`'],
};
const TEA_200 = {
  status: '200 OK', type: 'message/teapot',
  body: ['the kettle sings, and a pot of tea is steeping.', 'give it four minutes. (milk is in the fridge.)'],
};

export function teapot(ctx, what, headOnly = false) {
  respond(ctx, what === 'tea' ? TEA_200 : TEAPOT_418, headOnly);
}

const CABIN = new Set(['cabin', 'localhost', '127.0.0.1', 'adamblank.io', 'www.adamblank.io', 'teapot', 'stove']);

const curl = {
  name: 'curl', aliases: ['wget'], category: 'system',
  summary: 'fetch a URL from the cabin network',
  usage: 'curl [-I] <url>',
  man: "Fetches a URL and prints what comes back. The cabin is offline (the nearest wire is in town), so only the cabin's own server answers: http://cabin/ (also localhost, or adamblank.io).\n\ncurl http://cabin/\ncurl -I http://cabin/   just the headers\n\nThe server is the teapot on the stove, and it speaks HTCPCP, the Hyper Text Coffee Pot Control Protocol of RFC 2324 (April 1, 1998). It also understands coffee:// and tea:// URLs. Whatever you do, don't ask a teapot for coffee: see error 418.",
  see: ['brew', 'make'],
  run(ctx) {
    const { flags, rest } = opts(ctx.args, 'oXHd');
    const headOnly = flags.has('I') || flags.has('head');
    const url = rest[0];
    if (!url) { ctx.err(`${ctx.name}: no URL specified. try \`curl http://cabin/\``); return; }
    const m = /^(?:([a-z][a-z0-9+.-]*):\/\/)?([^/?#]*)([^?#]*)/i.exec(url);
    const scheme = (m[1] || 'http').toLowerCase(), host = (m[2] || '').toLowerCase().replace(/:\d+$/, ''), path = (m[3] || '/').toLowerCase();
    if (scheme === 'coffee' || scheme === 'koffie' || scheme === 'tea') { teapot(ctx, scheme === 'tea' ? 'tea' : 'coffee', headOnly); return; }
    if (scheme !== 'http' && scheme !== 'https') { ctx.err(`${ctx.name}: (1) Protocol "${scheme}" not supported`); return; }
    if (!CABIN.has(host)) {
      ctx.err(`${ctx.name}: (6) Could not resolve host: ${host || url}`);
      ctx.out('(the cabin is offline. try http://cabin/)', '1');
      return;
    }
    const p = path.replace(/\/+$/, '') || '/';
    if (p === '/') { respond(ctx, { status: '200 OK', body: LINKS.split('\n') }, headOnly); return; }
    if (['/coffee', '/pot', '/teapot', '/brew', '/coffee-pot', '/java'].includes(p)) { teapot(ctx, 'coffee', headOnly); return; }
    if (p === '/tea') { teapot(ctx, 'tea', headOnly); return; }
    respond(ctx, { status: '404 Not Found', body: [`nothing at ${p}. try /, /tea or /coffee.`] }, headOnly);
  },
};

const brew = {
  name: 'brew', category: 'fun',
  summary: 'brew something in the teapot on the stove',
  usage: 'brew [tea|coffee]',
  man: "Sends a BREW request (RFC 2324, HTCPCP) to the teapot on the stove.\n\nbrew tea      a pot of tea\nbrew coffee   418 I'm a teapot\n\nThe same as `curl http://cabin/tea`, and `curl coffee://cabin`.",
  see: ['curl', 'make', 'coffee'],
  run(ctx) {
    const what = (ctx.args.join(' ').toLowerCase().replace(/^(a |some |me a |me some )/, '').replace(/^(cup|pot|mug) of /, '').trim()) || 'coffee';
    if (what === 'tea' || what.endsWith(' tea')) { teapot(ctx, 'tea'); return; }
    teapot(ctx, 'coffee');
  },
};

export default [curl, brew];
