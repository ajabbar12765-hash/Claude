import { createHash } from 'node:crypto';
import { store } from '../lib/store.js';
import { resultsFor } from '../lib/match.js';

const json = (body, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

// Your own results. Needs the secret key that only your browser has.
export async function GET(req) {
  const given = req.headers.get('x-key');
  if (!given) return json({ error: 'Bad request' }, 400);
  const key = createHash('sha256').update(given).digest('hex');
  const q = new URL(req.url, 'http://localhost').searchParams;
  try {
    const mine = (list) => list.find((p) => p.key === key);
    let people = await store.read({ min: Number(q.get('min')) || 0 });
    if (!mine(people)) people = await store.read({ fresh: true });
    const me = mine(people);
    if (!me) return json({ error: 'not-found' }, 404);
    return json(resultsFor(me, people, q.get('twin'), q.get('classTwin')));
  } catch (e) {
    console.error(e);
    return json({ error: 'Could not load results.' }, 503);
  }
}
