import test from 'node:test';
import assert from 'node:assert/strict';
import { QUESTIONS, optionCount } from '../lib/questions.js';
import { countAnswers } from '../lib/match.js';
import { allScored, averageStudent, groupScores, nickname, overview, scores, TRAITS } from '../src/overview.js';

const pick = (best) => QUESTIONS.map((q) => (q.type === 'scale' ? (best ? 4 : 0) : q.measures ? q.options.findIndex((o) => o.score === (best ? 1 : 0)) : 1));
test('each trait is measured by two questions, and scores run 0 to 100', () => {
  assert.ok(allScored());
  for (const t of TRAITS) assert.equal(QUESTIONS.filter((q) => q.measures === t.id).length, 2);
  assert.deepEqual(scores(pick(true)), [100, 100, 100, 100]); assert.deepEqual(scores(pick(false)), [0, 0, 0, 0]);
});
test('overview and nickname always have wording', () => {
  for (let n = 0; n < 3000; n++) {
    const a = QUESTIONS.map((q) => Math.floor(Math.random() * optionCount(q)));
    assert.ok(overview(a).every(Boolean)); assert.match(nickname(a), /^The \w+ \w+$/);
  }
});
test('group scores equal the mean of everyone in it', () => {
  const people = Array.from({ length: 20 }, () => ({ answers: QUESTIONS.map((q) => Math.floor(Math.random() * optionCount(q))) }));
  groupScores(countAnswers(people)).forEach((v, k) => assert.ok(Math.abs(v - people.reduce((s, p) => s + scores(p.answers)[k], 0) / 20) < 1e-9));
});
test('average student is the class mode, or the rounded mean on scales', () => {
  const people = [0, 0, 3].map((v) => ({ answers: QUESTIONS.map(() => v) }));
  averageStudent({ counts: countAnswers(people) }).answers.forEach((a, i) => assert.equal(a, QUESTIONS[i].type === 'scale' ? 1 : 0));
});

test('recap lists exactly the averages that read differently', async () => {
  const { changes, snapshot } = await import('../src/changes.js');
  const person = (a) => ({ answers: QUESTIONS.map(() => a) });
  const data = (list) => ({ count: list.length, counts: countAnswers(list), room: { name: '7K', counts: countAnswers(list.slice(0, 2)) } });
  const before = data([person(0), person(0), person(1)]);
  assert.deepEqual(changes(snapshot(before), before), []);
  const items = changes(snapshot(before), data([person(0), person(0), person(1), person(3), person(3), person(3)]));
  assert.ok(items.every((c) => c.group === 'Grade'), 'class did not change');
  assert.equal(items.filter((c) => c.kind === 'top').length, QUESTIONS.filter((q) => q.type === 'choice').length);
  const talk = items.find((c) => c.id === 'Grade-talk');
  assert.deepEqual([talk.from, talk.to], ['1.3', '2.7']);
});

test('every answer goes deeper, and every mix of traits has words', async () => {
  const { DEEP, mix, because, MIXES } = await import('../src/deep.js');
  for (const q of QUESTIONS) { assert.equal(DEEP[q.id].length, optionCount(q), q.id); assert.equal(new Set(DEEP[q.id]).size, optionCount(q)); }
  assert.equal(Object.keys(MIXES).length, 24);
  for (let n = 0; n < 5000; n++) {
    const a = QUESTIONS.map((q) => Math.floor(Math.random() * optionCount(q)));
    assert.ok(mix(a), String(scores(a))); assert.ok(because(a).every((b) => b.length === 2));
  }
});
