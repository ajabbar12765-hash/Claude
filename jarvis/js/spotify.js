// spotify.js — control Spotify: play, pause, skip, "what's playing?".
//
// Connecting: Jarvis sends you to Spotify's own login page. When you tap Agree, Spotify sends
// you back here with a one-time code, which Jarvis swaps for a pass (token), saved only on this
// device. "PKCE" is a secret handshake that stops anyone else from using that code.
// Playback control needs Spotify Premium and Spotify open on some device.
import { load, save, remove } from "./store.js";

const AUTH = "https://accounts.spotify.com/authorize";
const TOKEN = "https://accounts.spotify.com/api/token";
const API = "https://api.spotify.com/v1";
const SCOPES = "user-read-playback-state user-modify-playback-state user-read-currently-playing";

export const getConfig = () => load("spotify", { clientId: "" });
export const setConfig = (patch) => save("spotify", { ...getConfig(), ...patch });
export const isConnected = () => !!(getConfig().clientId && load("spotifyToken", null));

// The exact address Spotify must send you back to (you copy this into the Spotify dashboard)
export const redirectUri = () => location.origin + location.pathname.replace(/index\.html$/, "");

const b64url = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const randomString = (n = 64) => b64url(crypto.getRandomValues(new Uint8Array(n))).slice(0, n);

export async function connect() {
  const { clientId } = getConfig();
  if (!clientId) throw new Error("Paste your Spotify Client ID first, Sir.");
  const verifier = randomString(64);
  const state = randomString(16);
  const challenge = b64url(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
  save("spotifyPkce", { verifier, state });
  const q = new URLSearchParams({
    response_type: "code", client_id: clientId, scope: SCOPES, redirect_uri: redirectUri(),
    code_challenge_method: "S256", code_challenge: challenge, state,
  });
  location.href = `${AUTH}?${q}`;
}

// Called when the page loads: if Spotify just sent us back with a code, finish connecting.
// Returns "connected", "error: …" or null (nothing to do).
export async function handleRedirect() {
  const p = new URLSearchParams(location.search);
  const code = p.get("code"), state = p.get("state"), err = p.get("error");
  const pkce = load("spotifyPkce", null);
  if (!pkce || (!code && !err) || state !== pkce.state) return null;
  history.replaceState(null, "", location.pathname); // tidy the address bar
  remove("spotifyPkce");
  if (err) return "error: " + err;
  const res = await fetch(TOKEN, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: redirectUri(), client_id: getConfig().clientId, code_verifier: pkce.verifier }),
  });
  const data = await res.json();
  if (!res.ok) return "error: " + (data.error_description || data.error || res.status);
  saveToken(data);
  return "connected";
}

function saveToken(d) {
  const old = load("spotifyToken", {});
  save("spotifyToken", { access: d.access_token, refresh: d.refresh_token || old.refresh, expires: Date.now() + d.expires_in * 1000 });
}

async function accessToken() {
  const t = load("spotifyToken", null);
  if (!t) throw Object.assign(new Error("not connected"), { kind: "spotify-auth" });
  if (t.expires > Date.now() + 60000) return t.access;
  const res = await fetch(TOKEN, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: t.refresh, client_id: getConfig().clientId }),
  });
  if (!res.ok) { remove("spotifyToken"); throw Object.assign(new Error("expired"), { kind: "spotify-auth" }); }
  saveToken(await res.json());
  return load("spotifyToken").access;
}

export function disconnect() { remove("spotifyToken"); }

async function api(path, opts = {}) {
  const res = await fetch(API + path, { ...opts, headers: { Authorization: `Bearer ${await accessToken()}`, "Content-Type": "application/json" } });
  if (res.status === 204 || res.status === 202) return null;
  let data = null;
  try { data = await res.json(); } catch { /* empty body */ }
  if (res.ok) return data;
  const reason = data?.error?.reason || "";
  const e = new Error(data?.error?.message || `Spotify error ${res.status}`);
  if (res.status === 404 || reason === "NO_ACTIVE_DEVICE") e.kind = "spotify-no-device";
  else if (res.status === 403) e.kind = "spotify-premium";
  else if (res.status === 401) e.kind = "spotify-auth";
  else e.kind = "spotify-error";
  throw e;
}

// Play something: if nothing is "active", wake up the first Spotify device we can find.
async function withDevice(fn) {
  try { return await fn(""); } catch (e) {
    if (e.kind !== "spotify-no-device") throw e;
    const { devices = [] } = await api("/me/player/devices");
    if (!devices.length) throw e;
    return fn(`?device_id=${encodeURIComponent(devices[0].id)}`);
  }
}

// play() resumes; play("study music") searches and plays the best match
export async function play(query = "") {
  if (!query) { await withDevice((d) => api(`/me/player/play${d}`, { method: "PUT" })); return null; }
  const wantPlaylist = /playlist|music|songs|mix|vibes|beats|hits|chill|study|focus|relax|workout|party/i.test(query);
  const q = query.replace(/\b(playlist|on spotify)\b/gi, "").trim();
  const r = await api(`/search?${new URLSearchParams({ q, type: wantPlaylist ? "playlist,track" : "track,playlist", limit: "3" })}`);
  const playlist = (r.playlists?.items || []).find(Boolean);
  const track = (r.tracks?.items || []).find(Boolean);
  const pick = wantPlaylist ? (playlist ? { kind: "playlist", item: playlist } : track && { kind: "track", item: track })
                            : (track ? { kind: "track", item: track } : playlist && { kind: "playlist", item: playlist });
  if (!pick) return { none: true };
  const body = pick.kind === "track" ? { uris: [pick.item.uri] } : { context_uri: pick.item.uri };
  await withDevice((d) => api(`/me/player/play${d}`, { method: "PUT", body: JSON.stringify(body) }));
  return pick.kind === "track"
    ? { name: pick.item.name, by: pick.item.artists.map((a) => a.name).join(" and ") }
    : { name: pick.item.name, playlist: true };
}
export const pause = () => api("/me/player/pause", { method: "PUT" });
export const next = () => api("/me/player/next", { method: "POST" });
export const previous = () => api("/me/player/previous", { method: "POST" });
export async function nowPlaying() {
  const d = await api("/me/player/currently-playing");
  if (!d || !d.item) return null;
  return { name: d.item.name, by: (d.item.artists || []).map((a) => a.name).join(" and "), playing: d.is_playing };
}

export function spotifyErrorMessage(e) {
  switch (e.kind) {
    case "spotify-no-device": return "Spotify isn't open on any device, Sir. Open the Spotify app, play anything for a second, then ask me again.";
    case "spotify-premium": return "Spotify only lets apps control playback with a Premium account, I'm afraid, Sir.";
    case "spotify-auth": return "I've lost my connection to Spotify, Sir. Please reconnect it on the Connect screen.";
    default: return "Spotify had a hiccup, Sir. " + (e.message || "");
  }
}
