# adamblank.io

The source for [adamblank.io](https://adamblank.io).

A pixel-art scene drawn live with three.js: a cosy cabin desk at night in front
of a big window onto snowy mountains, a lake town and a train crossing a stone
viaduct. The name and links sit on the night sky. The old CRT on the desk
shows a screensaver, and wakes up to a small terminal when you start typing.

It is built to be light and kind: browsers without good WebGL, data-saver mode
and anyone who prefers it get a still picture instead (there's a button for
it), and reduced-motion settings start it paused.

## Build

Needs Node.js 22 or later.

```sh
npm install
npm run build    # → dist/index.html, a single self-contained file
npm run dev      # dev server with live reload
```

`dist/index.html` has everything inlined, so you can open it straight from
disk. The still images it falls back to sit beside it in `dist/`.

## Deploy

Pushing to `main` runs `.github/workflows/deploy.yml`, which builds the site
and publishes `dist/` to GitHub Pages.
