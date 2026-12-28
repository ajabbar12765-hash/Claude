import { QUESTIONS } from '../lib/questions.js';

const sum = (a) => a.reduce((x, y) => x + y, 0);
export const average = (counts) => counts.reduce((s, n, i) => s + n * (i + 1), 0) / sum(counts);
const pct = (n, of) => Math.round((n / of) * 100);

export function choiceVerdict(q, counts, mine, short) {
  const total = sum(counts), same = counts[mine] - 1, top = Math.max(...counts);
  if (same === 0) return 'Nobody else picked this. Just you.';
  const share = `${pct(counts[mine], total)}% of the grade`;
  if (counts[mine] === top) return counts.filter((n) => n === top).length > 1 ? `You’re with ${share}, tied for the most popular answer.` : `You’re with the crowd: ${share} picked this too.`;
  if (counts[mine] === Math.min(...counts)) return counts[mine] / total < 0.12 ? `Rare pick. Only ${share} is with you.` : `Least popular answer. Only ${share} is with you.`;
  if (short) return `You’re with ${share}.`;
  return `You’re with ${share}. Most popular was “${q.options[counts.indexOf(top)].label}”.`;
}
export function scaleVerdict(q, counts, mine) {
  const others = sum(counts) - 1, below = sum(counts.slice(0, mine)), above = sum(counts.slice(mine + 1));
  if (!below && !above) return 'Everybody gave the same answer as you.';
  return below >= above ? `You’re ${q.more} ${pct(below, others)}% of the grade.` : `You’re ${q.less} ${pct(above, others)}% of the grade.`;
}

export const uniqueRank = (moreThan) => (moreThan >= 100 ? 'You’re the most unique person in the grade.' : moreThan > 0 ? `You’re more unique than ${moreThan}% of the grade.` : 'Nobody in the grade fits in better than you.');

// One line about your own class, shown under every fact.
export function classLine(q, room, i) {
  const c = room.counts[i];
  if (room.count < 2) return `You’re the first from ${room.name} to answer.`;
  if (q.type === 'scale') return `${room.name} average: ${average(c).toFixed(1)} out of 5.`;
  const top = Math.max(...c), tops = q.options.filter((_, a) => c[a] === top);
  return tops.length > 1 ? `In ${room.name} it’s a ${tops.length}-way tie for first.` : `Top pick in ${room.name}: ${tops[0].label} (${pct(top, room.count)}%).`;
}

const FIRST = ['Silent', 'Calm', 'Low-key', 'Chatty', 'Loud'], SECOND = ['Captain', 'Inventor', 'Hero', 'Artist'];
const at = (id) => QUESTIONS.findIndex((q) => q.id === id);
export const nickname = (answers) => `The ${FIRST[answers[at('talk')]]} ${SECOND[answers[at('group')]]}`;
