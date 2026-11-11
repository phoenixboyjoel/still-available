// DRAFT — Joel edits. Relic names and card text are agent-drafted (project exception to the studio copy rule).
// RELIC_VALUES is the numeric truth; `text` only describes it. Starting values for the bot to tune.

export type RelicRarity = 'common' | 'uncommon' | 'rare' | 'legendary';
export const RELIC_RARITIES: RelicRarity[] = ['common', 'uncommon', 'rare', 'legendary'];

/**
 * The sim events a relic or an upgrade (upgrades.ts) can hook. `Mul` hooks multiply together, the
 * rest add up; a hook nothing you hold answers is 1 for a Mul and 0 otherwise.
 */
export type RelicHook =
  | 'buyMul'        // what sellers ask, as a share
  | 'concedeMul'    // how much ground people give per reply
  | 'trunkAdd'      // extra units of trunk space
  | 'trunkFitsL'    // large things go in the trunk
  | 'dayTicks'      // ticks added to the start of each day
  | 'seeDefects'    // condition and defects are always visible
  | 'blockRepFree'  // being blocked costs no Rep
  | 'repairMul'     // time a repair takes, as a share
  | 'qualityAdd'    // points of listing quality, for buyer interest
  | 'dumpLuck'      // better things in the bins, and more relics
  | 'driveSave'     // ticks off every drive
  | 'shelfAdd'      // extra units of shelf space
  | 'openAdd'       // more buyers per listing, at once and per day
  | 'partsMul'      // what repair parts cost, as a share
  | 'guessMul';     // how wide your price guesses are, as a share

export interface RelicDef {
  id: string;
  /** Wraps onto two lines of 12 on the payday card; the validator checks it. */
  name: string;
  rarity: RelicRarity;
  text: string;
  art: string;
}

export const RELIC_VALUES: Record<string, Partial<Record<RelicHook, number>>> = {
  sunglasses: { buyMul: 0.9 },
  thermos: { dayTicks: 4 },
  labelMaker: { qualityAdd: 1 },
  gasCard: { driveSave: 1 },
  handshake: { concedeMul: 1.2 },
  burner: { blockRepFree: 1 },
  toolbox: { repairMul: 0.5 },
  hatchback: { trunkAdd: 4, trunkFitsL: 1 },
  loupe: { seeDefects: 1 },
  raccoon: { dumpLuck: 1 },
};

const def = (id: string, name: string, rarity: RelicRarity, text: string): RelicDef => ({ id, name, rarity, text, art: `relic.${id}` });

export const RELICS: Record<string, RelicDef> = Object.fromEntries([
  def('sunglasses', 'Cool Sunglasses', 'common', 'Sellers ask 10% less. You look like you know.'),
  def('thermos', 'Thermos', 'common', 'You are up an hour early. Every day starts at 7:00.'),
  def('labelMaker', 'Label Maker', 'common', 'Listings read one notch better. More buyers.'),
  def('gasCard', 'Gas Card', 'common', 'Every drive is 15 minutes shorter.'),
  def('handshake', 'Firm Handshake', 'uncommon', 'People give 20% more ground each time they move.'),
  def('burner', 'Burner Phone', 'uncommon', 'Getting blocked no longer costs you Rep.'),
  def('toolbox', 'Dads Toolbox', 'uncommon', 'Repairs take half the time.'),
  def('hatchback', 'Hatchback', 'rare', 'Twice the trunk, and large things fit in it.'),
  def('loupe', 'Jewellers Loupe', 'rare', 'You always see true condition and every defect.'),
  def('raccoon', 'Raccoons Blessing', 'legendary', 'The bins hold better things, and the raccoon never bites.'),
].map((r) => [r.id, r]));

/** How often each rarity is offered. Weights. */
export const RARITY_WEIGHTS: Record<RelicRarity, number> = { common: 60, uncommon: 28, rare: 10, legendary: 2 };
export const RARITY_NAMES: Record<RelicRarity, string> = { common: 'COMMON', uncommon: 'UNCOMMON', rare: 'RARE', legendary: 'LEGENDARY' };
