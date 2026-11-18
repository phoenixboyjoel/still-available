import { ARCHETYPES, FEED_SIZE, OVERNIGHT, SELLER_WEIGHTS } from '../content/archetypes.ts';
import { FLIP_TICKS, HUSTLE_SAVING, STAT_XP } from '../content/flipping.ts';
import { DEFAULT_KIT, KITS } from '../content/kits.ts';
import { REGULARS } from '../content/regulars.ts';
import { ITEMS, SCENE_LABELS } from '../content/items.ts';
import { LANDLORD_NAME, LANDLORD_TEXTS } from '../content/lines/landlord.ts';
import { PLAYER_OPEN } from '../content/lines/player.ts';
import { PAWN, PAWNED_NOTE, RENT, REPORT_REP_PER_DAY, START_CASH } from '../content/run.ts';
import { HOME } from '../content/town.ts';
import { SATURDAY, SUNDAY, SUNDAY_RULES, WEEKEND_NOTES } from '../content/weekend.ts';
import { meetupFor, schedule } from './meetup.ts';
import { applyStyle, maybeDigress, openingLine, roundPrice, step, tacticOptions } from './negotiation.ts';
import type { Said } from './negotiation.ts';
import { PRNG } from './prng.ts';
import { relicMul, relicSum } from './relics.ts';
import { scrubResult } from './scrub.ts';
import { claimedWorth, defectDef, feedTiers, fitsIn, guess, issues, partsCost, plainGoods, rollGoods, roomFor, trunkTakesLarge, worth } from './stock.ts';
import { SCENE_XP, TICK_MINUTES, TICKS_PER_DAY } from './types.ts';
import type { Contact, FlipAction, GameState, Habits, HaggleContext, ItemDef, ItemState, Listing, OwnedItem, SceneId, StatId, TacticOption, Thread } from './types.ts';
import {
  advance, awaitReply, gainScene, gainStat, inquire, missMeetup, newLedger, newThread, news, own, pickRegular, releaseStock, rollPerson, say, settle, weighted,
} from './world.ts';

/** Commands for the desk: the feed, chats and your own stock. Town commands are in meetup.ts. */

export { START_CASH };
const PLAIN_HABITS: Habits = { over: 0, under: 0, fake: 0, dirty: 0.3, cond: [1, 2, 2, 1] };

