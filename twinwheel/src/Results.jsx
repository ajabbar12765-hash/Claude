import React, { useEffect, useMemo, useRef, useState } from 'react';
import { QUESTIONS, answerText, traitOf } from '../lib/questions.js';
import Stage from './Stage.jsx';
import { TraitSpin, SPIN_FRAMES } from './scenes/Traits.jsx';
import { AVERAGE_FRAMES, AverageSpin, PAIR_FRAMES, Pair, PARADE_FRAMES, Parade, Score, SCORE_FRAMES } from './scenes/Page.jsx';
import Spinnable from './Spinnable.jsx';
import { Swap, SWAP_FRAMES } from './scenes/Swap.jsx';
import { GROUPS, Swatch, Wheel } from './wheel.jsx';
import { averageLine, averageStudent, nickname, overview, sliders } from './overview.js';
import { inCommon } from '../lib/match.js';
import { average, choiceVerdict, scaleVerdict, uniqueRank } from './facts.js';

const NONE = {};

function SwapShow({ me, swap, onDone }) {
  const [ready, setReady] = useState(false), btn = useRef(null);
  const props = useMemo(() => ({ me, ...swap, from: 'var(--mist)', to: 'var(--lime)' }), [swap]); // eslint-disable-line
  useEffect(() => { if (ready) btn.current?.focus({ preventScroll: true }); }, [ready]);
  return (
    <main className="reveal">
      <h1 className="sr">Your twin changed</h1>
      <Stage scene={Swap} frames={SWAP_FRAMES} idle={3600} props={props} onEnd={() => setReady(true)} className="fill" />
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

function TwinCard({ me, twin, title, note }) {
  const same = QUESTIONS.map((_, i) => i).filter((i) => twin.answers[i] === me.answers[i]);
  const pair = useMemo(() => ({ me: me.answers, twin: twin.answers }), [twin.id]); // eslint-disable-line
  return <>
    <Stage key={twin.id} scene={Pair} frames={PAIR_FRAMES} idle={3600} props={pair} inView className="pair" />
    <div>
      <h2 className="big">{title}</h2>
      <p className="common"><b>{twin.common}</b> of {QUESTIONS.length} questions in common</p>
      <p className="lede">{note}</p>
      {same.length > 0 && <ul className="same">{same.map((i) => <li key={i}><Swatch option={me.answers[i]} size={24} />{traitOf(i, me.answers[i])}</li>)}</ul>}
      <p className="small">A better match can take over anytime.</p>
    </div>
    <details className="compare">
      <summary>Compare all {QUESTIONS.length} answers</summary>
      <ol>{[...same, ...QUESTIONS.map((_, i) => i).filter((i) => !same.includes(i))].map((i) => (
        <li key={i}>
          <h3>{QUESTIONS[i].ask}</h3>
          {twin.answers[i] === me.answers[i]
            ? <p><b>Both</b><Swatch option={me.answers[i]} size={22} />{answerText(i, me.answers[i])}</p>
            : <><p><b>You</b><Swatch option={me.answers[i]} size={22} />{answerText(i, me.answers[i])}</p><p><b>{twin.name}</b><Swatch option={twin.answers[i]} size={22} />{answerText(i, twin.answers[i])}</p></>}
        </li>))}</ol>
    </details>
  </>;
}

function classRow(q, room, i) {
  const c = room.counts[i], top = c.indexOf(Math.max(...c));
  if (room.count < 2) return 'Just you so far';
  const ties = c.filter((n) => n === c[top]).length;
  if (q.type === 'scale') return `${average(c).toFixed(1)} out of 5 on average`;
  return ties > 1 ? `Tie between ${ties} answers` : <><Swatch option={top} size={22} />{q.options[top].label}</>;
}

export default function Results({ data, swap, onSwapDone, onReplay, onNewPerson, onLeave }) {
  const { me, twin, unique, counts, count, room } = data, both = !!twin && twin.id === room.twin?.id;
  const spin = useMemo(() => ({ answers: me.answers }), [me.id]); // eslint-disable-line
  const avg = averageStudent(room), avgKey = avg.answers.join('');
  const avgProps = useMemo(() => ({ answers: avg.answers }), [avgKey]); // eslint-disable-line
  const score = useMemo(() => ({ score: unique?.score ?? 0 }), [unique?.score]);
  if (swap) return <SwapShow key={swap.slot + swap.twin.id} me={me} swap={swap} onDone={onSwapDone} />;

  return (
    <main className="results">
      <section className="r-traits">
        <div className="r-traits-copy">
          <p className="who">{me.name}, {me.room}</p>
          <h1 className="mega">{nickname(me.answers)}</h1>
          <dl className="traits">
            {GROUPS.map((g) => (
              <div key={g}><dt>{g}</dt><dd>{QUESTIONS.map((q, i) => (q.group === g ? <span key={i}><Swatch option={me.answers[i]} size={20} />{traitOf(i, me.answers[i])}</span> : null))}</dd></div>
            ))}
          </dl>
        </div>
        <div className="r-wheel">
          <Spinnable className="r-spin"><Stage scene={TraitSpin} frames={SPIN_FRAMES} props={spin} className="full" /></Spinnable>
          <p className="hint">Give it a spin</p>
        </div>
      </section>

      <section className="r-about">
        <div>
          <h2 className="big">Your personality</h2>
          {overview(me.answers).map((t) => <p key={t} className="lede">{t}</p>)}
          <p className="small">Each score is out of 100 and comes from two of your answers. It’s for fun, not a real personality test.</p>
        </div>
        <div className="sliders">
          {sliders(me.answers, room, counts).map((s) => (
            <div key={s.name}>
              <h3>{s.name}</h3>
              <div className="track" aria-hidden="true">
                {room.count > 1 && <i style={{ left: `${s.room}%` }} />}
                <span style={{ left: `${s.you}%` }}><Wheel answers={me.answers} size={34} /></span>
              </div>
              <p>You {s.you}{room.count > 1 && `, ${room.name} ${s.room}`}{count > 1 && `, grade ${s.grade}`}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="r-twin">
        {twin ? <>
          <TwinCard me={me} twin={twin} title={`Your twin is ${twin.name}`} note={both ? `They’re in ${twin.room} with you, so they’re your class twin too.` : `They’re in ${twin.room}.`} />
        </> : (
          <div><h2 className="big">You’re the first one here</h2><p className="lede">Send the link to your grade. Your twin shows up on this page as soon as someone else finishes.</p></div>
        )}
      </section>

      {twin && !both && <section className="r-twin r-class">
        {room.twin
          ? <TwinCard me={me} twin={room.twin} title={`Your ${room.name} twin is ${room.twin.name}`} note="The best match in your class." />
          : <div><h2 className="big">You’re the first from {room.name}</h2><p className="lede">Your class twin shows up here as soon as another classmate finishes.</p></div>}
      </section>}

      {unique && <section className="r-unique">
        <Stage key={unique.score} scene={Score} frames={SCORE_FRAMES} props={score} inView className="score" />
        <div>
          <h2 className="big">Your uniqueness score</h2>
          <p className="lede">On an average question, {unique.score}% of the grade picked something different from you. {uniqueRank(unique.moreThan)}</p>
        </div>
      </section>}

      {room.count > 1 && <section className="r-average">
        <Stage key={avgKey} scene={AverageSpin} frames={AVERAGE_FRAMES} idle={3600} props={avgProps} inView className="avg-stage" />
        <div>
          <h2 className="big">The average {room.name} student</h2>
          <p className="nick">{avg.title}</p>
          <ul className="same">{averageLine(avg.answers).map((t) => <li key={t}>{t}</li>)}</ul>
          <p className="lede">You match on {inCommon(me.answers, avg.answers)} of {QUESTIONS.length} answers. Made from the top or average answer to each question, from {room.count} people.</p>
        </div>
      </section>}

      {unique && <section className="r-facts">
        <h2 className="big">You, {room.name} and the grade</h2>
        <p className="lede">{count} people have answered so far, {room.count} from {room.name}.</p>
        <ol>
          {QUESTIONS.map((q, i) => {
            const c = counts[i], a = me.answers[i], top = c.indexOf(Math.max(...c));
            return (
              <li key={q.id}>
                <h3>{q.ask}</h3>
                <p><b>You</b><Swatch option={a} size={22} />{answerText(i, a)}</p>
                <p><b>Grade</b>{q.type === 'scale' ? `${average(c).toFixed(1)} out of 5 on average` : <><Swatch option={top} size={22} />{q.options[top].label}</>}</p>
                <p><b>{room.name}</b>{classRow(q, room, i)}</p>
                <p className="verdict">{q.type === 'scale' ? scaleVerdict(q, c, a) : choiceVerdict(q, c, a)}</p>
              </li>
            );
          })}
        </ol>
      </section>}

      <Stage scene={Parade} frames={PARADE_FRAMES} props={NONE} loop className="parade" />
      <footer className="r-foot">
        <button className="btn" onClick={onReplay}>Watch it again</button>
        <button className="link" onClick={onNewPerson}>Someone else’s turn on this device</button>
        <Remove onLeave={onLeave} />
      </footer>
    </main>
  );
}
