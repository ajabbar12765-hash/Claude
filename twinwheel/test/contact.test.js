import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanContact, contactStamp, setContact } from '../lib/contact.js';
import { CLASSES, GRADES } from '../lib/classes.js';
import { resultsFor } from '../lib/match.js';

const P = (id, room, a, extra) => ({ id, key: `k${id}`, name: `${id} X.`, room, answers: Array(12).fill(a), ...extra });
const see = (list, id) => resultsFor(list.find((p) => p.id === id), list);

test('contacts are checked and tidied', () => {
  assert.equal(cleanContact('').value, null);
  assert.equal(cleanContact(' maya@example.com ').value, 'maya@example.com');
  assert.equal(cleanContact('+92 300 123-4567').value, '+923001234567');
  for (const bad of ['maya', '12345', 'a@b', 'javascript:alert(1)@x.com', '1234567890123456']) assert.ok(cleanContact(bad).error, bad);
});

test('only people who have you as a twin see your contact', () => {
  const list = [P('a', '7K', 1, { contact: 'a@secret.com' }), P('b', '7K', 1), P('c', '7G', 0, { contact: 'c@secret.com' }), P('d', '8K', 1, { contact: 'd@secret.com' })];
  assert.equal(see(list, 'b').twin.contact, 'a@secret.com');
  assert.equal(see(list, 'a').twin.contact, null);
  assert.ok(!/[cd]@secret/.test(JSON.stringify(see(list, 'b'))), 'not a twin, or another grade');
  assert.ok(!/[cd]@secret/.test(JSON.stringify(resultsFor(list[1], list, 'c', 'd'))), 'asking for someone else by id does not work');
});

test('a contact can be added, changed and removed', () => {
  let me = P('a', '7K', 1);
  me = setContact(me, '0300 1234567').me; assert.equal(me.contact, '03001234567');
  assert.ok(setContact(me, 'nope').error);
  me = setContact(me, '').me; assert.ok(!('contact' in me)); assert.equal(contactStamp([me]), 2);
});

test('grades never mix, and people saved before grades existed are grade 7', () => {
  const list = [P('a', '7K', 1), P('b', '8K', 1), P('c', '7G', 0)], r = see(list, 'a');
  assert.equal(r.count, 2); assert.equal(r.all, 3); assert.equal(r.twin.id, 'c');
});

test('grades 7, 8 and 9 can join, others cannot', () => {
  assert.deepEqual(GRADES, ['7', '8', '9']);
  assert.ok(CLASSES.includes('7K') && CLASSES.includes('9M') && !CLASSES.includes('6K'));
});
