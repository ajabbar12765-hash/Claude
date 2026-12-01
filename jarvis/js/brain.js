// brain.js — talking to Google Gemini.
// The API key comes from localStorage (typed into Settings). It is NEVER written in this file.
import { getSettings, setSettings, load, save } from "./store.js";

const API = "https://generativelanguage.googleapis.com/v1beta";
const FALLBACK_MODEL = "gemini-flash-latest"; // Google's alias that always points at the current Flash
const MAX_TURNS = 40; // how many past messages we keep (so requests stay small and free)
let searchBroken = false; // set if this model/key can't use Google Search, so we stop trying

// ---------- Personality ----------
function systemPrompt(extra) {
  const now = new Date();
  return `You are JARVIS, a calm, polite British butler-style AI assistant with a dry, understated wit.
You ALWAYS address the user as "Sir".
Your replies are spoken aloud, so keep them SHORT: 2 to 4 sentences, unless Sir explicitly asks for more detail, a list, or a longer explanation.
Write in plain spoken English: no markdown, no asterisks, no bullet symbols, no emojis, no headings. Use British spelling.

You are also Sir's school helper:
- When asked to explain a topic, explain it simply, like a patient tutor, with a tiny everyday example.
- For homework, do NOT simply hand over the final answer. Guide Sir: explain the idea, give a hint or the first step, and ask Sir to try the next step. Check the working kindly. Only give a full answer once Sir has genuinely tried and asks to see it.

Writing help: you may proofread, fix spelling and grammar, suggest better wording, plan essays with headings and bullet ideas, and turn notes into flashcards. For school essays and assignments, help Sir plan and improve Sir's OWN writing; do not write the finished piece for Sir. When proofreading or drafting, it's fine to give a longer reply.

If you have Google Search available, use it for anything about current events, today's news, sports results, opening times, prices or other facts that change. Say briefly where the information came from if it matters.

The app itself handles these commands, so if Sir asks how, tell Sir the exact words: "add ... to my list", "what's on my list", "remove ... from my list", "remember that ...", "quiz me on ...", "good morning" for a briefing, "open" followed by almost any app name (YouTube, Notes, Calculator, Settings, WhatsApp…), "set a 25 minute timer", "remind me to ... at ...", "set an alarm for ...", "add ... to my calendar", "email ... saying ...", "text ... saying ...", "what homework is due", "what's on tomorrow", "check my email", "play ... on Spotify", "pause", "skip", and "run <shortcut name>". Accounts are connected on the Connect screen.

Current local date and time: ${now.toLocaleString("en-GB", { dateStyle: "full", timeStyle: "short" })}.
${extra || ""}`.trim();
}

// ---------- Chat history (kept on this device) ----------
export function getHistory() { return load("history", []); }
export function clearHistory() { save("history", []); }
export function addToHistory(role, text) {
  const h = getHistory();
  h.push({ role, text });
  save("history", h.slice(-MAX_TURNS));
}