function rollFeed(state: GameState): void {
  const rng = state.rng;
  state.listings = [];
  const taken = new Set<string>();
  const tiers = feedTiers(state);
  const add = (archetypeId: string, known?: Contact): void => {
    const a = ARCHETYPES[archetypeId];
    // One of the cast, selling the kinds of thing they always sell. A tip comes from whoever sent it.
    const regular = known ? (known.regular ? REGULARS[known.regular] ?? null : null) : pickRegular(state, archetypeId);
    const sells = (i: ItemDef): boolean => (regular && regular.cats.length > 0 ? regular.cats.includes(i.category) : a.scenes.length === 0 || a.scenes.includes(i.scene));
    // No tier roll in a junk-only week.
    let tier = tiers[1] + tiers[2] > 0 ? rng.weightedIndex(tiers) + 1 : 1;
    const has = (t: number): ItemDef[] => Object.values(ITEMS).filter((i) => i.tier === t && !taken.has(i.id) && sells(i));
    // This person may have nothing that dear left to sell: they list the next thing down.
    let pool = has(tier);
    while (pool.length === 0 && tier > 1) pool = has(--tier);
    if (pool.length === 0) return;
    const item = rng.pick(pool);
    taken.add(item.id);
    const goods = rollGoods(rng, item.id, a.habits ?? PLAIN_HABITS);
    const person = rollPerson(rng, archetypeId, claimedWorth(goods) * relicMul(state, 'buyMul'), undefined, known, regular);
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
  const full = FEED_SIZE + relicSum(state, 'feedAdd');
  const size = state.day % 7 === SUNDAY ? Math.max(1, Math.round(full * SUNDAY_RULES.feedMul)) : full;
  let tries = 0;
  while (state.listings.length < size && tries++ < full * 4) add(weighted(rng, SELLER_WEIGHTS));
}

export function newGame(seed: string, kitId: string = DEFAULT_KIT): GameState {
  const kit = KITS[kitId] ?? KITS[DEFAULT_KIT];
  const zero = () => ({ level: 0, xp: 0 });
  const state: GameState = {
    seed,
    rng: new PRNG(seed),
    day: 0,
    tick: 0,
    cash: kit.cash,
    rent: RENT[0],
    rep: kit.rep,
    scenes: { audioTech: zero(), home: zero(), vintage: zero(), tools: zero() },
    stats: { charm: zero(), eye: zero(), hustle: zero() },
    news: [],
    inventory: [],
    listings: [],
    threads: [],
    contacts: [],
    zone: HOME,
    meetups: [],
    meeting: null,
    ledger: newLedger(kit.cash),
    dive: null,
    divedOn: -1,
    kit: kit.id,
    relics: [...kit.relics],
    upgrades: {},
    offer: null,
    phase: 'play',
    weeksPaid: 0,
    totals: newLedger(kit.cash),
    nextId: 1,
  };
  // The box of junk: sound enough, but nobody has wiped it down in years.
  for (const itemId of kit.stock) own(state, plainGoods(itemId, { listed: 'fair', cond: 'fair', dirty: true }), 0, 'shelf');
  // What the kit already knows: a level, and the experience that level takes.
  for (const [id, level] of Object.entries(kit.scenes)) state.scenes[id as SceneId] = { level, xp: level > 0 ? SCENE_XP[level - 1] : 0 };
  for (const [id, level] of Object.entries(kit.stats)) state.stats[id as StatId] = { level, xp: level > 0 ? STAT_XP[level - 1] : 0 };
  rollFeed(state);
  landlordText(state);
  return state;
}

export function dayOver(state: GameState): boolean {
  return state.tick >= TICKS_PER_DAY;
}

export function clockText(tick: number): string {
  const mins = 8 * 60 + Math.min(tick, TICKS_PER_DAY) * TICK_MINUTES;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h < 10 ? '0' : ''}${h}:${m < 10 ? '0' : ''}${m}`;
}

/** Let time go by doing nothing. Buyers still write. Stops at the end of the day. */
export function wait(state: GameState, ticks: number): boolean {
  const n = Math.min(ticks, TICKS_PER_DAY - state.tick);
  if (n <= 0 || state.meeting || state.dive) return false;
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
  awaitReply(state, thread);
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
    concede: relicMul(state, 'concedeMul'),
    reportPays: state.ledger.reports < REPORT_REP_PER_DAY,
  };
}

export function optionsFor(state: GameState, thread: Thread): TacticOption[] {
  const opts = tacticOptions(thread, contextFor(state, thread));
  const stock = state.inventory.find((o) => o.uid === thread.stockUid);
  for (const o of opts) {
    if (dayOver(state)) { o.enabled = false; o.why = 'day is over'; }
    else if (o.enabled && state.tick + o.ticks > TICKS_PER_DAY && o.ticks > 1) { o.enabled = false; o.why = 'not enough day left'; }
    else if (o.enabled && o.key === 'deliver' && stock && ITEMS[stock.itemId].size === 'L' && !trunkTakesLarge(state)) { o.enabled = false; o.why = 'too big for your trunk'; }
    else if (o.enabled && o.key === 'deliver' && thread.delivery) { o.enabled = false; o.why = 'you already offered'; }
  }
  return opts;
}

/** Send one reply in a thread. A price agreed here still has to be handed over at a meetup. */
export function act(state: GameState, threadId: number, key: string): boolean {
  const thread = state.threads.find((t) => t.id === threadId);
  if (!thread || state.meeting) return false;
  const opt = optionsFor(state, thread).find((o) => o.key === key);
  if (!opt || !opt.enabled) return false;
  const res = step(thread, opt, state.rng, contextFor(state, thread));
  if (res.said.length === 0) return false;
  advance(state, res.ticks);
  for (const s of res.said) say(state, thread, s);
  state.rep += res.rep;
  if (thread.outcome === 'reported') state.ledger.reports += 1;
  if (res.xp) gainScene(state, thread, res.xp.scene, res.xp.amount);
  if (key === 'indulge') gainStat(state, thread, 'charm', 1);
  if (key === 'flaw') gainStat(state, thread, 'eye', 1);
  if (key === 'deliver') { thread.delivery = true; gainStat(state, thread, 'hustle', 1); }
  awaitReply(state, thread);
  if (thread.outcome !== 'open' && thread.outcome !== 'agreed') settle(state, thread);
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
  // Sunday is for this: everything takes half the time.
  const save = (1 - HUSTLE_SAVING * state.stats.hustle.level) * (state.day % 7 === SUNDAY ? SUNDAY_RULES.workMul : 1);
  const cost = (ticks: number): number => Math.max(1, Math.round(ticks * save));
  const scene = ITEMS[o.itemId].scene;
  const out: FlipOption[] = [];
  const add = (action: FlipAction, label: string, ticks: number, parts: number, hint: string, needs = 0): void => {
    let why = '';
    if (state.zone !== HOME) why = "you're not at home";
    else if (o.where === 'trunk') why = "it's in the trunk. Bring it inside first";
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
    if (d) add(`fix:${id}`, `FIX ${d.short}`, d.ticks * relicMul(state, 'repairMul'), partsCost(state, o.itemId, d.parts), `Repair ${d.label}. It's worth more with that gone.`, d.level);
  }
  return out;
}

