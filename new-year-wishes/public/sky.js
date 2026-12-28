// The night scene: Karachi's skyline, the sea, and every firework.
// Particle positions are pure functions of time, so a burst can also be drawn as one still
// frame for people who prefer reduced motion.
import { SHAPES, hue } from './genes.js';

const TAU = Math.PI * 2;
const RISE = 1.15;
const LIFE = { willow: 4.4, palm: 3.6 };

function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Unit directions for each shape. `c` is 0 for the outer colour, 1 for the inner. */
function particles(g, rnd) {
  const out = [];
  const add = (x, y, c = 0, j = 0.03) => out.push({ x: x + (rnd() - 0.5) * j, y: y + (rnd() - 0.5) * j, c, k: rnd() });
  const ball = (n, r, c) => {
    for (let i = 0; i < n; i++) {
      const z = 1 - (2 * (i + 0.5)) / n;
      const q = Math.sqrt(1 - z * z);
      const a = i * 2.39996;
      add(Math.cos(a) * q * r, (Math.sin(a) * q * 0.96 + z * 0.2) * r, c, 0.05);
    }
  };
  const ringOf = (n, rx, ry, tilt, c) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      const x = Math.cos(a) * rx;
      const y = Math.sin(a) * ry;
      add(x * Math.cos(tilt) - y * Math.sin(tilt), x * Math.sin(tilt) + y * Math.cos(tilt), c, 0.015);
    }
  };
  switch (SHAPES[g.shape]) {
    case 'peony': ball(150, 1, 0); ball(50, 0.45, 1); break;
    case 'ring': ringOf(80, 1, 1, 0, 0); ringOf(46, 0.6, 0.6, 0, 1); ball(20, 0.22, 0); break;
    case 'saturn': ball(95, 0.62, 0); ringOf(84, 1.2, 0.34, -0.35, 1); break;
    case 'star': {
      const n = g.points;
      const at = (i) => {
        const r = i % 2 ? 0.45 : 1;
        const a = (i / (2 * n)) * TAU - Math.PI / 2;
        return [Math.cos(a) * r, Math.sin(a) * r];
      };
      const per = Math.max(7, Math.round(70 / n));
      for (let i = 0; i < 2 * n; i++) {
        const [ax, ay] = at(i);
        const [bx, by] = at(i + 1);
        for (let k = 0; k < per; k++) add(ax + ((bx - ax) * k) / per, ay + ((by - ay) * k) / per, 0, 0.015);
      }
      ball(34, 0.25, 1);
      break;
    }
    case 'willow': ball(120, 0.95, 0); ball(36, 0.4, 1); break;
    case 'palm':
      for (let i = 0; i < g.points + 3; i++) {
        const a = (i / (g.points + 3)) * TAU - Math.PI / 2;
        for (let k = 0; k < 14; k++) add(Math.cos(a) * (0.35 + k * 0.05), Math.sin(a) * (0.35 + k * 0.05), 0, 0.05);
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
  }
  // Line-drawn shapes get two trailing echoes so they read as burning, not dotted.
  if (['ring', 'star', 'spiral', 'heart', 'saturn'].includes(SHAPES[g.shape])) {
    for (const p of [...out]) {
      const q = 0.86 + rnd() * 0.1;
      const s = 0.7 + rnd() * 0.14;
      out.push({ ...p, x: p.x * q, y: p.y * q, k: rnd() });
      if (rnd() < 0.45) out.push({ ...p, x: p.x * s, y: p.y * s, k: rnd() });
    }
  }
  return out;
}

