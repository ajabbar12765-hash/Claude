import React from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { Wheel } from '../wheel.jsx';
import { inOut } from './kit.jsx';

export const HERO_FRAMES = 720;
const A = [0, 3, 1, 2, 0, 4, 3, 1, 2, 0, 1, 3], B = [2, 3, 1, 0, 0, 1, 3, 1, 4, 0, 1, 2];

// Two wheels turn like gears. Every few seconds they line up and the matching blades jump.
export function Hero() {
  const f = useCurrentFrame(), { width: w, height: h } = useVideoConfig();
  const big = Math.min(w * 0.72, h * 0.72), small = big * 0.72;
  const turn = inOut(f, 0, 220, 0, 180) + inOut(f, 360, 580, 0, 180);
  const beat = (at) => Math.sin(Math.PI * Math.min(1, Math.max(0, (f - at) / 70)));
  const hit = beat(235) + beat(595);
  const blade = (i) => (A[i] === B[i] ? { scale: 1 + hit * 0.16, opacity: 1 } : { scale: 1 - hit * 0.1, opacity: 1 - hit * 0.55 });
  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      <div style={{ position: 'absolute', left: w * 0.5 - big * 0.62, top: h * 0.5 - big * 0.62 }}><Wheel answers={A} size={big} rotate={turn} blade={blade} /></div>
      <div style={{ position: 'absolute', left: w * 0.5 + big * 0.12, top: h * 0.5 + big * 0.02 }}><Wheel answers={B} size={small} rotate={-turn} blade={blade} /></div>
    </div>
  );
}
