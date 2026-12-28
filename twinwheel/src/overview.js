import { QUESTIONS, optionCount, traitOf } from '../lib/questions.js';
import { average } from './facts.js';

// Four traits, each scored 0 to 100 from two questions.
// `low` and `high` are the words used in nicknames; `say` runs from the lowest score to the highest.
export const TRAITS = [
  { id: 'outgoing', name: 'Outgoing', low: 'Quiet', high: 'Outgoing', say: [
    'You’re quiet around new people, and you like your own space.', 'You warm up slowly, then open up with people you trust.', 'You’re happy in a crowd, and happy on your own too.', 'You find it easy to talk to new people.', 'You talk to everyone, and make friends anywhere.'] },
  { id: 'caring', name: 'Caring', low: 'Independent', high: 'Caring', say: [
    'You do your own thing, and let others do theirs.', 'You help out when someone asks you.', 'You care about people, even if you don’t always show it.', 'You notice when someone needs a friend.', 'You drop everything when someone needs you.'] },
  { id: 'organised', name: 'Organised', low: 'Spontaneous', high: 'Organised', say: [
    'You live in the moment, and leave things to the last minute.', 'You keep things loose and see what happens.', 'You plan the big things and wing the rest.', 'You like having a plan and getting things done.', 'You plan ahead and get things done early.'] },
  { id: 'adventurous', name: 'Adventurous', low: 'Careful', high: 'Adventurous', say: [
    'You know what you like, and you stick with it.', 'You check things out before you try them.', 'You try new things when it feels right.', 'You love trying new things.', 'You say yes to almost anything new.'] },
];
const scoreOf = (q, a) => (q.type === 'scale' ? a / (q.traits.length - 1) : q.options[a].score);

// Works for one person (their answers) or a whole group (counts per option).
const scoresFrom = (valueOf) => TRAITS.map((t) => {
  const items = QUESTIONS.map((q, i) => ({ q, i })).filter(({ q }) => q.measures === t.id);
  return (items.reduce((s, { q, i }) => s + valueOf(q, i), 0) / items.length) * 100;
});
export const scores = (answers) => scoresFrom((q, i) => scoreOf(q, answers[i]));
export const groupScores = (counts) => scoresFrom((q, i) => {
  const c = counts[i];
  return c.reduce((s, n, a) => s + n * scoreOf(q, a), 0) / c.reduce((x, y) => x + y, 0);
});

export const overview = (answers) => scores(answers).map((v, k) => TRAITS[k].say[Math.min(4, Math.floor(v / 20))]);
export const sliders = (answers, room, counts) => {
  const you = scores(answers), cls = groupScores(room.counts), grade = groupScores(counts);
  return TRAITS.map((t, k) => ({ name: t.name, you: Math.round(you[k]), room: Math.round(cls[k]), grade: Math.round(grade[k]) }));
};

// Nickname = your strongest trait (furthest from the middle) + your Saturday.
const NOUNS = ['Athlete', 'Gamer', 'Maker', 'Friend'];
const title = (values, saturday) => {
  const far = values.map((v) => Math.abs(v - 50)), k = far.indexOf(Math.max(...far));
  return `The ${far[k] < 1 ? 'Balanced' : values[k] > 50 ? TRAITS[k].high : TRAITS[k].low} ${NOUNS[saturday]}`;
};
const at = Object.fromEntries(QUESTIONS.map((q, i) => [q.id, i]));
export const nickname = (answers) => title(scores(answers), answers[at.saturday]);

// The "average student": the most popular answer to each question, or the rounded average on the scales.
export function averageStudent(room) {
  const answers = room.counts.map((c, i) => (QUESTIONS[i].type === 'scale' ? Math.round(average(c)) - 1 : c.indexOf(Math.max(...c))));
  return { answers, title: `${title(groupScores(room.counts), answers[at.saturday])}s` };
}
export const averageLine = (answers) => ['saturday', 'music', 'subject', 'talk', 'kind', 'coaster'].map((id) => traitOf(at[id], answers[at[id]]));
export const allScored = () => QUESTIONS.every((q) => !q.measures || Array.from({ length: optionCount(q) }, (_, a) => scoreOf(q, a)).every((v) => v >= 0 && v <= 1));
