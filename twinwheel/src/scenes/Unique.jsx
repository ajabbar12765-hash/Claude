import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { polar } from '../wheel.jsx';
import { uniqueRank } from '../facts.js';
import { Burst, sway, FanIn, Rise, display, inOut, pop, useLayout } from './kit.jsx';

export const UNIQUE_FRAMES = 390;
// A hundred little blades. They light up one by one until they reach your score.
export function Unique({ score, moreThan, from, to }) {
  const f = useCurrentFrame(), L = useLayout();
  const size = Math.min(L.w - L.side * 2, (L.h - L.top - L.foot) * 0.52, 460), n = inOut(f, 70, 230, 0, score), land = pop(f, 230, { damping: 8 });
  return (
    <AbsoluteFill style={{ color: 'var(--white)' }}>
      <FanIn from={from} to={to} />
      <div style={{ position: 'absolute', top: L.top, bottom: L.foot, left: L.side, right: L.side, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', gap: L.h * 0.025 }}>
        <Rise at={24} as="h2" style={display(L.title)}>Your uniqueness score</Rise>
        <div style={{ position: 'relative', width: size, height: size }}>
          <svg width={size} height={size} viewBox="-100 -100 200 200" aria-hidden="true">
            <g transform={`rotate(${inOut(f, 40, 240, -90, 0) + sway(f, 240, 9)})`}>
              {Array.from({ length: 100 }, (_, i) => {
                const on = i < n - 0.01, a = i * 3.6, [x1, y1] = polar(68, a), [x2, y2] = polar(on ? 97 : 84, a + 1.2);
                return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={on ? 'var(--lime)' : 'rgb(255 255 255 / 0.28)'} strokeWidth={on ? 3.3 : 2} strokeLinecap="round" />;
              })}
            </g>
          </svg>
          <div style={{ position: 'absolute', inset: 0, display: 'grid', placeContent: 'center' }}>
            <div style={display(size * 0.34, { lineHeight: 0.9, transform: `scale(${1 + 0.14 * Math.sin(Math.PI * Math.min(1, land))})` })}>{Math.round(n)}</div>
            <div style={{ fontSize: L.text, fontWeight: 600 }}>out of 100</div>
          </div>
        </div>
        <div style={{ maxWidth: 560, fontSize: L.text, lineHeight: 1.4, textWrap: 'balance' }}>
          <Rise at={255} as="p">On an average question, {score}% of the grade picked something different from you.</Rise>
          <Rise at={315} as="p" style={{ fontWeight: 800, marginTop: 10 }}>{uniqueRank(moreThan)}</Rise>
        </div>
      </div>
      <Burst at={230} x={L.w / 2} y={L.h * 0.42} count={36} power={L.wide ? 1.3 : 0.9} seed="score" />
    </AbsoluteFill>
  );
}
