// Every sound in the game, as data. Tune by ear: nothing else depends on these numbers.

/**
 * One layer of a sound: an oscillator, or a filtered slice of white noise.
 * `freq` is the pitch (or the filter's cutoff for noise) and glides to `to` if that is set.
 * `gain` is the peak, `dur` the length in seconds, `at` a delay before it starts.
 */
export interface Layer {
  kind: 'osc' | 'noise';
  wave?: OscillatorType;
  filter?: BiquadFilterType;
  freq: number;
  to?: number;
  gain: number;
  dur: number;
  attack?: number;
  at?: number;
  q?: number;
  /** Lowpass cutoff on an oscillator layer, to take the edge off. */
  lowpass?: number;
}

export interface Sound {
  layers: Layer[];
  level?: number;
  /** Shortest time between two plays, seconds. */
  gap?: number;
  /** Random pitch spread per play, as a share: 0.1 is five percent either way. */
  spread?: number;
}

export type SfxName =
  | 'key' | 'send' | 'click' | 'message' | 'talk'
  | 'agree' | 'register' | 'pay' | 'tick' | 'sting' | 'ghost' | 'good' | 'bad' | 'level'
  | 'engine' | 'knock' | 'morning'
  | 'pull' | 'rescue' | 'crash' | 'hurt' | 'hiss' | 'siren' | 'thunk'
  | 'relic' | 'evict'
  | 'scrub' | 'squeak' | 'sparkle';

const bell = (freq: number, at: number, gain: number, dur = 0.5): Layer[] => [
  { kind: 'osc', wave: 'sine', freq, gain, dur, at },
  { kind: 'osc', wave: 'triangle', freq: freq * 2.01, gain: gain * 0.35, dur: dur * 0.6, at },
];

