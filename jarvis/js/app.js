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
import * as G from "./google.js";
import * as Spotify from "./spotify.js";
import { getSkills, addSkill, removeSkill, skillsPrompt, parseRun, sendWebhook, hasSkill } from "./skills.js";
import { RECIPES, GROUPS } from "./library.js";
import { parseDuration, describe, startTimer, cancelTimer, getTimer, remaining, setupTimer, unlockAudio } from "./timer.js";
import { startQuiz, inQuiz, currentQuiz, endQuiz, question, questionSpeech, parseAnswer, answer, next, finalSpeech, LETTERS } from "./quiz.js";
import {
  speak, stopSpeaking, isSpeaking, unlockSpeech, onVoicesReady, englishVoices, pickVoice,
  listen, stopListening, isListening, canListen, listenErrorMessage,
} from "./voice.js";

const $ = (sel) => document.querySelector(sel);
// A line icon from the set in index.html, e.g. icon("mail")
const icon = (name) => `<svg class="i" aria-hidden="true"><use href="#i-${name}"/></svg>`;

// iPad: after the keyboard closes, put the page back where it was (stops the layout "sticking" shifted)
document.addEventListener("focusout", (e) => {
  if (e.target.matches("input, select, textarea")) setTimeout(() => { if (!document.activeElement?.matches("input, select, textarea")) window.scrollTo(0, 0); }, 50);
});

// ---------- Live clock ----------
function tickClock() {
  const now = new Date();
  $("#time").textContent = now.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  $("#date").textContent = now.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
}
tickClock();
setInterval(tickClock, 1000);

// ---------- Status (idle / listening / thinking / speaking) ----------
const STATUS_TEXT = { idle: "Ready", listening: "Listening", thinking: "Thinking", speaking: "Speaking" };
export function setState(state) {
  document.body.classList.remove("idle", "listening", "thinking", "speaking");
  document.body.classList.add(state);
  $("#status-text").textContent = STATUS_TEXT[state] || "Ready";
  $("#talk-label").textContent = state === "listening" ? "Listening, tap to stop" : "Tap to talk";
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
  document.body.classList.add("screen-open"); // pauses the rings while a screen is open
  if (id === "settings-screen") { refreshSettingsForm(); refreshModels(); fillVoiceSelect(); }
  if (id === "tools-screen") refreshToolLinks();
  if (id === "connect-screen") refreshConnect();
}
export function closeScreens() {
  document.querySelectorAll(".screen").forEach((s) => s.classList.add("hidden"));
  document.body.classList.remove("screen-open");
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
  const root = $("#core"); // only the rings react, so the rest of the page is not redrawn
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
    const run = parseRun(answer); // Gemini chose one of Sir's skills
    if (run) {
      await say(run.rest || "Right away, Sir.");
      await runSkill(run.skill || { name: run.name }, run.input, text);
      return;
    }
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

    case "homework":
      await withGoogle("classroom", userText, async () => {
        showReply("Checking Classroom…");
        const list = await G.homework();
        await reply(userText, homeworkSpeech(list));
      });
      return true;

    case "calendar-read": {
      if (!G.serviceOn("calendar")) return false;
      await withGoogle("calendar", userText, async () => {
        const r = calendarRange(intent.text);
        const evs = await G.events(r.from, r.to);
        await reply(userText, calendarSpeech(evs, r));
      });
      return true;
    }

    case "email-read":
      await withGoogle("gmail", userText, async () => {
        const { mails, total } = await G.unreadEmails();
        if (!mails.length) { await reply(userText, "No new emails in the last few days, Sir. Blissful quiet."); return; }
        const list = mails.slice(0, 4).map((m) => `from ${m.from}: ${m.subject}`);
        await reply(userText, `You have ${total > mails.length ? "about " + total : mails.length} unread email${mails.length > 1 ? "s" : ""}, Sir. ${speakList(list).replace(/^f/, "F")}.`);
      });
      return true;

    case "music":
      await music(intent, userText);
      return true;

    case "run-shortcut": {
      const spoken = intent.name.toLowerCase();
      const skill = getSkills().find((s) => s.name.toLowerCase() === spoken) ||
        getSkills().find((s) => s.name.toLowerCase().includes(spoken) || spoken.includes(s.name.toLowerCase()));
      const name = skill ? skill.name : intent.name;
      await reply(userText, `Running ${name}, Sir.`);
      await runSkill(skill || { name }, "", userText);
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
    `<a class="app" href="${escapeHtml(appLink(a))}" data-app="${a.key}">${icon(a.icon)}${a.name}</a>`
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
    { icon: app.icon, label: `Try ${app.name} again`, url: appLink(app) },
    ...(app.key === "calculator" ? [{ label: "Use Jarvis's calculator", url: "#calc", secondary: true }] : []),
    { label: "Setup help", url: "#tools", secondary: true },
  ]);
  showReply(`If nothing opened, Sir, the "${app.shortcut}" shortcut probably isn't set up yet. Tap Setup help, it takes about a minute.`);
}

