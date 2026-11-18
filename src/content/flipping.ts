import type { Category, Condition, DefectDef, Size, StatId } from '../sim/types.ts';

// Every number that decides what a thing is worth, what it costs to fix up and who asks about it.
// Starting values; the balance bot (step 6) tunes them. Defect labels are DRAFT — Joel edits.

/** Value multiplier per true condition. */
export const CONDITION_VALUE: Record<Condition, number> = { rough: 0.5, fair: 0.75, good: 1, mint: 1.3 };
export const CONDITION_LABEL: Record<Condition, string> = { rough: 'ROUGH', fair: 'FAIR', good: 'GOOD', mint: 'MINT' };
/** A grimy item sells for this share of a clean one. */
export const DIRTY_VALUE = 0.88;
/** One you scrubbed until it shone sells for this much more than a clean one. */
export const SPOTLESS_VALUE = 1.05;
/**
 * Cleaning by hand (src/sim/scrub.ts). Distances are in pixels of the item's picture. Nobody has tuned
 * these by hand yet: tests/scrub.test.ts holds them to "a plain back-and-forth gets it clean, spotless
 * takes going back for the stains with the rag you have left".
 */
export const SCRUB = {
  /** How far the rag reaches around the pointer, and how much grime it takes per pixel rubbed. */
  radius: 2.5,
  bite: 0.4,
  /** A press that goes nowhere still rubs this far. */
  dab: 0.5,
  /** How thick ordinary dust lies: between these. */
  dust: [0.7, 1] as [number, number],
  /** Stains: one for every `cellsEach` pixels of item and never fewer than `least`, this thick, this wide. */
  stains: { cellsEach: 170, least: 2, depth: 3, radius: [1.6, 2.6] as [number, number] },
  /** The rag you get: so much, plus so much per pixel of item and per stained pixel. */
  rag: { base: 100, perCell: 0.25, perStained: 0.9 },
  /** The share of the grime that has to come off for it to count as clean, and as spotless. */
  clean: 0.5,
  spotless: 0.95,
};
/** A knock-off sells for this share of the real thing. */
export const FAKE_VALUE = 0.2;

/** Chance an item of each true condition has something wrong with it, and of a second thing. */
export const DEFECT_CHANCE: Record<Condition, number> = { rough: 0.75, fair: 0.4, good: 0.15, mint: 0 };
export const SECOND_DEFECT_CHANCE = 0.25;

/** What goes wrong, by category. `level` is the Scene level a repair needs. */
export const DEFECTS: Record<Category, DefectDef[]> = {
  audio: [
    { id: 'audio-crackle', label: 'a crackly volume knob', short: 'VOLUME KNOB', hit: 0.12, ticks: 2, parts: 0, level: 0 },
    { id: 'audio-channel', label: 'one dead channel', short: 'DEAD CHANNEL', hit: 0.3, ticks: 3, parts: 10, level: 1 },
    { id: 'audio-hum', label: 'a ground hum', short: 'GROUND HUM', hit: 0.2, ticks: 4, parts: 5, level: 2 },
  ],
  tech: [
    { id: 'tech-button', label: 'a sticking button', short: 'BUTTON', hit: 0.12, ticks: 2, parts: 0, level: 0 },
    { id: 'tech-port', label: 'a loose power jack', short: 'POWER JACK', hit: 0.25, ticks: 3, parts: 10, level: 1 },
    { id: 'tech-screen', label: 'lines on the screen', short: 'SCREEN', hit: 0.35, ticks: 4, parts: 25, level: 2 },
  ],
  furniture: [
    { id: 'furn-wobble', label: 'a wobbly leg', short: 'WOBBLY LEG', hit: 0.15, ticks: 2, parts: 0, level: 0 },
    { id: 'furn-scratch', label: 'a deep scratch', short: 'SCRATCH', hit: 0.15, ticks: 3, parts: 5, level: 1 },
    { id: 'furn-joint', label: 'a split joint', short: 'SPLIT JOINT', hit: 0.3, ticks: 4, parts: 10, level: 2 },
  ],
  decor: [
    { id: 'decor-loose', label: 'a loose fitting', short: 'FITTING', hit: 0.12, ticks: 1, parts: 0, level: 0 },
    { id: 'decor-stain', label: 'a stain that shows', short: 'STAIN', hit: 0.2, ticks: 3, parts: 5, level: 1 },
    { id: 'decor-chip', label: 'a chip on the edge', short: 'CHIP', hit: 0.3, ticks: 4, parts: 10, level: 2 },
  ],
  media: [
    { id: 'media-musty', label: 'a musty smell', short: 'SMELL', hit: 0.12, ticks: 2, parts: 0, level: 0 },
    { id: 'media-sleeves', label: 'torn sleeves', short: 'SLEEVES', hit: 0.2, ticks: 3, parts: 5, level: 1 },
    { id: 'media-water', label: 'water damage', short: 'WATER DAMAGE', hit: 0.35, ticks: 4, parts: 10, level: 2 },
  ],
  collectible: [
    { id: 'coll-stuck', label: 'a stuck mechanism', short: 'MECHANISM', hit: 0.15, ticks: 2, parts: 0, level: 0 },
    { id: 'coll-part', label: 'a missing small part', short: 'MISSING PART', hit: 0.25, ticks: 3, parts: 15, level: 1 },
    { id: 'coll-crack', label: 'a hairline crack', short: 'CRACK', hit: 0.35, ticks: 4, parts: 10, level: 2 },
  ],
  tool: [
    { id: 'tool-dull', label: 'a dull edge', short: 'DULL EDGE', hit: 0.12, ticks: 2, parts: 0, level: 0 },
    { id: 'tool-cord', label: 'a frayed cord', short: 'FRAYED CORD', hit: 0.25, ticks: 2, parts: 10, level: 1 },
    { id: 'tool-bearing', label: 'a grinding bearing', short: 'BEARING', hit: 0.3, ticks: 4, parts: 15, level: 2 },
  ],
  appliance: [
    { id: 'appl-knob', label: 'a missing knob', short: 'KNOB', hit: 0.1, ticks: 1, parts: 5, level: 0 },
    { id: 'appl-seal', label: 'a perished seal', short: 'SEAL', hit: 0.2, ticks: 3, parts: 10, level: 1 },
    { id: 'appl-motor', label: 'a tired motor', short: 'MOTOR', hit: 0.35, ticks: 4, parts: 20, level: 2 },
  ],
};

