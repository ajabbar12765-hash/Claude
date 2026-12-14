// SKYBUS · Aerolis 2075 — a 1950s "world of tomorrow" follow-along film in the Mid-century Toon style.
// One timeline: scenes, voice cues, captions and sound events all come from here.
import { PAL, shape, ink, ellipse, spline, xform, move, rrect, rect, TAU, clamp, lerp, seg, ss, eo, eio, back, twos, setClock,
  text, fit, measure, star, sparkle, rays, dashed, arrow, plane, paperFinish, kidney, hash, path, starPts } from './engine/toon.js';

export const W = 1920, H = 1080;
const mix = (a, b, k) => { const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16); const c = s => Math.round(((A >> s) & 255) * (1 - k) + ((B >> s) & 255) * k); return '#' + [16, 8, 0].map(s => c(s).toString(16).padStart(2, '0')).join(''); };
const tint = (c, k) => mix(c, '#FFFFFF', k), shade = (c, k) => mix(c, '#000000', k);
const COL = {
  paper: PAL.paper, ink: PAL.ink, product: PAL.teal, productD: PAL.tealD, accent: PAL.mustard,
  steps: [PAL.coral, PAL.mustard, PAL.blue], stop: '#C9463A', slow: '#E8A72E', high: '#6A55C8', highD: '#4B3A9C',
};

// ------------------------------------------------------------------ the timeline
const VO = [
  { id: 'v01', t: 0.6, text: "It's 2075. Morning rush hour in Aerolis.\nAnd down there, it's still a little slow." },
  { id: 'v02', t: 6.7, text: 'So we moved the traffic up.' },
  { id: 'v03', t: 8.7, text: 'Meet Skybus. Public transport that flies,\non sky lanes painted in light, each with its own speed limit.' },
  { id: 'v07', t: 16.7, text: 'The ramp folds out to meet you. For wheelchairs and strollers,\nit widens and lowers. Priority seats light up, and make room.' },
  { id: 'v06', t: 25.8, text: 'No card. No ticket. No phone. Just walk on.\nFace ID knows you, and your fare is paid.' },
  { id: 'v09', t: 33.6, text: 'Lift-off is whisper quiet. Even the birds stay put.' },
  { id: 'v11', t: 37.8, text: 'And the sky has laws. Signals on every tower.\nStop. Slow down. And something new: Too High.' },
  { id: 'v12', t: 44.9, text: 'Fly above 150 m, and the bus guides itself back into its lane.' },
  { id: 'v16', t: 51.2, text: 'Quiet. Safe. For everyone.\nThis is how a city moves.' },
];
let DURS = {}, WORDS = {};
const S = [
  { id: 'jam', t0: 0, t1: 8.2, bg: PAL.pink },
  { id: 'meet', t0: 8.2, t1: 16.2, bg: PAL.blueL },
  { id: 'ramp', t0: 16.2, t1: 25.4, bg: PAL.mustardL, iris: [0, 0] },
  { id: 'face', t0: 25.4, t1: 33.0, bg: PAL.avocadoL, iris: [0, 0] },
  { id: 'lift', t0: 33.0, t1: 37.4, bg: PAL.blueL },
  { id: 'laws', t0: 37.4, t1: 50.6, bg: '#EFE3C8' },
  { id: 'plan', t0: 50.6, t1: 55.2, bg: PAL.coralL },
  { id: 'end', t0: 55.2, t1: 60.0, bg: PAL.paper },
];
export const DUR = () => 60.0;
const word = (id, w, k = 1) => { const L = WORDS[id] || []; const v = VO.find(v => v.id === id); const hit = L.find(x => x[0].toLowerCase().replace(/[^a-z0-9]/g, '').startsWith(w)); return v.t + (hit ? hit[k] : 0); };
let T = {};
export function setup(durs, words) {
  DURS = durs || {}; WORDS = words || {};
  T = {
    honk: [1.6, 3.3, 4.9], tilt: 6.3, lanesIn: 7.0,
    busIn: 8.3, speed: word('v03', 'speed'), medal1: 15.7,
    dock: 17.5, rampOut: 18.1, widen: word('v07', 'widens'), chair: 20.9, stroll: 21.7, prio: word('v07', 'priority'), medal2: 24.9,
    card: word('v06', 'card'), ticket: word('v06', 'ticket'), phone: word('v06', 'phone'), scan1: 27.7, scan2: 30.4, paid: word('v06', 'fare'),
    lift: 34.0,
    signals: word('v11', 'signals'), stop: word('v11', 'stop'), slow: word('v11', 'slow'), high: word('v11', 'too'),
    climb: 45.6, breach: 46.4, warn: 46.5, back: 47.3, inLane: 49.0,
    pull: 50.7, endIris: 55.2,
  };
}
export function section(t) { return S.find(s => t >= s.t0 && t < s.t1) || S[S.length - 1]; }
function subs() { return VO.map(v => ({ t0: v.t - 0.1, t1: Math.min(v.t + Math.max(1.8, (DURS[v.id] || 3) + 0.6), nextStart(v)), text: v.text })); }
function nextStart(v) { const i = VO.indexOf(v); return i < VO.length - 1 ? VO[i + 1].t - 0.15 : 60; }
export function srtCues() { return subs().map(s => ({ t0: s.t0, t1: s.t1, text: s.text })); }
export function voice() { return VO.map(v => ({ id: v.id, t: v.t })); }
export function events() {
  const E = [];
  const add = (t, type, o = {}) => E.push({ t: +t.toFixed(3), type, ...o });
  T.honk.forEach(t => add(t, 'honk')); add(T.tilt, 'swish'); add(T.lanesIn, 'pen');
  add(T.busIn, 'hum'); add(T.speed, 'stamp'); add(T.medal1, 'stamp'); add(16.2, 'iris');
  add(T.dock, 'thunk'); add(T.rampOut, 'unfold'); add(T.widen, 'slide'); add(T.chair, 'roll'); add(T.stroll, 'roll'); add(T.prio, 'chime');
  add(T.medal2, 'stamp'); add(25.4, 'iris');
  add(T.card, 'strike'); add(T.ticket, 'strike'); add(T.phone, 'strike'); add(T.scan1, 'pip'); add(T.scan2, 'pip'); add(T.paid, 'stamp');
  add(T.lift, 'lift'); add(T.signals, 'blink'); add(T.stop, 'stamp'); add(T.slow, 'stamp'); add(T.high, 'stamp'); add(T.high + 0.5, 'chime');
  add(T.climb, 'whistleUp'); add(T.warn, 'alarm'); add(T.back, 'whistleDown'); add(T.inLane, 'chime');
  add(T.pull, 'swish'); add(T.endIris, 'iris'); add(56.0, 'final');
  S.forEach(s => add(s.t0, 'scene', { id: s.id }));
  VO.forEach(v => add(v.t, 'vo', { id: v.id }));
  return E.sort((a, b) => a.t - b.t);
}

// ------------------------------------------------------------------ helpers
function cam(ctx, cx, cy, z = 1, r = 0) { ctx.translate(W / 2, H / 2); ctx.scale(z, z); ctx.rotate(r); ctx.translate(-cx, -cy); }
function bg(ctx, col) { ctx.fillStyle = col; ctx.fillRect(-6000, -6000, 14000, 14000); }
const pop = (t, t0, d = 0.28) => back(seg(t, t0, t0 + d), 1.9);
const sd = (s) => Math.floor(s * 1000) % 997;

