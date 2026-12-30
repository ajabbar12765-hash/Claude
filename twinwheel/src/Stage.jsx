import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Player } from '@remotion/player';

export const FPS = 60;
export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Plays a Remotion composition at exactly the size of its box, so text stays crisp and
// scenes lay themselves out for a phone or a projector.
//   frames  when the scene has made its point: onEnd fires here
//   idle    extra frames of gentle movement after that
//   inView  wait until it is scrolled into view
// Loops pause off screen. With reduced motion switched on, it shows the finished frame, still.
export default function Stage({ scene, frames, props, loop = false, idle = 0, inView = false, onEnd, className = '' }) {
  const box = useRef(null), player = useRef(null), end = useRef(onEnd);
  end.current = onEnd;
  const [size, setSize] = useState(null);
  const still = useMemo(reducedMotion, []);

  useEffect(() => {
    const ro = new ResizeObserver(([e]) => {
      const w = Math.round(e.contentRect.width), h = Math.round(e.contentRect.height);
      if (w && h) setSize((s) => (s && s.w === w && s.h === h ? s : { w, h }));
    });
    ro.observe(box.current);
    return () => ro.disconnect();
  }, []);

  const ready = !!size;
  useEffect(() => {
    if (!ready) return;
    if (still) { end.current?.(); return; }
    const p = player.current;
    let fired = false, rescue = null, io = null;
    const done = () => { if (!fired) { fired = true; end.current?.(); } };
    const onFrame = (e) => { if (!loop && e.detail.frame >= frames - 1) done(); };
    // If playback ever stalls, jump to the end so nobody is left without a Next button.
    const guard = () => { if (!loop && !rescue) rescue = setTimeout(() => { if (!fired) { p.seekTo(frames - 1); done(); } }, (frames / FPS) * 1000 + 3000); };
    p.addEventListener('frameupdate', onFrame);
    p.addEventListener('ended', done);
    if (loop || inView) {
      io = new IntersectionObserver(([e]) => {
        if (e.isIntersecting) { p.play(); guard(); if (!loop) io.disconnect(); } else if (loop) p.pause();
      }, { threshold: loop ? 0 : 0.35 });
      io.observe(box.current);
    } else guard();
    return () => { clearTimeout(rescue); io?.disconnect(); p.removeEventListener('frameupdate', onFrame); p.removeEventListener('ended', done); };
  }, [ready, still]); // eslint-disable-line

  return (
    <div ref={box} className={`stage ${className}`}>
      {size && (
        <Player ref={player} component={scene} inputProps={props} durationInFrames={frames + idle} fps={FPS}
          compositionWidth={size.w} compositionHeight={size.h} style={{ width: '100%', height: '100%' }}
          autoPlay={!still && !loop && !inView} initialFrame={!still ? 0 : loop ? Math.round(frames * 0.12) : frames - 1} loop={loop && !still} moveToBeginningWhenEnded={false}
          controls={false} clickToPlay={false} spaceKeyToPlayOrPause={false} initiallyMuted numberOfSharedAudioTags={0} acknowledgeRemotionLicense />
      )}
    </div>
  );
}
