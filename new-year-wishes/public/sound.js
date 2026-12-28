// Every sound is synthesised here, so there are no audio files to download.
import { SOUNDS } from './genes.js';
import { RISE } from './shapes.js';

export class Sound {
  /** Volume runs from 0 to 100. */
  constructor(muted, volume) {
    this.muted = muted;
    this.volume = volume;
    this.ctx = null;
  }

  /** Browsers only allow audio after a tap, so this is called from the first one. */
  wake() {
    if (this.muted) return;
    if (!this.ctx) {
      const Ctx = window.AudioContext ?? window.webkitAudioContext;
      if (!Ctx) return;
      this.attach(new Ctx());
    }
    this.ctx.resume();
  }

  attach(ctx) {
    this.ctx = ctx;
    const squeeze = ctx.createDynamicsCompressor();
    squeeze.threshold.value = -16;
    squeeze.ratio.value = 8;
    this.out = ctx.createGain();
    this.out.gain.value = this.level;
    this.out.connect(squeeze).connect(ctx.destination);
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }

  /** Squared, because ears hear loudness in ratios: halfway should sound half as loud. */
  get level() {
    return this.muted ? 0 : 1.1 * (this.volume / 100) ** 2;
  }

  set(muted, volume = this.volume) {
    this.muted = muted;
    this.volume = volume;
    if (this.ctx) this.out.gain.setTargetAtTime(this.level, this.ctx.currentTime, 0.03);
    if (!muted) this.wake();
  }

  hiss(at, length, type, from, to, level, pan, q = 0.8) {
    const { ctx } = this;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(from, at);
    filter.frequency.exponentialRampToValueAtTime(to, at + length);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(level, at + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    src.connect(filter).connect(gain).connect(pan);
    src.start(at, Math.random());
    src.stop(at + length + 0.05);
  }

  /** A sliding tone, used for the climb and for whistling sparks. */
  tone(at, length, from, to, level, pan, wobble = 0) {
    const { ctx } = this;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.setValueAtTime(from, at);
    osc.frequency.exponentialRampToValueAtTime(to, at + length);
    if (wobble) {
      const shake = ctx.createOscillator();
      const depth = ctx.createGain();
      shake.frequency.value = 13;
      depth.gain.value = wobble;
      shake.connect(depth).connect(osc.frequency);
      shake.start(at);
      shake.stop(at + length);
    }
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.linearRampToValueAtTime(level, at + length * 0.15);
    gain.gain.linearRampToValueAtTime(0.0001, at + length);
    osc.connect(gain).connect(pan);
    osc.start(at);
    osc.stop(at + length);
  }

  thump(at, length, from, to, level, pan) {
    const { ctx } = this;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.setValueAtTime(from, at);
    osc.frequency.exponentialRampToValueAtTime(to, at + length * 0.55);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(level, at + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    osc.connect(gain).connect(pan);
    osc.start(at);
    osc.stop(at + length + 0.05);
  }

  /** One firework: the climb, then its own kind of burst. Quieter when smaller. */
  firework(g, { x = 0.5, scale = 1, delay = 0, noClimb = false } = {}) {
    if (this.muted || this.ctx?.state !== 'running') return;
    const { ctx } = this;
    const kind = SOUNDS[g.sound ?? (g.crackle ? 1 : 0)];
    const at = ctx.currentTime + delay;
    const loud = Math.min(1, 0.3 + scale * 0.5);
    const pan = ctx.createStereoPanner();
    pan.pan.value = (x - 0.5) * 1.3;
    pan.connect(this.out);

    if (!noClimb && kind !== 'soft') {
      if (kind === 'whistle') this.tone(at, RISE, 900, 2900, 0.1 * loud, pan, 70);
      else this.tone(at, RISE * 0.95, 620, 1500 + g.points * 60, 0.035 * loud, pan);
      this.hiss(at, RISE, 'bandpass', 700, 2600, 0.05 * loud, pan, 2);
    }

    const bang = noClimb ? at + 0.02 : at + RISE + 0.08; // sound arrives a moment after the light
    if (kind === 'soft') {
      this.thump(bang, 0.6, 95, 48, 0.4 * loud, pan);
      this.hiss(bang, 1.5, 'lowpass', 520, 110, 0.28 * loud, pan);
      this.hiss(bang + 0.1, 1.9, 'highpass', 5200, 7600, 0.022 * loud, pan);
      return;
    }
    if (kind === 'whistle') {
      this.thump(bang, 0.5, 150, 55, 0.45 * loud, pan);
      this.hiss(bang, 0.7, 'lowpass', 1100, 160, 0.3 * loud, pan);
      for (let i = 0; i < 6; i++) this.tone(bang + 0.1 + Math.random() * 0.5, 0.7 + Math.random() * 0.6, 2300 + Math.random() * 1100, 900 + Math.random() * 400, 0.035 * loud, pan, 45);
      return;
    }
    this.thump(bang, 0.95, 120, 34, 0.85 * loud, pan);
    this.hiss(bang, 0.16, 'highpass', 2200, 900, 0.22 * loud, pan);
    this.hiss(bang, 1.7, 'lowpass', 900, 90, 0.5 * loud, pan);
    if (kind === 'crackle') {
      for (let i = 0; i < 34; i++) {
        const t = bang + 0.95 + Math.random() ** 1.3 * 1.5;
        this.hiss(t, 0.025 + Math.random() * 0.02, 'bandpass', 2600 + Math.random() * 3600, 2200, 0.16 * loud, pan, 1.5);
      }
    }
  }
}
