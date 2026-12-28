import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Player } from '@remotion/player';

export const FPS = 60;
export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Plays a Remotion composition at exactly the size of its box, so text stays crisp and
// scenes lay themselves out for a phone or a projector. With reduced motion switched on,
// it goes straight to the last frame.
export default function Stage({ scene, frames, props, loop = false, onEnd, className = '' }) {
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
    const p = player.current, done = () => end.current?.();
    p.addEventListener('ended', done);
    // If playback ever stalls, jump to the end so nobody is left without a Next button.
    const rescue = loop ? null : setTimeout(() => { p.seekTo(frames - 1); done(); }, (frames / FPS) * 1000 + 3000);
    return () => { clearTimeout(rescue); p.removeEventListener('ended', done); };
  }, [ready, still]); // eslint-disable-line

  return (
    <div ref={box} className={`stage ${className}`}>
      {size && (
        <Player ref={player} component={scene} inputProps={props} durationInFrames={frames} fps={FPS}
          compositionWidth={size.w} compositionHeight={size.h} style={{ width: '100%', height: '100%' }}
          autoPlay={!still} initialFrame={still ? (loop ? 0 : frames - 1) : 0} loop={loop && !still} moveToBeginningWhenEnded={false}
          controls={false} clickToPlay={false} spaceKeyToPlayOrPause={false} initiallyMuted numberOfSharedAudioTags={0} acknowledgeRemotionLicense />
      )}
    </div>
  );
}
