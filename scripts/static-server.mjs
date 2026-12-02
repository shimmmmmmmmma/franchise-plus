// Static preview server for the exported site: serves out/ under the
// NEXT_PUBLIC_BASE_PATH prefix and proxies /api/* to the local auth API.
// Used by the G5 real-browser gate. No dependencies beyond node:http.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'out');
const basePath = '/franchise-plus';
const port = Number(process.env.STATIC_PORT ?? 5180);
const apiHost = process.env.API_HOST ?? '127.0.0.1';
const apiPort = Number(process.env.API_PORT ?? 4020);

const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.txt': 'text/plain; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
};

function sendFile(res, absolute, status = 200) {
  const ext = path.extname(absolute).toLowerCase();
  res.writeHead(status, { 'content-type': mime[ext] ?? 'application/octet-stream' });
  fs.createReadStream(absolute).pipe(res);
}

function proxyApi(req, res) {
  const upstream = http.request(
    { host: apiHost, port: apiPort, path: req.url, method: req.method, headers: { ...req.headers, host: `${apiHost}:${apiPort}` } },
    (upstreamRes) => {
      res.writeHead(upstreamRes.statusCode ?? 502, upstreamRes.headers);
      upstreamRes.pipe(res);
    },
  );
  upstream.on('error', () => {
    res.writeHead(502, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ error: 'api_proxy_unavailable' }));
  });
  req.pipe(upstream);
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url ?? '/', `http://127.0.0.1:${port}`);
  if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
    proxyApi(req, res);
    return;
  }
  if (url.pathname === '/' || url.pathname === basePath) {
    res.writeHead(302, { location: `${basePath}/` });
    res.end();
    return;
  }
  if (!url.pathname.startsWith(`${basePath}/`)) {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('not found (missing basePath)');
    return;
  }
  let rel = decodeURIComponent(url.pathname.slice(basePath.length));
  if (rel.endsWith('/')) rel += 'index.html';
  const absolute = path.resolve(outDir, `.${rel}`);
  if (!absolute.startsWith(outDir)) {
    res.writeHead(403).end('forbidden');
    return;
  }
  if (fs.existsSync(absolute) && fs.statSync(absolute).isFile()) {
    sendFile(res, absolute);
    return;
  }
  if (fs.existsSync(`${absolute}.html`)) {
    sendFile(res, `${absolute}.html`);
    return;
  }
  const indexCandidate = path.join(absolute, 'index.html');
  if (fs.existsSync(indexCandidate)) {
    sendFile(res, indexCandidate);
    return;
  }
  const notFound = path.join(outDir, '404.html');
  if (fs.existsSync(notFound)) {
    sendFile(res, notFound, 404);
    return;
  }
  res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
  res.end('not found');
});

server.listen(port, '0.0.0.0', () => {
  console.log(`static-server: http://127.0.0.1:${port}${basePath}/ → ${outDir} (api → ${apiHost}:${apiPort})`);
});
