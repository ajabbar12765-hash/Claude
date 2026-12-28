import React, { useCallback, useEffect, useRef, useState } from 'react';
import { QUESTIONS } from '../lib/questions.js';
import * as api from './api.js';
import Home from './Home.jsx';
import Quiz from './Quiz.jsx';
import Reveal from './Reveal.jsx';
import Results from './Results.jsx';

const POLL_MS = 20000;
const blank = () => Array(QUESTIONS.length).fill(null);

export default function App() {
  const saved = useRef(api.load()).current;
  const [view, setView] = useState(saved.joined ? 'loading' : saved.answers ? 'quiz' : 'home');
  const [person, setPerson] = useState(saved.person || null);
  const [answers, setAnswers] = useState(saved.answers || blank());
  const [data, setData] = useState(null);
  const [swap, setSwap] = useState(null); // { old, twin } when a better twin turns up
  const [error, setError] = useState('');
  const key = useRef(saved.key || null);
  const twinSeen = useRef(saved.twin || null); // the twin this person has actually been shown
  const viewRef = useRef(view); viewRef.current = view;

  const reset = useCallback(() => {
    api.forget(); key.current = null; twinSeen.current = null;
    setPerson(null); setAnswers(blank()); setData(null); setSwap(null); setError(''); setView('home');
  }, []);

  const seen = (twin) => { twinSeen.current = twin; api.save({ twin }); };

  // Take new results. On the results page, a better twin plays the swap scene.
  const accept = useCallback((d, showing) => {
    setData(d);
    if (!showing) return;
    const old = twinSeen.current, twin = d.twin;
    if (!twin) return seen(null);
    if (twin.id !== old?.id && (!old || twin.common > old.common)) setSwap({ old, twin });
    else seen(twin);
  }, []);

  const refresh = useCallback(async (min) => {
    const d = await api.results(key.current, twinSeen.current?.id, min);
    accept(d, viewRef.current === 'results');
  }, [accept]);

  // Coming back later on the same device.
  const open = useCallback(async () => {
    setError(''); setView('loading');
    try {
      const d = await api.results(key.current, twinSeen.current?.id), done = api.load().revealed;
      setPerson({ name: d.me.name }); setView(done ? 'results' : 'reveal'); accept(d, done);
    } catch (e) { if (e.status === 404) reset(); else setError(e.message); }
  }, [accept, reset]);
  useEffect(() => { if (saved.joined) open(); }, []); // eslint-disable-line

  // Watch for new people while results are open.
  const count = data?.count;
  useEffect(() => {
    if (!data || (view !== 'results' && view !== 'reveal')) return;
    let last = count;
    const tick = async () => {
      if (document.hidden) return;
      try { const p = await api.pulse(); if (p.count !== last) { last = p.count; await refresh(p.count); } } catch { /* next tick will retry */ }
    };
    const t = setInterval(tick, POLL_MS);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', tick); };
  }, [view, count, !data, refresh]); // eslint-disable-line

  const start = (p) => { setError(''); setPerson(p); api.save({ person: p, answers }); setView('quiz'); };
  const answer = (i, a) => setAnswers((prev) => { const next = prev.map((v, k) => (k === i ? a : v)); api.save({ answers: next }); return next; });
  const finish = async (final) => {
    setError(''); setView('loading');
    if (!key.current) { key.current = api.newKey(); api.save({ key: key.current }); }
    try {
      const d = await api.join({ first: person.first, initial: person.initial, code: person.code, answers: final, key: key.current });
      api.save({ joined: true, answers: null, revealed: false, twin: null }); setData(d); setView('reveal');
    } catch (e) { setError(e.message); if (e.wrongCode) setView('home'); }
  };

  if (view === 'home') return <Home onStart={start} initial={person} problem={error} />;
  if (view === 'quiz') return <Quiz answers={answers} onAnswer={answer} onFinish={finish} onHome={() => setView('home')} />;
  if (view === 'loading') return (
    <main className="wait">
      <h1 className="title">{error ? 'That didn’t work' : 'Counting answers…'}</h1>
      {error && <><p role="alert">{error}</p><button className="btn" onClick={() => (api.load().joined ? open() : finish(answers))}>Try again</button></>}
    </main>
  );
  if (view === 'reveal') return <Reveal data={data} onTwin={seen} onDone={() => { api.save({ revealed: true }); setView('results'); if (data.twin) seen(data.twin); }} />;
  return (
    <Results data={data} swap={swap} onSwapDone={() => { seen(swap.twin); setSwap(null); }} onReplay={() => setView('reveal')}
      onNewPerson={reset} onLeave={async () => { await api.leave(key.current); reset(); }} />
  );
}
