import { ARCHETYPES, BUYER_WEIGHTS, FIRST_NAMES, LAST_INITIALS } from '../content/archetypes.ts';
import { INTEREST, STAT_LABELS, STAT_XP } from '../content/flipping.ts';
import { ITEMS, SCENE_LABELS } from '../content/items.ts';
import { MEET_NOTES } from '../content/lines/meetup.ts';
import { HOME, MEET, ZONES } from '../content/town.ts';
import { REAL_ONE_HIGH, nudgeLine, openingLine, roundPrice } from './negotiation.ts';
import { HATE_HINTS, LOVE_HINTS, REGULARS, regularFace } from '../content/regulars.ts';
import type { RegularDef } from '../content/regulars.ts';
import { activeCombos, relicSum } from './relics.ts';
import type { Said } from './negotiation.ts';
import type { PRNG } from './prng.ts';
import { aThing, fitsIn, interest, plainGoods, reveal, roomFor, worth } from './stock.ts';
import { SCENE_XP, TICKS_PER_DAY } from './types.ts';
import type { Category, Contact, GameState, ItemState, Ledger, Meetup, OwnedItem, Person, SceneId, StatId, Thread, Tone } from './types.ts';

/**
 * The plumbing every command shares: the clock, the people, the log, and what happens to cash and
 * stock when a deal completes. Commands live in game.ts (chat, stock) and meetup.ts (town).
 */

const NEWS_KEPT = 12;

export function weighted(rng: PRNG, weights: Record<string, number>): string {
  const ids = Object.keys(weights);
  return ids[rng.weightedIndex(ids.map((id) => weights[id]))];
}

export function newLedger(cash: number): Ledger {
  return { startCash: cash, bought: 0, sold: 0, spent: 0, earned: 0, noShows: 0, missed: 0, driven: 0, reports: 0 };
}

/**
 * Roll one person. For a seller `listPrice` is what the listing claims the item is worth and
 * their ask is rolled from it. For a buyer it is your sticker price; `base` is what they haggle
 * from, so pricing something over its worth does not raise what they will pay.
 * `known` reuses the identity of someone met earlier in the run.
 */
export function rollPerson(rng: PRNG, archetypeId: string, listPrice: number, base = listPrice, known?: Contact, regular?: RegularDef | null): Person {
  const a = ARCHETYPES[archetypeId];
  const seller = a.role === 'seller';
  const from = seller || a.scam ? listPrice : base;
  const open = roundPrice(from * rng.range(a.openPct[0], a.openPct[1]));
  const ask = seller ? open : listPrice;
  // What else is on their profile is always junk; it also keeps week one dealing as it did before tiers.
  const others = rng.shuffle(Object.values(ITEMS).filter((i) => i.tier === 1).map((i) => i.name)).slice(0, 3);
  return {
    name: regular?.name ?? known?.name ?? `${rng.pick(a.names ?? FIRST_NAMES)} ${rng.pick([...LAST_INITIALS])}.`,
    archetype: archetypeId,
    role: a.role,
    style: regular?.style ?? known?.style ?? rng.pick(a.styles),
    face: regular ? regularFace(regular.id) : known?.face ?? rng.nextUint(),
    mood: rng.int(a.startMood[0], a.startMood[1]),
    patience: rng.int(a.patience[0], a.patience[1]),
    realOne: rng.int(a.startReal[0], a.startReal[1]),
    limit: roundPrice((seller ? ask : from) * rng.range(a.limitPct[0], a.limitPct[1])),
    price: open,
    ask,
    // One of the cast hates and loves what they always have. A passer-by rolls it from their type.
    hot: regular ? { id: `hot-${regular.hates}`, tactic: regular.hates, hint: HATE_HINTS[regular.hates] ?? '' } : rng.pick(a.hot),
    soft: regular ? { id: `soft-${regular.loves}`, tactic: regular.loves, hint: LOVE_HINTS[regular.loves] ?? '' } : rng.pick(a.soft),
    bio: regular?.bio ?? rng.pick(a.bios),
    joined: rng.int(2009, 2025),
    stars: a.scam ? 0 : rng.int(2, 5),
    alsoSelling: a.scam ? [] : others,
    zone: regular?.zone ?? rng.pick(ZONES).id,
    regular: regular?.id,
  };
}

