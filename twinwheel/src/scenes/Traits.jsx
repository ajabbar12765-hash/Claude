import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { TraitWheel } from '../wheel.jsx';
import { nickname } from '../overview.js';
import { Burst, sway, FanIn, Rise, display, ease, inOut, pop, useLayout } from './kit.jsx';

export const TRAITS_FRAMES = 480;
const START = 60, GAP = 24;
const grow = (f) => (i) => ({ scale: pop(f, START + i * GAP, { damping: 12 }), opacity: 1 });

export function Traits({ me, from, to }) {
  const f = useCurrentFrame(), L = useLayout();
  const size = Math.min(L.w - 12, (L.h - L.top - L.foot) * (L.wide ? 0.84 : 0.78), 760);
  return (
    <AbsoluteFill style={{ color: 'var(--ink)' }}>
      <FanIn from={from} to={to} />
      <div style={{ position: 'absolute', top: L.top, bottom: L.foot, left: 0, right: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: L.h * 0.02, textAlign: 'center' }}>
        <div style={{ position: 'relative', padding: `0 ${L.side}px` }}>
          <h2 style={display(L.title, { margin: 0, opacity: f < 380 ? ease(f, 20, 45) : 0 })}>All of you, in one wheel</h2>
          <div style={{ position: 'absolute', left: -100, right: -100, top: 0, transform: `scale(${pop(f, 380, { damping: 9 })})` }}><h2 style={display(L.title, { margin: 0, whiteSpace: 'nowrap' })}>{nickname(me.answers)}</h2></div>
        </div>
        <div style={{ transform: `scale(${ease(f, 15, 55, 0.6, 1)})`, opacity: ease(f, 15, 35) }}>
          <TraitWheel answers={me.answers} size={size} rotate={inOut(f, 40, 390, -120, 0) + sway(f, 400, 3)} blade={grow(f)} ring={ease(f, 330, 380)} id="tr" />
        </div>
      </div>
      <Burst at={384} x={L.w / 2} y={L.h * 0.5} count={40} power={L.wide ? 1.5 : 1} seed="traits" />
    </AbsoluteFill>
  );
}

// The same wheel on the results page, spun in once.
export const SPIN_FRAMES = 110;
export function TraitSpin({ answers, open = null }) {
  const f = useCurrentFrame(), { width: w, height: h } = useVideoConfig();
  return <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}><TraitWheel answers={answers} size={Math.min(w, h)} rotate={ease(f, 0, 100, -200, 0)} open={open} id="ts" /></div>;
}
