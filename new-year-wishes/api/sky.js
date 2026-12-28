import { read } from '../lib/store.js';
import { MIDNIGHT } from '../lib/midnight.js';

// Public view of the sky: a count before midnight, then the fireworks. Never names or messages.
export async function GET() {
  try {
    const { wishes } = await read();
    const now = Date.now();
    const open = now >= MIDNIGHT;
    const left = Math.ceil((MIDNIGHT - now) / 1000);
    const maxAge = open ? 20 : Math.max(1, Math.min(20, left));
    return Response.json(
      { midnight: MIDNIGHT, open, count: wishes.length, ...(open && { sky: wishes.map((w) => ({ id: w.id, g: w.g })) }) },
      { headers: { 'Cache-Control': `public, max-age=0, s-maxage=${maxAge}` } },
    );
  } catch (e) {
    console.error('sky', e);
    return Response.json({ error: 'unavailable' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
}
