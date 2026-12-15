# Cabin OS

The operating system on the desk's CRT. It is a plain model: it knows nothing
about three.js, the DOM or the page. The scene feeds it keys and time, reads
back a text frame to draw on the screen, and hands it a `host` object through
which commands can reach out and change the scene (the lamp, the town, the sky).

```
keys, time ──▶  os  ──▶ frame (text grid)  ──▶ renderer (scene/room/terminal.js) ──▶ CRT
                 │
                 └──▶ host.lamp(), host.firework() …  ──▶ scene/controls.js ──▶ the scene
```

## The OS (`src/os/index.js`)

```js
import { createOS } from '../os/index.js';
const os = createOS(host);
```

| member | |
|---|---|
| `os.key(ev)` | One key press. `ev = { key, ctrl, alt, shift, meta }`; `key` uses `KeyboardEvent.key` values: printable characters (any case), `'Enter'`, `'Backspace'`, `'Tab'`, `'Escape'`, `'ArrowUp'`/`Down`/`Left`/`Right`, `'PageUp'`, `'PageDown'`, `'Home'`, `'End'`, `' '`. Returns `true` if the OS used the key. |
| `os.resize(cols, rows)` | The text grid's size; changes when the visitor sits down or stands up. Minimum 16 × 8. Everything must stay usable at the minimum (wrapping, scrolling), and full-screen programs may say "sit down to play" below their own minimum. |
| `os.tick(t)` | Called every frame with the scene clock in seconds. Drives the cursor blink, the screensaver, games and boot text. |
| `os.frame()` | The current screen, see below. Cheap to call; the same object may be returned while nothing changed. |
| `os.dirty` | `true` when the frame changed since the last `frame()` call. |
| `os.animating` | `true` while something on screen moves by itself (screensaver, game, boot, typing-out text), so a paused scene knows to keep redrawing. |
| `os.notify(event, data)` | News from the scene, e.g. `('train', { dir: 'down' })` when a train leaves the tunnel; the OS may log it (`/var/log/train.log`). |
| `os.wake()` | Leave the screensaver (the visitor started typing). |

### The frame

```js
{
  mode: 'text' | 'saver' | 'off',   // 'saver': the renderer draws its own screensaver art and ignores the rest
  off: 0..1,                // only with mode 'off', see below
  cols, rows,
  lines:  string[rows],     // each exactly `cols` characters (pad with spaces)
  attrs:  string[rows],     // same shape; one attribute character per cell (below)
  cursor: { x, y, on },     // `on` already accounts for blinking
}
```

Mode `'off'` is the CRT switching off (`shutdown`, `poweroff`, `halt`, `reboot`):
`off` runs from 0 to 1 over about 0.9 s, and the renderer squashes the last
picture it drew into a bright horizontal line (to about 0.45), shrinks the line
to a dot (to 0.75), and fades the dot out; at 1 the glass is dark. The screen's
glow on the room dims with it. The lines are blank; the OS boots again by itself
a little later (or on a key).

Attributes (amber phosphor): `'0'` blank/background, `'1'` dim, `'2'` normal,
`'3'` bright, `'4'` inverse (amber block, dark glyph). Characters: printable
ASCII in both cases, plus `'█'` (full cell), `'▀'`, `'▄'`, `'·'`, `'•'`, `'─'`,
`'│'`, `'┌'`, `'┐'`, `'└'`, `'┘'`. The renderer draws anything else as `'?'`.

## The host (`src/scene/controls.js` implements it)

Every member is optional: a command whose capability is missing says so
politely instead of failing. Scene calls return quickly; effects play out over
the following seconds.

