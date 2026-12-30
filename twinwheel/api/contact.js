import { createHash } from 'node:crypto';
import { store } from '../lib/store.js';
import { applyContact } from '../lib/contact.js';
import { isMatch, resultsFor } from '../lib/match.js';

const json = (body, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

// Add, change or remove your own contact, or say yes or stop to one other person.
export async function POST(req) {
  const given = req.headers.get('x-key'), body = await req.json().catch(() => null);
  if (!given || !body) return json({ error: 'Bad request' }, 400);
  const key = createHash('sha256').update(given).digest('hex');
  try {
    const { value, people } = await store.update((list) => {
      const i = list.findIndex((p) => p.key === key);
      if (i < 0) return { missing: true };
      const r = applyContact(list[i], list, body, (me, other) => isMatch(me, other, list));
      if (r.me) list[i] = r.me;
      return r;
    });
    if (value.missing) return json({ error: 'not-found' }, 404);
    if (value.error) return json({ error: value.error }, 400);
    return json(resultsFor(value.me, people, body.twin, body.classTwin));
  } catch (e) {
    console.error(e);
    return json({ error: 'Could not save that. Try again.' }, 503);
  }
}
