import { store } from '../lib/store.js';
import { contactStamp } from '../lib/contact.js';

// A tiny "has anyone new joined?" check. Cached at the edge, so a whole grade
// polling at once still costs about one storage read every 20 seconds.
export async function GET() {
  try {
    const people = await store.read();
    return Response.json({ count: people.length, stamp: contactStamp(people) }, { headers: { 'cache-control': 'public, max-age=0, s-maxage=20' } });
  } catch (e) {
    console.error(e);
    return Response.json({ error: 'unavailable' }, { status: 503, headers: { 'cache-control': 'no-store' } });
  }
}
