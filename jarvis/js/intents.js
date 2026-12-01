// intents.js — spotting commands in what Sir says, BEFORE asking Gemini.
// Each rule is a "regular expression" (a text pattern). The first one that matches wins.
// Returns { type, ...details } or null (null = just chat with Gemini).

const LIST = String.raw`(?:my |the )?(?:to[- ]?do |todo |to do |shopping )?list`;

function clean(text) {
  return text
    .trim()
    .replace(/^(?:hey |ok |okay |oh )?jarvis[,.!]?\s*/i, "")
    .replace(/^(?:please|could you|can you|would you|will you|i want you to|i'd like you to)\s+/i, "")
    .replace(/\s+please[.!?]*$/i, "")
    .replace(/[.!?]+$/, "")
    .trim();
}

export function parseIntent(raw) {
  const t = clean(raw);
  const l = t.toLowerCase();
  let m;

  // Daily briefing
  if (/^(?:good morning|morning)(?: jarvis| sir)?$/.test(l) || /^(?:(?:give me |read me |start )?(?:my |the |a )?(?:daily |morning )?briefing)$/.test(l))
    return { type: "briefing" };

  // Weather on its own
  if (/^(?:what's|what is|how's|how is)? ?(?:the )?weather(?: like)?(?: today| now| outside)?$/.test(l) || /^(?:do i need|should i take) an umbrella/.test(l))
    return { type: "weather" };

  // To-do: add
  if ((m = t.match(new RegExp(String.raw`^(?:add|put|stick|write)\s+(.+?)\s+(?:to|on|onto|in)\s+${LIST}$`, "i"))))
    return { type: "todo-add", text: m[1] };
  if ((m = t.match(new RegExp(String.raw`^(?:add to|on)\s+${LIST}[:,]?\s+(.+)$`, "i"))))
    return { type: "todo-add", text: m[1] };

  // To-do: read
  if (new RegExp(String.raw`^(?:what(?:'s| is)(?: on)?|what do i have on|read(?: me)?|show(?: me)?|tell me|check)\s+${LIST}(?: today)?$`, "i").test(l) ||
      new RegExp(String.raw`^${LIST}$`, "i").test(l) || /^what (?:do i|have i got to) do today$/.test(l))
    return { type: "todo-read" };

  // To-do: clear everything
  if (new RegExp(String.raw`^(?:clear|empty|wipe|delete everything on)\s+${LIST}$`, "i").test(l))
    return { type: "todo-clear" };

  // To-do: remove
  if ((m = t.match(new RegExp(String.raw`^(?:remove|delete|cross off|cross out|tick off|take|scratch|i(?:'ve)? (?:finished|done|completed))\s+(.+?)(?:\s+(?:from|off|on)\s+${LIST})?$`, "i"))))
    return { type: "todo-remove", text: m[1] };
  if ((m = t.match(new RegExp(String.raw`^mark\s+(.+?)\s+as\s+(?:done|complete|finished)$`, "i"))))
    return { type: "todo-remove", text: m[1] };

  // Memory
  if ((m = t.match(/^(?:remember|don't forget|note|make a note)(?: that)?[:,]?\s+(.+)$/i)) && !/^remember (?:me|this conversation)$/i.test(l))
    return { type: "memory-add", text: m[1] };
  if ((m = t.match(/^forget(?: that| about)?\s+(.+)$/i)))
    return { type: "memory-remove", text: m[1] };
  if (/^what do you (?:know|remember)(?: about me)?$/.test(l) || /^what have you remembered$/.test(l))
    return { type: "memory-read" };

  // Quiz
  if ((m = t.match(/^(?:quiz me|test me|give me a quiz|start a quiz|can we do a quiz|let's do a quiz)(?:\s+(?:on|about|in))?\s+(.+)$/i)))
    return { type: "quiz", topic: m[1] };
  if (/^(?:quiz me|test me|give me a quiz|start a quiz)$/.test(l))
    return { type: "quiz", topic: "" };
  if (/^(?:stop|end|quit|cancel|finish)(?: the)? quiz$/.test(l))
    return { type: "quiz-stop" };

  // Google Classroom: homework
  if (/^(?:what|what's|whats|do i have|have i got|any|is there|is anything|show|check|list|read|tell me)\b.*\b(?:homework|assignments?|coursework|due)\b/.test(l) && !/\bhelp\b|\bexplain\b/.test(l))
    return { type: "homework" };

  // Gmail
  if (/^(?:check|read|any|do i have|have i got|what|what's|show|open)\b.*\b(?:e-?mails?|inbox|gmail)\b/.test(l) && !/\b(?:write|draft|send)\b/.test(l))
    return { type: "email-read" };

  // Calendar
  if (/\b(?:calendar|schedule|diary|plans|planned|am i free|am i busy)\b/.test(l) && !/^(?:add|put|book|schedule|create|remind|set|make|email|e-mail|text|message|write|draft)\b/.test(l) ||
      /^what(?:'s| is| do i have)? (?:on|happening)\b.*\b(?:today|tonight|tomorrow|this week|next week|weekend|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/.test(l))
    return { type: "calendar-read", text: l };

  // Spotify / music
  if (/^(?:pause|stop)(?: the)? (?:music|song|spotify|playback|track)$/.test(l) || (l === "pause")) return { type: "music", cmd: "pause" };
  if (/^(?:resume|continue|unpause|keep playing)(?: the)?(?: music| song| spotify| playback)?$/.test(l) || /^play(?: some)? (?:music|spotify)$/.test(l)) return { type: "music", cmd: "play" };
  if (/^(?:skip|next)(?: (?:song|track|this|this song|it))?$/.test(l)) return { type: "music", cmd: "next" };
  if (/^(?:previous|last|go back)(?: (?:song|track))?$|^play the (?:previous|last) (?:song|track)$/.test(l)) return { type: "music", cmd: "previous" };
  if (/^(?:what's|what is|whats) (?:this song|playing|this track|the song|on spotify)|^what song is (?:this|playing)|^who sings this/.test(l)) return { type: "music", cmd: "now" };
  if ((m = t.match(/^play\s+(.+?)(?:\s+on spotify)?$/i)) && !/^(?:a game|games?|with|outside|football|tag)\b/i.test(m[1]))
    return { type: "music", cmd: "search", query: m[1].replace(/^(?:some|a bit of|a little|my|me)\s+/i, "") };

  // Run any shortcut by name: "run Homework Focus", "run my dark mode shortcut"
  if ((m = t.match(/^run\s+(?:the\s+|my\s+)?(?:shortcut\s+)?(.+?)(?:\s+shortcut)?$/i)))
    return { type: "run-shortcut", name: m[1] };

  // Timers
  if (/^(?:cancel|stop|end|clear|delete)(?: the| my)? timer$/.test(l)) return { type: "timer-cancel" };
  if (/^(?:how (?:long|much time)(?: is)? (?:left|remaining)|how's my timer|check(?: the| my)? timer)/.test(l)) return { type: "timer-check" };
  if (/\btimer\b/.test(l) && /^(?:set|start|make|create|put on|give me|can i have|\d|a |an |half|one|two|three|four|five|ten|fifteen|twenty|thirty|forty|fifty|sixty|ninety)/.test(l))
    return { type: "timer-start", text: t };

  // Open an app
  if ((m = t.match(/^(?:open|launch|start|go to|load|show me)\s+(.+)$/i)))
    return { type: "open", app: m[1] };

  // Stop talking
  if (/^(?:stop|be quiet|quiet|shush|silence|that's enough)$/.test(l))
    return { type: "hush" };

  return null;
}
