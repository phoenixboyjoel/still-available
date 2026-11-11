import type { PRNG } from './prng.ts';

export type Tactic = 'lowball' | 'fair' | 'split' | 'flatter' | 'cashNow' | 'accept' | 'walk';

/** How one archetype takes one tactic. Deltas are applied before the counter-offer is worked out. */
export interface Reaction {
  mood: number;
  patience: number;
  real: number;
  /** Share of the gap between their standing price and their floor they give up, 0..1. */
  concede: number;
}

export type LineBucket = 'open' | 'bad' | 'counter' | 'neutral' | 'warm' | 'deal' | 'block' | 'callback';

export type TypingStyle = 'plain' | 'caps' | 'lower' | 'ellipses';

export interface ArchetypeDef {
  id: string;
  label: string;
  style: TypingStyle;
  /** Messages they will put up with, rolled inclusive. */
  patience: [number, number];
  /** Walk-away price as a share of the asking price, rolled. */
  floorPct: [number, number];
  startMood: [number, number];
  startReal: [number, number];
  reactions: Record<Exclude<Tactic, 'accept' | 'walk'>, Reaction>;
  lines: Record<LineBucket, string[]>;
}

export interface ItemDef {
  id: string;
  name: string;
  /** What it resells for in fair condition. */
  value: number;
  size: 'S' | 'M' | 'L';
  art: string;
  blurbs: string[];
}

export interface Person {
  name: string;
  archetype: string;
  /** Seed for the face generator, so the portrait is stable for the run. */
  face: number;
  mood: number;
  patience: number;
  realOne: number;
  /** Hidden walk-away price. */
  floor: number;
  /** Their standing price right now. */
  price: number;
  ask: number;
}

export interface Listing {
  id: number;
  itemId: string;
  title: string;
  blurb: string;
  person: Person;
  threadId: number | null;
}

export interface Msg {
  from: 'you' | 'them' | 'system';
  text: string;
  tick: number;
}

export type Outcome = 'open' | 'deal' | 'ghosted' | 'blocked' | 'walked';

export interface Thread {
  id: number;
  listingId: number;
  itemId: string;
  person: Person;
  log: Msg[];
  outcome: Outcome;
  lastOffer: number | null;
  lastTactic: Tactic | null;
  calledBack: boolean;
  dealPrice: number | null;
}

export interface OwnedItem {
  itemId: string;
  paid: number;
}

export interface GameState {
  seed: string;
  rng: PRNG;
  /** 0 = Monday. */
  day: number;
  /** 15-minute ticks since 8:00. The day ends at TICKS_PER_DAY. */
  tick: number;
  cash: number;
  rent: number;
  inventory: OwnedItem[];
  listings: Listing[];
  threads: Thread[];
  nextId: number;
}

export interface TacticOption {
  tactic: Tactic;
  label: string;
  /** Dollar figure this reply puts on the table, if any. */
  offer: number | null;
  enabled: boolean;
  /** Why it is greyed out. */
  why: string;
  /** The line the player will type. */
  line: string;
}

export const TICKS_PER_DAY = 56;
export const DAY_NAMES = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'] as const;