/**
 * Which of the cast turns up. Nobody appears twice at once, a person who blocked you is gone for
 * the run, and so is a scam account you reported. `likes` leans toward people who want that kind
 * of thing. Null when everyone of that type is busy: then a passer-by is rolled instead.
 */
export function pickRegular(state: GameState, archetypeId: string, likes?: Category): RegularDef | null {
  const busy = new Set<string>();
  for (const l of state.listings) if (l.person.regular) busy.add(l.person.regular);
  for (const t of state.threads) if (t.person.regular && (t.outcome === 'open' || t.outcome === 'agreed' || t.outcome === 'reported')) busy.add(t.person.regular);
  for (const c of state.contacts) if (c.regular && c.standing === 'blocked') busy.add(c.regular);
  const pool = Object.values(REGULARS).filter((r) => r.archetype === archetypeId && !busy.has(r.id));
  if (pool.length === 0) return null;
  return pool[state.rng.weightedIndex(pool.map((r) => (likes && r.cats.includes(likes) ? 3 : 1)))];
}

export function newThread(state: GameState, itemId: string, person: Person, stockUid: number | null, goods: ItemState | null): Thread {
  const thread: Thread = {
    id: state.nextId++, itemId, stockUid, goods, person, log: [], outcome: 'open',
    lastOffer: null, lastTactic: null, calledBack: false, dealPrice: null, pending: null, used: [],
    replyBy: null, delivery: false,
  };
  state.threads.push(thread);
  return thread;
}

export function own(state: GameState, goods: ItemState, paid: number, where: OwnedItem['where']): OwnedItem {
  const o: OwnedItem = { ...goods, defects: [...goods.defects], uid: state.nextId++, paid, price: null, photos: false, title: false, where, asks: 0 };
  state.inventory.push(o);
  return o;
}

export function say(state: GameState, thread: Thread, s: Said): void {
  thread.log.push({ from: s.from, text: s.text, tick: state.tick, tone: s.tone });
}

export function note(state: GameState, thread: Thread, text: string, tone: Tone = 'plain'): void {
  say(state, thread, { from: 'system', text, tone });
}

export function news(state: GameState, text: string, tone: Tone = 'plain'): void {
  state.news.push({ text, tone, day: state.day, tick: state.tick });
  if (state.news.length > NEWS_KEPT) state.news.shift();
}

/** Say so when picking something up has just switched a combo on. `had` is the ids that were on before. */
export function comboNews(state: GameState, had: string[]): void {
  for (const c of activeCombos(state)) if (!had.includes(c.id)) news(state, `COMBO: ${c.name}. ${c.text}`, 'rare');
}

/** Tell the player about something, in the chat it happened in if there is one. */
export function tell(state: GameState, thread: Thread | null, text: string, tone: Tone): void {
  if (thread) note(state, thread, text, tone);
  news(state, text, tone);
}

export function gainScene(state: GameState, thread: Thread | null, scene: SceneId, amount: number): void {
  const s = state.scenes[scene];
  s.xp += amount;
  while (s.level < SCENE_XP.length && s.xp >= SCENE_XP[s.level]) {
    s.level += 1;
    tell(state, thread, `${SCENE_LABELS[scene]} knowledge is now level ${s.level}.`, 'rare');
  }
}

export function gainStat(state: GameState, thread: Thread | null, stat: StatId, amount: number): void {
  const s = state.stats[stat];
  s.xp += amount;
  while (s.level < STAT_XP.length && s.xp >= STAT_XP[s.level]) {
    s.level += 1;
    tell(state, thread, `${STAT_LABELS[stat]} is now level ${s.level}.`, 'rare');
  }
}

/** It is your turn in this chat: start their clock. */
export function awaitReply(state: GameState, thread: Thread): void {
  thread.replyBy = thread.outcome === 'open' ? state.tick + ARCHETYPES[thread.person.archetype].replyWindow : null;
}

