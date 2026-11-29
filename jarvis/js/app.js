// app.js — the "conductor". It connects the buttons on screen to the other files.
import { getSettings, setSettings } from "./store.js";
import { ask, listFlashModels, friendlyError, clearHistory } from "./brain.js";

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
  if (id === "settings-screen") { refreshSettingsForm(); refreshModels(); }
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

async function handle(text) {
  text = (text || "").trim();
  if (!text || busy) return;
  busy = true;
  showHeard(text);
  setState("thinking");
  try {
    const answer = await ask(text, { context: buildContext() });
    showReply(answer);
  } catch (e) {
    showReply(friendlyError(e));
    if (e.kind === "nokey" || e.kind === "badkey") openScreen("settings-screen");
  } finally {
    busy = false;
    setState("idle");
  }
}
// Extra things Jarvis should know with every message (filled in later phases)
function buildContext() { return ""; }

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
