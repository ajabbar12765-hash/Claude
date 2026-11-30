// app.js — the "conductor". It connects the buttons on screen to the other files.
import { getSettings, setSettings } from "./store.js";
import { ask, listFlashModels, friendlyError, clearHistory, addToHistory } from "./brain.js";
import { parseIntent } from "./intents.js";
import { getTodos, addTodo, removeTodo, clearTodos, getFacts, addFact, removeFact, toSecondPerson, speakList } from "./lists.js";
import { getWeather, weatherSentence, buildBriefing } from "./weather.js";
import { APPS, findApp, tryOpen, setupCalculator } from "./apps.js";
import {
  SHORTCUTS, looksLikeAction, extractAction, toDate, forShortcuts, forShortcutsTime, spokenWhen,
  shortcutURL, mailURL, smsURL, sampleReminder, sampleAlarm, sampleEvent,
} from "./actions.js";
import { parseDuration, describe, startTimer, cancelTimer, getTimer, remaining, setupTimer, unlockAudio } from "./timer.js";
import { startQuiz, inQuiz, currentQuiz, endQuiz, question, questionSpeech, parseAnswer, answer, next, finalSpeech, LETTERS } from "./quiz.js";
import {
  speak, stopSpeaking, isSpeaking, unlockSpeech, onVoicesReady, englishVoices, pickVoice,
  listen, stopListening, isListening, canListen, listenErrorMessage,
} from "./voice.js";

const $ = (sel) => document.querySelector(sel);

// ---------- Live clock ----------
function tickClock() {
  const now = new Date();
  $("#time").textContent = now.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  $("#date").textContent = now.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
}
tickClock();
setInterval(tickClock, 1000);

// ---------- Status (idle / listening / thinking / speaking) ----------
const STATUS_TEXT = { idle: "ONLINE", listening: "LISTENING", thinking: "THINKING", speaking: "SPEAKING" };
export function setState(state) {
  document.body.classList.remove("idle", "listening", "thinking", "speaking");
  document.body.classList.add(state);
  $("#status-text").textContent = STATUS_TEXT[state] || "ONLINE";
  $("#talk-label").textContent = state === "listening" ? "LISTENING… TAP TO STOP" : "TAP TO TALK";
}

// ---------- Little pop-up message ----------
let toastTimer;
export function toast(msg, ms = 3000) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.add("hidden"), ms);
}

// ---------- Opening / closing the overlay screens ----------
export function openScreen(id) {
  document.querySelectorAll(".screen").forEach((s) => s.classList.add("hidden"));
  $("#" + id).classList.remove("hidden");
  if (id === "settings-screen") { refreshSettingsForm(); refreshModels(); fillVoiceSelect(); }
  if (id === "tools-screen") refreshToolLinks();
}
export function closeScreens() {
  document.querySelectorAll(".screen").forEach((s) => s.classList.add("hidden"));
}
document.querySelectorAll("[data-open]").forEach((b) => b.addEventListener("click", () => openScreen(b.dataset.open)));
document.querySelectorAll("[data-close]").forEach((b) => b.addEventListener("click", closeScreens));
// tapping the dark area outside a sheet also closes it (but not on first launch)
document.querySelectorAll(".screen").forEach((s) =>
  s.addEventListener("click", (e) => { if (e.target === s && getSettings().apiKey) closeScreens(); })
);

// ---------- Settings screen ----------
function refreshSettingsForm() {
  const s = getSettings();
  $("#api-key").value = s.apiKey;
  $("#welcome").classList.toggle("hidden", !!s.apiKey);
  $("#rate").value = s.rate;
  $("#pitch").value = s.pitch;
  $("#rate-val").textContent = Number(s.rate).toFixed(2) + "×";
  $("#pitch-val").textContent = Number(s.pitch).toFixed(2);
  $("#speak-toggle").checked = s.speak;
  $("#search-toggle").checked = s.webSearch;
  $("#key-status").textContent = s.apiKey ? "Key saved on this iPad ✓" : "";
  $("#key-status").className = "small " + (s.apiKey ? "ok" : "");
}

