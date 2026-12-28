import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { Swatch } from '../wheel.jsx';
import { averagesChanged } from '../changes.js';
import { Burst, FanIn, Rise, display, ease, inOut, useLayout } from './kit.jsx';

const START = 70, STEP = 34, MOVE = 60;
export const RECAP_ROWS = 5;
export const recapFrames = (n) => START + Math.min(n, RECAP_ROWS) * STEP + MOVE + 40;

// Numbers slide from where they were to where they are. A new top answer flips over the old one.
export function Recap({ items, joined, whole, from, to }) {
  const f = useCurrentFrame(), L = useLayout();
  const width = Math.min(L.w - L.side * 2, 760), title = Math.min(L.title, width / 10.5), head = L.top + title * 1.15 + L.text * 1.5 + 14, room = L.h - head - L.foot;
  const rowH = Math.min(88, Math.max(68, room / Math.min(items.length, RECAP_ROWS))), fit = Math.min(items.length, RECAP_ROWS, Math.max(1, Math.floor((room - (items.length > RECAP_ROWS || items.length * 68 > room ? 26 : 0)) / rowH)));
  const since = whole ? 'you joined' : 'last time';
  const rest = items.length - fit, small = Math.max(15, L.text - 3);
  return (
    <AbsoluteFill style={{ color: 'var(--ink)' }}>
      <FanIn from={from} to={to} />
      <div style={{ position: 'absolute', top: L.top, left: (L.w - width) / 2, width }}>
        <Rise at={18} as="h2" style={display(title, { margin: 0, whiteSpace: 'nowrap' })}>{items.length ? averagesChanged(items.length) : 'No changes yet'}</Rise>
        <Rise at={30} as="p" style={{ fontSize: Math.min(L.text, width / 16), whiteSpace: 'nowrap', fontWeight: 600, margin: '6px 0 0' }}>{joined > 0 ? `${joined} new ${joined === 1 ? 'person' : 'people'} since ${since}.` : joined < 0 ? `Someone left since ${since}.` : `Nobody new since ${since}.`}</Rise>
      </div>
      <div style={{ position: 'absolute', top: head, left: (L.w - width) / 2, width }}>
        {items.slice(0, fit).map((c, i) => {
          const at = START + i * STEP, t = inOut(f, at, at + MOVE), hit = Math.sin(Math.PI * t), turned = t > 0.5;
          return (
            <div key={c.id} style={{ height: rowH, borderTop: '3px solid var(--ink)', paddingTop: 8, opacity: ease(f, at - 34, at - 16), transform: `translateX(${(1 - ease(f, at - 34, at - 6)) * 60}px)` }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, fontSize: small, fontWeight: 700 }}>
                <span>{c.name}</span>
                <span style={{ background: c.group === 'Grade' ? 'var(--blue)' : 'var(--ink)', color: 'var(--white)', borderRadius: 99, padding: '1px 10px', fontSize: 14 }}>{c.group}</span>
              </div>
              {c.kind === 'number' ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 16, height: 34 }}>
                  <div style={{ position: 'relative', flex: 1, height: 6, borderRadius: 6, background: 'var(--ink)' }}>
                    <div style={{ position: 'absolute', top: -5, left: `calc(${c.old * 100}% - 8px)`, width: 16, height: 16, borderRadius: 16, border: '3px solid var(--ink)', background: 'var(--white)' }} />
                    <div style={{ position: 'absolute', top: -9, left: `calc(${(c.old + (c.now - c.old) * t) * 100}% - 12px)`, width: 24, height: 24, borderRadius: 24, border: '3px solid var(--ink)', background: 'var(--berry)', transform: `scale(${1 + hit * 0.35})` }} />
                  </div>
                  <span style={{ ...display(small * 1.25), minWidth: small * 6, textAlign: 'right', whiteSpace: 'nowrap' }}>{c.from} to {t < 1 ? (Number(c.from) + (c.to - c.from) * t).toFixed(c.from.includes('.') ? 1 : 0) : c.to}</span>
                </div>
              ) : (
                <div style={{ display: 'flex', alignItems: 'center', height: 34, perspective: 500 }}>
                  <span style={{ ...display(small * (L.w < 360 ? 1.1 : 1.25)), whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: 8, transform: `rotateX(${turned ? (1 - t) * -180 : t * 180}deg)` }}>
                    {(turned ? c.to : c.from).option !== null && <Swatch option={(turned ? c.to : c.from).option} size={24} />}{(turned ? c.to : c.from).text}
                  </span>
                  <span style={{ marginLeft: 'auto', fontSize: L.w < 360 ? 14 : 15, fontWeight: 600, opacity: ease(f, at + MOVE, at + MOVE + 14), whiteSpace: 'nowrap' }}>was {c.from.text}</span>
                </div>
              )}
            </div>
          );
        })}
        {!items.length && <Rise at={60} as="p" style={{ fontSize: L.text, fontWeight: 600, borderTop: '3px solid var(--ink)', margin: 0, paddingTop: 14, maxWidth: '34ch' }}>As more people answer, the averages move. Come back later and they’ll play here.</Rise>}
        {rest > 0 && <Rise at={START + fit * STEP} as="p" style={{ fontSize: small, fontWeight: 700, borderTop: '3px solid var(--ink)', margin: 0, paddingTop: 4 }}>And {rest} more on your results page.</Rise>}
      </div>
      <Burst at={26} x={L.w / 2} y={L.top} count={26} power={L.wide ? 1.2 : 0.8} seed="recap" />
    </AbsoluteFill>
  );
}
