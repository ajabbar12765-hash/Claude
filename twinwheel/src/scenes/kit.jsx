import React from 'react';
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { polar } from '../wheel.jsx';

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' };
export const ease = (f, from, to, a = 0, b = 1) => interpolate(f, [from, to], [a, b], { ...clamp, easing: Easing.bezier(0.2, 0.8, 0.2, 1) });
export const inOut = (f, from, to, a = 0, b = 1) => interpolate(f, [from, to], [a, b], { ...clamp, easing: Easing.inOut(Easing.cubic) });
export const pop = (f, at, config = {}) => (f < at ? 0 : spring({ frame: f - at, fps: 60, config: { damping: 11, stiffness: 130, mass: 0.7, ...config } }));

// The new colour opens like a pinwheel: twelve blades sweep round until they fill the screen.
export function FanIn({ from, to, frames = 40 }) {
  const f = useCurrentFrame(), { width, height } = useVideoConfig();
  const t = inOut(f, 0, frames);
  if (t >= 1 || from === to) return <AbsoluteFill style={{ background: to }} />;
  const R = Math.hypot(width, height) / 2 + 20, sweep = Math.max(0.01, t * 30.6);
  return (
    <AbsoluteFill style={{ background: from }}>
      <svg width={width} height={height} viewBox={`${-width / 2} ${-height / 2} ${width} ${height}`}>
        <g transform={`rotate(${(1 - t) * -70})`} fill={to}>
          {Array.from({ length: 12 }, (_, i) => {
            const [x1, y1] = polar(R, i * 30), [x2, y2] = polar(R, i * 30 + sweep), [cx, cy] = polar(R * 1.05, i * 30 + sweep / 2);
            return <path key={i} d={`M0 0L${x1} ${y1}Q${cx} ${cy} ${x2} ${y2}Z`} />;
          })}
        </g>
      </svg>
    </AbsoluteFill>
  );
}

export function Rise({ at, children, style, as: Tag = 'div', y = 28 }) {
  const f = useCurrentFrame(), t = ease(f, at, at + 32);
  return <Tag style={{ margin: 0, opacity: t, transform: `translateY(${(1 - t) * y}px)`, ...style }}>{children}</Tag>;
}

// Sizes every scene shares. `foot` leaves room for the Next button.
export function useLayout() {
  const { width: w, height: h } = useVideoConfig();
  const wide = w > 760, tight = !wide && h < 720, foot = h < 560 ? 84 : 112, top = h < 560 ? 52 : 76;
  return {
    w, h, wide, tight, foot, top, side: wide ? 48 : 22,
    title: Math.round(Math.min(wide ? 60 : 38, w * 0.092, h * 0.075)),
    text: Math.round(Math.min(wide ? 24 : 19, Math.max(16, h * 0.03))),
  };
}
export const display = (size, extra) => ({ fontFamily: 'var(--display)', fontWeight: 400, fontSize: size, lineHeight: 1.06, textWrap: 'balance', ...extra });
