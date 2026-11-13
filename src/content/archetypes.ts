import type { ArchetypeDef, ReactTactic, Reaction, Role } from '../sim/types.ts';
import { estateGrandma } from './people/estate-grandma.ts';
import { firmDad } from './people/firm-dad.ts';
import { freebieSeeker } from './people/freebie-seeker.ts';
import { gearEvangelist } from './people/gear-evangelist.ts';
import { ghoster } from './people/ghoster.ts';
import { lowballer } from './people/lowballer.ts';
import { resellerShark } from './people/reseller-shark.ts';
import { scammer } from './people/scammer.ts';

/** Starting values throughout; the balance bot (step 6) tunes them. */
export const ARCHETYPES: Record<string, ArchetypeDef> = {
  firmDad, gearEvangelist, estateGrandma, resellerShark, lowballer, ghoster, freebieSeeker, scammer,
};

/** How a generic person takes each tactic. Archetypes override single rows. */
export const BASE_REACTIONS: Record<Role, Partial<Record<ReactTactic, Reaction>>> = {
  seller: {
    lowball: { mood: -1, patience: -2, real: -8, concede: 0.1 },
    fair: { mood: 0, patience: -1, real: 0, concede: 0.3 },
    split: { mood: 0, patience: -1, real: 2, concede: 0.45 },
    firm: { mood: 0, patience: -1, real: 0, concede: 0.15 },
    flatter: { mood: 1, patience: -1, real: 5, concede: 0 },
    flaw: { mood: -1, patience: -1, real: 0, concede: 0.3 },
    sob: { mood: 0, patience: -1, real: -3, concede: 0.15 },
    stall: { mood: 0, patience: -1, real: 0, concede: 0.05 },
    cashNow: { mood: 1, patience: -1, real: 3, concede: 0.25 },
  },
  buyer: {
    lowball: { mood: -1, patience: -1, real: -3, concede: 0.1 },
    fair: { mood: 0, patience: -1, real: 0, concede: 0.3 },
    split: { mood: 0, patience: -1, real: 2, concede: 0.45 },
    firm: { mood: 0, patience: -1, real: 0, concede: 0.15 },
    flatter: { mood: 1, patience: -1, real: 3, concede: 0 },
    sob: { mood: 0, patience: -1, real: -2, concede: 0.1 },
    stall: { mood: 0, patience: -1, real: 0, concede: 0.1 },
    deliver: { mood: 1, patience: 0, real: 5, concede: 0.4 },
  },
};

export function reactionFor(archetypeId: string, tactic: ReactTactic): Reaction | null {
  const a = ARCHETYPES[archetypeId];
  return a.reactions[tactic] ?? BASE_REACTIONS[a.role][tactic] ?? null;
}

/** Two-step plays: doing `next` right after `prev` changes how it lands. */
export interface Combo { prev: ReactTactic; next: ReactTactic; concedeMul: number; mood: number; note: string }
export const COMBOS: Combo[] = [
  { prev: 'flatter', next: 'fair', concedeMul: 1.4, mood: 0, note: 'Warmed up first. The offer landed softer.' },
  { prev: 'flaw', next: 'cashNow', concedeMul: 1.6, mood: 0, note: 'Flaw, then cash in hand. The classic closer.' },
  { prev: 'stall', next: 'firm', concedeMul: 1.4, mood: 0, note: 'You went quiet, then held your number.' },
  { prev: 'lowball', next: 'sob', concedeMul: 0.5, mood: -1, note: 'A sob story after a lowball rings hollow.' },
  { prev: 'flatter', next: 'lowball', concedeMul: 0.5, mood: -1, note: 'Compliment, then insult. They noticed.' },
];

/** How a hot button or soft spot bends the reaction on top of the table. */
/**
 * A chat you have answered is still there in the morning, a little shorter of patience. One you never answered
 * goes cold. Until 2026-11-12 every open chat went cold at bedtime, which in a 24-tick day threw away about 19 a run.
 */
export const OVERNIGHT = { patience: 1 };

export const HOT = { mood: -1, patience: -1, real: -15, concedeMul: 0 };
/**
 * `opener` is added on top when the loved reply is one of your first `openerMoves` moves in the chat and you have
 * not set them off first: you plainly know them, and they come most of the way at once. (Some loved replies, FIRM
 * and SPLIT, cannot be a first move at all.) It is how knowing the cast saves time. `OPENER_NOTE` is DRAFT - Joel edits.
 */
export const SOFT = { mood: 1, patience: 0, real: 10, concedeAdd: 0.4, opener: 0.5, openerMoves: 2 };
export const OPENER_NOTE = 'You led with what they like. It landed.';

/** Real One earned per answer rarity. Krillion rule: every right answer scores, deep cuts score more. */
export const RARITY_REAL = { common: 5, uncommon: 12, rare: 22, superRare: 40, wrong: -12, insult: -20 } as const;
export const RARITY_LABEL = { common: 'COMMON', uncommon: 'UNCOMMON', rare: 'RARE', superRare: 'SUPER RARE', wrong: 'WRONG', insult: 'INSULTING' } as const;
/** Scene level needed before an answer of that rarity is offered. */
export const RARITY_LEVEL = { common: 0, uncommon: 1, rare: 2, superRare: 3, wrong: 0, insult: 0 } as const;

/** Who shows up. Weights, not counts. */
export const SELLER_WEIGHTS: Record<string, number> = { firmDad: 3, gearEvangelist: 2, estateGrandma: 2, resellerShark: 2 };
export const BUYER_WEIGHTS: Record<string, number> = { lowballer: 4, ghoster: 3, freebieSeeker: 2, scammer: 1 };
export const FEED_SIZE = 8;

export const FIRST_NAMES = ['Gary', 'Dale', 'Rick', 'Doug', 'Terry', 'Randy', 'Wayne', 'Keith', 'Barb', 'Lorraine', 'Deb', 'Russ', 'Sheila', 'Marv', 'Tina', 'Lou', 'Pat', 'Jo'];
export const LAST_INITIALS = 'BCDFGHKLMPRSTW';
/** Fills the {kin} slot. */
export const KIN = ['My wife', 'My husband', 'My brother', 'My daughter', 'My neighbor'];
