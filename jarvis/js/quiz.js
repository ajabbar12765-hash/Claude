// quiz.js — "quiz me on volcanoes": Gemini writes multiple-choice questions, we run the game.
import { ask } from "./brain.js";

const LETTERS = ["A", "B", "C", "D"];
let quiz = null; // { topic, questions:[{q, options[4], answer, explain}], index, score, answered }

export const inQuiz = () => !!quiz;
export const currentQuiz = () => quiz;
export const endQuiz = () => { quiz = null; };

export async function startQuiz(topic, count = 5) {
  const prompt = `Write a ${count}-question multiple-choice quiz about "${topic}" for a school student.
Make the questions clear and age-appropriate, starting easier and getting a little harder.
Each question has exactly 4 short options and exactly one correct answer. Vary which letter is correct.
Reply with JSON only, in this exact shape:
{"topic":"short topic name","questions":[{"q":"question text","options":["option","option","option","option"],"answer":0,"explain":"one short sentence explaining why the answer is right"}]}
"answer" is the index (0-3) of the correct option.`;
  const raw = await ask(prompt, { json: true, remember: false });
  const data = JSON.parse(raw.replace(/^```(?:json)?|```$/g, "").trim());
  const questions = (data.questions || [])
    .filter((q) => q && q.q && Array.isArray(q.options) && q.options.length === 4 && q.answer >= 0 && q.answer <= 3)
    .slice(0, count);
  if (!questions.length) throw new Error("bad quiz");
  quiz = { topic: data.topic || topic, questions, index: 0, score: 0, answered: false };
  return quiz;
}

export function question() {
  return quiz?.questions[quiz.index];
}

// The words Jarvis says for the current question
export function questionSpeech() {
  const q = question();
  const n = quiz.index + 1;
  return `Question ${n}. ${q.q} ` + q.options.map((o, i) => `${LETTERS[i]}: ${o}.`).join(" ");
}

// Work out which option (0-3) Sir meant, from speech or typing. Returns -1 if it isn't an answer.
export function parseAnswer(text) {
  const q = question();
  if (!q) return -1;
  const t = text.toLowerCase().replace(/[^a-z0-9\s']/g, " ").replace(/\s+/g, " ").trim();
  // exact option text
  const norm = (s) => s.toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
  const byText = q.options.findIndex((o) => norm(o) === t || (t.length > 3 && norm(o).length > 3 && t.includes(norm(o))));
  if (byText >= 0) return byText;
  // "B", "option b", "the answer is c", "I think it's d", "bee", "see"
  const sounds = { a: 0, ay: 0, eh: 0, b: 1, be: 1, bee: 1, c: 2, see: 2, sea: 2, si: 2, d: 3, dee: 3, de: 3,
    one: 0, first: 0, two: 1, second: 1, three: 2, third: 2, four: 3, fourth: 3, for: 3, "1": 0, "2": 1, "3": 2, "4": 3 };
  const m = t.match(/^(?:(?:um|er|erm|uh|ok|okay|so|is|it|it's|its|i think|i'd say|my answer is|the answer is|answer|option|letter|number|i choose|i pick|i'll go with|go with|it is)\s+)*([a-z0-9']+)(?:\s+please)?$/);
  if (m && m[1] in sounds) return sounds[m[1]];
  return -1;
}

// Mark an answer; returns { correct, rightIndex, speech, done }
export function answer(choice) {
  const q = question();
  quiz.answered = true;
  const correct = choice === q.answer;
  if (correct) quiz.score++;
  const right = `${LETTERS[q.answer]}, ${q.options[q.answer]}`;
  const praise = ["Correct, Sir.", "Quite right, Sir.", "Splendid, that's correct.", "Spot on, Sir."];
  const commiserate = ["Not quite, Sir.", "I'm afraid not, Sir.", "A valiant attempt, but no."];
  const speech = correct
    ? `${praise[quiz.index % praise.length]} ${q.explain || ""}`
    : `${commiserate[quiz.index % commiserate.length]} The answer is ${right}. ${q.explain || ""}`;
  return { correct, rightIndex: q.answer, speech: speech.trim(), done: quiz.index >= quiz.questions.length - 1 };
}

export function next() {
  quiz.index++;
  quiz.answered = false;
  return quiz.index < quiz.questions.length;
}

export function finalSpeech() {
  const { score, questions, topic } = quiz;
  const total = questions.length;
  let verdict;
  if (score === total) verdict = "A perfect score. I'm genuinely impressed, Sir.";
  else if (score >= total * 0.7) verdict = "Very well done indeed.";
  else if (score >= total * 0.4) verdict = "A respectable effort. Shall I explain the ones you missed?";
  else verdict = "Plenty of room for improvement, Sir. Shall I explain the topic simply?";
  return `That's the end of the quiz on ${topic}. You scored ${score} out of ${total}. ${verdict}`;
}

export { LETTERS };
