// An email or phone number, so twins can get in touch. Always optional.
// It only ever leaves the server when BOTH people have said yes to each other (see linksFor).
export const CONTACT_HELP = 'Type a full email address or phone number, or leave it empty.';
export function cleanContact(raw) {
  const v = String(raw ?? '').trim();
  if (!v) return { value: null };
  if (/^[^\s@<>"',;:()]+@[^\s@<>"',;:()]+\.[A-Za-z]{2,}$/.test(v) && v.length <= 80) return { value: v };
  const digits = v.replace(/\D/g, '');
  if (/^\+?[\d\s().-]+$/.test(v) && digits.length >= 7 && digits.length <= 15) return { value: (v.startsWith('+') ? '+' : '') + digits };
  return { error: CONTACT_HELP };
}
export const contactHref = (v) => (v.includes('@') ? `mailto:${v}` : `tel:${v}`);

const yes = (a, b) => (a.share || []).includes(b.id);
// Everyone this person is linked to: people they asked, people who asked them, and finished swaps.
export function linksFor(me, people) {
  return people.flatMap((p) => {
    if (p.id === me.id) return [];
    const mine = yes(me, p), theirs = yes(p, me);
    const state = mine && theirs && me.contact && p.contact ? 'swapped' : mine ? 'asked' : theirs && !(me.no || []).includes(p.id) ? 'invited' : null;
    return state ? [{ id: p.id, name: p.name, room: p.room, state, ...(state === 'swapped' ? { contact: p.contact } : {}) }] : [];
  });
}
// A cheap number that changes whenever anybody asks, answers or stops sharing.
export const linkStamp = (people) => people.reduce((n, p) => n + (p.rev || 0), 0);

// The only changes allowed. `mayAsk(me, other)` says whether these two are a match.
export function applyContact(me, people, { action, contact, id }, mayAsk) {
  const share = me.share || [], no = me.no || [], rev = (me.rev || 0) + 1;
  if (action === 'set') {
    const c = cleanContact(contact);
    if (c.error) return { error: c.error };
    if (c.value) return { me: { ...me, contact: c.value, rev } };
    const { contact: _, ...rest } = me;
    return { me: { ...rest, share: [], rev } };
  }
  const other = people.find((p) => p.id === id && p.id !== me.id);
  if (!other) return { error: 'They’re not on Twinwheel anymore.' };
  // Turning someone down hides their request. Cancelling your own request leaves them free to ask you later.
  if (action === 'stop') return { me: { ...me, share: share.filter((x) => x !== id), no: yes(other, me) ? [...new Set([...no, id])] : no, rev } };
  if (action !== 'share') return { error: 'Bad request' };
  if (!me.contact) return { error: 'Add your email or phone number first.' };
  if (!yes(other, me) && !mayAsk(me, other)) return { error: 'You can only swap contacts with a twin.' };
  return { me: { ...me, share: [...new Set([...share, id])], no: no.filter((x) => x !== id), rev } };
}
