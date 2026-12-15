// What's on the cabin's disk: the system files and their contents.
// Only characters from screen.js's allowed set (no em dashes, no curly quotes).

export const QUOTES = [
  "I'm not superstitious, but I am a little stitious. -- Michael Scott",
  "Bears. Beets. Battlestar Galactica. -- Jim Halpert",
  "Identity theft is not a joke, Jim! -- Dwight Schrute",
  "Did I stutter? -- Stanley Hudson",
  "I declare bankruptcy! -- Michael Scott",
  "That's what she said. -- Michael Scott",
  "I want people to be afraid of how much they love me. -- Michael Scott",
  "Sometimes I'll start a sentence and I don't even know where it's going. I just hope I find it along the way. -- Michael Scott",
  "I wish there was a way to know you're in the good old days before you've actually left them. -- Andy Bernard",
  "Whenever I'm about to do something, I think, 'Would an idiot do that?' And if they would, I do not do that thing. -- Dwight Schrute",
  "Dwight, you ignorant slut. -- Michael Scott",
  "Why are you the way that you are? -- Michael Scott",
  "I am running away from my responsibilities. And it feels good. -- Michael Scott",
  "I knew exactly what to do. But in a much more real sense, I had no idea what to do. -- Michael Scott",
  "You miss 100% of the shots you don't take. -- Wayne Gretzky -- Michael Scott",
  "Fool me once, strike one. Fool me twice, strike three. -- Michael Scott",
  "There's a lot of beauty in ordinary things. Isn't that kind of the point? -- Pam Beesly",
  "I'm an early bird and I'm a night owl. So I'm wise and I have worms. -- Michael Scott",
  "Through concentration, I can raise and lower my cholesterol at will. -- Dwight Schrute",
  "I love inside jokes. I'd love to be a part of one someday. -- Michael Scott",
  "Where are the turtles?! -- Michael Scott",
  "Nobody steals from Creed Bratton and gets away with it. -- Creed Bratton",
  "It is your birthday. -- Dwight Schrute",
  "I feel God in this Chili's tonight. -- Pam Beesly",
  "Sorry I annoyed you with my friendship. -- Andy Bernard",
  "Do I need to be liked? Absolutely not. I like to be liked. I enjoy being liked. I have to be liked. -- Michael Scott",
  "I just want to lie on the beach and eat hot dogs. That's all I've ever wanted. -- Kevin Malone",
  "Me think, why waste time say lot word, when few word do trick. -- Kevin Malone",
  "I'm not usually the butt of the joke. I'm usually the face of the joke. -- Michael Scott",
  "If I don't have some cake soon, I might die. -- Stanley Hudson",
  "Occasionally, I'll hit somebody with my car. So sue me. -- Michael Scott",
  "Beer me. -- Andy Bernard",
];

export const ASCII = {
  'cabin.txt': [
    '    (',
    '     )',
    '   _||____',
    '  /\\      \\',
    ' /  \\______\\',
    ' |[]| [] []|',
    ' |__|___##_|',
  ].join('\n'),
  'train.txt': [
    ' _  __________',
    '|_|_|[] [] []|',
    '|___|________|',
    ' o o   o    o',
    '==============',
  ].join('\n'),
  'owl.txt': [
    '  ,___,',
    '  (o,o)',
    '  /)  )',
    ' --"-"--',
  ].join('\n'),
};

export const MOTD = [
  "Welcome to the cabin. The coffee's still warm.",
  '',
  'Type `help` to look around. From out here,',
  'try `fireworks`, `lamp off` or `train`;',
  '`sit` pulls up a chair.',
].join('\n');

export const VISITOR_README = [
  'Welcome in. This corner of the cabin is yours.',
  '',
  'Leave a note:   echo hello > note.txt',
  'Read it back:   cat note.txt',
  '',
  "Your files stay here for your next visit.",
  'Have a look around: ls /home/adam',
].join('\n');

export const ABOUT = [
  'Adam writes software and walks trails.',
  '',
  'This desk is for the first; the window is for',
  'planning the second.',
  '',
  'Say hello on GitHub: type `open github`.',
].join('\n');

