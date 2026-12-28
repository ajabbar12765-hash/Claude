import { createHash, timingSafeEqual } from 'node:crypto';
import { read, update } from '../lib/store.js';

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
    return Response.json(await work(), { headers });
  } catch (e) {
    console.error('inbox', e);
    return Response.json({ error: 'The inbox could not load.' }, { status: 503, headers });
  }
}

export const GET = (request) => guarded(request, async () => ({ wishes: (await read()).wishes.toReversed() }));

export const DELETE = (request) =>
  guarded(request, async () => {
    const id = Number(new URL(request.url).searchParams.get('id'));
    await update((data) => {
      data.wishes = data.wishes.filter((w) => w.id !== id);
    });
    return { ok: true };
  });