/** A buyer messages you about one of your listings. */
export function inquire(state: GameState, o: OwnedItem, archetypeId: string): Thread {
  const sticker = o.price ?? worth(o);
  // Who writes in leans toward people who want this kind of thing, and they will pay more for it.
  const category = ITEMS[o.itemId].category;
  const regular = pickRegular(state, archetypeId, category);
  const keen = regular?.cats.includes(category) ? INTEREST.likesPay : 1;
  const base = Math.min(sticker, Math.round(worth(o) * INTEREST.buyerCeiling * keen));
  const person = rollPerson(state.rng, archetypeId, sticker, base, undefined, regular);
  const thread = newThread(state, o.itemId, person, o.uid, null);
  say(state, thread, { from: 'them', text: openingLine(thread, state.rng) });
  awaitReply(state, thread);
  o.asks += 1;
  return thread;
}

export function meetupGrace(m: Meetup): number {
  return m.pickup ? MEET.pickupGrace : MEET.grace;
}

/** You were not there. They leave, and they tell people. */
export function missMeetup(state: GameState, m: Meetup): void {
  m.state = 'missed';
  state.rep -= MEET.missedRep;
  state.ledger.missed += 1;
  const t = state.threads.find((x) => x.id === m.threadId);
  if (!t) return;
  t.outcome = 'ghosted';
  tell(state, t, `${t.person.name}: ${MEET_NOTES.missed}`, 'bad');
}

/**
 * The only way the clock moves. While it does: people find your listings, people you have left
 * waiting lose patience, and meetups you are not at go by without you.
 */
export function advance(state: GameState, ticks: number): void {
  for (let i = 0; i < ticks; i++) {
    state.tick += 1;
    if (state.tick > TICKS_PER_DAY) continue;

    for (const o of [...state.inventory]) {
      if (o.price === null || o.asks >= INTEREST.maxPerItemPerDay) continue;
      const open = state.threads.filter((t) => t.outcome === 'open' && t.stockUid === o.uid).length;
      if (open >= INTEREST.maxOpenPerItem) continue;
      if (!state.rng.bool(interest(state, o) / TICKS_PER_DAY)) continue;
      const t = inquire(state, o, weighted(state.rng, BUYER_WEIGHTS));
      news(state, `${t.person.name} messaged about your ${ITEMS[o.itemId].name}.`);
    }

    for (const t of state.threads) {
      if (t.outcome !== 'open' || t.replyBy === null || state.tick < t.replyBy || state.meeting?.threadId === t.id) continue;
      t.person.patience -= 1;
      if (t.person.patience <= 0) {
        t.outcome = 'ghosted';
        t.pending = null;
        t.replyBy = null;
        note(state, t, 'You left them waiting too long. They moved on.', 'bad');
        news(state, `${t.person.name} gave up waiting for a reply.`, 'bad');
      } else {
        say(state, t, { from: 'them', text: nudgeLine(t, state.rng) });
        awaitReply(state, t);
      }
    }

    for (const m of state.meetups) {
      if (m.state !== 'set' || m.day !== state.day || state.meeting?.meetupId === m.id) continue;
      if (m.pickup && !m.rang && state.tick >= m.tick && state.zone === HOME) {
        m.rang = true;
        const t = state.threads.find((x) => x.id === m.threadId);
        if (t) news(state, `${t.person.name} should be at your door for the ${ITEMS[t.itemId].name}. Open the MAP.`, 'rare');
      }
      if (state.tick > m.tick + meetupGrace(m)) missMeetup(state, m);
    }
  }
}

function remember(state: GameState, p: Person, standing: Contact['standing']): void {
  const existing = state.contacts.find((c) => c.name === p.name && c.face === p.face);
  if (existing) { existing.standing = standing; return; }
  state.contacts.push({ name: p.name, archetype: p.archetype, face: p.face, style: p.style, standing, tipped: false, regular: p.regular });
}

/**
 * You now own this. At home it goes on a shelf. Out in town it goes in the trunk, and if it will
 * not fit there you have to run it home. Returns false if there is nowhere at all to put it.
 */
export function acquire(state: GameState, thread: Thread, goods: ItemState, price: number): boolean {
  const away = state.zone !== HOME;
  const where = away ? (fitsIn(state, goods.itemId, 'trunk') ? 'trunk' : fitsIn(state, goods.itemId, 'shelf') ? 'shelf' : null) : roomFor(state, goods.itemId);
  if (!where) return false;
  state.cash -= price;
  state.ledger.spent += price;
  state.ledger.bought += 1;
  own(state, goods, price, where);
  if (away && where === 'shelf') {
    if (state.meeting) state.meeting.haulHome = true;
    note(state, thread, MEET_NOTES.haul);
  }
  const found = reveal(goods);
  if (found) note(state, thread, found.text, found.good ? 'good' : 'bad');
  gainStat(state, thread, 'eye', 1);
  gainScene(state, thread, ITEMS[goods.itemId].scene, 1);
  return true;
}

