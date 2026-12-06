import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';

const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
};
const publicFile = /^(?:index\.html|assets\/[a-zA-Z0-9_.-]+\.(?:js|css))$/;
const host = '127.0.0.1';
const port = Number(process.env.PORT ?? 4173);

createServer(async (request, response) => {
  const { pathname } = new URL(request.url, `http://${host}`);
  const path = pathname === '/' ? 'index.html' : pathname.slice(1);
  if (!publicFile.test(path)) {
    response.writeHead(404).end('Not found');
    return;
  }
  try {
    const file = await readFile(new URL(`dist/${path}`, import.meta.url));
    response.writeHead(200, { 'Content-Type': contentTypes[extname(path)], 'Cache-Control': 'no-store' });
    response.end(file);
  } catch {
    response.writeHead(404).end('Build missing. Run npm ci and npm run build.');
  }
}).listen(port, host, () => console.log(`Riftline at http://${host}:${port}`));