$("#toggle-key").addEventListener("click", () => {
  const input = $("#api-key");
  input.type = input.type === "password" ? "text" : "password";
  $("#toggle-key").textContent = input.type === "password" ? "Show" : "Hide";
});

$("#save-key").addEventListener("click", () => {
  const key = $("#api-key").value.trim();
  if (!key) {
    $("#key-status").textContent = "Please paste a key first, Sir.";
    $("#key-status").className = "small err";
    return;
  }
  setSettings({ apiKey: key, resolvedModel: "" });
  $("#key-status").textContent = "Key saved on this iPad ✓";
  $("#key-status").className = "small ok";
  $("#welcome").classList.add("hidden");
  document.dispatchEvent(new CustomEvent("jarvis:key-saved"));
});

$("#rate").addEventListener("input", (e) => {
  setSettings({ rate: Number(e.target.value) });
  $("#rate-val").textContent = Number(e.target.value).toFixed(2) + "×";
});
$("#pitch").addEventListener("input", (e) => {
  setSettings({ pitch: Number(e.target.value) });
  $("#pitch-val").textContent = Number(e.target.value).toFixed(2);
});
$("#speak-toggle").addEventListener("change", (e) => setSettings({ speak: e.target.checked }));
$("#search-toggle").addEventListener("change", (e) => setSettings({ webSearch: e.target.checked }));

// ---------- Model picker ----------
async function refreshModels() {
  const s = getSettings();
  const sel = $("#model-select");
  const status = $("#model-status");
  if (!s.apiKey) { status.textContent = ""; return; }
  status.textContent = "Checking which models your key can use…";
  try {
    const { ranked } = await listFlashModels(s.apiKey);
    sel.innerHTML = `<option value="auto">Automatic (newest free Flash)</option>` +
      ranked.map((m) => `<option value="${m}">${m}</option>`).join("");
    sel.value = ranked.includes(s.model) || s.model === "auto" ? s.model : "auto";
    status.textContent = s.model === "auto"
      ? `Automatic will use: ${s.resolvedModel || ranked[0] || "gemini-flash-latest"}`
      : `Using: ${s.model}`;
    status.className = "small ok";
  } catch (e) {
    status.textContent = friendlyError(e);
    status.className = "small err";
  }
}
$("#model-select").addEventListener("change", (e) => {
  setSettings({ model: e.target.value, resolvedModel: "" });
  refreshModels();
});
document.addEventListener("jarvis:key-saved", refreshModels);

$("#clear-chat").addEventListener("click", () => {
  clearHistory();
  toast("Fresh start, Sir. I've forgotten our conversation (but not your saved memories).");
});

// ---------- Handling what Sir says or types ----------
let busy = false;
export function showReply(text) { $("#reply").textContent = text; $("#reply").scrollTop = 0; }
export function showHeard(text) { $("#heard").textContent = text || ""; }

// Show a reply AND say it out loud (if speaking is switched on)
let ampLoop = 0;
export async function say(text) {
  showReply(text);
  if (!getSettings().speak) { setState("idle"); return; }
  let amp = 0, lastWord = 0;
  const root = document.documentElement;
  const animate = () => {
    // words make the core "jump"; between words it gently settles
    if (performance.now() - lastWord > 450) amp = Math.max(amp, Math.random() * 0.35); // fallback flicker
    amp *= 0.86;
    root.style.setProperty("--amp", amp.toFixed(3));
    ampLoop = requestAnimationFrame(animate);
  };
  const done = () => { cancelAnimationFrame(ampLoop); root.style.setProperty("--amp", 0); setState("idle"); };
  try {
    await speak(text, {
      onStart: () => { setState("speaking"); cancelAnimationFrame(ampLoop); animate(); },
      onWord: () => { amp = 1; lastWord = performance.now(); },
      onEnd: done,
    });
  } catch {
    done(); // if the voice fails, the text reply is still on screen
  }
}

