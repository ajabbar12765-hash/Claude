// voice.js — Jarvis's ears (speech recognition) and mouth (speech synthesis).
import { getSettings } from "./store.js";

// =====================================================================
//  MOUTH — speechSynthesis
// =====================================================================
const synth = window.speechSynthesis;
let voices = [];

function loadVoices() {
  if (!synth) return [];
  voices = synth.getVoices();
  return voices;
}
// Voices arrive a little late on iPad, so listen for them and also retry.
export function onVoicesReady(cb) {
  if (!synth) return cb([]);
  const done = () => { loadVoices(); if (voices.length) cb(voices); };
  synth.addEventListener?.("voiceschanged", done);
  done();
  let tries = 0;
  const t = setInterval(() => { done(); if (voices.length || ++tries > 20) clearInterval(t); }, 250);
}

const MALE_BRITISH = ["daniel", "arthur", "oliver", "george", "harry", "malcolm", "ryan", "thomas", "uk english male", "james"];
const FEMALE = ["kate", "serena", "martha", "stephanie", "fiona", "moira", "karen", "tessa", "samantha", "victoria", "allison", "ava", "susan", "zoe", "female", "libby", "sonia", "hazel", "mia", "maisie"];
const NOVELTY = ["bad news", "bells", "bubbles", "albert", "jester", "whisper", "zarvox", "trinoids", "cellos", "organ", "boing", "wobble", "superstar", "good news", "grandma", "grandpa", "fred", "junior", "ralph", "kathy", "princess"];

// Give every voice a score; the highest wins. British + male names score best.
function score(v) {
  const name = v.name.toLowerCase();
  const lang = (v.lang || "").toLowerCase().replace("_", "-");
  let s = 0;
  if (lang === "en-gb") s += 50;
  else if (lang.startsWith("en")) s += 10;
  else s -= 100;
  if (MALE_BRITISH.some((n) => name.includes(n))) s += 40;
  if (name.startsWith("daniel")) s += 8; // the classic iOS British butler voice
  if (FEMALE.some((n) => name.includes(n))) s -= 40;
  if (NOVELTY.some((n) => name.includes(n))) s -= 80;
  if (/enhanced|premium|neural|natural/.test(name)) s += 10;
  if (v.localService) s += 2;
  return s;
}

export function englishVoices() {
  return loadVoices().filter((v) => (v.lang || "").toLowerCase().startsWith("en")).sort((a, b) => score(b) - score(a));
}

export function pickVoice() {
  const all = loadVoices();
  const chosen = getSettings().voiceURI;
  if (chosen) {
    const v = all.find((x) => x.voiceURI === chosen);
    if (v) return v;
  }
  return [...all].sort((a, b) => score(b) - score(a))[0] || null;
}

// iPad only lets a page talk after the user has tapped something.
// We "unlock" speech on the first tap by saying nothing, very quietly.
let unlocked = false;
export function unlockSpeech() {
  if (unlocked || !synth) return;
  unlocked = true;
  try {
    const u = new SpeechSynthesisUtterance(" ");
    u.volume = 0;
    synth.speak(u);
  } catch { /* ignore */ }
}

