// skills.js — "connect any app" through your own iPad Shortcuts.
// You list shortcuts here with a short description. Jarvis tells Gemini about them, and when
// your request fits one, Gemini answers with a hidden command like [[RUN: Jarvis Dark Mode | on]]
// which Jarvis turns into "run that shortcut".
import { load, save } from "./store.js";

const id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
export const getSkills = () => load("skills", []);
export function addSkill(name, desc) {
  const s = { id: id(), name: name.trim(), desc: desc.trim() };
  save("skills", [...getSkills(), s]);
  return s;
}
export const removeSkill = (sid) => save("skills", getSkills().filter((s) => s.id !== sid));

export function skillsPrompt() {
  const list = getSkills();
  if (!list.length) return "";
  return `\nSir has connected these iPad Shortcuts as your skills:\n${list.map((s) => `- "${s.name}": ${s.desc}`).join("\n")}
When Sir's request is best done by one of these, begin your reply with exactly [[RUN: shortcut name | input]] (input may be empty), then one short spoken sentence confirming. Use only names from this list. Never mention the brackets.`;
}

// Find a [[RUN: …]] command in Gemini's reply
export function parseRun(text) {
  const m = text.match(/\[\[\s*RUN:\s*([^|\]]+?)\s*(?:\|\s*([^\]]*?))?\s*\]\]/i);
  if (!m) return null;
  const skill = getSkills().find((s) => s.name.toLowerCase() === m[1].trim().toLowerCase());
  return { skill, name: m[1].trim(), input: (m[2] || "").trim(), rest: text.replace(m[0], "").trim() };
}
