import { QUESTIONS } from '../lib/questions.js';
import { average } from './facts.js';
import { groupScores, TRAITS } from './overview.js';

// What the averages were the last time this person looked at them.
export const snapshot = (d) => ({ count: d.count, counts: d.counts, room: d.room.counts });

const NAMES = { saturday: 'Saturday plans', talk: 'Talking to new people', menu: 'Ordering food abroad', power: 'Best superpower', subject: 'Fastest subject', plans: 'Planning a day out', music: 'First song', party: 'At a big party', coaster: 'Roller coasters', lunch: 'Someone eating alone', kind: 'Helping a friend', homework: 'Starting homework' };
const total = (c) => c.reduce((x, y) => x + y, 0);
const tops = (c) => c.flatMap((n, a) => (n === Math.max(...c) ? [a] : []));
const named = (q, t) => ({ text: t.length > 1 ? `${t.length}-way tie` : q.options[t[0]].trait, option: t.length > 1 ? null : t[0] });

// Every average that now reads differently on the page, biggest news first.
// `old` and `now` are positions from 0 to 1 for numbers, or the top answer for multiple choice.
export function changes(before, d) {
  const out = [];
  for (const [group, a, b] of [['Grade', before.counts, d.counts], [d.room.name, before.room, d.room.counts]]) {
    QUESTIONS.forEach((q, i) => {
      if (!total(a[i]) || !total(b[i])) return;
      const row = { id: `${group}-${q.id}`, group, name: NAMES[q.id] };
      if (q.type === 'scale') {
        const x = average(a[i]).toFixed(1), y = average(b[i]).toFixed(1);
        if (x !== y) out.push({ ...row, kind: 'number', from: x, to: y, old: (x - 1) / 4, now: (y - 1) / 4, unit: 'out of 5', size: Math.abs(y - x) / 4 });
      } else {
        const x = tops(a[i]), y = tops(b[i]);
        if (x.join() !== y.join()) out.push({ ...row, kind: 'top', from: named(q, x), to: named(q, y), size: x.length + y.length === 2 ? 2 : 1 });
      }
    });
    if (!total(a[0]) || !total(b[0])) continue;
    const x = groupScores(a).map(Math.round), y = groupScores(b).map(Math.round);
    TRAITS.forEach((t, k) => { if (x[k] !== y[k]) out.push({ id: `${group}-${t.id}`, group, name: t.name, kind: 'number', from: `${x[k]}`, to: `${y[k]}`, old: x[k] / 100, now: y[k] / 100, unit: 'out of 100', size: Math.abs(y[k] - x[k]) / 100 }); });
  }
  // Take turns between grade and class, so neither one hides the other.
  out.sort((p, q) => q.size - p.size);
  const [grade, own] = [true, false].map((g) => out.filter((c) => (c.group === 'Grade') === g));
  return Array.from({ length: Math.max(grade.length, own.length) }, (_, i) => [grade[i], own[i]]).flat().filter(Boolean);
}
export const averagesChanged = (n) => `${n} ${n === 1 ? 'average' : 'averages'} changed`;
