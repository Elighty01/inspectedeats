// A small web server that behaves like the real host. Used for previews and tests:
//   node tests/serve.mjs dist 8080 /inspectedeats/
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const TYPES = { html: 'text/html; charset=utf-8', css: 'text/css', js: 'text/javascript', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', xml: 'application/xml', txt: 'text/plain', csv: 'text/csv', woff2: 'font/woff2', webmanifest: 'application/manifest+json' };

export function serve(dir, port, base = '/') {
  const root = path.resolve(dir);
  const server = http.createServer((req, res) => {
    const { pathname } = new URL(req.url, 'http://x');
    const send = (code, file) => {
      res.writeHead(code, { 'Content-Type': TYPES[path.extname(file).slice(1)] || 'application/octet-stream' });
      fs.createReadStream(file).pipe(res);
    };
    if (pathname.startsWith(base)) {
      const f = path.join(root, decodeURIComponent(pathname.slice(base.length)));
      if (f.startsWith(root)) {
        if (fs.existsSync(f) && fs.statSync(f).isFile()) return send(200, f);
        if (fs.existsSync(path.join(f, 'index.html'))) {
          if (!pathname.endsWith('/')) { res.writeHead(301, { Location: `${pathname}/` }); return res.end(); }
          return send(200, path.join(f, 'index.html'));
        }
      }
    }
    return send(404, path.join(root, '404.html'));
  });
  return new Promise((ok) => server.listen(port, '127.0.0.1', () => ok(server)));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [, , dir = 'dist', port = '8080', base = '/'] = process.argv;
  await serve(dir, Number(port), base);
  console.log(`http://localhost:${port}${base}`);
}
