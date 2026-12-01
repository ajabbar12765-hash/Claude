// library.js — ready-made "skill recipes". Each one is a tiny iPad Shortcut you build once
// (steps included); tap "Add" and Jarvis knows when to use it.
// "input: true" means Jarvis passes along what you said (e.g. the note text or a number).

export const RECIPES = [
  // ----- iPad controls -----
  { group: "iPad controls", name: "Jarvis Dark Mode", desc: "switches the iPad to dark mode", sample: "",
    steps: ["Add the action <b>Set Appearance</b> and choose <b>Dark</b>."] },
  { group: "iPad controls", name: "Jarvis Light Mode", desc: "switches the iPad to light mode", sample: "",
    steps: ["Add <b>Set Appearance</b> and choose <b>Light</b>."] },
  { group: "iPad controls", name: "Jarvis Homework Focus", desc: "turns on Do Not Disturb / homework focus so notifications stay quiet", sample: "",
    steps: ["Add <b>Set Focus</b>, choose <b>Do Not Disturb</b> (or your own Focus) and <b>Turn On</b>."] },
  { group: "iPad controls", name: "Jarvis Focus Off", desc: "turns Focus / Do Not Disturb off", sample: "",
    steps: ["Add <b>Set Focus</b> and choose <b>Turn Off</b>."] },
  { group: "iPad controls", name: "Jarvis Brightness", desc: "sets screen brightness; input is a percentage number like 30", input: true, sample: "40",
    steps: ["Add <b>Set Brightness</b>.", "Tap the percentage and choose <b>Shortcut Input</b>."] },
  { group: "iPad controls", name: "Jarvis Volume", desc: "sets the volume; input is a percentage number like 50", input: true, sample: "50",
    steps: ["Add <b>Set Volume</b>.", "Tap the percentage and choose <b>Shortcut Input</b>."] },
  { group: "iPad controls", name: "Jarvis Wi-Fi Off", desc: "turns Wi-Fi off", sample: "",
    steps: ["Add <b>Set Wi-Fi</b> and choose <b>Turn Off</b>. (Careful: Jarvis needs internet, so you'll turn it back on yourself.)"] },
  { group: "iPad controls", name: "Jarvis Bluetooth", desc: "turns Bluetooth on or off; input is on or off", input: true, sample: "on",
    steps: ["Add <b>If</b>: Shortcut Input <b>is</b> on.", "Inside the If, add <b>Set Bluetooth</b> → On. In Otherwise, add <b>Set Bluetooth</b> → Off."] },
  { group: "iPad controls", name: "Jarvis Low Power", desc: "turns Low Power Mode on to save battery", sample: "",
    steps: ["Add <b>Set Low Power Mode</b> and choose <b>On</b>."] },

  // ----- Notes, tasks and writing -----
  { group: "Notes & tasks", name: "Jarvis Note", desc: "creates a new note in the Notes app; input is the note text", input: true, sample: "Test note from Jarvis",
    steps: ["Add <b>Create Note</b> (Notes).", "Tap the note body and choose <b>Shortcut Input</b>."] },
  { group: "Notes & tasks", name: "Jarvis Study Log", desc: "adds a line to my study log note, e.g. what I studied and for how long; input is the line", input: true, sample: "Studied fractions for 20 minutes",
    steps: ["First make a note in Notes called <b>Study Log</b>.", "Add <b>Append to Note</b>, choose the Study Log note, and tap the text to choose <b>Shortcut Input</b>."] },
  { group: "Notes & tasks", name: "Jarvis Task", desc: "adds a task to my task app (Todoist, Things, Microsoft To Do or Reminders); input is the task", input: true, sample: "Test task from Jarvis",
    steps: ["Search actions for your task app's name (e.g. <b>Todoist</b> → <b>Add Task</b>, <b>Things</b> → <b>Add To-Do</b>, or <b>Add New Reminder</b>).", "Tap the task title and choose <b>Shortcut Input</b>."] },

  // ----- People -----
  { group: "People", name: "Jarvis Text Mum", desc: "sends a text message to Mum straight away; input is the message", input: true, sample: "Test message from Jarvis",
    steps: ["Add <b>Send Message</b>. Tap the message and choose <b>Shortcut Input</b>.", "Tap <b>Recipients</b> and pick Mum (or anyone, and rename the shortcut, e.g. <i>Jarvis Text Dad</i>).", "Leave <b>Show When Run</b> on if you'd like to check before it sends."] },
  { group: "People", name: "Jarvis WhatsApp", desc: "sends a WhatsApp message to my chosen contact; input is the message", input: true, sample: "Test from Jarvis",
    steps: ["Search actions for <b>WhatsApp</b> → <b>Send Message</b>.", "Pick the contact, and set the message to <b>Shortcut Input</b>."] },
  { group: "People", name: "Jarvis FaceTime Mum", desc: "starts a FaceTime call with Mum", sample: "",
    steps: ["Add <b>FaceTime</b> and pick the contact."] },

  // ----- Music, media, places -----
  { group: "Music & places", name: "Jarvis Study Playlist", desc: "plays my study playlist in Apple Music", sample: "",
    steps: ["Add <b>Play Music</b> and pick your playlist.", "Optional: add <b>Set Shuffle</b> before it."] },
  { group: "Music & places", name: "Jarvis Shazam", desc: "listens and identifies the song that's playing nearby", sample: "",
    steps: ["Add <b>Recognize Music</b> (Shazam).", "Add <b>Show Result</b>."] },
  { group: "Music & places", name: "Jarvis Directions", desc: "gets directions in Maps; input is the destination", input: true, sample: "the library",
    steps: ["Add <b>Show Directions</b> (Maps).", "Tap the destination and choose <b>Shortcut Input</b>."] },
  { group: "Music & places", name: "Jarvis Photo", desc: "opens the camera to take a photo and saves it", sample: "",
    steps: ["Add <b>Take Photo</b>.", "Add <b>Save to Photo Album</b>."] },

  // ----- Smart home -----
  { group: "Smart home", name: "Jarvis Lights", desc: "turns my room lights on or off with the Home app; input is on or off", input: true, sample: "on",
    steps: ["Add <b>If</b>: Shortcut Input <b>is</b> on.", "Inside, add <b>Control Home</b> → your lights → On. In Otherwise, <b>Control Home</b> → Off."] },
];

export const GROUPS = [...new Set(RECIPES.map((r) => r.group))];
