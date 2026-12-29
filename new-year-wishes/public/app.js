import { COLOURS, SHAPES, SOUNDS, describe, does, genesFrom, withDesign } from './genes.js';
import { drawBurst, makeBurst } from './sky.js';
import { GOAL } from './goal.js';
import { TEMPLATES } from './templates.js';
import { keepsake } from './keepsake.js';
import { shrink } from './photo.js';
import { Sound } from './sound.js';

const $ = (id) => document.getElementById(id);
const maker = $('maker');
const message = $('message');
const nameBox = $('name');
const still = matchMedia('(prefers-reduced-motion: reduce)');
const wide = () => innerWidth >= 900;
const store = {
  get: (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } },
};

let midnight = Date.parse('2027-01-01T00:00:00+05:00');
let drift = 0; // server clock minus this device's clock
let isOpen = false;
let sealed = 0;
let wishes = [];
const now = () => Date.now() + drift;

/* ---------- Scene, sound and views ---------- */

let scene = null;
const sound = new Sound(store.get('muted') === true, store.get('volume') ?? 80);

function fire(g, options) {
  scene?.launch(g, options);
  sound.firework(g, { ...options, noClimb: still.matches });
}

async function loadScene() {
  let canvas = $('scene');
  try {
    const { City } = await import('./city.js');
    scene = new City(canvas, now);
    $('look').hidden = false;
    canvas.addEventListener('pointermove', () => { if (canvas.classList.contains('held')) $('look').hidden = true; });
  } catch (e) {
    // No WebGL here, so use the drawn version of the skyline
    console.warn('3D city unavailable', e);
    const { Sky } = await import('./sky.js');
    const fresh = canvas.cloneNode();
    canvas.replaceWith(fresh);
    canvas = fresh;
    scene = new Sky(canvas);
  }
  if (scene.still.matches || !('onReady' in scene)) canvas.classList.add('on');
  else scene.onReady = () => canvas.classList.add('on');
  scene.setView(document.body.dataset.view === 'after' ? 'sky' : document.body.dataset.view);
  showCount();
}

/** hero, maker, sky (nothing on screen but the city) or after (the result panel) */
function show(view) {
  document.body.dataset.view = view;
  $('after').hidden = view !== 'after';
  scene?.setView(view === 'after' ? 'sky' : view);
}

const volume = $('volume');
function setSound(muted, level) {
  sound.set(muted, level);
  store.set('muted', sound.muted);
  store.set('volume', sound.volume);
  paintSound();
}
function paintSound() {
  $('mute').setAttribute('aria-pressed', String(sound.muted));
  $('mute').querySelector('span').textContent = sound.muted ? 'Sound off' : 'Sound on';
  volume.value = sound.muted ? 0 : sound.volume;
  volume.style.setProperty('--fill', `${volume.value}%`);
  volume.setAttribute('aria-valuetext', sound.muted ? 'Off' : `${volume.value}%`);
}
$('mute').addEventListener('click', () => setSound(!sound.muted));
// Dragging to nothing mutes, and keeps the last level for when the sound comes back
let settled = sound.volume;
volume.addEventListener('input', () => (volume.value > 0 ? setSound(false, Number(volume.value)) : setSound(true, settled)));
// A small burst on release, so the new level can be heard
volume.addEventListener('change', () => {
  if (sound.muted) return;
  settled = sound.volume;
  sound.ctx?.resume().then(() => sound.firework({ points: 7, sound: 0 }, { scale: 0.9, noClimb: true }));
});
paintSound();
for (const type of ['pointerup', 'keydown']) addEventListener(type, () => sound.wake(), { passive: true });

/* ---------- Step 1: words ---------- */

const place = Object.fromEntries(Object.keys(TEMPLATES).map((k) => [k, 0]));
let offered = '';
let own = '';
const mood = () => maker.elements.mood.value;

/** Fill the box with a ready-made wish. Only ever called when the guest taps for one. */
function offer(step = 0) {
  const list = TEMPLATES[mood()];
  place[mood()] = (place[mood()] + step + list.length) % list.length;
  if (message.value.trim() && message.value !== offered) own = message.value;
  offered = list[place[mood()]];
  message.value = offered;
  $('which').textContent = `${place[mood()] + 1} of ${list.length}`;
  $('restore').hidden = !own;
  $('flip').hidden = $('tweak').hidden = false;
  clearError(message);
}
// Click, not change, so tapping the chosen style again brings its wish back
for (const radio of maker.elements.mood) radio.addEventListener('click', () => offer());

