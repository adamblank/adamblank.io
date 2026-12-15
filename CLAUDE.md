# adamblank.io

Adam Blank's personal site: the "night desk", a three.js pixel-art scene of a
cabin desk at night looking out at mountains, with the name and links on the
night sky.

## Deploying

GitHub Actions (`.github/workflows/deploy.yml`) builds the site and publishes
`dist/` to GitHub Pages on every push to `main` (custom domain from
`public/CNAME`). So pushing or merging to `main` publishes the site: never do
either without being asked. A bare mirror also lives on the Pi (remote `pi`).

## Build

The page is written as ES modules in `src/` and built with Vite into one
minified file, `dist/index.html`, with three.js, the icons and the web font all
inlined. One file means it also works opened straight from disk (`file://`),
where browsers block module imports. Everything in `public/` (the still images
and `CNAME`) is copied next to it.

```sh
npm install        # first time only
npm run build      # writes dist/
npm run dev        # live-reloading dev server, for working on src/
```

`dist/` is not committed; CI builds it. **Still rebuild it at every stopping
point** so the latest version can be opened in a browser locally.

### Layout of `src/`

- `index.html`: the text panel (name and links; links to sections without content yet carry `hidden`), styles, icon buttons, and the
  loader that shows a still picture first and starts the live scene only on
  capable browsers.
- `fonts.css`: Fraunces (variable, SOFT axis), latin subset, inlined by the build.
- `icons.js`: Lucide icons for the pause and still/animated buttons.
- `scene/main.js`: builds the scene; each room component goes in its own named group.
- `scene/camera.js`: fixed orthographic camera; framing differs for landscape and portrait.
- `scene/kit.js`: shared toon materials, helpers and a seeded random generator per component.
- `scene/layout.js`: shared positions (window, desk height, the outdoor group's placement).
- `scene/outside/`: sky, mountains, lake and town, mist, and the train with its stone viaduct;
  on request, fireworks, snow, the aurora, an avalanche, fog (in `mist.js`) the town blinking morse code and throwing a party, and a ghost train (in `train.js`).
- `scene/room/`: walls, desk, bookshelf, plants, computer, lamp, desk items, chair, heater,
  end table with snake plant, a Rubik's Cube (`rubiks.js`, a real 3×3), and the snow that
  drifts on the windowsill while it snows (`sill-snow.js`).
  `terminal.js` draws the OS's frames onto the CRT (two bitmap fonts). Standing, the
  OS also shows in a small console panel (`computer.js`, opened by typing or the
  terminal button) so scene commands can be run with the window in view.
- `scene/palette.js`: the `noir` and `gameboy` palettes, a WebGL recolouring pass (one draw call, only while on) plus CSS for the CRT text and the still.
- `scene/ambient.js`: the ambient director, an outdoor event by itself every few minutes (`ambient [on|off]` in the OS).
- `scene/controls.js`: the scene effects the OS can trigger (lamp and its colours, heater, town lights,
  fireworks, train, space station, shooting star, meteor shower, shuffling and solving the cube, snow, aurora, fog, avalanche, the moon's phase, morse code, party, ghost train, refilling the coffee).
- `os/`: Cabin OS, the operating system on the CRT: a pure model with no DOM or
  three.js (file system, shell, commands, `less`, snake, and `adventure`, a text
  adventure whose world is data in `os/programs/adventure/world.json`, read by
  `engine.js` and loaded only when the game starts). Its README is the
  contract between the OS, the renderer and the scene. `npm test` runs its tests.

### Useful URL parameters

- `?level=still` / `?level=live`: force the still picture or the live scene.
- `?gl=any`: allow software WebGL (for headless testing).
- `?debug=1`: exposes `window.sceneStats()` and `window.sceneDebug`.
- `?capture=1&u=0.5`: a frozen frame for exporting the stills.
- `?ambient=fast`: the ambient director's waits a tenth as long (first event after 3 s).
- `yaw pitch vh tx ty tz`: override the camera framing.

### Checking changes

Look at the result, not just the code: take screenshots at desktop (1440×900),
wide (1920×1080), laptop (1280×800) and phone (390×844) sizes, and keep the
scene light (roughly 85 draw calls and 15 MB of memory on desktop). After a
visual change to the scene, re-export the `public/still-*.png` images from `?capture=1&u=0.5`, then rebuild.
