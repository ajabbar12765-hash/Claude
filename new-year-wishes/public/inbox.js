import { drawBurst, makeBurst } from './sky.js';

const $ = (id) => document.getElementById(id);
let pass = localStorage.getItem('passcode') ?? '';
let wishes = [];
const seen = Number(localStorage.getItem('seen') ?? 0);
const when = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

const api = (path = '', method = 'GET') => fetch(`/api/inbox${path}`, { method, headers: { Authorization: `Bearer ${encodeURIComponent(pass)}` } });

function el(tag, props = {}, ...kids) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids);
  return node;
}

function row(w) {
  const canvas = el('canvas', { width: 176, height: 176 });
  canvas.setAttribute('aria-hidden', 'true');
  drawBurst(canvas.getContext('2d'), makeBurst(w.g, 88, 84, 72), 0.85);
  const title = el('h2', {}, w.name);
  if (w.id > seen) title.append(el('span', { className: 'new' }, 'New'));
  const remove = el('button', { type: 'button' }, 'Delete');
  remove.setAttribute('aria-label', `Delete the wish from ${w.name}`);
  remove.addEventListener('click', async () => {
    if (!confirm(`Delete the wish from ${w.name}? It also leaves the midnight show.`)) return;
    remove.disabled = true;
    const ok = await api(`?id=${w.id}`, 'DELETE').then((r) => r.ok, () => false);
    if (ok) return load();
    remove.disabled = false;
    $('status').textContent = 'That wish was not deleted. Try again.';
  });
  return el('li', {}, canvas, el('div', {}, title, el('p', { className: 'words' }, w.message), el('div', { className: 'meta' }, el('span', {}, when.format(w.at)), remove)));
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
    const next = (await res.json()).wishes;
    localStorage.setItem('passcode', pass);
    $('login').hidden = true;
    $('box').hidden = false;
    $('status').textContent = next.length ? 'Newest first. This page checks for new wishes every minute.' : 'Nothing yet. Share your link and they will land here.';
    $('heading').textContent = next.length === 1 ? '1 wish for you' : `${next.length} wishes for you`;
    if (JSON.stringify(next) !== JSON.stringify(wishes)) {
      wishes = next;
      $('list').replaceChildren(...wishes.map(row));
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