async function handle(text) {
  text = (text || "").trim();
  if (!text || busy) return;
  busy = true;
  showHeard(text);
  hideOpenFallback();
  setState("thinking");
  try {
    // 1) Answering a quiz question?
    if (inQuiz() && !currentQuiz().answered) {
      const choice = parseAnswer(text);
      if (choice >= 0) { busy = false; return await answerQuiz(choice); }
    }
    // 2) A built-in command (to-do, memory, apps…)?
    const intent = parseIntent(text);
    const handled = intent ? await runIntent(intent, text) : false;
    if (handled) return;
    // 3) Something to DO (reminder, alarm, calendar, email, text)?
    if (looksLikeAction(text) && (await doAction(text))) return;
    // 4) Otherwise, chat with Gemini
    const answer = await ask(text, { context: buildContext() });
    busy = false;
    await say(answer);
  } catch (e) {
    busy = false;
    await say(friendlyError(e));
    if (e.kind === "nokey" || e.kind === "badkey") openScreen("settings-screen");
  } finally {
    busy = false;
    if (!isSpeaking() && !isListening() && document.body.classList.contains("thinking")) setState("idle");
  }
}

// Saying something that came from a built-in command, and noting it in the chat history
// so Gemini knows it happened ("what did I just add?" still works).
async function reply(userText, text) {
  addToHistory("user", userText);
  addToHistory("model", text);
  busy = false;
  await say(text);
}

async function runIntent(intent, userText) {
  switch (intent.type) {
    case "briefing":
      await briefing(userText);
      return true;

    case "weather": {
      try { await reply(userText, weatherSentence(await getWeather())); }
      catch { await reply(userText, "I'm afraid I can't reach the weather service, or I'm not allowed to know where we are, Sir."); }
      return true;
    }

    case "todo-add": {
      const item = addTodo(intent.text);
      renderTodos();
      await reply(userText, `Very good, Sir. I've added "${item.text}" to your list.`);
      return true;
    }
    case "todo-read": {
      const list = getTodos();
      await reply(userText, !list.length
        ? "Your list is empty, Sir. Either you're remarkably efficient, or something has been forgotten."
        : list.length === 1 ? `Just one thing, Sir: ${list[0].text}.` : `You have ${list.length} things on your list: ${speakList(list)}.`);
      return true;
    }
    case "todo-remove": {
      const gone = removeTodo(intent.text);
      if (!gone && !/list|done|finished|completed|tick|cross/i.test(userText)) return false; // probably not about the list
      renderTodos();
      await reply(userText, gone ? `Done. "${gone.text}" is off your list, Sir.` : `I couldn't find "${intent.text}" on your list, Sir.`);
      return true;
    }
    case "todo-clear":
      clearTodos(); renderTodos();
      await reply(userText, "Your list has been wiped clean, Sir. A fresh start.");
      return true;

    case "memory-add": {
      const fact = addFact(intent.text);
      renderFacts();
      await reply(userText, `Noted, Sir. I'll remember that ${toSecondPerson(fact.text.charAt(0).toLowerCase() + fact.text.slice(1))}.`);
      return true;
    }
    case "memory-remove": {
      const gone = removeFact(intent.text);
      renderFacts();
      await reply(userText, gone ? "Consider it forgotten, Sir." : "I don't believe I was remembering that, Sir.");
      return true;
    }
    case "memory-read": {
      const facts = getFacts();
      await reply(userText, facts.length
        ? `Here's what I know, Sir: ${speakList(facts.map((f) => toSecondPerson(f.text)))}.`
        : "You haven't asked me to remember anything yet, Sir. Just say, remember that, followed by the fact.");
      return true;
    }

    case "quiz":
      busy = false;
      await beginQuiz(intent.topic, userText);
      return true;
    case "quiz-stop":
      if (!inQuiz()) return false;
      stopQuiz();
      await reply(userText, "Quiz abandoned, Sir. We'll call it a draw.");
      return true;

    case "open": {
      const app = findApp(intent.app);
      if (!app) return false; // "open the pod bay doors" → let Gemini be witty
      busy = false;
      await openApp(app, true);
      return true;
    }

    case "timer-start": {
      const secs = parseDuration(intent.text);
      if (!secs) { await reply(userText, "For how long, Sir? Say, for example, set a 25 minute timer."); return true; }
      startTimer(secs);
      await reply(userText, `Timer set for ${describe(secs)}, Sir. Do keep me open on screen so I can tell you when it's done.`);
      return true;
    }
    case "timer-cancel":
      if (!getTimer()) { await reply(userText, "There's no timer running, Sir."); return true; }
      cancelTimer();
      await reply(userText, "Timer cancelled, Sir.");
      return true;
    case "timer-check": {
      const left = remaining();
      await reply(userText, left === null ? "There's no timer running, Sir." : `${describe(left)} to go, Sir.`);
      return true;
    }

    case "hush":
      stopSpeaking(); setState("idle");
      return true;
  }
  return false;
}

