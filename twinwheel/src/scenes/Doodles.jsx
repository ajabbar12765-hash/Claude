import React from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';

// A small looping scene for every question, made from the same flat shapes as the wheel.
// Every movement completes a whole number of turns per loop, so the join never shows.
export const DOODLE_FRAMES = 240;
const INK = 'var(--ink)', line = { stroke: INK, strokeWidth: 4, strokeLinecap: 'round', strokeLinejoin: 'round' };
const wave = (t, k = 1, p = 0) => Math.sin((t * k + p) * Math.PI * 2);
const step = (t, a, b) => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return x * x * (3 - 2 * x); };
const Face = ({ x, y, r = 15, fill, smile = 1 }) => (
  <g transform={`translate(${x} ${y})`}><circle r={r} fill={fill} {...line} strokeWidth="3.5" /><circle cx={-r * 0.33} cy={-r * 0.15} r="2" fill={INK} /><circle cx={r * 0.33} cy={-r * 0.15} r="2" fill={INK} />
    <path d={`M${-r * 0.35} ${r * 0.32}Q0 ${r * (0.32 + 0.4 * smile)} ${r * 0.35} ${r * 0.32}`} fill="none" {...line} strokeWidth="2.5" /></g>
);
const Heart = ({ x, y, s = 1, o = 1 }) => <path transform={`translate(${x} ${y}) scale(${s})`} opacity={o} d="M0 8C-14 -2 -8 -12 0 -5C8 -12 14 -2 0 8Z" fill="var(--berry)" {...line} strokeWidth="2.5" />;

