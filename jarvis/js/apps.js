// apps.js — opening other apps using "URL schemes" (special links like youtube://)
// Safari happily follows these when you TAP a link. When Jarvis tries by himself (after a
// voice command) Safari may block it, so we then show a big button for Sir to tap.

// Apps with a "shortcut" have no public link, so Jarvis runs a tiny iPad Shortcut
// with that name, which opens the app (set up once on the Work Tools screen).
export const APPS = [
  { key: "youtube",   name: "YouTube",   icon: "play", url: "youtube://",         words: ["youtube", "you tube"] },
  { key: "maps",      name: "Maps",      icon: "map", url: "maps://",            words: ["maps", "map", "apple maps"] },
  { key: "spotify",   name: "Spotify",   icon: "music", url: "spotify://",         words: ["spotify"] },
  { key: "classroom", name: "Classroom", icon: "cap", url: "googleclassroom://", words: ["classroom", "google classroom"] },
  { key: "calculator",name: "Calculator",icon: "calc", shortcut: "Jarvis Calculator", words: ["calculator", "calc"] },
  { key: "settings",  name: "iPad Settings", icon: "cog", shortcut: "Jarvis Settings", words: ["settings", "ipad settings", "the settings"] },
];

// More apps Jarvis can open by voice ("open Notes"). These links are built into iPadOS
// or the apps themselves; the app must be installed.
export const MORE_APPS = [
  ["Notes", "mobilenotes://", ["notes"]],
  ["Photos", "photos-redirect://", ["photos", "pictures", "gallery"]],
  ["Music", "music://", ["music", "apple music"]],
  ["Calendar", "calshow://", ["calendar"]],
  ["Reminders", "x-apple-reminderkit://", ["reminders"]],
  ["FaceTime", "facetime://", ["facetime", "face time"]],
  ["Messages", "sms:", ["messages", "imessage", "texts"]],
  ["Mail", "message://", ["mail", "email", "apple mail"]],
  ["App Store", "itms-apps://", ["app store", "appstore"]],
  ["Podcasts", "podcasts://", ["podcasts"]],
  ["Books", "ibooks://", ["books", "apple books"]],
  ["Files", "shareddocuments://", ["files"]],
  ["Shortcuts", "shortcuts://", ["shortcuts"]],
  ["Google Maps", "comgooglemaps://", ["google maps"]],
  ["Gmail", "googlegmail://", ["gmail"]],
  ["Google Drive", "googledrive://", ["google drive", "drive"]],
  ["Google Docs", "googledocs://", ["google docs", "docs"]],
  ["Chrome", "googlechrome://", ["chrome", "google chrome"]],
  ["WhatsApp", "whatsapp://", ["whatsapp", "whats app"]],
  ["Netflix", "nflx://", ["netflix"]],
  ["Instagram", "instagram://", ["instagram"]],
  ["Minecraft", "minecraft://", ["minecraft"]],
  ["Roblox", "roblox://", ["roblox"]],
  ["Duolingo", "duolingo://", ["duolingo"]],
  ["Microsoft Teams", "msteams://", ["teams", "microsoft teams"]],
  ["Zoom", "zoomus://", ["zoom"]],
  ["Google Photos", "googlephotos://", ["google photos"]],
  ["Google Sheets", "googlesheets://", ["google sheets", "sheets"]],
  ["Google Slides", "googleslides://", ["google slides", "slides"]],
  ["Google Translate", "googletranslate://", ["google translate", "translate"]],
  ["Word", "ms-word://", ["word", "microsoft word"]],
  ["Excel", "ms-excel://", ["excel", "microsoft excel"]],
  ["PowerPoint", "ms-powerpoint://", ["powerpoint", "power point"]],
  ["OneNote", "onenote://", ["onenote", "one note"]],
  ["Outlook", "ms-outlook://", ["outlook"]],
  ["Notion", "notion://", ["notion"]],
  ["Slack", "slack://", ["slack"]],
  ["Discord", "discord://", ["discord"]],
  ["Telegram", "tg://", ["telegram"]],
  ["Snapchat", "snapchat://", ["snapchat", "snap"]],
  ["X", "twitter://", ["twitter", "x"]],
  ["Facebook", "fb://", ["facebook"]],
  ["Messenger", "fb-messenger://", ["messenger", "facebook messenger"]],
  ["LinkedIn", "linkedin://", ["linkedin"]],
  ["Pinterest", "pinterest://", ["pinterest"]],
  ["Reddit", "reddit://", ["reddit"]],
  ["Twitch", "twitch://", ["twitch"]],
  ["Shazam", "shazam://", ["shazam"]],
  ["SoundCloud", "soundcloud://", ["soundcloud", "sound cloud"]],
  ["Audible", "audible://", ["audible"]],
  ["Kindle", "kindle://", ["kindle"]],
  ["Prime Video", "aiv://", ["prime video", "amazon prime"]],
  ["Disney+", "disneyplus://", ["disney plus", "disney+", "disney"]],
  ["Waze", "waze://", ["waze"]],
  ["Uber", "uber://", ["uber"]],
].map(([name, url, words]) => ({ key: name.toLowerCase().replace(/\s+/g, "-"), name, icon: "app", url, words }));

