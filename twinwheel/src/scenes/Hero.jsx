import React from 'react';
import { random, useCurrentFrame, useVideoConfig } from 'remotion';
import { QUESTIONS, optionCount } from '../../lib/questions.js';
import { bladePath, OPTIONS, Wheel } from '../wheel.jsx';
import { inOut } from './kit.jsx';

const CYCLE = 300, PAIRS = 4;
export const HERO_FRAMES = CYCLE * PAIRS;
// Four made-up pairs. Each pair shares about half its answers.
const PEOPLE = Array.from({ length: PAIRS }, (_, n) => {
  const a = QUESTIONS.map((q, i) => Math.floor(random(`h${n}a${i}`) * optionCount(q)));
  return [a, a.map((v, i) => (random(`h${n}s${i}`) < 0.55 ? v : (v + 1 + Math.floor(random(`h${n}d${i}`) * 2)) % optionCount(QUESTIONS[i])))];
});

// Two wheels turn like gears. Blade by blade they flip into new people, stop, and the matching blades jump.
export function Hero() {
  const f = useCurrentFrame(), { width: w, height: h } = useVideoConfig();
  const n = Math.floor(f / CYCLE), t = f % CYCLE, big = Math.min(w * 0.64, h * 0.68), small = big * 0.72;
  const turn = n * 180 + inOut(t, 0, 170, 0, 180), hit = Math.sin(Math.PI * Math.min(1, Math.max(0, (t - 185) / 80)));
  // At the end of a cycle each blade shrinks, then grows back as somebody else's answer.
  const flip = (i) => { const k = (t - (CYCLE - 40) - i * 1.6) / 9, g = (t - i * 1.6) / 14; return t > 200 ? 1 - Math.min(1, Math.max(0, k)) : n === 0 && f < CYCLE && t < 40 ? Math.max(0.25, Math.min(1, g)) : Math.max(0, Math.min(1, g)); };
  const [a, b] = PEOPLE[n];
  const blade = (i) => (a[i] === b[i] ? { scale: flip(i) * (1 + hit * 0.18), opacity: 1 } : { scale: flip(i) * (1 - hit * 0.1), opacity: 1 - hit * 0.6 });
  const bob = Math.sin((f / HERO_FRAMES) * Math.PI * 2 * 5) * h * 0.012;
  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      <svg width={w} height={h} style={{ position: 'absolute', overflow: 'visible' }}>
        {Array.from({ length: 11 }, (_, i) => {
          const r = (k) => random(`f${i}${k}`), p = (r('o') + f / HERO_FRAMES * (1 + (i % 2))) % 1;
          return <path key={i} d={bladePath(16 + r('z') * 20)} fill={OPTIONS[[0, 1, 3, 4][i % 4]].fill} transform={`translate(${r('x') * w + Math.sin(p * 9 + i) * 24} ${h * 1.08 - p * h * 1.2}) rotate(${p * 720 * (i % 2 ? 1 : -1)})`} />;
        })}
      </svg>
      <div style={{ position: 'absolute', left: w * 0.5 - big * 0.73, top: h * 0.5 - big * 0.62 + bob }}><Wheel answers={a} size={big} rotate={turn} blade={blade} /></div>
      <div style={{ position: 'absolute', left: w * 0.5 + big * 0.01, top: h * 0.5 + big * 0.02 - bob }}><Wheel answers={b} size={small} rotate={-turn} blade={blade} /></div>
    </div>
  );
}
