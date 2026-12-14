// Builds the page into dist/index.html: one minified file with all the scene
// code and three.js inlined, so it runs anywhere, including opened straight
// from disk. The still images in public/ are copied next to it.
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig({
  root: 'src',
  publicDir: '../public',
  base: './',
  plugins: [viteSingleFile()],
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    // Inline the web font into the page; keep the stills as separate image files.
    assetsInlineLimit: file => file.endsWith('.woff2'),
  },
});
