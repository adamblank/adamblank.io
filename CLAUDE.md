# adamblank.io

Adam Blank's personal site, served by GitHub Pages from the `main` branch
(custom domain in `CNAME`). Pushing or merging to `main` publishes the site,
so never push or merge without being asked.

- `index.html`: the page live at adamblank.io today.
- `poc/night-desk/`: a prototype homepage in progress (branch `night-desk-poc`):
  a three.js pixel-art scene of a cabin desk at night, looking out at mountains.

## Night desk: build

The page is written as ES modules in `poc/night-desk/src/` and built with
Vite into one minified file, `poc/night-desk/dist/index.html`, with three.js,
the icons and the web font all inlined. One file means it also works opened
straight from disk (`file://`), where browsers block module imports. The two
still images in `public/` are copied next to it.

```sh
cd poc/night-desk
npm install        # first time only
npm run build      # writes dist/index.html (+ still-landscape.png, still-portrait.png)
npm run dev        # live-reloading dev server, for working on src/
```

**Rebuild `dist/` at every stopping point**, and commit it along with the
source, so the latest version can be opened in a browser at any time.

### Layout of `src/`

- `index.html`: the text panel (name and links), styles, icon buttons, and the
  loader that shows a still picture first and starts the live scene only on
  capable browsers.
- `fonts.css`: Fraunces (variable, SOFT axis), latin subset, inlined by the build.
- `icons.js`: Lucide icons for the pause and still/animated buttons.
- `scene/main.js`: builds the scene; each room component goes in its own named group.
- `scene/camera.js`: fixed orthographic camera; framing differs for landscape and portrait.
- `scene/kit.js`: shared toon materials, helpers and a seeded random generator per component.
- `scene/layout.js`: shared positions (window, desk height, the outdoor group's placement).
- `scene/outside/`: sky, mountains, lake and town, mist, and the train with its stone viaduct.
- `scene/room/`: walls, desk, bookshelf, plants, computer (with the typing terminal),
  lamp, desk items and chair.

### Useful URL parameters

- `?level=still` / `?level=live`: force the still picture or the live scene.
- `?gl=any`: allow software WebGL (for headless testing).
- `?debug=1`: exposes `window.sceneStats()` and `window.sceneDebug`.
- `?capture=1&u=0.5`: a frozen frame for exporting the stills.
- `yaw pitch vh tx ty tz`: override the camera framing.

### Checking changes

Look at the result, not just the code: take screenshots at desktop (1440×900),
wide (1920×1080), laptop (1280×800) and phone (390×844) sizes, and keep the
scene light (roughly 85 draw calls and 15 MB of memory on desktop). After a
visual change to the scene, re-export `public/still-landscape.png` and
`public/still-portrait.png` from `?capture=1&u=0.5`, then rebuild.
