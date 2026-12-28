import React from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { bladePath, LENGTHS, Mark, OPTIONS, polar, Wheel } from '../wheel.jsx';
import { ease, inOut } from './kit.jsx';

export const BUILD_FRAMES = 80, FLY_FRAMES = 30;
// The quiz wheel turns to make room, the flying blade docks, and the wheel shudders from the hit.
export function Build({ answers, latest, from, to, fly }) {
  const f = useCurrentFrame(), { width: w, height: h } = useVideoConfig(), size = Math.min(w, h) * 0.98;
  const land = fly ? FLY_FRAMES - 2 : 4, k = Math.max(0, f - land), knock = latest === null ? 0 : Math.sin(k / 3.2) * Math.exp(-k / 11);
  return (
    <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>
      <Wheel answers={answers} size={size} rotate={ease(f, 0, 26, from, to) + knock * 7} style={{ transform: `scale(${1 + knock * 0.035})` }}
        blade={(i) => (i === latest ? { scale: 1 + knock * 0.22, opacity: f >= land ? 1 : 0 } : { scale: 1, opacity: 1 })} />
    </div>
  );
}

// The blade you just picked lifts off your answer, swoops across the page and slots into your wheel.
export function Fly({ option, start, end, size }) {
  const f = useCurrentFrame(), t = inOut(f, 0, FLY_FRAMES - 2), { width, height } = useVideoConfig();
  if (f >= FLY_FRAMES - 1) return null;
  const bend = Math.min(160, Math.hypot(end.x - start.x, end.y - start.y) * 0.3), arc = Math.sin(Math.PI * t) * bend;
  const len = LENGTHS[option], [mx, my] = polar(len * 0.68, 15), scale = 0.35 + (size / 208 - 0.35) * t + Math.sin(Math.PI * t) * 0.25;
  return (
    <svg width={width} height={height} style={{ position: 'absolute', overflow: 'visible' }}>
      <g transform={`translate(${start.x + (end.x - start.x) * t} ${start.y + (end.y - start.y) * t - arc}) rotate(${-30 + (1 - t) * 400}) scale(${scale})`}>
        <path d={bladePath(len)} fill={OPTIONS[option].fill} stroke="var(--ink)" strokeWidth={3 * (1 - t)} />
        <g transform={`translate(${mx} ${my})`} color={OPTIONS[option].on}><Mark option={option} r={5} /></g>
      </g>
    </svg>
  );
}