export const PLAN = [
  'Write more. Walk more.',
  'Learn the names of the stars over the lake.',
  'Fix the creaky step on the porch.',
].join('\n');

export const LINKS = [
  'github  https://github.com/adamblank',
  '',
  'Type `open github` to visit.',
].join('\n');

export const PASSWD = [
  'adam:x:1000:1000:Adam Blank:/home/adam:/bin/sh',
  'visitor:x:1001:1001:a kind visitor:/home/visitor:/bin/sh',
].join('\n');

export const HOSTS = [
  '127.0.0.1   localhost cabin',
  '127.0.0.1   teapot stove',
  '',
  '# the teapot on the stove answers http://cabin/ (try curl).',
  '# it speaks HTCPCP (RFC 2324). do not ask it for coffee.',
].join('\n');

// /dev/random: a burst of line noise, with now and then a word that means something.
const NOISE = '!"#$%&()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[]^_`abcdefghijklmnopqrstuvwxyz{|}~';
const WORDS = ['coffee', 'moose', 'snow', 'train', 'owl', 'lamp', 'xyzzy', 'hello', 'stars', 'pine', 'cabin', 'beets'];
export function randomBytes(rand = Math.random, lines = 12, width = 40) {
  const out = [];
  for (let l = 0; l < lines; l++) {
    let s = '';
    while (s.length < width) {
      if (rand() < 0.025) s += ' ' + WORDS[Math.floor(rand() * WORDS.length)] + ' ';
      else s += NOISE[Math.floor(rand() * NOISE.length)];
    }
    out.push(s.slice(0, width));
  }
  return out.join('\n');
}

// The first of the hidden notes (ls -a): a scavenger hunt through the cabin.
export const SECRET = [
  'psst. you found a hidden file.',
  '',
  'the cabin keeps a few secrets. the next one is',
  "in the train's logbook, at the very bottom:",
  '',
  '  cat /var/log/train.log',
].join('\n');

// A postcard in the visitor's home: the way into the text adventure.
export const POSTCARD = [
  'GREETINGS FROM THE VALLEY',
  '',
  'Wish you were here! The lake is frozen, the',
  'soup man is in a mood, and there is a moose on',
  'the viaduct who will not move for anybody.',
  '',
  'You could come and see for yourself: type',
  '`adventure`. Bring a hat.',
  '',
  '  - the fox',
].join('\n');

export const EMPTY_NOTE = 'nothing here yet; check back.';

// The tree, as nested plain objects: a string or function is a file, an
// object with `dir` is a directory. Command files in /bin etc. are added from
// the registry by fs.js.
export function systemTree({ trainLog }) {
  return {
    bin: { dir: {} },
    dev: {
      dir: {
        coffee: { file: 'still warm.' },
        null: { file: '' },
        random: { file: () => randomBytes() },
        urandom: { file: () => randomBytes() },
      },
    },
    etc: {
      dir: {
        hostname: { file: 'cabin' },
        hosts: { file: HOSTS },
        motd: { file: MOTD },
        passwd: { file: PASSWD },
      },
    },
    home: {
      dir: {
        adam: {
          owner: 'adam',
          dir: {
            'about.txt': { file: ABOUT },
            '.plan': { file: PLAN },
            'links.txt': { file: LINKS },
            projects: { dir: {}, note: EMPTY_NOTE },
            writing: { dir: {}, note: EMPTY_NOTE },
          },
        },
        visitor: {
          owner: 'visitor',
          dir: { 'readme.txt': { file: VISITOR_README }, 'postcard.txt': { file: POSTCARD }, '.secret': { file: SECRET } },
        },
      },
    },
    usr: {
      dir: {
        games: { dir: {} },
        local: { dir: { bin: { dir: {} } } },
        share: {
          dir: {
            'quotes.txt': { file: QUOTES.join('\n') },
            ascii: { dir: Object.fromEntries(Object.entries(ASCII).map(([k, v]) => [k, { file: v }])) },
          },
        },
      },
    },
    var: { dir: { log: { dir: { 'train.log': { file: trainLog } } } } },
  };
}
