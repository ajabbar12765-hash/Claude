import React, { useEffect, useMemo, useRef, useState } from 'react';
import { QUESTIONS } from '../lib/questions.js';
import Stage from './Stage.jsx';
import { Fact, FACT_FRAMES } from './scenes/Fact.jsx';
import { Unique, UNIQUE_FRAMES } from './scenes/Unique.jsx';
import { Twin, TWIN_FRAMES } from './scenes/Twin.jsx';
import { ClassAverage, CLASS_FRAMES, Overview, OVERVIEW_FRAMES } from './scenes/Overview.jsx';
import { Traits, TRAITS_FRAMES } from './scenes/Traits.jsx';

// Never a colour that the chart on top also uses.
const FACT_BG = ['mist', 'white', 'orange', 'mist', 'orange', 'white', 'orange', 'mist', 'white', 'orange', 'white', 'mist'].map((c) => `var(--${c})`);

export default function Reveal({ data, onTwin, onDone }) {
  // Numbers stay as they were when the show started, so nothing jumps mid-reveal.
  const d = useRef(data).current;
  const scenes = useMemo(() => {
    const list = [], both = !!d.twin && d.twin.id === d.room.twin?.id;
    if (d.unique) {
      QUESTIONS.forEach((_, i) => list.push({ kind: 'fact', scene: Fact, frames: FACT_FRAMES, bg: FACT_BG[i], props: { index: i, counts: d.counts[i], room: d.room, answers: d.me.answers }, next: i === 11 ? 'My uniqueness score' : 'Next fact' }));
      list.push({ kind: 'unique', scene: Unique, frames: UNIQUE_FRAMES, bg: 'var(--blue)', props: d.unique, next: 'Find my twin' });
      list.push({ kind: 'twin', scene: Twin, frames: TWIN_FRAMES, bg: 'var(--lime)', props: { me: d.me, twin: d.twin, count: d.count, both }, next: d.room.twin && !both ? 'Find my class twin' : 'Show my wheel' });
      if (d.room.twin && !both) list.push({ kind: 'classTwin', scene: Twin, frames: TWIN_FRAMES, bg: 'var(--mist)', props: { me: d.me, twin: d.room.twin, count: d.room.count, room: d.room.name }, next: 'Show my wheel' });
    }
    list.push({ kind: 'traits', scene: Traits, frames: TRAITS_FRAMES, bg: 'var(--orange)', props: { me: d.me }, next: 'My personality' });
    const hasClass = d.room.count > 1;
    list.push({ kind: 'overview', scene: Overview, frames: OVERVIEW_FRAMES, bg: 'var(--mist)', props: { me: d.me, room: d.room, counts: d.counts }, next: hasClass ? `Now all of ${d.room.name}` : 'See everything' });
    if (hasClass) list.push({ kind: 'class', scene: ClassAverage, frames: CLASS_FRAMES, bg: 'var(--lime)', props: { me: d.me, room: d.room }, next: 'See everything' });
    return list.map((s, i) => ({ ...s, props: { ...s.props, from: i ? list[i - 1].bg : 'var(--ink)', to: s.bg } }));
  }, [d]);

  const [n, setN] = useState(0), [ready, setReady] = useState(false), btn = useRef(null);
  const s = scenes[n], go = (k) => { setReady(false); setN(k); };
  useEffect(() => { if (ready) { btn.current?.focus({ preventScroll: true }); if (s.kind === 'twin') onTwin('twin', d.twin); if (s.kind === 'classTwin' || s.props.both) onTwin('classTwin', d.room.twin); } }, [ready]); // eslint-disable-line

  return (
    <main className="reveal" data-dark={s.kind === 'unique' || undefined}>
      <h1 className="sr">Your results</h1>
      <Stage key={n} scene={s.scene} frames={s.frames} idle={3600} props={s.props} onEnd={() => setReady(true)} className="fill" />
      <div className="reveal-top">
        <p>{s.kind === 'fact' ? `Fact ${n + 1} of ${QUESTIONS.length}` : ''}</p>
        {s.kind === 'fact' && n < 11 && <button className="link" onClick={() => go(12)}>Skip to my score</button>}
      </div>
      <div className="reveal-foot">{ready && <button ref={btn} className="btn" onClick={() => (n + 1 < scenes.length ? go(n + 1) : onDone())}>{s.next}</button>}</div>
    </main>
  );
}
