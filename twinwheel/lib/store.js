// Everyone's answers live in one private JSON file in Vercel Blob.
// Writes are conditional on the file's ETag and retried, so two students finishing at
// the same moment can't erase each other. Submissions that arrive together share a write.
import { readFile, writeFile } from 'node:fs/promises';

const DATA_FILE = 'grade7-v2.json';
const TEST_ENTRY = 'b82d16f0fe6c'; // left over from testing the live site; dropped at the next save
const FRESH_MS = 5000;
const GIVE_UP_MS = 40000;

// Once the file passes about 1 KB it can be served compressed, and its ETag then becomes
// "weak" (W/"..."), which never matches a conditional write. Always compare the strong form.
export const strongTag = (etag) => etag.replace(/^W\//, '');

const blobDriver = {
  async read() {
    const { get } = await import('@vercel/blob');
    const r = await get(DATA_FILE, { access: 'private', useCache: false, headers: { 'accept-encoding': 'identity' } });
    if (!r) return { people: [], etag: null };
    return { people: JSON.parse(await new Response(r.stream).text()).people.filter((p) => p.id !== TEST_ENTRY), etag: strongTag(r.blob.etag) };
  },
  // Returns the new etag, or null when somebody else wrote first.
  async write(people, etag) {
    const { put, BlobPreconditionFailedError } = await import('@vercel/blob');
    try {
      const r = await put(DATA_FILE, JSON.stringify({ people }), {
        access: 'private', contentType: 'application/json', addRandomSuffix: false,
        ...(etag ? { ifMatch: etag, allowOverwrite: true } : { allowOverwrite: false }),
      });
      return strongTag(r.etag);
    } catch (e) {
      if (e instanceof BlobPreconditionFailedError || (!etag && /already exists/i.test(e.message))) return null;
      throw e;
    }
  },
};

// For running on your own computer: TWINWHEEL_FILE=./data.json
export const fileDriver = (path) => {
  const load = async () => { try { return JSON.parse(await readFile(path, 'utf8')); } catch { return { people: [], v: 0 }; } };
  return {
    async read() { const d = await load(); return { people: d.people, etag: d.v || null }; },
    async write(people, etag) {
      const d = await load();
      if ((d.v || null) !== etag) return null;
      await writeFile(path, JSON.stringify({ people, v: d.v + 1 }));
      return d.v + 1;
    },
  };
};

export function createStore(driver) {
  let cache = null, queue = [], running = false;

  // `min`: the caller already knows this many people exist, so an older copy won't do.
  async function read({ fresh = false, min = 0 } = {}) {
    if (!fresh && cache && Date.now() - cache.at < FRESH_MS && cache.people.length >= min) return cache.people;
    const d = await driver.read();
    cache = { ...d, at: Date.now() };
    return d.people;
  }

  async function drain() {
    running = true;
    while (queue.length) {
      const batch = queue; queue = [];
      const started = Date.now();
      try {
        for (let attempt = 0; ; attempt++) {
          const { people, etag } = await driver.read();
          const next = people.map((p) => p);
          const out = batch.map((job) => job.change(next));
          const newTag = await driver.write(next, etag);
          if (newTag) {
            cache = { people: next, etag: newTag, at: Date.now() };
            batch.forEach((job, i) => job.resolve({ value: out[i], people: next }));
            break;
          }
          if (Date.now() - started > GIVE_UP_MS) throw new Error(`Storage is busy: ${attempt + 1} tries, tag ${etag}`);
          // Spread out more after each clash. Anyone who arrives meanwhile joins the next try.
          await new Promise((r) => setTimeout(r, 60 + Math.random() * Math.min(3000, 250 * 1.6 ** attempt)));
          batch.push(...queue.splice(0));
        }
      } catch (e) { batch.forEach((job) => job.reject(e)); }
    }
    running = false;
  }

  // `change` edits the array in place. It can run more than once, so keep it pure otherwise.
  const update = (change) => new Promise((resolve, reject) => {
    queue.push({ change, resolve, reject });
    if (!running) drain();
  });

  return { read, update };
}

export const store = createStore(process.env.TWINWHEEL_FILE ? fileDriver(process.env.TWINWHEEL_FILE) : blobDriver);
