import test from 'node:test';
import assert from 'node:assert/strict';
import { applyContact, cleanContact } from '../lib/contact.js';
import { isMatch, resultsFor } from '../lib/match.js';

const P = (id, room, a, extra) => ({ id, key: `k${id}`, name: `${id} X.`, room, answers: Array(12).fill(a), ...extra });
const change = (list, id, body) => { const i = list.findIndex((p) => p.id === id), r = applyContact(list[i], list, body, (m, o) => isMatch(m, o, list)); if (r.me) list[i] = r.me; return r; };
const see = (list, id) => resultsFor(list.find((p) => p.id === id), list);

test('contacts are checked and tidied', () => {
  assert.equal(cleanContact('').value, null);
  assert.equal(cleanContact(' maya@example.com ').value, 'maya@example.com');
  assert.equal(cleanContact('+92 300 123-4567').value, '+923001234567');
  for (const bad of ['maya', '12345', 'a@b', 'javascript:alert(1)@x.com', '1234567890123456']) assert.ok(cleanContact(bad).error, bad);
});

test('a contact shows only after both say yes, and hides again', () => {
  const list = [P('a', '7K', 1, { contact: 'a@secret.com' }), P('b', '7K', 1, { contact: 'b@secret.com' }), P('c', '7K', 1, { contact: 'c@secret.com' })];
  const leaks = (id, other) => JSON.stringify(see(list, id)).includes(`${other}@secret.com`);
  assert.ok(!leaks('a', 'b') && !leaks('b', 'a'));
  change(list, 'a', { action: 'share', id: 'b' });
  assert.equal(see(list, 'a').links[0].state, 'asked'); assert.equal(see(list, 'b').links[0].state, 'invited');
  assert.ok(!leaks('a', 'b') && !leaks('b', 'a'), 'one yes shows nothing');
  change(list, 'b', { action: 'share', id: 'a' });
  assert.ok(leaks('a', 'b') && leaks('b', 'a'));
  assert.ok(!leaks('c', 'a') && !leaks('c', 'b') && !leaks('a', 'c'), 'nobody else sees it');
  change(list, 'a', { action: 'stop', id: 'b' });
  assert.ok(!leaks('a', 'b') && !leaks('b', 'a'));
  change(list, 'a', { action: 'set', contact: '' });
  assert.ok(!JSON.stringify(list[0]).includes('secret'));
});

test('you can only ask a match, but can answer anyone who asked you', () => {
  const near = P('n', '7K', 1, { contact: '5551234567' }), far = P('f', '7K', 0, { contact: '5551234568' }), me = P('m', '7K', 1, { contact: '5551234569' });
  const list = [me, near, far];
  assert.match(change(list, 'm', { action: 'share', id: 'f' }).error, /twin/);
  list[2] = { ...far, share: ['m'] };
  assert.ok(change(list, 'm', { action: 'share', id: 'f' }).me);
  assert.match(change([P('x', '7K', 1), near], 'x', { action: 'share', id: 'n' }).error, /first/);
});

test('saying no hides the request without telling them', () => {
  const list = [P('a', '7K', 1, { contact: '5551234567', share: ['b'] }), P('b', '7K', 1)];
  change(list, 'b', { action: 'stop', id: 'a' });
  assert.deepEqual(see(list, 'b').links, []); assert.equal(see(list, 'a').links[0].state, 'asked');
});

test('grades never mix, and people saved before grades existed are grade 7', () => {
  const list = [P('a', '7K', 1), P('b', '8K', 1), P('c', '7G', 0)], r = see(list, 'a');
  assert.equal(r.count, 2); assert.equal(r.all, 3); assert.equal(r.twin.id, 'c'); assert.equal(isMatch(list[0], list[1], list), false);
});

test('cancelling your own request does not block theirs', () => {
  const list = [P('a', '7K', 1, { contact: '5551234567' }), P('b', '7K', 1, { contact: '5551234568' })];
  change(list, 'a', { action: 'share', id: 'b' }); change(list, 'a', { action: 'stop', id: 'b' }); change(list, 'b', { action: 'share', id: 'a' });
  assert.equal(see(list, 'a').links[0].state, 'invited');
});
