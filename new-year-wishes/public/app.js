import { Sky } from './sky.js';
import { genesFrom, describe } from './genes.js';
import { TEMPLATES } from './templates.js';

const $ = (id) => document.getElementById(id);
const sky = new Sky($('sky'));
const form = $('form');
const message = $('message');
const nameBox = $('name');
const wide = () => innerWidth >= 900;
const store = {
  get: (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } },
};

let midnight = Date.parse('2027-01-01T00:00:00+05:00');
let drift = 0; // server clock minus this device's clock
let isOpen = false;
let wishes = [];
const now = () => Date.now() + drift;

/* ---------- Ready-made wishes ---------- */

const place = { heartfelt: 0, funny: 0, short: 0 };
let offered = '';
let own = '';
const mood = () => form.elements.mood.value;

function offer() {
  const current = message.value.trim();
  if (current && current !== offered) own = message.value;
  offered = TEMPLATES[mood()][place[mood()]];
  message.value = offered;
  $('restore').hidden = !own;
  clearError(message);
}
for (const radio of form.elements.mood) radio.addEventListener('change', offer);
$('another').addEventListener('click', () => {
  place[mood()] = (place[mood()] + 1) % TEMPLATES[mood()].length;
  offer();
});
$('restore').addEventListener('click', () => {
  message.value = own;
  own = '';
  $('restore').hidden = true;
  message.focus();
});
if (!message.value) offer();

/* ---------- Form ---------- */

const PROBLEMS = { message: 'Write a wish, or pick a ready-made one.', name: 'Add your name so Amaar knows who it is from.' };

function clearError(el) {
  el.setAttribute('aria-invalid', 'false');
  $(`${el.id}-error`).textContent = '';
}
function check(el) {
  if (el.value.trim()) return clearError(el), true;
  el.setAttribute('aria-invalid', 'true');
  $(`${el.id}-error`).textContent = PROBLEMS[el.id];
  return false;
}
for (const el of [message, nameBox]) {
  let touched = false;
  clearError(el);
  el.addEventListener('input', () => { touched = true; clearError(el); });
  el.addEventListener('blur', () => touched && check(el));
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  $('form-error').textContent = '';
  const bad = [message, nameBox].filter((el) => !check(el));
  if (bad.length) return bad[0].focus();

  const button = $('send');
  button.disabled = true;
  button.textContent = 'Lighting the fuse';
  try {
    const res = await fetch('/api/wish', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: nameBox.value, message: message.value, website: $('website').value }),
    });
    const reply = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(reply.error || 'Your wish did not send. Please try again.');
    store.set('mine', [...(store.get('mine') ?? []), reply.id]);
    wishes.push({ id: reply.id, g: reply.g });
    sent(reply);
  } catch (e) {
    $('form-error').textContent = e instanceof TypeError ? 'You seem to be offline. Your words are still here, so try again in a moment.' : e.message;
  } finally {
    button.disabled = false;
    button.textContent = 'Launch my wish';
  }
});

/* ---------- The guest's own firework ---------- */

let pending = 0;
const later = (fn, seconds) => { clearTimeout(pending); pending = setTimeout(fn, seconds * 1000); };

function fly(g) {
  sky.clear();
  sky.setFull(true);
  const mid = wide() ? 0.62 : 0.5;
  const side = wide() ? 0.17 : 0.28;
  sky.launch(g, { x: mid, y: 0.42, scale: 1.45, delay: 0.35 });
  sky.launch(g, { x: mid - side, y: 0.6, scale: 0.55, delay: 1.7 });
  sky.launch(g, { x: mid + side, y: 0.55, scale: 0.6, delay: 2 });
  sky.launch(g, { x: mid + side * 0.35, y: 0.2, scale: 0.7, delay: 2.4 });
}

