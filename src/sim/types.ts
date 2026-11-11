import type { PRNG } from './prng.ts';

/** What the OTHER person is. A seller means the player is buying. */
export type Role = 'seller' | 'buyer';

export type Tactic =
  | 'lowball' | 'fair' | 'split' | 'firm' | 'flatter' | 'flaw' | 'sob' | 'stall' | 'cashNow' | 'deliver'
  | 'accept' | 'walk' | 'report';

/** Tactics that go through an archetype's reaction table. */
export type ReactTactic = Exclude<Tactic, 'accept' | 'walk' | 'report'>;

export const SELLER_TACTICS: ReactTactic[] = ['lowball', 'fair', 'split', 'firm', 'flatter', 'flaw', 'sob', 'stall', 'cashNow'];
export const BUYER_TACTICS: ReactTactic[] = ['lowball', 'fair', 'split', 'firm', 'flatter', 'sob', 'stall', 'deliver'];

/** How one archetype takes one tactic. Deltas are applied before the counter-offer is worked out. */
export interface Reaction {
  mood: number;
  patience: number;
  real: number;
  /** Share of the gap between their standing price and their limit they give up, 0..1. */
  concede: number;
}

export type LineBucket = 'open' | 'bad' | 'counter' | 'neutral' | 'warm' | 'deal' | 'block' | 'callback' | 'hot' | 'soft';
export const LINE_BUCKETS: LineBucket[] = ['open', 'bad', 'counter', 'neutral', 'warm', 'deal', 'block', 'callback', 'hot', 'soft'];

export type TypingStyle = 'plain' | 'caps' | 'lower' | 'ellipses' | 'excited';

export type SceneId = 'audioTech' | 'home' | 'vintage' | 'tools';
export const SCENE_IDS: SceneId[] = ['audioTech', 'home', 'vintage', 'tools'];

export type Rarity = 'common' | 'uncommon' | 'rare' | 'superRare' | 'wrong' | 'insult';

export interface Answer { text: string; rarity: Rarity }

export interface Question {
  id: string;
  scene: SceneId;
  ask: string;
  answers: Answer[];
  /** Their reply to a correct answer, a deep cut, a wrong one and an insulting one. */
  replies: { good: string; great: string; wrong: string; insult: string };
}

/** An off-topic ramble. Indulging costs time and pays respect; cutting it off saves time and costs mood. */
export interface Tangent {
  id: string;
  line: string;
  ticks: number;
  scene?: SceneId;
  indulge: string;
  cut: string;
}

/** A signature play of their own, so they act instead of only reacting. */
export interface Move {
  id: string;
  /** After they gave ground, after the player pushed hard, or any time. */
  when: 'concede' | 'pushed' | 'any';
  chance: number;
  mood?: number;
  patience?: number;
  real?: number;
  /** Share of the ground just given that they take back. */
  priceBack?: number;
  lines: string[];
}

/** A hot button or soft spot: one tactic that lands twice as hard, hinted on the profile page. */
export interface Quirk { id: string; tactic: ReactTactic; hint: string }

export interface FaceHints {
  old?: boolean;
  bun?: boolean;
  headphones?: boolean;
  shades?: boolean;
  /** The grey default avatar. A tell. */
  blank?: boolean;
}

export interface ArchetypeDef {
  id: string;
  label: string;
  role: Role;
  styles: TypingStyle[];
  /** Messages they will put up with, rolled inclusive. */
  patience: [number, number];
  /** Sellers: asking price as a share of item value. Buyers: opening offer as a share of the list price. */
  openPct: [number, number];
  /** Their walk-away as a share of the list price: a floor for sellers, a ceiling for buyers. */
  limitPct: [number, number];
  startMood: [number, number];
  startReal: [number, number];
  /** Overrides on top of the role's base table. */
  reactions: Partial<Record<ReactTactic, Reaction>>;
  hot: Quirk[];
  soft: Quirk[];
  questions: Question[];
  questionChance: number;
  tangents: Tangent[];
  tangentChance: number;
  moves: Move[];
  bios: string[];
  /** Sellers only: what they tend to have. Empty means anything. */
  scenes: SceneId[];
  /** Any deal with them is a loss. Reporting them is the right play. */
  scam?: boolean;
  face: FaceHints;
  lines: Record<LineBucket, string[]>;
}

export interface ItemDef {
  id: string;
  name: string;
  /** What it resells for in fair condition. */
  value: number;
  size: 'S' | 'M' | 'L';
  scene: SceneId;
  art: string;
  blurbs: string[];
}

export interface Person {
  name: string;
  archetype: string;
  role: Role;
  style: TypingStyle;
  /** Seed for the face generator, so the portrait is stable for the run. */
  face: number;
  mood: number;
  patience: number;
  realOne: number;
  /** Hidden walk-away price: floor for a seller, ceiling for a buyer. */
  limit: number;
  /** Their standing price right now: what they ask, or what they offer. */
  price: number;
  /** The list price the haggle started from. */
  ask: number;
  hot: Quirk;
  soft: Quirk;
  bio: string;
  joined: number;
  stars: number;
  /** Names of other things on their profile. Flavour. */
  alsoSelling: string[];
}

export interface Listing {
  id: number;
  itemId: string;
  title: string;
  blurb: string;
  person: Person;
  threadId: number | null;
  /** Offered only to you by someone who rates you. */
  isPrivate: boolean;
}

export type Tone = 'plain' | 'good' | 'bad' | 'rare';

export interface Msg {
  from: 'you' | 'them' | 'system';
  text: string;
  tick: number;
  tone?: Tone;
}

export type Outcome = 'open' | 'deal' | 'ghosted' | 'blocked' | 'walked' | 'scammed' | 'reported' | 'gone';

export type Pending = { kind: 'question'; id: string } | { kind: 'tangent'; id: string } | null;

export interface Thread {
  id: number;
  itemId: string;
  /** Set when the player is selling: which owned item this is about. */
  stockUid: number | null;
  person: Person;
  log: Msg[];
  outcome: Outcome;
  lastOffer: number | null;
  lastTactic: Tactic | null;
  calledBack: boolean;
  dealPrice: number | null;
  pending: Pending;
  /** Ids of questions, tangents and moves already played in this thread. */
  used: string[];
}

export interface OwnedItem {
  uid: number;
  itemId: string;
  paid: number;
}

/** Someone met earlier in the run who will remember you. */
export interface Contact {
  name: string;
  archetype: string;
  face: number;
  style: TypingStyle;
  standing: 'realOne' | 'blocked';
  /** A Real One sends one private listing, then this flips. */
  tipped: boolean;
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
  rep: number;
  scenes: Record<SceneId, { level: number; xp: number }>;
  inventory: OwnedItem[];
  listings: Listing[];
  threads: Thread[];
  contacts: Contact[];
  nextId: number;
}

export interface TacticOption {
  /** What to pass to act(): a tactic id, `ans:N`, `indulge` or `cut`. */
  key: string;
  label: string;
  /** Dollar figure this reply puts on the table, if any. */
  offer: number | null;
  enabled: boolean;
  /** Why it is greyed out. */
  why: string;
  /** The line the player will type. */
  line: string;
  /** Ticks it costs. */
  ticks: number;
  /** Wide buttons for answers and tangent choices. */
  wide: boolean;
}

export const TICKS_PER_DAY = 56;
export const DAY_NAMES = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'] as const;
/** Scene XP needed to reach level 1, 2, 3. */
export const SCENE_XP = [3, 7, 12];
