import { QUESTIONS, optionCount } from './questions.js';
import { gradeOf } from './classes.js';
import { linksFor, linkStamp } from './contact.js';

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
  let best = null, ties = 0;
  for (const p of people) {
    if (p.id === me.id) continue;
    const common = inCommon(me.answers, p.answers), close = closeness(me.answers, p.answers);
    if (!best || common > best.common) { best = { p, common, close }; ties = 0; }
    else if (common === best.common) { ties++; if (close > best.close) best = { p, common, close }; }
  }
  if (!best) return null;
  const current = currentId && currentId !== me.id && people.find((p) => p.id === currentId);
  if (current && inCommon(me.answers, current.answers) === best.common) best.p = current;
  return { person: best.p, common: best.common, ties };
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

const showTwin = (t) => t && { id: t.person.id, name: t.person.name, room: t.person.room, answers: t.person.answers, common: t.common, ties: t.ties };

// Is this person one of my best matches, in my grade or in my class?
export function isMatch(me, other, everyone) {
  const near = (list) => { const best = findTwin(me, list); return !!best && list.includes(other) && inCommon(me.answers, other.answers) === best.common; };
  return near(everyone.filter((p) => gradeOf(p.room) === gradeOf(me.room))) || near(everyone.filter((p) => p.room === me.room));
}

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
  // Only the two twins' names, classes and answers ever leave the server, plus the name and class of
  // anyone you've swapped or asked to swap contacts with. See lib/contact.js for who sees a contact.
  return {
    count: total,
    all: everyone.length, stamp: linkStamp(everyone), // what /api/pulse is compared with
    me: { id: me.id, name: me.name, room: me.room, answers: me.answers, contact: me.contact || null },
    links: linksFor(me, everyone),
    counts,
    unique,
    twin: showTwin(twin),
    room: { name: me.room, count: classmates.length, counts: countAnswers(classmates), twin: showTwin(findTwin(me, classmates, currentClassId)) },
  };
}
