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

export const UPGRADES: Record<string, UpgradeDef> = Object.fromEntries([
  def('coffee', 'Coffee Machine', [
    { price: 150, text: 'Up half an hour earlier, every day.', values: { dayTicks: 2 } },
    { price: 450, text: 'Another half hour. You do not blink much.', values: { dayTicks: 2 } },
  ]),
  def('phone', 'Second Phone', [
    { price: 100, text: 'Listings read one notch better.', values: { qualityAdd: 1 } },
    { price: 300, text: 'One more buyer per item at a time, and per day.', values: { openAdd: 1 } },
  ]),
  def('storage', 'Storage Unit', [
    { price: 150, text: 'Room for 6 more units of stock.', values: { shelfAdd: 6 } },
    { price: 400, text: 'A bigger unit: 8 more on top.', values: { shelfAdd: 8 } },
  ]),
  def('guide', 'Price Guide', [
    { price: 90, text: 'Your price guesses are 40% tighter.', values: { guessMul: 0.6 } },
    { price: 260, text: 'The collectors edition: half as wide again.', values: { guessMul: 0.5 } },
  ]),
  def('rack', 'Roof Rack', [
    { price: 120, text: '2 more units of room in the car.', values: { trunkAdd: 2 } },
    { price: 350, text: 'Straps and a tarp: large things ride on the car.', values: { trunkFitsL: 1 } },
  ]),
  def('bench', 'Workbench', [
    { price: 130, text: 'Repairs take a third less time.', values: { repairMul: 0.67 } },
    { price: 320, text: 'A parts drawer: parts cost half.', values: { partsMul: 0.5 } },
  ]),
].map((u) => [u.id, u]));
