// apps.js — opening other apps using "URL schemes" (special links like youtube://)
// Safari happily follows these when you TAP a link. When Jarvis tries by himself (after a
// voice command) Safari may block it, so we then show a big button for Sir to tap.

export const APPS = [
  { key: "youtube",   name: "YouTube",   icon: "▶", url: "youtube://",           web: "https://m.youtube.com",        words: ["youtube", "you tube"] },
  { key: "maps",      name: "Maps",      icon: "⌖", url: "maps://",              web: "https://maps.apple.com",       words: ["maps", "map", "apple maps", "google maps"] },
  { key: "spotify",   name: "Spotify",   icon: "♫", url: "spotify://",           web: "https://open.spotify.com",     words: ["spotify", "music"] },
  { key: "classroom", name: "Classroom", icon: "✎", url: "googleclassroom://",   web: "https://classroom.google.com", words: ["classroom", "google classroom"] },
  { key: "calculator",name: "Calculator",icon: "∑", url: null,                   web: null,                           words: ["calculator", "calc"], builtIn: true },
  { key: "settings",  name: "iPad Settings", icon: "⚙", url: "App-prefs:",           web: null,                           words: ["settings", "ipad settings", "the settings"] },
];

export function findApp(phrase) {
  const p = phrase.toLowerCase().replace(/^(the|my)\s+/, "").replace(/\s+(app|application)$/, "").trim();
  return APPS.find((a) => a.words.includes(p)) || APPS.find((a) => a.words.some((w) => p.includes(w))) || null;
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
