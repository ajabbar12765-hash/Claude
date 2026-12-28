// Where every spark of a firework goes. Shared by the 3D city, the 2D fallback and thumbnails.
import { SHAPES } from './genes.js';

const TAU = Math.PI * 2;
export const RISE = 1.15;
export const lifeOf = (g) => ({ willow: 4.4, palm: 3.6 })[SHAPES[g.shape]] ?? 2.9;
export const isHeavy = (g) => ['willow', 'palm'].includes(SHAPES[g.shape]);

export function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DIGITS = {
  2: [[0, 0.78], [0.1, 0.95], [0.3, 1], [0.5, 0.95], [0.6, 0.76], [0.52, 0.55], [0, 0], [0.62, 0]],
  0: [[0.31, 1], [0.08, 0.86], [0, 0.5], [0.08, 0.14], [0.31, 0], [0.54, 0.14], [0.62, 0.5], [0.54, 0.86], [0.31, 1]],
  7: [[0, 1], [0.62, 1], [0.22, 0]],
};

/** Directions with y down. `c` is 0 for the main colour and 1 for the sparks; `k` is random. */
export function particles(g) {
  const rnd = seeded(g.shape * 7919 + g.outer * 131 + g.inner * 17 + g.points);
  const out = [];
  const add = (x, y, c = 0, j = 0.03, z = 0) =>
    out.push({ x: x + (rnd() - 0.5) * j, y: y + (rnd() - 0.5) * j, z: z + (rnd() - 0.5) * j, c, k: rnd() });
  const ball = (n, r, c) => {
    for (let i = 0; i < n; i++) {
      const z = 1 - (2 * (i + 0.5)) / n;
      const q = Math.sqrt(1 - z * z);
      const a = i * 2.39996;
      add(Math.cos(a) * q * r, Math.sin(a) * q * r, c, 0.06, z * r);
    }
  };
  const ringOf = (n, rx, ry, tilt, c) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      const x = Math.cos(a) * rx;
      const y = Math.sin(a) * ry;
      add(x * Math.cos(tilt) - y * Math.sin(tilt), x * Math.sin(tilt) + y * Math.cos(tilt), c, 0.015, Math.sin(a) * (rx - ry) * 0.9);
    }
  };
  const path = (pts, step, c) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = pts[i];
      const [bx, by] = pts[i + 1];
      const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / step));
      for (let k = 0; k < n; k++) add(ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n, c, 0.012);
    }
  };
  const starPath = (n, r, cx = 0, cy = 0) =>
    Array.from({ length: 2 * n + 1 }, (_, i) => {
      const q = i % 2 ? 0.45 * r : r;
      const a = (i / (2 * n)) * TAU - Math.PI / 2;
      return [cx + Math.cos(a) * q, cy + Math.sin(a) * q];
    });

  switch (SHAPES[g.shape]) {
    case 'peony': ball(190, 1, 0); ball(60, 0.45, 1); break;
    case 'ring': ringOf(80, 1, 1, 0, 0); ringOf(46, 0.6, 0.6, 0, 1); ball(20, 0.22, 0); break;
    case 'saturn': ball(110, 0.62, 0); ringOf(84, 1.2, 0.34, -0.35, 1); break;
    case 'star': path(starPath(g.points, 1), 0.075, 0); ball(34, 0.25, 1); break;
    case 'willow': ball(140, 0.95, 0); ball(40, 0.4, 1); break;
    case 'palm':
      for (let i = 0; i < g.points + 3; i++) {
        const a = (i / (g.points + 3)) * TAU - Math.PI / 2;
        const lean = rnd() - 0.5;
        for (let k = 0; k < 14; k++) add(Math.cos(a) * (0.35 + k * 0.05), Math.sin(a) * (0.35 + k * 0.05), 0, 0.05, lean * (0.35 + k * 0.05));
      }
      ball(30, 0.25, 1);
      break;
    case 'spiral':
      for (let arm = 0; arm < 3; arm++)
        for (let k = 0; k < 48; k++) {
          const a = (arm / 3) * TAU + k * 0.09;
          add(Math.cos(a) * (0.12 + k * 0.019), Math.sin(a) * (0.12 + k * 0.019), arm === 1 ? 1 : 0, 0.02);
        }
      break;
    case 'heart':
      for (const [n, r, c] of [[96, 1, 0], [46, 0.55, 1]])
        for (let i = 0; i < n; i++) {
          const a = (i / n) * TAU;
          const x = 16 * Math.sin(a) ** 3;
          const y = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a);
          add((x / 16) * r, (-y / 16) * r, c, 0.015);
        }
      break;
    case 'crescent': {
      const arc = (r, cx, from, to, n) => Array.from({ length: n + 1 }, (_, i) => {
        const a = from + ((to - from) * i) / n;
        return [cx + Math.cos(a) * r, Math.sin(a) * r];
      });
      const turn = (pts) => pts.map(([x, y]) => [x * 0.82 + y * 0.57, -x * 0.57 + y * 0.82]);
      path(turn(arc(1, 0, 0.72, TAU - 0.72, 40)), 0.06, 0);
      path(turn(arc(0.8, 0.27, 0.965, TAU - 0.965, 34)), 0.06, 0);
      path(turn(starPath(5, 0.32, 0.55, 0)), 0.05, 1);
      break;
    }
    case '2027':
      [2, 0, 2, 7].forEach((d, i) => path(DIGITS[d].map(([x, y]) => [(-1.5 + i * 0.79 + x) * 0.85, (0.5 - y) * 0.85]), 0.05, i % 2));
  }

  // Line-drawn shapes get two trailing echoes so they read as burning, not dotted.
  const drawn = ['ring', 'star', 'spiral', 'heart', 'saturn', 'crescent'];
  if (drawn.includes(SHAPES[g.shape])) {
    for (const p of [...out]) {
      const q = 0.86 + rnd() * 0.1;
      const s = 0.7 + rnd() * 0.14;
      out.push({ ...p, x: p.x * q, y: p.y * q, z: p.z * q, k: rnd() });
      if (rnd() < 0.45) out.push({ ...p, x: p.x * s, y: p.y * s, z: p.z * s, k: rnd() });
    }
  }
  return out;
}