function sent({ g, count }) {
  const title = isOpen ? 'Your wish is in the sky.' : 'That one was yours.';
  const local = new Intl.DateTimeFormat(undefined, { weekday: 'long', hour: 'numeric', minute: '2-digit' }).format(midnight);
  const abroad = new Date(midnight).getTimezoneOffset() !== -300;
  const company = count === 1 ? 'your firework is the first one sealed for midnight in Karachi' : `your firework is sealed with ${count - 1} other${count === 2 ? '' : 's'} until midnight in Karachi`;
  const text = isOpen
    ? `${describe(g)}. Amaar has your message.`
    : `${describe(g)}. Amaar has your message, and ${company}${abroad ? ` (${local} where you are)` : ''}. Come back then to see them all fly together.`;
  document.body.classList.add('flying');
  $('after').hidden = true;
  setCount(count);
  fly(g);
  later(() => panel(title, text, [
    ['Launch it again', () => { hidePanel(); fly(g); later(() => showPanel(), 4.6); }, true],
    ['Share this page', share],
    ['Send another wish', () => { nameBox.value = ''; own = ''; offered = message.value; $('another').click(); backToForm(); }],
  ]), sky.still.matches ? 0.8 : 4.6);
}

async function share(event) {
  const button = event.currentTarget;
  const data = { title: document.title, text: 'Send Amaar a New Year wish and watch it go up as a firework.', url: location.origin };
  try {
    if (navigator.share) return await navigator.share(data);
    await navigator.clipboard.writeText(data.url);
    button.textContent = 'Link copied';
  } catch (e) {
    if (e.name !== 'AbortError') button.textContent = location.host;
  }
}

/* ---------- Panel over the sky ---------- */

function showPanel() {
  $('after').hidden = false;
  document.body.classList.add('has-after');
  $('after').focus({ preventScroll: true });
}
function hidePanel() {
  $('after').hidden = true;
  document.body.classList.remove('has-after');
}
function panel(title, text, actions) {
  $('after-title').textContent = title;
  $('after-text').textContent = text;
  $('after-actions').replaceChildren(...actions.map(([label, onClick, main]) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    if (main) b.className = 'main';
    b.addEventListener('click', onClick);
    return b;
  }));
  showPanel();
}
function backToForm() {
  clearTimeout(pending);
  hidePanel();
  sky.clear();
  sky.setFull(false);
  document.body.classList.remove('flying');
  scrollTo(0, 0);
}

/* ---------- The midnight show ---------- */

let showTimers = [];

function endShow(done) {
  showTimers.forEach(clearTimeout);
  showTimers = [];
  $('skip').hidden = true;
  $('caption').textContent = '';
  done();
}

function playShow(list, done, { takeOver = true } = {}) {
  clearTimeout(pending);
  hidePanel();
  const mine = new Set(store.get('mine') ?? []);
  const demo = ['Karachi', 'Clifton', 'Saddar', 'Keamari', 'Lyari', 'Malir', 'Korangi', 'Nazimabad'].map((w, i) => ({ id: -i, g: genesFrom(w, `${w} ${i} wishes you a good year!`) }));
  const reel = list.length ? [...list] : demo;
  // Everyone flies once, then the last dozen return as a finale.
  const gap = Math.max(0.2, Math.min(1.1, 75 / reel.length));
  if (takeOver) {
    document.body.classList.add('flying');
    sky.setFull(true);
    $('skip').hidden = false;
    $('skip').onclick = () => endShow(done);
  }
  sky.clear();
  const left = wide() ? (takeOver ? 0.12 : 0.55) : 0.15;
  const right = wide() ? 0.9 : 0.85;
  const spot = (i) => ({ x: left + ((i * 0.618 + 0.4) % 1) * (right - left), y: 0.2 + ((i * 0.382 + 0.3) % 1) * 0.38 });
  reel.forEach(({ id, g }, i) => {
    showTimers.push(setTimeout(() => {
      const isMine = mine.has(id);
      sky.launch(g, { ...spot(i), scale: isMine ? 1.25 : 0.85 });
      if (isMine) {
        $('caption').textContent = 'This one is yours';
        showTimers.push(setTimeout(() => { $('caption').textContent = ''; }, 4000));
      }
    }, 600 + i * gap * 1000));
  });
  const end = 600 + reel.length * gap * 1000 + 900;
  for (let i = 0; i < 12; i++) {
    showTimers.push(setTimeout(() => sky.launch(reel[(reel.length * 3 - 1 - i) % reel.length].g, { ...spot(i + 3), scale: 1 }), end + i * 130));
  }
  showTimers.push(setTimeout(() => endShow(done), end + 7000));
}

