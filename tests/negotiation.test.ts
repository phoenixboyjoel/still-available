import { describe, expect, it } from 'vitest';
import { act, newGame, openThread, optionsFor, START_CASH } from '../src/sim/game.ts';
import type { GameState, Outcome, Tactic } from '../src/sim/types.ts';

/** Plays one listing with a fixed policy until the thread closes or the policy runs dry. */
function play(seed: string, policy: Tactic[], listingIndex = 0): { state: GameState; outcome: Outcome } {
  const state = newGame(seed);
  const thread = openThread(state, state.listings[listingIndex].id)!;
  for (const t of policy) {
    if (thread.outcome !== 'open') break;
    act(state, thread.id, t);
  }
  return { state, outcome: thread.outcome };
}

const seeds = Array.from({ length: 200 }, (_, i) => `T-${i}`);

describe('negotiation', () => {
  it('same seed and same commands give the same game', () => {
    const policy: Tactic[] = ['flatter', 'fair', 'split', 'cashNow', 'accept'];
    const a = play('SAME', policy);
    const b = play('SAME', policy);
    expect(JSON.stringify({ ...a.state, rng: 0 })).toBe(JSON.stringify({ ...b.state, rng: 0 }));
    expect(a.state.threads[0].log.length).toBeGreaterThan(2);
  });

  it('repeated lowballs get you blocked or ghosted, never a deal under the floor', () => {
    for (const seed of seeds) {
      const { state, outcome } = play(seed, ['lowball', 'lowball', 'lowball', 'lowball']);
      const t = state.threads[0];
      expect(['blocked', 'ghosted', 'deal']).toContain(outcome);
      if (outcome === 'deal') expect(t.dealPrice!).toBeGreaterThanOrEqual(t.person.floor * 0.8 - 5);
    }
    const blocked = seeds.filter((s) => play(s, ['lowball', 'lowball', 'lowball']).outcome === 'blocked');
    expect(blocked.length).toBeGreaterThan(100);
  });

  it('stalling without closing gets you ghosted', () => {
    const ghosted = seeds.filter((s) => play(s, Array<Tactic>(10).fill('flatter')).outcome === 'ghosted');
    expect(ghosted.length).toBe(seeds.length);
  });

  it('a deal moves cash, inventory and the clock together', () => {
    for (const seed of seeds) {
      // The lamp is the one thing $150 always covers.
      const state = newGame(seed);
      const lamp = state.listings.find((l) => l.itemId === 'lamp')!;
      const thread = openThread(state, lamp.id)!;
      act(state, thread.id, 'flatter');
      act(state, thread.id, 'cashNow');
      act(state, thread.id, 'accept');
      expect(thread.outcome).toBe('deal');
      expect(state.cash).toBe(START_CASH - thread.dealPrice!);
      expect(state.inventory).toEqual([{ itemId: 'lamp', paid: thread.dealPrice }]);
      expect(state.tick).toBe(4);
      expect(thread.dealPrice!).toBeLessThanOrEqual(lamp.person.ask);
      expect(thread.dealPrice!).toBeGreaterThanOrEqual(Math.floor(lamp.person.floor * 0.8) - 5);
    }
  });

  it('never lets you spend cash you do not have', () => {
    for (const seed of seeds) {
      const state = newGame(seed);
      for (const l of state.listings) {
        const thread = openThread(state, l.id)!;
        for (const o of optionsFor(state, thread)) {
          if (o.offer !== null && o.offer > state.cash) expect(o.enabled).toBe(false);
        }
        act(state, thread.id, 'accept');
        expect(state.cash).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('haggling well beats paying the asking price', () => {
    let saved = 0;
    for (const seed of seeds) {
      const { state } = play(seed, ['flatter', 'cashNow', 'fair', 'split', 'accept']);
      const t = state.threads[0];
      if (t.outcome === 'deal') saved += t.person.ask - t.dealPrice!;
    }
    expect(saved / seeds.length).toBeGreaterThan(5);
  });
});
