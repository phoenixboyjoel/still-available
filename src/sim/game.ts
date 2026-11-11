import { ARCHETYPES, FIRST_NAMES, LAST_INITIALS } from '../content/archetypes.ts';
import { ITEMS } from '../content/items.ts';
import { PLAYER_OPEN } from '../content/lines/player.ts';
import { openingLine, roundPrice, step, tacticOptions } from './negotiation.ts';
import { PRNG } from './prng.ts';
import { TICKS_PER_DAY } from './types.ts';
import type { GameState, Listing, Person, Tactic, Thread } from './types.ts';

export const START_CASH = 150;
export const WEEK_ONE_RENT = 400;

function rollPerson(rng: PRNG, archetypeId: string, itemValue: number): Person {
  const a = ARCHETYPES[archetypeId];
  // Sellers ask over value; how far over is part of who they are.
  const ask = roundPrice(itemValue * rng.range(0.7, 1.05));
  return {
    name: `${rng.pick(FIRST_NAMES)} ${rng.pick([...LAST_INITIALS])}.`,
    archetype: archetypeId,
    face: rng.nextUint(),
    mood: rng.int(a.startMood[0], a.startMood[1]),
    patience: rng.int(a.patience[0], a.patience[1]),
    realOne: rng.int(a.startReal[0], a.startReal[1]),
    floor: roundPrice(ask * rng.range(a.floorPct[0], a.floorPct[1])),
    price: ask,
    ask,
  };
}

function rollFeed(state: GameState): void {
  const ids = state.rng.shuffle(Object.keys(ITEMS));
  state.listings = ids.map((itemId): Listing => {
    const item = ITEMS[itemId];
    const person = rollPerson(state.rng, 'firmDad', item.value);
    return {
      id: state.nextId++,
      itemId,
      title: `${item.name} - $${person.ask}`,
      blurb: state.rng.pick(item.blurbs),
      person,
      threadId: null,
    };
  });
}

export function newGame(seed: string): GameState {
  const state: GameState = {
    seed,
    rng: new PRNG(seed),
    day: 0,
    tick: 0,
    cash: START_CASH,
    rent: WEEK_ONE_RENT,
    inventory: [],
    listings: [],
    threads: [],
    nextId: 1,
  };
  rollFeed(state);
  return state;
}

export function dayOver(state: GameState): boolean {
  return state.tick >= TICKS_PER_DAY;
}

export function clockText(tick: number): string {
  const mins = 8 * 60 + Math.min(tick, TICKS_PER_DAY) * 15;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h < 10 ? '0' : ''}${h}:${m < 10 ? '0' : ''}${m}`;
}

function say(state: GameState, thread: Thread, from: 'you' | 'them' | 'system', text: string): void {
  thread.log.push({ from, text, tick: state.tick });
}

/** Message a seller. Costs one tick; returns the existing thread if there is one. */
export function openThread(state: GameState, listingId: number): Thread | null {
  const listing = state.listings.find((l) => l.id === listingId);
  if (!listing) return null;
  if (listing.threadId !== null) return state.threads.find((t) => t.id === listing.threadId) ?? null;
  if (dayOver(state)) return null;
  const thread: Thread = {
    id: state.nextId++,
    listingId,
    itemId: listing.itemId,
    person: listing.person,
    log: [],
    outcome: 'open',
    lastOffer: null,
    lastTactic: null,
    calledBack: false,
    dealPrice: null,
  };
  listing.threadId = thread.id;
  state.threads.push(thread);
  say(state, thread, 'you', PLAYER_OPEN[0]);
  state.tick += 1;
  say(state, thread, 'them', openingLine(thread, state.rng));
  return thread;
}

export function optionsFor(state: GameState, thread: Thread) {
  const opts = tacticOptions(thread, state.cash);
  if (dayOver(state)) for (const o of opts) { o.enabled = false; o.why = 'day is over'; }
  return opts;
}

/** Play one tactic in a thread. The only place cash and the clock change during a haggle. */
export function act(state: GameState, threadId: number, tactic: Tactic): boolean {
  const thread = state.threads.find((t) => t.id === threadId);
  if (!thread) return false;
  const opt = optionsFor(state, thread).find((o) => o.tactic === tactic);
  if (!opt || !opt.enabled) return false;
  const res = step(thread, opt, state.rng);
  for (const s of res.said) {
    say(state, thread, s.from, s.text);
  }
  state.tick += res.ticks;
  if (thread.outcome === 'deal' && thread.dealPrice !== null) {
    state.cash -= thread.dealPrice;
    state.inventory.push({ itemId: thread.itemId, paid: thread.dealPrice });
  }
  return true;
}

/** Morning: new clock, new feed. Open threads from yesterday go cold. */
export function nextDay(state: GameState): void {
  for (const t of state.threads) {
    if (t.outcome === 'open') {
      t.outcome = 'ghosted';
      t.log.push({ from: 'system', text: 'Went cold overnight.', tick: state.tick });
    }
  }
  state.day += 1;
  state.tick = 0;
  rollFeed(state);
}
