// store.js — saving and loading things on THIS device using localStorage.
// localStorage is a small box of text the browser keeps for this website only.
// Nothing here is ever sent to GitHub.

const PREFIX = "jarvis.";

export function load(key, fallback) {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return fallback; // private mode or broken data: just use the default
  }
}

export function save(key, value) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    /* storage full or blocked — ignore */
  }
}

export function remove(key) {
  try { localStorage.removeItem(PREFIX + key); } catch { /* ignore */ }
}

// Settings with sensible defaults
const DEFAULT_SETTINGS = {
  apiKey: "",
  model: "auto",      // "auto" = pick the newest free Flash model
  resolvedModel: "",  // the model "auto" picked last time
  voiceURI: "",       // "" = pick the best British male voice automatically
  rate: 0.92,         // a touch slower, like a butler
  pitch: 0.85,        // a touch lower
  speak: true,
  webSearch: true,    // let Gemini search Google for live answers
};

export function getSettings() {
  return { ...DEFAULT_SETTINGS, ...load("settings", {}) };
}

export function setSettings(patch) {
  const next = { ...getSettings(), ...patch };
  save("settings", next);
  return next;
}
