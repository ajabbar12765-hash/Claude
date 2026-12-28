import React, { useEffect, useMemo, useRef, useState } from 'react';
import { QUESTIONS } from '../lib/questions.js';
import Stage, { reducedMotion } from './Stage.jsx';
import { Build, BUILD_FRAMES, Fly, FLY_FRAMES } from './scenes/Build.jsx';
import { Doodle, DOODLE_FRAMES } from './scenes/Doodles.jsx';
import { OPTIONS, Swatch } from './wheel.jsx';

export default function Quiz({ answers, onAnswer, onFinish, onHome }) {
  const firstEmpty = answers.indexOf(null);
  const [i, setI] = useState(firstEmpty === -1 ? QUESTIONS.length - 1 : firstEmpty);
  const [move, setMove] = useState({ n: 0, latest: null, from: i * -30, to: i * -30 });
  const [fly, setFly] = useState(null), wheel = useRef(null);
  const head = useRef(null), timer = useRef(null), locked = useRef(false);
  const q = QUESTIONS[i];

  useEffect(() => { head.current?.focus({ preventScroll: true }); window.scrollTo(0, 0); locked.current = false; }, [i]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const pick = (a, e) => {
    if (locked.current) return;
    locked.current = true;
    const final = answers.map((v, k) => (k === i ? a : v));
    onAnswer(i, a);
    const middle = (el) => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, size: Math.min(r.width, r.height) * 0.98 }; };
    const end = middle(wheel.current), start = middle(e.currentTarget.querySelector('.swatch') || e.currentTarget), flying = !reducedMotion();
    if (flying) setFly({ n: move.n + 1, props: { option: a, start, end, size: end.size } });
    setMove((m) => ({ n: m.n + 1, latest: i, fly: flying, from: m.to, to: -(i + 1) * 30 }));
    timer.current = setTimeout(() => (i + 1 < QUESTIONS.length ? setI(i + 1) : onFinish(final)), 900);
  };
  const back = () => {
    clearTimeout(timer.current); locked.current = false;
    if (i === 0) return onHome();
    setMove((m) => ({ n: m.n + 1, latest: null, from: m.to, to: -(i - 1) * 30 })); setI(i - 1);
  };
  const doodle = useMemo(() => ({ id: q.id }), [q.id]);
  const props = useMemo(() => ({ answers, latest: move.latest, from: move.from, to: move.to, fly: move.fly }), [answers, move]);

  return (
    <main className="quiz">
      <header className="bar">
        <button className="link" onClick={back}>Back</button>
        <p>Question {i + 1} of {QUESTIONS.length}</p>
      </header>
      <div ref={wheel} className="quiz-stage"><Stage key={`wheel-${move.n}`} scene={Build} frames={BUILD_FRAMES} props={props} className="full" /></div>
      {fly && <Stage key={`fly-${fly.n}`} scene={Fly} frames={FLY_FRAMES} props={fly.props} onEnd={() => setFly(null)} className="fly" />}
      <Stage key={`doodle-${i}`} scene={Doodle} frames={DOODLE_FRAMES} props={doodle} loop className="doodle" />
      <section className="ask" key={`q-${i}`}>
        <h1 ref={head} tabIndex={-1} className="title">{q.ask}</h1>
        {q.type === 'choice' ? (
          <div className="options">
            {q.options.map((o, a) => (
              <button key={a} className="option" aria-pressed={answers[i] === a} onClick={(e) => pick(a, e)} style={{ '--n': a, '--c': OPTIONS[a].fill, '--on': OPTIONS[a].on }}>
                <Swatch option={a} /><span>{o.label}</span>
              </button>
            ))}
          </div>
        ) : (
          <div className="scale">
            <div className="steps">
              {q.traits.map((_, a) => (
                <button key={a} className="step" aria-pressed={answers[i] === a} onClick={(e) => pick(a, e)} style={{ '--n': a, '--c': OPTIONS[a].fill, '--on': OPTIONS[a].on }}
                  aria-label={`${a + 1} out of 5${a === 0 ? `, ${q.low}` : a === 4 ? `, ${q.high}` : ''}`}>{a + 1}</button>
              ))}
            </div>
            <div className="ends" aria-hidden="true"><span>{q.low}</span><span>{q.high}</span></div>
          </div>
        )}
      </section>
    </main>
  );
}
