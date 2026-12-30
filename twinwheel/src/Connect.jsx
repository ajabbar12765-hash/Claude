import React, { useState } from 'react';
import { cleanContact, contactHref } from '../lib/contact.js';

// Runs one change at a time, and shows a problem next to the button that caused it.
function useAct(onContact) {
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const act = async (...changes) => {
    if (busy) return false;
    setBusy(true); setError('');
    try { for (const c of changes) await onContact(c); return true; } catch (e) { setError(e.message); return false; } finally { setBusy(false); }
  };
  return { busy, error, setError, act };
}

function ContactForm({ value = '', button, busy, onSave, onError }) {
  const [text, setText] = useState(value);
  return (
    <form className="contact-form" noValidate onSubmit={(e) => { e.preventDefault(); const c = cleanContact(text); if (c.error || !c.value) return onError(c.error || 'Type your email or phone number.'); onSave(c.value); }}>
      <label>Your email or phone number
        <input value={text} onChange={(e) => setText(e.target.value)} maxLength={80} autoComplete="off" autoCapitalize="none" spellCheck={false} />
      </label>
      <button className="btn" disabled={busy}>{busy ? 'Saving' : button}</button>
      <p className="small">Ask a parent first. It stays hidden until you both say yes.</p>
    </form>
  );
}

// Swap contacts with one person. Nothing is shown to either of you until both have tapped yes.
export function Connect({ person, link, mine, onContact }) {
  const { busy, error, setError, act } = useAct(onContact), [adding, setAdding] = useState(false), state = link?.state;
  const share = { action: 'share', id: person.id }, stop = { action: 'stop', id: person.id };
  return (
    <div className="connect">
      {state === 'swapped' ? <>
        <p><b>{person.name}</b> <a className="reach" href={contactHref(link.contact)}>{link.contact}</a></p>
        <button className="link" disabled={busy} onClick={() => act(stop)}>Stop sharing with {person.name}</button>
      </> : state === 'asked' ? <>
        <p><b>Waiting for {person.name} to say yes.</b> They’ll see it on their results page.</p>
        <button className="link" disabled={busy} onClick={() => act(stop)}>Cancel</button>
      </> : <>
        {state === 'invited' && <p><b>{person.name} wants to swap contacts with you.</b></p>}
        {adding && !mine ? <ContactForm button={state === 'invited' ? 'Save and swap' : 'Save and ask'} busy={busy} onError={setError} onSave={(contact) => act({ action: 'set', contact }, share)} />
          : <button className="btn" disabled={busy} onClick={() => (mine ? act(share) : setAdding(true))}>{state === 'invited' ? 'Yes, swap contacts' : 'Ask to swap contacts'}</button>}
        {state === 'invited' && <button className="link" disabled={busy} onClick={() => act(stop)}>No thanks</button>}
      </>}
      {error && <p className="err" role="alert">{error}</p>}
    </div>
  );
}

// Your own contact, plus anyone you're linked to who isn't one of your twins right now.
export function Contacts({ me, links, twins, onContact }) {
  const { busy, error, setError, act } = useAct(onContact), [editing, setEditing] = useState(false);
  const others = links.filter((l) => !twins.includes(l.id));
  return (
    <section className="r-contacts">
      <div>
        <h2 className="big">Your contacts</h2>
        {editing ? <><ContactForm value={me.contact || ''} button="Save" busy={busy} onError={setError} onSave={async (contact) => { if (await act({ action: 'set', contact })) setEditing(false); }} /><button className="link" onClick={() => { setError(''); setEditing(false); }}>Never mind</button></>
          : me.contact ? <><p className="lede">Yours is <b>{me.contact}</b>. Only people you swap with can see it.</p><button className="link" onClick={() => setEditing(true)}>Change it</button> <button className="link" disabled={busy} onClick={() => act({ action: 'set', contact: '' })}>Remove it</button></>
            : <><p className="lede">You haven’t added an email or phone number. You don’t have to.</p><button className="link" onClick={() => setEditing(true)}>Add one</button></>}
        {error && <p className="err" role="alert">{error}</p>}
      </div>
      {others.length > 0 && <ul>{others.map((l) => <li key={l.id}><p className="from">{l.name}, {l.room}</p><Connect person={l} link={l} mine={me.contact} onContact={onContact} /></li>)}</ul>}
    </section>
  );
}
