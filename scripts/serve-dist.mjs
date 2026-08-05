import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';

const root = resolve('dist');
const port = Number(process.argv[2] ?? process.env.PORT ?? 5175);

const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon'
};

function safePath(urlPath) {
  const pathname = decodeURIComponent(new URL(urlPath, 'http://localhost').pathname);
  const cleaned = normalize(pathname).replace(/^(\.\.[/\\])+/, '');
  return join(root, cleaned === '/' ? 'index.html' : cleaned);
}

createServer(async (request, response) => {
  const filePath = safePath(request.url ?? '/');
  const finalPath = filePath.startsWith(root) ? filePath : join(root, 'index.html');

  try {
    const data = await readFile(finalPath);
    response.writeHead(200, {
      'Content-Type': contentTypes[extname(finalPath)] ?? 'application/octet-stream'
    });
    response.end(data);
  } catch {
    const data = await readFile(join(root, 'index.html'));
    response.writeHead(200, { 'Content-Type': contentTypes['.html'] });
    response.end(data);
  }
}).listen(port, '0.0.0.0', () => {
  console.log(`Serving dist at http://localhost:${port}/`);
});
