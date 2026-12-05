import { defineConfig } from 'vite';

// Chrome extension build: newtab page + module service worker, output in dist/ (load unpacked from there).
// public/ (manifest, icons) is copied as is.
export default defineConfig({
  build: {
    target: 'chrome120',
    modulePreload: false,
    rolldownOptions: {
      input: { newtab: 'newtab.html', background: 'src/background.ts' },
      output: {
        // manifest.json points at background.js, so it must keep a fixed name
        entryFileNames: (chunk) => (chunk.name === 'background' ? 'background.js' : 'assets/[name]-[hash].js'),
      },
    },
  },
});
