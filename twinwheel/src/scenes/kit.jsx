import React from 'react';
import { AbsoluteFill, Easing, interpolate, random, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { bladePath, OPTIONS, polar } from '../wheel.jsx';

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' };
export const ease = (f, from, to, a = 0, b = 1) => interpolate(f, [from, to], [a, b], { ...clamp, easing: Easing.bezier(0.2, 0.8, 0.2, 1) });
export const inOut = (f, from, to, a = 0, b = 1) => interpolate(f, [from, to], [a, b], { ...clamp, easing: Easing.inOut(Easing.cubic) });
export const pop = (f, at, config = {}) => (f < at ? 0 : spring({ frame: f - at, fps: 60, config: { damping: 11, stiffness: 130, mass: 0.7, ...config } }));

// The new colour opens like a pinwheel: twelve blades sweep round until they fill the screen.
export function FanIn({ from, to, frames = 40 }) {
  const f = useCurrentFrame();
  return <><Fan from={from} to={to} frames={frames} />{f >= frames && <Backdrop />}</>;
}
function Fan({ from, to, frames }) {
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

// Two huge, faint pinwheels that never stop turning, so a finished scene still breathes.
function Backdrop() {
  const f = useCurrentFrame(), { width: w, height: h } = useVideoConfig(), R = Math.max(w, h) * 0.42;
  const one = (cx, cy, r, turn) => (
    <g transform={`translate(${cx} ${cy}) rotate(${turn}) scale(${r / 100})`}>{Array.from({ length: 12 }, (_, i) => <path key={i} d={bladePath(100)} transform={`rotate(${i * 30})`} />)}</g>
  );
  return (
    <AbsoluteFill style={{ opacity: 0.055 * ease(f, 40, 100) }}>
      <svg width={w} height={h} fill="currentColor">{one(w * 1.0, h * 0.98, R, f * 0.09)}{one(0, h * 0.06, R * 0.62, -f * 0.13)}</svg>
    </AbsoluteFill>
  );
}

// Blades thrown out from a point, then falling. The same throw every time it plays.
export function Burst({ at, x, y, count = 34, power = 1, seed = 'b' }) {
  const f = useCurrentFrame() - at, { width, height } = useVideoConfig();
  if (f < 0 || f > 150) return null;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <svg width={width} height={height}>
        {Array.from({ length: count }, (_, i) => {
          const r = (k) => random(`${seed}${i}${k}`), angle = r('a') * Math.PI * 2, speed = (7 + r('s') * 13) * power, drag = (1 - Math.exp(-f / 22)) * 22;
          const px = x + Math.cos(angle) * speed * drag, py = y + Math.sin(angle) * speed * drag * 0.85 + f * f * 0.028;
          return <path key={i} d={bladePath(22 + r('z') * 20)} fill={OPTIONS[i % 5].fill} stroke="var(--ink)" strokeWidth="1.5" opacity={interpolate(f, [95, 150], [1, 0], clamp)}
            transform={`translate(${px} ${py}) rotate(${r('t') * 360 + f * (r('v') - 0.5) * 16}) scale(${Math.min(1, f / 8)})`} />;
        })}
      </svg>
    </AbsoluteFill>
  );
}
// A slow rocking motion that fades in once a scene has finished.
export const sway = (f, from, amount = 5) => (f <= from ? 0 : Math.sin((f - from) / 38) * amount * Math.min(1, (f - from) / 60));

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
