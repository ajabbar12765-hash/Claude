import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { QUESTIONS } from '../../lib/questions.js';
import { Wheel } from '../wheel.jsx';
import { Burst, sway, FanIn, Rise, display, ease, pop, useLayout } from './kit.jsx';

export const SWAP_FRAMES = 330;
const HIT = 130;
// Someone new matches better: their wheel rolls in and knocks the old twin off the screen.
export function Swap({ me, old, twin, slot, from, to }) {
  const f = useCurrentFrame(), L = useLayout();
  const size = Math.min((L.w - L.side * 2) * 0.48, (L.h - L.top - L.foot) * 0.44, 380), cx = L.w / 2, cy = L.top + (L.h - L.top - L.foot) * 0.43;
  const roll = ease(f, HIT - 45, HIT + 12), out = Math.max(0, f - HIT + 14), after = f >= HIT;
  const at = (x, y = 0) => ({ position: 'absolute', left: cx + x - size / 2, top: cy + y - size / 2 });
  const start = L.w * 0.5 + size, stay = size * 0.52, t = pop(f, HIT + 10, { damping: 9 });
  const shown = after || !old ? twin : old;
  return (
    <AbsoluteFill style={{ color: 'var(--ink)', overflow: 'hidden' }}>
      <FanIn from={from} to={to} />
      <Rise at={22} as="h2" style={display(L.title, { position: 'absolute', top: L.top, left: L.side, right: L.side, textAlign: 'center' })}>
        {!old ? (slot === 'classTwin' ? `You’ve got a ${me.room} twin!` : 'You’ve got a twin!') : after ? (slot === 'classTwin' ? `New ${me.room} twin!` : 'New twin!') : 'Hold on, someone new joined…'}
      </Rise>
      <div style={at(-stay)}><Wheel answers={me.answers} size={size} rotate={ease(f, 0, 60, -120, 0) + (after ? 8 * Math.sin(out / 3) * Math.exp(-out / 14) : 0)} /></div>
      {old && out < 90 && <div style={{ ...at(stay + out * 9, -out * 14 + out * out * 0.22), opacity: ease(f, 20, 40) }}><Wheel answers={old.answers} size={size} rotate={out * 9} /></div>}
      <div style={at(start + (stay - start) * roll)}><Wheel answers={twin.answers} size={size} rotate={(1 - roll) * 540 - sway(f, HIT + 60)} /></div>
      <div style={{ position: 'absolute', left: L.side, right: L.side, top: cy + size / 2 + L.h * 0.015, textAlign: 'center' }}>
        {(old || after) && <>
          <div style={display(Math.min(L.title * 1.7, (L.w - L.side * 2) / Math.max(4, shown.name.length * 0.56)), { whiteSpace: 'nowrap', transform: `scale(${after ? t : 1})`, opacity: ease(f, 25, 45) })}>{shown.name}</div>
          <p style={{ margin: '6px 0 0', fontSize: L.text, fontWeight: 700, opacity: ease(f, 25, 45) }}>From {shown.room}. {shown.common} of {QUESTIONS.length} questions in common</p>
        </>}
        {after && old && <Rise at={HIT + 80} as="p" style={{ fontSize: L.text, marginTop: 4 }}>That beats {old.name} with {old.common}.</Rise>}
      </div>
      <Burst at={HIT} x={cx + size * 0.2} y={cy} count={44} power={L.wide ? 1.3 : 0.9} seed="swap" />
    </AbsoluteFill>
  );
}