function hideOpenFallback() { $("#open-fallback").classList.add("hidden"); }
// Show big buttons, e.g. [{ icon: "mail", label: "Open in Mail", url: "mailto:…" }]
function showButtons(buttons) {
  const box = $("#open-fallback");
  box.innerHTML = buttons.map((b) =>
    `<a href="${escapeHtml(b.url)}" class="${b.secondary ? "secondary" : ""}">${b.icon ? icon(b.icon) : ""}${escapeHtml(b.label)}</a>`).join("");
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
      if (G.serviceOn("calendar")) {
        // Google Calendar is connected: add it directly, no Shortcut needed
        await withGoogle("calendar", userText, async () => {
          await G.addEvent(title || "Event", when, end);
          await reply(userText, `Added "${title}" to your Google Calendar for ${spokenWhen(when)}, Sir.`);
        });
        return true;
      }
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
        { icon: isEmail ? "mail" : "message", label: isEmail ? "Open in Mail" : "Open in Messages", url: isEmail ? mailURL(a.to, a.subject, a.body) : smsURL(a.to, a.body) },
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
async function runShortcut(url, label, buttonText) {
  const left = await tryOpen(url);
  if (!left) {
    showButtons([{ icon: "zap", label: buttonText || "Tap to add " + label, url }, { label: "Setup help", url: "#tools" , secondary: true }]);
  }
}
$("#open-fallback").addEventListener("click", (e) => {
  const a = e.target.closest("a");
  const href = a && a.getAttribute("href");
  if (href === "#tools") { e.preventDefault(); openScreen("tools-screen"); }
  else if (href === "#connect") { e.preventDefault(); hideOpenFallback(); openScreen("connect-screen"); }
  else if (href === "#google") {
    // This tap lets Google show its sign-in window to renew Jarvis's pass
    e.preventDefault();
    G.connect().then(() => {
      hideOpenFallback();
      const retry = pendingGoogle; pendingGoogle = null;
      if (retry) retry();
    }).catch((err) => toast(err.message, 5000));
  }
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
    ? items.map((i) => `<li><span class="txt">${escapeHtml(i.text)}</span><button data-id="${i.id}" aria-label="Delete">${icon("x")}</button></li>`).join("")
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

// =====================================================================
//  Connected accounts: Google (Classroom, Calendar, Gmail), Spotify, Skills
// =====================================================================
const GOOGLE_NAMES = { classroom: "Google Classroom", calendar: "Google Calendar", gmail: "Gmail" };
let pendingGoogle = null;

// Run something that needs Google; handles "not connected" and "pass expired" for you.
async function withGoogle(service, userText, fn) {
  if (!G.serviceOn(service)) {
    await reply(userText, `${GOOGLE_NAMES[service]} isn't connected yet, Sir. Tap Connect at the bottom of the screen and I'll walk you through it.`);
    showButtons([{ icon: "plug", label: "Connect apps", url: "#connect" }]);
    return;
  }
  try {
    await fn();
  } catch (e) {
    if (e.kind === "google-auth") {
      // Google passes last an hour, and Safari needs a tap to renew one.
      pendingGoogle = () => withGoogle(service, userText, fn).catch((err) => say(friendlyError(err)));
      busy = false;
      await say("Google needs a quick tap to renew my pass, Sir. Tap the button and I'll carry on.");
      showButtons([{ icon: "key", label: "Tap to reconnect Google", url: "#google" }]);
      return;
    }
    if (e.kind === "google-forbidden") {
      await reply(userText, `Google said no, Sir: ${e.message} If this is a school account, the school may block outside apps.`);
      return;
    }
    throw e;
  }
}

function spokenDay(d) {
  const now = new Date();
  const day0 = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day0(d) - day0(now)) / 86400000);
  if (diff === 0) return "today";
  if (diff === 1) return "tomorrow";
  if (diff === -1) return "yesterday";
  if (diff > 1 && diff < 7) return d.toLocaleDateString("en-GB", { weekday: "long" });
  return d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
}
const timeWords = (d) => d.toLocaleTimeString("en-US", { hour: "numeric", minute: d.getMinutes() ? "2-digit" : undefined, hour12: true }).toLowerCase();

function homeworkSpeech(list) {
  if (!list.length) return "Nothing outstanding in Classroom, Sir. Either you're on top of things, or your teachers are feeling generous.";
  const now = Date.now();
  const overdue = list.filter((w) => w.due < now);
  const soon = list.filter((w) => w.due >= now);
  const parts = [];
  if (overdue.length) parts.push(`${overdue.length} piece${overdue.length > 1 ? "s are" : " is"} overdue: ${speakList(overdue.slice(0, 3).map((w) => `${w.title} for ${w.course}`))}.`);
  if (soon.length) parts.push(`Coming up: ${speakList(soon.slice(0, 5).map((w) => `${w.title} for ${w.course}, due ${spokenDay(w.due)}`))}.`);
  if (soon.length > 5) parts.push(`And ${soon.length - 5} more after that.`);
  return parts.join(" ") + (overdue.length ? " I'd tackle the overdue ones first, Sir." : "");
}

function calendarRange(text) {
  const now = new Date();
  const sod = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const days = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
  const dayIdx = days.findIndex((d) => text.includes(d));
  if (/tomorrow/.test(text)) return { from: addDays(sod(now), 1), to: addDays(sod(now), 2), label: "tomorrow" };
  if (/weekend/.test(text)) {
    if (now.getDay() === 0) return { from: now, to: addDays(sod(now), 1), label: "for the rest of the weekend" };
    const sat = addDays(sod(now), 6 - now.getDay());
    return { from: sat < now ? now : sat, to: addDays(sat, 2), label: "this weekend" };
  }
  if (/next week/.test(text)) { const mon = addDays(sod(now), ((8 - now.getDay()) % 7) || 7); return { from: mon, to: addDays(mon, 7), label: "next week" }; }
  if (/week/.test(text)) return { from: now, to: addDays(sod(now), 7), label: "in the next seven days" };
  if (dayIdx >= 0) {
    const d = addDays(sod(now), (dayIdx - now.getDay() + 7) % 7);
    return { from: d < now ? now : d, to: addDays(d, 1), label: `on ${days[dayIdx][0].toUpperCase() + days[dayIdx].slice(1)}` };
  }
  return { from: now, to: addDays(sod(now), 1), label: "for the rest of today" };
}

function calendarSpeech(evs, r) {
  if (!evs.length) return `Nothing on your calendar ${r.label}, Sir. A clean slate.`;
  const multiDay = r.to - r.from > 86400000 * 1.5;
  const items = evs.slice(0, 6).map((e) => {
    const when = e.allDay ? (multiDay ? spokenDay(e.start) : "all day")
      : (multiDay ? `${spokenDay(e.start)} at ${timeWords(e.start)}` : `at ${timeWords(e.start)}`);
    return `${e.title} ${when}`;
  });
  return `${r.label[0].toUpperCase() + r.label.slice(1)} you have ${speakList(items)}.` + (evs.length > 6 ? ` Plus ${evs.length - 6} more.` : "");
}

async function music(intent, userText) {
  if (!Spotify.isConnected()) {
    if (intent.cmd === "pause") { stopSpeaking(); setState("idle"); return; }
    await reply(userText, "Spotify isn't connected yet, Sir, so I'll simply open the app. Connect it on the Connect screen and I can play, pause and skip for you.");
    await openApp(APPS.find((a) => a.key === "spotify"), true);
    return;
  }
  try {
    switch (intent.cmd) {
      case "play": await Spotify.play(); await reply(userText, "Resuming your music, Sir."); break;
      case "pause": await Spotify.pause(); await reply(userText, "Paused, Sir."); break;
      case "next": await Spotify.next(); await reply(userText, "Skipping ahead, Sir."); break;
      case "previous": await Spotify.previous(); await reply(userText, "Going back one, Sir."); break;
      case "now": {
        const n = await Spotify.nowPlaying();
        await reply(userText, n ? `This is ${n.name} by ${n.by}, Sir.` : "Nothing is playing at the moment, Sir.");
        break;
      }
      case "search": {
        showReply(`Finding ${intent.query} on Spotify…`);
        const r = await Spotify.play(intent.query);
        await reply(userText, r.none ? `I couldn't find "${intent.query}" on Spotify, Sir.`
          : r.playlist ? `Playing the playlist ${r.name}, Sir.` : `Playing ${r.name} by ${r.by}, Sir.`);
        break;
      }
    }
  } catch (e) {
    await reply(userText, Spotify.spotifyErrorMessage(e));
    if (e.kind === "spotify-no-device") showButtons([{ icon: "music", label: "Open Spotify", url: "spotify://" }]);
    if (e.kind === "spotify-auth") showButtons([{ icon: "plug", label: "Reconnect", url: "#connect" }]);
  }
}

// ---------- The Connect screen ----------
function refreshConnect() {
  const g = G.getConfig();
  $("#google-client-id").value = g.clientId;
  document.querySelectorAll("[data-gservice]").forEach((cb) => { cb.checked = !!g.services[cb.dataset.gservice]; });
  $("#google-origin").textContent = location.origin;
  const gs = $("#google-status");
  gs.textContent = G.isConnected() ? (G.hasToken() ? "Connected ✓" : "Connected ✓ (Google asks for a quick tap about once an hour)") : "Not connected yet";
  gs.className = "small " + (G.isConnected() ? "ok" : "");
  if (g.clientId) G.loadGoogleLibrary().catch(() => {});

  $("#spotify-client-id").value = Spotify.getConfig().clientId;
  $("#spotify-redirect").textContent = Spotify.redirectUri();
  const ss = $("#spotify-status");
  ss.textContent = Spotify.isConnected() ? "Connected ✓" : "Not connected yet";
  ss.className = "small " + (Spotify.isConnected() ? "ok" : "");
  renderSkills();
}

function saveGoogleForm() {
  const services = {};
  document.querySelectorAll("[data-gservice]").forEach((cb) => { services[cb.dataset.gservice] = cb.checked; });
  G.setConfig({ clientId: $("#google-client-id").value.trim(), services });
}
$("#google-client-id").addEventListener("change", () => { saveGoogleForm(); G.loadGoogleLibrary().catch(() => {}); });
document.querySelectorAll("[data-gservice]").forEach((cb) => cb.addEventListener("change", saveGoogleForm));
$("#google-connect").addEventListener("click", () => {
  saveGoogleForm();
  G.connect()
    .then(() => { refreshConnect(); toast("Google connected, Sir."); })
    .catch((err) => { toast(err.message, 6000); refreshConnect(); });
});
$("#google-disconnect").addEventListener("click", () => { G.disconnect(); refreshConnect(); toast("Google disconnected."); });

$("#spotify-connect").addEventListener("click", () => {
  Spotify.setConfig({ clientId: $("#spotify-client-id").value.trim() });
  Spotify.connect().catch((err) => toast(err.message, 6000));
});
$("#spotify-disconnect").addEventListener("click", () => { Spotify.disconnect(); refreshConnect(); toast("Spotify disconnected."); });

// Carry out a skill: run the Shortcut, or send to the web automation.
async function runSkill(skill, input, said) {
  if (skill.url) {
    try {
      await sendWebhook(skill.url, { skill: skill.name, input: input || "", said: said || "" });
      toast(`Sent to ${skill.name} ✓`);
    } catch (e) {
      await say(`I couldn't reach ${skill.name}, Sir. ${e.message || ""}`);
    }
    return;
  }
  await runShortcut(shortcutURL(skill.name, input || ""), skill.name, `Tap to run ${skill.name}`);
}

function renderSkills() {
  const list = getSkills();
  $("#skills-list").innerHTML = list.length
    ? list.map((s) => `<li><span class="txt"><b>${escapeHtml(s.name)}</b> <span class="tag">${s.url ? "web" : "shortcut"}</span><br><span class="small">${escapeHtml(s.desc)}</span></span>` +
        `<a class="chip test-skill" data-test-skill="${s.id}">Test</a><button data-id="${s.id}" aria-label="Delete">${icon("x")}</button></li>`).join("")
    : `<li class="empty">No skills yet. Add one from the library, or make your own below.</li>`;
  // Shortcut tests are real links (a tap is always allowed to open Shortcuts)
  list.forEach((s) => {
    const a = document.querySelector(`[data-test-skill="${s.id}"]`);
    if (!s.url) a.href = shortcutURL(s.name, RECIPES.find((r) => r.name === s.name)?.sample || "test");
  });
  renderLibrary();
}
$("#skills-list").addEventListener("click", (e) => {
  const del = e.target.closest("button[data-id]");
  if (del) { removeSkill(del.dataset.id); renderSkills(); return; }
  const test = e.target.closest("[data-test-skill]");
  if (test) {
    const s = getSkills().find((x) => x.id === test.dataset.testSkill);
    if (s?.url) { e.preventDefault(); runSkill(s, "test", "This is a test from Jarvis"); }
  }
});

$("#skill-type").addEventListener("change", (e) => {
  const web = e.target.value === "web";
  $("#skill-url").classList.toggle("hidden", !web);
  $("#skill-name").placeholder = web ? "A name, e.g. Notion Homework Log" : "Exact shortcut name, e.g. Jarvis Dark Mode";
});
$("#skill-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const web = $("#skill-type").value === "web";
  const name = $("#skill-name").value.trim(), desc = $("#skill-desc").value.trim(), url = $("#skill-url").value.trim();
  if (!name || !desc) { toast("Add both a name and what it does."); return; }
  if (web && !/^https:\/\//i.test(url)) { toast("Paste the webhook address (it starts with https://)."); return; }
  addSkill(name, desc, web ? url : "");
  $("#skill-name").value = ""; $("#skill-desc").value = ""; $("#skill-url").value = "";
  renderSkills();
  toast(`${name} added. Jarvis will use it when it fits.`);
});

// ---------- Skill library (ready-made recipes) ----------
function renderLibrary() {
  $("#skill-library").innerHTML = GROUPS.map((g) => `<h3 class="lib-group">${g}</h3>` + RECIPES.filter((r) => r.group === g).map((r) => {
    const added = hasSkill(r.name);
    return `<details class="recipe"><summary><span><b>${escapeHtml(r.name.replace(/^Jarvis /, ""))}</b><br><span class="small">${escapeHtml(r.desc)}</span></span>` +
      `<span class="tag ${added ? "ok" : ""}">${added ? "Added" : "Add"}</span></summary>` +
      `<ol><li>In Shortcuts, tap <b>+</b> and rename it <code>${escapeHtml(r.name)}</code>.</li>${r.steps.map((s) => `<li>${s}</li>`).join("")}<li>Tap <b>Done</b>.</li></ol>` +
      `<div class="row">${added ? "" : `<button class="btn primary" data-add-recipe="${escapeHtml(r.name)}">Add to Jarvis</button>`}` +
      `<a class="btn" href="${escapeHtml(shortcutURL(r.name, r.sample || ""))}">Test</a></div></details>`;
  }).join("")).join("");
}
$("#skill-library").addEventListener("click", (e) => {
  const b = e.target.closest("[data-add-recipe]");
  if (!b) return;
  const r = RECIPES.find((x) => x.name === b.dataset.addRecipe);
  addSkill(r.name, r.desc);
  renderSkills();
  toast(`Added. Build "${r.name}" in Shortcuts using the steps, then tap Test.`, 5000);
});

// Coming back from Spotify's login page?
Spotify.handleRedirect().then((r) => {
  if (!r) return;
  openScreen("connect-screen");
  if (r === "connected") { toast("Spotify connected, Sir. Try saying: play some study music.", 6000); showReply("Spotify is connected, Sir. Try: play some study music."); }
  else toast("Spotify didn't connect: " + r.replace(/^error: /, ""), 6000);
}).catch((err) => toast("Spotify didn't connect: " + err.message, 6000));
if (G.getConfig().clientId) G.loadGoogleLibrary().catch(() => {});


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
  c += skillsPrompt();
  const linked = [G.serviceOn("classroom") && "Google Classroom", G.serviceOn("calendar") && "Google Calendar", G.serviceOn("gmail") && "Gmail", Spotify.isConnected() && "Spotify"].filter(Boolean);
  if (linked.length) c += `\nConnected accounts the app can use when Sir asks: ${linked.join(", ")}.`;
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