function blankWish() {
  for (const radio of maker.elements.mood) radio.checked = false;
  $('flip').hidden = $('tweak').hidden = $('restore').hidden = true;
  message.value = offered = own = '';
  clearError(message);
}
$('prev').addEventListener('click', () => offer(-1));
$('next').addEventListener('click', () => offer(1));
$('restore').addEventListener('click', () => {
  message.value = own;
  own = '';
  $('restore').hidden = true;
  message.focus();
});

const PROBLEMS = { message: 'Write a wish, or tap a style for a ready-made one.', name: 'Add your name so Amaar knows who it is from.' };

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

/* ---------- Step 2: extras ---------- */

let photo = null;
let photoJob = 0;

function setPhoto(blob) {
  if ($('photo-view').src) URL.revokeObjectURL($('photo-view').src);
  photo = blob;
  $('photo-view').hidden = $('photo-drop').hidden = !blob;
  $('photo-pick').textContent = blob ? 'Choose another' : 'Choose a photo';
  if (blob) $('photo-view').src = URL.createObjectURL(blob);
  else $('photo-view').removeAttribute('src');
}
$('photo').addEventListener('change', async () => {
  const file = $('photo').files[0];
  if (!file) return;
  const job = ++photoJob;
  $('photo-error').textContent = '';
  $('photo-pick').textContent = 'Preparing photo';
  try {
    const small = await shrink(file);
    if (job === photoJob) setPhoto(small);
  } catch {
    if (job !== photoJob) return;
    setPhoto(null);
    $('photo-error').textContent = 'That photo could not be opened. Try a JPG or PNG.';
  }
  $('photo').value = '';
});
$('photo-drop').addEventListener('click', () => {
  photoJob++;
  setPhoto(null);
  $('photo').focus();
});

/* ---------- Step 3: the firework ---------- */

let design = {}; // only what the guest has changed
const surprise = () => genesFrom(nameBox.value, message.value);
const current = () => withDesign(surprise(), design);
const title = (s) => s[0].toUpperCase() + s.slice(1);

function choice(group, key, index, label, picture) {
  const input = document.createElement('input');
  Object.assign(input, { type: 'radio', name: key, id: `${key}-${index}`, value: index, className: 'visually-hidden' });
  const tag = document.createElement('label');
  tag.htmlFor = input.id;
  tag.append(picture, label);
  input.addEventListener('change', () => {
    design[key] = index;
    paintDesign();
    preview();
  });
  group.append(input, tag);
}
SHAPES.forEach((s, i) => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 104;
  choice($('shapes'), 'shape', i, title(s), canvas);
});
for (const key of ['outer', 'inner']) {
  COLOURS.forEach(([name, h], i) => {
    const dot = document.createElement('i');
    dot.style.background = `hsl(${h} 92% 62%)`;
    const text = document.createElement('span');
    text.className = 'visually-hidden';
    text.textContent = title(name);
    choice($(key), key, i, text, dot);
  });
}
SOUNDS.forEach((s, i) => choice($('sounds'), 'sound', i, title(s), ''));

function paintDesign() {
  const g = current();
  $('about').textContent = isOpen ? does(g) : `${does(g)} Flies now, and again at midnight on New Year.`;
  $('surprise').hidden = !Object.keys(design).length;
  for (const key of ['shape', 'outer', 'inner', 'sound']) $(`${key}-${g[key]}`).checked = true;
  $('shapes').querySelectorAll('canvas').forEach((canvas, i) => {
    const c = canvas.getContext('2d');
    c.clearRect(0, 0, 104, 104);
    drawBurst(c, makeBurst({ ...g, shape: i, crackle: 0 }, 52, 50, SHAPES[i] === '2027' ? 32 : 38), 0.8);
  });
}
$('surprise').addEventListener('click', () => {
  design = {};
  paintDesign();
  preview();
  $(`shape-${current().shape}`).focus();
});

let previewTimer = 0;
function preview() {
  clearTimeout(previewTimer);
  previewTimer = setTimeout(() => {
    if (document.body.dataset.view !== 'maker' || step !== 3) return;
    if (still.matches) scene?.clear();
    fire(current(), wide() ? { x: 0.67, y: 0.42, scale: 0.95 } : { x: 0.5, y: 0.52, scale: 0.42 });
  }, 350);
}

