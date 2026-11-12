import { TICKS_PER_DAY } from '../sim/types.ts';
import type { Zone } from '../sim/types.ts';

// The town, and every number about getting around it and meeting people in it.
// Starting values; the balance bot (step 6) tunes them. Zone names are DRAFT — Joel edits.

export const HOME = 'home';

/** Positions are pixels on the map panel (238 x 128). */
export const ZONES: Zone[] = [
  { id: 'home', name: 'OLD TOWN', x: 112, y: 76 },
  { id: 'market', name: 'MARKET ST', x: 150, y: 54 },
  { id: 'river', name: 'RIVERSIDE', x: 44, y: 44 },
  { id: 'heights', name: 'THE HEIGHTS', x: 196, y: 24 },
  { id: 'mill', name: 'MILL DISTRICT', x: 42, y: 106 },
  { id: 'lake', name: 'LAKESHORE', x: 194, y: 104 },
  { id: 'edge', name: 'OUTSKIRTS', x: 108, y: 16 },
];

/** Roads drawn on the map. Flavour: driving time is straight-line distance. */
export const ROADS: [string, string][] = [
  ['home', 'market'], ['home', 'river'], ['home', 'mill'], ['home', 'lake'], ['market', 'heights'],
  ['market', 'lake'], ['river', 'edge'], ['edge', 'heights'], ['river', 'mill'], ['home', 'edge'],
];

export const TRAVEL = {
  /** Map pixels covered in one half-hour tick. */
  pixelsPerTick: 60,
  maxTicks: 3,
  /** From this Hustle level, every drive is one tick shorter (never under one). */
  hustleLevel: 2,
};

export const MEET = {
  /** Ticks late you can be before they leave. Buyers who came to you wait longer. */
  grace: 1,
  pickupGrace: 2,
  /** Ticks you stand around before accepting nobody is coming. */
  noShowWait: 1,
  /** People coming to you flake more than people you drive to. */
  pickupNoShowMul: 1.25,
  /** At the door, a buyer offers this share of the agreed price; a seller asks this share. */
  doorCut: [0.75, 0.9] as [number, number],
  doorRaise: [1.1, 1.2] as [number, number],
  /** Chance holding your ground works: base, plus this per point of their mood. */
  holdBase: 0.5,
  holdPerMood: 0.15,
  /** Chance pointing out a real problem gets a discount, before the archetype's own lean. */
  pointBase: 0.35,
  /** Chance a buyer's cash is counterfeit. Eye at this level warns you. */
  funnyMoney: 0.07,
  funnyEye: 1,
  /** Seeing a fake in person is this many insight points easier than from photos. */
  inPersonInsight: 1,
  /** Staying: how long, how often it turns something up, and at what share of its worth. */
  stayTicks: 6,
  juicerChance: 0.65,
  juicerPct: [0.3, 0.45] as [number, number],
  stayRespect: 15,
  /** Rep lost for standing someone up. */
  missedRep: 1,
};

/** Times offered for a meetup, as ticks from 8:00, besides "as soon as possible". */
export const SLOT_TICKS = [2, 3, 4, 5, 6].map((n) => Math.round((TICKS_PER_DAY * n) / 7));
/** Tomorrow's slot. */
export const MORNING_TICK = 2;