// ---------- Daily briefing ----------
async function briefing(userText = "Good morning") {
  setState("thinking");
  showReply("Preparing your briefing, Sir…");
  const text = await buildBriefing();
  await reply(userText, text);
}
document.querySelector('[data-action="briefing"]').addEventListener("click", () => {
  unlockSpeech();
  if (busy) return;
  busy = true;
  showHeard("Briefing");
  briefing("Give me my briefing").finally(() => { busy = false; });
});

// ---------- Apps ----------
// The link that opens an app: its own link, or (for Calculator, Settings\u2026) a Shortcut.
const appLink = (a) => a.url || shortcutURL(a.shortcut, "", { comeBack: false });

function renderApps() {
  $("#apps").innerHTML = APPS.map((a) =>
    `<a class="app" href="${escapeHtml(appLink(a))}" data-app="${a.key}"><span class="ico">${a.icon}\uFE0E</span>${a.name}</a>`
  ).join("");
}
renderApps();
// Tapping an app button: the link opens the app directly (Safari allows that because you tapped).
// For Shortcut-powered apps, if we're still here after a moment, offer help.
$("#apps").addEventListener("click", (e) => {
  const el = e.target.closest("[data-app]");
  if (!el) return;
  const app = APPS.find((a) => a.key === el.dataset.app);
  if (app.shortcut) setTimeout(() => { if (!document.hidden) offerShortcutHelp(app); }, 2500);
});

function offerShortcutHelp(app) {
  showButtons([
    { label: `${app.icon}\uFE0E Try ${app.name} again`, url: appLink(app) },
    ...(app.key === "calculator" ? [{ label: "Use Jarvis's calculator", url: "#calc", secondary: true }] : []),
    { label: "Setup help", url: "#tools", secondary: true },
  ]);
  showReply(`If nothing opened, Sir, the "${app.shortcut}" shortcut probably isn't set up yet. Tap Setup help, it takes about a minute.`);
}

function hideOpenFallback() { $("#open-fallback").classList.add("hidden"); }
// Show big buttons, e.g. [{ label: "✉ Open in Mail", url: "mailto:…" }]
function showButtons(buttons) {
  const box = $("#open-fallback");
  box.innerHTML = buttons.map((b) =>
    `<a href="${escapeHtml(b.url)}" class="${b.secondary ? "secondary" : ""}">${escapeHtml(b.label)}</a>`).join("");
  box.classList.remove("hidden");
}
function showOpenFallback(app) {
  showButtons([{ label: `${app.icon}︎ Tap to open ${app.name}`, url: appLink(app) }]);
}

