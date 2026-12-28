import React, { useEffect, useRef } from 'react';
import { reducedMotion } from './Stage.jsx';

// Grab the wheel and flick it. It keeps its speed, slows down, then settles at `rest`.
// `onTap` gets whatever was under the finger; if it returns false, a tap gives the wheel a push instead.
export default function Spinnable({ children, className, rest = 0, onTap }) {
  const el = useRef(null), s = useRef({ angle: 0, speed: 0, held: false, last: 0, raf: 0, rest: 0, moved: 0 }).current;
  useEffect(() => () => cancelAnimationFrame(s.raf), []); // eslint-disable-line
  const paint = () => { el.current.style.transform = `rotate(${s.angle}deg)`; };
  const run = () => {
    if (s.held || !el.current) return;
    s.angle += s.speed; s.speed *= 0.982;
    if (Math.abs(s.speed) < 1.2) { const home = s.rest + Math.round((s.angle - s.rest) / 360) * 360; s.speed += (home - s.angle) * 0.004; s.speed *= 0.93; if (Math.abs(home - s.angle) < 0.1 && Math.abs(s.speed) < 0.05) { s.angle = s.rest; s.speed = 0; return paint(); } }
    paint(); s.raf = requestAnimationFrame(run);
  };
  const go = () => { cancelAnimationFrame(s.raf); s.raf = requestAnimationFrame(run); };
  // A new resting place: glide there the short way round.
  useEffect(() => {
    s.rest = rest;
    if (reducedMotion()) { s.angle = rest; paint(); return; }
    const from = s.angle, to = rest + Math.round((from - rest) / 360) * 360, t0 = performance.now();
    if (Math.abs(to - from) < 0.1) return;
    s.speed = 0; cancelAnimationFrame(s.raf);
    const glide = (now) => { if (!el.current || s.held) return; const t = Math.min(1, (now - t0) / 700), u = t - 1; s.angle = from + (to - from) * (1 + 2.2 * u * u * u + 1.2 * u * u); paint(); if (t < 1) s.raf = requestAnimationFrame(glide); else { s.angle = rest; paint(); } };
    s.raf = requestAnimationFrame(glide);
  }, [rest]); // eslint-disable-line
  const at = (e) => { const r = el.current.parentElement.getBoundingClientRect(); return (Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) * 180) / Math.PI; };
  const down = (e) => { s.held = true; s.speed = 0; s.last = at(e); s.moved = 0; e.currentTarget.setPointerCapture(e.pointerId); };
  const move = (e) => { if (!s.held || reducedMotion()) return; const a = at(e), d = ((a - s.last + 540) % 360) - 180; s.angle += d; s.moved += Math.abs(d); s.speed = s.speed * 0.6 + d * 0.4; s.last = a; paint(); };
  const up = (e) => { if (!s.held) return; s.held = false; if (s.moved < 3 && e.type === 'pointerup') { if (onTap?.(document.elementFromPoint(e.clientX, e.clientY))) return go(); s.speed = 16; } if (reducedMotion()) return; s.speed = Math.max(-28, Math.min(28, s.speed)); go(); };
  return <div className={`spin ${className}`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}><div ref={el}>{children}</div></div>;
}