/** What you can tell about an item you do not own. Insight is your Eye level plus the Scene level. */
export const INSIGHT = { condition: 1, defects: 2, fake: 3 };
/** How far off your price guess can be, by Scene level 0..3. */
export const GUESS_SPREAD = [0.35, 0.22, 0.1, 0];

/** Room an item takes up. */
export const SIZE_UNITS: Record<Size, number> = { S: 1, M: 2, L: 4 };
export const SHELF_SPACE = 12;
export const TRUNK_SPACE = 4;

/** Flip actions, in half-hour ticks. Each Hustle level takes `HUSTLE_SAVING` off, down to one tick. */
export const FLIP_TICKS = { clean: 1, photos: 1, title: 1 };
export const HUSTLE_SAVING = 0.15;

/** Buyer interest in one of your listings. */
export const INTEREST = {
  /** Expected messages a day for a fairly priced, bare listing at Rep 0. */
  base: 2.5,
  /** Added per point of listing quality (clean, photos, title). */
  perQuality: 0.3,
  /** Price as a share of what it is really worth -> multiplier. Linear between points. */
  curve: [[0.5, 2.2], [0.8, 1.5], [1, 1], [1.2, 0.5], [1.5, 0.12], [1.8, 0]] as [number, number][],
  /** Each point of Rep moves interest by this share, within the clamp. */
  perRep: 0.1,
  repClamp: [0.5, 1.6] as [number, number],
  maxPerItemPerDay: 3,
  maxOpenPerItem: 2,
  /** Buyers will not pay over this share of real worth, whatever the sticker says. */
  buyerCeiling: 1.1,
  /** A buyer who wants this kind of thing will go this much higher. */
  likesPay: 1.2,
};

/**
 * The three tiers of stock. Starting values for the bot to tune (docs/run-economy.md).
 * Every list is indexed by tier - 1.
 */
export const TIERS = {
  /** What a good, clean one may be worth: at least the first number, under the second. */
  value: [[5, 250], [250, 900], [900, 2600]] as [number, number][],
  /** Share of each tier among the morning's listings, week by week. Week one is junk only. */
  feed: [
    [1, 0, 0], [0.5, 0.5, 0], [0.25, 0.5, 0.25], [0.1, 0.4, 0.5],
  ] as number[][],
  /** Each point of Rep moves this much of the feed between junk and the tiers already open that week. */
  repShift: 0.01,
  repShiftMax: 0.15,
  /** Buyers for dear things are rarer: a multiplier on interest. */
  interest: [1, 0.85, 0.7],
  /** Parts for a repair cost this many times the price on the defect. */
  parts: [1, 3, 8],
};

/** XP needed to reach level 1, 2, 3 of a stat. */
export const STAT_XP = [4, 10, 18];
export const STAT_LABELS: Record<StatId, string> = { charm: 'CHARM', eye: 'EYE', hustle: 'HUSTLE' };
export const STAT_HINTS: Record<StatId, string> = {
  charm: 'CHARM: respect comes faster, and you read people better. Grows with deals and listening.',
  eye: 'EYE: see the real condition, then defects, then fakes. Grows by buying and spotting flaws.',
  hustle: 'HUSTLE: cleaning and repairs take less time, and at level 2 so does driving. Grows by doing.',
};
/** Each Charm level adds this share to respect you earn. */
export const CHARM_RESPECT = 0.2;
/** The first real flaw you point out knocks this share off the seller's floor. */
export const FLAW_FLOOR_CUT = 0.12;
