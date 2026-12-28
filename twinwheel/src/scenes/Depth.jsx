import React from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { bladePath, Mark, OPTIONS, polar } from '../wheel.jsx';
import { ease, pop } from './kit.jsx';

// How the whole grade answered one question. Blades grow like a row of flowers; yours stands out and sways.
export const DEPTH_FRAMES = 100;
export function Depth({ counts, mine, twin }) {
  const f = useCurrentFrame(), { width: w, height: h } = useVideoConfig(), n = counts.length, col = w / n, total = counts.reduce((x, y) => x + y, 0), top = Math.max(...counts);
  const base = h - 34, tall = base - 30, [tx, ty] = polar(98, 11);
  return (
    <svg width={w} height={h} aria-hidden="true" style={{ position: 'absolute', overflow: 'visible' }}>
      {counts.map((c, a) => {
        const len = Math.max(0.1, c / top) * tall, t = pop(f, 8 + a * 7, { damping: 11 }), x = col * (a + 0.5), me = a === mine, lean = me ? Math.sin(f / 26) * 5 * ease(f, 50, 90) : 0, s = (len / Math.hypot(tx, ty)) * t;
        return (
          <g key={a}>
            <g transform={`translate(${x} ${base}) rotate(${-15 + lean}) scale(${s})`}>
              <path d={bladePath(98)} fill={OPTIONS[a].fill} stroke="var(--ink)" strokeWidth={s > 0.01 ? (me ? 4 : 1.5) / s : 0} strokeLinejoin="round" />
            </g>
            <text x={x} y={base - len * t - 9} textAnchor="middle" fontFamily="var(--body)" fontWeight="800" fontSize="16" fill="var(--ink)">{Math.round((c / total) * 100 * Math.min(1, t))}%</text>
            <circle cx={x} cy={base} r="13" fill={OPTIONS[a].fill} stroke="var(--ink)" strokeWidth="2.5" /><g transform={`translate(${x} ${base})`} color={OPTIONS[a].on}><Mark option={a} r={5} /></g>
            <text x={x} y={h - 4} textAnchor="middle" fontFamily="var(--body)" fontWeight="800" fontSize="14" fill="var(--ink)" opacity={ease(f, 45, 65)}>{me && a === twin ? 'You + twin' : me ? 'You' : a === twin ? 'Twin' : ''}</text>
          </g>
        );
      })}
    </svg>
  );
}
