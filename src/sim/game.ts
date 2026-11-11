import { ARCHETYPES, BUYERS_PER_DAY, BUYER_WEIGHTS, FEED_SIZE, FIRST_NAMES, LAST_INITIALS, SELLER_WEIGHTS } from '../content/archetypes.ts';
import { ITEMS, SCENE_LABELS, STARTER_STOCK } from '../content/items.ts';
import { PLAYER_OPEN } from '../content/lines/player.ts';
import { REAL_ONE_HIGH, applyStyle, maybeDigress, openingLine, roundPrice, step, tacticOptions } from './negotiation.ts';
import type { Said } from './negotiation.ts';
import { PRNG } from './prng.ts';
import { SCENE_XP, TICKS_PER_DAY } from './types.ts';
import type { Contact, GameState, Listing, Person, SceneId, TacticOption, Thread, Tone } from './types.ts';

export const START_CASH = 150;
export const WEEK_ONE_RENT = 400;

function weighted(rng: PRNG, weights: Record<string, number>): string {
  const ids = Object.keys(weights);
  return ids[rng.weightedIndex(ids.map((id) => weights[id]))];
}

/**
 * Roll one person. `listPrice` is the item's value: a seller's ask is rolled from it, a buyer
 * haggles against it. `known` reuses the identity of someone met earlier in the run.
 */
function rollPerson(rng: PRNG, archetypeId: string, listPrice: number, known?: Contact): Person {
  const a = ARCHETYPES[archetypeId];
  const open = roundPrice(listPrice * rng.range(a.openPct[0], a.openPct[1]));
  const ask = a.role === 'seller' ? open : listPrice;
  const others = rng.shuffle(Object.values(ITEMS).map((i) => i.name)).slice(0, 3);
  return {
    name: known?.name ?? `${rng.pick(FIRST_NAMES)} ${rng.pick([...LAST_INITIALS])}.`,
    archetype: archetypeId,
    role: a.role,
    style: known?.style ?? rng.pick(a.styles),
    face: known?.face ?? rng.nextUint(),
    mood: rng.int(a.startMood[0], a.startMood[1]),
    patience: rng.int(a.patience[0], a.patience[1]),
    realOne: rng.int(a.startReal[0], a.startReal[1]),
    limit: roundPrice(ask * rng.range(a.limitPct[0], a.limitPct[1])),
    price: open,
    ask,
    hot: rng.pick(a.hot),
    soft: rng.pick(a.soft),
    bio: rng.pick(a.bios),
    joined: rng.int(2009, 2025),
    stars: a.scam ? 0 : rng.int(2, 5),
    alsoSelling: a.scam ? [] : others,
  };
}

function rollFeed(state: GameState): void {
  const rng = state.rng;
  state.listings = [];
  const taken = new Set<string>();
  const add = (archetypeId: string, known?: Contact): void => {
    const a = ARCHETYPES[archetypeId];
    const pool = Object.values(ITEMS).filter((i) => !taken.has(i.id) && (a.scenes.length === 0 || a.scenes.includes(i.scene)));
    if (pool.length === 0) return;
    const item = rng.pick(pool);
    taken.add(item.id);
    const person = rollPerson(rng, archetypeId, item.value, known);
    if (known) {
      // They already rate you, and they are offering it to you first.
      person.realOne = 75;
      person.mood = Math.max(person.mood, 1);
      person.price = person.ask = roundPrice(person.ask * 0.8);
      person.limit = roundPrice(person.limit * 0.8);
    }
    const listing: Listing = {
      id: state.nextId++, itemId: item.id, title: item.name, blurb: applyStyle(rng.pick(item.blurbs), person.style),
      person, threadId: null, isPrivate: !!known,
    };
    state.listings.push(listing);
  };
  const tip = state.contacts.find((c) => c.standing === 'realOne' && !c.tipped && ARCHETYPES[c.archetype].role === 'seller');
  if (tip) { tip.tipped = true; add(tip.archetype, tip); }
  while (state.listings.length < FEED_SIZE) {
    const before = state.listings.length;
    add(weighted(rng, SELLER_WEIGHTS));
    if (state.listings.length === before && taken.size >= Object.keys(ITEMS).length) break;
  }
}

