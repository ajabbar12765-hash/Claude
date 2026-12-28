import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../lib/store.js';

test('three servers, 150 students at once, nobody lost', async () => {
  let data = { people: [], v: null }, writes = 0;
  const wait = () => new Promise((r) => setTimeout(r, 5 + Math.random() * 10));
  const driver = {
    async read() { await wait(); return { people: data.people, etag: data.v }; },
    async write(people, etag) { await wait(); if (etag !== data.v) return null; data = { people, v: (data.v || 0) + 1 }; writes++; return data.v; },
  };
  const servers = [1, 2, 3].map(() => createStore(driver));
  await Promise.all(Array.from({ length: 150 }, async (_, i) => {
    await new Promise((r) => setTimeout(r, Math.random() * 300));
    await servers[i % 3].update((l) => { l.push({ id: i }); });
  }));
  assert.equal(new Set(data.people.map((p) => p.id)).size, 150);
  assert.ok(writes < 100, `submissions share writes (${writes})`);
});