// ---------- Getting things done (Shortcuts, Mail, Messages) ----------
// Returns true if handled, false if it turned out to be ordinary chat.
async function doAction(userText) {
  const a = await extractAction(userText);
  const when = toDate(a.date, a.time);
  const title = (a.title || "").trim();

  switch (a.action) {
    case "reminder": {
      if (!when) {
        // No time given → it's really a to-do
        const item = addTodo(title || userText);
        renderTodos();
        await reply(userText, `You didn't give me a time, Sir, so I've put "${item.text}" on your to-do list. Say a time if you'd like a proper reminder.`);
        return true;
      }
      const url = shortcutURL(SHORTCUTS.reminder, { title: title || "Reminder", when: forShortcuts(when) });
      await reply(userText, `Very good, Sir. I'll remind you to ${lowerFirst(title)} ${spokenWhen(when)}.`);
      await runShortcut(url, "Reminder");
      return true;
    }
    case "alarm": {
      if (!a.time) { await reply(userText, "For what time, Sir? Say, for example, set an alarm for 6:45."); return true; }
      const at = toDate(a.date, a.time);
      const url = shortcutURL(SHORTCUTS.alarm, forShortcutsTime(at));
      await reply(userText, `Alarm set for ${at.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true }).toLowerCase()}, Sir. I do hope you'll actually get up.`);
      await runShortcut(url, "Alarm");
      return true;
    }
    case "event": {
      if (!when) { await reply(userText, `When is "${title || "it"}", Sir? Give me a day and a time.`); return true; }
      const end = new Date(when.getTime() + (Number(a.durationMinutes) || 60) * 60000);
      const url = shortcutURL(SHORTCUTS.event, { title: title || "Event", start: forShortcuts(when), end: forShortcuts(end) });
      await reply(userText, `Added "${title}" to your calendar for ${spokenWhen(when)}, Sir.`);
      await runShortcut(url, "Calendar");
      return true;
    }
    case "email":
    case "message": {
      if (!a.body) return false;
      const isEmail = a.action === "email";
      const who = a.to ? ` to ${a.to}` : "";
      const draft = isEmail ? `Subject: ${a.subject || ""}\n\n${a.body}` : a.body;
      addToHistory("user", userText);
      addToHistory("model", `(Drafted ${isEmail ? "an email" : "a text"}${who}: ${draft})`);
      busy = false;
      await say(`I've drafted ${isEmail ? "an email" : "a message"}${who}, Sir. Have a read, then tap the button to ${isEmail ? "open it in Mail" : "open it in Messages"} and send it yourself.`);
      showReply(draft);
      const needsPick = a.to && !(isEmail ? /@/.test(a.to) : /\d{6,}/.test(a.to));
      showButtons([
        { label: isEmail ? "✉︎ Open in Mail" : "✆︎ Open in Messages", url: isEmail ? mailURL(a.to, a.subject, a.body) : smsURL(a.to, a.body) },
      ]);
      if (needsPick) toast(`Pick ${a.to} as the recipient once it opens.`, 5000);
      return true;
    }
    default:
      return false; // "none" → just chat
  }
}
const lowerFirst = (s) => (s ? s.charAt(0).toLowerCase() + s.slice(1) : s);

// Run a shortcut; if Safari blocks the jump, show a button to tap instead.
async function runShortcut(url, label) {
  const left = await tryOpen(url);
  if (!left) {
    showButtons([{ label: `⚡︎ Tap to add ${label}`, url }, { label: "Setup help", url: "#tools" , secondary: true }]);
  }
}
$("#open-fallback").addEventListener("click", (e) => {
  const a = e.target.closest("a");
  if (a && a.getAttribute("href") === "#tools") { e.preventDefault(); openScreen("tools-screen"); }
  else if (a && a.getAttribute("href") === "#calc") { e.preventDefault(); hideOpenFallback(); openScreen("calc-screen"); }
  else if (a) setTimeout(hideOpenFallback, 1500);
});

// Work Tools screen: make the Test buttons real links (tapping a link is always allowed)
function refreshToolLinks() {
  document.querySelector('[data-test="alarm"]').href = shortcutURL(SHORTCUTS.alarm, sampleAlarm());
  document.querySelector('[data-test="reminder"]').href = shortcutURL(SHORTCUTS.reminder, sampleReminder());
  document.querySelector('[data-test="event"]').href = shortcutURL(SHORTCUTS.event, sampleEvent());
  document.querySelector('[data-test="calculator"]').href = shortcutURL("Jarvis Calculator", "", { comeBack: false });
  document.querySelector('[data-test="settings"]').href = shortcutURL("Jarvis Settings", "", { comeBack: false });
}

// ---------- Copy the reply (handy for writing help) ----------
$("#copy-reply").addEventListener("click", async () => {
  const text = $("#reply").textContent;
  try {
    await navigator.clipboard.writeText(text);
    toast("Copied, Sir.");
  } catch {
    const r = document.createRange(); r.selectNodeContents($("#reply"));
    const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
    toast("Selected. Tap Copy in the menu.");
  }
});

