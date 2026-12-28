// Every sound is synthesised here, so there are no audio files to download.
import { RISE } from './shapes.js';

export class Sound {
  constructor(muted) {
    this.muted = muted;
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
    this.out.gain.value = this.muted ? 0 : 0.8;
    this.out.connect(squeeze).connect(ctx.destination);
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.ctx) this.out.gain.setTargetAtTime(muted ? 0 : 0.8, this.ctx.currentTime, 0.03);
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

  /** One firework: whistle up, boom, then crackle if it has any. Quieter when smaller. */
  firework(g, { x = 0.5, scale = 1, delay = 0, silentRise = false } = {}) {
    if (this.muted || this.ctx?.state !== 'running') return;
    const { ctx } = this;
    const at = ctx.currentTime + delay;
    const loud = Math.min(1, 0.3 + scale * 0.5);
    const pan = ctx.createStereoPanner();
    pan.pan.value = (x - 0.5) * 1.3;
    pan.connect(this.out);

    if (!silentRise) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.setValueAtTime(620, at);
      osc.frequency.exponentialRampToValueAtTime(1500 + g.points * 60, at + RISE * 0.9);
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.linearRampToValueAtTime(0.035 * loud, at + 0.15);
      gain.gain.linearRampToValueAtTime(0.0001, at + RISE * 0.95);
      osc.connect(gain).connect(pan);
      osc.start(at);
      osc.stop(at + RISE);
      this.hiss(at, RISE, 'bandpass', 700, 2600, 0.05 * loud, pan, 2);
    }

    const bang = at + RISE + 0.08; // sound arrives a moment after the light
    const thump = ctx.createOscillator();
    const body = ctx.createGain();
    thump.frequency.setValueAtTime(120, bang);
    thump.frequency.exponentialRampToValueAtTime(34, bang + 0.5);
    body.gain.setValueAtTime(0.0001, bang);
    body.gain.exponentialRampToValueAtTime(0.85 * loud, bang + 0.012);
    body.gain.exponentialRampToValueAtTime(0.0001, bang + 0.95);
    thump.connect(body).connect(pan);
    thump.start(bang);
    thump.stop(bang + 1);
    this.hiss(bang, 0.16, 'highpass', 2200, 900, 0.22 * loud, pan);
    this.hiss(bang, 1.7, 'lowpass', 900, 90, 0.5 * loud, pan);

    if (g.crackle) {
      for (let i = 0; i < 34; i++) {
        const t = bang + 0.95 + Math.random() ** 1.3 * 1.5;
        this.hiss(t, 0.025 + Math.random() * 0.02, 'bandpass', 2600 + Math.random() * 3600, 2200, 0.16 * loud, pan, 1.5);
      }
    }
  }
}
