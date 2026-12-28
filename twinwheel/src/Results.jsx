import React, { useEffect, useMemo, useRef, useState } from 'react';
import { QUESTIONS, answerText, traitOf } from '../lib/questions.js';
import Stage from './Stage.jsx';
import { TraitSpin, SPIN_FRAMES } from './scenes/Traits.jsx';
import { Swap, SWAP_FRAMES } from './scenes/Swap.jsx';
import { GROUPS, Swatch, Wheel } from './wheel.jsx';
import { average, choiceVerdict, nickname, scaleVerdict, uniqueRank } from './facts.js';

function SwapShow({ me, swap, onDone }) {
  const [ready, setReady] = useState(false), btn = useRef(null);
  const props = useMemo(() => ({ me, ...swap, from: 'var(--sky)', to: 'var(--yellow)' }), [swap]); // eslint-disable-line
  useEffect(() => { if (ready) btn.current?.focus({ preventScroll: true }); }, [ready]);
  return (
    <main className="reveal">
      <h1 className="sr">Your twin changed</h1>
      <Stage scene={Swap} frames={SWAP_FRAMES} props={props} onEnd={() => setReady(true)} className="fill" />
      <div className="reveal-foot">{ready && <button ref={btn} className="btn" onClick={onDone}>See everything</button>}</div>
    </main>
  );
}

function Remove({ onLeave }) {
  const [step, setStep] = useState('idle');
  if (step === 'idle') return <button className="link" onClick={() => setStep('sure')}>Delete my answers</button>;
  return (
    <span className="sure" role="alert">{step === 'failed' ? 'That didn’t work. Try again?' : 'Delete your name and answers for good?'}
      <button className="link" disabled={step === 'busy'} onClick={async () => { setStep('busy'); try { await onLeave(); } catch { setStep('failed'); } }}>Yes, delete</button>
      <button className="link" onClick={() => setStep('idle')}>Keep them</button>
    </span>
  );
}

export default function Results({ data, swap, onSwapDone, onReplay, onNewPerson, onLeave }) {
  const { me, twin, unique, counts, count } = data;
  const spin = useMemo(() => ({ answers: me.answers }), [me.id]); // eslint-disable-line
  if (swap) return <SwapShow key={swap.twin.id} me={me} swap={swap} onDone={onSwapDone} />;
  const same = QUESTIONS.map((_, i) => i).filter((i) => twin && twin.answers[i] === me.answers[i]);

  return (
    <main className="results">
      <section className="r-traits">
        <div className="r-traits-copy">
          <p className="who">{me.name}</p>
          <h1 className="mega">{nickname(me.answers)}</h1>
          <dl className="traits">
            {GROUPS.map((g) => (
              <div key={g}><dt>{g}</dt><dd>{QUESTIONS.map((q, i) => (q.group === g ? <span key={i}><Swatch option={me.answers[i]} size={20} />{traitOf(i, me.answers[i])}</span> : null))}</dd></div>
            ))}
          </dl>
        </div>
        <Stage scene={TraitSpin} frames={SPIN_FRAMES} props={spin} className="r-wheel" />
      </section>

      <section className="r-twin">
        {twin ? <>
          <div className="pair"><Wheel answers={me.answers} size="100%" /><Wheel answers={twin.answers} size="100%" /></div>
          <div>
            <h2 className="big">Your twin is {twin.name}</h2>
            <p className="lede">{twin.common} of {QUESTIONS.length} answers the same.</p>
            {same.length > 0 && <ul className="same">{same.map((i) => <li key={i}><Swatch option={me.answers[i]} size={24} />{traitOf(i, me.answers[i])}</li>)}</ul>}
            <p className="small">Leave this page open. If someone joins who matches you better, your twin changes here.</p>
          </div>
        </> : (
          <div><h2 className="big">You’re the first one here</h2><p className="lede">Send the link to your grade. Your twin shows up on this page as soon as someone else finishes.</p></div>
        )}
      </section>

      {unique && <section className="r-unique">
        <p className="score">{unique.score}</p>
        <div>
          <h2 className="big">Your uniqueness score</h2>
          <p className="lede">On an average question, {unique.score}% of the grade picked something different from you. {uniqueRank(unique.moreThan)}</p>
        </div>
      </section>}

      {unique && <section className="r-facts">
        <h2 className="big">You and the grade</h2>
        <p className="lede">{count} people have answered so far.</p>
        <ol>
          {QUESTIONS.map((q, i) => {
            const c = counts[i], a = me.answers[i], top = c.indexOf(Math.max(...c));
            return (
              <li key={q.id}>
                <h3>{q.ask}</h3>
                <p><b>You</b><Swatch option={a} size={22} />{answerText(i, a)}</p>
                <p><b>Grade</b>{q.type === 'scale' ? `${average(c).toFixed(1)} out of 5 on average` : <><Swatch option={top} size={22} />{q.options[top].label}</>}</p>
                <p className="verdict">{q.type === 'scale' ? scaleVerdict(q, c, a) : choiceVerdict(q, c, a)}</p>
              </li>
            );
          })}
        </ol>
      </section>}

      <footer className="r-foot">
        <button className="btn" onClick={onReplay}>Watch it again</button>
        <button className="link" onClick={onNewPerson}>Someone else’s turn on this device</button>
        <Remove onLeave={onLeave} />
      </footer>
    </main>
  );
}
