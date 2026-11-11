import { ARCHETYPES, BUYER_WEIGHTS, FEED_SIZE, FIRST_NAMES, LAST_INITIALS, SELLER_WEIGHTS } from '../content/archetypes.ts';
import { FLIP_TICKS, HUSTLE_SAVING, INTEREST, STAT_LABELS, STAT_XP } from '../content/flipping.ts';
import { ITEMS, SCENE_LABELS, STARTER_STOCK } from '../content/items.ts';
import { PLAYER_OPEN } from '../content/lines/player.ts';
import { REAL_ONE_HIGH, applyStyle, maybeDigress, openingLine, roundPrice, step, tacticOptions } from './negotiation.ts';
import type { Said } from './negotiation.ts';
import { PRNG } from './prng.ts';
import { claimedWorth, defectDef, fitsIn, interest, issues, plainGoods, reveal, rollGoods, roomFor, worth } from './stock.ts';
import { SCENE_XP, TICKS_PER_DAY } from './types.ts';
import type {
  Contact, FlipAction, GameState, HaggleContext, Habits, ItemState, Listing, OwnedItem, Person, SceneId, StatId, TacticOption, Thread, Tone,
} from './types.ts';

export const START_CASH = 150;
export const WEEK_ONE_RENT = 400;
const NEWS_KEPT = 12;
const PLAIN_HABITS: Habits = { over: 0, under: 0, fake: 0, dirty: 0.3, cond: [1, 2, 2, 1] };

function weighted(rng: PRNG, weights: Record<string, number>): string {
  const ids = Object.keys(weights);
  return ids[rng.weightedIndex(ids.map((id) => weights[id]))];
}

/**
 * Roll one person. For a seller `listPrice` is what the listing claims the item is worth and
 * their ask is rolled from it. For a buyer it is your sticker price; `base` is what they haggle
 * from, so pricing something over its worth does not raise what they will pay.
 * `known` reuses the identity of someone met earlier in the run.
 */
function rollPerson(rng: PRNG, archetypeId: string, listPrice: number, base = listPrice, known?: Contact): Person {
  const a = ARCHETYPES[archetypeId];
  const seller = a.role === 'seller';
  const from = seller || a.scam ? listPrice : base;
  const open = roundPrice(from * rng.range(a.openPct[0], a.openPct[1]));
  const ask = seller ? open : listPrice;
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
    limit: roundPrice((seller ? ask : from) * rng.range(a.limitPct[0], a.limitPct[1])),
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
    const goods = rollGoods(rng, item.id, a.habits ?? PLAIN_HABITS);
    const person = rollPerson(rng, archetypeId, claimedWorth(goods), undefined, known);
    if (known) {
      // They already rate you, and they are offering it to you first.
      person.realOne = 75;
      person.mood = Math.max(person.mood, 1);
      person.price = person.ask = roundPrice(person.ask * 0.8);
      person.limit = roundPrice(person.limit * 0.8);
    }
    const listing: Listing = {
      id: state.nextId++, itemId: item.id, goods, title: item.name, blurb: applyStyle(rng.pick(item.blurbs), person.style),
      person, threadId: null, isPrivate: !!known,
    };
    state.listings.push(listing);
  };
  const tip = state.contacts.find((c) => c.standing === 'realOne' && !c.tipped && ARCHETYPES[c.archetype].role === 'seller');
  if (tip) { tip.tipped = true; add(tip.archetype, tip); }
  let tries = 0;
  while (state.listings.length < FEED_SIZE && tries++ < FEED_SIZE * 4) add(weighted(rng, SELLER_WEIGHTS));
}

function newThread(state: GameState, itemId: string, person: Person, stockUid: number | null, goods: ItemState | null): Thread {
  const thread: Thread = {
    id: state.nextId++, itemId, stockUid, goods, person, log: [], outcome: 'open',
    lastOffer: null, lastTactic: null, calledBack: false, dealPrice: null, pending: null, used: [],
  };
  state.threads.push(thread);
  return thread;
}

function own(state: GameState, goods: ItemState, paid: number, where: OwnedItem['where']): OwnedItem {
  const o: OwnedItem = { ...goods, defects: [...goods.defects], uid: state.nextId++, paid, price: null, photos: false, title: false, where, asks: 0 };
  state.inventory.push(o);
  return o;
}