const ALL = [...APPS, ...MORE_APPS];
const titleCase = (s) => s.replace(/\b\w/g, (c) => c.toUpperCase());

export function findApp(phrase) {
  const p = phrase.toLowerCase().replace(/^(the|my)\s+/, "").replace(/\s+(app|application)$/, "").replace(/[.!?]+$/, "").trim();
  const found = ALL.find((a) => a.words.includes(p)) || ALL.find((a) => a.words.some((w) => new RegExp(`\\b${w}\\b`).test(p)));
  if (found) return found;
  // Unknown app, but it sounds like one ("open Kahoot"): ask Shortcuts for "Jarvis Open Kahoot".
  // ("open the pod bay doors" starts with "the", so that one still goes to Gemini for a witty reply.)
  if (p && !/^(the|a|an|my|up|it|this|that)\b/i.test(phrase.trim()) && p.split(/\s+/).length <= 3 && /^[a-z0-9 +&'-]+$/.test(p)) {
    const name = titleCase(p);
    return { key: "custom", name, icon: "app", shortcut: `Jarvis Open ${name}`, custom: true };
  }
  return null;
}

// Try to leave Safari for the app. Resolves true if we seem to have left, false if blocked.
export function tryOpen(url) {
  return new Promise((resolve) => {
    // We only count it as "opened" if the page really went into the background.
    // (A pop-up like "Open in YouTube?" doesn't count, so the tap button still appears behind it.)
    let left = false;
    const onHide = () => { if (document.hidden) left = true; };
    document.addEventListener("visibilitychange", onHide);
    try { window.location.href = url; } catch { /* blocked */ }
    setTimeout(() => {
      document.removeEventListener("visibilitychange", onHide);
      resolve(left || document.hidden);
    }, 1800);
  });
}

// ---------- Tiny built-in calculator ----------
let expr = "";
export function setupCalculator(display, keys) {
  const layout = ["C", "⌫", "%", "÷", "7", "8", "9", "×", "4", "5", "6", "−", "1", "2", "3", "+", "±", "0", ".", "="];
  keys.innerHTML = layout.map((k) => {
    const cls = k === "=" ? "eq" : /[÷×−+%]/.test(k) ? "op" : "";
    return `<button class="${cls}" data-k="${k}">${k}</button>`;
  }).join("");
  const show = (v) => { display.textContent = v || "0"; };
  keys.addEventListener("click", (e) => {
    const k = e.target.closest("button")?.dataset.k;
    if (!k) return;
    if (k === "C") expr = "";
    else if (k === "⌫") expr = expr.slice(0, -1);
    else if (k === "=") expr = calc(expr);
    else if (k === "±") expr = expr.startsWith("-") ? expr.slice(1) : "-" + expr;
    else expr += k;
    show(expr);
  });
}
function calc(e) {
  const js = e.replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-").replace(/%/g, "/100");
  if (!/^[\d+\-*/. ()]+$/.test(js)) return "Error";
  try {
    // Only digits and + - * / . ( ) can reach here, so this is safe.
    const r = Function(`"use strict"; return (${js});`)();
    return Number.isFinite(r) ? String(Math.round(r * 1e10) / 1e10) : "Error";
  } catch { return "Error"; }
}
