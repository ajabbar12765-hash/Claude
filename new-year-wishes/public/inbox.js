import { drawBurst, makeBurst } from './sky.js';

const $ = (id) => document.getElementById(id);
let pass = localStorage.getItem('passcode') ?? '';
let shown = '';
let wishes = [];
let writing = 0; // open reply boxes; the list is not redrawn underneath them
const seen = Number(localStorage.getItem('seen') ?? 0);
const when = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const day = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Karachi' });

const api = (path = '', options = {}) => fetch(`/api/inbox${path}`, { ...options, headers: { Authorization: `Bearer ${encodeURIComponent(pass)}` } });

function el(tag, props = {}, ...kids) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids);
  return node;
}

/** Only turn a song into a link when it points at a music site we know. */
function songNode(text) {
  const known = /^https:\/\/((open|play)\.spotify\.com|spotify\.link|(www\.|m\.|music\.)?youtube\.com|youtu\.be|music\.apple\.com|(on\.|www\.)?soundcloud\.com|music\.amazon\.[a-z.]+)\//i;
  const url = text.match(/https:\/\/\S+/)?.[0];
  if (!url || !known.test(url)) return document.createTextNode(text);
  const words = text.replace(url, '').trim();
  return el('a', { href: url, target: '_blank', rel: 'noopener noreferrer' }, words || url.replace(/^https:\/\/(www\.)?/, '').slice(0, 60));
}

function photoOf(w) {
  const img = el('img', { alt: `Photo from ${w.name}`, hidden: true });
  const holder = el('div', { className: 'extra' }, img);
  // The image itself is hidden until it has loaded, so watch its wrapper
  new IntersectionObserver(async ([entry], watcher) => {
    if (!entry.isIntersecting) return;
    watcher.disconnect();
    const res = await api(`?photo=${w.id}`).catch(() => null);
    if (!res?.ok) return holder.replaceChildren('A photo came with this, but it did not load. Reload the page to try again.');
    img.src = URL.createObjectURL(await res.blob());
    img.hidden = false;
  }, { rootMargin: '300px' }).observe(holder);
  return holder;
}

function replyBox(w, button, slot) {
  const area = el('textarea', { id: `reply-${w.id}`, maxLength: 400, value: w.reply ?? '' });
  const problem = el('p', { className: 'error' });
  problem.setAttribute('role', 'alert');
  const save = el('button', { type: 'button', className: 'main' }, 'Send reply');
  const close = () => {
    writing--;
    slot.replaceChildren();
    button.hidden = false;
    button.focus();
  };
  save.addEventListener('click', async () => {
    save.disabled = true;
    const res = await api('', { method: 'PATCH', body: JSON.stringify({ id: w.id, reply: area.value }) }).catch(() => null);
    save.disabled = false;
    if (!res?.ok) {
      problem.textContent = 'Your reply did not save. Try again.';
      return;
    }
    close();
    load();
  });
  slot.replaceChildren(el('div', { className: 'answer' }, el('label', { htmlFor: area.id }, `Reply to ${w.name}`), area, problem,
    el('div', { className: 'actions' }, save, Object.assign(el('button', { type: 'button', className: 'quiet' }, 'Cancel'), { onclick: close }))));
  writing++;
  button.hidden = true;
  area.focus();
}

function row(w, opens) {
  const canvas = el('canvas', { width: 176, height: 176 });
  canvas.setAttribute('aria-hidden', 'true');
  drawBurst(canvas.getContext('2d'), makeBurst(w.g, 88, 84, w.g.shape === 9 ? 54 : 70), 0.85);
  const title = el('h2', {}, w.name);
  if (w.id > seen) title.append(el('span', { className: 'new' }, 'New'));

  const body = el('div', {}, title, el('p', { className: 'words' }, w.message));
  if (w.hasPhoto) body.append(photoOf(w));
  if (w.song) body.append(el('p', { className: 'extra' }, el('b', {}, 'Song: '), songNode(w.song)));
  if (w.prediction) body.append(el('p', { className: 'extra' }, el('b', {}, 'Prediction: '), w.prediction));
  if (w.sealed) body.append(el('p', { className: 'extra' }, el('b', {}, 'Prediction: '), `sealed until ${day.format(opens)}`));
  if (w.reply) body.append(el('p', { className: 'extra' }, el('b', {}, 'You replied: '), w.reply));

  const slot = el('div');
  const answer = el('button', { type: 'button', className: 'link' }, w.reply ? 'Edit reply' : 'Reply');
  answer.addEventListener('click', () => replyBox(w, answer, slot));
  const remove = el('button', { type: 'button', className: 'delete' }, 'Delete');
  remove.setAttribute('aria-label', `Delete the wish from ${w.name}`);
  remove.addEventListener('click', async () => {
    if (!confirm(`Delete the wish from ${w.name}? It also leaves the midnight show.`)) return;
    remove.disabled = true;
    const ok = await api(`?id=${w.id}`, { method: 'DELETE' }).then((r) => r.ok, () => false);
    if (ok) return load();
    remove.disabled = false;
    $('status').textContent = 'That wish was not deleted. Try again.';
  });
  body.append(el('div', { className: 'meta' }, el('span', {}, when.format(w.at)), answer, remove), slot);
  return el('li', {}, canvas, body);
}

function lock(problem = '') {
  $('box').hidden = true;
  $('login').hidden = false;
  $('login-error').textContent = problem;
}

async function load() {
  try {
    const res = await api();
    if (res.status === 401) {
      localStorage.removeItem('passcode');
      return lock(pass ? 'That passcode is not right.' : '');
    }
    if (!res.ok) throw new Error();
    const data = await res.json();
    localStorage.setItem('passcode', pass);
    $('login').hidden = true;
    $('box').hidden = false;
    wishes = data.wishes;
    $('status').textContent = wishes.length ? 'Newest first. This page checks for new wishes every minute.' : 'Nothing yet. Share your link and they will land here.';
    $('heading').textContent = wishes.length === 1 ? '1 wish for you' : `${wishes.length} wishes for you`;
    const key = JSON.stringify(wishes);
    if (key !== shown && !writing) {
      shown = key;
      $('list').replaceChildren(...wishes.map((w) => row(w, data.opens)));
      const songs = wishes.filter((w) => w.song);
      $('songs').hidden = !songs.length;
      $('songs-title').textContent = `Your 2027 playlist (${songs.length})`;
      $('playlist').replaceChildren(...songs.map((w) => el('li', {}, songNode(w.song), el('span', {}, ` from ${w.name}`))));
    }
    if (wishes.length) localStorage.setItem('seen', Math.max(seen, wishes[0].id));
  } catch {
    if ($('box').hidden) lock('Your inbox could not load. Check your connection and try again.');
    else $('status').textContent = 'Could not check for new wishes. Trying again in a minute.';
  }
}

$('login').addEventListener('submit', (e) => {
  e.preventDefault();
  pass = $('pass').value.trim();
  load();
});
$('logout').addEventListener('click', () => {
  localStorage.removeItem('passcode');
  location.reload();
});
$('rehearse').addEventListener('click', () => {
  sessionStorage.setItem('rehearsal', JSON.stringify(wishes.map((w) => ({ id: w.id, g: w.g })).reverse()));
  location.href = '/';
});

if (pass) load();
else lock();
setInterval(() => !document.hidden && !$('box').hidden && load(), 60_000);
