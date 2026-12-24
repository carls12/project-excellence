// Kleiner lokaler Webserver, nur von diesem Computer erreichbar. Start: node server.mjs
import http from 'node:http'; import { readFile } from 'node:fs/promises'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.dirname(fileURLToPath(import.meta.url)), port = +process.env.PORT || 4173;
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const server = http.createServer(async (q, r) => {
  try {
    let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
    const f = path.join(root, p), type = types[path.extname(f)]; if (!f.startsWith(root + path.sep) || !type) throw 0;
    const b = await readFile(f); r.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' }); r.end(b);
  } catch { r.writeHead(404, { 'Content-Type': 'text/plain' }); r.end('Nicht gefunden'); }
});
server.on('error', e => { console.log(e.code === 'EADDRINUSE' ? 'Die App laeuft bereits.' : e.message); process.exit(e.code === 'EADDRINUSE' ? 0 : 1); });
server.listen(port, '127.0.0.1', () => console.log(`Project Excellence: http://localhost:${port}  (Fenster offen lassen, Ende mit Strg+C)`));