| member | returns | |
|---|---|---|
| `lamp(on)` | `boolean` | `on` true/false, or `undefined` to toggle. Returns the new state. |
| `lampColor(name)` | `string` | The lamp's colour: `'amber'` (its own), `'blue'`, `'green'`, `'red'`, `'purple'`, `'pink'`, `'white'`, or `'reset'` (amber). It stays until changed, switches the lamp on, and tints the light, shade, bulb, glow and (gently) the room. With no argument it only answers. Returns the colour set; an unknown name changes nothing. |
| `lampDisco(seconds = 15)` | `'started'` | The lamp cycles through its colours for that long (switching on if it was off), then goes back to its set colour. With reduced motion the steps are slow fades. |
| `heater(on)` | `boolean` | The tower heater under the desk (glow and swivel), same convention as `lamp`. |
| `townLights(on)` | `boolean` | The lakeside town's windows (and their reflections), same convention. |
| `morse(message = 'sos')` | `{ text, code, seconds } \| 'busy'` | Every window in town (and its reflection) goes dark, then they all blink the message in morse code together (a dot is 0.22 s), and the town comes back as it was. Lowercase letters, digits and `. , ? ! ' / ( ) & : ; = + - " @`; anything else is dropped, and it stops at 24 characters. Returns what was sent (`text`, `''` if nothing could be), its code (`'... --- ...'`, words split by `' / '`) and how long it takes; `'busy'` while a message is still going. |
| `party(on, seconds)` | `boolean` | The town throws a party: its windows (and their reflections) cycle through festive reds, greens, golds, blues and pinks, stepping house by house so the colours ripple along the shore; same convention as `lamp`. With `seconds`, it winds down by itself after that long, back to the warm glow. |
| `firework(n = 1)` | `number` | Launches `n` fireworks (capped) over the lake. Returns how many launched. |
| `train()` | `'sent' \| 'busy'` | Sends the next train now (or says one is on the line). |
| `ghostTrain()` | `'started' \| 'queued' \| 'busy'` | A ghost train (pale blue-green, see-through, no headlamp or steam, flickering now and then) glides up across the viaduct and fades into the tunnel, about 25 s. If the real train is on the line it waits (`'queued'`) and goes as soon as that one is home; `'busy'` while a ghost is already out or waiting. The real train's next departure holds until the ghost is gone. |
| `iss()` | `'passing' \| 'busy'` | The space station crosses the sky with a blinking light. |
| `shootingStar()` | `boolean` | A shooting star, now. |
| `winkStar()` | `true` | `xyzzy`: a second later (time to lean back), one sparkle star over the mountain winks: it flares, its arms grow, and it blinks once more, smaller, about 1.6 s in all. |
| `meteorShower(seconds = 9)` | `'started' \| 'busy'` | Many shooting stars from one radiant for that long; `'busy'` if one is already on (it runs on for at least `seconds` more). |
| `snow(on, seconds)` | `boolean` | Snow falling past the window, same convention as `lamp`; with `seconds`, it stops by itself after that long. While it snows, a drift builds up on the windowsill (about 45 s to full depth) and melts away over a minute after. Switched off, the flakes in the air fall out over a few seconds. |
| `aurora(on, seconds)` | `boolean` | The northern lights behind the mountains (and faintly on the lake), same convention as `lamp`; fades in and out over a few seconds. With `seconds`, a show that fades out by itself after that long. |
| `fog(on, seconds)` | `boolean` | Fog over the lake and the viaduct (the mist thickens too), same convention as `lamp`; it rolls in and lifts over a few seconds. With `seconds`, it lifts by itself after that long. |
| `avalanche()` | `'started' \| 'busy'` | Snow pours down the big peak's snowfield and settles into the forest at the treeline (never near the lake or the town), about eight seconds. |
| `moon(phase)` | `string` | The moon's phase: `'new'`, `'waxing crescent'` (the default), `'first quarter'`, `'waxing gibbous'`, `'full'`, `'waning gibbous'`, `'last quarter'`, `'waning crescent'`, or `'next'`. With no argument it only answers. Returns the phase showing; an unknown name changes nothing. Fuller moons brighten the halo and the lake a little. |
| `coffee(action = 'level')` | `string \| number` | The coffee in the Java mug on the desk, which goes down slowly while the page is open (full to the dregs in about fifteen minutes; the steam thins and stops). `'refill'` tops it up over 1.5 s (`'refilling'`, or `'full'` if it nearly is); `'sip'` lowers it a little; both `'sip'` and `'level'` return how full it is, `0` (the dregs) to `1`. |
| `palette(name)` | `string` | The whole scene's palette: `'color'` (its own), `'noir'` (black and white, high contrast, with film grain and a vignette) or `'gameboy'` (the classic handheld's four greens, #0f380f to #9bbc0f, lightly dithered). One at a time. The scene is recoloured by a WebGL pass after each frame (one extra draw call, only while a palette is on); CSS filters do the CRT's text, the still and noir's grain. The name, the links and the standing console keep their colours. It stays until changed. With no argument it only answers. Returns the palette showing; an unknown name changes nothing. |
| `cube(action)` | `string \| object` | The Rubik's Cube on the end table. `'shuffle'` (twenty quick twists) and `'solve'` (it floats up, turns itself right, lands) return `'shuffling'` / `'solving'`, `'solved'` (already solved: it floats anyway), `'queued'` (one different request waits for the current one) or `'busy'`. `'state'` returns `{ solved, moves, busy, eta }`: twists from solved, and seconds left to run. |
| `ambient(on)` | `boolean` | The ambient director (`scene/ambient.js`): from 30 s after the scene starts, every 1.5 to 4 minutes, one outdoor event by itself (snow or fog for a spell, an aurora show, a meteor shower, an avalanche, the ghost train, a party, the town blinking "easter egg" or "welcome to my page" in morse, and rarely a lamp disco). One at a time, never one already showing, never while paused, hidden or with reduced motion, and nothing the visitor switched off in the last five minutes (no disco while the lamp is off or recoloured). `true`/`false` switches it; `undefined` only answers. The OS persists the choice as `cabinos.ambient` in `storage`, which the scene reads at start. |
| `state()` | `object` | Read-only: what the scene is doing right now, for `ps`, `top`, `kill` and `weather`: `{ lamp, lampColor, heater, town, party, snow, fog, aurora, moon, train, trainWait, ghost }`. Booleans for the switches; `train` is `'out'` (on the line) or `'waiting'` (in a tunnel, leaving in `trainWait` seconds); `ghost` is true while a ghost train is out or waiting. Without it the OS falls back on what its own commands last set. |
| `say(text)` | `'speaking' \| 'unsupported'` | Reads the text aloud (`say`) with the browser's speech synthesis: low pitch, a little slow, a robot voice if the system has one. Cancels anything still being said. `'unsupported'` where the browser can't speak. |
| `glance(seconds)` | — | Lean back from the screen so the window is in view for a while (used after scene commands while seated). |
| `sit()` | — | Sit down at the desk: the camera moves in until the screen fills the view, and the grid grows (`os.resize`). Clicking the monitor does the same. |
| `look(seconds)` | — | The `look` command: like `glance` when seated; standing, the console steps aside for a while. Falls back to `glance` if missing. |
| `stand()` | — | Leave the desk (`exit`). Escape (when `os.key` returns `false`), clicking outside the monitor and the screensaver also stand up. |
| `open(url)` | — | Open a link in a new tab. |
| `now()` | `Date` | The visitor's clock. |
| `storage` | `{ get(k), set(k, v) }` | Persists small strings (localStorage); may be missing. |

## The text adventure (`programs/adventure/`)

`adventure` (also `adv`, `zork`, `quest`) is Cabin Quest, a short text
adventure in the valley out of the window. The world is data, not code:
`world.json` holds the rooms, items, rules, hints, endings and achievements,
and `engine.js` interprets it (the format is described at the top of that
file). `program.js` puts it on the screen: a status line, the transcript and a
prompt. The command loads the world with a dynamic `import()`, so the build
keeps it in a lazily run module and it is only built when the game starts.

Some rules reach the scene through `host` effects (`host:aurora:true:30`,
`host:ghostTrain`, `host:lamp:false`, `glance:6` …); a missing member is
skipped silently. The game keeps an autosave, a save slot, achievements and
endings found in `storage` (`cabinos.adventure.*`).
