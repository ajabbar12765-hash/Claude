// actions.js — Jarvis's "hands": real reminders, alarms, calendar events, emails and texts.
//
// A web page isn't allowed to touch your Reminders or Calendar directly. But it IS allowed to
// ask the Shortcuts app to run a shortcut, and pass it some text. So you make three small
// shortcuts once (see the "Work Tools" screen), and Jarvis sends them the details.
import { ask } from "./brain.js";

export const SHORTCUTS = {
  reminder: "Jarvis Reminder",
  alarm: "Jarvis Alarm",
  event: "Jarvis Event",
};

// Does this sound like Sir wants something DONE (rather than a chat)?
export function looksLikeAction(text) {
  const t = text.toLowerCase();
  return (
    /\bremind me\b|\bset (?:a |an )?reminder\b|\bmake (?:a |an )?reminder\b/.test(t) ||
    /\b(?:set|create|make) (?:an |a |my )?alarm\b|\bwake me(?: up)?\b|\balarm for\b/.test(t) ||
    /\b(?:add|put|book|schedule|create)\b.*\b(?:calendar|diary|event|appointment)\b|\bschedule\b/.test(t) ||
    /\b(?:email|e-mail)\b|\b(?:write|draft|send)\b.*\b(?:email|message|text)\b|^(?:text|message)\s+\w+/.test(t)
  );
}

// Ask Gemini to turn the sentence into tidy details.
export async function extractAction(text) {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const prompt = `Today is ${now.toLocaleDateString("en-GB", { weekday: "long" })} ${today} and the time is ${pad(now.getHours())}:${pad(now.getMinutes())}.
Turn this request into JSON. Request: "${text}"

Choose "action" from: "reminder", "alarm", "event", "email", "message", "none".
Fields (use null when unknown):
- "title": short title, e.g. "Pack PE kit" (reminder/event) or alarm label
- "date": "YYYY-MM-DD" (work out words like tomorrow, Friday, next week; if only a time is given use today, or tomorrow if that time has already passed)
- "time": "HH:MM" 24-hour (e.g. "in 20 minutes" means now plus 20 minutes; "morning" alone = 08:00, "evening" alone = 18:00)
- "durationMinutes": for events, default 60
- "to": who the email/message is for, exactly as said (a name or an email address)
- "subject": email subject
- "body": for email/message, the full text written AS SIR, in first person, natural and polite, NOT in a butler voice and without a signature placeholder. Keep it short unless asked otherwise.
Reply with JSON only: {"action":"","title":null,"date":null,"time":null,"durationMinutes":null,"to":null,"subject":null,"body":null}`;
  const raw = await ask(prompt, { json: true, remember: false });
  return JSON.parse(raw.replace(/^```(?:json)?|```$/g, "").trim());
}

// "2026-11-30" + "07:30" → a real Date
export function toDate(date, time) {
  if (!date && !time) return null;
  const now = new Date();
  const [y, m, d] = (date || "").split("-").map(Number);
  const [hh, mm] = (time || "09:00").split(":").map(Number);
  const out = date ? new Date(y, m - 1, d, hh, mm || 0) : new Date(now.getFullYear(), now.getMonth(), now.getDate(), hh, mm || 0);
  if (!date && out < now) out.setDate(out.getDate() + 1);
  return isNaN(out) ? null : out;
}

// Dates written the way THIS iPad writes them, so Shortcuts reads them correctly.
export const forShortcuts = (d) => d.toLocaleString(undefined, { dateStyle: "long", timeStyle: "short" });
export const forShortcutsTime = (d) => d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });

// How Jarvis says a date out loud: "tomorrow at 7:30 am", "Friday the 4th at 3 pm"
export function spokenWhen(d) {
  const now = new Date();
  const day0 = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day0(d) - day0(now)) / 86400000);
  const time = d.toLocaleTimeString("en-US", { hour: "numeric", minute: d.getMinutes() ? "2-digit" : undefined, hour12: true }).toLowerCase();
  if (diff === 0) return `today at ${time}`;
  if (diff === 1) return `tomorrow at ${time}`;
  if (diff > 1 && diff < 7) return `${d.toLocaleDateString("en-GB", { weekday: "long" })} at ${time}`;
  return `${d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })} at ${time}`;
}

// Build the special link that runs a shortcut and passes it text.
// opts.comeBack:false → don't bounce back to Jarvis afterwards (used when opening another app)
export function shortcutURL(name, input, opts = {}) {
  const text = typeof input === "string" ? input : JSON.stringify(input);
  const q = `name=${encodeURIComponent(name)}` + (text ? `&input=text&text=${encodeURIComponent(text)}` : "");
  // In Safari we can ask Shortcuts to bounce back to Jarvis afterwards.
  // From the Home Screen app that would open a Safari tab instead, so we skip it there.
  const standalone = window.navigator.standalone || window.matchMedia?.("(display-mode: standalone)").matches;
  if (standalone || opts.comeBack === false) return `shortcuts://run-shortcut?${q}`;
  return `shortcuts://x-callback-url/run-shortcut?${q}&x-success=${encodeURIComponent(location.href.split("#")[0])}`;
}

export function mailURL(to, subject, body) {
  const addr = to && /\S+@\S+\.\S+/.test(to) ? encodeURIComponent(to) : "";
  return `mailto:${addr}?subject=${encodeURIComponent(subject || "")}&body=${encodeURIComponent(body || "")}`;
}

export function smsURL(to, body) {
  const num = to && /^[+\d][\d\s()-]{5,}$/.test(to) ? to.replace(/[\s()-]/g, "") : "";
  return `sms:${num}&body=${encodeURIComponent(body || "")}`;
}

// Example inputs for the "Test" buttons on the Work Tools screen
export function sampleReminder() {
  const d = new Date(Date.now() + 5 * 60000);
  return { title: "Test reminder from Jarvis", when: forShortcuts(d) };
}
export function sampleAlarm() {
  return forShortcutsTime(new Date(Date.now() + 60 * 60000));
}
export function sampleEvent() {
  const s = new Date(); s.setDate(s.getDate() + 1); s.setHours(16, 0, 0, 0);
  const e = new Date(s.getTime() + 3600000);
  return { title: "Test event from Jarvis", start: forShortcuts(s), end: forShortcuts(e) };
}
