import { QUESTIONS, optionCount } from './questions.js';
import { gradeOf } from './classes.js';
import { contactStamp } from './contact.js';

export function validAnswers(a) {
  return Array.isArray(a) && a.length === QUESTIONS.length &&
    a.every((v, i) => Number.isInteger(v) && v >= 0 && v < optionCount(QUESTIONS[i]));
}

// How many answers are exactly the same.
export const inCommon = (a, b) => a.reduce((n, v, i) => n + (v === b[i] ? 1 : 0), 0);

// Tie-breaker only: how near two people are on the 1-to-5 questions.
export const closeness = (a, b) => QUESTIONS.reduce((s, q, i) =>
  q.type === 'scale' ? s + 1 - Math.abs(a[i] - b[i]) / (q.traits.length - 1) : s, 0);

// Best twin = most answers in common, then closest on the scales, then whoever joined first.
// `currentId` keeps your twin unless somebody has strictly MORE in common.
export function findTwin(me, people, currentId) {
  let common = -1, tied = [];
  for (const p of people) {
    if (p.id === me.id) continue;
    const n = inCommon(me.answers, p.answers);
    if (n > common) { common = n; tied = []; }
    if (n === common) tied.push({ p, close: closeness(me.answers, p.answers) });
  }
  if (!tied.length) return null;
  tied = tied.sort((a, b) => b.close - a.close).map((t) => t.p); // equal ones stay in joining order
  const person = tied.find((p) => p.id === currentId) || tied[0];
  const others = tied.filter((p) => p !== person);
  return { person, common, ties: others.length, others };
}

export const countAnswers = (people) => QUESTIONS.map((q, i) => {
  const counts = Array(optionCount(q)).fill(0);
  for (const p of people) counts[p.answers[i]]++;
  return counts;
});

// On an average question, what percentage of the OTHER people picked something different?
export function uniqueness(me, counts, total) {
  if (total < 2) return null;
  const others = total - 1;
  return me.answers.reduce((s, a, i) => s + (others - (counts[i][a] - 1)) / others, 0) / me.answers.length * 100;
}

// People who came just as close: only the answers they share with you, and never their contact.
const MAX_CLOSE = 8;
const showClose = (me, t) => (t.common ? t.others.slice(0, MAX_CLOSE) : []).map((p) => ({ id: p.id, name: p.name, room: p.room, same: me.answers.flatMap((a, i) => (a === p.answers[i] ? [i] : [])) }));
const showTwin = (me, t) => t && { id: t.person.id, name: t.person.name, room: t.person.room, answers: t.person.answers, contact: t.person.contact || null, common: t.common, ties: t.ties, close: showClose(me, t) };

export function resultsFor(me, everyone, currentId, currentClassId) {
  // Averages, uniqueness and twins all come from your own grade.
  const people = everyone.filter((p) => gradeOf(p.room) === gradeOf(me.room));
  const classmates = people.filter((p) => p.room === me.room);
  const counts = countAnswers(people), total = people.length;
  const mine = uniqueness(me, counts, total);
  const twin = findTwin(me, people, currentId);
  let unique = null;
  if (mine !== null) {
    const lower = people.filter((p) => p.id !== me.id && uniqueness(p, counts, total) < mine - 1e-9).length;
    unique = { score: Math.round(mine), moreThan: Math.floor((lower / (total - 1)) * 100) };
  }
  // Only the two twins' names, classes, answers and contacts ever leave the server, plus showClose above.
  return {
    count: total,
    all: everyone.length, stamp: contactStamp(everyone), // what /api/pulse is compared with
    me: { id: me.id, name: me.name, room: me.room, answers: me.answers, contact: me.contact || null },
    counts,
    unique,
    twin: showTwin(me, twin),
    room: { name: me.room, count: classmates.length, counts: countAnswers(classmates), twin: showTwin(me, findTwin(me, classmates, currentClassId)) },
  };
}
