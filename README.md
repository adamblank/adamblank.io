# adamblank.io

The source for [adamblank.io](https://adamblank.io): a cabin desk at night,
drawn live in pixel art with three.js.

![The night desk: a lamp-lit cabin desk with an old CRT, looking out of a big window at a snowy mountain, a train on a stone viaduct and a lake town](docs/night-desk.png)

## What's there

- **The view.** Snowy mountains, a lake town whose lights come and go, a train
  crossing a stone viaduct, mist drifting through the trees. Now and then
  something happens outside by itself.
- **The room.** A desk lamp, a steaming mug of coffee that slowly empties, a
  bookshelf, plants, a heater and a Rubik's Cube scrambled fresh on every visit.
- **Cabin OS.** The CRT on the desk runs a small operating system. Start typing
  (or press the terminal button) and it wakes up. `help` is a good first
  command; some commands change the scene outside the window, and not
  everything is listed. Have a look around.

It is built to be light and kind. Browsers without good WebGL, data-saver mode
and anyone who prefers it get a still picture instead (there's a button for
it), and reduced-motion settings start it paused.

## Build

Needs Node.js 22 or later.

```sh
npm install
npm run dev      # dev server with live reload
npm run build    # → dist/index.html, a single self-contained file
npm test         # Cabin OS tests
```

`dist/index.html` has three.js, the font and the icons inlined, so it also
works opened straight from disk. The still images it falls back to sit beside
it in `dist/`.

## How it's put together

- `src/index.html`: the name and links, styles, and the loader that shows the
  still first and starts the live scene only on capable browsers.
- `src/scene/`: the three.js scene. `outside/` holds the sky, mountains, lake,
  town and train; `room/` holds the furniture and desk things; `controls.js` is
  the set of effects the OS can trigger.
- `src/os/`: Cabin OS, a pure model with no DOM or three.js: the file system,
  shell, commands and programs. [Its README](src/os/README.md) is the contract
  between the OS, the CRT renderer and the scene.

Handy URL parameters: `?level=still` or `?level=live` force either mode, and
`?debug=1` exposes `window.sceneStats()`.

## Deploy

Pushing to `main` runs `.github/workflows/deploy.yml`, which builds the site
and publishes `dist/` to GitHub Pages.