export const SFX: Record<SfxName, Sound> = {
  // One key going down: a click and a little body. Pitch is spread so mashing does not machine-gun.
  key: { gap: 0.025, spread: 0.3, layers: [
    { kind: 'noise', filter: 'bandpass', freq: 2600, q: 2, gain: 0.22, dur: 0.03 },
    { kind: 'osc', wave: 'triangle', freq: 190, to: 120, gain: 0.12, dur: 0.045 },
  ] },
  send: { layers: [{ kind: 'osc', wave: 'sine', freq: 520, to: 980, gain: 0.16, dur: 0.12 }, { kind: 'noise', filter: 'highpass', freq: 3000, gain: 0.05, dur: 0.1 }] },
  click: { gap: 0.04, layers: [{ kind: 'osc', wave: 'square', freq: 660, to: 440, gain: 0.07, dur: 0.045, lowpass: 2400 }] },
  message: { gap: 0.15, layers: [...bell(988, 0, 0.16, 0.35), ...bell(1319, 0.09, 0.14, 0.45)] },
  talk: { gap: 0.08, spread: 0.2, layers: [{ kind: 'osc', wave: 'triangle', freq: 330, to: 300, gain: 0.1, dur: 0.07 }] },
  agree: { layers: [...bell(659, 0, 0.14, 0.4), ...bell(784, 0.1, 0.14, 0.4), ...bell(988, 0.2, 0.16, 0.7)] },
  // Ka-ching: the drawer, then the bell.
  register: { gap: 0.2, layers: [
    { kind: 'noise', filter: 'bandpass', freq: 900, q: 1.5, gain: 0.25, dur: 0.07 },
    { kind: 'osc', wave: 'square', freq: 180, to: 90, gain: 0.12, dur: 0.08, lowpass: 900 },
    ...bell(2093, 0.09, 0.2, 0.7), ...bell(2637, 0.13, 0.12, 0.6),
  ] },
  pay: { gap: 0.2, layers: [
    { kind: 'noise', filter: 'lowpass', freq: 700, gain: 0.2, dur: 0.12 },
    { kind: 'osc', wave: 'sine', freq: 392, to: 262, gain: 0.14, dur: 0.22 },
  ] },
  tick: { gap: 0.035, spread: 0.08, layers: [{ kind: 'osc', wave: 'square', freq: 1500, gain: 0.03, dur: 0.02, lowpass: 3000 }] },
  // Blocked: two notes a tritone apart falling, over a thump.
  sting: { layers: [
    { kind: 'osc', wave: 'sawtooth', freq: 311, to: 196, gain: 0.2, dur: 0.5, lowpass: 1400 },
    { kind: 'osc', wave: 'sawtooth', freq: 440, to: 277, gain: 0.16, dur: 0.5, lowpass: 1400 },
    { kind: 'osc', wave: 'sine', freq: 110, to: 45, gain: 0.4, dur: 0.3 },
    { kind: 'noise', filter: 'lowpass', freq: 500, gain: 0.2, dur: 0.15 },
  ] },
  ghost: { layers: [{ kind: 'osc', wave: 'sine', freq: 440, to: 220, gain: 0.12, dur: 0.5 }, { kind: 'noise', filter: 'highpass', freq: 5000, gain: 0.03, dur: 0.4 }] },
  good: { layers: [...bell(784, 0, 0.12, 0.3), ...bell(1175, 0.08, 0.12, 0.4)] },
  bad: { layers: [{ kind: 'osc', wave: 'square', freq: 196, to: 147, gain: 0.12, dur: 0.22, lowpass: 900 }] },
  level: { layers: [...bell(523, 0, 0.12, 0.3), ...bell(659, 0.08, 0.12, 0.3), ...bell(784, 0.16, 0.12, 0.3), ...bell(1047, 0.24, 0.16, 0.8)] },
  engine: { gap: 0.5, layers: [
    { kind: 'osc', wave: 'sawtooth', freq: 55, to: 95, gain: 0.18, dur: 0.7, attack: 0.1, lowpass: 400 },
    { kind: 'noise', filter: 'lowpass', freq: 300, gain: 0.12, dur: 0.7, attack: 0.1 },
  ] },
  knock: { layers: [0, 0.14, 0.28].map((at) => ({ kind: 'osc' as const, wave: 'sine' as const, freq: 170, to: 90, gain: 0.3, dur: 0.07, at })) },
  morning: { layers: [...bell(523, 0, 0.1, 0.6), ...bell(784, 0.18, 0.1, 0.9)] },
  pull: { gap: 0.08, spread: 0.2, layers: [
    { kind: 'noise', filter: 'lowpass', freq: 500, to: 180, gain: 0.3, dur: 0.18 },
    { kind: 'osc', wave: 'sine', freq: 90, to: 50, gain: 0.25, dur: 0.16 },
  ] },
  rescue: { layers: [...bell(880, 0.05, 0.12, 0.3), ...bell(1319, 0.13, 0.12, 0.4)] },
  crash: { layers: [
    { kind: 'noise', filter: 'highpass', freq: 2500, gain: 0.3, dur: 0.35 },
    { kind: 'noise', filter: 'bandpass', freq: 800, q: 0.7, gain: 0.25, dur: 0.2 },
    ...bell(3100, 0.03, 0.06, 0.3), ...bell(4200, 0.07, 0.05, 0.25),
  ] },
  hurt: { layers: [{ kind: 'osc', wave: 'sawtooth', freq: 520, to: 180, gain: 0.18, dur: 0.2, lowpass: 1800 }, { kind: 'noise', filter: 'highpass', freq: 4000, gain: 0.12, dur: 0.08 }] },
  hiss: { layers: [{ kind: 'noise', filter: 'bandpass', freq: 5200, to: 3200, q: 1.2, gain: 0.22, dur: 0.45, attack: 0.03 }] },
  siren: { layers: [0, 0.18, 0.36, 0.54].map((at, i) => ({ kind: 'osc' as const, wave: 'square' as const, freq: i % 2 ? 620 : 830, gain: 0.14, dur: 0.17, at, lowpass: 2000 })) },
  thunk: { gap: 0.05, layers: [{ kind: 'osc', wave: 'sine', freq: 140, to: 70, gain: 0.3, dur: 0.1 }, { kind: 'noise', filter: 'lowpass', freq: 900, gain: 0.12, dur: 0.05 }] },
  // A rag on grime: a short rasp, spread so a long rub does not buzz. On something already clean it squeaks.
  scrub: { gap: 0.07, spread: 0.35, layers: [{ kind: 'noise', filter: 'bandpass', freq: 1500, to: 2300, q: 0.9, gain: 0.13, dur: 0.09, attack: 0.01 }] },
  squeak: { gap: 0.22, spread: 0.2, layers: [{ kind: 'osc', wave: 'sine', freq: 1700, to: 2500, gain: 0.05, dur: 0.07, attack: 0.01 }] },
  sparkle: { layers: [...bell(1568, 0, 0.1, 0.3), ...bell(2093, 0.07, 0.1, 0.3), ...bell(2637, 0.14, 0.1, 0.4), ...bell(3136, 0.21, 0.12, 0.8)] },
  relic: { layers: [...bell(523, 0, 0.12, 0.4), ...bell(784, 0.1, 0.12, 0.4), ...bell(1047, 0.2, 0.12, 0.5), ...bell(1568, 0.3, 0.16, 1.1)] },
  evict: { layers: [
    { kind: 'osc', wave: 'sawtooth', freq: 220, to: 55, gain: 0.25, dur: 1.4, lowpass: 900 },
    { kind: 'osc', wave: 'sine', freq: 110, to: 36, gain: 0.4, dur: 1.2 },
    { kind: 'noise', filter: 'lowpass', freq: 400, gain: 0.2, dur: 0.5 },
  ] },
};

/** The loop under everything: four bars of slow keys, a soft kit and dust. Notes are MIDI numbers. */
export const MUSIC = {
  master: 0.7,
  /** Level of the music under the effects. */
  gain: 0.45,
  bpm: 74,
  /** How late every second 16th lands, as a share of a 16th. */
  swing: 0.28,
  tapeCutoff: 2200,
  chords: [
    { root: 41, notes: [57, 60, 64, 67] }, // Fmaj9
    { root: 40, notes: [55, 59, 62, 67] }, // Em7
    { root: 38, notes: [57, 60, 65, 69] }, // Dm7
    { root: 36, notes: [55, 59, 64, 67] }, // Cmaj7
  ],
  kick:  [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
  snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
  hat:   [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 1],
  bass:  [1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0],
  leadChance: 0.1,
  crackle: 0.35,
};
