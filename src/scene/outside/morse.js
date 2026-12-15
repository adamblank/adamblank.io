// Morse code, blinked by the lakeside town: every window (and its reflection)
// goes dark for a moment, then all of them flash the message together, dots and
// dashes at a readable pace, then the town comes back as it was.
//
// The signal is driven from dt (like the town's switch), so it also plays out
// while the scene is paused. lake.setSignal(-1 | 0 | 1) does the drawing.

export const UNIT = 0.22;      // seconds per dot
export const MAX_CHARS = 24;
const LEAD = 1.2, TAIL = 1.0;  // dark before and after the message, seconds

const CODE = {
  a: '.-', b: '-...', c: '-.-.', d: '-..', e: '.', f: '..-.', g: '--.', h: '....', i: '..', j: '.---',
  k: '-.-', l: '.-..', m: '--', n: '-.', o: '---', p: '.--.', q: '--.-', r: '.-.', s: '...', t: '-',
  u: '..-', v: '...-', w: '.--', x: '-..-', y: '-.--', z: '--..',
  0: '-----', 1: '.----', 2: '..---', 3: '...--', 4: '....-', 5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.',
  '.': '.-.-.-', ',': '--..--', '?': '..--..', '!': '-.-.--', "'": '.----.', '/': '-..-.', '(': '-.--.', ')': '-.--.-',
  '&': '.-...', ':': '---...', ';': '-.-.-.', '=': '-...-', '+': '.-.-.', '-': '-....-', '"': '.-..-.', '@': '.--.-.',
};

// The message as it will be sent (lowercase, unsupported characters dropped, at most
// MAX_CHARS), its code ('... --- ...', words split by ' / ') and on-intervals in seconds.
export function encode(message) {
  const text = String(message ?? '').toLowerCase().split('').filter(c => CODE[c] || c === ' ').join('')
    .replace(/\s+/g, ' ').trim().slice(0, MAX_CHARS).trim();
  const marks = [];
  let t = 0;
  const words = text ? text.split(' ') : [];
  words.forEach((w, wi) => {
    if (wi) t += 4 * UNIT;                       // 7 units between words (3 already added)
    for (const [ci, ch] of [...w].entries()) {
      if (ci) t += 2 * UNIT;                     // 3 units between letters (1 already added)
      for (const s of CODE[ch]) {
        const len = (s === '.' ? 1 : 3) * UNIT;
        marks.push([t, t + len]);
        t += len + UNIT;
      }
    }
  });
  const code = words.map(w => [...w].map(c => CODE[c]).join(' ')).join(' / ');
  return { text, code, marks, seconds: marks.length ? LEAD + t - UNIT + TAIL : 0 };
}

export function buildMorse(lake) {
  let run = null;   // { marks, age, seconds }
  function send(message = 'sos') {
    if (run) return 'busy';
    const m = encode(message);
    if (!m.marks.length) return { text: '', code: '', seconds: 0 };
    run = { marks: m.marks, seconds: m.seconds, age: 0 };
    lake.setSignal(0);
    return { text: m.text, code: m.code, seconds: +m.seconds.toFixed(1) };
  }
  function update(t, dt = 0) {
    if (!run) return;
    run.age += dt;
    if (run.age >= run.seconds) { run = null; lake.setSignal(-1); return; }
    const s = run.age - LEAD;
    lake.setSignal(run.marks.some(([a, b]) => s >= a && s < b) ? 1 : 0);
  }
  // Stop now and give the town back.
  function stop() { if (run) { run = null; lake.setSignal(-1); } }
  return { send, update, stop, busy: () => !!run };
}
