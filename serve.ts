// Tiny static file server for LOCKED AT MIDNIGHT (Node 22, standard library only).
// Usage: node serve.ts [port]   (default port 8080), then open http://localhost:<port>/

import { createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), 'game');
const port = Number(process.argv[2] ?? 8080);

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
};

function send(res: { writeHead: (code: number, headers?: Record<string, string>) => unknown; end: (body?: string) => unknown }, code: number, body: string): void {
  res.writeHead(code, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end(body);
}

const server = createServer((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8', Allow: 'GET, HEAD' });
    res.end('Method Not Allowed');
    return;
  }

  let pathname: string;
  try {
    pathname = decodeURIComponent(new URL(req.url ?? '/', 'http://localhost').pathname);
  } catch {
    send(res, 400, 'Bad Request');
    return;
  }

  if (pathname.includes('\0')) {
    send(res, 400, 'Bad Request');
    return;
  }

  const relative = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  const filePath = resolve(rootDir, relative);

  // Path traversal guard: the resolved target must stay inside game/.
  if (filePath !== rootDir && !filePath.startsWith(rootDir + sep)) {
    send(res, 403, 'Forbidden');
    return;
  }

  let stat;
  try {
    stat = statSync(filePath);
  } catch {
    send(res, 404, 'Not Found');
    return;
  }

  if (stat.isDirectory()) {
    send(res, 404, 'Not Found');
    return;
  }

  const type = MIME_TYPES[extname(filePath).toLowerCase()] ?? 'application/octet-stream';
  res.writeHead(200, {
    'Content-Type': type,
    'Content-Length': String(stat.size),
    'Cache-Control': 'no-cache',
  });

  if (req.method === 'HEAD') {
    res.end();
    return;
  }

  const stream = createReadStream(filePath);
  stream.on('error', () => {
    if (!res.headersSent) send(res, 500, 'Internal Server Error');
    else res.end();
  });
  stream.pipe(res);
});

server.listen(port, () => {
  console.log(`LOCKED AT MIDNIGHT is running at http://localhost:${port}/`);
});
