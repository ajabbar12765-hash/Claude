// lists.js — the to-do list and the "memory" facts. Both are saved on this device.
import { load, save } from "./store.js";

const id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const tidy = (t) => {
  t = t.trim().replace(/[.!?]+$/, "");
  return t.charAt(0).toUpperCase() + t.slice(1);
};
const words = (t) => t.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((w) => w.length > 1 && !STOP.has(w));
const STOP = new Set(["the", "my", "to", "a", "an", "of", "and", "on", "for", "do", "is", "it", "that", "item", "thing"]);

// Find the item that best matches what Sir said (spoken words are never exact)
function bestMatch(items, phrase) {
  const p = phrase.toLowerCase().trim();
  const num = p.match(/^(?:number\s*)?(\d+|one|two|three|four|five|six|seven|eight|nine|ten|first|second|third|fourth|fifth|last)(?: one| item)?$/);
  if (num) {
    const map = { one: 1, first: 1, two: 2, second: 2, three: 3, third: 3, four: 4, fourth: 4, five: 5, fifth: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
    const n = num[1] === "last" ? items.length : Number(num[1]) || map[num[1]];
    return items[n - 1] || null;
  }
  let best = null, bestScore = 0;
  const want = words(p);
  for (const it of items) {
    const t = it.text.toLowerCase();
    if (t === p) return it;
    let sc = t.includes(p) || p.includes(t) ? 10 : 0;
    const have = words(t);
    sc += want.filter((w) => have.some((h) => h.startsWith(w) || w.startsWith(h))).length;
    const ratio = want.length ? sc / want.length : 0;
    if (sc > bestScore && (ratio >= 0.5 || sc >= 10)) { best = it; bestScore = sc; }
  }
  return best;
}

// ---------- To-do ----------
export const getTodos = () => load("todos", []);
export function addTodo(text) {
  const item = { id: id(), text: tidy(text) };
  save("todos", [...getTodos(), item]);
  return item;
}
export function removeTodo(phraseOrId) {
  const list = getTodos();
  const item = list.find((t) => t.id === phraseOrId) || bestMatch(list, phraseOrId);
  if (item) save("todos", list.filter((t) => t.id !== item.id));
  return item;
}
export const clearTodos = () => save("todos", []);

// ---------- Memory facts ----------
export const getFacts = () => load("facts", []);
export function addFact(text) {
  const item = { id: id(), text: tidy(text) };
  save("facts", [...getFacts(), item]);
  return item;
}
export function removeFact(phraseOrId) {
  const list = getFacts();
  const item = list.find((t) => t.id === phraseOrId) || bestMatch(list, phraseOrId);
  if (item) save("facts", list.filter((t) => t.id !== item.id));
  return item;
}

// "my favourite colour is blue" → "your favourite colour is blue" (so Jarvis can say it back)
export function toSecondPerson(t) {
  const swap = { i: "you", "i'm": "you're", im: "you're", me: "you", my: "your", mine: "yours", myself: "yourself", am: "are", "i've": "you've", "i'll": "you'll", "i'd": "you'd", was: "was" };
  return t.replace(/\b(i'm|i've|i'll|i'd|im|i|me|my|mine|myself|am)\b/gi, (w) => swap[w.toLowerCase()] || w);
}

// Join a list for speaking: "a, b and c"
export function speakList(items) {
  const t = items.map((i) => i.text || i);
  if (t.length <= 1) return t.join("");
  return t.slice(0, -1).join(", ") + " and " + t[t.length - 1];
}
