import { createHash, timingSafeEqual } from 'node:crypto';
import { dropPhoto, read, readPhoto, update } from '../lib/store.js';
import { PREDICTIONS_OPEN } from '../lib/midnight.js';

const digest = (s) => createHash('sha256').update(s).digest();
const headers = { 'Cache-Control': 'private, no-store' };

function allowed(request) {
  const secret = process.env.INBOX_PASSCODE;
  const given = (request.headers.get('authorization') ?? '').replace(/^Bearer /, '');
  return Boolean(secret) && timingSafeEqual(digest(given), digest(secret));
}

async function guarded(request, work) {
  if (!allowed(request)) return Response.json({ error: 'Wrong passcode.' }, { status: 401, headers });
  try {
    const result = await work();
    return result instanceof Response ? result : Response.json(result, { headers });
  } catch (e) {
    console.error('inbox', e);
    return Response.json({ error: 'The inbox could not load.' }, { status: 503, headers });
  }
}

const missing = () => Response.json({ error: 'That wish is gone.' }, { status: 404, headers });
const idFrom = (request, key = 'id') => Number(new URL(request.url).searchParams.get(key));

/** What the inbox may show. Predictions keep their secret until they open. */
function forOwner({ token, photo, prediction, ...w }) {
  const open = Date.now() >= PREDICTIONS_OPEN;
  return { ...w, hasPhoto: Boolean(photo), ...(prediction && (open ? { prediction } : { sealed: true })) };
}

export const GET = (request) =>
  guarded(request, async () => {
    const { wishes } = await read();
    const photoId = idFrom(request, 'photo');
    if (!photoId) return { opens: PREDICTIONS_OPEN, wishes: wishes.toReversed().map(forOwner) };
    const key = wishes.find((w) => w.id === photoId)?.photo;
    const photo = key && (await readPhoto(key));
    return photo ? new Response(photo, { headers: { ...headers, 'Content-Type': 'image/jpeg' } }) : missing();
  });

export const PATCH = (request) =>
  guarded(request, async () => {
    const { id, reply } = await request.json();
    if (typeof reply !== 'string' || reply.length > 400) return Response.json({ error: 'Keep the reply under 400 characters.' }, { status: 400, headers });
    const found = await update((data) => {
      const wish = data.wishes.find((w) => w.id === id);
      if (!wish) return false;
      wish.reply = reply.trim();
      return true;
    });
    return found ? { ok: true } : missing();
  });

export const DELETE = (request) =>
  guarded(request, async () => {
    const id = idFrom(request);
    const photo = await update((data) => {
      const key = data.wishes.find((w) => w.id === id)?.photo;
      data.wishes = data.wishes.filter((w) => w.id !== id);
      return key;
    });
    if (photo) await dropPhoto(photo);
    return { ok: true };
  });
