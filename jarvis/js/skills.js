// skills.js — "connect any app".
// A skill is either:
//   • an iPad Shortcut (Jarvis runs it by name), or
//   • a web automation "webhook" (a private web address from Make.com, Zapier, IFTTT,
//     Pipedream or n8n). Jarvis sends what you said to it, and that service does the job in
//     any of thousands of apps (Notion, Discord, Google Sheets, Trello, smart lights…).
// Jarvis tells Gemini about your skills. When your request fits one, Gemini answers with a
// hidden command like [[RUN: Jarvis Dark Mode | on]], which Jarvis carries out.
import { load, save } from "./store.js";

const id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
export const getSkills = () => load("skills", []);
export function addSkill(name, desc, url = "") {
  const s = { id: id(), name: name.trim(), desc: desc.trim(), ...(url ? { url: url.trim() } : {}) };
  save("skills", [...getSkills().filter((x) => x.name.toLowerCase() !== s.name.toLowerCase()), s]);
  return s;
}
export const removeSkill = (sid) => save("skills", getSkills().filter((s) => s.id !== sid));
export const hasSkill = (name) => getSkills().some((s) => s.name.toLowerCase() === name.toLowerCase());

export function skillsPrompt() {
  const list = getSkills();
  if (!list.length) return "";
  return `\nSir has connected these skills (iPad Shortcuts and web automations):\n${list.map((s) => `- "${s.name}": ${s.desc}`).join("\n")}
When Sir's request is best done by one of these, begin your reply with exactly [[RUN: skill name | input]] (input is the useful detail, such as the note text, a number or "on"/"off"; it may be empty), then one short spoken sentence confirming. Use only names from this list. Never mention the brackets.`;
}

// Find a [[RUN: …]] command in Gemini's reply
export function parseRun(text) {
  const m = text.match(/\[\[\s*RUN:\s*([^|\]]+?)\s*(?:\|\s*([^\]]*?))?\s*\]\]/i);
  if (!m) return null;
  const skill = getSkills().find((s) => s.name.toLowerCase() === m[1].trim().toLowerCase());
  return { skill, name: m[1].trim(), input: (m[2] || "").trim(), rest: text.replace(m[0], "").trim() };
}

// Send to a web automation. We use a "simple" form post so it works from any web page;
// the browser can't read the reply, but the automation service receives it.
export async function sendWebhook(url, data) {
  if (!/^https:\/\//i.test(url)) throw new Error("Webhook addresses must start with https://");
  await fetch(url, {
    method: "POST",
    mode: "no-cors",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ ...data, sent_at: new Date().toISOString(), from: "Jarvis" }),
  });
}