function afterShow() {
  if (!document.body.classList.contains('flying')) return;
  const n = wishes.length;
  panel('Happy New Year from Amaar.', n ? `${n === 1 ? 'One wish' : `${n} wishes`} just lit up Karachi. There is still room for yours.` : 'The sky is still open. Send the first wish.', [
    ['Send a wish', backToForm, true],
    ['Watch again', () => playShow(wishes, afterShow)],
  ]);
}

function openSky(firstLoad) {
  isOpen = true;
  sky.fuses = 0;
  $('title').textContent = 'Happy New Year from Amaar Jabbar';
  document.title = 'Happy New Year from Amaar Jabbar';
  $('clock').textContent = '2027 is here.';
  $('clock-note').textContent = 'Late wishes still fly.';
  const busy = !firstLoad && form.contains(document.activeElement) && document.activeElement !== $('send');
  playShow(wishes, afterShow, { takeOver: !busy });
}

/* ---------- Clock and live count ---------- */

function setCount(n) {
  $('count').textContent = n ? `${n} ${n === 1 ? 'firework' : 'fireworks'} ${isOpen ? 'so far' : 'sealed for midnight'}.` : '';
  sky.fuses = isOpen ? 0 : n;
  if (sky.still.matches) sky.paint(0);
}

async function refresh() {
  try {
    const res = await fetch('/api/sky');
    if (!res.ok) return null;
    const data = await res.json();
    midnight = data.midnight;
    if (data.open) wishes = data.sky;
    const age = Number(res.headers.get('age') ?? 0) * 1000;
    const server = Date.parse(res.headers.get('date') ?? '');
    if (server && Math.abs(server + age - Date.now()) > 90_000) drift = server - Date.now();
    setCount(Math.max(data.count, 0));
    return data;
  } catch {
    return null;
  }
}

let opening = false;
async function tick() {
  if (isOpen) return;
  const left = Math.max(0, midnight - now());
  if (left > 0) {
    const s = Math.floor(left / 1000);
    const two = (v) => String(v).padStart(2, '0');
    const d = Math.floor(s / 86400);
    $('clock').textContent = `${d ? `${d}d ` : ''}${two(Math.floor(s / 3600) % 24)}h ${two(Math.floor(s / 60) % 60)}m ${two(s % 60)}s`;
    return;
  }
  if (opening) return;
  opening = true;
  $('clock').textContent = 'Midnight.';
  let data = null;
  for (let i = 0; i < 12 && !data?.open; i++) {
    if (i) await new Promise((r) => setTimeout(r, 1500));
    data = await refresh();
  }
  if (data?.open) openSky(false);
  else opening = false;
}

/* ---------- Start ---------- */

let rehearsal = null;
try {
  rehearsal = JSON.parse(sessionStorage.getItem('rehearsal'));
  sessionStorage.removeItem('rehearsal');
} catch { /* storage blocked */ }

if (rehearsal) {
  const again = () => panel('That was the rehearsal.', 'This is what everyone sees at midnight. Only you can run it early.', [
    ['Back to your wishes', () => { location.href = '/inbox'; }, true],
    ['Watch again', () => playShow(rehearsal, again)],
  ]);
  playShow(rehearsal, again);
} else {
  refresh().then((data) => {
    if (data?.open) return openSky(true);
    tick();
    setInterval(tick, 1000);
    setInterval(() => !document.hidden && !isOpen && refresh(), 60_000);
    // A small one far off, so the sky is alive before anyone types
    const distant = () => {
      if (!document.hidden && !isOpen && !document.body.classList.contains('flying') && !sky.still.matches) {
        const n = Math.floor(Math.random() * 9999);
        const g = { shape: n % 7, outer: n % 12, inner: (n + 4) % 12, points: 7, size: 0, crackle: 0 };
        sky.launch(g, { x: wide() ? 0.62 + Math.random() * 0.3 : 0.45 + Math.random() * 0.15, y: wide() ? 0.3 + Math.random() * 0.25 : 0.68, scale: wide() ? 0.6 : 0.3 });
      }
      setTimeout(distant, 6000 + Math.random() * 5000);
    };
    setTimeout(distant, 700);
  });
}
