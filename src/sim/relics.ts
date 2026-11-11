import { RARITY_WEIGHTS, RELICS, RELIC_VALUES } from '../content/relics.ts';
import type { RelicHook } from '../content/relics.ts';
import { RELIC_OFFER, RELIC_SLOTS } from '../content/run.ts';
import type { GameState } from './types.ts';

/**
 * Relics change the rules by answering hooks. The sim asks "what do my relics say about X" at the
 * place X is decided; a relic is nothing but the numbers it gives for those questions.
 */

/** Everything your relics add to a hook. 0 if none of them touch it. */
export function relicSum(state: GameState, hook: RelicHook): number {
  let n = 0;
  for (const id of state.relics) n += RELIC_VALUES[id]?.[hook] ?? 0;
  return n;
}

/** Everything your relics multiply a hook by. 1 if none of them touch it. */
export function relicMul(state: GameState, hook: RelicHook): number {
  let n = 1;
  for (const id of state.relics) n *= RELIC_VALUES[id]?.[hook] ?? 1;
  return n;
}

function available(state: GameState): string[] {
  if (state.relics.length >= RELIC_SLOTS) return [];
  return Object.keys(RELICS).filter((id) => !state.relics.includes(id));
}

/** Draw relics you do not have yet, rarer ones less often, no repeats. */
export function rollRelics(state: GameState, count: number = RELIC_OFFER): string[] {
  const pool = available(state);
  const out: string[] = [];
  while (out.length < count && pool.length > 0) {
    const i = state.rng.weightedIndex(pool.map((id) => RARITY_WEIGHTS[RELICS[id].rarity]));
    out.push(pool.splice(i, 1)[0]);
  }
  return out;
}

export function grantRelic(state: GameState, id: string): boolean {
  if (!RELICS[id] || state.relics.includes(id) || state.relics.length >= RELIC_SLOTS) return false;
  state.relics.push(id);
  return true;
}