/* ---------- Moving between steps ---------- */

let step = 1;

function goTo(n, focus = true) {
  step = n;
  for (const s of maker.querySelectorAll('[data-step]')) {
    s.hidden = Number(s.dataset.step) !== n;
    if (!s.hidden) $('step-title').textContent = s.dataset.title;
  }
  $('step-count').textContent = `${n} of 3`;
  $('back').hidden = n === 1;
  $('send').textContent = n === 3 ? 'Launch my wish' : 'Next';
  $('form-error').textContent = '';
  maker.querySelector('.body').scrollTop = 0;
  if (n === 3) {
    paintDesign();
    preview();
  }
  if (focus) $('step-title').focus({ preventScroll: true });
}
function openMaker() {
  clearTimeout(pending);
  scene?.clear();
  show('maker');
  goTo(1);
}
function toHero() {
  clearTimeout(pending);
  scene?.clear();
  show('hero');
  $('start').focus({ preventScroll: true });
}
$('start').addEventListener('click', openMaker);
$('close').addEventListener('click', toHero);
$('back').addEventListener('click', () => goTo(step - 1));
maker.addEventListener('keydown', (e) => e.key === 'Escape' && toHero());

maker.addEventListener('submit', async (event) => {
  event.preventDefault();
  const bad = [message, nameBox].filter((el) => !check(el));
  if (bad.length) {
    if (step !== 1) goTo(1, false);
    return bad[0].focus();
  }
  if (step < 3) return goTo(step + 1);

  const button = $('send');
  if (button.disabled) return;
  button.disabled = $('back').disabled = true;
  button.textContent = 'Lighting the fuse';
  $('form-error').textContent = '';
  const data = new FormData();
  for (const id of ['name', 'message', 'prediction']) data.set(id, $(id).value);
  data.set('design', JSON.stringify(design));
  if (photo) data.set('photo', photo, 'photo.jpg');
  try {
    const res = await fetch('/api/wish', { method: 'POST', body: data });
    const reply = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(reply.error || 'Your wish did not send. Please try again.');
    store.set('mine', [...mine(), { id: reply.id, token: reply.token }]);
    wishes.push({ id: reply.id, g: reply.g });
    sent(reply);
  } catch (e) {
    $('form-error').textContent = e instanceof TypeError ? 'You seem to be offline. Everything you wrote is still here, so try again in a moment.' : e.message;
  } finally {
    button.disabled = $('back').disabled = false;
    button.textContent = step === 3 ? 'Launch my wish' : 'Next';
  }
});
const mine = () => (store.get('mine') ?? []).filter((m) => m?.id);

/* ---------- The guest's own firework ---------- */

let pending = 0;
const later = (fn, seconds) => { clearTimeout(pending); pending = setTimeout(fn, seconds * 1000); };

function fly(g) {
  scene?.clear();
  show('sky');
  const side = wide() ? 0.24 : 0.27;
  fire(g, { x: 0.5, y: 0.44, scale: 1.25, delay: 0.7 });
  fire(g, { x: 0.5 - side, y: 0.6, scale: 0.55, delay: 2.1 });
  fire(g, { x: 0.5 + side, y: 0.55, scale: 0.6, delay: 2.4 });
  fire(g, { x: 0.5 + side * 1.1, y: 0.2, scale: 0.55, delay: 2.8 });
}

function sent({ g, count }) {
  const local = new Intl.DateTimeFormat(undefined, { weekday: 'long', hour: 'numeric', minute: '2-digit' }).format(midnight);
  const abroad = new Date(midnight).getTimezoneOffset() !== -300;
  const tally = count > GOAL ? `${count} wishes, past the goal of ${GOAL}` : count === GOAL ? `${GOAL}, the goal` : `${count} of ${GOAL} wishes`;
  const text = isOpen
    ? `${describe(g)}. Amaar has your message.`
    : `${describe(g)}. Amaar has your message, and that makes ${tally}. Come back at midnight in Karachi${abroad ? ` (${local} where you are)` : ''} to see them all fly together.`;
  sealed = count;
  showCount();
  fly(g);
  const result = () => panel('That one was yours.', text, [
    ['Save a picture', (e) => savePicture(e.currentTarget, g), true],
    ['Launch it again', () => { fly(g); later(result, still.matches ? 0.8 : 5); }],
    ['Share this page', share],
    ['Another wish', () => {
      nameBox.value = $('prediction').value = '';
      blankWish();
      design = {};
      setPhoto(null);
      openMaker();
    }],
  ]);
  later(result, still.matches ? 0.8 : 5);
}

