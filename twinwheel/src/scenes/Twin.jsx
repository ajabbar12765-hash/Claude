import React from 'react';
import { AbsoluteFill, Easing, interpolate, random, useCurrentFrame } from 'remotion';
import { QUESTIONS, optionCount } from '../../lib/questions.js';
import { Wheel } from '../wheel.jsx';
import { Burst, sway, FanIn, Rise, display, ease, inOut, pop, useLayout } from './kit.jsx';

export const TWIN_FRAMES = 640;
const PASS = 16, LAND = 220, MEET = 262, COUNT = 325, BEAT = 13, NAME = COUNT + BEAT * 12 + 14;
// Made-up wheels for the search. Real people's wheels are never sent to your browser.
const REEL = Array.from({ length: PASS }, (_, n) => QUESTIONS.map((q, i) => Math.floor(random(`w${n}-${i}`) * optionCount(q))));

export function Twin({ me, twin, count, room, both, from, to }) {
  const f = useCurrentFrame(), L = useLayout();
  const size = Math.min((L.w - L.side * 2) * 0.48, (L.h - L.top - L.foot) * 0.4, 400), gap = size * 1.15, cx = L.w / 2, cy = L.top + (L.h - L.top - L.foot) * 0.14 + size / 2;
  const reel = interpolate(f, [30, LAND], [0, PASS], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.bezier(0.15, 0.6, 0.15, 1) });
  const meet = inOut(f, MEET, MEET + 50), apart = size * 0.52 * meet;
  const beat = (i) => COUNT + i * BEAT, same = (i) => me.answers[i] === twin.answers[i];
  const found = me.answers.filter((_, i) => same(i) && f >= beat(i) + 4).length;
  const blade = (i) => {
    if (f < beat(i)) return { scale: 1, opacity: 1 };
    const t = ease(f, beat(i), beat(i) + 18);
    return same(i) ? { scale: 1 + 0.2 * Math.sin(Math.PI * t), opacity: 1 } : { scale: 1 - 0.12 * t, opacity: 1 - 0.8 * t };
  };
  const place = (x, extra) => ({ position: 'absolute', left: cx + x - size / 2, top: cy - size / 2, ...extra });
  const end = pop(f, NAME, { damping: 9 });
  return (
    <AbsoluteFill style={{ color: 'var(--ink)' }}>
      <FanIn from={from} to={to} />
      <div style={{ position: 'absolute', top: L.top, left: L.side, right: L.side, textAlign: 'center' }}>
        <div style={{ opacity: 1 - ease(f, MEET, MEET + 15) }}><Rise at={20} as="h2" style={display(L.title)}>{room ? `Now just ${room}…` : count > 2 ? `Checking ${count - 1} people…` : 'Checking who’s here…'}</Rise></div>
        <div style={{ position: 'absolute', inset: 0, opacity: ease(f, MEET + 25, MEET + 45) }}><h2 style={display(L.title, { margin: 0 })}>{f < NAME ? 'Lining up your answers' : room ? `Your ${room} twin is` : 'Your twin is'}</h2></div>
      </div>
      {f < LAND + 1 && REEL.map((answers, n) => {
        const x = (n - reel) * gap;
        return Math.abs(x) < L.w ? <div key={n} style={place(x, { opacity: ease(f, 20, 40) })}><Wheel answers={answers} size={size} rotate={x * 0.35} /></div> : null;
      })}
      <div style={place((PASS - reel) * gap + apart, { transform: `scale(${1 + 0.1 * Math.sin(Math.PI * Math.min(1, pop(f, LAND - 6)))})` })}>
        <Wheel answers={twin.answers} size={size} rotate={(PASS - reel) * gap * 0.35 - 360 + 360 * (1 - meet) - sway(f, NAME)} blade={blade} />
      </div>
      <div style={place(-apart - (1 - meet) * L.w)}><Wheel answers={me.answers} size={size} rotate={(1 - meet) * -360 + sway(f, NAME)} blade={blade} /></div>
      <div style={{ position: 'absolute', left: L.side, right: L.side, top: cy + size / 2 + L.h * 0.02, textAlign: 'center' }}>
        {f < NAME
          ? <div style={{ ...display(L.title * 1.2), opacity: ease(f, COUNT - 15, COUNT) }}>{found} in common</div>
          : <>
              <div style={display(Math.min(L.title * 1.7, (L.w - L.side * 2) / Math.max(4, twin.name.length * 0.56)), { transform: `scale(${end})`, whiteSpace: 'nowrap' })}>{twin.name}</div>
              <div style={{ ...display(Math.min(L.text * 1.25, (L.w - L.side * 2) / 17)), whiteSpace: 'nowrap', display: 'inline-block', marginTop: 8, padding: '0.45em 0.9em', borderRadius: 99, background: 'var(--ink)', color: 'var(--white)', transform: `scale(${pop(f, NAME + 22)})` }}>{twin.common} of {QUESTIONS.length} questions in common</div>
              <Rise at={NAME + 40} as="p" style={{ fontSize: L.text, fontWeight: 700, marginTop: 8 }}>{room ? '' : `From ${twin.room}. `}{both ? 'They’re in your class, so they’re your class twin too!' : twin.ties > 0 ? `${twin.ties} more ${twin.ties === 1 ? 'person' : 'people'} came just as close.` : room ? 'Best match in your class.' : 'Nobody else matched you that well.'}</Rise>
            </>}
      </div>
      <Burst at={LAND - 4} x={cx} y={cy} count={16} power={0.7} seed="land" />
      <Burst at={NAME} x={cx} y={cy + size * 0.6} count={48} power={L.wide ? 1.4 : 0.9} seed="name" />
    </AbsoluteFill>
  );
}
