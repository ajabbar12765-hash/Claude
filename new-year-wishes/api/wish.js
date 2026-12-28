import { update } from '../lib/store.js';
import { genesFrom } from '../public/genes.js';

const MAX_WISHES = 3000;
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
const fail = (status, error) => Response.json({ error }, { status });

export async function POST(request) {
  let body;
  try {
    const text = await request.text();
    if (text.length > 6000) return fail(413, 'That message is too long.');
    body = JSON.parse(text);
  } catch {
    return fail(400, 'That did not come through. Please try again.');
  }
  const name = tidy(body?.name).replace(/\s+/g, ' ');
  const message = tidy(body?.message);
  if (!name || name.length > 40) return fail(400, 'Add your name, up to 40 characters.');
  if (!message || message.length > 400) return fail(400, 'Write a wish, up to 400 characters.');

  const g = genesFrom(name, message);
  if (body.website) return Response.json({ id: 0, count: 1, g }); // honeypot: bots fill this in
  if (tooMany(request.headers.get('x-forwarded-for')?.split(',')[0] ?? 'local')) {
    return fail(429, 'That is a lot of wishes at once. Try again in ten minutes.');
  }

  try {
    const saved = await update((data) => {
      if (data.wishes.length >= MAX_WISHES) return null;
      const id = data.next++;
      data.wishes.push({ id, name, message, at: Date.now(), g });
      return { id, count: data.wishes.length, g };
    });
    return saved ? Response.json(saved, { status: 201 }) : fail(507, 'The sky is full. Amaar has more wishes than it can hold.');
  } catch (e) {
    console.error('wish', e);
    return fail(503, 'Your wish did not send. Your words are still here, so please try again.');
  }
}
