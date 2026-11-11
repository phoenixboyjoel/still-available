import type { GameAudio } from '../audio/audio.ts';
import type { SfxName } from '../audio/sounds.ts';
import { WEEKEND_NOTES } from '../content/weekend.ts';
import type { PixelRenderer } from '../render/pixel-renderer.ts';
import type { GameState, Outcome } from '../sim/types.ts';

/**
 * Sound and feel. The sim knows nothing about either: `Watcher` compares the state with what it
 * was last frame and names what happened, and `Feel` turns those names into sounds, shake and
 * flicker. Nothing here changes the game.
 */

export type FeelEvent =
  | 'cashUp' | 'cashDown' | 'message' | 'talk' | 'blocked' | 'scammed' | 'ghosted' | 'agreed' | 'reported'
  | 'repDown' | 'level' | 'drive' | 'knock' | 'morning'
  | 'pull' | 'rescue' | 'crash' | 'hurt' | 'hiss' | 'siren' | 'thunk'
  | 'relic' | 'paid' | 'evicted' | 'won';

interface Seen {
  seed: string;
  cash: number;
  rep: number;
  day: number;
  zone: string;
  phase: GameState['phase'];
  relics: number;
  levels: number;
  meeting: number | null;
  threads: Map<number, { lines: number; outcome: Outcome }>;
  /** The newest line of the dive's log. The log is capped, so its length says nothing. */
  diveLast: object | null;
  dug: boolean;
  packed: number;
}

const OUTCOME_EVENT: Partial<Record<Outcome, FeelEvent>> = { blocked: 'blocked', scammed: 'scammed', ghosted: 'ghosted', agreed: 'agreed', reported: 'reported' };

function snapshot(state: GameState): Seen {
  const levels = Object.values(state.stats).reduce((n, s) => n + s.level, 0) + Object.values(state.scenes).reduce((n, s) => n + s.level, 0);
  return {
    seed: state.seed, cash: state.cash, rep: state.rep, day: state.day, zone: state.zone, phase: state.phase, relics: state.relics.length, levels,
    meeting: state.meeting?.meetupId ?? null,
    threads: new Map(state.threads.map((t) => [t.id, { lines: t.log.length, outcome: t.outcome }])),
    diveLast: state.dive?.said[state.dive.said.length - 1] ?? null,
    dug: !!state.dive,
    packed: state.dive?.haul.filter((h) => h.at).length ?? 0,
  };
}

/** Names what changed since the last poll. The first poll of a run reports nothing. */
export class Watcher {
  private seen: Seen | null = null;

  /**
   * `reading` is the chat the player has open: the desk reveals its lines on a delay and reports
   * them itself, so they are left out here.
   */
  poll(state: GameState, reading: number | null): FeelEvent[] {
    const was = this.seen;
    const now = snapshot(state);
    this.seen = now;
    if (!was || was.seed !== now.seed || now.day < was.day) return [];
    const out: FeelEvent[] = [];
    if (now.phase !== was.phase) {
      if (now.phase === 'relic') out.push('paid');
      if (now.phase === 'evicted') out.push('evicted');
      if (now.phase === 'won') out.push('won');
    }
    if (now.day > was.day) { out.push('morning'); if (now.relics > was.relics) out.push('relic'); return out; }
    if (now.cash > was.cash) out.push('cashUp');
    if (now.cash < was.cash && now.phase === was.phase) out.push('cashDown');
    if (now.rep < was.rep) out.push('repDown');
    if (now.levels > was.levels) out.push('level');
    if (now.relics > was.relics) out.push('relic');
    if (now.zone !== was.zone) out.push('drive');
    if (now.meeting !== null && now.meeting !== was.meeting) out.push('knock');

    for (const t of state.threads) {
      if (t.id === reading && !state.meeting) continue;
      const before = was.threads.get(t.id);
      const grew = t.log.length > (before?.lines ?? 0);
      const inPerson = state.meeting?.threadId === t.id;
      if (grew && t.log[t.log.length - 1].from !== 'you') out.push(inPerson ? 'talk' : 'message');
      const event = OUTCOME_EVENT[t.outcome];
      if (event && before && before.outcome !== t.outcome && !inPerson) out.push(event);
    }

    const dive = state.dive;
    if (dive && was.dug) {
      const at = dive.said.findIndex((s) => s === was.diveLast);
      for (const s of at >= 0 ? dive.said.slice(at + 1) : dive.said.slice(-1)) {
        if (s.text === WEEKEND_NOTES.caught) out.push('siren');
        else if (s.text === WEEKEND_NOTES.cut || s.text === WEEKEND_NOTES.bite) out.push('hurt');
        else if (s.text === WEEKEND_NOTES.raccoon || s.text === WEEKEND_NOTES.shoo) out.push('hiss');
        else if (s.tone === 'bad') out.push('crash');
        else if (s.tone === 'good') out.push('rescue');
        else if (s.tone === 'rare') out.push('relic');
        else out.push('pull');
      }
      if (now.packed !== was.packed) out.push('thunk');
    }
    return out;
  }
}

