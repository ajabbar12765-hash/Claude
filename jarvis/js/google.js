// google.js — Google Classroom, Calendar and Gmail.
//
// How connecting works: you make a free "Client ID" in Google Cloud (steps on the Connect
// screen). When you tap Connect, Google's own sign-in window asks you to allow Jarvis.
// Google then gives Jarvis a pass ("access token") that works for 1 hour. It is saved only on
// this device. Your Google password never touches Jarvis.
import { load, save, remove } from "./store.js";

export const SERVICES = {
  classroom: {
    label: "Classroom (homework & due dates)",
    scopes: ["https://www.googleapis.com/auth/classroom.courses.readonly", "https://www.googleapis.com/auth/classroom.coursework.me.readonly"],
  },
  calendar: { label: "Calendar (read & add events)", scopes: ["https://www.googleapis.com/auth/calendar.events"] },
  gmail: { label: "Gmail (read new emails)", scopes: ["https://www.googleapis.com/auth/gmail.readonly"] },
};

export const getConfig = () => load("google", { clientId: "", services: { classroom: true, calendar: true, gmail: true }, connected: false });
export const setConfig = (patch) => save("google", { ...getConfig(), ...patch });

const getToken = () => load("googleToken", null);
export const hasToken = () => { const t = getToken(); return !!t && t.expires > Date.now() + 60000; };
export const isConnected = () => { const c = getConfig(); return !!(c.clientId && c.connected); };
export const serviceOn = (name) => isConnected() && !!getConfig().services[name];

// ---------- Loading Google's sign-in library ----------
let gisReady = null;
export function loadGoogleLibrary() {
  if (gisReady) return gisReady;
  gisReady = new Promise((resolve, reject) => {
    if (window.google?.accounts?.oauth2) return resolve();
    const s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client";
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => { gisReady = null; reject(new Error("Couldn't load Google sign-in")); };
    document.head.appendChild(s);
  });
  return gisReady;
}

// Must be called straight from a TAP (Safari only allows sign-in pop-ups after a tap).
export function connect() {
  const cfg = getConfig();
  return new Promise((resolve, reject) => {
    if (!cfg.clientId) return reject(new Error("Paste your Google Client ID first, Sir."));
    if (!window.google?.accounts?.oauth2) { loadGoogleLibrary(); return reject(new Error("Google sign-in is still loading. Tap again in a second.")); }
    const scope = Object.entries(cfg.services).filter(([, on]) => on).flatMap(([k]) => SERVICES[k].scopes).join(" ");
    if (!scope) return reject(new Error("Tick at least one Google service."));
    const client = google.accounts.oauth2.initTokenClient({
      client_id: cfg.clientId,
      scope,
      callback: (resp) => {
        if (resp.error) return reject(new Error(resp.error_description || resp.error));
        save("googleToken", { access: resp.access_token, expires: Date.now() + (resp.expires_in || 3600) * 1000 });
        setConfig({ connected: true });
        resolve();
      },
      error_callback: (err) => reject(new Error(err?.type === "popup_closed" ? "The Google window was closed." : (err?.message || "Google sign-in failed."))),
    });
    client.requestAccessToken({ prompt: cfg.connected ? "" : "consent" });
  });
}

export function disconnect() {
  const t = getToken();
  try { if (t && window.google?.accounts?.oauth2) google.accounts.oauth2.revoke(t.access, () => {}); } catch { /* ignore */ }
  remove("googleToken");
  setConfig({ connected: false });
}

// ---------- Talking to Google ----------
async function api(url, opts = {}) {
  if (!hasToken()) throw Object.assign(new Error("Google pass expired"), { kind: "google-auth" });
  const res = await fetch(url, {
    ...opts,
    headers: { Authorization: `Bearer ${getToken().access}`, "Content-Type": "application/json", ...(opts.headers || {}) },
  });
  if (res.status === 401) { remove("googleToken"); throw Object.assign(new Error("Google pass expired"), { kind: "google-auth" }); }
  if (!res.ok) {
    let msg = "";
    try { msg = (await res.json()).error?.message || ""; } catch { /* ignore */ }
    const e = new Error(msg || `Google error ${res.status}`);
    e.kind = res.status === 403 ? "google-forbidden" : "google-error";
    throw e;
  }
  return res.status === 204 ? null : res.json();
}

// ---------- Classroom: homework that isn't handed in yet ----------
const CR = "https://classroom.googleapis.com/v1";
export async function homework() {
  const { courses = [] } = await api(`${CR}/courses?studentId=me&courseStates=ACTIVE&pageSize=40`);
  const now = Date.now();
  const all = await Promise.all(courses.map(async (c) => {
    const [work, subs] = await Promise.all([
      api(`${CR}/courses/${c.id}/courseWork?orderBy=dueDate%20desc&pageSize=25`).catch(() => ({})),
      api(`${CR}/courses/${c.id}/courseWork/-/studentSubmissions?userId=me&pageSize=100`).catch(() => ({})),
    ]);
    const done = new Set((subs.studentSubmissions || []).filter((s) => ["TURNED_IN", "RETURNED"].includes(s.state)).map((s) => s.courseWorkId));
    return (work.courseWork || [])
      .filter((w) => !done.has(w.id) && w.dueDate)
      .map((w) => {
        const d = w.dueDate, t = w.dueTime || {};
        const due = new Date(Date.UTC(d.year, d.month - 1, d.day, t.hours ?? 23, t.minutes ?? 59)); // Classroom times are UTC
        return { title: w.title, course: c.name, due, link: w.alternateLink };
      })
      .filter((w) => w.due.getTime() > now - 14 * 86400000); // ignore very old work
  }));
  return all.flat().sort((a, b) => a.due - b.due);
}

// ---------- Calendar ----------
const CAL = "https://www.googleapis.com/calendar/v3/calendars/primary/events";
export async function events(from, to) {
  const q = new URLSearchParams({ timeMin: from.toISOString(), timeMax: to.toISOString(), singleEvents: "true", orderBy: "startTime", maxResults: "25" });
  const { items = [] } = await api(`${CAL}?${q}`);
  return items.map((e) => ({
    title: e.summary || "(no title)",
    start: new Date(e.start.dateTime || e.start.date + "T00:00:00"),
    allDay: !e.start.dateTime,
  }));
}
export async function addEvent(title, start, end) {
  return api(CAL, { method: "POST", body: JSON.stringify({ summary: title, start: { dateTime: start.toISOString() }, end: { dateTime: end.toISOString() } }) });
}

// ---------- Gmail: recent unread emails ----------
const GM = "https://gmail.googleapis.com/gmail/v1/users/me/messages";
export async function unreadEmails(max = 5) {
  const { messages = [], resultSizeEstimate = 0 } = await api(`${GM}?${new URLSearchParams({ q: "is:unread in:inbox newer_than:3d", maxResults: String(max) })}`);
  const mails = await Promise.all(messages.map(async (m) => {
    const full = await api(`${GM}/${m.id}?format=metadata&metadataHeaders=From&metadataHeaders=Subject`);
    const h = (n) => (full.payload?.headers || []).find((x) => x.name === n)?.value || "";
    const from = h("From").replace(/<.*>/, "").replace(/"/g, "").trim() || h("From");
    return { from, subject: h("Subject") || "(no subject)" };
  }));
  return { mails, total: resultSizeEstimate };
}