// 1950s caption card (one or two lines)
function subtitle(ctx, t) {
  const cue = subs().find(s => t >= s.t0 && t < s.t1); if (!cue) return;
  const a = Math.min(ss(seg(t, cue.t0, cue.t0 + 0.16)), 1 - ss(seg(t, cue.t1 - 0.16, cue.t1)));
  const L = cue.text.split('\n'), px = 38, font = `500 ${px}px Jost`;
  const w = Math.min(1700, Math.max(...L.map(l => measure(ctx, l, font))) + 130), h = 34 + L.length * px * 1.22, x = W / 2 - w / 2, y = H - 44 - h;
  ctx.save(); ctx.globalAlpha = a; ctx.translate(0, (1 - a) * 10);
  shape(ctx, rrect(x, y, w, h, 14), { fill: COL.paper, line: 3.2, seed: 901, grain: 0.15, breaks: 0.08, off: [5, 5] });
  star(ctx, x + 32, y + h / 2, 13, { n: 8, inner: 0.4, fill: COL.accent, off: [0, 0], rot: t * 0.8 });
  star(ctx, x + w - 32, y + h / 2, 13, { n: 8, inner: 0.4, fill: COL.accent, off: [0, 0], rot: -t * 0.8 });
  L.forEach((l, i) => text(ctx, l, W / 2, y + 17 + px * 0.92 + i * px * 1.22, { font, fill: COL.ink, align: 'center' }));
  ctx.restore();
}
function stepHeader(ctx, t, t0, label, num, of = 2) {
  const k = eo(seg(twos(t), t0 + 0.05, t0 + 0.4)); if (k <= 0) return;
  ctx.save(); ctx.translate(-(1 - k) * 640, 0);
  shape(ctx, ellipse(118, 122, 52, 52, 40), { fill: COL.ink, line: 0, seed: 700, grain: 0.1, off: [0, 0] });
  if (num) text(ctx, String(num), 118, 144, { font: '60px Slab', fill: COL.paper, align: 'center' });
  else star(ctx, 118, 122, 38, { n: 12, inner: 0.6, fill: COL.accent, off: [0, 0] });
  if (num) text(ctx, `STEP ${num} OF ${of}`, 192, 96, { font: '600 22px Jost', fill: COL.ink, track: 6 });
  text(ctx, label, 190, num ? 160 : 146, { font: '54px Slab', fill: COL.ink, plate: PAL.white, off: [4, 4] });
  ctx.restore();
}
function tag(ctx, t, t0, str, x, y, o = {}) {
  const k = pop(t, t0); if (k <= 0) return null;
  if (o.t1 && t > o.t1) return null;
  const px = o.px || 34, font = `${o.bold ? 600 : 500} ${px}px Jost`;
  const w = measure(ctx, str, font) + 96, h = 30 + px * 1.2;
  const X = o.align === 'right' ? x - w : o.align === 'center' ? x - w / 2 : x;
  ctx.save(); ctx.translate(X + w / 2, y + h / 2); ctx.scale(k, k); ctx.translate(-(X + w / 2), -(y + h / 2));
  shape(ctx, rrect(X, y, w, h, 14), { fill: o.fill || COL.paper, line: 3.6, seed: 710 + (o.seed || 0), grain: 0.15, off: [6, 5] });
  star(ctx, X + 38, y + h / 2, 16, { n: 8, inner: 0.42, fill: o.star || COL.accent, off: [0, 0], rot: t * 0.6 });
  text(ctx, str, X + 66, y + 15 + px * 0.92, { font, fill: COL.ink });
  if (o.strike != null) { const u = eo(seg(t, o.strike, o.strike + 0.22)); if (u > 0) ink(ctx, [[X + 20, y + h * .62], [X + 20 + (w - 40) * u, y + h * .38]], 7, { color: COL.stop, seed: 77 + (o.seed || 0) }); }
  ctx.restore();
  return { x: X, y, w, h };
}
function callout(ctx, t, t0, cx, cy, r, inner, bgc, leader, t1 = 1e9) {
  const k = back(seg(t, t0, t0 + 0.32), 1.5) * (1 - ss(seg(t, t1, t1 + 0.25))); if (k <= 0.01) return;
  const R = r * k;
  if (leader) { const a = Math.atan2(leader[1] - cy, leader[0] - cx); dashed(ctx, [[cx + Math.cos(a) * (R + 14), cy + Math.sin(a) * (R + 14)], leader], 4, 14, 10, -t * 40, COL.ink, clamp(k)); shape(ctx, ellipse(leader[0], leader[1], 9, 9, 12), { fill: COL.ink, line: 0, off: [0, 0], grain: 0 }); }
  shape(ctx, ellipse(cx, cy, R + 16, R + 16, 72), { fill: COL.paper, line: 4.5, seed: 720, grain: 0.15, breaks: 0.05 });
  ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.clip();
  ctx.fillStyle = bgc; ctx.fillRect(cx - R, cy - R, 2 * R, 2 * R);
  ctx.translate(cx, cy); ctx.scale(k, k); inner(ctx); ctx.restore();
  ink(ctx, ellipse(cx, cy, R, R, 72), 4, { closed: true, seed: 721, breaks: 0.1 });
}
function medallion(ctx, t, tStamp, x, y, i, r = 96) {
  const k = pop(t, tStamp, 0.24); if (k <= 0) return;
  ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.rotate((1 - k) * 0.4);
  star(ctx, 0, 0, r * 1.2, { n: 16, inner: 0.84, fill: PAL.white, off: [0, 0], rot: i * 0.2 });
  shape(ctx, ellipse(0, 0, r, r, 64), { fill: COL.steps[i % 3], line: 5, seed: 730 + i, grain: 0.3 });
  text(ctx, String(i + 1), 0, r * 0.38, { font: `${Math.round(r * 1.1)}px Slab`, fill: COL.ink, plate: PAL.white, off: [5, 5], align: 'center' });
  ctx.restore();
}

