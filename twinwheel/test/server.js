// Runs the built site and the API on your own computer. Answers are saved in data.json.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
process.env.TWINWHEEL_FILE ||= './data.json';
process.env.GRADE_CODE ||= 'TEST';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const port = process.env.PORT || 4173;
http.createServer(async (req, res) => {
  const { pathname } = new URL(req.url, 'http://x');
  const api = pathname.match(/^\/api\/(join|results|pulse|code|contact)$/);
  if (api) {
    const mod = await import(`../api/${api[1]}.js`);
    if (!mod[req.method]) return res.writeHead(405).end();
    const chunks = []; for await (const c of req) chunks.push(c);
    const r = await mod[req.method](new Request(`http://localhost${req.url}`, { method: req.method, headers: req.headers, ...(chunks.length ? { body: Buffer.concat(chunks) } : {}) }));
    return res.writeHead(r.status, Object.fromEntries(r.headers)).end(await r.text());
  }
  const file = normalize(pathname === '/' ? '/index.html' : pathname);
  try { const b = await readFile(join('dist', file)); res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' }).end(b); }
  catch { res.writeHead(404).end('Not found'); }
}).listen(port, () => console.log(`http://localhost:${port}`));
