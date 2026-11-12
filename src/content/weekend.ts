import type { Category, Habits, Size } from '../sim/types.ts';

// The weekend: Saturday's dumpster dive and Sunday at home.
// Starting values; the balance bot (step 6) tunes them. Names and lines are DRAFT — Joel edits.

export const SATURDAY = 5;
export const SUNDAY = 6;

export type Cells = [number, number][];

const block = (w: number, h: number): Cells => {
  const out: Cells = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out.push([x, y]);
  return out;
};

export const DIVE = {
  /** Where the bins are. */
  zone: 'mill',
  /** Hours the trip to the bins eats, in ticks, however it goes. */
  ticks: 8,
  cols: 8,
  rows: 5,
  layers: 3,
  /** Pulls you have in you, plus this many per Hustle level. A pull costs 1 plus the weight on top. */
  stamina: 10,
  staminaPerHustle: 1,
  /** Noise the guard puts up with before coming round, rolled inclusive. Every pull makes 1. */
  guard: [9, 13] as [number, number],
  heavyNoise: 1,
  breakNoise: 2,
  biteNoise: 2,
  cutNoise: 1,
  /** Stamina lost to a cut and to a bite. */
  cut: 2,
  bite: 2,
  /** How much is in the pile, rolled inclusive. */
  items: [5, 7] as [number, number],
  junk: [8, 10] as [number, number],
  glass: [2, 3] as [number, number],
  raccoonChance: 0.6,
  /** Chance the bottom layer hides a relic. */
  relicChance: 1 / 6,
  /** The same chance with luck on your side. */
  luckyRelicChance: 0.5,
  /** Eye level that warns you about glass and raccoons, and the level that names buried things. */
  eyeWarn: 1,
  eyeKnow: 2,
  /** The trunk as a packing grid: one column per unit of trunk space, this many rows. */
  trunkRows: 3,
};

/** Thrown-out things: filthy, mostly rough, never dressed up as better than they are. */
export const DUMP_HABITS: Habits = { over: 0, under: 0, fake: 0.25, dirty: 1, cond: [5, 4, 2, 0.3] };

/** What the bins hold when luck is on your side. */
export const DUMP_LUCKY_HABITS: Habits = { over: 0, under: 0, fake: 0.1, dirty: 1, cond: [2, 4, 4, 1] };

/** Kinds of thing that do not survive being dragged out from under weight. */
export const FRAGILE: Category[] = ['tech', 'decor', 'collectible'];

/**
 * The footprint of an item, in the pile and in the trunk, by size. Small things cover three cells
 * and medium six, so a packed trunk never holds more than its four units. Large things are never
 * in the bins: they would not fit in the car.
 */
export const ITEM_SHAPES: Record<Exclude<Size, 'L'>, Cells[]> = {
  S: [block(3, 1), [[0, 0], [1, 0], [0, 1]]],
  M: [block(3, 2), [[0, 0], [1, 0], [2, 0], [3, 0], [0, 1], [1, 1]], [[0, 0], [1, 0], [2, 0], [3, 0], [1, 1], [2, 1]], [[0, 0], [1, 0], [2, 0], [1, 1], [2, 1], [3, 1]]],
};

export interface JunkDef { name: string; weight: number; shapes: Cells[]; pulled: string }

export const JUNK: Record<string, JunkDef> = {
  bag: { name: 'trash bag', weight: 1, shapes: [block(2, 2), block(2, 1)], pulled: "You sling the bag over the side. It was warm." },
  box: { name: 'wet cardboard', weight: 1, shapes: [block(3, 1), block(1, 3), block(2, 2)], pulled: "The cardboard comes apart in your hands. So does something inside it." },
  pallet: { name: 'pallet', weight: 2, shapes: [block(3, 2), block(2, 3)], pulled: 'You heave the pallet out. It lands loud.' },
  mattress: { name: 'mattress', weight: 2, shapes: [block(4, 2)], pulled: "You drag the mattress off. Don't think about it." },
  tyre: { name: 'tyre', weight: 2, shapes: [block(2, 2)], pulled: 'The tyre rolls off and hits the fence.' },
};
/** How often each kind of junk turns up. */
export const JUNK_WEIGHTS: Record<string, number> = { bag: 5, box: 4, pallet: 2, mattress: 1, tyre: 2 };

export const GLASS_SHAPES: Cells[] = [block(2, 1), block(1, 2), [[0, 0], [1, 0], [0, 1]]];

export const SUNDAY_RULES = {
  /** Cleaning, photos and repairs take this share of the usual time. */
  workMul: 0.5,
  /** The feed has this share of its usual listings. */
  feedMul: 0.5,
};

export const WEEKEND_NOTES = {
  saturday: 'Saturday. The bins behind the mill are full. Open the MAP to go digging.',
  sunday: 'Sunday. Quiet out there. Work on your stock takes half the time today.',
  arrive: "You climb in. It's worse than it looked. It looked bad.",
  glass: 'You sweep the glass aside.',
  cut: "Glass. Your hand opens like a bad envelope.",
  broke: "The {item} didn't survive the trip out.",
  // {thing} comes with its article: a lamp, an old guitar, some vhs tapes.
  rescued: 'You pull out {thing}.',
  relic: 'Right at the bottom: something odd. You pocket it.',
  raccoon: "A raccoon climbs out and looks at you like you owe it rent.",
  bite: "The raccoon bites you. You yell. It does not apologise.",
  shoo: 'You clap and hiss. The raccoon leaves, offended.',
  caught: 'Torchlight. "HEY!" You run with what you can carry.',
  spent: "Your arms have quit. Time to go.",
  nothing: 'You drive off with nothing but the smell.',
  trinket: 'From the bottom of the bins: the {relic}.',
  trinketNone: 'The odd thing from the bins turns out to be a doorknob.',
} as const;
