async function call(path, options) {
  let res;
  try { res = await fetch(path, options); } catch { throw new Error('You seem to be offline. Check your connection and try again.'); }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(body.error || 'Something went wrong. Try again.'), { status: res.status, wrongCode: body.wrongCode });
  return body;
}
export const join = (body) => call('/api/join', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
export const checkCode = (code) => call('/api/code', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code }) });
export const leave = (key) => call('/api/join', { method: 'DELETE', headers: { 'x-key': key } });
export const results = (key, twin, classTwin, min = 0) => call(`/api/results?min=${min}${twin ? `&twin=${twin}` : ''}${classTwin ? `&classTwin=${classTwin}` : ''}`, { headers: { 'x-key': key } });
export const contact = (key, body) => call('/api/contact', { method: 'POST', headers: { 'content-type': 'application/json', 'x-key': key }, body: JSON.stringify(body) });
export const pulse = () => call('/api/pulse');

const SAVE = 'twinwheel';
export const load = () => { try { return JSON.parse(localStorage.getItem(SAVE)) || {}; } catch { return {}; } };
export const save = (patch) => { try { localStorage.setItem(SAVE, JSON.stringify({ ...load(), ...patch })); } catch { /* private mode */ } };
export const forget = () => { try { localStorage.removeItem(SAVE); } catch { /* private mode */ } };
export const newKey = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
