# JARVIS

A voice assistant web app for iPad Safari. It is plain HTML, CSS and JavaScript, with no build step.

- **Brain:** Google Gemini (newest free Flash model, picked automatically). Your API key is typed into Settings and stored **only** in the browser's localStorage. It is never in this code.
- **Voice:** Safari speech recognition (tap to talk) and speech synthesis (British male voice).
- **Features:** school helper and quizzes, daily briefing with Open-Meteo weather, to-do list, memory, and app launcher.
- **Work tools:** live Google search; timers; real reminders, alarms and calendar events (through three small iPad Shortcuts, with setup steps on the in-app Work Tools screen); emails and texts drafted for you to check and send.
- **Connected apps:** Google Classroom (homework due), Google Calendar, Gmail and Spotify, plus Skills: a library of ready-made Shortcut recipes, and web automations (webhooks) that reach thousands of apps. About 60 apps open by voice. Setup steps are on the in-app Connect screen.

## Files
| File | Job |
|---|---|
| `index.html` | The page layout |
| `style.css` | The sci-fi look and ring animations |
| `js/app.js` | Connects everything together |
| `js/brain.js` | Talks to Gemini, keeps chat history |
| `js/voice.js` | Listening and speaking |
| `js/intents.js` | Spots commands like "add … to my list" |
| `js/lists.js` | To-do list and memory facts |
| `js/weather.js` | Weather and daily briefing |
| `js/apps.js` | Opening other apps, built-in calculator |
| `js/quiz.js` | Quiz mode |
| `js/actions.js` | Reminders, alarms, calendar (via Shortcuts), email and text drafts |
| `js/timer.js` | Countdown timers |
| `js/google.js` | Google Classroom, Calendar and Gmail (you sign in on Google's page; token stays on the device) |
| `js/spotify.js` | Spotify playback control (PKCE sign-in) |
| `js/skills.js` | Skills Gemini can choose: your iPad Shortcuts or web automations (webhooks to Make.com, Zapier, IFTTT, Pipedream, n8n) |
| `js/library.js` | Ready-made skill recipes with build steps |
| `sw.js`, `manifest.webmanifest` | Make it installable (PWA) |
