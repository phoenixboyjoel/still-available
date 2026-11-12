import { RARITY_WEIGHTS, RELICS, RELIC_VALUES } from '../content/relics.ts';
import type { RelicHook } from '../content/relics.ts';
import { RELIC_OFFER, RELIC_SLOTS } from '../content/run.ts';
import { COMBOS } from '../content/combos.ts';
import type { ComboDef } from '../content/combos.ts';
import { UPGRADES } from '../content/upgrades.ts';
import type { GameState } from './types.ts';

/**
 * Relics and upgrades change the rules by answering hooks. The sim asks "what does everything I
 * hold say about X" at the place X is decided; a relic, or one level of an upgrade, is nothing but
 * the numbers it gives for those questions. The two differ only in how you come by them.
 */

type Row = Partial<Record<RelicHook, number>>;

/** The combos switched on by what you hold right now. */
export function activeCombos(state: GameState): ComboDef[] {
  const has = (id: string): boolean => state.relics.includes(id) || (state.upgrades[id] ?? 0) > 0;
  return Object.values(COMBOS).filter((c) => c.needs.every(has));
}

/** Every row of numbers you hold: one per relic, one per level of each upgrade bought. */
function held(state: GameState): Row[] {
  const rows: Row[] = [];
  for (const id of state.relics) if (RELIC_VALUES[id]) rows.push(RELIC_VALUES[id]);
  for (const [id, level] of Object.entries(state.upgrades)) for (const l of UPGRADES[id]?.levels.slice(0, level) ?? []) rows.push(l.values);
  for (const c of activeCombos(state)) rows.push(c.values);
  return rows;
}

/** Everything you hold adds to a hook. 0 if nothing touches it. */
export function relicSum(state: GameState, hook: RelicHook): number {
  let n = 0;
  for (const row of held(state)) n += row[hook] ?? 0;
  return n;
}

/** Everything you hold multiplies a hook by. 1 if nothing touches it. */
export function relicMul(state: GameState, hook: RelicHook): number {
  let n = 1;
  for (const row of held(state)) n *= row[hook] ?? 1;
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
