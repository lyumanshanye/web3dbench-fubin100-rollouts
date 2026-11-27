import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = path.dirname(fileURLToPath(import.meta.url));
const publicRoot = path.join(projectRoot, 'public');
const fixtureRoot = path.join(projectRoot, 'fixtures');
const port = Number(process.env.PORT) || 3000;
const host = process.env.HOST || '0.0.0.0';
const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.stl': 'model/stl'
};

async function serveFile(response, filePath) {
  try {
    const info = await stat(filePath);
    if (!info.isFile()) return false;
    const body = await readFile(filePath);
    response.writeHead(200, {
      'Content-Type': contentTypes[path.extname(filePath)] || 'application/octet-stream',
      'Content-Length': body.length,
      'Cache-Control': 'no-cache'
    });
    response.end(body);
    return true;
  } catch (error) {
    if (error.code === 'ENOENT') return false;
    throw error;
  }
}

const server = http.createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url, `http://${request.headers.host}`).pathname);
    const isFixture = pathname.startsWith('/web3dbench-fubin100-rollouts/creation-41fadbd92a82/site/fixtures/');
    const allowedRoot = isFixture ? fixtureRoot : publicRoot;
    const relativePath = isFixture
      ? pathname.slice('/web3dbench-fubin100-rollouts/creation-41fadbd92a82/site/fixtures/'.length)
      : pathname === '/' ? 'index.html' : pathname.slice(1);
    const filePath = path.resolve(allowedRoot, relativePath);
    if (!filePath.startsWith(allowedRoot + path.sep)) {
      response.writeHead(403).end('Forbidden');
      return;
    }
    if (await serveFile(response, filePath)) return;
    response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found');
  } catch (error) {
    console.error(error);
    response.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Server error');
  }
});

server.listen(port, host, () => {
  console.log(`Support legs viewer: http://${host}:${port}/`);
});
