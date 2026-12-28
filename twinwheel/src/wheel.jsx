import React from 'react';
import { QUESTIONS, traitOf } from '../lib/questions.js';

// One colour per option. `on` is the text colour that stays readable on it.
export const OPTIONS = [
  { fill: 'var(--blue)', on: 'var(--white)' },
  { fill: 'var(--berry)', on: 'var(--white)' },
  { fill: 'var(--lime)', on: 'var(--ink)' },
  { fill: 'var(--teal)', on: 'var(--white)' },
  { fill: 'var(--orange)', on: 'var(--ink)' },
];
export const LENGTHS = [96, 84, 90, 78, 72];
const N = QUESTIONS.length, STEP = 360 / N;

export const polar = (r, deg) => {
  const t = ((deg - 90) * Math.PI) / 180;
  return [+(r * Math.cos(t)).toFixed(2), +(r * Math.sin(t)).toFixed(2)];
};
export const bladePath = (len, soft) => {
  const [ax, ay] = polar(len, 0.8), [cx, cy] = polar(len * 1.05, STEP * 0.62), [bx, by] = polar(len * (soft ? 0.88 : 0.68), STEP - 0.8);
  return `M0 0L${ax} ${ay}Q${cx} ${cy} ${bx} ${by}Z`;
};

// Each option also has its own mark, so wheels can be compared without relying on colour.
export function Mark({ option, r = 5, fill = 'currentColor' }) {
  if (option === 0) return <circle r={r} fill={fill} />;
  if (option === 1) return <rect x={-r} y={-r * 0.42} width={r * 2} height={r * 0.84} rx={r * 0.4} fill={fill} />;
  if (option === 2) return <circle r={r * 0.75} fill="none" stroke={fill} strokeWidth={r * 0.5} />;
  if (option === 3) return <path d={`M0 ${-r}L${r} ${r * 0.8}L${-r} ${r * 0.8}Z`} fill={fill} />;
  return <g fill={fill}><circle cx={-r * 0.65} r={r * 0.48} /><circle cx={r * 0.65} r={r * 0.48} /></g>;
}
export const Swatch = ({ option, size = 34 }) => (
  <svg className="swatch" width={size} height={size} viewBox="-12 -12 24 24" aria-hidden="true">
    <circle r="12" fill="var(--white)" /><circle r="10.4" fill={OPTIONS[option].fill} /><g color={OPTIONS[option].on}><Mark option={option} r={5} /></g>
  </svg>
);

// answers: array of option indexes (null = not answered yet)
// blade(i) -> { scale, opacity } lets a Remotion scene animate each blade
export function Wheel({ answers, size, rotate = 0, blade, style, disc = true }) {
  return (
    <svg width={size} height={size} viewBox="-104 -104 208 208" style={{ display: 'block', overflow: 'visible', ...style }} aria-hidden="true">
      {disc && <circle r="103" fill="var(--white)" />}
      <g transform={`rotate(${rotate})`}>
        {answers.map((a, i) => {
          if (a === null || a === undefined) return (
            <path key={i} d={bladePath(80)} transform={`rotate(${i * STEP})`} fill="none" stroke="var(--line)" strokeWidth="1.2" strokeDasharray="3 4" />
          );
          const b = blade ? blade(i) : null, len = LENGTHS[a], [mx, my] = polar(len * 0.68, STEP / 2);
          return (
            <g key={i} transform={`rotate(${i * STEP}) scale(${b?.scale ?? 1})`} opacity={b?.opacity ?? 1}>
              <path d={bladePath(len)} fill={OPTIONS[a].fill} />
              <g transform={`translate(${mx} ${my})`} color={OPTIONS[a].on}><Mark option={a} r={5} /></g>
            </g>
          );
        })}
      </g>
      <circle r="11" fill="var(--ink)" /><circle r="4" fill="var(--white)" />
    </svg>
  );
}

// The final wheel: blades sorted into groups, each carrying its trait.
export const GROUPS = ['Interests', 'With people', 'Your style'];
export const TRAIT_ORDER = GROUPS.flatMap((g) => QUESTIONS.map((q, i) => i).filter((i) => QUESTIONS[i].group === g));
const arc = (r, from, to) => {
  const [x1, y1] = polar(r, from), [x2, y2] = polar(r, to);
  return `M${x1} ${y1}A${r} ${r} 0 0 ${to > from ? 1 : 0} ${x2} ${y2}`;
};
// Turning the wheel this far lays a blade flat, with its label the right way up.
export const restAngle = (n) => { const mid = n * STEP + STEP / 2; return (mid > 180 ? 270 : 90) - mid; };
export function TraitWheel({ answers, size, rotate = 0, blade, ring = 1, open = null, id = 'tw' }) {
  return (
    <svg width={size} height={size} viewBox="-120 -120 240 240" style={{ display: 'block', overflow: 'visible' }} role="img"
      aria-label={GROUPS.map((g) => `${g}: ${TRAIT_ORDER.filter((i) => QUESTIONS[i].group === g).map((i) => traitOf(i, answers[i])).join(', ')}`).join('. ')}>
      <circle r="119" fill="var(--ink)" /><circle r="102" fill="var(--white)" />
      <g opacity={ring}>
        {GROUPS.map((g, k) => {
          const span = 360 / GROUPS.length, start = k * span, a = start + 2, b = start + span - 2, middle = start + span / 2;
          const bottom = middle > 100 && middle < 260;
          return (
            <g key={g}>
              <line x1={polar(102, start)[0]} y1={polar(102, start)[1]} x2={polar(119, start)[0]} y2={polar(119, start)[1]} stroke="var(--white)" strokeWidth="1.5" />
              <path id={`${id}${k}`} d={bottom ? arc(114, b, a) : arc(107, a, b)} fill="none" />
              <text fill="var(--white)" fontFamily="var(--display)" fontSize="11"><textPath href={`#${id}${k}`} startOffset="50%" textAnchor="middle">{g}</textPath></text>
            </g>
          );
        })}
      </g>
      <g transform={`rotate(${rotate})`}>
        {TRAIT_ORDER.map((q, i) => {
          const a = answers[q], b = blade ? blade(i) : { scale: 1, opacity: 1 }, mid = i * STEP + STEP / 2, flip = mid > 180;
          return (
            <g key={q} data-blade={i} className={open === null ? 'blade' : open === i ? 'blade blade-open' : 'blade blade-dim'}><g transform={`scale(${b.scale})`} opacity={b.opacity}>
              <path d={bladePath(98, true)} transform={`rotate(${i * STEP})`} fill={OPTIONS[a].fill} />
              <text transform={`rotate(${mid - 90}) translate(${flip ? 57 : 57} 0) rotate(${flip ? 180 : 0})`} textAnchor="middle" dominantBaseline="central"
                fill={OPTIONS[a].on} fontFamily="var(--body)" fontWeight="700" fontSize="7.4">{traitOf(q, a)}</text>
            </g></g>
          );
        })}
      </g>
      <circle r="13" fill="var(--ink)" /><circle r="4.5" fill="var(--white)" />
    </svg>
  );
}
