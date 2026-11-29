// weather.js — weather from Open-Meteo (free, no key) + the daily briefing.
import { load, save } from "./store.js";
import { getTodos, speakList } from "./lists.js";

// Weather codes from Open-Meteo, in plain words
const CODES = {
  0: "clear skies", 1: "mostly clear skies", 2: "partly cloudy skies", 3: "overcast skies",
  45: "fog", 48: "freezing fog", 51: "light drizzle", 53: "drizzle", 55: "heavy drizzle",
  56: "freezing drizzle", 57: "freezing drizzle", 61: "light rain", 63: "rain", 65: "heavy rain",
  66: "freezing rain", 67: "freezing rain", 71: "light snow", 73: "snow", 75: "heavy snow", 77: "snow grains",
  80: "light showers", 81: "showers", 82: "violent showers", 85: "snow showers", 86: "heavy snow showers",
  95: "thunderstorms", 96: "thunderstorms with hail", 99: "thunderstorms with heavy hail",
};

// Ask the iPad where we are (it will ask permission the first time)
function getPosition() {
  return new Promise((resolve, reject) => {
    const cached = load("lastPosition", null);
    const fresh = cached && Date.now() - cached.t < 6 * 3600 * 1000;
    if (!navigator.geolocation) return cached ? resolve(cached) : reject(new Error("no-geo"));
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const pos = { lat: p.coords.latitude, lon: p.coords.longitude, t: Date.now() };
        save("lastPosition", pos);
        resolve(pos);
      },
      (err) => (cached ? resolve(cached) : reject(err)),
      { timeout: 10000, maximumAge: fresh ? 6 * 3600 * 1000 : 30 * 60 * 1000, enableHighAccuracy: false }
    );
  });
}

export async function getWeather() {
  const { lat, lon } = await getPosition();
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(3)}&longitude=${lon.toFixed(3)}` +
    `&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m` +
    `&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&forecast_days=1&timezone=auto`;
  const res = await fetch(url);
  if (!res.ok) throw new Error("weather " + res.status);
  const d = await res.json();
  return {
    temp: Math.round(d.current.temperature_2m),
    feels: Math.round(d.current.apparent_temperature),
    sky: CODES[d.current.weather_code] || "uncertain weather",
    code: d.current.weather_code,
    wind: Math.round(d.current.wind_speed_10m),
    high: Math.round(d.daily.temperature_2m_max[0]),
    low: Math.round(d.daily.temperature_2m_min[0]),
    rain: d.daily.precipitation_probability_max?.[0] ?? null,
  };
}

export function weatherSentence(w) {
  let s = `Outside it's ${w.temp} degrees with ${w.sky}`;
  if (Math.abs(w.feels - w.temp) >= 3) s += `, though it feels more like ${w.feels}`;
  s += `. Today's high is ${w.high} and the low ${w.low}.`;
  if (w.rain !== null && w.rain >= 50) s += ` There's a ${w.rain} percent chance of rain, so an umbrella would be prudent.`;
  else if (w.temp <= 3) s += " I'd recommend a proper coat, Sir.";
  else if (w.wind >= 40) s += " It's rather blustery, so hold on to your hat.";
  return s;
}

function ordinal(n) {
  const s = ["th", "st", "nd", "rd"], v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

export function greeting(now = new Date()) {
  const h = now.getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

export async function buildBriefing() {
  const now = new Date();
  const time = now.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true }).toLowerCase(); // "7:45 am" is easier to say than "07:45"
  const day = now.toLocaleDateString("en-GB", { weekday: "long" });
  const month = now.toLocaleDateString("en-GB", { month: "long" });
  const parts = [`${greeting(now)}, Sir. It's ${time} on ${day} the ${ordinal(now.getDate())} of ${month}.`];

  try {
    parts.push(weatherSentence(await getWeather()));
  } catch (e) {
    parts.push(e && e.code === 1
      ? "I couldn't check the weather, as I'm not permitted to know where we are. You can allow location for this site in Settings, then Safari."
      : "I'm afraid the weather report is unavailable at the moment.");
  }

  const todos = getTodos();
  if (!todos.length) parts.push("Your to-do list is entirely empty, a rare luxury.");
  else if (todos.length === 1) parts.push(`You have one thing on your list: ${todos[0].text}.`);
  else parts.push(`You have ${todos.length} things on your list: ${speakList(todos)}.`);

  const h = now.getHours();
  const sign = h < 12
    ? ["I trust you slept well.", "The day awaits, Sir.", "Shall we begin?"]
    : h < 18 ? ["Do let me know how I can help.", "The afternoon is yours, Sir."] : ["Do try to get some rest tonight, Sir.", "Let me know if anything needs doing before bed."];
  parts.push(sign[now.getDate() % sign.length]);
  return parts.join(" ");
}