// ------------------------------------------------------------------ cast & props (all soft, rounded, flat)
function car(ctx, x, y, s, col, seed) {
  const bod = rrect(x - 74 * s, y - 50 * s, 148 * s, 46 * s, 22 * s);
  const dome = spline([[x - 44 * s, y - 48 * s], [x - 30 * s, y - 84 * s], [x + 20 * s, y - 88 * s], [x + 42 * s, y - 50 * s]], true, 8);
  shape(ctx, dome, { fill: tint(col, .55), line: 3.4, seed: seed + 1, grain: .2 });
  shape(ctx, bod, { fill: col, line: 3.6, seed, grain: .3, shade: [{ pts: rect(x - 80 * s, y - 24 * s, 170 * s, 30 * s), color: shade(col, .18) }] });
  for (const wx of [-42, 42]) shape(ctx, ellipse(x + wx * s, y - 4 * s, 15 * s, 15 * s, 18), { fill: COL.ink, line: 0, seed: seed + 3, grain: 0 });
}
function windows(ctx, x0, y0, x1, y1, col, seed, lit = 0) {
  const cw = 46, ch = 70;
  for (let y = y0; y + 40 < y1; y += ch) for (let x = x0; x + 26 < x1; x += cw) {
    const h = hash(x * .1, y * .1, seed);
    plane(ctx, rrect(x, y, 26, 40, 13), h < lit ? PAL.mustardL : col, { grain: .1 });
  }
}
function tower(ctx, x, top, w, base, col, seed, o = {}) {
  const r = Math.min(w * .32, 70);
  const P = rrect(x, top, w, base - top + 40, r);
  shape(ctx, P, { fill: col, line: 4, seed, grain: .3, breaks: .2, shade: [{ pts: rect(x + w * .72, top - 10, w, base - top + 60), color: shade(col, .1) }] });
  windows(ctx, x + 22, top + r * .7, x + w - 14, base - 10, shade(col, .32), seed, o.lit ?? .12);
  if (o.garden) for (let y = top + 150; y < base - 60; y += 210) { shape(ctx, rrect(x - 14, y, w + 28, 16, 8), { fill: PAL.paperD, line: 3, seed: seed + y, grain: .2 }); for (let k = 0; k < 4; k++) shape(ctx, ellipse(x + 10 + k * (w - 20) / 3, y - 8, 20, 16, 16), { fill: PAL.avocado, line: 2.6, seed: seed + y + k, grain: .3 }); }
}
function signalBar(ctx, x, y, s, t, on = 1, which = -1) {
  shape(ctx, rrect(x - 22 * s, y - 64 * s, 44 * s, 128 * s, 22 * s), { fill: COL.ink, line: 0, seed: 55, grain: .1 });
  const L = [COL.stop, COL.slow, '#5BAE6A'];
  L.forEach((c, i) => { const lit = which < 0 ? (Math.floor(twos(t, 3) + i) % 3 === 0 ? 1 : .35) : (i === which ? 1 : .3);
    plane(ctx, ellipse(x, y - 38 * s + i * 38 * s, 13 * s, 13 * s, 18), lit * on > .5 ? c : shade(c, .45)); });
}
// Skybus: a capsule with a window band, a mustard stripe and four duct rings on top. o.door 0..1, o.spin, o.num
function skybus(ctx, x, y, s, t, o = {}) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s * (o.dir || 1), s); if (o.rot) ctx.rotate(o.rot);
  const spin = t * 22;
  for (const dx of [-120, 120]) {
    ink(ctx, [[dx * .9, -58], [dx, -92]], 6, { seed: 3 + dx, taper: false });
    shape(ctx, ellipse(dx, -96, 62, 14, 36), { fill: PAL.chrome, line: 3.4, seed: 5 + dx, grain: .2 });
    for (let k = 0; k < 3; k++) { const a = spin + k * 2.09; ink(ctx, [[dx, -98], [dx + Math.cos(a) * 54, -98 + Math.sin(a) * 9]], 3, { color: PAL.inkSoft, seed: 9 + k, alpha: .5 }); }
  }
  const body = rrect(-200, -66, 400, 132, 66);
  shape(ctx, body, { fill: COL.product, line: 4.4, seed: 101, grain: .3, shade: [{ pts: rect(-260, 22, 520, 80), color: COL.productD }] });
  shape(ctx, rrect(-160, -42, 300, 46, 23), { fill: PAL.white, line: 3, seed: 102, grain: .1 });
  for (let i = 0; i < 6; i++) plane(ctx, ellipse(-128 + i * 50, -19, 16, 14, 18), i === 0 && o.door != null ? shade(PAL.blue, .1) : PAL.blueL);
  ink(ctx, [[-196, 14], [196, 14]], 8, { color: COL.accent, seed: 104, taper: false, wob: .1 });
  shape(ctx, ellipse(150, -18, 28, 28, 24), { fill: PAL.mustardL, line: 3, seed: 105, grain: .1 });   // the nose lamp
  shape(ctx, ellipse(-150, 40, 22, 22, 24), { fill: PAL.white, line: 3, seed: 106 });
  text(ctx, String(o.num || 7), -150, 52, { font: '32px Slab', fill: COL.ink, align: 'center' });
  if (o.door != null && o.door > 0) {   // a rounded door on the rear quarter, opening downward
    const d = clamp(o.door); shape(ctx, rrect(-70, -40, 74, 100 * d + 4, 18), { fill: PAL.inkSoft, line: 3, seed: 107, grain: .1 });
  }
  ctx.restore();
}
function head(ctx, x, y, s, skin, hair, o = {}) {
  const P = []; for (let i = 0; i < 40; i++) { const a = i / 40 * TAU; let r = 1; const da = Math.atan2(Math.sin(a - .1), Math.cos(a - .1)); r += .42 * Math.exp(-da * da / .05); P.push([x + Math.cos(a) * 30 * s * r, y + Math.sin(a) * 36 * s]); }
  shape(ctx, P, { fill: skin, line: 3.4, seed: o.seed || 31, grain: .2, breaks: .12 });
  const hp = o.long ? spline([[x - 34 * s, y + 30 * s], [x - 36 * s, y - 20 * s], [x - 6 * s, y - 44 * s], [x + 24 * s, y - 32 * s], [x + 12 * s, y - 16 * s], [x - 14 * s, y - 6 * s], [x - 20 * s, y + 34 * s]], true, 8)
    : o.white ? spline([[x - 30 * s, y + 6 * s], [x - 26 * s, y - 28 * s], [x + 6 * s, y - 40 * s], [x + 20 * s, y - 30 * s], [x - 6 * s, y - 20 * s], [x - 16 * s, y + 6 * s]], true, 8)
      : spline([[x - 32 * s, y + 8 * s], [x - 28 * s, y - 30 * s], [x + 8 * s, y - 42 * s], [x + 26 * s, y - 26 * s], [x + 4 * s, y - 22 * s], [x - 14 * s, y - 4 * s]], true, 8);
  shape(ctx, hp, { fill: hair, line: 3, seed: (o.seed || 31) + 1, grain: .2 });
  const bl = o.blink ? .2 : 1;
  plane(ctx, ellipse(x + 14 * s, y - 6 * s, 3.6 * s, 4.6 * s * bl, 10), COL.ink);
  ink(ctx, [[x + 10 * s, y + 18 * s], [x + 20 * s, y + 16 * s]], 2.4 * s, { seed: 33 });
}
// a walking or standing rider, side view facing right; feet at (x,y), ~300 px tall at s=1
function rider(ctx, x, y, s, t, o = {}) {
  const ph = o.walk ? twos(t) * 7.5 : 0, sw = o.walk ? Math.sin(ph) * .42 : 0;
  const hip = [x, y - 132 * s];
  for (const [k, c] of [[-1, shade(o.pants, .12)], [1, o.pants]]) {
    const a = Math.PI / 2 + sw * k, knee = [hip[0] + Math.cos(a) * 66 * s, hip[1] + Math.sin(a) * 66 * s], foot = [knee[0] + Math.cos(a - Math.abs(sw) * .3) * 66 * s, y];
    ink(ctx, [hip, knee, foot], 22 * s, { color: c, taper: false, wob: .15, seed: 40 + k });
    shape(ctx, ellipse(foot[0] + 10 * s, y - 6 * s, 18 * s, 8 * s, 14), { fill: COL.ink, line: 0, seed: 44 + k, grain: 0 });
  }
  const torso = spline([[x - 30 * s, y - 120 * s], [x + 32 * s, y - 122 * s], [x + 26 * s, y - 238 * s], [x - 24 * s, y - 240 * s]], true, 8);
  shape(ctx, torso, { fill: o.body, line: 3.6, seed: 46, grain: .3 });
  const shp = [x + 2 * s, y - 222 * s], swing = o.walk ? -sw * .9 : 0, aa = o.armA ?? (Math.PI / 2 + swing);
  const el = [shp[0] + Math.cos(aa) * 56 * s, shp[1] + Math.sin(aa) * 56 * s], a2 = o.armB ?? (aa - .2), hand = [el[0] + Math.cos(a2) * 50 * s, el[1] + Math.sin(a2) * 50 * s];
  ink(ctx, [shp, el, hand], 18 * s, { color: shade(o.body, .08), taper: false, wob: .1, seed: 48 });
  shape(ctx, ellipse(hand[0], hand[1], 10 * s, 10 * s, 14), { fill: o.skin || PAL.skin, line: 2.4, seed: 49, grain: .1 });
  if (o.cane) { ink(ctx, [hand, [hand[0] + 16 * s, y]], 6 * s, { color: PAL.brown, taper: false, seed: 50 }); }
  head(ctx, x + 6 * s, y - 280 * s, s, o.skin || PAL.skin, o.hair || PAL.hair, { long: o.long, white: o.white, blink: o.blink, seed: o.seed || 31 });
  return { hand };
}
// a rider in a wheelchair, facing right; ground at y
function chairRider(ctx, x, y, s, t, o = {}) {
  const rot = (o.roll || 0);
  ink(ctx, [[x - 40 * s, y - 120 * s], [x - 40 * s, y - 210 * s]], 7 * s, { seed: 60, taper: false });
  ink(ctx, [[x - 40 * s, y - 120 * s], [x + 40 * s, y - 120 * s], [x + 58 * s, y - 20 * s]], 6 * s, { seed: 61, taper: false });
  // person sitting
  ink(ctx, [[x - 20 * s, y - 132 * s], [x + 44 * s, y - 132 * s], [x + 50 * s, y - 34 * s]], 22 * s, { color: o.pants, taper: false, seed: 62, wob: .1 });
  shape(ctx, ellipse(x + 60 * s, y - 28 * s, 18 * s, 8 * s, 14), { fill: COL.ink, line: 0, seed: 63, grain: 0 });
  shape(ctx, spline([[x - 46 * s, y - 128 * s], [x + 14 * s, y - 130 * s], [x + 6 * s, y - 246 * s], [x - 40 * s, y - 248 * s]], true, 8), { fill: o.body, line: 3.6, seed: 64, grain: .3 });
  ink(ctx, [[x - 14 * s, y - 226 * s], [x + 10 * s, y - 170 * s], [x - 6 * s, y - 110 * s]], 17 * s, { color: shade(o.body, .08), taper: false, seed: 65 });
  head(ctx, x - 10 * s, y - 290 * s, s, o.skin || PAL.skinD, o.hair || PAL.hair, { long: true, seed: 66 });
  // wheels
  ink(ctx, ellipse(x - 20 * s, y - 62 * s, 62 * s, 62 * s, 40), 6 * s, { closed: true, seed: 67 });
  for (let k = 0; k < 3; k++) { const a = rot + k * 2.09; ink(ctx, [[x - 20 * s, y - 62 * s], [x - 20 * s + Math.cos(a) * 58 * s, y - 62 * s + Math.sin(a) * 58 * s]], 2.6 * s, { seed: 68 + k, color: PAL.inkSoft }); }
  shape(ctx, ellipse(x + 62 * s, y - 14 * s, 14 * s, 14 * s, 16), { fill: COL.ink, line: 0, seed: 71, grain: 0 });
}
function stroller(ctx, x, y, s, o = {}) {
  ink(ctx, [[x - 70 * s, y - 150 * s], [x - 40 * s, y - 70 * s], [x + 50 * s, y - 70 * s]], 6 * s, { seed: 80, taper: false });
  shape(ctx, spline([[x - 52 * s, y - 82 * s], [x + 66 * s, y - 82 * s], [x + 70 * s, y - 130 * s], [x + 20 * s, y - 170 * s], [x - 50 * s, y - 140 * s]], true, 8), { fill: PAL.coral, line: 3.6, seed: 81, grain: .3 });
  shape(ctx, spline([[x - 8 * s, y - 128 * s], [x + 30 * s, y - 170 * s], [x + 68 * s, y - 128 * s]], true, 6), { fill: PAL.coralD, line: 3, seed: 82, grain: .2 });
  for (const wx of [-36, 44]) { ink(ctx, ellipse(x + wx * s, y - 20 * s, 20 * s, 20 * s, 24), 5 * s, { closed: true, seed: 83 + wx }); }
}
function bird(ctx, x, y, s, t, seed) {
  const bob = Math.floor(twos(t, 6) + seed) % 5 === 0 ? -3 : 0;
  shape(ctx, ellipse(x, y - 16 * s + bob, 22 * s, 15 * s, 20), { fill: PAL.plum, line: 2.8, seed, grain: .2 });
  shape(ctx, ellipse(x + 18 * s, y - 32 * s + bob, 11 * s, 11 * s, 16), { fill: PAL.plum, line: 2.6, seed: seed + 1, grain: .2 });
  shape(ctx, [[x + 27 * s, y - 35 * s + bob], [x + 40 * s, y - 31 * s + bob], [x + 27 * s, y - 28 * s + bob]], { fill: COL.accent, line: 1.8, seed: seed + 2, grain: 0 });
  plane(ctx, ellipse(x + 21 * s, y - 34 * s + bob, 2.4 * s, 2.6 * s, 8), PAL.white);
  ink(ctx, [[x - 18 * s, y - 14 * s + bob], [x - 34 * s, y - 22 * s + bob]], 5 * s, { color: PAL.plum, seed: seed + 3 });
}
// the three law signs
function signStop(ctx, x, y, r, seed = 1) {
  const P = []; for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + i * Math.PI / 4; P.push([x + Math.cos(a) * r, y + Math.sin(a) * r]); }
  shape(ctx, P, { fill: COL.stop, line: 5, seed, grain: .25 });
  ink(ctx, P.map(([a, b]) => [x + (a - x) * .86, y + (b - y) * .86]), 4, { closed: true, color: PAL.white, seed: seed + 1, breaks: .1 });
  text(ctx, 'STOP', x, y + r * .2, { font: `${Math.round(r * .52)}px Slab`, fill: PAL.white, align: 'center' });
}
function signSlow(ctx, x, y, r, seed = 2) {
  const P = [[x, y - r * 1.02], [x + r * 1.06, y + r * .78], [x - r * 1.06, y + r * .78]];
  shape(ctx, spline(P, true, 2).length ? P : P, { fill: COL.slow, line: 5, seed, grain: .25 });
  for (const dy of [-.18, .14]) ink(ctx, [[x - r * .3, y + r * dy], [x, y + r * (dy + .26)], [x + r * .3, y + r * dy]], 10, { seed: seed + dy * 10, taper: false });
  text(ctx, 'SLOW DOWN', x, y + r * 1.18, { font: `${Math.round(r * .26)}px Slab`, fill: COL.ink, plate: PAL.white, off: [3, 3], align: 'center' });
}
// the NEW sign: a violet shield-hexagon, an arrow striking a ceiling bar, and a MAX 150 m plate
function signHigh(ctx, x, y, r, t, flash = 0, seed = 3) {
  const P = [[x, y - r], [x + r * .9, y - r * .6], [x + r * .9, y + r * .55], [x, y + r], [x - r * .9, y + r * .55], [x - r * .9, y - r * .6]];
  if (flash > 0) rays(ctx, x, y, 28, r * 2.1, PAL.white, { rot: t * .3, alpha: .55 * flash, r0: r * .9 });
  shape(ctx, P, { fill: flash > .5 && Math.floor(twos(t, 6)) % 2 ? tint(COL.high, .25) : COL.high, line: 5, seed, grain: .25, shade: [{ pts: rect(x - r, y + r * .2, 2 * r, r), color: COL.highD }] });
  ink(ctx, P.map(([a, b]) => [x + (a - x) * .86, y + (b - y) * .86]), 4, { closed: true, color: PAL.white, seed: seed + 1, breaks: .1 });
  shape(ctx, rrect(x - r * .5, y - r * .58, r, r * .12, r * .06), { fill: PAL.white, line: 0, seed: seed + 2, grain: 0 });
  shape(ctx, [[x, y - r * .4], [x - r * .2, y - r * .14], [x - r * .08, y - r * .14], [x - r * .08, y + r * .14], [x + r * .08, y + r * .14], [x + r * .08, y - r * .14], [x + r * .2, y - r * .14]], { fill: PAL.white, line: 0, seed: seed + 3, grain: 0 });
  for (const k of [-1, 1]) ink(ctx, [[x + k * r * .3, y - r * .36], [x + k * r * .42, y - r * .24]], 5, { color: PAL.white, seed: seed + 5 + k });
  text(ctx, 'TOO HIGH', x, y + r * .46, { font: `${Math.round(r * .25)}px Slab`, fill: PAL.white, align: 'center' });
  shape(ctx, rrect(x - r * .62, y + r * 1.12, r * 1.24, r * .38, r * .1), { fill: PAL.white, line: 4, seed: seed + 6, grain: .1 });
  text(ctx, 'MAX 150 m', x, y + r * 1.4, { font: `600 ${Math.round(r * .22)}px Jost`, fill: COL.highD, align: 'center' });
}
function lane(ctx, x0, x1, y, t, u = 1, label) {
  const xe = lerp(x0, x1, u);
  plane(ctx, rrect(x0, y - 16, Math.max(1, xe - x0), 32, 16), PAL.white, { alpha: .55 });
  dashed(ctx, [[x0, y], [xe, y]], 6, 34, 26, -t * 60, COL.accent);
  if (label && u > .9) { /* nothing */ }
}
function speedDisc(ctx, x, y, r, n, k = 1) {
  if (k <= 0) return; ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
  shape(ctx, ellipse(0, 0, r, r, 40), { fill: PAL.white, line: 5, seed: 300 + n, grain: .1 });
  ink(ctx, ellipse(0, 0, r * .8, r * .8, 40), 6, { closed: true, color: COL.stop, seed: 301 + n });
  text(ctx, String(n), 0, r * .26, { font: `${Math.round(r * .78)}px Slab`, fill: COL.ink, align: 'center' });
  ctx.restore();
}
function cloud(ctx, x, y, s, seed) { shape(ctx, kidney(x, y, 90 * s, 0), { fill: PAL.white, line: 0, seed, grain: .15, off: [0, 0], alpha: .9 }); }

