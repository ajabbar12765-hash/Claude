import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { QUESTIONS } from '../../lib/questions.js';
import { OPTIONS, Swatch, Wheel } from '../wheel.jsx';
import { FanIn, Rise, display, ease, pop, useLayout } from './kit.jsx';
import { average, classLine, choiceVerdict, scaleVerdict } from '../facts.js';

export const FACT_FRAMES = 320;

function You({ answers, at, size, style }) {
  const f = useCurrentFrame(), t = pop(f, at);
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, transform: `scale(${t}) rotate(${(1 - t) * -200}deg)`, opacity: Math.min(1, t * 3), ...style }}>
      <Wheel answers={answers} size={size} />
    </div>
  );
}

function Bars({ q, counts, mine, answers, L }) {
  const f = useCurrentFrame(), total = counts.reduce((a, b) => a + b, 0);
  const rows = counts.map((n, a) => ({ a, n })).sort((x, y) => y.n - x.n);
  const barH = Math.round(L.tight ? 16 : Math.min(28, L.h * 0.034)), font = L.text;
  return (
    <div style={{ display: 'grid', gap: L.tight ? 7 : Math.min(20, L.h * 0.02) }}>
      {rows.map(({ a, n }, k) => {
        const start = 60 + (rows.length - 1 - k) * 22, t = ease(f, start, start + 55), pct = (n / total) * 100;
        return (
          <div key={a} style={{ opacity: ease(f, start - 12, start + 10) }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: font, fontWeight: a === mine ? 800 : 500, marginBottom: L.tight ? 3 : 6, minHeight: L.tight ? 28 : 34 }}>
              <Swatch option={a} size={L.tight ? 22 : 28} />
              <span style={{ flex: 1, minWidth: 0, lineHeight: 1.2 }}>{q.options[a].label}</span>
              {a === mine && <><span style={{ opacity: ease(f, 175, 190) }}>You</span><You answers={answers} at={172} size={L.tight ? 28 : 38} /></>}
              <span style={{ fontFamily: 'var(--display)', fontSize: font * 1.25, minWidth: '3.2ch', textAlign: 'right' }}>{Math.round(pct * t)}%</span>
            </div>
            <div style={{ height: barH, borderRadius: barH, background: 'var(--white)', border: '3px solid var(--ink)', overflow: 'hidden' }}>
              <div style={{ height: '100%', borderRadius: barH, background: OPTIONS[a].fill, boxShadow: '3px 0 0 var(--ink)', transformOrigin: 'left', transform: `translateX(${(-1 + t * (n / total)) * 100}%)` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Scale({ q, counts, mine, answers, L }) {
  const f = useCurrentFrame(), max = Math.max(...counts), avg = average(counts);
  const H = Math.min(L.h * (L.tight ? 0.17 : 0.21), 210), x = (v) => `${(v - 0.5) * 20}%`;
  const at = ease(f, 120, 175, 1, avg);
  return (
    <div style={{ paddingTop: 44 }}>
      <div style={{ position: 'relative', height: H }}>
        {counts.map((n, a) => (
          <div key={a} style={{ position: 'absolute', bottom: 0, left: `calc(${a * 20}% + 4px)`, width: 'calc(20% - 8px)', height: H, overflow: 'hidden', borderBottom: '3px solid var(--ink)' }}>
            <div style={{ position: 'absolute', inset: 0, borderRadius: '12px 12px 0 0', border: '3px solid var(--ink)', borderBottomWidth: 0, background: OPTIONS[a].fill, transform: `translateY(${(1 - ease(f, 55 + a * 10, 110 + a * 10) * Math.max(0.03, n / max)) * 100}%)` }} />
          </div>
        ))}
        <div style={{ position: 'absolute', bottom: 0, height: H + 12, left: x(at), width: 0, borderLeft: '4px dashed var(--ink)', marginLeft: -2, opacity: ease(f, 112, 126) }}>
          <div style={{ position: 'absolute', bottom: '100%', left: 0, transform: `translateX(${avg < 1.8 ? -20 : avg > 4.2 ? -80 : -50}%)`, whiteSpace: 'nowrap', background: 'var(--ink)', color: 'var(--white)', borderRadius: 99, padding: '6px 14px', fontWeight: 700, fontSize: L.text }}>Grade average {at.toFixed(1)}</div>
        </div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', textAlign: 'center', marginTop: 8, height: 62 }}>
        {counts.map((_, a) => (
          <div key={a} style={{ position: 'relative', fontFamily: 'var(--display)', fontSize: 24, paddingTop: 12 }}>
            <span style={{ opacity: a === mine ? 1 - ease(f, 175, 182) : 1 }}>{a + 1}</span>
            {a === mine && <You answers={answers} at={175} size={54} style={{ position: 'absolute', left: '50%', top: 2, marginLeft: -27 }} />}
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: Math.max(15, L.text - 3), fontWeight: 600 }}><span>{q.low}</span><span>{q.high}</span></div>
    </div>
  );
}

export function Fact({ index, counts, room, answers, from, to }) {
  const base = useLayout(), L = base.tight ? { ...base, text: 15, title: base.title * 0.88, top: 60, foot: 96 } : base, q = QUESTIONS[index], mine = answers[index];
  const verdict = q.type === 'scale' ? scaleVerdict(q, counts, mine) : choiceVerdict(q, counts, mine, true);
  const Chart = q.type === 'scale' ? Scale : Bars;
  return (
    <AbsoluteFill style={{ color: 'var(--ink)' }}>
      <FanIn from={from} to={to} />
      <div style={{ position: 'absolute', top: L.top, bottom: L.foot, left: 0, right: 0, padding: `0 ${L.side}px`, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
        <div style={{ width: '100%', maxWidth: 760, margin: '0 auto' }}>
          <Rise at={22} as="h2" style={display(Math.min(44, L.title * 0.82), { marginBottom: Math.min(30, L.h * 0.03) })}>{q.ask}</Rise>
          <Chart q={q} counts={counts} mine={mine} answers={answers} L={L} />
          <Rise at={210} as="p" style={{ fontSize: L.text * 1.12, fontWeight: 700, lineHeight: 1.35, marginTop: L.tight ? 10 : Math.min(28, L.h * 0.028), textWrap: 'balance' }}>{verdict}</Rise>
          <Rise at={262} style={{ display: 'inline-block', marginTop: L.tight ? 6 : 10, padding: L.tight ? '5px 12px' : '7px 16px', borderRadius: 14, background: 'var(--ink)', color: 'var(--white)', fontSize: L.text, fontWeight: 700, lineHeight: 1.25 }}>{classLine(q, room, index)}</Rise>
        </div>
      </div>
    </AbsoluteFill>
  );
}