/** Everything else on your side of a thread that just closed for good. */
export function settle(state: GameState, thread: Thread): void {
  const p = thread.person;
  const price = thread.dealPrice ?? 0;
  const stockIndex = state.inventory.findIndex((i) => i.uid === thread.stockUid);
  thread.replyBy = null;

  if (thread.outcome === 'deal') {
    if (p.role === 'seller') {
      acquire(state, thread, thread.goods ?? plainGoods(thread.itemId), price);
    } else if (stockIndex >= 0) {
      state.cash += price;
      state.ledger.earned += price;
      state.ledger.sold += 1;
      state.inventory.splice(stockIndex, 1);
      if (price === 0) { state.rep += 1; note(state, thread, 'You gave it away. They left a glowing review. Rep +1.', 'good'); }
      gainStat(state, thread, 'hustle', 1);
      gainScene(state, thread, ITEMS[thread.itemId].scene, 1);
    }
    gainStat(state, thread, 'charm', 1);
    if (p.realOne >= REAL_ONE_HIGH) {
      remember(state, p, 'realOne');
      if (p.role === 'seller' && state.rng.bool(0.5)) {
        const gift = state.rng.pick(Object.values(ITEMS).filter((i) => i.size === 'S' && i.tier === 1));
        const where = roomFor(state, gift.id);
        if (where) {
          own(state, plainGoods(gift.id, { listed: 'fair', cond: 'fair' }), 0, state.zone !== HOME && fitsIn(state, gift.id, 'trunk') ? 'trunk' : where);
          note(state, thread, `They threw in ${aThing(gift.id)} for free.`, 'rare');
        } else note(state, thread, `They offered you ${aThing(gift.id)} too, but you had no room.`, 'plain');
      } else if (p.role === 'seller') {
        note(state, thread, 'They will message you first next time they have something.', 'rare');
      }
    }
  } else if (thread.outcome === 'scammed' && stockIndex >= 0) {
    const refund = Math.min(state.cash, Math.max(0, price - p.ask));
    state.cash -= refund;
    state.inventory.splice(stockIndex, 1);
    note(state, thread, `You lost the ${ITEMS[thread.itemId].name} and "refunded" $${refund}.`, 'bad');
  } else if (thread.outcome === 'reported') {
    gainStat(state, thread, 'eye', 2);
  } else if (thread.outcome === 'blocked') {
    remember(state, p, 'blocked');
    if (thread.lastTactic !== null || thread.log.length > 0) {
      const falseReport = thread.log[thread.log.length - 1]?.text.startsWith('False report');
      if (!falseReport && relicSum(state, 'blockRepFree') > 0) note(state, thread, "Blocked. They can't rate a number that no longer exists.", 'plain');
      else if (!falseReport) { state.rep -= 1; note(state, thread, 'Blocks hurt your seller rating. Rep -1.', 'bad'); }
    }
  }

  if (stockIndex >= 0 && (thread.outcome === 'deal' || thread.outcome === 'scammed')) releaseStock(state, thread.stockUid, thread);
}

/**
 * This item has left your hands, so everyone asking about it, or on their way for it, is out of luck
 * (all but `buyer`, the chat that took it). Call it from anywhere that takes a listed item out of the inventory.
 */
export function releaseStock(state: GameState, stockUid: number | null, buyer: Thread | null = null, why = 'You sold it to someone else.'): void {
  for (const t of state.threads) {
    if (t === buyer || t.stockUid === null || t.stockUid !== stockUid || (t.outcome !== 'open' && t.outcome !== 'agreed')) continue;
    t.outcome = 'gone';
    t.pending = null;
    t.replyBy = null;
    note(state, t, why, 'plain');
    for (const m of state.meetups) if (m.threadId === t.id && m.state === 'set') m.state = 'done';
  }
}