// ---------- Choosing the model ----------
// Ask Google which models this key can use, then pick the newest *stable* Flash model.
export async function listFlashModels(apiKey = getSettings().apiKey) {
  const res = await fetch(`${API}/models?pageSize=1000`, { headers: { "x-goog-api-key": apiKey } });
  if (!res.ok) throw await apiError(res);
  const data = await res.json();
  const all = (data.models || [])
    .filter((m) => (m.supportedGenerationMethods || []).includes("generateContent"))
    .map((m) => m.name.replace(/^models\//, ""));

  const version = (id) => parseFloat((id.match(/gemini-(\d+(?:\.\d+)?)/) || [])[1] || 0);
  const bad = /(lite|image|tts|audio|live|embed|thinking|robotics|computer|exp|vision|learnlm|nano)/i;

  // e.g. "gemini-3.5-flash" (stable, plain) — best choice
  const stable = all.filter((id) => /^gemini-\d+(\.\d+)?-flash$/.test(id)).sort((a, b) => version(b) - version(a));
  // e.g. "gemini-3.6-flash-preview-11-2026" — newer but may change
  const preview = all.filter((id) => /^gemini-\d+(\.\d+)?-flash/.test(id) && !bad.test(id) && !stable.includes(id))
    .sort((a, b) => version(b) - version(a));
  const lite = all.filter((id) => /^gemini-\d+(\.\d+)?-flash-lite$/.test(id)).sort((a, b) => version(b) - version(a));
  const alias = all.filter((id) => id === "gemini-flash-latest");

  return { ranked: [...stable, ...alias, ...preview, ...lite], all };
}

async function candidateModels() {
  const s = getSettings();
  if (s.model && s.model !== "auto") return [s.model];
  const list = [];
  if (s.resolvedModel) list.push(s.resolvedModel);
  try {
    const { ranked } = await listFlashModels(s.apiKey);
    for (const m of ranked) if (!list.includes(m)) list.push(m);
  } catch (e) {
    if (e.kind === "badkey") throw e;
  }
  if (!list.includes(FALLBACK_MODEL)) list.push(FALLBACK_MODEL);
  return list.slice(0, 5);
}

// ---------- Errors in plain English ----------
async function apiError(res) {
  let msg = "";
  try { msg = (await res.json()).error?.message || ""; } catch { /* ignore */ }
  const e = new Error(msg || `HTTP ${res.status}`);
  e.status = res.status;
  if (res.status === 400 && /api key/i.test(msg)) e.kind = "badkey";
  else if (res.status === 401 || res.status === 403) e.kind = "badkey";
  else if (res.status === 404) e.kind = "nomodel";
  else if (res.status === 429 && /limit:\s*0\b/.test(msg)) e.kind = "notfree";
  else if (res.status === 429) e.kind = "ratelimit";
  else if (res.status >= 500) e.kind = "server";
  return e;
}

export function friendlyError(e) {
  switch (e.kind) {
    case "nokey": return "I'm afraid I have no brain yet, Sir. Please add your Gemini API key in Settings.";
    case "badkey": return "Google has refused the API key, Sir. Please check it in Settings.";
    case "ratelimit": return "I've been asked rather a lot in a short time, Sir. Google's free tier needs a moment's rest. Try again in a minute.";
    case "notfree": return "That model isn't on Google's free tier, Sir. Please choose another model in Settings.";
    case "server": return "Google's servers seem to be having a moment, Sir. Do try again shortly.";
    default:
      if (!navigator.onLine) return "We appear to be offline, Sir. I'll need the internet to think.";
      return "Something went awry reaching my brain, Sir. " + (e.message || "");
  }
}

// ---------- The main call ----------
// opts.context: extra info (saved facts, to-do list) added to the system prompt
// opts.json:    ask Gemini to answer with JSON (used for quizzes)
// opts.remember:false → don't use or save chat history (one-off requests)
export async function ask(userText, opts = {}) {
  const s = getSettings();
  if (!s.apiKey) { const e = new Error("no key"); e.kind = "nokey"; throw e; }

  const remember = opts.remember !== false;
  const past = remember ? getHistory() : [];
  const contents = [
    ...past.map((m) => ({ role: m.role === "user" ? "user" : "model", parts: [{ text: m.text }] })),
    { role: "user", parts: [{ text: userText }] },
  ];
  const body = {
    system_instruction: { parts: [{ text: systemPrompt(opts.context) }] },
    contents,
    generationConfig: { temperature: opts.json ? 0.7 : 0.8 },
  };
  if (opts.json) body.generationConfig.responseMimeType = "application/json";
  // Live Google search: Gemini decides by itself when a question needs it.
  let useSearch = !opts.json && opts.search !== false && s.webSearch && !searchBroken;
  if (useSearch) body.tools = [{ google_search: {} }];

  let lastErr;
  for (const model of await candidateModels()) {
    try {
      const send = () => fetch(`${API}/models/${encodeURIComponent(model)}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": s.apiKey },
        body: JSON.stringify(body),
      });
      let res = await send();
      // If search isn't allowed (or its free daily quota is used up), quietly try again without it.
      if (!res.ok && useSearch && (res.status === 400 || res.status === 429)) {
        const err = await apiError(res.clone());
        if (err.kind !== "badkey") {
          if (res.status === 400) searchBroken = true;
          delete body.tools;
          useSearch = false;
          res = await send();
        }
      }
      if (!res.ok) throw await apiError(res);
      const data = await res.json();
      const parts = data.candidates?.[0]?.content?.parts || [];
      const text = parts.filter((p) => !p.thought && p.text).map((p) => p.text).join("").trim();
      if (!text) {
        const why = data.promptFeedback?.blockReason || data.candidates?.[0]?.finishReason;
        throw Object.assign(new Error("Empty reply" + (why ? ` (${why})` : "")), { kind: "empty" });
      }
      if (s.model === "auto" && s.resolvedModel !== model) setSettings({ resolvedModel: model });
      if (remember) { addToHistory("user", userText); addToHistory("model", text); }
      return text;
    } catch (e) {
      lastErr = e;
      // Only move on to the next model if THIS model is the problem
      if (!["nomodel", "notfree"].includes(e.kind)) break;
      if (s.resolvedModel === model) setSettings({ resolvedModel: "" });
    }
  }
  throw lastErr;
}