async function openApp(app, fromVoice) {
  await say(app.custom
    ? `I don't have a direct link to ${app.name}, Sir, so I'm asking your "${app.shortcut}" shortcut to open it.`
    : `Opening ${app.name}, Sir.`);
  const left = await tryOpen(appLink(app));
  if (left || !fromVoice) return;
  if (app.shortcut) offerShortcutHelp(app);
  else {
    showOpenFallback(app);
    showReply(`Safari wants you to tap to open ${app.name}, Sir. Use the button below. (If it says the address is invalid, the app isn't installed.)`);
  }
}

// ---------- Quiz ----------
async function beginQuiz(topic, userText) {
  if (!topic) {
    await reply(userText, "Delighted, Sir. What topic shall I quiz you on? Say, for example, quiz me on the solar system.");
    return;
  }
  setState("thinking");
  showReply(`Preparing a quiz on ${topic}…`);
  try {
    await startQuiz(topic);
  } catch (e) {
    setState("idle");
    await say(e.kind ? friendlyError(e) : "I'm afraid I fumbled the quiz cards, Sir. Shall we try that again?");
    return;
  }
  addToHistory("user", userText);
  addToHistory("model", `(Started a ${currentQuiz().questions.length}-question quiz on ${currentQuiz().topic}.)`);
  await askQuestion(`Right then, Sir. ${currentQuiz().questions.length} questions on ${currentQuiz().topic}. `);
}

async function askQuestion(prefix = "") {
  const q = question();
  const qz = currentQuiz();
  $("#quiz").classList.remove("hidden");
  $("#quiz-progress").textContent = `QUESTION ${qz.index + 1} / ${qz.questions.length} · SCORE ${qz.score}`;
  $("#quiz-options").innerHTML = q.options.map((o, i) =>
    `<button class="quiz-opt" data-i="${i}"><b>${LETTERS[i]}</b>${escapeHtml(o)}</button>`).join("");
  const speech = prefix + questionSpeech();
  showReply(`Q${qz.index + 1}. ${q.q}`);
  await say(speech);
  showReply(`Q${qz.index + 1}. ${q.q}`); // keep the question on screen (say() shows the spoken text)
}

async function answerQuiz(choice) {
  if (!inQuiz() || currentQuiz().answered) return;
  const res = answer(choice);
  document.querySelectorAll(".quiz-opt").forEach((b) => {
    b.disabled = true;
    const i = Number(b.dataset.i);
    if (i === res.rightIndex) b.classList.add("right");
    else if (i === choice) b.classList.add("wrong");
  });
  $("#quiz-progress").textContent = `QUESTION ${currentQuiz().index + 1} / ${currentQuiz().questions.length} · SCORE ${currentQuiz().score}`;
  await say(res.speech);
  if (res.done) {
    const end = finalSpeech();
    addToHistory("model", `(Quiz finished. ${end})`);
    stopQuiz();
    await say(end);
  } else {
    next();
    await askQuestion();
  }
}

function stopQuiz() {
  endQuiz();
  $("#quiz").classList.add("hidden");
  $("#quiz-options").innerHTML = "";
}
$("#quiz-options").addEventListener("click", (e) => {
  const b = e.target.closest(".quiz-opt");
  if (b && !b.disabled) { unlockSpeech(); stopSpeaking(); answerQuiz(Number(b.dataset.i)); }
});
$("#quiz-stop").addEventListener("click", () => { stopSpeaking(); stopQuiz(); say("Quiz abandoned, Sir."); });

// ---------- To-do + Memory screens ----------
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function renderList(el, items, emptyText) {
  el.innerHTML = items.length
    ? items.map((i) => `<li><span class="txt">${escapeHtml(i.text)}</span><button data-id="${i.id}" aria-label="Delete">✕</button></li>`).join("")
    : `<li class="empty">${emptyText}</li>`;
}
function renderTodos() { renderList($("#todo-list"), getTodos(), "Nothing on your list, Sir."); }
function renderFacts() { renderList($("#memory-list"), getFacts(), "I don't know anything about you yet, Sir."); }
renderTodos();
renderFacts();

