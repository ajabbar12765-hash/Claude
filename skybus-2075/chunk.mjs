// Render one piece of the film (frames a..b-1) to out/chunks/c_<a>.mp4, kept on disk so a stopped render loses only that piece.
// usage (from $LIB): node /path/skybus-2075/chunk.mjs <project> <a> <b> [fps]
import fs from 'fs'; import path from 'path'; import { spawn } from 'child_process';
const LIB = process.env.LIB || '/root/lemo-opuscar';
const { openDemo, closeServer } = await import(path.join(LIB, 'core/render/page.mjs'));
const [dir, A, B, F] = process.argv.slice(2); const a = +A, b = +B, FPS = +(F || 24);
const cd = path.join(dir, 'out', process.env.CHUNKDIR || 'chunks'); fs.mkdirSync(cd, { recursive: true });
const name = `c_${String(a).padStart(5, '0')}.mp4`, fin = path.join(cd, name), tmp = path.join(cd, '.tmp_' + name);
if (fs.existsSync(fin)) { console.log('exists', fin); process.exit(0); }
const { browser, page } = await openDemo(dir, { w: 1920, h: 1080, q: process.env.Q || '' });
const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
  '-c:v', 'libx264', '-preset', 'medium', '-crf', '14', '-pix_fmt', 'yuv420p', '-f', 'mp4', path.basename(tmp)], { cwd: cd, stdio: ['pipe', 'inherit', 'inherit'] });
const closed = new Promise(r => ff.on('close', r)); const t0 = Date.now();
for (let f = a; f < b; f++) {
  await page.evaluate(t => window.render(t), f / FPS);
  const buf = await page.screenshot({ type: 'jpeg', quality: 95 });
  if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
  if ((f - a) % 30 === 0) console.log(`${a}: ${f - a}/${b - a} ${((Date.now() - t0) / 1000).toFixed(0)}s`);
}
ff.stdin.end(); const code = await closed; await browser.close(); closeServer();
if (code !== 0) { console.error('ffmpeg failed', code); process.exit(1); }
fs.renameSync(tmp, fin); console.log('done', fin, ((Date.now() - t0) / 1000).toFixed(0) + 's');
