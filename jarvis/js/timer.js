// timer.js — countdown timers. They only run while JARVIS is open on screen
// (a web page is paused when you switch apps). For anything important, use an alarm.
import { load, save, remove } from "./store.js";

const WORDS = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, fifteen: 15, twenty: 20, "twenty five": 25, "twenty-five": 25, thirty: 30, forty: 40,
  "forty five": 45, "forty-five": 45, fifty: 50, sixty: 60, ninety: 90, half: 0.5 };
const num = (s) => (s in WORDS ? WORDS[s] : parseFloat(s));
const N = String.raw`(\d+(?:\.\d+)?|twenty[- ]five|forty[- ]five|a|an|half|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|sixty|ninety)`;

// "set a 25 minute timer", "timer for 1 hour 30 minutes", "half an hour timer" → seconds
export function parseDuration(text) {
  let t = text.toLowerCase().replace(/-/g, " ")
    .replace(/half an hour/g, "30 minutes")
    .replace(/half a minute/g, "30 seconds")
    // "1 and a half hours" → "1.5 hours"
    .replace(new RegExp(`\\b${N}\\s+and a half\\s+(hours?|minutes?)`, "g"), (_, n, u) => `${num(n) + 0.5} ${u}`);
  let secs = 0, found = false;
  const re = new RegExp(`\\b${N}\\s*(hours?|hrs?|minutes?|mins?|seconds?|secs?)`, "g");
  let m;
  while ((m = re.exec(t))) {
    found = true;
    const n = num(m[1]);
    const unit = m[2][0];
    secs += n * (unit === "h" ? 3600 : unit === "m" ? 60 : 1);
  }
  return found && secs > 0 ? Math.round(secs) : null;
}

export function describe(secs) {
  secs = Math.max(0, Math.round(secs));
  const h = Math.floor(secs / 3600), m = Math.floor((secs % 3600) / 60), s = secs % 60;
  const parts = [];
  if (h) parts.push(`${h} hour${h > 1 ? "s" : ""}`);
  if (m) parts.push(`${m} minute${m > 1 ? "s" : ""}`);
  if (s && !h && m < 5) parts.push(`${s} second${s > 1 ? "s" : ""}`);
  return parts.join(" and ") || "no time at all";
}

const clock = (secs) => {
  secs = Math.max(0, Math.ceil(secs));
  const h = Math.floor(secs / 3600), m = Math.floor((secs % 3600) / 60), s = secs % 60;
  return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(s).padStart(2, "0");
};

// ---------- Beep (Web Audio). iPad needs a tap first to allow sound, so we "unlock" on tap. ----------
let audio;
export function unlockAudio() {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === "suspended") audio.resume();
  } catch { /* no sound available */ }
}
function chime() {
  if (!audio) return;
  const t0 = audio.currentTime;
  [0, 0.35, 0.7, 1.4, 1.75, 2.1].forEach((dt, i) => {
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = "sine";
    o.frequency.value = i % 3 === 2 ? 1320 : 880;
    g.gain.setValueAtTime(0.0001, t0 + dt);
    g.gain.exponentialRampToValueAtTime(0.4, t0 + dt + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dt + 0.3);
    o.connect(g).connect(audio.destination);
    o.start(t0 + dt); o.stop(t0 + dt + 0.32);
  });
}

// ---------- The timer itself ----------
let tick = 0;
let onDone = () => {};
let display = null;

export function getTimer() { return load("timer", null); } // { end: ms, total: secs, label }
export function remaining() { const t = getTimer(); return t ? (t.end - Date.now()) / 1000 : null; }

export function startTimer(secs, label = "") {
  save("timer", { end: Date.now() + secs * 1000, total: secs, label });
  run();
}
export function cancelTimer() {
  remove("timer");
  clearInterval(tick);
  if (display) display.classList.add("hidden");
}

function run() {
  clearInterval(tick);
  const update = () => {
    const t = getTimer();
    if (!t) return cancelTimer();
    const left = (t.end - Date.now()) / 1000;
    if (display) {
      display.classList.remove("hidden");
      display.querySelector(".timer-time").textContent = clock(left);
    }
    if (left <= 0) {
      cancelTimer();
      chime();
      onDone(t);
    }
  };
  update();
  tick = setInterval(update, 250);
}

// Call once at start-up. Resumes a timer that was running before a reload.
export function setupTimer(el, whenDone) {
  display = el;
  onDone = whenDone;
  el.querySelector(".timer-cancel").addEventListener("click", cancelTimer);
  if (getTimer()) run();
  // when you come back to the app, catch up straight away
  document.addEventListener("visibilitychange", () => { if (!document.hidden && getTimer()) run(); });
}
