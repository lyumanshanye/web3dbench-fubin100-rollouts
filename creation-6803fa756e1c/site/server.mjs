import http from 'node:http';
import { readFile, realpath, stat } from 'node:fs/promises';
import { extname, isAbsolute, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const mounts = [
  { prefix: '/', dir: `${root}public` },
  { prefix: '/web3dbench-fubin100-rollouts/creation-6803fa756e1c/site/fixtures/', dir: `${root}fixtures` },
  { prefix: '/vendor/three/', dir: `${root}node_modules/three` }
];
const port = Number(process.env.PORT || 4173);
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.fbx': 'application/octet-stream',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.exr': 'image/x-exr',
  '.wasm': 'application/wasm'
};

async function resolveFile(pathname) {
  for (const { prefix, dir } of mounts) {
    if (!pathname.startsWith(prefix)) continue;
    const rel = pathname === '/' ? 'index.html' : pathname.slice(prefix.length);
    if (!rel || isAbsolute(rel)) continue;
    const base = await realpath(dir);
    let target;
    try {
      target = await realpath(`${base}/${rel}`);
    } catch {
      continue;
    }
    const fromBase = relative(base, target);
    if (fromBase.startsWith('..') || isAbsolute(fromBase)) continue;
    return target;
  }
  return null;
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    const pathname = decodeURIComponent(url.pathname);
    const file = await resolveFile(pathname);
    if (!file) {
      res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found');
      return;
    }
    const info = await stat(file);
    if (!info.isFile()) throw new Error('Not a file');
    res.writeHead(200, {
      'Content-Type': types[extname(file).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
      'Content-Length': info.size
    });
    res.end(await readFile(file));
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found');
  }
});

server.listen(port, '0.0.0.0', () => {
  console.log(`Drill press rig running at http://localhost:${port}`);
});