$("#todo-list").addEventListener("click", (e) => { const b = e.target.closest("button[data-id]"); if (b) { removeTodo(b.dataset.id); renderTodos(); } });
$("#memory-list").addEventListener("click", (e) => { const b = e.target.closest("button[data-id]"); if (b) { removeFact(b.dataset.id); renderFacts(); } });
$("#todo-form").addEventListener("submit", (e) => {
  e.preventDefault(); const v = $("#todo-input").value.trim(); if (v) { addTodo(v); $("#todo-input").value = ""; renderTodos(); }
});
$("#memory-form").addEventListener("submit", (e) => {
  e.preventDefault(); const v = $("#memory-input").value.trim(); if (v) { addFact(v); $("#memory-input").value = ""; renderFacts(); }
});

setupCalculator($("#calc-display"), $("#calc-keys"));

// ---------- Tap to talk ----------
async function toggleListening() {
  unlockSpeech();
  if (isListening()) { stopListening(); return; }
  if (isSpeaking()) stopSpeaking(); // tap while he's talking = interrupt him
  if (busy) return;
  if (!canListen) {
    showReply(listenErrorMessage({ code: "unsupported" }));
    $("#text-input").focus();
    return;
  }
  setState("listening");
  showHeard("");
  try {
    const heard = await listen({ onInterim: (t) => showHeard(t) });
    setState("idle");
    if (heard) handle(heard);
    else showReply("I didn't catch anything, Sir. Tap and try again whenever you're ready.");
  } catch (e) {
    setState("idle");
    showReply(listenErrorMessage(e));
  }
}
$("#talk").addEventListener("click", toggleListening);
$("#core").addEventListener("click", toggleListening);
// Any first tap anywhere unlocks speech on iPad
document.addEventListener("touchend", unlockSpeech, { once: true });
document.addEventListener("click", unlockSpeech, { once: true });
// ...and sound for the timer chime (every tap, in case iPad suspended it)
document.addEventListener("touchend", unlockAudio);
document.addEventListener("click", unlockAudio);

// ---------- Timer ----------
setupTimer($("#timer"), (t) => {
  say(`Sir, your timer for ${describe(t.total)} has finished.`);
});

// ---------- Voice settings ----------
function fillVoiceSelect() {
  const sel = $("#voice-select");
  const s = getSettings();
  const list = englishVoices();
  const best = pickVoice();
  sel.innerHTML = `<option value="">Automatic${best ? " — " + best.name + " (" + best.lang + ")" : ""}</option>` +
    list.map((v) => `<option value="${v.voiceURI.replace(/"/g, "&quot;")}">${v.name} (${v.lang})</option>`).join("");
  sel.value = s.voiceURI && list.some((v) => v.voiceURI === s.voiceURI) ? s.voiceURI : "";
}
onVoicesReady(fillVoiceSelect);
$("#voice-select").addEventListener("change", (e) => { setSettings({ voiceURI: e.target.value }); fillVoiceSelect(); });
$("#test-voice").addEventListener("click", () => {
  unlockSpeech();
  const was = getSettings().speak;
  setSettings({ speak: true });
  say("Good evening, Sir. All systems are operational, and the tea is, regrettably, imaginary.")
    .finally(() => setSettings({ speak: was }));
});
// Extra things Jarvis should know with every message: saved facts + the to-do list
function buildContext() {
  const facts = getFacts();
  const todos = getTodos();
  let c = "";
  if (facts.length) c += `\nFacts Sir asked you to remember (written from Sir's point of view, so "my" means Sir's):\n- ${facts.map((f) => f.text).join("\n- ")}\nUse these naturally when relevant; don't list them unprompted.`;
  c += todos.length ? `\nSir's current to-do list: ${todos.map((t) => t.text).join("; ")}.` : "\nSir's to-do list is empty.";
  if (inQuiz()) c += `\nA quiz on ${currentQuiz().topic} is in progress; the current question is: "${question().q}". Do not reveal the answer — give a hint if asked.`;
  return c;
}

$("#text-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const input = $("#text-input");
  const text = input.value;
  input.value = "";
  input.blur(); // hide the iPad keyboard
  handle(text);
});

// ---------- First launch: no key yet → show Settings ----------
if (!getSettings().apiKey) openScreen("settings-screen");

setState("idle");

// ---------- Install helper (lets JARVIS open even when offline) ----------
if ("serviceWorker" in navigator && location.protocol === "https:") {
  navigator.serviceWorker.register("sw.js").catch(() => { /* not essential */ });
}
