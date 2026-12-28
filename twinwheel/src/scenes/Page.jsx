import React from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { QUESTIONS } from '../../lib/questions.js';
import { Wheel } from '../wheel.jsx';
import { ease, inOut, pop, sway } from './kit.jsx';

// Pieces of the results page. Each one plays when you scroll to it.
export const PAIR_FRAMES = 190, AVERAGE_FRAMES = 150, SCORE_FRAMES = 110, WAIT_FRAMES = 180, PARADE_FRAMES = 900;

// Both wheels roll in, bump, and every shared blade jumps in turn.
export function Pair({ me, twin }) {
  const f = useCurrentFrame(), { width: w } = useVideoConfig(), size = w * 0.48, t = ease(f, 0, 62), bump = Math.sin(Math.PI * Math.min(1, Math.max(0, (f - 26) / 26))) * 7;
  const blade = (i) => { const k = Math.sin(Math.PI * Math.min(1, Math.max(0, (f - 74 - i * 7) / 26))); return { scale: me[i] === twin[i] ? 1 + k * 0.2 : 1 - k * 0.07, opacity: 1 }; };
  return (
    <div style={{ position: 'absolute', inset: 0, opacity: Math.min(1, f / 10) }}>
      <div style={{ position: 'absolute', left: -(1 - t) * w * 0.7 - bump }}><Wheel answers={me} size={size} rotate={(1 - t) * -400 + sway(f, 180, 4)} blade={blade} /></div>
      <div style={{ position: 'absolute', right: -(1 - t) * w * 0.7 - bump }}><Wheel answers={twin} size={size} rotate={(1 - t) * 400 - sway(f, 180, 4)} blade={blade} /></div>
    </div>
  );
}
export function AverageSpin({ answers }) {
  const f = useCurrentFrame(), { width: w } = useVideoConfig();
  return <div style={{ position: 'absolute', inset: 0 }}><Wheel answers={answers} size={w} rotate={ease(f, 0, 140, -500, 0) + sway(f, 140, 5)} blade={(i) => ({ scale: pop(f, 6 + i * 7), opacity: 1 })} /></div>;
}
export function Score({ score }) {
  const f = useCurrentFrame(), { height: h } = useVideoConfig(), hit = Math.sin(Math.PI * Math.min(1, Math.max(0, (f - 82) / 22)));
  return <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', fontFamily: 'var(--display)', fontSize: h * 1.12, lineHeight: 0.8, color: 'var(--lime)', transformOrigin: '30% 50%', transform: `scale(${1 + hit * 0.08}) rotate(${hit * -3}deg)` }}>{Math.round(inOut(f, 0, 84, 0, score))}</div>;
}
// While answers are being saved: a wheel that keeps taking itself apart and putting itself back.
export function Waiting() {
  const f = useCurrentFrame(), { width: w } = useVideoConfig();
  return <div style={{ position: 'absolute', inset: 0 }}><Wheel answers={QUESTIONS.map((_, i) => i % 4)} size={w} rotate={(f / WAIT_FRAMES) * 360} blade={(i) => { const p = ((f + i * 15) % WAIT_FRAMES) / WAIT_FRAMES; return { scale: 0.45 + 0.55 * Math.abs(Math.cos(p * Math.PI)), opacity: 1 }; }} /></div>;
}
// Little wheels rolling along the bottom of the page.
export function Parade() {
  const f = useCurrentFrame(), { width: w, height: h } = useVideoConfig(), size = h * 0.86, gap = size * 1.7, n = Math.ceil(w / gap) + 2, x = (f / PARADE_FRAMES) * gap * 4;
  return (
    <div style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
      {Array.from({ length: n + 4 }, (_, i) => { const px = (i - 4) * gap + x, hop = Math.max(0, Math.sin((px / gap) * Math.PI)) ** 6 * h * 0.12; return px > -size && px < w + size ? <div key={i} style={{ position: 'absolute', left: px - size / 2, bottom: hop }}><Wheel answers={QUESTIONS.map((q, k) => (k * 3 + (i % 4) * 2 + (k % 3)) % 4)} size={size} rotate={(px / (Math.PI * size)) * 360} /></div> : null; })}
    </div>
  );
}
