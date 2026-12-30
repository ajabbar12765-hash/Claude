import React, { useEffect, useMemo, useRef, useState } from 'react';
import { QUESTIONS, answerText, traitOf } from '../lib/questions.js';
import Stage from './Stage.jsx';
import { MyContact, Reach } from './Connect.jsx';
import { AVERAGE_FRAMES, AverageSpin, PAIR_FRAMES, Pair, PARADE_FRAMES, Parade, Score, SCORE_FRAMES } from './scenes/Page.jsx';
import DeepWheel from './DeepWheel.jsx';
import { because, mix } from './deep.js';
import { Recap, recapFrames } from './scenes/Recap.jsx';
import { averagesChanged } from './changes.js';
import { Swap, SWAP_FRAMES } from './scenes/Swap.jsx';
import { Swatch, Wheel } from './wheel.jsx';
import { averageLine, averageStudent, overview, sliders } from './overview.js';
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

function RecapShow({ recap, onDone }) {
  const [ready, setReady] = useState(false), btn = useRef(null);
  const props = useMemo(() => ({ items: recap.items, joined: recap.joined, whole: !!recap.whole, from: 'var(--mist)', to: 'var(--orange)' }), [recap]);
  useEffect(() => { if (ready) btn.current?.focus({ preventScroll: true }); }, [ready]);
  return (
    <main className="reveal">
      <h1 className="sr">What changed</h1>
      <Stage scene={Recap} frames={recapFrames(recap.items.length)} idle={3600} props={props} onEnd={() => setReady(true)} className="fill" />
      <div className="reveal-foot">{ready && <button ref={btn} className="btn" onClick={onDone}>See everything</button>}</div>
    </main>
  );
}

const Side = ({ kind, v }) => (kind === 'number' ? v : <>{v.option !== null && <Swatch option={v.option} size={20} />}{v.text}</>);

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
      <Reach person={twin} />
      {twin.close?.length > 0 && <div className="close">
        <h3 className="mix">Just as close</h3>
        <p>{twin.ties === 1 ? 'This person also has' : 'These people also have'} {twin.common} of {QUESTIONS.length} in common with you.</p>
        <ul>{twin.close.map((p) => <li key={p.id}><b>{p.name}, {p.room}</b> {p.same.map((i) => traitOf(i, me.answers[i])).join(', ')}</li>)}</ul>
        {twin.ties > twin.close.length && <p>And {twin.ties - twin.close.length} more.</p>}
      </div>}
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

export default function Results({ data, swap, recap, waiting, lastRecap, onRecap, onRecapDone, onContact, onSwapDone, onReplay, onNewPerson, onLeave }) {
  const { me, twin, unique, counts, count, room } = data, both = !!twin && twin.id === room.twin?.id;
  const avg = averageStudent(room), avgKey = avg.answers.join('');
  const avgProps = useMemo(() => ({ answers: avg.answers }), [avgKey]); // eslint-disable-line
  const score = useMemo(() => ({ score: unique?.score ?? 0 }), [unique?.score]);
  if (swap) return <SwapShow key={swap.slot + swap.twin.id} me={me} swap={swap} onDone={onSwapDone} />;
  if (recap) return <RecapShow recap={recap} onDone={onRecapDone} />;

  return (
    <main className="results">
      <div className="news-live" role="status">{waiting && <div className="news"><span>{averagesChanged(waiting.items.length)}</span><button className="btn" onClick={onRecap}>Watch the recap</button></div>}</div>
      <DeepWheel key={me.id} data={data} />

      <section className="r-about">
        <div>
          <h2 className="big">Your personality</h2>
          {overview(me.answers).map((t) => <p key={t} className="lede">{t}</p>)}
          <h3 className="mix">Your mix</h3>
          <p className="lede">{mix(me.answers)}</p>
          <p className="small">Each score is out of 100 and comes from two of your answers. It’s for fun, not a real personality test.</p>
        </div>
        <div className="sliders">
          {sliders(me.answers, room, counts).map((s, k) => (
            <div key={s.name}>
              <h3>{s.name}</h3>
              <div className="track" aria-hidden="true">
                {room.count > 1 && <i style={{ left: `${s.room}%` }} />}
                <span style={{ left: `${s.you}%` }}><Wheel answers={me.answers} size={34} /></span>
              </div>
              <p>You {s.you}{room.count > 1 && `, ${room.name} ${s.room}`}{count > 1 && `, grade ${s.grade}`}</p>
              <p className="small">Because of: {because(me.answers)[k].join(' and ')}</p>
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

      <MyContact contact={me.contact} onContact={onContact} />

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
        {lastRecap && <details className="compare">
          <summary>What changed since {lastRecap.whole ? 'you joined' : 'last time'} ({lastRecap.items.length})</summary>
          <ol>{lastRecap.items.map((c) => (
            <li key={c.id}><h3>{c.name}, {c.group === 'Grade' ? 'grade' : c.group}</h3><p><b>Before</b><Side kind={c.kind} v={c.from} /></p><p><b>Now</b><Side kind={c.kind} v={c.to} />{c.unit && ` ${c.unit}`}</p></li>
          ))}</ol>
        </details>}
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
        <button className="btn" onClick={onRecap}>Watch the recap</button>
        <button className="btn" onClick={onReplay}>Replay my reveal</button>
        <button className="link" onClick={onNewPerson}>Someone else’s turn on this device</button>
        <Remove onLeave={onLeave} />
      </footer>
    </main>
  );
}
