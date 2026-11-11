// pfs: ts/Audio @ 2026-11-10 (rev a9ac9f9) — the layer-spec idea, envelope rule and lookahead scheduler; cut down to what a desk needs.
import { MUSIC, SFX } from './sounds.ts';
import type { Layer, SfxName } from './sounds.ts';

/**
 * Procedural audio, no assets. Every sound is a list of layers (an oscillator or a slice of one
 * shared noise buffer) described as data in sounds.ts; `voice` is the only synthesis code. The
 * music is one scheduler walking a 16th-note grid a little ahead of the audio clock.
 *
 * Nothing here may throw into the game: with no AudioContext, or before the first click or key
 * lets the browser start one, every method is a silent no-op.
 */
export class GameAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private lastPlayed = new Map<SfxName, number>();
  private step = 0;
  private nextStepAt = 0;
  private timer: ReturnType<typeof setInterval> | null = null;
  private _muted = false;

  get muted(): boolean { return this._muted; }
  get running(): boolean { return this.ctx !== null && this.ctx.state === 'running'; }

  /** Call from a click or key press: browsers will not start audio without one. */
  unlock(): void {
    try {
      if (!this.ctx) this.build();
      if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume().catch(() => { /* stays silent */ });
    } catch { this.ctx = null; }
  }

  private build(): void {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -10; limiter.ratio.value = 12; limiter.attack.value = 0.003; limiter.release.value = 0.2;
    this.master = ctx.createGain();
    this.master.gain.value = this._muted ? 0 : MUSIC.master;
    this.master.connect(limiter).connect(ctx.destination);
    this.sfxBus = ctx.createGain();
    this.sfxBus.connect(this.master);
    // Everything musical goes through one lowpass: that is the "lo-fi".
    const tape = ctx.createBiquadFilter();
    tape.type = 'lowpass'; tape.frequency.value = MUSIC.tapeCutoff;
    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = MUSIC.gain;
    this.musicBus.connect(tape).connect(this.master);
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    // Sound is not the sim: plain randomness is fine here.
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.ctx = ctx;
    this.nextStepAt = ctx.currentTime + 0.1;
    this.timer = setInterval(() => this.schedule(), 50);
  }

  setMuted(muted: boolean): void {
    this._muted = muted;
    if (this.ctx && this.master) this.master.gain.setTargetAtTime(muted ? 0 : MUSIC.master, this.ctx.currentTime, 0.03);
  }

  /** Play a sound. `rate` scales every pitch in it; `volume` scales its level. */
  play(name: SfxName, rate = 1, volume = 1): void {
    const ctx = this.ctx;
    if (!ctx || !this.sfxBus || ctx.state !== 'running' || this._muted) return;
    try {
      const spec = SFX[name];
      const now = ctx.currentTime;
      if (now - (this.lastPlayed.get(name) ?? -1) < (spec.gap ?? 0.02)) return;
      this.lastPlayed.set(name, now);
      const detune = 1 + (Math.random() - 0.5) * (spec.spread ?? 0);
      for (const l of spec.layers) this.voice(l, now, rate * detune, volume * (spec.level ?? 1), this.sfxBus);
    } catch { /* a sound that fails to start is not worth a crash */ }
  }

  /** One layer: 0, a quick rise to its peak, an exponential fall to nothing. Cleans up after itself. */
  private voice(l: Layer, at: number, rate: number, level: number, out: AudioNode): void {
    const ctx = this.ctx!;
    const t0 = at + (l.at ?? 0);
    const t1 = t0 + l.dur;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, t0);
    env.gain.linearRampToValueAtTime(Math.max(0.0001, l.gain * level), t0 + (l.attack ?? 0.004));
    env.gain.exponentialRampToValueAtTime(0.0001, t1);
    env.connect(out);
    let src: AudioScheduledSourceNode;
    if (l.kind === 'noise') {
      const n = ctx.createBufferSource();
      n.buffer = this.noise;
      const f = ctx.createBiquadFilter();
      f.type = l.filter ?? 'bandpass';
      f.Q.value = l.q ?? 1;
      f.frequency.setValueAtTime(l.freq * rate, t0);
      if (l.to) f.frequency.exponentialRampToValueAtTime(l.to * rate, t1);
      n.connect(f).connect(env);
      n.start(t0, Math.random() * 1.5, l.dur + 0.05);
      src = n;
    } else {
      const o = ctx.createOscillator();
      o.type = l.wave ?? 'sine';
      o.frequency.setValueAtTime(l.freq * rate, t0);
      if (l.to) o.frequency.exponentialRampToValueAtTime(l.to * rate, t1);
      if (l.lowpass) {
        const f = ctx.createBiquadFilter();
        f.type = 'lowpass'; f.frequency.value = l.lowpass;
        o.connect(f).connect(env);
      } else o.connect(env);
      o.start(t0);
      src = o;
    }
    src.stop(t1 + 0.05);
    src.onended = () => { try { env.disconnect(); } catch { /* already gone */ } };
  }

  // --- Music ---------------------------------------------------------------------------------------

  private hz(midi: number): number { return 440 * Math.pow(2, (midi - 69) / 12); }

  /** Queue every 16th that starts in the next fifth of a second. */
  private schedule(): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicBus || ctx.state !== 'running') return;
    // After a long pause (hidden tab) pick the beat up from now rather than replaying the gap.
    if (this.nextStepAt < ctx.currentTime - 0.2) this.nextStepAt = ctx.currentTime + 0.05;
    const sixteenth = 60 / MUSIC.bpm / 4;
    while (this.nextStepAt < ctx.currentTime + 0.2) {
      try { this.musicStep(this.step, this.nextStepAt + (this.step % 2 === 1 ? sixteenth * MUSIC.swing : 0), sixteenth); } catch { /* skip the step */ }
      this.step = (this.step + 1) % (MUSIC.chords.length * 16);
      this.nextStepAt += sixteenth;
    }
  }

  private musicStep(step: number, at: number, sixteenth: number): void {
    const out = this.musicBus!;
    const s = step % 16;
    const chord = MUSIC.chords[Math.floor(step / 16)];
    const tone = (midi: number, dur: number, gain: number, wave: OscillatorType = 'triangle'): void =>
      this.voice({ kind: 'osc', wave, freq: this.hz(midi), dur, gain, attack: 0.02 }, at, 1, 1, out);
    const hit = (freq: number, dur: number, gain: number, filter: BiquadFilterType, q = 1): void =>
      this.voice({ kind: 'noise', filter, freq, dur, gain, q }, at, 1, 1, out);

    // Keys: the chord on the one, and again, softer, pushed ahead of the three.
    if (s === 0 || s === 7) for (const n of chord.notes) tone(n, sixteenth * (s === 0 ? 7 : 8), s === 0 ? 0.11 : 0.07);
    if (MUSIC.bass[s]) tone(chord.root, sixteenth * 3, 0.3, 'sine');
    if (MUSIC.kick[s]) this.voice({ kind: 'osc', freq: 120, to: 42, dur: 0.22, gain: 0.5 }, at, 1, 1, out);
    if (MUSIC.snare[s]) { hit(1800, 0.14, 0.16, 'bandpass', 0.8); tone(chord.root + 24, 0.08, 0.03, 'sine'); }
    if (MUSIC.hat[s]) hit(7000, 0.04, s % 4 === 2 ? 0.06 : 0.035, 'highpass');
    // A few stray notes from the chord, up top, so no two bars are quite the same.
    if (s % 2 === 0 && Math.random() < MUSIC.leadChance) tone(chord.notes[Math.floor(Math.random() * chord.notes.length)] + 12, sixteenth * 3, 0.05, 'sine');
    // Dust on the record.
    if (Math.random() < MUSIC.crackle) hit(3000 + Math.random() * 4000, 0.012, 0.05, 'bandpass', 4);
  }

  dispose(): void {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
  }
}
