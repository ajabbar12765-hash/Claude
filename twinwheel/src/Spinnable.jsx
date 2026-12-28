import React, { useEffect, useRef } from 'react';
import { reducedMotion } from './Stage.jsx';

// Grab the wheel and flick it. It keeps its speed, slows down, then settles upright.
export default function Spinnable({ children, className }) {
  const el = useRef(null), s = useRef({ angle: 0, speed: 0, held: false, last: 0, raf: 0 }).current;
  useEffect(() => () => cancelAnimationFrame(s.raf), []); // eslint-disable-line
  const paint = () => { el.current.style.transform = `rotate(${s.angle}deg)`; };
  const run = () => {
    if (s.held || !el.current) return;
    s.angle += s.speed; s.speed *= 0.982;
    if (Math.abs(s.speed) < 1.2) { const home = Math.round(s.angle / 360) * 360; s.speed += (home - s.angle) * 0.004; s.speed *= 0.93; if (Math.abs(home - s.angle) < 0.1 && Math.abs(s.speed) < 0.05) { s.angle = 0; s.speed = 0; return paint(); } }
    paint(); s.raf = requestAnimationFrame(run);
  };
  const go = () => { cancelAnimationFrame(s.raf); s.raf = requestAnimationFrame(run); };
  const at = (e) => { const r = el.current.parentElement.getBoundingClientRect(); return (Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) * 180) / Math.PI; };
  const down = (e) => { if (reducedMotion()) return; s.held = true; s.speed = 0; s.last = at(e); s.moved = 0; e.currentTarget.setPointerCapture(e.pointerId); };
  const move = (e) => { if (!s.held) return; const a = at(e), d = ((a - s.last + 540) % 360) - 180; s.angle += d; s.moved += Math.abs(d); s.speed = s.speed * 0.6 + d * 0.4; s.last = a; paint(); };
  const up = () => { if (!s.held) return; s.held = false; if (s.moved < 3) s.speed = 16; s.speed = Math.max(-28, Math.min(28, s.speed)); go(); };
  return <div className={`spin ${className}`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}><div ref={el}>{children}</div></div>;
}
