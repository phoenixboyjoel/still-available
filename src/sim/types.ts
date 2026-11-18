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

export type LineBucket = 'open' | 'bad' | 'counter' | 'neutral' | 'warm' | 'deal' | 'block' | 'callback' | 'hot' | 'soft' | 'nudge';
export const LINE_BUCKETS: LineBucket[] = ['open', 'bad', 'counter', 'neutral', 'warm', 'deal', 'block', 'callback', 'hot', 'soft', 'nudge'];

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
  /** No moustache or beard, whatever the dice say. */
  shaven?: boolean;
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
  /** First names this character can have, when the label says who they are. Everyone else draws from FIRST_NAMES. */
  names?: string[];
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
  /** Ticks they wait for your reply before nudging you and losing patience. */
  replyWindow: number;
  /** Chance they do not turn up to a meetup. */
  noShow: number;
  /** Chance they try to change the price at the door. */
  doorHaggle: number;
  /** Sellers: chance they ask you to stay and look at more once you have paid. */
  stay?: number;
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
  /** Sellers only: how honest and how careful their listings are. */
  habits?: Habits;
  /** Any deal with them is a loss. Reporting them is the right play. */
  scam?: boolean;
  face: FaceHints;
  lines: Record<LineBucket, string[]>;
}

export type Category = 'audio' | 'tech' | 'furniture' | 'decor' | 'media' | 'collectible' | 'tool' | 'appliance';
export const CATEGORIES: Category[] = ['audio', 'tech', 'furniture', 'decor', 'media', 'collectible', 'tool', 'appliance'];

export type Condition = 'rough' | 'fair' | 'good' | 'mint';
export const CONDITIONS: Condition[] = ['rough', 'fair', 'good', 'mint'];

export type Size = 'S' | 'M' | 'L';

/** How dear a kind of thing is: 1 is junk, 3 is the stuff people fly in for. */
export type Tier = 1 | 2 | 3;

export interface ItemDef {
  id: string;
  name: string;
  tier: Tier;
  /** What a genuine one resells for in good condition, clean, with nothing wrong. */
  value: number;
  size: Size;
  category: Category;
  scene: SceneId;
  art: string;
  /** Knock-offs of this exist. */
  fakeable?: boolean;
  blurbs: string[];
}

/** Something wrong with one particular item. */
export interface DefectDef {
  id: string;
  /** Reads after "it has": "a blown tweeter". */
  label: string;
  /** Button text, 12 characters at most. */
  short: string;
  /** Share of the value it takes off. */
  hit: number;
  /** Repair: ticks, parts cost, and the Scene level you need to attempt it. */
  ticks: number;
  parts: number;
  level: number;
}

/** One physical item: what the listing claims, and what is true. */
export interface ItemState {
  itemId: string;
  /** The condition the listing claims. */
  listed: Condition;
  cond: Condition;
  defects: string[];
  dirty: boolean;
  /** You scrubbed it until it shone. Only ever set by cleaning it yourself, and well. */
  spotless?: boolean;
  fake: boolean;
  /** 0..1, fixed per item: which way your price guess is off. */
  noise: number;
}

/** How a seller archetype describes what they have. Chances, 0..1. */
export interface Habits {
  /** Lists it one grade better than it is. */
  over: number;
  /** Lists it one grade worse than it is: does not know what they have. */
  under: number;
  /** Sells knock-offs, when the item has them. */
  fake: number;
  /** Has not wiped it down. */
  dirty: number;
  /** Weights for the true condition: rough, fair, good, mint. */
  cond: [number, number, number, number];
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
  /** Where in town they are. */
  zone: string;
  /** Which of the cast this is (content/regulars.ts). Missing for a passer-by. */
  regular?: string;
}

export interface Zone { id: string; name: string; x: number; y: number }

/** An appointment to hand something over. */
export interface Meetup {
  id: number;
  threadId: number;
  day: number;
  tick: number;
  zone: string;
  /** They come to your place. */
  pickup: boolean;
  state: 'set' | 'done' | 'missed';
  /** A pickup buyer has knocked. */
  rang: boolean;
}

export type MeetStage = 'door' | 'inspect' | 'cash' | 'stay' | 'juicer' | 'over';

/** The in-person scene, while it is happening. Its lines go into the thread's log. */
export interface Meeting {
  meetupId: number;
  threadId: number;
  stage: MeetStage;
  /** Index into the thread log where this scene starts. */
  from: number;
  /** The price as it stands at the door. */
  price: number;
  /** What they are trying to change it to, if they are. */
  doorPrice: number | null;
  pointed: boolean;
  /** The buyer's cash is counterfeit. */
  funny: boolean;
  /** What staying turned up. */
  juicer: { goods: ItemState; price: number } | null;
  /** What you bought will not fit in the trunk: you drive it home when you leave. */
  haulHome: boolean;
}

export interface MeetOption { key: string; label: string; enabled: boolean; why: string; hint: string }
export interface SlotOption { key: string; label: string; day: number; tick: number }

/** What happened today, for the end-of-day summary. */
export interface Ledger {
  startCash: number;
  bought: number;
  sold: number;
  spent: number;
  earned: number;
  noShows: number;
  missed: number;
  /** Ticks spent driving. */
  driven: number;
  /** Scam accounts reported. Only the first few a day earn Rep. */
  reports: number;
}

