// sw.js — a "service worker": a tiny helper that keeps a copy of the app on the iPad,
// so JARVIS still opens (clock, list, memory) even without internet.
// It always tries the internet FIRST, so updates you push to GitHub show up straight away.
const CACHE = "jarvis-v5";
const SHELL = [
  "./", "./index.html", "./style.css", "./manifest.webmanifest",
  "./js/app.js", "./js/store.js", "./js/brain.js", "./js/voice.js", "./js/intents.js",
  "./js/lists.js", "./js/weather.js", "./js/apps.js", "./js/quiz.js", "./js/actions.js", "./js/timer.js", "./js/google.js", "./js/spotify.js", "./js/skills.js", "./js/library.js",
  "./icons/icon-192.png", "./icons/apple-touch-icon.png",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  // Only handle our own files. Gemini / weather requests go straight to the internet.
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(req)
      .then((res) => {
        const copy = res.clone();
        if (res.ok) caches.open(CACHE).then((c) => c.put(req, copy));
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || caches.match("./index.html")))
  );
});
