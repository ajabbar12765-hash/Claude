// First name + one initial. Full surnames are never accepted or stored.
const BLOCKED = /(fuck|shit|bitch|cunt|dick|cock|penis|vagina|pussy|nigg|fagg|slut|whore|rape|porn|nazi|hitler|asshole|bastard|wank|twat|boob)/i;

export function cleanName(first, initial) {
  const f = String(first ?? '').normalize('NFC').trim().replace(/\s+/g, ' ');
  const l = String(initial ?? '').normalize('NFC').trim();
  if (!/^[\p{L}\p{M}][\p{L}\p{M}'’ -]{0,19}$/u.test(f)) return { error: 'Type your first name using letters only.' };
  if (!/^\p{L}\p{M}*$/u.test(l)) return { error: 'Type just the first letter of your last name.' };
  if (BLOCKED.test(f.replace(/[^\p{L}]/gu, ''))) return { error: 'That name is not allowed. Use your real first name.' };
  return { name: `${f[0].toLocaleUpperCase()}${f.slice(1)} ${l.toLocaleUpperCase()}.` };
}
