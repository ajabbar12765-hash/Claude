import { randomBytes } from 'node:crypto';
import { dropPhoto, savePhoto, update } from '../lib/store.js';
import { genesFrom, withDesign } from '../public/genes.js';

const MAX_WISHES = 3000;
const MAX_PHOTOS = 1200;
const MAX_PHOTO_BYTES = 700_000;
const WINDOW = 10 * 60 * 1000;
const PER_WINDOW = 12;
const recent = new Map(); // best effort: per running instance

function tooMany(ip) {
  const now = Date.now();
  if (recent.size > 5000) recent.clear();
  const hits = (recent.get(ip) ?? []).filter((t) => now - t < WINDOW);
  hits.push(now);
  recent.set(ip, hits);
  return hits.length > PER_WINDOW;
}

// Strip control characters but keep line breaks and every script and emoji.
const tidy = (v) => (typeof v === 'string' ? v.replace(/[\u0000-\u0009\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, '').trim() : '');
const oneLine = (v) => tidy(v).replace(/\s+/g, ' ');
const fail = (status, error) => Response.json({ error }, { status });

export async function POST(request) {
  if (Number(request.headers.get('content-length') ?? 0) > MAX_PHOTO_BYTES + 20_000) return fail(413, 'That photo is too large. Try a smaller one.');
  let form;
  try {
    form = await request.formData();
  } catch {
    return fail(400, 'That did not come through. Please try again.');
  }
  const name = oneLine(form.get('name'));
  const message = tidy(form.get('message'));
  const prediction = tidy(form.get('prediction'));
  const song = oneLine(form.get('song'));
  if (!name || name.length > 40) return fail(400, 'Add your name, up to 40 characters.');
  if (!message || message.length > 400) return fail(400, 'Write a wish, up to 400 characters.');
  if (prediction.length > 240) return fail(400, 'Keep the prediction under 240 characters.');
  if (song.length > 200) return fail(400, 'Keep the song under 200 characters.');

  let design = null;
  try {
    design = JSON.parse(form.get('design') || 'null');
  } catch { /* fall back to the surprise firework */ }
  const g = withDesign(genesFrom(name, message), design);
  if (form.get('website')) return Response.json({ id: 0, count: 1, g, token: '' }); // honeypot: bots fill this in

  let photo = null;
  const file = form.get('photo');
  if (file && typeof file !== 'string' && file.size) {
    if (file.size > MAX_PHOTO_BYTES) return fail(413, 'That photo is too large. Try a smaller one.');
    photo = new Uint8Array(await file.arrayBuffer());
    if (photo[0] !== 0xff || photo[1] !== 0xd8 || photo[2] !== 0xff) return fail(415, 'That photo could not be read. Try a different one.');
  }
  if (tooMany(request.headers.get('x-forwarded-for')?.split(',')[0] ?? 'local')) {
    return fail(429, 'That is a lot of wishes at once. Try again in ten minutes.');
  }

  let key = null;
  try {
    if (photo) key = await savePhoto(photo);
    const token = randomBytes(18).toString('base64url'); // lets this guest, and only them, see a reply
    const saved = await update((data) => {
      if (data.wishes.length >= MAX_WISHES) return { full: 'The sky is full. Amaar has more wishes than it can hold.' };
      if (key && data.wishes.filter((w) => w.photo).length >= MAX_PHOTOS) return { full: 'There is no room for more photos. Remove it and send your wish without one.' };
      const id = data.next++;
      data.wishes.push({ id, name, message, at: Date.now(), g, token, ...(prediction && { prediction }), ...(song && { song }), ...(key && { photo: key }) });
      return { id, count: data.wishes.length, g, token };
    });
    if (!saved.full) return Response.json(saved, { status: 201 });
    if (key) await dropPhoto(key);
    return fail(507, saved.full);
  } catch (e) {
    console.error('wish', e);
    if (key) await dropPhoto(key);
    return fail(503, 'Your wish did not send. Your words are still here, so please try again.');
  }
}
