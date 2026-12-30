import React, { useCallback, useEffect, useRef, useState } from 'react';
import { QUESTIONS } from '../lib/questions.js';
import * as api from './api.js';
import { changes, snapshot } from './changes.js';
import Stage from './Stage.jsx';
import { Waiting, WAIT_FRAMES } from './scenes/Page.jsx';
import Home from './Home.jsx';
import Quiz from './Quiz.jsx';
import Reveal from './Reveal.jsx';
import Results from './Results.jsx';

const POLL_MS = 20000;
const NONE = {};
const blank = () => Array(QUESTIONS.length).fill(null);

export default function App() {
  const saved = useRef(api.load()).current;
  const [view, setView] = useState(saved.joined ? 'loading' : saved.answers ? 'quiz' : 'home');
  const [person, setPerson] = useState(saved.person || null);
  const [answers, setAnswers] = useState(saved.answers || blank());
  const [data, setData] = useState(null);
  const [swaps, setSwaps] = useState([]); // better twins waiting to be shown: { slot, old, twin }
  const [avgSeen, setAvgSeen] = useState(saved.averages || null); // the averages this person last saw
  const [recap, setRecap] = useState(null); // a recap being played: { items, joined, upTo }
  const [lastRecap, setLastRecap] = useState(null);
  const [error, setError] = useState('');
  const key = useRef(saved.key || null);
  const twinSeen = useRef({ twin: saved.twin || null, classTwin: saved.classTwin || null }); // twins this person has actually been shown
  const dataRef = useRef(data); dataRef.current = data;
  const viewRef = useRef(view); viewRef.current = view;

  const reset = useCallback(() => {
    api.forget(); key.current = null; twinSeen.current = { twin: null, classTwin: null };
    setPerson(null); setAnswers(blank()); setData(null); setSwaps([]); setAvgSeen(null); setRecap(null); setLastRecap(null); setError(''); setView('home');
  }, []);

  const seen = (slot, twin) => { twinSeen.current[slot] = twin; api.save({ [slot]: twin && { ...twin, contact: undefined, close: undefined } }); }; // contacts and other people's names are never kept on the device

  const sawAverages = useCallback((snap) => { setAvgSeen(snap); api.save({ averages: snap, firstAverages: api.load().firstAverages || api.load().averages || snap }); }, []);
  const recapOf = (before, d) => { const items = changes(before, d); return items.length ? { items, joined: d.count - before.count, upTo: snapshot(d) } : null; };

  // Take new results. On the results page, a better twin plays the swap scene.
  const accept = useCallback((d, showing) => {
    setData(d);
    if (!showing) return;
    const next = [];
    for (const [slot, twin] of [['twin', d.twin], ['classTwin', d.room.twin]]) {
      const old = twinSeen.current[slot];
      if (twin && twin.id !== old?.id && (!old || twin.common > old.common)) next.push({ slot, old, twin });
      else seen(slot, twin);
    }
    // One newcomer can be both: show them once, and just update the class twin.
    if (next.length === 2 && next[0].twin.id === next[1].twin.id) seen('classTwin', next.pop().twin);
    setSwaps(next);
  }, []);

  const refresh = useCallback(async (min) => {
    const d = await api.results(key.current, twinSeen.current.twin?.id, twinSeen.current.classTwin?.id, min);
    accept(d, viewRef.current === 'results');
  }, [accept]);

  // Coming back later on the same device.
  const open = useCallback(async () => {
    setError(''); setView('loading');
    try {
      const d = await api.results(key.current, twinSeen.current.twin?.id, twinSeen.current.classTwin?.id), done = api.load().revealed;
      setPerson({ name: d.me.name }); setView(done ? 'results' : 'reveal'); accept(d, done);
      // Anything that moved while you were away plays straight away.
      if (done) { const before = api.load().averages; if (before) setRecap(recapOf(before, d)); else sawAverages(snapshot(d)); }
    } catch (e) { if (e.status === 404) reset(); else setError(e.message); }
  }, [accept, reset]);
  useEffect(() => { if (saved.joined) open(); }, []); // eslint-disable-line

  // Watch for new people while results are open.
  useEffect(() => {
    if (!data || (view !== 'results' && view !== 'reveal')) return;
    const tick = async () => {
      if (document.hidden) return;
      try { const p = await api.pulse(); const d = dataRef.current; if (p.count !== d.all || p.stamp !== d.stamp) await refresh(p.count); } catch { /* next tick will retry */ }
    };
    const t = setInterval(tick, POLL_MS);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', tick); };
  }, [view, !data, refresh]); // eslint-disable-line

  const start = (p) => { setError(''); setPerson(p); api.save({ person: p, answers }); setView('quiz'); };
  const answer = (i, a) => setAnswers((prev) => { const next = prev.map((v, k) => (k === i ? a : v)); api.save({ answers: next }); return next; });
  const finish = async (final) => {
    setError(''); setView('loading');
    if (!key.current) { key.current = api.newKey(); api.save({ key: key.current }); }
    try {
      const d = await api.join({ first: person.first, initial: person.initial, room: person.room, contact: person.contact, code: person.code, answers: final, key: key.current });
      const { contact: _, ...kept } = person; // not left behind on a shared device
      api.save({ person: kept, joined: true, answers: null, revealed: false, twin: null, classTwin: null, averages: null, firstAverages: null }); setData(d); setView('reveal');
    } catch (e) { setError(e.message); if (e.wrongCode) setView('home'); }
  };

  const changeContact = async (change) => {
    accept(await api.contact(key.current, { ...change, twin: twinSeen.current.twin?.id, classTwin: twinSeen.current.classTwin?.id }), true);
  };

  if (view === 'home') return <Home onStart={start} initial={person} problem={error} />;
  if (view === 'quiz') return <Quiz answers={answers} onAnswer={answer} onFinish={finish} onHome={() => setView('home')} />;
  if (view === 'loading') return (
    <main className="wait">
      {!error && <Stage scene={Waiting} frames={WAIT_FRAMES} props={NONE} loop className="wait-stage" />}
      <h1 className="title">{error ? 'That didn’t work' : 'Counting answers…'}</h1>
      {error && <><p role="alert">{error}</p><button className="btn" onClick={() => (api.load().joined ? open() : finish(answers))}>Try again</button></>}
    </main>
  );
  if (view === 'reveal') return <Reveal data={data} onTwin={seen} onDone={() => { api.save({ revealed: true }); sawAverages(snapshot(data)); setView('results'); accept(data, true); }} />;
  const waiting = !recap && avgSeen ? recapOf(avgSeen, data) : null;
  // The button on the results page: what's new, or if nothing is, everything since you joined.
  const openRecap = () => {
    if (waiting) return setRecap(waiting);
    const first = api.load().firstAverages || avgSeen || snapshot(data);
    setRecap({ ...(recapOf(first, data) || { items: [], joined: data.count - first.count, upTo: snapshot(data) }), whole: true });
  };
  return (
    <Results data={data} recap={recap} waiting={waiting} lastRecap={lastRecap} onRecap={openRecap}
      onRecapDone={() => { sawAverages(recap.upTo); if (recap.items.length) setLastRecap(recap); setRecap(null); }} swap={swaps[0]} onSwapDone={() => { seen(swaps[0].slot, swaps[0].twin); setSwaps(swaps.slice(1)); }} onReplay={() => setView('reveal')}
      onNewPerson={reset} onContact={changeContact} onLeave={async () => { await api.leave(key.current); reset(); }} />
  );
}