const SCENES = {
  saturday: (t) => { const hop = Math.abs(wave(t, 1.5)), squash = hop < 0.15 ? 0.82 : 1; return <>
    <g transform={`translate(156 34) rotate(${t * 90})`}>{Array.from({ length: 8 }, (_, i) => <line key={i} y1="-22" y2="-29" transform={`rotate(${i * 45})`} {...line} />)}<circle r="15" fill="var(--lime)" {...line} /></g>
    <line x1="14" x2="186" y1="118" y2="118" {...line} />
    <ellipse cx="72" cy="118" rx={22 - hop * 10} ry="3" fill={INK} opacity={0.35 - hop * 0.2} />
    <g transform={`translate(72 ${98 - hop * 66}) scale(${2 - squash} ${squash}) rotate(${t * 720})`}><circle r="18" fill="var(--orange)" {...line} /><path d="M-18 0H18M0 -18V18M-13 -13Q0 0 -13 13M13 -13Q0 0 13 13" fill="none" {...line} strokeWidth="2.5" /></g>
  </>; },
  talk: (t) => { const a = step(t, 0.02, 0.1) - step(t, 0.9, 0.98), b = step(t, 0.45, 0.53) - step(t, 0.9, 0.98), n = Math.max(0.45, a); return <>
    <Face x={34} y={98} r={20} fill="var(--orange)" smile={0.4 + wave(t, 4) * 0.4} /><Face x={166} y={98} r={20} fill="var(--lime)" smile={0.4 + wave(t, 4, 0.5) * 0.4} />
    <g transform={`translate(52 74) scale(${n})`}><path d="M0 0L6 -14Q2 -56 40 -56Q78 -56 76 -33Q74 -12 40 -12Q22 -11 0 0Z" fill="var(--white)" {...line} />{[0, 1, 2].map((i) => <circle key={i} cx={24 + i * 16} cy={-34 + wave(t, 4, -i * 0.15) * 4} r="4.5" fill="var(--blue)" />)}</g>
    <g transform={`translate(150 78) scale(${b})`}><path d="M0 0Q-12 -9 -28 -10Q-54 -11 -52 -30Q-50 -46 -24 -46Q2 -46 0 -22Z" fill="var(--blue)" {...line} /><path d="M-40 -33H-14M-40 -23H-22" stroke="var(--white)" strokeWidth="4" strokeLinecap="round" /></g>
  </>; },
  menu: (t) => { const up = step(t, 0.12, 0.3) - step(t, 0.78, 0.92); return <>
    {[0, 1, 2].map((i) => <path key={i} d={`M${78 + i * 22} ${54 - up * 22}q8 -8 0 -16t0 -16`} fill="none" {...line} opacity={up * (0.5 + 0.5 * wave(t, 3, i / 3))} />)}
    <g transform={`translate(100 102) scale(${0.6 + up * 0.4})`}>{[-1, 0, 1].map((i) => <path key={i} d={`M${i * 16} 0Q${i * 26 + wave(t, 4, i / 3) * 10} -20 ${i * 20 + wave(t, 4, i / 3) * 12} -38`} fill="none" stroke="var(--berry)" strokeWidth="11" strokeLinecap="round" />)}<circle cx={-6} cy="-8" r="3" fill="var(--white)" /><circle cx="6" cy="-8" r="3" fill="var(--white)" /></g>
    <g transform={`translate(${100 + up * 40} ${102 - up * 50}) rotate(${up * 32})`}><path d="M-46 0A46 42 0 0 1 46 0Z" fill="var(--teal)" {...line} /><circle cy="-46" r="6" fill="var(--lime)" {...line} /></g>
    <path d="M36 104H164L150 118H50Z" fill="var(--white)" {...line} />
  </>; },
  power: (t) => { const z = 1 + Math.max(0, wave(t, 3)) * 0.14; return <>
    {[0, 1, 2].map((i) => { const p = (t * 2 + i / 3) % 1; return <circle key={i} cx="100" cy="66" r={22 + p * 44} fill="none" stroke="var(--blue)" strokeWidth={5 * (1 - p)} />; })}
    <g transform={`translate(100 66) scale(${z}) rotate(${wave(t, 6) * 3})`}><path d="M8 -44L-24 6H-2L-10 44L26 -10H4Z" fill="var(--lime)" {...line} /></g>
    {[0, 1, 2, 3].map((i) => { const p = (t * 2 + i / 4) % 1, a = i * 1.7 + 0.4; return <circle key={i} cx={100 + Math.cos(a) * (30 + p * 52)} cy={66 + Math.sin(a) * (24 + p * 32)} r={5 * (1 - p)} fill="var(--berry)" />; })}
  </>; },
  subject: (t) => <>
    <g transform={`translate(100 66) rotate(${wave(t, 8) * 3})`}><path d="M-34 -40L-46 -28M34 -40L46 -28M-28 38L-36 50M28 38L36 50" {...line} /><circle r="44" fill="var(--white)" {...line} />
      {Array.from({ length: 12 }, (_, i) => <line key={i} y1="-37" y2={i % 3 ? -33 : -29} transform={`rotate(${i * 30})`} {...line} strokeWidth="3" />)}
      <path d="M0 0V-20" transform={`rotate(${t * 360})`} {...line} strokeWidth="6" /><path d="M0 0V-30" transform={`rotate(${t * 360 * 6})`} stroke="var(--berry)" strokeWidth="5" strokeLinecap="round" /><circle r="4.5" fill={INK} /></g>
    {[0, 1, 2].map((i) => { const p = (t * 3 + i / 3) % 1; return <line key={i} x1={24 - p * 14} x2={42 - p * 14} y1={44 + i * 22} y2={44 + i * 22} {...line} opacity={1 - p} />; })}
  </>,
  plans: (t) => <>
    <g transform={`rotate(${wave(t) * 1.5} 100 66)`}><rect x="56" y="10" width="88" height="110" rx="10" fill="var(--white)" {...line} /><rect x="82" y="3" width="36" height="14" rx="6" fill="var(--orange)" {...line} />
      {[0, 1, 2].map((i) => { const d = step(t, 0.12 + i * 0.2, 0.22 + i * 0.2) - step(t, 0.92, 0.98), y = 42 + i * 28; return <g key={i}><rect x="68" y={y - 9} width="18" height="18" rx="5" fill={d > 0.5 ? 'var(--teal)' : 'var(--white)'} {...line} strokeWidth="3" /><path d={`M72 ${y}l4 5l8 -11`} fill="none" stroke="var(--white)" strokeWidth="3.5" strokeLinecap="round" pathLength="1" strokeDasharray="1" strokeDashoffset={1 - d} /><line x1="96" x2={i === 1 ? 122 : 132} y1={y} y2={y} {...line} /></g>; })}</g>
  </>,
  music: (t) => { const beat = Math.pow(Math.abs(wave(t, 4)), 3); return <>
    <g transform={`translate(74 118) scale(${1 + beat * 0.05} ${1 - beat * 0.04})`}><rect x="-32" y="-104" width="64" height="104" rx="12" fill="var(--blue)" {...line} /><circle cy="-78" r={9 + beat * 2} fill="var(--lime)" {...line} /><circle cy="-36" r={20 + beat * 4} fill="var(--white)" {...line} /><circle cy="-36" r={8 + beat * 3} fill="var(--berry)" /></g>
    {[0, 1, 2].map((i) => { const p = (t * 2 + i / 3) % 1; return <g key={i} transform={`translate(${122 + i * 20 + wave(p) * 6} ${104 - p * 84}) rotate(${wave(p, 1) * 14})`} opacity={Math.sin(Math.PI * p)}><circle r="7" fill={['var(--berry)', 'var(--teal)', 'var(--orange)'][i]} {...line} strokeWidth="3" /><path d="M6 0V-24L18 -19" fill="none" {...line} strokeWidth="3.5" /></g>; })}
  </>; },
  party: (t) => <>
    <path d="M6 14Q100 50 194 14" fill="none" {...line} strokeWidth="3" />{[0, 1, 2, 3, 4].map((i) => { const x = 28 + i * 36, y = 14 + 18 * (1 - ((x - 100) / 94) ** 2); return <path key={i} transform={`translate(${x} ${y}) rotate(${wave(t, 2, i / 5) * 12})`} d="M-10 0H10L0 18Z" fill={['var(--berry)', 'var(--lime)', 'var(--blue)', 'var(--orange)', 'var(--teal)'][i]} {...line} strokeWidth="3" />; })}
    {[0, 1, 2].map((i) => { const x = 60 + i * 40, y = 74 + wave(t, 1, i / 3) * 7 + (i === 1 ? -8 : 0); return <g key={i}><path d={`M${x} ${y + 22}Q${x + wave(t, 2, i / 3) * 8} ${y + 36} 100 128`} fill="none" {...line} strokeWidth="2.5" /><ellipse cx={x} cy={y} rx="17" ry="21" fill={['var(--orange)', 'var(--berry)', 'var(--lime)'][i]} {...line} /></g>; })}
  </>,
  coaster: (t) => { const y = (x) => 78 - 38 * Math.sin((x / 200) * Math.PI * 2 - 0.6), slope = (x) => Math.atan2(y(x + 1) - y(x - 1), 2) * 57.3, head = -20 + t * 300; return <>
    {[20, 60, 100, 140, 180].map((x) => <line key={x} x1={x} x2={x} y1={y(x)} y2="128" {...line} strokeWidth="3" />)}
    <path d={`M${Array.from({ length: 51 }, (_, i) => `${i * 4} ${y(i * 4).toFixed(1)}`).join('L')}`} fill="none" stroke="var(--teal)" strokeWidth="7" strokeLinecap="round" />
    {[0, 1, 2].map((i) => { const x = head - i * 27; return <g key={i} transform={`translate(${x} ${y(x)}) rotate(${slope(x)})`}><path d="M-6 -18L-12 -30M6 -18L12 -30" {...line} strokeWidth="3" /><circle cy="-20" r="7" fill="var(--orange)" {...line} strokeWidth="3" /><rect x="-12" y="-16" width="24" height="13" rx="4" fill={['var(--berry)', 'var(--blue)', 'var(--lime)'][i]} {...line} strokeWidth="3" /></g>; })}
  </>; },
  lunch: (t) => { const near = step(t, 0.25, 0.42) - step(t, 0.85, 0.97); return <>
    <Face x={34} y={62} r={17} fill="var(--orange)" smile={near * 1.4 - 0.4} /><Face x={128 - near * 48} y={62 - Math.abs(wave(near, 1.5)) * 8} r={17} fill="var(--lime)" /><Face x={168 - near * 44} y={62 - Math.abs(wave(near, 1, 0.1)) * 8} r={17} fill="var(--blue)" />
    <Heart x={58} y={26 - near * 6} s={near} /><rect x="10" y="84" width="180" height="12" rx="6" fill="var(--white)" {...line} /><path d="M34 96V124M166 96V124" {...line} />
  </>; },
  kind: (t) => { const ring = t < 0.45 ? wave(t, 14) * 7 : 0, open = step(t, 0.48, 0.58) - step(t, 0.93, 0.99); return <>
    <g transform={`translate(82 68) rotate(${ring})`}><rect x="-28" y="-52" width="56" height="104" rx="12" fill="var(--teal)" {...line} /><rect x="-20" y="-40" width="40" height="72" rx="4" fill="var(--white)" /><circle cy="42" r="4" fill="var(--white)" /><Face x={0} y={-6} r={13} fill="var(--orange)" smile={open * 1.4 - 0.5} /></g>
    {[0, 1].map((i) => <path key={i} d={`M${120 + i * 11} 40q8 14 0 28`} fill="none" {...line} opacity={t < 0.45 ? 0.3 + 0.7 * Math.abs(wave(t, 7, i * 0.2)) : 0} />)}
    {[0, 1, 2].map((i) => { const p = (t * 2 + i / 3) % 1; return <Heart key={i} x={130 + i * 16 + wave(p) * 5} y={100 - p * 76} s={open * (0.7 + i * 0.2)} o={Math.sin(Math.PI * p)} />; })}
  </>; },
  homework: (t) => { const day = Math.floor(t * 4) % 4, p = (t * 4) % 1, flip = step(p, 0.65, 1); return <>
    <rect x="52" y="26" width="96" height="94" rx="10" fill="var(--white)" {...line} /><text x="100" y="98" textAnchor="middle" fontFamily="var(--display)" fontSize="34" fill={INK}>{['Tue', 'Wed', 'Thu', 'Fri'][day]}</text>
    <g transform={`translate(0 50) scale(1 ${1 - flip * 1.0}) translate(0 -50)`} opacity={flip > 0.97 ? 0 : 1}><path d="M54 50H146V108Q146 118 136 118H64Q54 118 54 108Z" fill="var(--white)" {...line} strokeWidth="3" /><text x="100" y="98" textAnchor="middle" fontFamily="var(--display)" fontSize="34" fill={INK}>{['Mon', 'Tue', 'Wed', 'Thu'][day]}</text></g>
    <path d="M52 50V36Q52 26 62 26H138Q148 26 148 36V50Z" fill="var(--berry)" {...line} /><path d="M76 16V34M124 16V34" {...line} strokeWidth="6" />
    <g transform={`translate(${162 + wave(t, 4) * 5} ${92 + wave(t, 8) * 4}) rotate(24)`}><path d="M-7 -44H7V10L0 24L-7 10Z" fill="var(--lime)" {...line} strokeWidth="3" /><path d="M-7 -36H7" {...line} strokeWidth="3" /></g>
  </>; },
};

export function Doodle({ id }) {
  const f = useCurrentFrame(), { width, height } = useVideoConfig();
  return <svg width={width} height={height} viewBox="0 0 200 132" style={{ position: 'absolute', overflow: 'visible' }} aria-hidden="true">{SCENES[id]((f % DOODLE_FRAMES) / DOODLE_FRAMES)}</svg>;
}
export const hasDoodle = (id) => id in SCENES;