// Split long replies into sentences — iPad sometimes stops halfway through long ones.
function chunks(text) {
  const clean = text.replace(/[*_#`>~]/g, "").replace(/\s+/g, " ").trim();
  const parts = clean.match(/[^.!?]+[.!?]+["')\]]*|[^.!?]+$/g) || [clean];
  const out = [];
  for (const p of parts) {
    const last = out[out.length - 1];
    if (last && (last + p).length < 180) out[out.length - 1] = last + p;
    else out.push(p.trim());
  }
  return out.filter(Boolean);
}

let speakToken = 0;
export function isSpeaking() { return !!synth && (synth.speaking || synth.pending); }
export function stopSpeaking() { speakToken++; synth?.cancel(); }

// speak("Hello Sir", { onStart, onWord, onEnd }) → Promise that finishes when he stops talking
export function speak(text, hooks = {}) {
  return new Promise((resolve) => {
    if (!synth || !text) { hooks.onEnd?.(); return resolve(); }
    stopSpeaking();
    const my = ++speakToken;
    const s = getSettings();
    const voice = pickVoice();
    const list = chunks(text);
    let started = false;

    const finish = () => { if (my === speakToken) { hooks.onEnd?.(); } resolve(); };

    list.forEach((part, i) => {
      const u = new SpeechSynthesisUtterance(part);
      u.lang = "en-GB";
      try { if (voice) { u.voice = voice; u.lang = voice.lang; } } catch { /* fall back to default voice */ }
      u.rate = s.rate;
      u.pitch = s.pitch;
      u.onstart = () => { if (!started && my === speakToken) { started = true; hooks.onStart?.(); } };
      u.onboundary = (e) => { if (my === speakToken && (e.name === "word" || !e.name)) hooks.onWord?.(); };
      if (i === list.length - 1) { u.onend = finish; u.onerror = finish; }
      synth.speak(u);
    });
    // Safety net: iPad sometimes "forgets" to fire onend.
    const guess = (text.length / 13) * (1 / s.rate) * 1000 + 4000;
    setTimeout(() => { if (my === speakToken && !synth.speaking) finish(); }, guess);
    // Another iPad quirk: speech can get stuck paused.
    if (synth.paused) synth.resume();
  });
}

// =====================================================================
//  EARS — webkitSpeechRecognition
// =====================================================================
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
export const canListen = !!Recognition;

let rec = null;
export function isListening() { return !!rec; }
export function stopListening() { try { rec?.stop(); } catch { /* ignore */ } }

// listen({ onInterim }) → Promise<string> with what Sir said ("" if nothing)
export function listen(hooks = {}) {
  return new Promise((resolve, reject) => {
    if (!Recognition) {
      return reject(Object.assign(new Error("unsupported"), { code: "unsupported" }));
    }
    stopSpeaking();
    const r = new Recognition();
    rec = r;
    r.lang = "en-GB";
    r.continuous = false;
    r.interimResults = true;
    r.maxAlternatives = 1;

    let finalText = "";
    let interim = "";
    let silenceTimer;
    let settled = false;
    const settle = (fn) => { if (!settled) { settled = true; clearTimeout(silenceTimer); rec = null; fn(); } };

    // iPad sometimes keeps listening after you stop talking, so we stop it after 1.8 s of quiet.
    const armSilence = () => {
      clearTimeout(silenceTimer);
      silenceTimer = setTimeout(() => { try { r.stop(); } catch { /* ignore */ } }, 1800);
    };

    r.onresult = (e) => {
      interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) finalText += t;
        else interim += t;
      }
      hooks.onInterim?.((finalText + " " + interim).trim());
      armSilence();
    };
    r.onerror = (e) => {
      if (e.error === "no-speech" || e.error === "aborted") return settle(() => resolve((finalText || interim).trim()));
      settle(() => reject(Object.assign(new Error(e.error), { code: e.error })));
    };
    r.onend = () => settle(() => resolve((finalText || interim).trim()));

    try {
      r.start();
      // If nothing at all is heard for 8 s, give up politely.
      silenceTimer = setTimeout(() => { try { r.stop(); } catch { /* ignore */ } }, 8000);
    } catch (err) {
      settle(() => reject(Object.assign(err, { code: "start-failed" })));
    }
  });
}

export function listenErrorMessage(err) {
  switch (err.code) {
    case "unsupported":
      return "This browser can't hear me, Sir. Please use the text box, or open me in Safari.";
    case "not-allowed":
    case "service-not-allowed":
      return "I'm not permitted to use the microphone, Sir. Please allow it, and make sure Siri & Dictation are switched on in the iPad's Settings. If I'm running from the Home Screen, try me in Safari instead.";
    case "audio-capture":
      return "I can't find a microphone, Sir.";
    case "network":
      return "Speech recognition needs the internet, Sir.";
    default:
      return "I didn't quite catch that, Sir. Do try again, or use the text box.";
  }
}