const SOUND: Record<FeelEvent, SfxName> = {
  cashUp: 'register', cashDown: 'pay', message: 'message', talk: 'talk', blocked: 'sting', scammed: 'sting', ghosted: 'ghost',
  agreed: 'agree', reported: 'good', repDown: 'bad', level: 'level', drive: 'engine', knock: 'knock', morning: 'morning',
  pull: 'pull', rescue: 'rescue', crash: 'crash', hurt: 'hurt', hiss: 'hiss', siren: 'siren', thunk: 'thunk',
  relic: 'relic', paid: 'register', evicted: 'evict', won: 'relic',
};
/** How hard each event shakes the screen, 0..1. */
const SHAKE: Partial<Record<FeelEvent, number>> = { blocked: 1, scammed: 1, evicted: 1, siren: 0.9, crash: 0.5, hurt: 0.5 };
const FLASH: Partial<Record<FeelEvent, number>> = { blocked: 1, scammed: 1, evicted: 1 };
const FLICKER: Partial<Record<FeelEvent, number>> = { message: 1, talk: 0.3, morning: 0.6 };

export class Feel {
  private watcher = new Watcher();
  /** The cash figure on the desk: it runs after the real one instead of jumping. */
  cash = 0;
  private cashFrac = 0;
  private bump: { kind: 'up' | 'down'; t: number } | null = null;
  private started = false;

  constructor(private audio: GameAudio, private renderer: PixelRenderer) {}

  get cashRolling(): boolean { return this.started && this.cash !== this.target; }
  private target = 0;

  fire(event: FeelEvent): void {
    this.audio.play(SOUND[event]);
    const r = this.renderer;
    r.shake = Math.max(r.shake, SHAKE[event] ?? 0);
    r.flash = Math.max(r.flash, FLASH[event] ?? 0);
    r.flicker = Math.max(r.flicker, FLICKER[event] ?? 0);
  }

  /** A key went down while typing a reply. */
  key(): void { this.audio.play('key'); }
  sent(): void { this.audio.play('send'); }

  /** The person you are talking to just warmed to you, or cooled. Their portrait shows it. */
  mood(kind: 'up' | 'down'): void { this.bump = { kind, t: 0 }; }

  /** Where to nudge the portrait this frame. */
  faceOffset(): { x: number; y: number } {
    const b = this.bump;
    if (!b) return { x: 0, y: 0 };
    const p = b.t / 0.4;
    return b.kind === 'up' ? { x: 0, y: -Math.round(Math.sin(p * Math.PI) * 3) } : { x: Math.round(Math.sin(p * 28) * 2 * (1 - p)), y: 0 };
  }

  update(dt: number, state: GameState, reading: number | null): void {
    for (const e of this.watcher.poll(state, reading)) this.fire(e);
    if (this.bump && (this.bump.t += dt) >= 0.4) this.bump = null;
    this.target = state.cash;
    if (!this.started) { this.cash = state.cash; this.started = true; return; }
    if (this.cash === state.cash) return;
    // Covers the gap in about half a second however big it is, a dollar at a time when it is small.
    const gap = state.cash - this.cash;
    this.cashFrac += Math.max(40, Math.abs(gap) * 4) * dt;
    const whole = Math.floor(this.cashFrac);
    if (whole < 1) return;
    this.cashFrac -= whole;
    this.cash += Math.sign(gap) * Math.min(Math.abs(gap), whole);
    this.audio.play('tick', gap > 0 ? 1.2 : 0.8);
  }
}