// ------------------------------------------------------------------ scenes
function sJam(ctx, t, s) {
  const u = t - s.t0, tilt = eio(seg(t, T.tilt, s.t1));
  bg(ctx, s.bg); ctx.save();
  cam(ctx, 960, lerp(540, -560, tilt), lerp(1.0, 1.04, ss(u / 6)));
  // the sky above (where the lanes will be)
  plane(ctx, rect(-600, -1700, 3100, 1500), PAL.blueL);
  cloud(ctx, 400, -900, 1.4, 5); cloud(ctx, 1500, -1100, 1.1, 6);
  for (const [i, y] of [[0, -760], [1, -520]].entries()) lane(ctx, -300, 2300, y[1], t, eo(seg(t, T.lanesIn + i * .3, T.lanesIn + 1.2 + i * .3)));
  // towers
  const TW = [[-80, 0, 260, PAL.paperD], [210, -180, 230, PAL.coralL], [1500, -120, 250, PAL.mustardL], [1780, 30, 240, PAL.paperD]];
  TW.forEach(([x, top, w, c], i) => tower(ctx, x, top, w, 760, c, 10 + i, { garden: i % 2 === 0 }));
  // street
  plane(ctx, rect(-600, 700, 3100, 420), shade(s.bg, .25));
  plane(ctx, rect(-600, 680, 3100, 30), PAL.paperD);
  dashed(ctx, [[-600, 905], [2500, 905]], 6, 40, 40, 0, PAL.paper);
  const CC = [PAL.coral, PAL.blue, PAL.mustard, PAL.avocado, PAL.white, PAL.plum, PAL.brownL];
  for (const [row, yy, dir] of [[0, 860, 1], [1, 1010, -1]]) for (let i = 0; i < 13; i++) {
    const creep = twos(t, 6) * 5 * dir * (Math.sin(t * 1.3 + i) > .3 ? 1 : 0);
    const x = -260 + i * 190 + row * 90 + (creep % 30);
    car(ctx, x, yy, 1, CC[(i * 3 + row) % CC.length], 200 + i + row * 20);
  }
  // honks
  T.honk.forEach((h, i) => { const k = pop(t, h) * (1 - ss(seg(t, h + .5, h + .8))); if (k > 0) { const X = [520, 1220, 860][i], Y = [770, 790, 930][i]; ctx.save(); ctx.translate(X, Y); ctx.scale(k, k); star(ctx, 0, 0, 52, { n: 10, inner: .55, fill: PAL.white, line: 3, seed: 400 + i }); text(ctx, 'BEEP', 0, 9, { font: '24px Slab', fill: COL.ink, align: 'center' }); ctx.restore(); } });
  ctx.restore();
  // kicker card: the year
  const k = pop(t, .5) * (1 - ss(seg(t, T.tilt, T.tilt + .4)));
  if (k > 0) { ctx.save(); ctx.translate(250, 170); ctx.scale(k, k); shape(ctx, rrect(-180, -90, 360, 180, 30), { fill: COL.paper, line: 4, seed: 410, grain: .2 });
    text(ctx, 'Aerolis', 0, -12, { font: '700 64px Oleo', fill: COL.stop, align: 'center' }); text(ctx, '2075 · 7:40 AM', 0, 52, { font: '600 34px Jost', fill: COL.ink, align: 'center', track: 2 }); ctx.restore(); }
}
function sMeet(ctx, t, s) {
  const u = t - s.t0, bx = lerp(-300, 1900, (t - T.busIn) / 7.6);
  bg(ctx, s.bg); ctx.save(); cam(ctx, lerp(900, 1060, ss(u / 8)), 540, 1);
  rays(ctx, 960, 300, 30, 1600, PAL.white, { rot: t * .02, alpha: .25 });
  cloud(ctx, 300, 180, 1.2, 7); cloud(ctx, 1600, 140, 1, 8);
  tower(ctx, -120, 380, 300, 1200, PAL.paperD, 21, { garden: true });
  tower(ctx, 1760, 300, 330, 1200, PAL.mustardL, 22);
  tower(ctx, 1200, 640, 240, 1200, PAL.coralL, 23);
  signalBar(ctx, 1730, 520, .8, t);
  lane(ctx, -400, 2400, 380, t); lane(ctx, -400, 2400, 640, t);
  // a far bus on the lower lane, going the other way
  skybus(ctx, lerp(2100, -400, (t - s.t0) / 8), 640, .45, t, { num: 21, dir: -1 });
  skybus(ctx, bx, 380 + Math.sin(t * 2) * 4, 1, t, { num: 7 });
  speedDisc(ctx, 980, 470, 52, 60, pop(t, T.speed));
  ctx.restore();
  if (t > T.busIn + 1.0) tag(ctx, t, T.busIn + 1.2, 'SKYBUS · PUBLIC TRANSPORT THAT FLIES', 960, 92, { align: 'center', bold: true });
  if (t > T.speed) tag(ctx, t, T.speed + .15, 'Every lane has a speed limit', 1080, 520, { px: 30 });
  medallion(ctx, t, T.medal1, 1320, 330, 0);
}
const DECK = { x0: 380, x1: 1250, y: 760 };
function station(ctx, t, s, o = {}) {
  tower(ctx, -200, -400, 560, 1300, PAL.paperD, 31, { garden: true });
  shape(ctx, rrect(DECK.x0 - 40, DECK.y, DECK.x1 - DECK.x0 + 40, 44, 22), { fill: PAL.white, line: 4, seed: 32, grain: .2, shade: [{ pts: rect(DECK.x0 - 60, DECK.y + 26, 1000, 40), color: PAL.paperD }] });
  ink(ctx, [[DECK.x0 - 20, DECK.y + 44], [DECK.x0 + 120, DECK.y + 150]], 7, { seed: 33, taper: false });
  // glass rail (back)
  plane(ctx, rrect(DECK.x0, DECK.y - 120, DECK.x1 - DECK.x0 - 20, 120, 18), PAL.white, { alpha: .35 });
  ink(ctx, [[DECK.x0, DECK.y - 120], [DECK.x1 - 20, DECK.y - 120]], 5, { seed: 34, taper: false, color: PAL.inkSoft });
}
function sRamp(ctx, t, s) {
  const u = t - s.t0;
  bg(ctx, s.bg); ctx.save(); cam(ctx, lerp(940, 980, ss(u / 9)), 520, lerp(1.0, 1.04, ss(u / 9)));
  rays(ctx, 1300, 380, 30, 1500, PAL.white, { rot: t * .02, alpha: .25 });
  station(ctx, t, s);
  const by = lerp(600, DECK.y - 68, eo(seg(t, s.t0, T.dock)));
  const bx = 1540 + lerp(260, 0, eo(seg(t, s.t0, T.dock)));
  // ramp: two leaves hinged at the door sill (x≈1430, y≈DECK.y-2), unfolding toward the deck
  const hx = bx - 70, hy = DECK.y + 2, r1 = eio(seg(t, T.rampOut, T.rampOut + .8)), r2 = eio(seg(t, T.rampOut + .5, T.rampOut + 1.3));
  const wide = ss(seg(t, T.widen, T.widen + .6));
  skybus(ctx, bx, by, 1.05, t, { num: 7, door: ss(seg(t, T.dock + .2, T.dock + .6)) });
  if (r1 > 0) {
    const a1 = lerp(-Math.PI / 2, -Math.PI, r1), L = 110, p1 = [hx + Math.cos(a1) * L, hy + Math.sin(a1) * L];
    const a2 = a1 + lerp(Math.PI, 0, r2), p2 = [p1[0] + Math.cos(a2) * L, p1[1] + Math.sin(a2) * L];
    const th = 13 + wide * 5;
    const plank = (A, B2, sd) => { const L2 = Math.hypot(B2[0] - A[0], B2[1] - A[1]), an = Math.atan2(B2[1] - A[1], B2[0] - A[0]);
      shape(ctx, xform(rrect(-4, -th, L2 + 8, th * 2, th * .9), A[0], A[1], an), { fill: PAL.white, line: 4, seed: sd, grain: .15, shade: [{ pts: xform(rect(-10, th * .2, L2 + 20, th), A[0], A[1], an), color: PAL.chrome }] }); };
    plank([hx, hy], p1, 120); plank(p1, p2, 121);
    if (wide > 0) ink(ctx, [[hx, hy - th], p1.map((v, i) => v - (i ? th : 0)), [p2[0], p2[1] - th]], 6, { color: COL.accent, taper: false, seed: 122, alpha: wide });
  }
  // riders: the wheelchair rolls on, the parent with a stroller follows
  const cx = lerp(560, 1430, eio(seg(t, T.chair, T.chair + 2.3))), ca = 1 - ss(seg(t, T.chair + 1.9, T.chair + 2.3));
  if (ca > 0) { ctx.save(); ctx.globalAlpha = ca; chairRider(ctx, cx, DECK.y, .82, t, { body: PAL.plum, pants: '#3B4766', roll: (cx - 560) / 40 }); ctx.restore(); }
  const px = lerp(260, 1260, eio(seg(t, T.stroll, T.stroll + 2.6))), pa = 1 - ss(seg(t, T.stroll + 2.2, T.stroll + 2.6)), walking = t > T.stroll && t < T.stroll + 2.6;
  if (pa > 0) { ctx.save(); ctx.globalAlpha = pa; stroller(ctx, px + 120, DECK.y, .9); rider(ctx, px, DECK.y, .85, t, { body: PAL.blue, pants: PAL.brown, walk: walking, armA: -.15, armB: .1, seed: 140 }); ctx.restore(); }
  ctx.restore();
  stepHeader(ctx, t, s.t0, 'The ramp folds out', 1);
  if (t > T.widen) tag(ctx, t, T.widen, 'Widens + lowers for wheels', 1180, 230, { px: 30, t1: T.prio - .1 });
  callout(ctx, t, T.prio, 1560, 300, 150, c => {
    plane(c, rect(-200, 40, 400, 200), PAL.paperD);
    for (let i = 0; i < 3; i++) { const x = -110 + i * 110, up = i < 2 ? eo(seg(t, T.prio + .4 + i * .2, T.prio + .8 + i * .2)) : 0;
      shape(c, rrect(x - 36, -20 - up * 40, 72, 26 + 0 * up, 12), { fill: i === 2 ? COL.accent : PAL.blue, line: 3, seed: 150 + i, grain: .2 });
      shape(c, rrect(x - 36, -110, 24, 94, 12), { fill: i === 2 ? COL.accent : PAL.blue, line: 3, seed: 160 + i, grain: .2 }); }
    sparkle(c, 110, -130, 26, { fill: PAL.white, rot: t }); text(c, 'PRIORITY', 0, 110, { font: '600 30px Jost', fill: COL.ink, align: 'center', track: 4 });
  }, PAL.coralL, [1470, 560], s.t1 - .7);
  medallion(ctx, t, T.medal2, 1400, 520, 1);
}
function sFace(ctx, t, s) {
  const u = t - s.t0;
  bg(ctx, s.bg); ctx.save(); cam(ctx, 960, 540, lerp(1.0, 1.05, ss(u / 7.6)));
  rays(ctx, 860, 420, 30, 1500, PAL.white, { rot: t * .02, alpha: .25 });
  plane(ctx, rect(-200, 820, 2400, 400), PAL.white);
  plane(ctx, rect(-200, 820, 2400, 16), PAL.paperDD);
  skybus(ctx, 1840, 620, 1.2, t, { num: 7, door: 1 });
  // the walk-through arch
  const AX = 880, AY = 820, scan = Math.max(pop(t, T.scan1) * (1 - ss(seg(t, T.scan1 + .6, T.scan1 + 1))), pop(t, T.scan2) * (1 - ss(seg(t, T.scan2 + .6, T.scan2 + 1))));
  const arc = []; for (let i = 0; i <= 40; i++) { const a = Math.PI + i / 40 * Math.PI; arc.push([AX + Math.cos(a) * 170, AY - 140 + Math.sin(a) * 230]); }
  arc.unshift([AX - 170, AY]); arc.push([AX + 170, AY]);
  ink(ctx, arc, 30, { color: scan > .1 ? COL.accent : PAL.chrome, taper: false, seed: 170, wob: .1 });
  ink(ctx, arc, 6, { color: COL.ink, taper: false, seed: 171, wob: .2, alpha: .6 });
  if (scan > 0) rays(ctx, AX, AY - 200, 24, 320 * scan, PAL.white, { alpha: .5 * scan, rot: t });
  // riders: Maya (commuter), then Mr Wei with his cane
  const mx = lerp(180, 1600, seg(t, s.t0 + .2, T.scan1 + 2.2)), wx = lerp(-200, 1600, seg(t, T.scan2 - 2.6, T.scan2 + 2.2));
  rider(ctx, mx, 820, .95, t, { body: PAL.coral, pants: '#3B4766', long: true, walk: true, seed: 180 });
  rider(ctx, wx, 820, .95, t, { body: PAL.avocadoD, pants: PAL.brown, hair: PAL.white, white: true, cane: true, walk: true, armA: 1.1, armB: 1.2, seed: 190 });
  ctx.restore();
  stepHeader(ctx, t, s.t0, 'Your face is your ticket', 2);
  const chips = [['CARD', T.card], ['TICKET', T.ticket], ['PHONE', T.phone]];
  chips.forEach(([c, tt], i) => tag(ctx, t, tt - .15, c, 1120 + i * 0, 240 + i * 96, { px: 32, strike: tt + .25, seed: i, t1: T.scan2 - .3 }));
  callout(ctx, t, T.scan1 + .2, 1520, 330, 150, c => {
    head(c, -10, 10, 2.6, PAL.skin, PAL.hair, { long: true, seed: 200 });
    const sy = -90 + ((t * 160) % 200);
    ink(c, [[-140, sy], [140, sy]], 5, { color: PAL.teal, seed: 201, taper: false, alpha: .8 });
    for (const [x, y, a] of [[-110, -110, 0], [110, -110, 1], [110, 110, 2], [-110, 110, 3]]) { const dx = x < 0 ? 1 : -1, dy = y < 0 ? 1 : -1; ink(c, [[x, y + dy * 40], [x, y], [x + dx * 40, y]], 7, { seed: 202 + a, taper: false }); }
    const k = pop(t, T.paid);
    if (k > 0) { c.save(); c.rotate(-.18); c.scale(k, k); shape(c, rrect(-130, 40, 260, 76, 14), { fill: PAL.white, line: 5, lineColor: '#3E8E55', seed: 205, grain: .2 }); text(c, 'FARE PAID ✓', 0, 92, { font: '34px Slab', fill: '#3E8E55', align: 'center' }); c.restore(); }
  }, PAL.blueL, [AX, 620], s.t1 - .5);
}
function sLift(ctx, t, s) {
  const u = t - s.t0, up = eio(seg(t, T.lift, T.lift + 2.8));
  bg(ctx, s.bg); ctx.save(); cam(ctx, 960, lerp(560, 460, ss(u / 4.4)), 1);
  cloud(ctx, 1500, 160, 1.2, 9); cloud(ctx, 300, 240, .9, 10);
  tower(ctx, -260, 100, 520, 1400, PAL.paperD, 41, { garden: true });
  shape(ctx, rrect(200, 780, 900, 40, 20), { fill: PAL.white, line: 4, seed: 42, grain: .2 });
  ink(ctx, [[220, 690], [1080, 690]], 7, { seed: 43, taper: false });
  for (const x of [260, 660, 1060]) ink(ctx, [[x, 690], [x, 780]], 6, { seed: 44 + x, taper: false });
  [[520, 0], [600, 1], [900, 2]].forEach(([x, i]) => bird(ctx, x, 690, 1.3, t, 50 + i * 7));
  const by = lerp(600, 150, up);
  skybus(ctx, 1380, by, 1.1, t, { num: 7 });
  if (up > 0 && up < 1) for (let k = 0; k < 3; k++) { const a = ss(seg(t, T.lift + k * .4, T.lift + k * .4 + 1.2)); if (a > 0 && a < 1) ink(ctx, ellipse(1380, by + 120, 120 + a * 160, 18 + a * 20, 40), 4, { closed: true, alpha: (1 - a) * .7, color: PAL.white, seed: 60 + k }); }
  ctx.restore();
  tag(ctx, t, T.lift + .6, '38 dB · quieter than a library', 1100, 760, { px: 30 });
  if (t > T.lift + 1.6) { const k = pop(t, T.lift + 1.6); ctx.save(); ctx.translate(640, 560); ctx.scale(k, k); text(ctx, 'shh…', 0, 0, { font: '700 54px Oleo', fill: COL.ink, plate: PAL.white, off: [3, 3], align: 'center' }); ctx.restore(); }
}
function sLaws(ctx, t, s) {
  const u = t - s.t0;
  bg(ctx, s.bg); ctx.save(); cam(ctx, 960, 540, lerp(1.0, 1.03, ss(u / 13)));
  rays(ctx, 960, 200, 30, 1600, PAL.white, { rot: t * .02, alpha: .3 });
  // the 150 m ceiling
  const ck = ss(seg(t, T.climb - 1.2, T.climb - .4)), br = ss(seg(t, T.breach - .1, T.breach + .2)) * (1 - ss(seg(t, T.inLane - .4, T.inLane)));
  if (ck > 0) { plane(ctx, rect(-100, 150 - 220, 2300, 220), COL.high, { alpha: .10 * ck + .12 * br }); dashed(ctx, [[-100, 150], [2100, 150]], 10, 34, 20, -t * 30, COL.high, ck); tag(ctx, t, T.climb - 1, 'CEILING · 150 m', 1860, 168, { px: 26, align: 'right', fill: tint(COL.high, .75) }); }
  lane(ctx, -200, 2200, 280, t);
  const TW = [[170, PAL.paperD, 'stop'], [760, PAL.mustardL, 'slow'], [1350, PAL.coralL, 'high']];
  TW.forEach(([x, c, k], i) => {
    tower(ctx, x, 360, 400, 1300, c, 70 + i, { lit: .05 });
    signalBar(ctx, x + 330, 560, .9, t, ss(seg(t, T.signals, T.signals + .3)), t > T.signals + 1.4 ? -1 : (Math.floor(twos(t, 4)) + i) % 3);
    const tt = k === 'stop' ? T.stop : k === 'slow' ? T.slow : T.high, pk = pop(t, tt);
    if (pk > 0) { ctx.save(); ctx.translate(x + 150, 600); ctx.scale(pk, pk);
      if (k === 'stop') signStop(ctx, 0, 0, 110); else if (k === 'slow') signSlow(ctx, 0, 0, 110);
      else signHigh(ctx, 0, -30, 125, t, Math.max(ss(seg(t, T.high, T.high + .3)) * (1 - ss(seg(t, T.high + 1.2, T.high + 1.8))), br));
      ctx.restore(); }
  });
  if (t > T.high + .3 && t < T.climb - .6) { const k = pop(t, T.high + .35); ctx.save(); ctx.translate(1720, 430); ctx.scale(k, k); ctx.rotate(.2); star(ctx, 0, 0, 74, { n: 14, inner: .7, fill: COL.accent, line: 3, seed: 90 }); text(ctx, 'NEW!', 0, 11, { font: '34px Slab', fill: COL.ink, align: 'center' }); ctx.restore(); }
  // a bus breaks the ceiling, is warned, and guides itself back into the lane
  const climb = eio(seg(t, T.climb, T.breach + .3)), back = eio(seg(t, T.back, T.inLane));
  const bx = lerp(-200, 1100, seg(t, T.climb - 1.4, T.inLane + 1.2)), by = 280 - 190 * climb * (1 - back);
  if (t > T.climb - 1.4) skybus(ctx, bx, by, .7, t, { num: 12, rot: -.12 * climb * (1 - back) + .1 * back * (1 - ss(seg(t, T.inLane - .3, T.inLane + .3))) });
  if (t > T.back - .2 && t < T.inLane + .6) arrow(ctx, [bx + 120, 70], [bx + 330, 250], { u: eo(seg(t, T.back - .2, T.back + .5)), fill: COL.accent, bend: -.3 });
  ctx.restore();
  if (t > T.breach) tag(ctx, t, T.breach + .1, 'Too high! Guiding back to lane…', 1000, 96, { px: 30, t1: T.inLane + .5, fill: tint(COL.high, .75) });
}
function sPlan(ctx, t, s) {
  const u = t - s.t0, k = eio(seg(t, s.t0, s.t0 + 3.4));
  bg(ctx, s.bg); ctx.save(); cam(ctx, 960, 540, lerp(2.4, 1.0, k), lerp(-.12, 0, k));
  const G = 300, C = [PAL.paperD, PAL.mustardL, PAL.blueL, PAL.white, PAL.avocadoL, PAL.pink];
  for (let gx = -4; gx <= 4; gx++) for (let gy = -3; gy <= 3; gy++) {
    const cx = 960 + gx * G, cy = 540 + gy * G, h = hash(gx, gy, 3);
    shape(ctx, rrect(cx - 110, cy - 110, 220, 220, 80 + h * 28), { fill: C[Math.floor(h * C.length)], line: 3.5, seed: 500 + gx * 10 + gy, grain: .25 });
    if (h > .5) shape(ctx, ellipse(cx, cy, 50, 50, 24), { fill: PAL.avocado, line: 3, seed: 600 + gx * 10 + gy, grain: .3 }); else star(ctx, cx, cy, 30, { n: 8, inner: .45, fill: PAL.white, seed: 700 + gx * 10 + gy });
  }
  for (let gx = -4; gx <= 4; gx++) { const x = 960 + gx * G + G / 2; dashed(ctx, [[x, -1200], [x, 2300]], 6, 30, 22, -t * 50 * (gx % 2 ? 1 : -1), PAL.white); }
  for (let gy = -3; gy <= 3; gy++) { const y = 540 + gy * G + G / 2; dashed(ctx, [[-1300, y], [3200, y]], 6, 30, 22, -t * 50 * (gy % 2 ? 1 : -1), COL.accent); }
  for (let i = 0; i < 22; i++) { const vert = i % 2, lineN = (i * 3) % 7 - 3, dir = i % 3 ? 1 : -1, ph = ((t * .05 * dir + i * .137) % 1 + 1) % 1;
    const pos = lerp(-700, 2600, ph), fixed = vert ? 960 + lineN * G + G / 2 : 540 + lineN * G + G / 2;
    ctx.save(); ctx.translate(vert ? fixed : pos, vert ? pos : fixed); ctx.rotate(vert ? Math.PI / 2 : 0); if (dir < 0) ctx.scale(-1, 1);
    shape(ctx, rrect(-46, -18, 92, 36, 18), { fill: COL.product, line: 3, seed: 800 + i, grain: .2 }); plane(ctx, rrect(-30, -8, 50, 12, 6), PAL.white); ctx.restore(); }
  ctx.restore();
}
function sEnd(ctx, t, s) {
  bg(ctx, COL.paper);
  rays(ctx, 960, 470, 30, 1400, PAL.paperD, { rot: t * .03, alpha: .6 });
  const k = pop(t, s.t0 + .35, .4);
  if (k > 0) { ctx.save(); ctx.translate(960, 300); ctx.scale(k * .55, k * .55); skybus(ctx, 0, 0, 1, t, { num: 7 }); ctx.restore(); }
  const kk = ss(seg(t, s.t0 + .7, s.t0 + 1.3));
  if (kk > 0) {
    ctx.save(); ctx.globalAlpha = kk;
    text(ctx, 'Skybus · Aerolis 2075', 960, 470, { font: '700 52px Oleo', fill: COL.stop, align: 'center' });
    text(ctx, 'Festival of Learning', 960, 620, { font: '108px Slab', fill: COL.ink, plate: COL.accent, off: [7, 6], align: 'center' });
    star(ctx, 520, 708, 18, { n: 8, inner: .4, fill: COL.accent, off: [0, 0] }); star(ctx, 1400, 708, 18, { n: 8, inner: .4, fill: COL.accent, off: [0, 0] });
    ink(ctx, [[560, 708], [1360, 708]], 5, { seed: 990, color: COL.product });
    ctx.restore();
  }
}
const DRAW = { jam: sJam, meet: sMeet, ramp: sRamp, face: sFace, lift: sLift, laws: sLaws, plan: sPlan, end: sEnd };

// circle wipe: the next scene grows out of a medallion / point
function irisFrom(s) { return { ramp: [1320, 330], face: [1400, 520], end: [960, 540] }[s.id]; }
export function renderFilm(ctx, t) {
  setClock(t);
  const s = section(t), i = S.indexOf(s), prev = S[i - 1], c = irisFrom(s), d = .55;
  ctx.save();
  if (prev && c && t < s.t0 + d) {
    DRAW[prev.id](ctx, Math.min(t, prev.t1 - 1e-3), prev);
    const r = eio(seg(t, s.t0, s.t0 + d)) * 2300;
    ctx.save(); ctx.beginPath(); ctx.arc(c[0], c[1], r, 0, TAU); ctx.clip(); DRAW[s.id](ctx, t, s); ctx.restore();
    ink(ctx, ellipse(c[0], c[1], r, r, 80), 7, { closed: true, seed: 999 });
  } else DRAW[s.id](ctx, t, s);
  ctx.restore();
  subtitle(ctx, t);
  paperFinish(ctx, W, H, 1);
  const fin = ss(seg(t, 59.5, 60));   // a calm fade on the last half second
  if (fin > 0) { ctx.fillStyle = `rgba(244,234,213,${fin * 0})`; }
}
