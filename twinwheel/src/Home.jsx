import React, { useRef, useState } from 'react';
import { cleanName } from '../lib/names.js';
import { cleanContact, CONTACT_LABEL } from '../lib/contact.js';
import { classesFor, gradeOf, GRADES } from '../lib/classes.js';
import { checkCode } from './api.js';
import Stage from './Stage.jsx';
import { Hero, HERO_FRAMES } from './scenes/Hero.jsx';

const NONE = {};
export default function Home({ onStart, initial, problem }) {
  const [first, setFirst] = useState(initial?.first || ''), [last, setLast] = useState(initial?.initial || ''), [room, setRoom] = useState(initial?.room || ''), [code, setCode] = useState(initial?.code || '');
  const [grade, setGrade] = useState(gradeOf(initial?.room)), [contact, setContact] = useState(initial?.contact || '');
  const [error, setError] = useState(problem ? { field: 'code', text: problem } : null), [busy, setBusy] = useState(false);
  const f = useRef(null), l = useRef(null), k = useRef(null), c = useRef(null), g = useRef(null), t = useRef(null);
  const fail = (field, text) => { setError({ field, text }); ({ first: f, last: l, room: k, code: c, grade: g, contact: t })[field].current.focus(); };
  const submit = async (e) => {
    e.preventDefault();
    const r = cleanName(first, last);
    if (busy) return;
    if (r.error) return fail(/last name/.test(r.error) ? 'last' : 'first', r.error);
    if (!grade) return fail('grade', 'Pick your grade.');
    if (!room) return fail('room', 'Pick your class.');
    const reach = cleanContact(contact);
    if (reach.error) return fail('contact', reach.error);
    if (!code.trim()) return fail('code', 'Type the grade code.');
    setBusy(true);
    try { await checkCode(code); } catch (err) { setBusy(false); return fail('code', err.message); }
    onStart({ first: first.trim(), initial: last.trim(), room, contact: reach.value, code: code.trim(), name: r.name });
  };
  const bad = (which) => (error?.field === which || undefined);
  return (
    <main className="home">
      <div className="home-copy">
        <p className="brand">Twinwheel</p>
        <h1 className="mega drop" aria-label={`Find your grade ${grade} twin`}>{['Find', 'your', grade ? `grade ${grade}` : 'grade'].map((w, i) => <React.Fragment key={i}><span aria-hidden="true" style={{ '--i': i }}>{w}</span> </React.Fragment>)}<span aria-hidden="true" className="twinned" data-text="twin" style={{ '--i': 3 }}>twin</span></h1>
        <p className="lede">Answer 12 quick questions and meet the person who thinks most like you.</p>
        <form onSubmit={submit} noValidate>
          <div className="fields">
            <label>First name
              <input ref={f} value={first} onChange={(e) => setFirst(e.target.value)} maxLength={20} autoComplete="off" aria-invalid={bad('first')} aria-describedby="err" />
            </label>
            <label className="tiny">Last initial
              <input ref={l} value={last} onChange={(e) => setLast(e.target.value)} maxLength={1} autoComplete="off" aria-invalid={bad('last')} aria-describedby="err" />
            </label>
            <label>Your grade
              <select ref={g} value={grade} onChange={(e) => { setGrade(e.target.value); setRoom(''); }} aria-invalid={bad('grade')} aria-describedby="err">
                <option value="" disabled>Pick one</option>
                {GRADES.map((x) => <option key={x} value={x}>Grade {x}</option>)}
              </select>
            </label>
            <label>Your class
              <select ref={k} value={room} disabled={!grade} onChange={(e) => setRoom(e.target.value)} aria-invalid={bad('room')} aria-describedby="err">
                <option value="" disabled>{grade ? 'Pick one' : 'Grade first'}</option>
                {classesFor(grade).map((x) => <option key={x}>{x}</option>)}
              </select>
            </label>
            <label className="wide">{CONTACT_LABEL}
              <input ref={t} value={contact} onChange={(e) => setContact(e.target.value)} maxLength={80} autoComplete="off" autoCapitalize="none" spellCheck={false} aria-invalid={bad('contact')} aria-describedby="err" />
            </label>
            <label className="code">Grade code
              <input ref={c} value={code} onChange={(e) => setCode(e.target.value)} maxLength={20} autoComplete="off" autoCapitalize="characters" spellCheck={false} aria-invalid={bad('code')} aria-describedby="err" />
            </label>
            <button className="btn" disabled={busy}>{busy ? 'Checking' : 'Start'}</button>
          </div>
          <p id="err" className="err" role="alert">{error?.text}</p>
        </form>
        <p className="small">If you’re someone’s twin, they’ll see your first name, initial, class, answers, and your email or phone number if you add one. Anyone who matches you just as closely sees your first name, initial, class and the answers you share.</p>
      </div>
      <Stage scene={Hero} frames={HERO_FRAMES} props={NONE} loop className="home-stage" />
    </main>
  );
}
