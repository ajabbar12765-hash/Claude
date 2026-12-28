import React, { useMemo, useRef, useState } from 'react';
import { QUESTIONS, answerText, traitOf } from '../lib/questions.js';
import Stage, { reducedMotion } from './Stage.jsx';
import Spinnable from './Spinnable.jsx';
import { TraitSpin, SPIN_FRAMES } from './scenes/Traits.jsx';
import { Depth, DEPTH_FRAMES } from './scenes/Depth.jsx';
import { GROUPS, restAngle, Swatch, TRAIT_ORDER } from './wheel.jsx';
import { DEEP } from './deep.js';
import { nickname } from './overview.js';

const picked = (n, all, place) => (n === 1 ? `Nobody else in ${place} picked this.` : `${n - 1} ${n === 2 ? 'other person' : 'others'} in ${place} picked this too (${Math.round((n / all) * 100)}%).`);

// The trait wheel on the results page. Tap a blade and it turns to face you and tells you more.
export default function DeepWheel({ data }) {
  const { me, twin, counts, count, room } = data;
  const [open, setOpen] = useState(null), panel = useRef(null), wheel = useRef(null); // position on the wheel, 0 to 11
  const spin = useMemo(() => ({ answers: me.answers, open }), [me.id, open]); // eslint-disable-line
  const i = open === null ? null : TRAIT_ORDER[open], a = i === null ? null : me.answers[i], q = QUESTIONS[i];
  const depth = useMemo(() => (i === null ? null : { counts: counts[i], mine: a, twin: twin ? twin.answers[i] : null }), [i, counts]); // eslint-disable-line
  const go = (n, focus) => {
    setOpen(n === null ? null : (n + 12) % 12);
    // On a phone, bring the wheel to the top so the words below it are on screen too.
    if (n !== null && open === null && matchMedia('(max-width: 899px)').matches) requestAnimationFrame(() => wheel.current?.scrollIntoView({ block: 'start', behavior: reducedMotion() ? 'auto' : 'smooth' }));
    if (focus) requestAnimationFrame(() => panel.current?.focus({ preventScroll: true }));
  };
  return (
    <section className="r-traits" data-open={open !== null || undefined}>
      <div className="r-who">
        <p className="who">{me.name}, {me.room}</p>
        <h1 className="mega">{nickname(me.answers)}</h1>
      </div>
      <div className="r-wheel" ref={wheel}>
        <Spinnable className="r-spin" rest={open === null ? 0 : restAngle(open)} onTap={(el) => { const b = el?.closest('[data-blade]'); if (!b) return false; const n = Number(b.dataset.blade); go(n === open ? null : n); return true; }}>
          <Stage scene={TraitSpin} frames={SPIN_FRAMES} props={spin} className="full" />
        </Spinnable>
        {open === null && <p className="hint">Tap a blade to go deeper, or spin it</p>}
      </div>
      <div className="r-deep" ref={panel} tabIndex={-1} aria-live="polite">
        {open === null ? (
          <dl className="traits">
            {GROUPS.map((g) => (
              <div key={g}><dt>{g}</dt><dd>{TRAIT_ORDER.map((k, n) => (QUESTIONS[k].group === g ? <button key={k} className="chip" onClick={() => go(n, true)}><Swatch option={me.answers[k]} size={20} />{traitOf(k, me.answers[k])}</button> : null))}</dd></div>
            ))}
          </dl>
        ) : (
          <div key={i} className="deep">
            <h2 className="big">{traitOf(i, a)}</h2>
            <p className="lede">{DEEP[q.id][a]}</p>
            <p className="deep-q">{q.ask} <b>{q.type === 'scale' ? `You said ${answerText(i, a)}.` : `You said “${answerText(i, a)}”.`}</b></p>
            {count > 1 && <>
              <Stage scene={Depth} frames={DEPTH_FRAMES} idle={3600} props={depth} className="depth" />
              <p>{picked(counts[i][a], count, 'the grade')} {room.count > 1 && picked(room.counts[i][a], room.count, room.name)}</p>
              {twin && <p>{twin.answers[i] === a ? `Your twin ${twin.name} is the same.` : `Your twin ${twin.name} went for ${q.type === 'scale' ? answerText(i, twin.answers[i]) : `“${answerText(i, twin.answers[i])}”`}.`}</p>}
            </>}
          </div>
        )}
        {open !== null && <div className="deep-nav"><button className="btn" onClick={() => go(open + 1)}>Next blade</button><button className="link" onClick={() => go(open - 1)}>Back one</button><button className="link" onClick={() => go(null)}>Whole wheel</button></div>}
      </div>
    </section>
  );
}
