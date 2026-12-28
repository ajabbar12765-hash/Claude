// All wishes live in one private JSON file. Every write is conditional on the version
// that was read, so two people sending at the same second can't erase each other.
import { del, get, put } from '@vercel/blob';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';

const FILE = 'wishes.json';
const LOCAL = process.env.WISHES_LOCAL_FILE; // set by dev.js only
const empty = () => ({ next: 1, wishes: [] });

async function readRaw() {
  if (LOCAL) {
    try {
      return { data: JSON.parse(await readFile(LOCAL, 'utf8')), etag: null };
    } catch (e) {
      if (e.code === 'ENOENT') return { data: empty(), etag: null };
      throw e;
    }
  }
  const found = await get(FILE, { access: 'private', useCache: false });
  if (!found) return { data: empty(), etag: null };
  return { data: await new Response(found.stream).json(), etag: found.blob.etag };
}

export const read = async () => (await readRaw()).data;

export async function update(change) {
  for (let attempt = 0; ; attempt++) {
    const { data, etag } = await readRaw();
    const result = change(data);
    const body = JSON.stringify(data);
    if (LOCAL) {
      await writeFile(LOCAL, body);
      return result;
    }
    try {
      await put(FILE, body, {
        access: 'private',
        contentType: 'application/json',
        ...(etag ? { allowOverwrite: true, ifMatch: etag } : {}),
      });
      return result;
    } catch (e) {
      const conflict = e?.name === 'BlobPreconditionFailedError' || /precondition|already exists/i.test(e?.message ?? '');
      if (!conflict || attempt >= 9) throw e;
      await new Promise((r) => setTimeout(r, 60 + Math.random() * 200 * (attempt + 1)));
    }
  }
}

/* Photos sit beside the wishes as separate private files. */

export async function savePhoto(bytes) {
  const key = `photos/${randomUUID()}.jpg`;
  if (LOCAL) {
    await mkdir(`${LOCAL}.files/photos`, { recursive: true });
    await writeFile(`${LOCAL}.files/${key}`, bytes);
  } else {
    await put(key, Buffer.from(bytes), { access: 'private', contentType: 'image/jpeg' });
  }
  return key;
}

export async function readPhoto(key) {
  if (LOCAL) return readFile(`${LOCAL}.files/${key}`).catch(() => null);
  const found = await get(key, { access: 'private' });
  return found ? found.stream : null;
}

/** Losing track of a file is harmless, so a failed delete never blocks the caller. */
export async function dropPhoto(key) {
  try {
    await (LOCAL ? rm(`${LOCAL}.files/${key}`) : del(key));
  } catch (e) {
    console.error('photo not deleted', key, e);
  }
}