/** Draw one burst at `t` seconds after it opens. */
export function drawBurst(ctx, fw, t) {
  const shape = SHAPES[fw.g.shape];
  const life = LIFE[shape] ?? 2.9;
  const heavy = shape === 'willow' || shape === 'palm';
  const fall = heavy ? 0.13 : 0.035;
  const spread = (s) => 1 - Math.exp(-2.9 * s);
  const tail = heavy ? 0.42 : 0.24;
  const back = Math.max(0, t - tail);
  const fade = Math.min(1, Math.max(0, (life - t) / (life * 0.55)));
  if (!fade) return;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';

  const flash = Math.max(0, 1 - t / 0.9);
  const halo = ctx.createRadialGradient(fw.x, fw.y, 0, fw.x, fw.y, fw.r * 1.7);
  halo.addColorStop(0, `hsl(${hue(fw.g.outer)} 90% 65% / ${0.1 * fade + 0.4 * flash})`);
  halo.addColorStop(1, `hsl(${hue(fw.g.outer)} 90% 50% / 0)`);
  ctx.fillStyle = halo;
  ctx.fillRect(fw.x - fw.r * 1.7, fw.y - fw.r * 1.7, fw.r * 3.4, fw.r * 3.4);

  for (const c of [0, 1]) {
    // Three brightness groups give a twinkle without a stroke call per spark.
    for (let b = 0; b < 3; b++) {
      ctx.beginPath();
      for (const p of fw.parts) {
        if (p.c !== c || Math.floor(p.k * 3) !== b) continue;
        const e = spread(t);
        const f = spread(back);
        ctx.moveTo(fw.x + p.x * fw.r * f, fw.y + (p.y * f + fall * back * back) * fw.r);
        ctx.lineTo(fw.x + p.x * fw.r * e, fw.y + (p.y * e + fall * t * t) * fw.r);
      }
      const twinkle = t > 1 ? 0.7 + 0.3 * Math.sin(t * 17 + b * 2.1) : 1;
      const light = 62 + 30 * Math.max(0, 1 - t / 0.7);
      ctx.strokeStyle = `hsl(${hue(fw.g[c ? 'inner' : 'outer'])} 95% ${light}% / ${fade * twinkle})`;
      const width = Math.max(1, fw.r * 0.014) * (1.2 - b * 0.15);
      ctx.lineWidth = width;
      ctx.stroke();
      ctx.globalAlpha = 0.1;
      ctx.lineWidth = width * 4.5;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  if (fw.g.crackle && t > life * 0.4) {
    ctx.fillStyle = `rgb(255 246 222 / ${fade})`;
    const tick = Math.floor(t * 20);
    const e = spread(t);
    fw.parts.forEach((p, i) => {
      if ((i * 7 + tick * 13) % 11) return;
      ctx.fillRect(fw.x + p.x * fw.r * e * 1.05 - 1, fw.y + (p.y * e * 1.05 + fall * t * t) * fw.r - 1, 2.4, 2.4);
    });
  }
  ctx.restore();
}

export function makeBurst(g, x, y, r) {
  const rnd = seeded(g.shape * 7919 + g.outer * 131 + g.inner * 17 + g.points);
  return { g, x, y, r, parts: particles(g, rnd) };
}

export class Sky {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.still = matchMedia('(prefers-reduced-motion: reduce)');
    this.live = [];
    this.fuses = 0;
    this.tilt = 0; // 0: sharing the screen with the form. 1: the whole screen is sky.
    this.goal = 0;
    this.last = 0;
    new ResizeObserver(() => this.resize()).observe(canvas);
    this.still.addEventListener('change', () => this.run());
    this.resize();
    this.run();
  }

  run() {
    cancelAnimationFrame(this.frame);
    if (this.still.matches) return this.paint(0);
    const loop = (ms) => {
      this.frame = requestAnimationFrame(loop);
      const busy = this.live.length || Math.abs(this.goal - this.tilt) > 0.002;
      if (!busy && ms - this.last < 50) return; // idle water needs only 20fps
      const dt = Math.min(0.05, (ms - this.last) / 1000);
      this.last = ms;
      this.tilt += (this.goal - this.tilt) * (1 - Math.exp(-3.2 * dt));
      this.paint(ms / 1000);
    };
    this.frame = requestAnimationFrame(loop);
  }

  resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    if (!w || !h) return;
    this.w = w;
    this.h = h;
    this.wide = w >= 900;
    this.dpr = Math.min(devicePixelRatio || 1, this.wide ? 1.5 : 2);
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    const rnd = seeded(2027);
    this.stars = Array.from({ length: Math.round((w * h) / 5200) }, () => ({ x: rnd() * w, y: rnd() ** 1.4 * h * 0.8, s: 0.4 + rnd() * 0.9, p: rnd() * TAU }));
    this.city = this.buildCity();
    if (this.still.matches) this.paint(0);
  }

  get horizon() {
    const rest = this.wide ? 0.83 : 0.45;
    const full = this.wide ? 0.83 : 0.77;
    return Math.round(this.h * (rest + (full - rest) * (this.still.matches ? this.goal : this.tilt)));
  }

  setFull(on) {
    this.goal = on ? 1 : 0;
    if (this.still.matches) this.paint(0);
  }

  /** Silhouettes are drawn once, sitting on the bottom edge of an offscreen canvas. */
  buildCity() {
    const { w, dpr } = this;
    const u = Math.max(0.62, Math.min(1.25, w / 1300));
    const ch = Math.ceil(300 * u);
    const cv = document.createElement('canvas');
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(ch * dpr);
    const c = cv.getContext('2d');
    c.scale(dpr, dpr);
    const rnd = seeded(1947);
    const base = ch;

    const block = (x, bw, bh, fill, lit) => {
      c.fillStyle = fill;
      c.fillRect(x, base - bh, bw, bh);
      if (!lit) return;
      for (let yy = base - bh + 5 * u; yy < base - 6 * u; yy += 6 * u)
        for (let xx = x + 3 * u; xx < x + bw - 3 * u; xx += 5 * u)
          if (rnd() < lit) {
            c.fillStyle = rnd() < 0.8 ? `rgb(255 196 120 / ${0.3 + rnd() * 0.55})` : 'rgb(190 214 255 / .5)';
            c.fillRect(xx, yy, 1.8 * u, 2.2 * u);
          }
    };

    const FAR = '#1b2350';
    const NEAR = '#0a0f26';
    for (let x = -10; x < w; ) {
      const bw = (14 + rnd() * 30) * u;
      block(x, bw, (26 + rnd() ** 2 * 90) * u, FAR, 0.05);
      x += bw + rnd() * 5 * u;
    }
    for (let x = -10; x < w; ) {
      const bw = (20 + rnd() * 38) * u;
      block(x, bw, (12 + rnd() ** 2 * 52) * u, NEAR, 0.16);
      x += bw + rnd() * 3 * u;
    }

    const mid = this.wide ? w * 0.74 : w * 0.5;
    const X = (d) => mid + d * u;
    const poly = (pts, fill = NEAR) => {
      c.fillStyle = fill;
      c.beginPath();
      pts.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](X(x), base - y * u));
      c.fill();
    };

    // Bahria Icon Tower and its shorter twin
    block(X(118), 40 * u, 205 * u, NEAR, 0.34);
    poly([[118, 204], [158, 204], [158, 246], [140, 238], [118, 214]]);
    poly([[155, 240], [158, 240], [158, 272], [156.5, 272]]);
    block(X(164), 34 * u, 138 * u, NEAR, 0.3);
    poly([[164, 137], [198, 137], [198, 160], [180, 154], [164, 144]]);

    // Habib Bank Plaza: a ribbed cylinder
    block(X(-190), 46 * u, 150 * u, NEAR, 0);
    for (let i = 0; i < 8; i++) {
      c.fillStyle = `rgb(255 200 130 / ${0.1 + 0.2 * Math.sin(((i + 0.5) / 8) * Math.PI)})`;
      c.fillRect(X(-187 + i * 5.4), base - 142 * u, 1.6 * u, 134 * u);
    }
    poly([[-184, 149], [-150, 149], [-150, 160], [-184, 160]]);

    // Mazar-e-Quaid: tapered white marble walls, tall arch, dome, floodlit
    const stone = c.createLinearGradient(0, base - 105 * u, 0, base);
    stone.addColorStop(0, '#d9d3cf');
    stone.addColorStop(1, '#8c84a0');
    poly([[-78, 0], [78, 0], [78, 9], [-78, 9]], '#3a3a63');
    poly([[-56, 9], [56, 9], [56, 15], [-56, 15]], '#595579');
    poly([[-42, 15], [42, 15], [34, 66], [-34, 66]], stone);
    c.fillStyle = stone;
    c.beginPath();
    c.ellipse(X(0), base - 67 * u, 30 * u, 34 * u, 0, Math.PI, 0);
    c.fill();
    c.fillRect(X(-0.8), base - 110 * u, 1.6 * u, 12 * u);
    c.fillStyle = '#23264c';
    c.beginPath();
    c.moveTo(X(-11), base - 15 * u);
    c.lineTo(X(-10), base - 40 * u);
    c.quadraticCurveTo(X(-9), base - 50 * u, X(0), base - 57 * u);
    c.quadraticCurveTo(X(9), base - 50 * u, X(10), base - 40 * u);
    c.lineTo(X(11), base - 15 * u);
    c.fill();

    // Teen Talwar: three marble swords
    for (const [dx, hh] of [[-116, 62], [-106, 72], [-96, 62]]) poly([[dx - 3, 0], [dx + 3, 0], [dx + 3, hh - 9], [dx - 3, hh]], '#9b94ab');

    // Port cranes at the harbour
    for (const d of [250, 305]) {
      c.strokeStyle = NEAR;
      c.lineWidth = 3 * u;
      c.beginPath();
      for (const [a, b] of [[[0, 0], [0, 82]], [[22, 0], [22, 82]], [[-34, 82], [44, 82]], [[11, 82], [11, 108]], [[11, 108], [-34, 82]], [[11, 108], [44, 82]], [[0, 40], [22, 40]]]) {
        c.moveTo(X(d + a[0]), base - a[1] * u);
        c.lineTo(X(d + b[0]), base - b[1] * u);
      }
      c.stroke();
      c.fillStyle = '#ff6a4d';
      c.fillRect(X(d + 10), base - 111 * u, 2.4 * u, 2.4 * u);
    }
    // Sea wall
    c.fillStyle = '#060a1b';
    c.fillRect(0, base - 5 * u, w, 5 * u);
    return { cv, ch };
  }

  paint(now) {
    const { ctx, w, h, dpr } = this;
    if (!w) return;
    const hz = this.horizon;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const night = ctx.createLinearGradient(0, 0, 0, hz);
    night.addColorStop(0, '#050818');
    night.addColorStop(0.5, '#0d1537');
    night.addColorStop(0.82, '#26295c');
    night.addColorStop(1, '#6d4a62');
    ctx.fillStyle = night;
    ctx.fillRect(0, 0, w, hz);

    ctx.fillStyle = '#dfe6ff';
    for (const s of this.stars) {
      if (s.y > hz * 0.85) continue;
      ctx.globalAlpha = (0.35 + 0.35 * Math.sin(now * 0.9 + s.p)) * (1 - s.y / hz) + 0.08;
      ctx.fillRect(s.x, s.y, s.s, s.s);
    }
    ctx.globalAlpha = 1;

    // Smog glow over the city, brighter while something is burning above it
    const cx = this.wide ? w * 0.74 : w * 0.5;
    const glow = ctx.createRadialGradient(cx, hz, 0, cx, hz, Math.max(320, w * 0.42));
    glow.addColorStop(0, 'rgb(242 160 92 / .42)');
    glow.addColorStop(1, 'rgb(242 160 92 / 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, hz);

    this.live = this.live.filter((f) => f.keep || now - f.t0 < RISE + 4.6);
    for (const f of this.live) {
      f.burst.y = f.fy * hz;
      if (f.keep) {
        drawBurst(ctx, f.burst, 0.95);
        continue;
      }
      const t = now - f.t0;
      if (t < 0) continue;
      if (t < RISE) this.rocket(f, t / RISE, hz);
      else drawBurst(ctx, f.burst, t - RISE);
    }

    ctx.drawImage(this.city.cv, 0, hz - this.city.ch, w, this.city.ch);

    // One lit fuse on the sea wall for each sealed wish
    const n = Math.min(this.fuses, 90);
    for (let i = 0; i < n; i++) {
      const x = ((i * 0.618034 + 0.31) % 1) * w;
      const a = 0.65 + 0.35 * Math.sin(now * 5 + i * 1.7);
      ctx.fillStyle = `rgb(255 178 84 / ${a * 0.25})`;
      ctx.fillRect(x - 3, hz - 7, 6, 6);
      ctx.fillStyle = `rgb(255 224 160 / ${a})`;
      ctx.fillRect(x - 1, hz - 5, 2, 2);
    }

    // The sea mirrors everything above it in rippling strips
    const depth = h - hz;
    ctx.fillStyle = '#050818';
    ctx.fillRect(0, hz, w, depth);
    const strips = Math.min(64, Math.ceil(depth / 3));
    const sh = depth / strips;
    const reach = Math.min(hz, depth * 1.9);
    const srcH = reach / strips;
    for (let i = 0; i < strips; i++) {
      const d = i / strips;
      const sway = Math.sin(now * 1.5 + i * 0.75) * (1 + d * 7) + Math.sin(now * 0.7 + i * 0.31) * d * 5;
      ctx.globalAlpha = 0.62 * (1 - d) ** 1.1;
      ctx.drawImage(this.canvas, 0, Math.max(0, hz - (i + 1) * srcH) * dpr, w * dpr, Math.max(1, srcH * dpr), sway, hz + i * sh, w, sh + 0.6);
    }
    ctx.globalAlpha = 1;
  }

  rocket(f, p, hz) {
    const { ctx } = this;
    const ease = (q) => 1 - (1 - q) ** 2.2;
    const at = (q) => [f.burst.x + f.lean * (1 - ease(q)), hz + (f.burst.y - hz) * ease(q)];
    const [x, y] = at(p);
    const [bx, by] = at(Math.max(0, p - 0.16));
    const g = ctx.createLinearGradient(bx, by, x, y);
    g.addColorStop(0, 'rgb(255 170 80 / 0)');
    g.addColorStop(1, 'rgb(255 236 200 / .95)');
    ctx.strokeStyle = g;
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(x, y);
    ctx.stroke();
  }

  /** x and y are fractions of the width and of the sky's height. */
  launch(g, { x = 0.5, y = 0.4, scale = 1, delay = 0 } = {}) {
    const room = Math.min(this.w * (this.wide ? 0.52 : 0.95), this.h * 0.8);
    const r = room * 0.27 * (0.86 + g.size * 0.07) * scale;
    const burst = makeBurst(g, x * this.w, 0, r);
    const item = { burst, fy: y, lean: (Math.random() - 0.5) * 70, t0: performance.now() / 1000 + delay };
    if (this.still.matches) {
      item.keep = true;
      this.live = [...this.live.slice(-4), item];
      this.paint(0);
    } else this.live.push(item);
  }

  clear() {
    this.live = [];
    if (this.still.matches) this.paint(0);
  }
}
