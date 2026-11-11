import { ARCHETYPES } from '../content/archetypes.ts';
import { ITEMS } from '../content/items.ts';
import { PLAYER_LINES, TACTIC_LABELS } from '../content/lines/player.ts';
import type { PRNG } from './prng.ts';
import type { LineBucket, Person, Tactic, TacticOption, Thread, TypingStyle } from './types.ts';

export const REAL_ONE_HIGH = 70;
export const REAL_ONE_LOW = 20;

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

/** Prices move in $5 steps once they are big enough for that to read as haggling. */
export function roundPrice(v: number): number {
  return v >= 40 ? Math.round(v / 5) * 5 : Math.max(1, Math.round(v));
}

/** Real Ones get under the normal floor; tourists pay over it. */
export function effectiveFloor(p: Person): number {
  const mult = p.realOne >= REAL_ONE_HIGH ? 0.8 : p.realOne <= REAL_ONE_LOW ? 1.15 : 1;
  return Math.min(p.ask, p.floor * mult);
}

export function applyStyle(text: string, style: TypingStyle): string {
  switch (style) {
    case 'caps': return text.toUpperCase();
    case 'lower': return text.toLowerCase().replace(/[.,']/g, '');
    case 'ellipses': return text.replace(/\. /g, '... ').replace(/\.$/, '...');
    default: return text;
  }
}

export function fill(template: string, thread: Thread, offer: number | null): string {
  return template
    .replaceAll('{item}', ITEMS[thread.itemId].name)
    .replaceAll('{price}', `$${thread.person.price}`)
    .replaceAll('{offer}', offer === null ? '' : `$${offer}`);
}

function theirLine(thread: Thread, bucket: LineBucket, rng: PRNG, offer: number | null): string {
  const arch = ARCHETYPES[thread.person.archetype];
  return applyStyle(fill(rng.pick(arch.lines[bucket]), thread, offer), arch.style);
}

export function offerFor(thread: Thread, tactic: Tactic): number | null {
  const price = thread.person.price;
  switch (tactic) {
    case 'lowball': return roundPrice(price * 0.55);
    case 'fair': return roundPrice(price * 0.85);
    case 'split': return thread.lastOffer === null ? null : roundPrice((thread.lastOffer + price) / 2);
    case 'accept': return price;
    default: return null;
  }
}

const ORDER: Tactic[] = ['lowball', 'fair', 'split', 'flatter', 'cashNow', 'accept', 'walk'];

/** The reply menu. Deterministic: the line shown is the line that gets sent. */
export function tacticOptions(thread: Thread, cash: number): TacticOption[] {
  return ORDER.map((tactic, i) => {
    const offer = offerFor(thread, tactic);
    let why = '';
    if (thread.outcome !== 'open') why = 'thread closed';
    else if (tactic === 'split' && thread.lastOffer === null) why = 'make an offer first';
    else if (tactic === 'split' && offer !== null && offer >= thread.person.price) why = 'nothing left to split';
    else if (offer !== null && offer > cash) why = 'not enough cash';
    const bank = PLAYER_LINES[tactic];
    const line = fill(bank[(thread.log.length + i) % bank.length], thread, offer);
    return { tactic, label: TACTIC_LABELS[tactic], offer, enabled: why === '', why, line };
  });
}

export function openingLine(thread: Thread, rng: PRNG): string {
  return theirLine(thread, 'open', rng, null);
}

export interface StepResult {
  /** Ticks this exchange cost the player. */
  ticks: number;
  /** Lines to append, in order. The caller stamps them with the clock. */
  said: { from: 'you' | 'them' | 'system'; text: string }[];
}

/**
 * One exchange: the player's tactic, then the other side's reaction.
 * Mutates the thread and its person; cash is the caller's job.
 */
export function step(thread: Thread, opt: TacticOption, rng: PRNG): StepResult {
  const p = thread.person;
  const said: StepResult['said'] = [{ from: 'you', text: opt.line }];
  const out: StepResult = { ticks: 1, said };
  if (thread.outcome !== 'open' || !opt.enabled) return { ticks: 0, said: [] };

  const close = (outcome: Thread['outcome'], bucket: LineBucket | null, note: string): StepResult => {
    if (bucket) said.push({ from: 'them', text: theirLine(thread, bucket, rng, opt.offer) });
    thread.outcome = outcome;
    said.push({ from: 'system', text: note });
    return out;
  };

  if (opt.tactic === 'accept') {
    thread.dealPrice = p.price;
    return close('deal', 'deal', `Deal: $${p.price}`);
  }

  if (opt.tactic === 'walk') {
    const comeBack = !thread.calledBack && p.mood >= 0 && p.price > effectiveFloor(p) && rng.bool(0.35 + 0.15 * p.mood);
    if (!comeBack) return close('walked', null, 'You walked away.');
    thread.calledBack = true;
    p.price = roundPrice(Math.max(effectiveFloor(p), p.price - (p.price - effectiveFloor(p)) * 0.45));
    said.push({ from: 'them', text: theirLine(thread, 'callback', rng, null) });
    thread.lastTactic = 'walk';
    return out;
  }

  const r = ARCHETYPES[p.archetype].reactions[opt.tactic];
  // Saying the same thing twice in a row wears thin: it costs more and moves them less.
  const repeat = thread.lastTactic === opt.tactic;
  p.mood = clamp(p.mood + r.mood, -3, 3);
  p.patience += r.patience - (repeat ? 1 : 0);
  p.realOne = clamp(p.realOne + r.real + rng.int(-2, 2), 0, 100);
  thread.lastTactic = opt.tactic;
  if (opt.offer !== null) thread.lastOffer = opt.offer;

  if (p.mood <= -3 || p.realOne <= 0) return close('blocked', 'block', `${p.name} blocked you.`);
  if (p.patience <= 0) return close('ghosted', null, 'Seen. No reply.');

  const floor = effectiveFloor(p);
  const moodFactor = 1 + 0.15 * p.mood;
  const concede = r.concede * (repeat ? 0.5 : 1) * moodFactor * rng.range(0.85, 1.15);
  const next = roundPrice(Math.max(floor, p.price - (p.price - floor) * concede));
  const dropped = next < p.price;
  p.price = Math.min(p.price, next);

  if (opt.offer !== null && opt.offer >= p.price) {
    thread.dealPrice = opt.offer;
    p.price = opt.offer;
    return close('deal', 'deal', `Deal: $${opt.offer}`);
  }

  const bucket: LineBucket = r.mood < 0 ? 'bad' : dropped ? 'counter' : r.mood > 0 ? 'warm' : 'neutral';
  said.push({ from: 'them', text: theirLine(thread, bucket, rng, opt.offer) });
  return out;
}
