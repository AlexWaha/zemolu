import { defineConfig, type Plugin } from 'vite';

// `npm run dev` serves the page as a normal localhost site. It has no host permissions, so fetching
// og:image and site icons from other origins goes through this endpoint of the dev server.
const devProxy = (): Plugin => ({
  name: 'zemolu-dev-proxy',
  apply: 'serve',
  configureServer(server) {
    server.middlewares.use('/__proxy', async (req, res) => {
      const url = new URL(req.url || '', 'http://localhost').searchParams.get('url') || '';
      if (!/^https?:\/\//.test(url)) {
        res.statusCode = 400;
        return res.end('http(s) url expected');
      }
      try {
        const r = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; ZemoluDev)' }, signal: AbortSignal.timeout(8000) });
        res.statusCode = r.status;
        res.setHeader('content-type', r.headers.get('content-type') || 'application/octet-stream');
        res.setHeader('x-final-url', r.url);
        res.end(Buffer.from(await r.arrayBuffer()));
      } catch (e) {
        res.statusCode = 502;
        res.end(String(e));
      }
    });
  },
});

// Chrome extension build: newtab page + module service worker, output in dist/ (load unpacked from there).
// public/ (manifest, icons) is copied as is.
export default defineConfig({
  plugins: [devProxy()],
  oxc: { jsx: { runtime: 'automatic', importSource: 'preact' } },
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
