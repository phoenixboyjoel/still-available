// DRAFT — Joel edits. Upgrade names and card text are agent-drafted (project exception to the studio copy rule).
// Prices and effects are starting values for the bot to tune (docs/run-economy.md, step 4).

import type { RelicHook } from './relics.ts';

/**
 * Things you buy for the run. Each has levels, bought in order; every level you hold answers the
 * same hooks relics do, so holding level 2 means level 1's numbers and level 2's.
 */
export interface UpgradeLevel {
  price: number;
  /** What this level does, for the shop row. Two lines of 28 at most; the validator checks it. */
  text: string;
  values: Partial<Record<RelicHook, number>>;
}

export interface UpgradeDef {
  id: string;
  /** 14 characters at most. */
  name: string;
  levels: UpgradeLevel[];
}

const def = (id: string, name: string, levels: UpgradeLevel[]): UpgradeDef => ({ id, name, levels });

// Which upgrades exist, and how strong, came from the bot (docs/run-economy.md, step 4): a longer day, better
// listings and a bigger feed are what lift a run. The other three do little for the bot and are priced as
// conveniences; a person may get more from them than it does.
export const UPGRADES: Record<string, UpgradeDef> = Object.fromEntries([
  def('coffee', 'Coffee Machine', [
    { price: 200, text: 'Up an hour earlier, every day.', values: { dayTicks: 4 } },
    { price: 550, text: "Another hour. You don't blink much.", values: { dayTicks: 4 } },
  ]),
  def('photo', 'Photo Kit', [
    { price: 150, text: "Two notches better listings. Junk looks expensive.", values: { qualityAdd: 2 } },
    { price: 450, text: 'A proper camera: two more notches.', values: { qualityAdd: 2 } },
  ]),
  def('alerts', 'Early Alerts', [
    { price: 200, text: '4 more listings in the feed each morning.', values: { feedAdd: 4 } },
    { price: 550, text: 'Another 4. You see it before the dealers do.', values: { feedAdd: 4 } },
  ]),
  def('storage', 'Storage Unit', [
    { price: 150, text: "6 more units of room. Smells like a storage unit.", values: { shelfAdd: 6 } },
    { price: 400, text: 'A bigger unit: 8 more on top.', values: { shelfAdd: 8 } },
  ]),
  def('guide', 'Price Guide', [
    { price: 80, text: 'Your price guesses are 40% tighter.', values: { guessMul: 0.6 } },
    { price: 240, text: "The collector's edition: half as wide again.", values: { guessMul: 0.5 } },
  ]),
  def('bench', 'Workbench', [
    { price: 120, text: "Repairs a third quicker. You own a vice now.", values: { repairMul: 0.67 } },
    { price: 320, text: 'A parts drawer: parts cost half.', values: { partsMul: 0.5 } },
  ]),
].map((u) => [u.id, u]));