/**
 * Do a job on something you own. Cleaning can be done by hand (src/sim/scrub.ts): `shine` is then the share
 * of the grime you got off, and decides whether it comes out spotless, clean, or still grimy with the time
 * gone. Left out, it is a plain wipe that always comes out clean, which is what the bots and the tests do.
 */
export function flip(state: GameState, uid: number, action: FlipAction, shine?: number): boolean {
  const o = state.inventory.find((i) => i.uid === uid);
  if (!o || state.meeting) return false;
  const opt = flipOptions(state, o).find((f) => f.action === action);
  if (!opt || !opt.enabled) return false;
  const name = ITEMS[o.itemId].name;
  if (action === 'clean') {
    const result = shine === undefined ? 'clean' : scrubResult(shine);
    if (result === 'grimy') news(state, `The ${name} is still grimy.`, 'bad');
    else {
      o.dirty = false;
      if (result === 'spotless') o.spotless = true;
      news(state, result === 'spotless' ? `The ${name} is spotless.` : `Cleaned the ${name}.`, 'good');
    }
  }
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

/** What the pawn shop gives for it: a share of the low end of your own guess, so it tells you nothing new. */
export function pawnPrice(state: GameState, o: OwnedItem): number {
  return Math.max(1, Math.round(guess(state, o, true)[0] * PAWN.rate));
}

/**
 * Why you cannot pawn just now, or '' if you can. It takes no time. Once the day is over you are as good as home,
 * wherever the clock ran out on you: the night always ends there.
 */
export function pawnBlock(state: GameState): string {
  if (state.phase !== 'play') return 'the run is over';
  if (state.meeting || state.dive) return "you're busy";
  if (state.zone !== HOME && !dayOver(state)) return "you're not at home";
  return '';
}

/** Hand an item to the pawn shop for cash on the spot. Anyone asking about it is out of luck. */
export function pawn(state: GameState, uid: number): boolean {
  const o = state.inventory.find((i) => i.uid === uid);
  if (!o || pawnBlock(state) !== '') return false;
  const got = pawnPrice(state, o);
  state.inventory.splice(state.inventory.indexOf(o), 1);
  releaseStock(state, o.uid, null, PAWNED_NOTE);
  state.cash += got;
  news(state, `Pawned the ${ITEMS[o.itemId].name} for $${got}.`, 'plain');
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

/** Carry an item between the shelves and the car. Costs one tick. Only at home. */
export function moveItem(state: GameState, uid: number, where: OwnedItem['where']): boolean {
  const o = state.inventory.find((i) => i.uid === uid);
  if (!o || o.where === where || dayOver(state) || state.zone !== HOME || state.meeting) return false;
  if (!canMove(state, o, where)) return false;
  o.where = where;
  advance(state, 1);
  return true;
}

/** The landlord's text for this morning. */
function landlordText(state: GameState): void {
  const short = Math.max(0, state.rent - state.cash);
  const line = LANDLORD_TEXTS[state.day % 7][short > 0 ? 'short' : 'ok'];
  news(state, `${LANDLORD_NAME}: ${line.replaceAll('{rent}', `$${state.rent}`).replaceAll('{short}', `$${short}`)}`, short > 0 ? 'bad' : 'plain');
}

/** Add today's ledger to the run's totals. Called once, when the day is finished with. */
export function foldLedger(state: GameState): void {
  const t = state.totals, l = state.ledger;
  t.bought += l.bought; t.sold += l.sold; t.spent += l.spent; t.earned += l.earned;
  t.noShows += l.noShows; t.missed += l.missed; t.driven += l.driven; t.reports += l.reports;
  state.ledger = newLedger(state.cash);
}

/**
 * Morning. You wake up at home with the car unloaded as far as the shelves allow. A haggle you
 * never answered goes cold; one you were in the middle of is still there, less patient. A price agreed with no time fixed is booked for first thing. Listings stay up.
 */
export function nextDay(state: GameState): void {
  foldLedger(state);
  state.meeting = null;
  state.dive = null;
  for (const m of state.meetups) if (m.state === 'set' && m.day <= state.day) missMeetup(state, m);
  for (const t of state.threads) {
    if (t.outcome === 'agreed' && !meetupFor(state, t.id)) schedule(state, t.id, 'tomorrow');
    if (t.outcome === 'open') {
      // Asking whether it is still available is not a haggle: you have to have made a move.
      const talking = t.lastTactic !== null;
      if (talking) t.person.patience -= OVERNIGHT.patience;
      if (talking && t.person.patience > 0) continue;
      t.outcome = 'ghosted';
      t.pending = null;
      t.replyBy = null;
      t.log.push({ from: 'system', text: 'Went cold overnight.', tick: state.tick });
    }
  }
  state.day += 1;
  state.tick = -relicSum(state, 'dayTicks');
  for (const t of state.threads) if (t.outcome === 'open') awaitReply(state, t);
  state.zone = HOME;
  for (const o of state.inventory) {
    o.asks = 0;
    if (o.where === 'trunk' && canMove(state, o, 'shelf')) o.where = 'shelf';
  }
  state.ledger = newLedger(state.cash);
  rollFeed(state);
  if (state.day % 7 === SATURDAY) news(state, WEEKEND_NOTES.saturday, 'rare');
  if (state.day % 7 === SUNDAY) news(state, WEEKEND_NOTES.sunday, 'rare');
  landlordText(state);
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

/**
 * Complete an agreed deal on the spot, as if the meetup went without a hitch.
 * For tests and the balance bot; the game itself always goes through a meetup.
 */
export function closeNow(state: GameState, thread: Thread): boolean {
  if (thread.outcome !== 'agreed') return false;
  thread.outcome = 'deal';
  for (const m of state.meetups) if (m.threadId === thread.id && m.state === 'set') m.state = 'done';
  settle(state, thread);
  return true;
}