export interface Listing {
  id: number;
  itemId: string;
  goods: ItemState;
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

/** `agreed` is a price settled in chat with the handover still to come; `deal` is done. */
export type Outcome = 'open' | 'agreed' | 'deal' | 'ghosted' | 'blocked' | 'walked' | 'scammed' | 'reported' | 'gone';

export type Pending = { kind: 'question'; id: string } | { kind: 'tangent'; id: string } | null;

export interface Thread {
  id: number;
  /** You set off what they hate, or hit what they love, in this chat. It is how you learn it. */
  sawHot?: boolean;
  sawSoft?: boolean;
  /** Haggling moves you have made in this chat. Missing means none. */
  moves?: number;
  itemId: string;
  /** Set when the player is selling: which owned item this is about. */
  stockUid: number | null;
  /** Set when the player is buying: the thing on offer. */
  goods: ItemState | null;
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
  /** Today's tick by which they expect an answer, while it is your turn. */
  replyBy: number | null;
  /** You offered to drop it off: the meetup is at their place. */
  delivery: boolean;
}

export interface OwnedItem extends ItemState {
  uid: number;
  paid: number;
  /** Your asking price, or null while it is not listed. */
  price: number | null;
  /** Listing work done: better photos, a better title. */
  photos: boolean;
  title: boolean;
  where: 'shelf' | 'trunk';
  /** Buyers who have messaged about it today. */
  asks: number;
}

/** One thing in the dumpster. `cells` are the grid squares it covers; `z` is how deep (0 = bottom). */
export interface Piece {
  id: number;
  kind: 'item' | 'junk' | 'glass' | 'relic';
  /** Which kind of junk, for a junk piece. */
  junk: string | null;
  goods: ItemState | null;
  cells: [number, number][];
  z: number;
  weight: number;
  fragile: boolean;
  /** A raccoon lives in this one. */
  nest: boolean;
}

/** Something you rescued, waiting to be packed. `at` is where its shape sits in the trunk grid. */
export interface Rescued {
  id: number;
  goods: ItemState;
  rot: number;
  at: [number, number] | null;
}

/** Saturday's dumpster dive, while it is happening. */
export interface Dive {
  phase: 'dig' | 'pack';
  pile: Piece[];
  stamina: number;
  maxStamina: number;
  /** Noise made so far, and how much the guard puts up with. */
  heat: number;
  limit: number;
  raccoon: { x: number; y: number; state: 'hidden' | 'out' | 'gone' } | null;
  haul: Rescued[];
  /** You dug out a relic. */
  trinket: boolean;
  caught: boolean;
  /** What just happened, newest last. */
  said: { text: string; tone: Tone }[];
}

export type StatId = 'charm' | 'eye' | 'hustle';
export const STAT_IDS: StatId[] = ['charm', 'eye', 'hustle'];

export type FlipAction = 'clean' | 'photos' | 'title' | `fix:${string}`;

/** A line for the desk's notice panel: things that happened outside a chat. */
export interface News { text: string; tone: Tone; day: number; tick: number }

/** Someone met earlier in the run who will remember you. */
export interface Contact {
  name: string;
  archetype: string;
  face: number;
  style: TypingStyle;
  standing: 'realOne' | 'blocked';
  regular?: string;
  /** A Real One sends one private listing, then this flips. */
  tipped: boolean;
}

/** `relic`: rent is paid and you are choosing. `evicted` and `won` end the run. */
export type Phase = 'play' | 'relic' | 'evicted' | 'won';

export interface GameState {
  seed: string;
  rng: PRNG;
  /** 0 = Monday. */
  day: number;
  /** Half-hour ticks since 8:00. The day ends at TICKS_PER_DAY. */
  tick: number;
  cash: number;
  rent: number;
  rep: number;
  scenes: Record<SceneId, { level: number; xp: number }>;
  stats: Record<StatId, { level: number; xp: number }>;
  news: News[];
  inventory: OwnedItem[];
  listings: Listing[];
  threads: Thread[];
  contacts: Contact[];
  /** Which zone you are in. */
  zone: string;
  meetups: Meetup[];
  meeting: Meeting | null;
  ledger: Ledger;
  dive: Dive | null;
  /** The last day you went through the bins, or -1. */
  divedOn: number;
  /** The kit this run started from (content/kits.ts). */
  kit: string;
  /** Ids of the relics you hold, oldest first. */
  relics: string[];
  /** Levels bought of each upgrade, by id. Missing means none. */
  upgrades: Record<string, number>;
  /** Relics on the table on payday, while you choose. */
  offer: string[] | null;
  phase: Phase;
  weeksPaid: number;
  /** Every finished day's ledger, added up. `startCash` is what the run began with. */
  totals: Ledger;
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

/**
 * A day is 8:00 to 16:00. It was 56 quarter-hours until 2026-11-11, when the critic timed a run at nine hours,
 * then 24 half-hours for a day, until fewer no-shows and chats that last the night made 18 do the same work,
 * then 16 once the pawn shop (2026-11-12) meant a short Sunday was not the end.
 */
export const TICKS_PER_DAY = 16;
/** Minutes of game clock in one tick. */
export const TICK_MINUTES = 30;
export const DAY_NAMES = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'] as const;
/** Scene XP needed to reach level 1, 2, 3. */
export const SCENE_XP = [3, 7, 12];

/** What the negotiation needs to know about the player that is not in the thread. */
export interface HaggleContext {
  cash: number;
  scenes: GameState['scenes'];
  charm: number;
  hustle: number;
  /** Something you can actually see wrong with the item, for FLAW. Null if you cannot tell. */
  issue: string | null;
  /** False when a purchase would not fit on your shelves or in the trunk. */
  room: boolean;
  /** Multiplier on the ground they give, from relics. */
  concede: number;
  /** Whether reporting a scammer still earns Rep today. */
  reportPays: boolean;
}
