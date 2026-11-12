import { HOME } from '../content/town.ts';
import { UPGRADES } from '../content/upgrades.ts';
import type { UpgradeLevel } from '../content/upgrades.ts';
import type { GameState } from './types.ts';
import { activeCombos } from './relics.ts';
import { comboNews, news } from './world.ts';

/**
 * Buying upgrades. What an upgrade does is not here: each level is a row of numbers that answers
 * the same hooks relics do (`relicSum` / `relicMul` in relics.ts read both).
 */

export function upgradeLevel(state: GameState, id: string): number {
  return state.upgrades[id] ?? 0;
}

/** The level you would buy next, or null when you have them all. */
export function nextUpgrade(state: GameState, id: string): UpgradeLevel | null {
  return UPGRADES[id]?.levels[upgradeLevel(state, id)] ?? null;
}

/** Why you cannot buy the next level right now. Empty when you can. */
export function upgradeBlock(state: GameState, id: string): string {
  const next = nextUpgrade(state, id);
  if (!UPGRADES[id]) return 'no such thing';
  if (!next) return 'you have all of it';
  if (state.phase !== 'play' || state.meeting || state.dive) return 'not now';
  if (state.zone !== HOME) return "you're not at home";
  if (next.price > state.cash) return `costs $${next.price}`;
  return '';
}

/** Pay for the next level. It takes no time and lasts the run. */
export function buyUpgrade(state: GameState, id: string): boolean {
  if (upgradeBlock(state, id) !== '') return false;
  const next = nextUpgrade(state, id)!;
  const had = activeCombos(state).map((c) => c.id);
  state.cash -= next.price;
  state.ledger.spent += next.price;
  state.upgrades[id] = upgradeLevel(state, id) + 1;
  news(state, `Bought: ${UPGRADES[id].name}. ${next.text}`, 'rare');
  comboNews(state, had);
  return true;
}
