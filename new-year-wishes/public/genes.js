// Turns a sender's name and words into firework "genes". Shared by the page and the API,
// so the firework a guest launches is exactly the one that flies at midnight.
// Saved wishes store indexes into SHAPES, COLOURS and SOUNDS: only ever add to the end of these lists.

export const SHAPES = ['peony', 'ring', 'star', 'willow', 'palm', 'saturn', 'spiral', 'heart', 'crescent', '2027'];

export const SOUNDS = ['boom', 'crackle', 'whistle', 'soft'];

export const COLOURS = [
  ['ruby', 350], ['coral', 14], ['amber', 34], ['gold', 46], ['lime', 88], ['emerald', 148],
  ['turquoise', 174], ['ice blue', 196], ['sapphire', 218], ['violet', 262], ['orchid', 292], ['rose', 328],
];

function hash(text) {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  h ^= h >>> 15;
  h = Math.imul(h, 2246822507);
  return (h ^ (h >>> 13)) >>> 0;
}

export function genesFrom(name, message) {
  const who = hash(name.trim().toLowerCase());
  const what = hash(message.trim().toLowerCase());
  const words = message.trim().split(/\s+/).length;
  const loving = /\blov(e|ed|ing|es)\b|\bheart|❤|💛|🧡|💙|💜|😍|🥰/iu.test(message);
  const crackle = message.includes('!') ? 1 : 0;
  const outer = who % COLOURS.length;
  // Always at least three steps around the wheel, so the two colours stay distinct.
  const inner = (outer + 3 + (Math.floor(who / 97) % 7)) % COLOURS.length;
  return {
    shape: loving ? 7 : what % 7,
    outer,
    inner,
    points: 5 + (words % 5),
    size: Math.min(3, Math.floor(message.length / 45)),
    crackle,
    sound: crackle, // boom, or crackle if it was sent with excitement
  };
}

/** Apply a guest's own choices. Anything missing or out of range keeps the surprise. */
export function withDesign(g, design) {
  const pick = (v, max, fallback) => (Number.isInteger(v) && v >= 0 && v < max ? v : fallback);
  const sound = pick(design?.sound, SOUNDS.length, g.sound);
  return {
    ...g,
    sound,
    crackle: sound === 1 ? 1 : 0, // the sparks snap when the sound does
    shape: pick(design?.shape, SHAPES.length, g.shape),
    outer: pick(design?.outer, COLOURS.length, g.outer),
    inner: pick(design?.inner, COLOURS.length, g.inner),
  };
}

export const hue = (i) => COLOURS[i][1];

const DOES = [
  'Opens into a round flower', 'Opens into two rings', 'Bursts into a star', 'Trickles down like a willow',
  'Throws out long palm leaves', 'Opens into a planet with a ring', 'Spins out into a spiral', 'Opens into a heart',
  'Opens into a moon and star', 'Spells out 2027',
];

/** What the guest will see it do, in a few words. */
export const does = (g) => `${DOES[g.shape]}${g.crackle ? ' and crackles' : ''}.`;

export function describe(g) {
  const a = COLOURS[g.outer][0];
  const article = /^[aeiou]/.test(a) ? 'An' : 'A';
  return `${article} ${a} ${SHAPES[g.shape]} with ${COLOURS[g.inner][0]} sparks${g.crackle ? ', and it crackles' : ''}`;
}
