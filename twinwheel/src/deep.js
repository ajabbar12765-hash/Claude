import { QUESTIONS, traitOf } from '../lib/questions.js';
import { scores, TRAITS } from './overview.js';

// What each answer says about you, in the same order as the answers in lib/questions.js.
export const DEEP = {
  saturday: ['You recharge by moving. Sitting still all day sounds worse than being tired.', 'You like a challenge you can beat, and you’ll try again until you do.', 'You’d rather make something than buy it. An empty afternoon is a project waiting to happen.', 'For you it’s not about the plan. It’s about who’s there.'],
  talk: ['You watch first. By the time you speak, you’ve already worked out the room.', 'You’d pick one good chat over ten quick ones.', 'You need a few minutes. After that, people are surprised how much you say.', 'Silence doesn’t last long near you, and that helps everyone relax.', 'You don’t wait to be introduced. You make the first move, so others don’t have to.'],
  menu: ['You want the story, even if the food turns out terrible.', 'You know what makes you happy, and you don’t need to prove anything.', 'You like new things best when there’s something familiar next to them.', 'You’re happy to let someone who knows better decide. That takes trust.'],
  power: ['You want freedom. Being stuck in one place is the worst part of any day.', 'You’re curious about what happens when nobody knows you’re there.', 'You think about how things began, and how they could turn out.', 'You want to know what people really think. You notice when words and faces don’t match.'],
  subject: ['You like questions that have a real answer, and the moment it clicks.', 'You like stories and arguments, and finding the right word for things.', 'You’d rather show an idea than explain it.', 'You learn by doing. An hour in a chair is a long hour.'],
  plans: ['You decide on the way there. The best days weren’t planned.', 'You’re easy to be around, because changes don’t bother you.', 'You sort the time and place, then let the rest happen.', 'You’re probably the one who asks “so what time are we meeting?”', 'When you’re in charge, nobody gets lost and nobody is late.'],
  music: ['You like songs everyone can sing along to.', 'You listen for the beat and the words.', 'You like music with energy, turned up loud.', 'You don’t need to know every word to love a song.'],
  party: ['You’d rather have one real friend beside you than a room of new faces.', 'You don’t stay a stranger for long.', 'Loud rooms use up your energy, so you find your own space.', 'Someone has to dance first. You don’t mind if it’s you.'],
  coaster: ['You know your limits and you’re fine saying no. That’s its own kind of brave.', 'You’ll cheer for everyone from the ground, and look after the bags.', 'You’d do it once, mostly to say you did.', 'Your heart races, and you like it.', 'You’re already in the queue, and you’re not swapping seats.'],
  lunch: ['You make people feel seen, even with one word.', 'You turn strangers into part of the group. People remember that.', 'You notice, and you care. The first word is the hard part.', 'You get deep into your own thoughts. A lot goes on in there.'],
  kind: ['You finish what you started. Friends may need to tell you when it’s serious.', 'You’ll get there, once you’re done with what you’re doing.', 'You can tell a small problem from a big one, and you show up for the big ones.', 'People come to you because you listen.', 'You drop everything. Remember to save some of that care for yourself.'],
  homework: ['Small steps, no panic. You make hard things look easy.', 'A deadline wakes your brain up.', 'You like it done and gone, so the rest of the week is yours.', 'You work fast under pressure. It’s risky, but it’s your style.'],
};

// How your two strongest traits work together. + is the high end of a trait, - is the low end.
const MIX = {
  'outgoing+caring+': 'You bring people in, then you look after them. Groups work better with you there.', 'outgoing+caring-': 'You’re great company, and you keep your independence. You join in without needing to fit in.',
  'outgoing-caring+': 'You’re quiet, but you notice everything. Friends count on you even when you say little.', 'outgoing-caring-': 'You’re comfortable on your own path. You don’t need a crowd to have a good day.',
  'outgoing+organised+': 'You get people together and make the plan happen. That’s how leaders work.', 'outgoing+organised-': 'You turn an ordinary day into a story, usually without planning to.',
  'outgoing-organised+': 'You think before you speak and plan before you start. Your work speaks for you.', 'outgoing-organised-': 'You drift at your own speed, and ideas find you when nobody is rushing you.',
  'outgoing+adventurous+': 'New people, new places, new food. You say yes first and work it out later.', 'outgoing+adventurous-': 'You’re bold with people and careful with risks. You’ll talk to anyone, from solid ground.',
  'outgoing-adventurous+': 'Quiet on the outside, daring on the inside. You surprise people.', 'outgoing-adventurous-': 'You like calm, trusted things and trusted people. That makes you steady.',
  'caring+organised+': 'You remember birthdays, homework and who was upset yesterday. People can rely on you.', 'caring+organised-': 'Your plans fall apart the second a friend needs you, and you’re fine with that.',
  'caring-organised+': 'You know your goal and you go for it. You don’t get pulled off track.', 'caring-organised-': 'You go where the moment takes you, and you let others do the same.',
  'caring+adventurous+': 'You jump into things, and you make sure nobody gets left behind.', 'caring+adventurous-': 'You’re the safe place in your group. People feel calmer around you.',
  'caring-adventurous+': 'You’ll go alone if nobody else is brave enough.', 'caring-adventurous-': 'You know what works for you, and you don’t let anyone push you.',
  'organised+adventurous+': 'You plan the adventure, then you actually go. Most people only do half of that.', 'organised+adventurous-': 'You check twice and get it right the first time.',
  'organised-adventurous+': 'No plan, no fear. Life with you is never boring.', 'organised-adventurous-': 'You keep life simple and relaxed, with no big risks and no big schedule.',
};
export function mix(answers) {
  const v = scores(answers), [a, b] = v.map((x, k) => ({ k, far: Math.abs(x - 50) })).sort((p, q) => q.far - p.far);
  if (b.far < 5) return 'You sit near the middle on most things, so you can get along with almost anyone.';
  return MIX[[a.k, b.k].sort().map((k) => TRAITS[k].id + (v[k] > 50 ? '+' : '-')).join('')];
}
// The two answers behind each personality score.
export const because = (answers) => TRAITS.map((t) => QUESTIONS.flatMap((q, i) => (q.measures === t.id ? [traitOf(i, answers[i])] : [])));
export const MIXES = MIX;
