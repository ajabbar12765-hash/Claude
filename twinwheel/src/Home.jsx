import React, { useRef, useState } from 'react';
import { cleanName } from '../lib/names.js';
import Stage from './Stage.jsx';
import { Hero, HERO_FRAMES } from './scenes/Hero.jsx';

const NONE = {};
export default function Home({ onStart, initial }) {
  const [first, setFirst] = useState(initial?.first || ''), [last, setLast] = useState(initial?.initial || ''), [error, setError] = useState('');
  const f = useRef(null), l = useRef(null);
  const submit = (e) => {
    e.preventDefault();
    const r = cleanName(first, last);
    if (r.error) { setError(r.error); (/last name/.test(r.error) ? l : f).current.focus(); return; }
    onStart({ first: first.trim(), initial: last.trim(), name: r.name });
  };
  const bad = (which) => (error && /last name/.test(error) === (which === 'last') ? true : undefined);
  return (
    <main className="home">
      <div className="home-copy">
        <p className="brand">Twinwheel</p>
        <h1 className="mega">Find your grade 7 twin</h1>
        <p className="lede">Answer 12 quick questions and meet the person who thinks most like you.</p>
        <form onSubmit={submit} noValidate>
          <div className="fields">
            <label>First name
              <input ref={f} value={first} onChange={(e) => setFirst(e.target.value)} maxLength={20} autoComplete="off" aria-invalid={bad('first')} aria-describedby="err" />
            </label>
            <label className="tiny">Last initial
              <input ref={l} value={last} onChange={(e) => setLast(e.target.value)} maxLength={1} autoComplete="off" aria-invalid={bad('last')} aria-describedby="err" />
            </label>
            <button className="btn">Start</button>
          </div>
          <p id="err" className="err" role="alert">{error}</p>
        </form>
        <p className="small">If you’re someone’s twin, they’ll see your first name, initial and answers.</p>
      </div>
      <Stage scene={Hero} frames={HERO_FRAMES} props={NONE} loop className="home-stage" />
    </main>
  );
}
