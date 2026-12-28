import React from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { Wheel } from '../wheel.jsx';
import { ease, pop } from './kit.jsx';

export const BUILD_FRAMES = 70;
// The quiz wheel: the newest blade springs out while the wheel clicks round one notch.
export function Build({ answers, latest, from, to }) {
  const f = useCurrentFrame(), { width: w, height: h } = useVideoConfig(), size = Math.min(w, h) * 0.98;
  return (
    <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>
      <Wheel answers={answers} size={size} rotate={ease(f, 0, 55, from, to)} blade={(i) => ({ scale: i === latest ? pop(f, 4) : 1, opacity: 1 })} />
    </div>
  );
}
