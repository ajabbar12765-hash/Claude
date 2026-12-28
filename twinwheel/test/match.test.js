import test from 'node:test';
import assert from 'node:assert/strict';
import { QUESTIONS, optionCount, traitOf } from '../lib/questions.js';
import { findTwin, inCommon, resultsFor, validAnswers } from '../lib/match.js';
import { codeIsRight } from '../lib/code.js';
import { cleanName } from '../lib/names.js';

const base = QUESTIONS.map(() => 0);
const differ = (n, by = 1) => base.map((v, i) => (i < n ? by : v));
const P = (id, answers, room = '7K') => ({ room, id, key: `k${id}`, name: `${id} X.`, answers });
const me = P('me', base);

test('every trait fits on the wheel', () => {
  QUESTIONS.forEach((q, i) => { for (let a = 0; a < optionCount(q); a++) assert.ok(traitOf(i, a).length <= 16, traitOf(i, a)); });
});
test('picks whoever has most in common', () => {
  const t = findTwin(me, [me, P('a', differ(6)), P('b', differ(2)), P('c', differ(4))]);
  assert.equal(t.person.id, 'b'); assert.equal(t.common, QUESTIONS.length - 2);
});
test('a newcomer replaces the twin only with MORE in common', () => {
  const old = P('old', differ(3));
  const tie = P('tie', base.map((v, i) => (i >= 9 ? 1 : v)));
  assert.equal(findTwin(me, [me, old, tie], 'old').person.id, 'old');
  assert.equal(findTwin(me, [me, old, tie, P('new', differ(2))], 'old').person.id, 'new');
});
test('a twin who left is replaced', () => assert.equal(findTwin(me, [me, P('a', differ(9))], 'gone').person.id, 'a'));
test('nobody else yet', () => { const r = resultsFor(me, [me]); assert.equal(r.twin, null); assert.equal(r.unique, null); });
test('uniqueness: clones 0, total opposite 100', () => {
  assert.equal(resultsFor(me, [me, P('a', base)]).unique.score, 0);
  const r = resultsFor(me, [me, P('a', differ(12)), P('b', differ(12))]);
  assert.equal(r.unique.score, 100); assert.equal(r.unique.moreThan, 100);
});
test('matches a brute-force search on a random grade', () => {
  const grade = Array.from({ length: 150 }, (_, n) => P(`p${n}`, QUESTIONS.map((q) => Math.floor(Math.random() * optionCount(q)))));
  for (const m of grade) assert.equal(findTwin(m, grade).common, Math.max(...grade.filter((p) => p !== m).map((p) => inCommon(m.answers, p.answers))));
});
test('results never leak keys or other names', () => {
  const s = JSON.stringify(resultsFor(me, [me, P('a', differ(1)), P('b', differ(5))]));
  assert.ok(!s.includes('"key"') && !s.includes('b X.'));
});
test('answers and names are checked', () => {
  assert.ok(validAnswers(base)); assert.ok(!validAnswers(base.slice(1))); assert.ok(!validAnswers(differ(1, 4))); assert.ok(!validAnswers(differ(1, '1')));
  assert.equal(cleanName(' maya ', 'r').name, 'Maya R.'); assert.equal(cleanName('José', 'é').name, 'José É.');
  for (const [f, l] of [['', 'r'], ['Maya', 'Robinson'], ['<b>', 'r'], ['Maya', '1'], ['a'.repeat(30), 'b']]) assert.ok(cleanName(f, l).error);
});
test('grade code', () => {
  assert.ok(codeIsRight(' spin-12 ', 'SPIN12')); assert.ok(!codeIsRight('SPIN13', 'SPIN12')); assert.ok(!codeIsRight(undefined, 'SPIN12'));
  assert.ok(!codeIsRight('', '')); assert.ok(!codeIsRight('', undefined));
});
test('class results only use your class', () => {
  const r = resultsFor(me, [me, P('far', differ(1), '7G'), P('near', differ(4)), P('nah', differ(7))]);
  assert.equal(r.twin.id, 'far'); assert.equal(r.room.twin.id, 'near'); assert.equal(r.room.count, 3);
  assert.ok(r.room.counts.every((c) => c.reduce((a, b) => a + b) === 3));
  assert.equal(resultsFor(me, [me, P('far', differ(1), '7G')]).room.twin, null);
});
