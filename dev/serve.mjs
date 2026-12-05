// Serves the extension page with a chrome.* mock: node dev/serve.mjs, then open http://localhost:5179/
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const ROOT = join(import.meta.dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json' };

createServer(async (req, res) => {
  let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (path === '/') path = '/newtab.html';
  if (path.startsWith('/_favicon')) path = '/icons/48.png';
  const file = normalize(join(ROOT, path));
  if (!file.startsWith(ROOT)) return res.writeHead(403).end();
  try {
    let body = await readFile(file);
    if (path === '/newtab.html') {
      body = body.toString().replace('<script type="module"', '<script src="/dev/chrome-mock.js"></script>\n  <script type="module"');
    }
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' }).end(body);
  } catch {
    res.writeHead(404).end('not found');
  }
}).listen(5179, () => console.log('http://localhost:5179/'));
