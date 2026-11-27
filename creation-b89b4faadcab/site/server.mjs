import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(root, 'public');
const fixtureDir = path.join(root, 'fixtures');
const port = Number(process.env.PORT) || 4173;
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
};

http.createServer((req, res) => {
  const urlPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  const file = urlPath.startsWith('/web3dbench-fubin100-rollouts/creation-b89b4faadcab/site/fixtures/')
    ? path.join(fixtureDir, urlPath.slice('/web3dbench-fubin100-rollouts/creation-b89b4faadcab/site/fixtures/'.length))
    : path.join(publicDir, urlPath === '/' ? 'index.html' : urlPath.slice(1));
  if (!file.startsWith(publicDir + path.sep) && !file.startsWith(fixtureDir + path.sep)) {
    res.writeHead(403, { 'Content-Type': 'text/plain' }).end('Forbidden');
    return;
  }
  fs.readFile(file, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found');
      return;
    }
    res.writeHead(200, {
      'Content-Type': types[path.extname(file)] || 'application/octet-stream',
      'Cache-Control': 'no-store',
    });
    res.end(data);
  });
}).listen(port, '0.0.0.0', () => {
  console.log(`Serving http://localhost:${port}`);
});
