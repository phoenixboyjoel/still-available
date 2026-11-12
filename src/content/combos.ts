// DRAFT — Joel edits. Combo names and text are agent-drafted (project exception to the studio copy rule).
// Values are starting numbers for the bot to tune.

import type { RelicHook } from './relics.ts';

/**
 * Things that pay more together. Hold everything a combo needs (relics and upgrades, by id) and it
 * answers hooks of its own, on top of what the parts already do. That is the whole mechanism: a
 * combo is one more row of numbers, switched on by what you hold.
 */
export interface ComboDef {
  id: string;
  /** 16 characters at most. */
  name: string;
  /** Relic ids and upgrade ids. All of them, at any level. */
  needs: string[];
  text: string;
  values: Partial<Record<RelicHook, number>>;
}

const combo = (id: string, name: string, needs: string[], text: string, values: ComboDef['values']): ComboDef => ({ id, name, needs, text, values });

export const COMBOS: Record<string, ComboDef> = Object.fromEntries([
  combo('nosleep', 'Never Sleeps', ['thermos', 'coffee'], 'Another half hour a day. Sleep is for landlords.', { dayTicks: 2 }),
  combo('workshop', 'Proper Workshop', ['toolbox', 'bench'], 'Parts cost half. You have a drawer for everything.', { partsMul: 0.5 }),
  combo('proseller', 'Pro Seller', ['labelMaker', 'photo'], 'Listings read two more notches better.', { qualityAdd: 2 }),
  combo('warehouse', 'Small Warehouse', ['hatchback', 'storage'], '6 more units of room. It is a business now.', { shelfAdd: 6 }),
  combo('closer', 'The Closer', ['sunglasses', 'handshake'], 'People give 15% more ground. You look the part.', { concedeMul: 1.15 }),
  combo('appraiser', 'Appraiser', ['loupe', 'guide'], 'Sellers ask 8% less. You know what it is.', { buyMul: 0.92 }),
  combo('firstin', 'First In Line', ['gasCard', 'alerts'], '2 more listings each morning. You get there first.', { feedAdd: 2 }),
].map((c) => [c.id, c]));

/**
 * A stall: list this many things of one kind at once and buyers who want that kind find you.
 * Interest in each of them is multiplied by `mul`.
 */
export const STALL = { size: 3, mul: 1.3 };
