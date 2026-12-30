import { randomBytes, createHash } from 'node:crypto';
import { store } from '../lib/store.js';
import { codeIsRight, WRONG_CODE } from '../lib/code.js';
import { cleanName } from '../lib/names.js';
import { cleanContact } from '../lib/contact.js';
import { CLASSES } from '../lib/classes.js';
import { validAnswers, resultsFor } from '../lib/match.js';

const MAX_PEOPLE = 1000;
const hash = (t) => createHash('sha256').update(t).digest('hex');
const json = (body, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

// Save a finished quiz.
export async function POST(req) {
  let body;
  try { body = await req.json(); } catch { return json({ error: 'Bad request' }, 400); }
  if (!codeIsRight(body?.code)) return json({ error: WRONG_CODE, wrongCode: true }, 403);
  const { name, error } = cleanName(body?.first, body?.initial);
  if (error) return json({ error }, 400);
  if (!CLASSES.includes(body.room)) return json({ error: 'Pick your class.' }, 400);
  const contact = cleanContact(body.contact);
  if (contact.error) return json({ error: contact.error, field: 'contact' }, 400);
  if (!validAnswers(body.answers)) return json({ error: 'Some answers are missing. Go back and check them.' }, 400);
  // The browser makes the key, so a retry after a dropped connection can't add you twice.
  if (!/^[a-f0-9]{32}$/.test(body.key ?? '')) return json({ error: 'Bad request' }, 400);
  const key = hash(body.key), id = randomBytes(6).toString('hex');
  try {
    const { value: me, people } = await store.update((list) => {
      const found = list.find((p) => p.key === key);
      if (found) return found;
      if (list.length >= MAX_PEOPLE) return null;
      const person = { id, key, name, room: body.room, answers: body.answers, ...(contact.value ? { contact: contact.value } : {}) };
      list.push(person);
      return person;
    });
    if (!me) return json({ error: 'The quiz is full.' }, 403);
    return json(resultsFor(me, people));
  } catch (e) {
    console.error(e);
    return json({ error: 'Could not save your answers. Try again.' }, 503);
  }
}

// Take yourself off the site.
export async function DELETE(req) {
  const given = req.headers.get('x-key');
  if (!given) return json({ error: 'Bad request' }, 400);
  const key = hash(given);
  try {
    await store.update((list) => {
      const i = list.findIndex((p) => p.key === key);
      if (i >= 0) list.splice(i, 1);
    });
    return json({ ok: true });
  } catch (e) {
    console.error(e);
    return json({ error: 'Could not remove your answers. Try again.' }, 503);
  }
}
