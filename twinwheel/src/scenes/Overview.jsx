import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { QUESTIONS } from '../../lib/questions.js';
import { inCommon } from '../../lib/match.js';
import { Wheel } from '../wheel.jsx';
import { averageLine, averageStudent, overview, sliders } from '../overview.js';
import { Burst, sway, FanIn, Rise, display, ease, pop, useLayout } from './kit.jsx';

export const OVERVIEW_FRAMES = 460, CLASS_FRAMES = 420;
const x = (v) => `${v}%`;

// Your personality in words, then you against your class on four sliders.
export function Overview({ me, room, counts, from, to }) {
  const f = useCurrentFrame(), L = useLayout(), text = L.tight ? 15 : L.text * 1.05, dot = L.tight ? 28 : 38;
  const showClass = room.count > 1;
  return (
    <AbsoluteFill style={{ color: 'var(--ink)' }}>
      <FanIn from={from} to={to} />
      <div style={{ position: 'absolute', top: L.tight ? 40 : L.top, bottom: L.foot, left: L.side, right: L.side, display: 'grid', alignContent: 'center' }}>
        <div style={{ width: '100%', maxWidth: 760, margin: '0 auto' }}>
          <Rise at={22} as="h2" style={display(L.title * (L.tight ? 0.85 : 1), { marginBottom: L.h * 0.025 })}>Your personality</Rise>
          {overview(me.answers).map((line, i) => <Rise key={i} at={55 + i * 48} as="p" style={{ fontSize: text, fontWeight: 600, lineHeight: 1.35, marginBottom: L.tight ? 5 : 8 }}>{line}</Rise>)}
          <div style={{ marginTop: L.tight ? 14 : L.h * 0.035, display: 'grid', gap: L.tight ? 8 : L.h * 0.018 }}>
            {sliders(me.answers, room, counts).map((s, i) => {
              const at = 255 + i * 24, t = ease(f, at, at + 45);
              return (
                <div key={s.name} style={{ opacity: ease(f, at - 10, at + 10), display: 'grid', gridTemplateColumns: L.wide ? '190px 1fr' : '1fr', alignItems: 'center' }}>
                  <div style={{ fontSize: L.tight ? 15 : L.text, fontWeight: 800 }}>{s.name}</div>
                  <div style={{ position: 'relative', height: dot, margin: `0 ${dot / 2}px` }}>
                    <div style={{ position: 'absolute', left: 0, right: 0, top: dot / 2 - 3, height: 6, borderRadius: 6, background: 'var(--ink)' }} />
                    {showClass && <div style={{ position: 'absolute', left: x(s.room), top: dot * 0.1, width: 8, height: dot * 0.8, marginLeft: -4, borderRadius: 8, background: 'var(--berry)', transform: `scaleY(${pop(f, at + 40)})` }} />}
                    <div style={{ position: 'absolute', inset: 0, transform: `translateX(${s.you * t}%)` }}><div style={{ position: 'absolute', left: -dot / 2 }}><Wheel answers={me.answers} size={dot} rotate={-360 * (1 - t) + sway(f, 400, 14)} /></div></div>
                  </div>
                </div>
              );
            })}
          </div>
          <Rise at={385} style={{ display: 'flex', gap: 22, marginTop: L.tight ? 10 : 18, fontSize: L.tight ? 15 : L.text, fontWeight: 700 }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}><Wheel answers={me.answers} size={24} />You</span>
            {showClass && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}><span style={{ width: 8, height: 22, borderRadius: 8, background: 'var(--berry)' }} />{room.name} average</span>}
          </Rise>
        </div>
      </div>
    </AbsoluteFill>
  );
}

// Everyone in the class blended into one wheel.
export function ClassAverage({ me, room, from, to }) {
  const f = useCurrentFrame(), L = useLayout(), avg = averageStudent(room), same = inCommon(me.answers, avg.answers);
  const size = Math.min((L.w - L.side * 2) * 0.7, (L.h - L.top - L.foot) * 0.42, 340);
  return (
    <AbsoluteFill style={{ color: 'var(--ink)' }}>
      <FanIn from={from} to={to} />
      <div style={{ position: 'absolute', top: L.tight ? 36 : L.top, bottom: L.foot, left: L.side, right: L.side, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', gap: L.h * 0.018 }}>
        <Rise at={22} as="h2" style={display(L.title * 0.8)}>The average {room.name} student</Rise>
        <div style={{ transform: `scale(${ease(f, 30, 70, 0.5, 1)})`, opacity: ease(f, 30, 50) }}>
          <Wheel answers={avg.answers} size={size} rotate={ease(f, 40, 230, -540, 0) + sway(f, 230)} blade={(i) => ({ scale: pop(f, 60 + i * 12), opacity: 1 })} />
        </div>
        <div style={display(L.title * (L.wide ? 1.15 : 0.95), { transform: `scale(${pop(f, 225, { damping: 9 })})` })}>{avg.title}</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '4px 18px', maxWidth: 620, fontSize: L.tight ? 15 : L.text, fontWeight: 600 }}>
          {averageLine(avg.answers).map((t, i) => <span key={t} style={{ opacity: ease(f, 262 + i * 12, 280 + i * 12) }}>{t}</span>)}
        </div>
        <Rise at={350} as="p" style={{ fontSize: L.tight ? 16 : L.text * 1.1, fontWeight: 800 }}>You match on {same} of {QUESTIONS.length} answers.</Rise>
      </div>
      <Burst at={225} x={L.w / 2} y={L.h * 0.45} count={36} power={L.wide ? 1.3 : 0.9} seed="class" />
    </AbsoluteFill>
  );
}
