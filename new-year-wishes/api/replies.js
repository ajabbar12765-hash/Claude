import { read } from '../lib/store.js';

const headers = { 'Cache-Control': 'private, no-store' };

// A guest proves a wish is theirs with the token they were given when they sent it.
export async function POST(request) {
  let tokens;
  try {
    ({ tokens } = await request.json());
  } catch { /* handled below */ }
  if (!Array.isArray(tokens)) return Response.json({ error: 'Bad request.' }, { status: 400, headers });
  const mine = new Set(tokens.slice(0, 50).filter((t) => typeof t === 'string' && t.length === 24));
  try {
    const { wishes } = mine.size ? await read() : { wishes: [] };
    const replies = wishes.filter((w) => w.reply && mine.has(w.token)).map((w) => ({ id: w.id, name: w.name, message: w.message, reply: w.reply }));
    return Response.json({ replies }, { headers });
  } catch (e) {
    console.error('replies', e);
    return Response.json({ error: 'unavailable' }, { status: 503, headers });
  }
}
