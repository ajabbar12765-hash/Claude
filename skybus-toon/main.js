// Page contract: window.READY, window.render(t), window.DUR, window.EV, window.TEXTS
import { textures } from './engine/toon.js';
import * as film from './film.js';
const cv = document.getElementById('c'), g = cv.getContext('2d');
await Promise.all(['700 80px Oleo', '400 80px Oleo', '80px Slab', '500 40px Jost', '600 40px Jost'].map(f => document.fonts.load(f)));
textures();
let durs = {}, words = {};
try { durs = await (await fetch('voices/dur.json')).json(); words = await (await fetch('voices/words.json')).json(); } catch (e) {}
film.setup(durs, words);
window.DUR = film.DUR(); window.EV = film.events(); window.SRT = film.srtCues();
window.TEXTS = film.srtCues().map(c => ({ t0: c.t0, t1: c.t1, text: c.text }));
window.render = t => { g.setTransform(1, 0, 0, 1, 0, 0); film.renderFilm(g, t); };
window.READY = true;
