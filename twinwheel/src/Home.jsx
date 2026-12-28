import React, { useRef, useState } from 'react';
import { cleanName } from '../lib/names.js';
import { checkCode } from './api.js';
import Stage from './Stage.jsx';
import { Hero, HERO_FRAMES } from './scenes/Hero.jsx';

const NONE = {};
export default function Home({ onStart, initial, problem }) {
  const [first, setFirst] = useState(initial?.first || ''), [last, setLast] = useState(initial?.initial || ''), [code, setCode] = useState(initial?.code || '');
  const [error, setError] = useState(problem ? { field: 'code', text: problem } : null), [busy, setBusy] = useState(false);
  const f = useRef(null), l = useRef(null), c = useRef(null);
  const fail = (field, text) => { setError({ field, text }); ({ first: f, last: l, code: c })[field].current.focus(); };
  const submit = async (e) => {
    e.preventDefault();
    const r = cleanName(first, last);
    if (busy) return;
    if (r.error) return fail(/last name/.test(r.error) ? 'last' : 'first', r.error);
    if (!code.trim()) return fail('code', 'Type the class code.');
    setBusy(true);
    try { await checkCode(code); } catch (err) { setBusy(false); return fail('code', err.message); }
    onStart({ first: first.trim(), initial: last.trim(), code: code.trim(), name: r.name });
  };
  const bad = (which) => (error?.field === which || undefined);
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
            <label className="code">Class code
              <input ref={c} value={code} onChange={(e) => setCode(e.target.value)} maxLength={20} autoComplete="off" autoCapitalize="characters" spellCheck={false} aria-invalid={bad('code')} aria-describedby="err" />
            </label>
            <button className="btn" disabled={busy}>{busy ? 'Checking' : 'Start'}</button>
          </div>
          <p id="err" className="err" role="alert">{error?.text}</p>
        </form>
        <p className="small">If you’re someone’s twin, they’ll see your first name, initial and answers.</p>
      </div>
      <Stage scene={Hero} frames={HERO_FRAMES} props={NONE} loop className="home-stage" />
    </main>
  );
}