export function newGame(seed: string): GameState {
  const zero = () => ({ level: 0, xp: 0 });
  const state: GameState = {
    seed,
    rng: new PRNG(seed),
    day: 0,
    tick: 0,
    cash: START_CASH,
    rent: WEEK_ONE_RENT,
    rep: 0,
    scenes: { audioTech: zero(), home: zero(), vintage: zero(), tools: zero() },
    stats: { charm: zero(), eye: zero(), hustle: zero() },
    news: [],
    inventory: [],
    listings: [],
    threads: [],
    contacts: [],
    nextId: 1,
  };
  // The box of junk: sound enough, but nobody has wiped it down in years.
  for (const itemId of STARTER_STOCK) own(state, plainGoods(itemId, { listed: 'fair', cond: 'fair', dirty: true }), 0, 'shelf');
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

function say(state: GameState, thread: Thread, s: Said): void {
  thread.log.push({ from: s.from, text: s.text, tick: state.tick, tone: s.tone });
}

function note(state: GameState, thread: Thread, text: string, tone: Tone): void {
  say(state, thread, { from: 'system', text, tone });
}

function news(state: GameState, text: string, tone: Tone = 'plain'): void {
  state.news.push({ text, tone, day: state.day, tick: state.tick });
  if (state.news.length > NEWS_KEPT) state.news.shift();
}

/** Tell the player about something, in the chat it happened in if there is one. */
function tell(state: GameState, thread: Thread | null, text: string, tone: Tone): void {
  if (thread) note(state, thread, text, tone);
  news(state, text, tone);
}

function gainScene(state: GameState, thread: Thread | null, scene: SceneId, amount: number): void {
  const s = state.scenes[scene];
  s.xp += amount;
  while (s.level < SCENE_XP.length && s.xp >= SCENE_XP[s.level]) {
    s.level += 1;
    tell(state, thread, `${SCENE_LABELS[scene]} knowledge is now level ${s.level}.`, 'rare');
  }
}

function gainStat(state: GameState, thread: Thread | null, stat: StatId, amount: number): void {
  const s = state.stats[stat];
  s.xp += amount;
  while (s.level < STAT_XP.length && s.xp >= STAT_XP[s.level]) {
    s.level += 1;
    tell(state, thread, `${STAT_LABELS[stat]} is now level ${s.level}.`, 'rare');
  }
}

/** A buyer messages you about one of your listings. */
function inquire(state: GameState, o: OwnedItem, archetypeId: string): Thread {
  const sticker = o.price ?? worth(o);
  const base = Math.min(sticker, Math.round(worth(o) * INTEREST.buyerCeiling));
  const person = rollPerson(state.rng, archetypeId, sticker, base);
  const thread = newThread(state, o.itemId, person, o.uid, null);
  say(state, thread, { from: 'them', text: openingLine(thread, state.rng) });
  o.asks += 1;
  return thread;
}

/**
 * The only way the clock moves. While it does, people find your listings: the better the price,
 * the listing and your rating, the more of them write.
 */
function advance(state: GameState, ticks: number): void {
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
  }
}

/** Let time go by doing nothing. Buyers still write. Stops at the end of the day. */
export function wait(state: GameState, ticks: number): boolean {
  const n = Math.min(ticks, TICKS_PER_DAY - state.tick);
  if (n <= 0) return false;
  advance(state, n);
  return true;
}

/** Message a seller. Costs one tick; returns the existing thread if there is one. */
export function openThread(state: GameState, listingId: number): Thread | null {
  const listing = state.listings.find((l) => l.id === listingId);
  if (!listing) return null;
  if (listing.threadId !== null) return state.threads.find((t) => t.id === listing.threadId) ?? null;
  if (dayOver(state)) return null;
  const thread = newThread(state, listing.itemId, listing.person, null, listing.goods);
  listing.threadId = thread.id;
  say(state, thread, { from: 'you', text: PLAYER_OPEN[0] });
  advance(state, 1);
  const said: Said[] = [{ from: 'them', text: openingLine(thread, state.rng) }];
  // The talkers start in on you straight away.
  maybeDigress(thread, state.rng, said, 0.6);
  for (const s of said) say(state, thread, s);
  return thread;
}