async function savePicture(button, g) {
  const label = button.textContent;
  button.disabled = true;
  button.textContent = 'Developing';
  try {
    const file = new File([await keepsake(scene, g)], 'my-firework-for-amaar.jpg', { type: 'image/jpeg' });
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file] });
    } else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(file);
      a.download = file.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
    }
    button.textContent = label;
  } catch (e) {
    button.textContent = e.name === 'AbortError' ? label : 'Could not save';
  }
  button.disabled = false;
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

function panel(heading, text, actions) {
  $('after-title').textContent = heading;
  $('after-text').textContent = text;
  $('after-actions').replaceChildren(...actions.map(([label, onClick, main]) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.className = main ? 'main' : 'quiet';
    b.addEventListener('click', onClick);
    return b;
  }));
  show('after');
  $('after').focus({ preventScroll: true });
}

/* ---------- Replies from Amaar ---------- */

async function checkReplies() {
  const tokens = mine().map((m) => m.token).filter(Boolean);
  if (!tokens.length) return;
  try {
    const res = await fetch('/api/replies', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tokens: tokens.slice(-50) }) });
    const { replies = [] } = res.ok ? await res.json() : {};
    $('replied').hidden = !replies.length;
    $('reply-list').replaceChildren(...replies.reverse().map((r) => {
      const box = document.createElement('div');
      box.className = 'exchange';
      const quote = document.createElement('blockquote');
      quote.textContent = `You wrote: ${r.message}`;
      const answer = document.createElement('p');
      answer.textContent = r.reply;
      box.append(quote, answer);
      return box;
    }));
  } catch { /* offline: try again next visit */ }
}
$('replied').addEventListener('click', () => $('reply').showModal());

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
  const own = new Set(mine().map((m) => m.id));
  const demo = ['Karachi', 'Clifton', 'Saddar', 'Keamari', 'Lyari', 'Malir', 'Korangi', 'Nazimabad'].map((w, i) => ({ id: -i, g: genesFrom(w, `${w} ${i} wishes you a good year!`) }));
  const reel = list.length ? [...list] : demo;
  // Everyone flies once, then the last dozen return as a finale.
  const gap = Math.max(0.2, Math.min(1.1, 75 / reel.length));
  scene?.clear();
  if (takeOver) {
    show('sky');
    $('skip').hidden = false;
    $('skip').onclick = () => endShow(done);
  }
  const left = wide() ? (takeOver ? 0.12 : 0.45) : 0.18;
  const right = wide() ? 0.88 : 0.82;
  const size = takeOver || wide() ? 1 : 0.45;
  const spot = (i) => ({ x: left + ((i * 0.618 + 0.4) % 1) * (right - left), y: 0.22 + ((i * 0.382 + 0.3) % 1) * 0.4 });
  reel.forEach(({ id, g }, i) => {
    showTimers.push(setTimeout(() => {
      const yours = own.has(id);
      fire(g, { ...spot(i), scale: (yours ? 1.25 : 0.85) * size });
      if (yours) {
        $('caption').textContent = 'This one is yours';
        showTimers.push(setTimeout(() => { $('caption').textContent = ''; }, 4000));
      }
    }, 900 + i * gap * 1000));
  });
  const end = 900 + reel.length * gap * 1000 + 900;
  // The year itself, then everything at once
  showTimers.push(setTimeout(() => fire({ shape: SHAPES.indexOf('2027'), outer: 3, inner: 2, points: 8, size: 3, crackle: 1 }, { x: takeOver ? 0.5 : (left + right) / 2, y: 0.36, scale: 1.3 * size }), end));
  for (let i = 0; i < 12; i++) {
    showTimers.push(setTimeout(() => fire(reel[(reel.length * 3 - 1 - i) % reel.length].g, { ...spot(i + 3), scale: size }), end + 1500 + i * 130));
  }
  showTimers.push(setTimeout(() => endShow(done), end + 8500));
}

function afterShow() {
  if (document.body.dataset.view !== 'sky') return;
  const n = wishes.length;
  panel('Happy New Year from Amaar.', n ? `${total(n)}. There is still room for yours.` : 'The sky is still open. Send the first wish.', [
    ['Send a wish', openMaker, true],
    ['Watch again', () => playShow(wishes, afterShow)],
    ['Look around', toHero],
  ]);
}

