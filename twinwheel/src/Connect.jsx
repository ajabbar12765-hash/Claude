import React, { useState } from 'react';
import { cleanContact, contactHref, CONTACT_LABEL } from '../lib/contact.js';

// How to reach your twin, if they added a contact.
export const Reach = ({ person }) => (
  <p className="reach">{person.contact ? <>Contact {person.name} <a href={contactHref(person.contact)}>{person.contact}</a></> : `${person.name} hasn’t added an email or phone number.`}</p>
);

// Your own contact: add it, change it or take it away.
export function MyContact({ contact, onContact }) {
  const [editing, setEditing] = useState(false), [text, setText] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const send = async (value) => {
    if (busy) return;
    setBusy(true); setError('');
    try { await onContact({ contact: value }); setEditing(false); } catch (e) { setError(e.message); } finally { setBusy(false); }
  };
  const open = () => { setText(contact || ''); setError(''); setEditing(true); };
  const submit = (e) => { e.preventDefault(); const c = cleanContact(text); if (c.error || !c.value) return setError(c.error || 'Type your email or phone number.'); send(c.value); };
  return (
    <section className="r-contacts">
      <h2 className="big">Your contact</h2>
      {editing ? (
        <form className="contact-form" noValidate onSubmit={submit}>
          <label>{CONTACT_LABEL.replace(/ \(.*/, '')}
            <input value={text} onChange={(e) => setText(e.target.value)} maxLength={80} autoComplete="off" autoCapitalize="none" spellCheck={false} />
          </label>
          <button className="btn" disabled={busy}>{busy ? 'Saving' : 'Save'}</button>
          <button type="button" className="link" onClick={() => { setError(''); setEditing(false); }}>Never mind</button>
        </form>
      ) : contact ? <><p className="lede">Yours is <b>{contact}</b>. Anyone who gets you as their twin can see it.</p><button className="link" onClick={open}>Change it</button> <button className="link" disabled={busy} onClick={() => send('')}>Remove it</button></>
        : <><p className="lede">You haven’t added an email or phone number. If you do, anyone who gets you as their twin can see it.</p><button className="link" onClick={open}>Add one</button></>}
      {error && <p className="err" role="alert">{error}</p>}
    </section>
  );
}
