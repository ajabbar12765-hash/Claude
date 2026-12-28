// Local preview: node dev.js. Stores wishes in a temp file; the inbox passcode is "dev".
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, extname, normalize } from 'node:path';

process.env.WISHES_LOCAL_FILE ??= join(tmpdir(), 'new-year-wishes.json');
process.env.INBOX_PASSCODE ??= 'dev';
const port = process.env.PORT ?? 4321;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };

createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${port}`);
  try {
    if (/^\/api\/(sky|wish|inbox|replies)$/.test(url.pathname)) {
      const handler = (await import(`.${url.pathname}.js`))[req.method];
      const chunks = [];
      for await (const c of req) chunks.push(c);
      const out = await handler(new Request(url, { method: req.method, headers: req.headers, body: chunks.length ? Buffer.concat(chunks) : undefined }));
      res.writeHead(out.status, Object.fromEntries(out.headers));
      return res.end(Buffer.from(await out.arrayBuffer()));
    }
    let path = normalize(url.pathname);
    if (path === '/') path = '/index.html';
    if (!extname(path)) path += '.html';
    const file = await readFile(join(import.meta.dirname, 'public', path));
    res.writeHead(200, { 'Content-Type': types[extname(path)] ?? 'application/octet-stream' });
    res.end(file);
  } catch {
    res.writeHead(404).end('Not found');
  }
}).listen(port, () => console.log(`http://localhost:${port}`));