function openSky() {
  isOpen = true;
  const [first, second] = $('title').children;
  first.textContent = 'Happy New Year';
  second.textContent = 'from Amaar Jabbar';
  document.title = 'Happy New Year from Amaar Jabbar';
  $('clock').textContent = '2027 is here.';
  $('clock-note').textContent = 'Late wishes still fly.';
  showCount();
  playShow(wishes, afterShow, { takeOver: document.body.dataset.view !== 'maker' });
}

/* ---------- Clock and live count ---------- */

/** The final tally, shown once the wishes have flown. */
const total = (n) => `${n} ${n === 1 ? 'wish' : 'wishes'} came in${n > GOAL ? `, past the goal of ${GOAL}` : n === GOAL ? ', right on the goal' : `, with a goal of ${GOAL}`}`;

function showCount() {
  if (isOpen) $('what').textContent = 'Your wish goes up as a firework over the city.';
  // The goal is not a limit: past it, a second row keeps filling
  const lamps = Math.max(GOAL, Math.min(sealed, GOAL * 2));
  while ($('goal').children.length < lamps) $('goal').append(document.createElement('i'));
  [...$('goal').children].forEach((lamp, i) => lamp.classList.toggle('lit', i < sealed));
  $('count').textContent = isOpen
    ? `${total(sealed)}.`
    : sealed > GOAL
      ? `${sealed} secret wishes are in, past the goal of ${GOAL}. Keep them coming.`
      : sealed === GOAL
        ? `Goal of ${GOAL} reached! Keep them coming.`
        : sealed
          ? `${sealed} of ${GOAL} wishes are in, all kept secret.`
          : `0 of ${GOAL} wishes are in. Send the first.`;
  if (!scene) return;
  scene.fuses = isOpen ? 0 : sealed;
  scene.refresh();
}

async function refresh() {
  try {
    const res = await fetch('/api/sky');
    if (!res.ok) return null;
    const data = await res.json();
    midnight = data.midnight;
    if (data.open) wishes = data.sky;
    const server = Date.parse(res.headers.get('date') ?? '');
    if (server && Math.abs(server - Date.now()) > 90_000) drift = server - Date.now();
    sealed = Math.max(data.count, 0);
    showCount();
    return data;
  } catch {
    return null;
  }
}

const karachi = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Karachi', hour: 'numeric', minute: '2-digit', hour12: true });
let opening = false;
async function tick() {
  $('local').textContent = `${karachi.format(now())} in Karachi`;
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
  if (data?.open) openSky();
  else opening = false;
}

/* ---------- Start ---------- */

let rehearsal = null;
try {
  rehearsal = JSON.parse(sessionStorage.getItem('rehearsal'));
  sessionStorage.removeItem('rehearsal');
} catch { /* storage blocked */ }

tick();
setInterval(tick, 1000);

if (rehearsal) {
  opening = true; // keep the real countdown out of the rehearsal
  show('sky');
  const again = () => panel('That was the rehearsal.', `This is what everyone sees at midnight. ${total(rehearsal.length)}.`, [
    ['Back to your wishes', () => { location.href = '/inbox'; }, true],
    ['Watch again', () => playShow(rehearsal, again)],
  ]);
  loadScene().then(() => playShow(rehearsal, again));
} else {
  const loading = loadScene();
  checkReplies();
  refresh().then(async (data) => {
    if (data?.open && !isOpen) {
      opening = true;
      await loading;
      openSky();
    }
  });
  setInterval(() => !document.hidden && !isOpen && refresh(), 60_000);
  // After dark, a small one goes off now and then so the city is never still
  const distant = () => {
    if (scene?.isNight && !document.hidden && !isOpen && document.body.dataset.view === 'hero' && !still.matches) {
      const n = Math.floor(Math.random() * 9999);
      const g = { shape: n % 7, outer: n % 12, inner: (n + 4) % 12, points: 7, size: 0, crackle: 0 };
      fire(g, { x: Math.random() < 0.5 ? 0.12 + Math.random() * 0.12 : 0.8 + Math.random() * 0.1, y: 0.62 + Math.random() * 0.14, scale: wide() ? 0.36 : 0.3 });
    }
    setTimeout(distant, 7000 + Math.random() * 6000);
  };
  setTimeout(distant, 6000);
}
if (window.tappedEarly) openMaker(); // tapped while the page was still loading, see early.js
