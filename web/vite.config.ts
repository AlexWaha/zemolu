import { existsSync, readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

// The site shows the extension's version: read from the extension manifest next door,
// or from ZEMOLU_VERSION when the site is built outside the Zemolu repository.
const manifest = new URL('../app/public/manifest.json', import.meta.url);
const version = existsSync(manifest) ? JSON.parse(readFileSync(manifest, 'utf8')).version : process.env.ZEMOLU_VERSION;
if (!version) throw new Error('No version: run inside the Zemolu repo or set ZEMOLU_VERSION');

export default defineConfig(({ isSsrBuild }) => ({
  oxc: { jsx: { runtime: 'automatic', importSource: 'react' } },
  define: { __APP_VERSION__: JSON.stringify(version) },
  build: { copyPublicDir: !isSsrBuild },
}));