function contextFor(state: GameState, thread: Thread): HaggleContext {
  const buying = thread.person.role === 'seller';
  return {
    cash: state.cash,
    scenes: state.scenes,
    charm: state.stats.charm.level,
    hustle: state.stats.hustle.level,
    issue: buying && thread.goods ? issues(state, thread.goods)[0] ?? null : null,
    room: !buying || roomFor(state, thread.itemId) !== null,
  };
}

export function optionsFor(state: GameState, thread: Thread): TacticOption[] {
  const opts = tacticOptions(thread, contextFor(state, thread));
  for (const o of opts) {
    if (dayOver(state)) { o.enabled = false; o.why = 'day is over'; }
    else if (o.enabled && state.tick + o.ticks > TICKS_PER_DAY && o.ticks > 1) { o.enabled = false; o.why = 'not enough day left'; }
  }
  return opts;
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
  const scene = ITEMS[thread.itemId].scene;

  if (thread.outcome === 'deal') {
    if (p.role === 'seller') {
      state.cash -= price;
      const goods = thread.goods ?? plainGoods(thread.itemId);
      own(state, goods, price, roomFor(state, thread.itemId) ?? 'shelf');
      const found = reveal(goods);
      if (found) note(state, thread, found.text, found.good ? 'good' : 'bad');
      gainStat(state, thread, 'eye', 1);
      gainScene(state, thread, scene, 1);
    } else if (stockIndex >= 0) {
      state.cash += price;
      state.inventory.splice(stockIndex, 1);
      if (price === 0) { state.rep += 1; note(state, thread, 'You gave it away. They left a glowing review. Rep +1.', 'good'); }
      gainStat(state, thread, 'hustle', 1);
      gainScene(state, thread, scene, 1);
    }
    gainStat(state, thread, 'charm', 1);
    if (p.realOne >= REAL_ONE_HIGH) {
      remember(state, p, 'realOne');
      if (p.role === 'seller' && state.rng.bool(0.5)) {
        const small = Object.values(ITEMS).filter((i) => i.size === 'S');
        const gift = state.rng.pick(small);
        const where = roomFor(state, gift.id);
        if (where) {
          own(state, plainGoods(gift.id, { listed: 'fair', cond: 'fair' }), 0, where);
          note(state, thread, `They threw in a ${gift.name} for free.`, 'rare');
        } else note(state, thread, `They offered you a ${gift.name} too, but you had no room.`, 'plain');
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
  const res = step(thread, opt, state.rng, contextFor(state, thread));
  if (res.said.length === 0) return false;
  advance(state, res.ticks);
  for (const s of res.said) say(state, thread, s);
  state.rep += res.rep;
  if (res.xp) gainScene(state, thread, res.xp.scene, res.xp.amount);
  if (key === 'indulge') gainStat(state, thread, 'charm', 1);
  if (key === 'flaw') gainStat(state, thread, 'eye', 1);
  if (key === 'deliver') gainStat(state, thread, 'hustle', 1);
  if (thread.outcome !== 'open') settle(state, thread);
  return true;
}

// --- Your own stock ----------------------------------------------------------------------------

export interface FlipOption {
  action: FlipAction;
  label: string;
  ticks: number;
  /** Dollars of parts. */
  parts: number;
  enabled: boolean;
  why: string;
  hint: string;
}

/** The work you can put into an item you own. */
export function flipOptions(state: GameState, o: OwnedItem): FlipOption[] {
  const save = 1 - HUSTLE_SAVING * state.stats.hustle.level;
  const cost = (ticks: number): number => Math.max(1, Math.round(ticks * save));
  const scene = ITEMS[o.itemId].scene;
  const out: FlipOption[] = [];
  const add = (action: FlipAction, label: string, ticks: number, parts: number, hint: string, needs = 0): void => {
    let why = '';
    if (o.where === 'trunk') why = 'it is in the trunk. Bring it inside first';
    else if (dayOver(state)) why = 'day is over';
    else if (state.tick + cost(ticks) > TICKS_PER_DAY) why = 'not enough day left';
    else if (state.scenes[scene].level < needs) why = `needs ${SCENE_LABELS[scene]} level ${needs}`;
    else if (parts > state.cash) why = `parts cost $${parts}`;
    out.push({ action, label, ticks: cost(ticks), parts, enabled: why === '', why, hint });
  };
  if (o.dirty) add('clean', 'CLEAN IT', FLIP_TICKS.clean, 0, 'Wipe it down. Worth more clean, and the listing looks better.');
  if (!o.photos) add('photos', 'NEW PHOTOS', FLIP_TICKS.photos, 0, 'Daylight, plain wall, no feet in shot. More people message.');
  if (!o.title) add('title', 'NEW TITLE', FLIP_TICKS.title, 0, 'Write a title people actually search for. More people message.');
  for (const id of o.defects) {
    const d = defectDef(o.itemId, id);
    if (d) add(`fix:${id}`, `FIX ${d.short}`, d.ticks, d.parts, `Repair ${d.label}. It is worth more with that gone.`, d.level);
  }
  return out;
}

export function flip(state: GameState, uid: number, action: FlipAction): boolean {
  const o = state.inventory.find((i) => i.uid === uid);
  if (!o) return false;
  const opt = flipOptions(state, o).find((f) => f.action === action);
  if (!opt || !opt.enabled) return false;
  const name = ITEMS[o.itemId].name;
  if (action === 'clean') { o.dirty = false; news(state, `Cleaned the ${name}.`, 'good'); }
  else if (action === 'photos') { o.photos = true; news(state, `New photos of the ${name}.`, 'good'); }
  else if (action === 'title') { o.title = true; news(state, `Rewrote the ${name} listing.`, 'good'); }
  else {
    const id = action.slice(4);
    o.defects = o.defects.filter((d) => d !== id);
    state.cash -= opt.parts;
    news(state, `Fixed the ${name}: no more ${defectDef(o.itemId, id)?.label.replace(/^an? /, '') ?? id}.`, 'good');
    gainScene(state, null, ITEMS[o.itemId].scene, 1);
  }
  gainStat(state, null, 'hustle', 1);
  advance(state, opt.ticks);
  return true;
}

/** List an item at a price, change the price, or take it down with null. Free. */
export function setPrice(state: GameState, uid: number, price: number | null): boolean {
  const o = state.inventory.find((i) => i.uid === uid);
  if (!o) return false;
  o.price = price === null ? null : Math.max(1, Math.min(9995, Math.round(price)));
  return true;
}

/** Carry an item between the shelves and the car. Costs one tick. */
export function moveItem(state: GameState, uid: number, where: OwnedItem['where']): boolean {
  const o = state.inventory.find((i) => i.uid === uid);
  if (!o || o.where === where || dayOver(state)) return false;
  if (!canMove(state, o, where)) return false;
  o.where = where;
  advance(state, 1);
  return true;
}

/** Whether an item you own would fit in the other place. */
export function canMove(state: GameState, o: OwnedItem, where: OwnedItem['where']): boolean {
  const i = state.inventory.indexOf(o);
  state.inventory.splice(i, 1);
  const ok = fitsIn(state, o.itemId, where);
  state.inventory.splice(i, 0, o);
  return ok;
}

/** Morning: new clock, new feed. Open threads from yesterday go cold; your listings stay up. */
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
  for (const o of state.inventory) o.asks = 0;
  rollFeed(state);
}

/**
 * Put a specific kind of person in front of the player, bypassing the daily roll.
 * For tests, the balance bot and the debug hook; the game itself never calls it.
 * A seller offers a plain good example unless `goods` says otherwise.
 */
export function spawn(state: GameState, archetypeId: string, itemId: string, goods: Partial<ItemState> = {}): Thread {
  const a = ARCHETYPES[archetypeId];
  if (a.role === 'seller') {
    const g = plainGoods(itemId, goods);
    const person = rollPerson(state.rng, archetypeId, claimedWorth(g));
    const listing: Listing = { id: state.nextId++, itemId, goods: g, title: ITEMS[itemId].name, blurb: '', person, threadId: null, isPrivate: false };
    state.listings.push(listing);
    return openThread(state, listing.id)!;
  }
  let stock = state.inventory.find((i) => i.itemId === itemId);
  if (!stock) stock = own(state, plainGoods(itemId, goods), 0, 'shelf');
  if (stock.price === null) stock.price = worth(stock);
  const thread = inquire(state, stock, archetypeId);
  stock.asks -= 1;
  return thread;
}
