import { describe, expect, it } from 'vitest';
import { DIVE, SUNDAY } from '../src/content/weekend.ts';
import { Watcher } from '../src/screens/feel.ts';
import { pull, pullInfo, startDive } from '../src/sim/dive.ts';
import { newGame, nextDay, spawn } from '../src/sim/game.ts';
import { drive } from '../src/sim/meetup.ts';
import { grantRelic } from '../src/sim/relics.ts';
import { TICKS_PER_DAY } from '../src/sim/types.ts';
import type { GameState } from '../src/sim/types.ts';
import { endDay } from '../src/sim/week.ts';

function watched(seed: string): { state: GameState; w: Watcher } {
  const state = newGame(seed);
  const w = new Watcher();
  expect(w.poll(state, null)).toEqual([]);
  return { state, w };
}

describe('the watcher', () => {
  it('says nothing when nothing happened', () => {
    const { state, w } = watched('F0');
    expect(w.poll(state, null)).toEqual([]);
  });

  it('hears money come and go', () => {
    const { state, w } = watched('F1');
    state.cash += 40;
    expect(w.poll(state, null)).toEqual(['cashUp']);
    state.cash -= 15;
    expect(w.poll(state, null)).toEqual(['cashDown']);
  });

  it('hears a message arrive, unless you are reading that chat', () => {
    const { state, w } = watched('F2');
    const t = spawn(state, 'lowballer', 'drill');
    expect(w.poll(state, null)).toContain('message');
    t.log.push({ from: 'them', text: 'hello?', tick: state.tick });
    expect(w.poll(state, t.id)).toEqual([]);
    t.log.push({ from: 'them', text: 'hello??', tick: state.tick });
    expect(w.poll(state, null)).toEqual(['message']);
  });

  it('hears a chat you are not looking at end badly', () => {
    const { state, w } = watched('F3');
    const t = spawn(state, 'lowballer', 'drill');
    w.poll(state, null);
    t.outcome = 'ghosted';
    expect(w.poll(state, null)).toEqual(['ghosted']);
    t.outcome = 'blocked';
    expect(w.poll(state, null)).toEqual(['blocked']);
  });

  it('hears the car, a level, a relic and a lost point of Rep', () => {
    const { state, w } = watched('F4');
    drive(state, 'market');
    expect(w.poll(state, null)).toContain('drive');
    state.stats.eye.level += 1;
    state.rep -= 1;
    grantRelic(state, 'thermos');
    expect(w.poll(state, null).sort()).toEqual(['level', 'relic', 'repDown']);
  });

  it('hears only the morning when the day turns', () => {
    const { state, w } = watched('F5');
    state.cash += 500;
    nextDay(state);
    expect(w.poll(state, null)).toEqual(['morning']);
  });

  it('hears the end of the run', () => {
    const { state, w } = watched('F6');
    while (state.day % 7 !== SUNDAY) nextDay(state);
    w.poll(state, null);
    state.tick = TICKS_PER_DAY;
    endDay(state);
    expect(w.poll(state, null)).toContain('evicted');
  });

  it('hears every pull in the bins, even once the log is full', () => {
    const { state, w } = watched('F7');
    while (state.day % 7 !== 5) nextDay(state);
    drive(state, DIVE.zone);
    startDive(state);
    w.poll(state, null);
    state.dive!.stamina = 99;
    state.dive!.limit = 999;
    state.dive!.raccoon = null;
    let pulls = 0;
    for (let i = 0; i < 12 && state.dive?.phase === 'dig'; i++) {
      const p = state.dive.pile.find((q) => pullInfo(state, q.id)!.enabled);
      if (!p) break;
      pull(state, p.id);
      pulls += 1;
      const heard = w.poll(state, null);
      expect(heard.some((e) => ['pull', 'rescue', 'crash', 'hurt', 'relic'].includes(e))).toBe(true);
    }
    expect(pulls).toBeGreaterThan(7);
  });

  it('starts over quietly on a new run', () => {
    const { w } = watched('F8');
    const other = newGame('F9');
    other.cash += 100;
    expect(w.poll(other, null)).toEqual([]);
  });
});
