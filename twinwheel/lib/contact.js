// An email or phone number, so twins can get in touch. Always optional.
// Anyone who gets you as their grade or class twin sees it, and nobody else (see showTwin in match.js).
export const CONTACT_LABEL = 'Email or phone number your twins will see (you can skip this)';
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

// Add, change or (when empty) remove a person's own contact.
export function setContact(me, raw) {
  const c = cleanContact(raw);
  if (c.error) return { error: c.error };
  const { contact: _, ...rest } = me;
  return { me: { ...rest, ...(c.value ? { contact: c.value } : {}), rev: (me.rev || 0) + 1 } };
}
// Goes up whenever anybody changes their contact, so open results pages know to refresh.
export const contactStamp = (people) => people.reduce((n, p) => n + (p.rev || 0), 0);