function newThread(state: GameState, itemId: string, person: Person, stockUid: number | null): Thread {
  const thread: Thread = {
    id: state.nextId++, itemId, stockUid, person, log: [], outcome: 'open',
    lastOffer: null, lastTactic: null, calledBack: false, dealPrice: null, pending: null, used: [],
  };
  state.threads.push(thread);
  return thread;
}

/** Buyers message you first, about things you own. */
function rollBuyers(state: GameState): void {
  const rng = state.rng;
  for (let i = 0; i < BUYERS_PER_DAY && state.inventory.length > 0; i++) {
    const stock = rng.pick(state.inventory);
    const person = rollPerson(rng, weighted(rng, BUYER_WEIGHTS), ITEMS[stock.itemId].value);
    const thread = newThread(state, stock.itemId, person, stock.uid);
    say(state, thread, { from: 'them', text: openingLine(thread, rng) });
  }
}

export function newGame(seed: string): GameState {
  const state: GameState = {
    seed,
    rng: new PRNG(seed),
    day: 0,
    tick: 0,
    cash: START_CASH,
    rent: WEEK_ONE_RENT,
    rep: 0,
    scenes: { audioTech: { level: 0, xp: 0 }, home: { level: 0, xp: 0 }, vintage: { level: 0, xp: 0 }, tools: { level: 0, xp: 0 } },
    inventory: [],
    listings: [],
    threads: [],
    contacts: [],
    nextId: 1,
  };
  for (const itemId of STARTER_STOCK) state.inventory.push({ uid: state.nextId++, itemId, paid: 0 });
  rollFeed(state);
  rollBuyers(state);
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

function say(state: GameState, thread: Thread, s: Said): void {
  thread.log.push({ from: s.from, text: s.text, tick: state.tick, tone: s.tone });
}

function note(state: GameState, thread: Thread, text: string, tone: Tone): void {
  say(state, thread, { from: 'system', text, tone });
}

/** Message a seller. Costs one tick; returns the existing thread if there is one. */
export function openThread(state: GameState, listingId: number): Thread | null {
  const listing = state.listings.find((l) => l.id === listingId);
  if (!listing) return null;
  if (listing.threadId !== null) return state.threads.find((t) => t.id === listing.threadId) ?? null;
  if (dayOver(state)) return null;
  const thread = newThread(state, listing.itemId, listing.person, null);
  listing.threadId = thread.id;
  say(state, thread, { from: 'you', text: PLAYER_OPEN[0] });
  state.tick += 1;
  const said: Said[] = [{ from: 'them', text: openingLine(thread, state.rng) }];
  // The talkers start in on you straight away.
  maybeDigress(thread, state.rng, said, 0.6);
  for (const s of said) say(state, thread, s);
  return thread;
}

export function optionsFor(state: GameState, thread: Thread): TacticOption[] {
  const opts = tacticOptions(thread, state.cash, state.scenes);
  for (const o of opts) {
    if (dayOver(state)) { o.enabled = false; o.why = 'day is over'; }
    else if (o.enabled && state.tick + o.ticks > TICKS_PER_DAY && o.ticks > 1) { o.enabled = false; o.why = 'not enough day left'; }
  }
  return opts;
}

function addXp(state: GameState, thread: Thread, scene: SceneId, amount: number): void {
  const s = state.scenes[scene];
  s.xp += amount;
  while (s.level < SCENE_XP.length && s.xp >= SCENE_XP[s.level]) {
    s.level += 1;
    note(state, thread, `${SCENE_LABELS[scene]} knowledge is now level ${s.level}.`, 'rare');
  }
}

function remember(state: GameState, p: Person, standing: Contact['standing']): void {
  const existing = state.contacts.find((c) => c.name === p.name && c.face === p.face);
  if (existing) { existing.standing = standing; return; }
  state.contacts.push({ name: p.name, archetype: p.archetype, face: p.face, style: p.style, standing, tipped: false });
}

/** Everything that happens to the player when a thread closes. */
function settle(state: GameState, thread: Thread): void {
  const p = thread.person;
  const price = thread.dealPrice ?? 0;
  const stockIndex = state.inventory.findIndex((i) => i.uid === thread.stockUid);

  if (thread.outcome === 'deal') {
    if (p.role === 'seller') {
      state.cash -= price;
      state.inventory.push({ uid: state.nextId++, itemId: thread.itemId, paid: price });
    } else if (stockIndex >= 0) {
      state.cash += price;
      state.inventory.splice(stockIndex, 1);
      if (price === 0) { state.rep += 1; note(state, thread, 'You gave it away. They left a glowing review. Rep +1.', 'good'); }
    }
    if (p.realOne >= REAL_ONE_HIGH) {
      remember(state, p, 'realOne');
      if (p.role === 'seller' && state.rng.bool(0.5)) {
        const small = Object.values(ITEMS).filter((i) => i.size === 'S');
        const gift = state.rng.pick(small);
        state.inventory.push({ uid: state.nextId++, itemId: gift.id, paid: 0 });
        note(state, thread, `They threw in a ${gift.name} for free.`, 'rare');
      } else if (p.role === 'seller') {
        note(state, thread, 'They will message you first next time they have something.', 'rare');
      }
    }
  } else if (thread.outcome === 'scammed' && stockIndex >= 0) {
    const refund = Math.min(state.cash, Math.max(0, price - p.ask));
    state.cash -= refund;
    state.inventory.splice(stockIndex, 1);
    note(state, thread, `You lost the ${ITEMS[thread.itemId].name} and "refunded" $${refund}.`, 'bad');
  } else if (thread.outcome === 'blocked') {
    remember(state, p, 'blocked');
    if (thread.lastTactic !== null || thread.log.length > 0) {
      const falseReport = thread.log[thread.log.length - 1]?.text.startsWith('False report');
      if (!falseReport) { state.rep -= 1; note(state, thread, 'Blocks hurt your seller rating. Rep -1.', 'bad'); }
    }
  }

  // The item can only be sold once: everyone else asking about it is out of luck.
  if (stockIndex >= 0 && (thread.outcome === 'deal' || thread.outcome === 'scammed')) {
    for (const t of state.threads) {
      if (t !== thread && t.outcome === 'open' && t.stockUid === thread.stockUid) {
        t.outcome = 'gone';
        t.pending = null;
        note(state, t, 'You sold it to someone else.', 'plain');
      }
    }
  }
}

/** Send one reply in a thread. The only place cash, stock, rep and the clock change during a haggle. */
export function act(state: GameState, threadId: number, key: string): boolean {
  const thread = state.threads.find((t) => t.id === threadId);
  if (!thread) return false;
  const opt = optionsFor(state, thread).find((o) => o.key === key);
  if (!opt || !opt.enabled) return false;
  const res = step(thread, opt, state.rng);
  if (res.said.length === 0) return false;
  state.tick += res.ticks;
  for (const s of res.said) say(state, thread, s);
  state.rep += res.rep;
  if (res.xp) addXp(state, thread, res.xp.scene, res.xp.amount);
  if (thread.outcome !== 'open') settle(state, thread);
  return true;
}

/** Morning: new clock, new feed, new buyers. Open threads from yesterday go cold. */
export function nextDay(state: GameState): void {
  for (const t of state.threads) {
    if (t.outcome === 'open') {
      t.outcome = 'ghosted';
      t.pending = null;
      t.log.push({ from: 'system', text: 'Went cold overnight.', tick: state.tick });
    }
  }
  state.day += 1;
  state.tick = 0;
  rollFeed(state);
  rollBuyers(state);
}

/**
 * Put a specific kind of person in front of the player, bypassing the daily roll.
 * For tests, the balance bot and the debug hook; the game itself never calls it.
 */
export function spawn(state: GameState, archetypeId: string, itemId: string): Thread {
  const a = ARCHETYPES[archetypeId];
  const person = rollPerson(state.rng, archetypeId, ITEMS[itemId].value);
  if (a.role === 'seller') {
    const listing: Listing = { id: state.nextId++, itemId, title: ITEMS[itemId].name, blurb: '', person, threadId: null, isPrivate: false };
    state.listings.push(listing);
    return openThread(state, listing.id)!;
  }
  let stock = state.inventory.find((i) => i.itemId === itemId);
  if (!stock) { stock = { uid: state.nextId++, itemId, paid: 0 }; state.inventory.push(stock); }
  const thread = newThread(state, itemId, person, stock.uid);
  say(state, thread, { from: 'them', text: openingLine(thread, state.rng) });
  return thread;
}
