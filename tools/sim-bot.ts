/**
 * Balance bot. It only uses what a player can see: listed prices, its own price guesses, the reply
 * menu, and for the second policy what a person learns by playing (who answers to what).
 *
 * `npm run sim` plays 1000 week-ones as a careful first-timer and reports how often rent is made.
 * `npm run sim -- full` plays whole runs, to eviction or the last rent, once as the first-timer and
 * once as someone who knows the game, and prints a table week by week. A number sets the run
 * count: `npm run sim -- 200`, `npm run sim -- full 100`.
 * `npm run sim -- rent 0.87` works out a rent curve: week one stays as it is, and each later week is
 * set so that share of the knows-the-game runs reaching it can pay. It uses its own seeds, so a
 * curve it suggests can be checked honestly with `full`. Nothing is written; copy the numbers into
 * `src/content/run.ts`.
 * `npm run sim -- review` is the critic (tools/critic.ts): four bots play whole runs and it says how long a run
 * takes and marks the game GOOD, OK or SHITE on what a bot can measure.
 */
import { ARCHETYPES, RARITY_REAL } from '../src/content/archetypes.ts';
import { ITEMS } from '../src/content/items.ts';
import { RENT } from '../src/content/run.ts';
import { KITS } from '../src/content/kits.ts';
import { HOME, MEET } from '../src/content/town.ts';
import { UPGRADES } from '../src/content/upgrades.ts';
import { DIVE, SATURDAY } from '../src/content/weekend.ts';
import { diveBlock, finishPacking, known, leaveDive, place, pull, pullInfo, shoo, shooBlock, startDive, trunkCols } from '../src/sim/dive.ts';
import { act, flip, flipOptions, newGame, openThread, optionsFor, pawn, pawnPrice, setPrice, wait } from '../src/sim/game.ts';
import { agenda, drive, meetAct, meetBlock, meetOptions, schedule, slotOptions, startMeeting, travelTicks } from '../src/sim/meetup.ts';
import { guess, inspect, roomFor } from '../src/sim/stock.ts';
import { DAY_NAMES, TICKS_PER_DAY } from '../src/sim/types.ts';
import type { GameState, ItemState, Thread } from '../src/sim/types.ts';
import { buyUpgrade, nextUpgrade, upgradeBlock } from '../src/sim/upgrades.ts';
import { endDay, takeRelic } from '../src/sim/week.ts';
import { review } from './critic.ts';
import type { Player, Watch } from './critic.ts';

/** How a bot plays. These are its habits, not game numbers. */
interface Policy {
  /** Pay up to this share of what it guesses a thing is worth; open on things listed under `browse`. */
  buyMax: number;
  browse: number;
  /** Take an offer at this share of worth; give up on a buyer under `sellWalk` after `sellTries` replies. */
  sellTake: number;
  sellWalk: number;
  sellTries: number;
  /** Walk at once from a buyer whose offer is under this share of worth. */
  timeWaster: number;
  /** List at this share of its guess, dropping by `markdown` each morning it has not sold. */
  sticker: number;
  markdown: number;
  buyTries: number;
  /** Chats it will have open at once when buying. */
  openBuys: number;
  /** What it tries on a seller, in order. After two replies it drops the first. */
  buyOrder: string[];
  /** What it tries on a buyer, by who they are; `*` is everyone else. */
  sellOrder: Record<string, string[]>;
  /** A knowledge question: the middle answer on offer, or the deepest one it is offered. */
  answers: 'middle' | 'best';
  /** Listens to a ramble this long (ticks) if the day is young; otherwise cuts it short. */
  listen: number;
  /** Knows each of the cast: never uses the reply they hate, and leads with the one they love. */
  knowsPeople: boolean;
  /** Relics it wants, best first. Anything not named, it takes the first one offered. */
  relics: string[];
  /** Upgrades it will buy, best first; empty means whichever is cheapest of them all. */
  upgrades: string[];
  /** It only buys one if this share of the rent is still in hand afterwards, and only on these days of the week (0 is Monday). */
  upgradeKeep: number;
  upgradeDays: [number, number];
  /** Weeks of rent it wants behind it before it spends on one. */
  upgradeFrom: number;
  /** Tries replies in no order at all. The critic's floor: what not thinking gets you. */
  randomReplies: boolean;
  /** Takes any relic and buys any upgrade it can afford. The critic uses it to see every build. */
  randomBuild: boolean;
}

const CAREFUL: Policy = {
  buyMax: 0.7, browse: 1.15, sellTake: 0.85, sellWalk: 0.6, sellTries: 4, timeWaster: 0.15, sticker: 1.1, markdown: 0.08,
  buyTries: 6, openBuys: 2,
  buyOrder: ['flatter', 'flaw', 'fair', 'cashNow', 'split', 'sob', 'firm', 'stall'],
  sellOrder: { '*': ['fair', 'firm', 'split', 'flatter', 'lowball'] },
  answers: 'middle', listen: 4, knowsPeople: false, relics: [],
  // A first-timer only treats themself on a Monday when the whole week's rent is already in the drawer.
  upgrades: [], upgradeKeep: 1, upgradeDays: [0, 0], upgradeFrom: 0, randomReplies: false, randomBuild: false,
};

/**
 * Someone who has played a few runs. Same prices in their head, but they know the people: which
 * two replies work together, who folds if you offer to drive it over, which answer is the deep cut,
 * and which relics pay for themselves.
 */
const SHARP: Policy = {
  ...CAREFUL,
  buyTries: 8, openBuys: 3,
  buyOrder: ['flatter', 'fair', 'flaw', 'cashNow', 'split', 'firm', 'stall', 'sob'],
  sellOrder: {
    lowballer: ['stall', 'firm', 'fair', 'split'],
    ghoster: ['fair', 'deliver', 'split', 'firm'],
    freebieSeeker: ['deliver', 'flatter', 'fair', 'split'],
    '*': ['fair', 'firm', 'split', 'flatter'],
  },
  answers: 'best', listen: 8, knowsPeople: true,
  relics: ['thermos', 'hatchback', 'labelMaker', 'handshake', 'sunglasses', 'toolbox', 'gasCard', 'loupe', 'raccoon', 'burner'],
  // Buys the three that pay (a longer day, better listings, a bigger feed), early in the week while there are days
  // left to earn it back, and only with the week's rent still in hand afterwards. Tried on 2026-11-11: buying later
  // in the week, or with less left over, loses more runs than the upgrades win.
  upgrades: ['coffee', 'photo', 'alerts'], upgradeKeep: 1, upgradeDays: [0, 2], upgradeFrom: 1,
};

const POLICIES: Record<string, Policy> = { 'careful first-timer': CAREFUL, 'knows the game': SHARP };
/** The critic's four players. */
const PLAYERS: Record<Player, Policy> = {
  first: CAREFUL, knows: SHARP,
  clueless: { ...CAREFUL, randomReplies: true },
  explorer: { ...SHARP, randomBuild: true },
};

/** The bot's own dice, for the two players that choose at random. Never the game's: a run stays the run its seed says. */
let DICE = 1;
function roll(): number {
  DICE = (DICE + 0x6d2b79f5) | 0;
  let t = Math.imul(DICE ^ (DICE >>> 15), 1 | DICE);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const shuffled = <T>(xs: T[]): T[] => xs.map((x) => ({ x, k: roll() })).sort((a, b) => a.k - b.k).map((o) => o.x);
/** The policy of the run being played. */
let POLICY = CAREFUL;

/** The order to try replies in for this person, given what the bot knows about them. */
function replyOrder(t: Thread, order: string[]): string[] {
  if (POLICY.randomReplies) return shuffled(order);
  if (!POLICY.knowsPeople) return order;
  const loved = t.person.soft.tactic, hated = t.person.hot.tactic;
  return [loved, ...order.filter((k) => k !== loved)].filter((k) => k !== hated);
}

const mid = (state: GameState, g: ItemState, owned: boolean): number => { const [lo, hi] = guess(state, g, owned); return (lo + hi) / 2; };
const replies = (t: Thread): number => t.log.filter((m) => m.from === 'you').length;

/** They asked something or wandered off the subject. */
function humour(state: GameState, t: Thread): void {
  const opts = optionsFor(state, t).filter((o) => o.enabled);
  if (t.pending?.kind === 'tangent') {
    const listen = opts[0].key === 'indulge' && opts[0].ticks <= POLICY.listen && state.tick < TICKS_PER_DAY * 0.7;
    if (!(listen && act(state, t.id, 'indulge'))) act(state, t.id, 'cut');
    return;
  }
  let pick = opts[Math.floor(POLICY.randomReplies ? roll() * opts.length : opts.length / 2)];
  if (POLICY.answers === 'best' && t.pending) {
    const id = t.pending.id;
    const q = ARCHETYPES[t.person.archetype].questions.find((x) => x.id === id);
    const score = (key: string): number => RARITY_REAL[q!.answers[Number(key.slice(4))].rarity];
    if (q) pick = [...opts].sort((x, y) => score(y.key) - score(x.key))[0];
  }
  act(state, t.id, pick.key);
}

function replyBuying(state: GameState, t: Thread): void {
  const opts = optionsFor(state, t).filter((o) => o.enabled);
  const send = (key: string): boolean => opts.some((o) => o.key === key) && act(state, t.id, key);
  if (t.pending) { humour(state, t); return; }
  const cap = Math.min(state.cash, mid(state, t.goods!, false) * POLICY.buyMax);
  if (t.person.price <= cap && send('accept')) return;
  const n = replies(t);
  if (n > POLICY.buyTries) { send('walk'); return; }
  // Soften them up, name the flaw, then put numbers down, never one it would regret having accepted.
  for (const key of replyOrder(t, POLICY.buyOrder.slice(n > 2 ? 1 : 0))) {
    const o = opts.find((x) => x.key === key);
    if (!o || t.lastTactic === key) continue;
    if (o.offer !== null && o.offer > cap) continue;
    if (act(state, t.id, key)) return;
  }
  if (!send('lowball')) send('walk');
}

function replySelling(state: GameState, t: Thread): void {
  const opts = optionsFor(state, t).filter((o) => o.enabled);
  const send = (key: string): boolean => opts.some((o) => o.key === key) && act(state, t.id, key);
  const o = state.inventory.find((i) => i.uid === t.stockUid);
  // A chat about something it no longer has is a bug in the game. Walk, so the run goes on and the stall count shows it.
  if (!o) { send('walk'); return; }
  if (t.pending) { humour(state, t); return; }
  const value = mid(state, o, true);
  // Someone offering more than the sticker is the oldest trick there is.
  if (t.person.price > t.person.ask && send('report')) return;
  if (t.person.price >= value * POLICY.sellTake && send('accept')) return;
  const n = replies(t);
  // Someone who opens at next to nothing is not going to get anywhere near it. Do not feed them.
  if (t.person.price < value * (t.calledBack ? POLICY.sellWalk : POLICY.timeWaster)) { send('walk'); return; }
  if (n >= POLICY.sellTries) { if (!(t.person.price >= value * POLICY.sellWalk && send('accept'))) send('walk'); return; }
  for (const key of replyOrder(t, POLICY.sellOrder[t.person.archetype] ?? POLICY.sellOrder['*'])) {
    const x = opts.find((y) => y.key === key);
    if (!x || t.lastTactic === key) continue;
    if (x.offer !== null && x.offer < value * POLICY.sellWalk) continue;
    if (act(state, t.id, key)) return;
  }
  if (!send('stall')) send('walk');
}

function playMeeting(state: GameState): void {
  const meeting = state.meeting!;
  const t = state.threads.find((x) => x.id === meeting.threadId)!;
  const opts = meetOptions(state);
  const can = (key: string): boolean => opts.some((o) => o.key === key && o.enabled);
  const buying = t.person.role === 'seller';
  if (meeting.stage === 'door') {
    const door = meeting.doorPrice ?? meeting.price;
    const fine = buying ? door <= mid(state, t.goods!, false) * (POLICY.buyMax + 0.1)
      : door >= mid(state, state.inventory.find((i) => i.uid === t.stockUid)!, true) * POLICY.sellWalk;
    meetAct(state, fine && can('take') ? 'take' : 'hold');
  } else if (meeting.stage === 'inspect') {
    if (can('point')) meetAct(state, 'point');
    else meetAct(state, can('pay') && meeting.price <= inspect(state, t.goods!).worth * 0.85 ? 'pay' : 'walk');
  } else if (meeting.stage === 'cash') {
    meetAct(state, meeting.funny && state.stats.eye.level >= MEET.funnyEye ? 'refuse' : 'hand');
  } else if (meeting.stage === 'juicer') meetAct(state, can('buy') ? 'buy' : 'pass');
  else meetAct(state, 'leave');
}

function playDive(state: GameState, tally: Tally): void {
  const dive = state.dive!;
  if (dive.phase === 'dig') {
    const info = dive.pile.map((p) => ({ p, i: pullInfo(state, p.id)! })).filter((x) => x.i.enabled);
    const quiet = dive.limit - dive.heat > 2;
    // Things it can name and get out whole first, then whatever is cheapest to shift.
    const safe = info.filter((x) => x.i.warns.length === 0);
    const want = safe.filter((x) => (x.p.kind === 'item' && known(state, x.p)) || x.p.kind === 'relic').sort((a, b) => a.i.cost - b.i.cost)[0]
      ?? [...safe].sort((a, b) => a.i.cost - b.i.cost)[0];
    if (!quiet || !want) { leaveDive(state); return; }
    if (info.length !== safe.length && shooBlock(state) === '' && dive.stamina > 3) { shoo(state); return; }
    pull(state, want.p.id);
    return;
  }
  const best = [...dive.haul].sort((a, b) => mid(state, b.goods, true) - mid(state, a.goods, true));
  for (const h of best) {
    search: for (let rot = 0; rot < 4; rot++) for (let y = 0; y < DIVE.trunkRows; y++) for (let x = 0; x < trunkCols(state); x++) {
      if (place(state, h.id, x, y, rot)) break search;
    }
  }
  tally.rescued += dive.haul.filter((h) => h.at).length;
  finishPacking(state);
}

/** One thing a careful player would do next. Returns false when there is nothing to do but wait. */
function turn(state: GameState, tally: Tally): boolean {
  if (state.meeting) { playMeeting(state); return true; }
  if (state.dive) { playDive(state, tally); return true; }

  // Something for the run, if the rent can spare it.
  if (state.zone === HOME && state.weeksPaid >= POLICY.upgradeFrom && state.day % 7 >= POLICY.upgradeDays[0] && state.day % 7 <= POLICY.upgradeDays[1]) {
    const wants = POLICY.randomBuild ? shuffled(Object.keys(UPGRADES)) : (POLICY.upgrades.length ? POLICY.upgrades : Object.keys(UPGRADES).sort((a, b) => (nextUpgrade(state, a)?.price ?? 1e9) - (nextUpgrade(state, b)?.price ?? 1e9)));
    const id = wants.find((u) => upgradeBlock(state, u) === '' && state.cash - nextUpgrade(state, u)!.price >= state.rent * POLICY.upgradeKeep);
    if (id && buyUpgrade(state, id)) { tally.upgrades += 1; return true; }
  }

  const unbooked = state.threads.find((t) => t.outcome === 'agreed' && slotOptions(state, t).length > 0);
  if (unbooked) { schedule(state, unbooked.id, slotOptions(state, unbooked)[0].key); return true; }

  // Be where you said you would be.
  const today = agenda(state).filter((m) => m.day === state.day);
  const next = today[0];
  if (next) {
    const away = travelTicks(state, state.zone, next.zone);
    if (next.tick - state.tick - away <= 2) {
      if (state.zone !== next.zone) return drive(state, next.zone);
      if (meetBlock(state, next) === '') return startMeeting(state, next.id);
    }
  }

  const waiting = state.threads.filter((t) => t.outcome === 'open' && optionsFor(state, t).some((o) => o.enabled)).sort((a, b) => (a.replyBy ?? 99) - (b.replyBy ?? 99))[0];
  if (waiting) { (waiting.person.role === 'seller' ? replyBuying : replySelling)(state, waiting); return true; }

  // Saturday morning, with nobody due for a while: the bins.
  if (state.day % 7 === SATURDAY && state.divedOn !== state.day && (!next || next.tick - state.tick > DIVE.ticks + 4) && state.tick < TICKS_PER_DAY * 0.43) {
    if (state.zone !== DIVE.zone) return drive(state, DIVE.zone);
    if (diveBlock(state) === '') { tally.dives += 1; return startDive(state); }
  }

  if (state.zone === HOME) {
    for (const o of state.inventory) {
      if (o.where !== 'shelf') continue;
      const work = flipOptions(state, o).filter((f) => f.enabled && f.parts <= state.cash * 0.25);
      const job = work.find((f) => f.action === 'clean') ?? work.find((f) => f.action.startsWith('fix:')) ?? (o.price !== null ? work[0] : undefined);
      if (job && flip(state, o.uid, job.action)) return true;
      if (o.price === null) { setPrice(state, o.uid, Math.max(5, Math.round((mid(state, o, true) * POLICY.sticker) / 5) * 5)); return true; }
    }
  }

  const buys = state.threads.filter((t) => t.person.role === 'seller' && (t.outcome === 'open' || t.outcome === 'agreed')).length;
  if (buys < POLICY.openBuys && state.tick < TICKS_PER_DAY * 0.79) {
    const pick = state.listings
      .filter((l) => l.threadId === null && roomFor(state, l.itemId) !== null)
      .map((l) => ({ l, value: mid(state, l.goods, false) }))
      .filter((x) => x.l.person.ask <= x.value * POLICY.browse && x.l.person.ask * 0.6 <= state.cash)
      .sort((a, b) => b.value / b.l.person.ask - a.value / a.l.person.ask)[0];
    if (pick) { openThread(state, pick.l.id); return true; }
  }

  if (state.zone !== HOME && (!next || next.zone === HOME)) return drive(state, HOME);
  return false;
}

/**
 * Short on rent night: pawn just enough to pay, if pawning can cover it at all. Each time, the cheapest
 * single thing that closes the gap, or failing that the dearest. Returns whether it pawned anything.
 */
function scrape(state: GameState): boolean {
  const gap = (): number => state.rent - state.cash;
  if (gap() <= 0 || state.inventory.reduce((n, o) => n + pawnPrice(state, o), 0) < gap()) return false;
  while (gap() > 0) {
    const by = [...state.inventory].sort((a, b) => pawnPrice(state, a) - pawnPrice(state, b));
    const pick = by.find((o) => pawnPrice(state, o) >= gap()) ?? by[by.length - 1];
    if (!pick || !pawn(state, pick.uid)) return false;
  }
  return true;
}

interface Tally { dives: number; rescued: number; upgrades: number }

interface Result {
  /** Cash on each night, before any rent. */
  cash: number[];
  /** The same nights, with what the pawn shop would give for everything on top: the most rent it could pay. */
  means: number[];
  /** Weeks of rent paid. */
  weeks: number;
  /** Cash left on Monday morning after each rent paid. */
  stake: number[];
  /** Things sold in each week. */
  sales: number[];
  bought: number; sold: number; blocked: string[]; dives: number; rescued: number; rep: number; stock: number; upgrades: number;
  won: boolean;
  /** Days the bot could find nothing that moved the clock. Anything but zero is a bug, in it or the game. */
  stalls: number;
  /** Rent nights it only paid by pawning, and which weeks (0 is the first). */
  pawned: number;
  saved: number[];
}

/** One run, for `weeks` weeks or until the landlord ends it. */
function playRun(seed: string, policy: Policy, weeks: number, kit?: string, watch?: Watch): Result {
  POLICY = policy;
  DICE = [...seed].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7);
  const state = newGame(seed, kit);
  const tally: Tally = { dives: 0, rescued: 0, upgrades: 0 };
  const out: Result = { cash: [], means: [], weeks: 0, stake: [], sales: [], bought: 0, sold: 0, blocked: [], dives: 0, rescued: 0, rep: 0, stock: 0, upgrades: 0, won: false, stalls: 0, pawned: 0, saved: [] };
  let soldBefore = 0;
  for (let day = 0; day < weeks * 7; day++) {
    // Yesterday's unsold stock gets cheaper.
    for (const o of state.inventory) if (o.price !== null && day > 0) setPrice(state, o.uid, Math.max(5, Math.round((o.price * (1 - POLICY.markdown)) / 5) * 5));
    let guard = 0;
    while (state.tick < TICKS_PER_DAY && guard++ < 600) {
      const acted = turn(state, tally);
      if (!acted) wait(state, 1);
      watch?.step(state, acted);
    }
    while (state.meeting && guard++ < 700) { playMeeting(state); watch?.step(state, true); }
    while (state.dive && guard++ < 800) { playDive(state, tally); watch?.step(state, true); }
    if (state.tick < TICKS_PER_DAY) { out.stalls += 1; wait(state, TICKS_PER_DAY - state.tick); watch?.step(state, false); }
    out.cash.push(state.cash);
    out.means.push(state.cash + state.inventory.reduce((n, o) => n + pawnPrice(state, o), 0));
    watch?.night(state);
    const sunday = day % 7 === 6;
    if (sunday && scrape(state)) { out.pawned += 1; out.saved.push(Math.floor(day / 7)); }
    if (sunday) {
      const sold = state.totals.sold + state.ledger.sold;
      out.sales.push(sold - soldBefore);
      soldBefore = sold;
      // The last night of a week-one test is left unpaid, so the cash it reports is what was made.
      if (day === weeks * 7 - 1 && weeks < RENT.length) break;
    }
    if (!endDay(state)) { out.stalls += 1; break; }
    if (state.phase === 'relic') {
      const offer = state.offer ?? [];
      takeRelic(state, POLICY.randomBuild ? offer[Math.floor(roll() * offer.length)] : POLICY.relics.find((id) => offer.includes(id)) ?? offer[0]);
    }
    if (sunday && state.phase !== 'evicted') out.stake.push(state.cash);
    if (state.phase !== 'play') break;
  }
  out.weeks = state.weeksPaid;
  out.won = weeks < RENT.length ? state.cash >= state.rent : state.phase === 'won';
  out.blocked = state.threads.filter((t) => t.outcome === 'blocked').map((t) => t.person.archetype);
  out.bought = state.totals.bought + state.ledger.bought;
  out.sold = state.totals.sold + state.ledger.sold;
  out.upgrades = tally.upgrades;
  out.dives = tally.dives; out.rescued = tally.rescued; out.rep = state.rep; out.stock = state.inventory.length;
  return out;
}

const median = (xs: number[]): number => { const s = [...xs].sort((a, b) => a - b); return s[Math.floor(s.length / 2)] ?? 0; };
const at = (xs: number[], p: number): number => [...xs].sort((a, b) => a - b)[Math.floor((xs.length - 1) * p)] ?? 0;
const mean = (xs: number[]): number => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
const share = (n: number, of: number): string => `${of === 0 ? 0 : Math.round((n / of) * 100)}%`;

function reportWeekOne(runs: number): void {
  const results: Result[] = [];
  for (let i = 0; i < runs; i++) results.push(playRun(`BOT-${i}`, CAREFUL, 1));
  const wins = results.filter((r) => r.won).length;
  console.log(`${runs} week-ones, rent $${RENT[0]}: made rent ${wins} times (${((wins / runs) * 100).toFixed(1)}%)`);
  console.log(`median cash at the end of each day: ${DAY_NAMES.map((d, i) => `${d} $${median(results.map((r) => r.cash[i]))}`).join('  ')}`);
  const final = results.map((r) => r.cash[6]);
  const pct = (p: number): number => [...final].sort((a, b) => a - b)[Math.floor((final.length - 1) * p)];
  console.log(`Sunday night cash: 10th pct $${pct(0.1)}, 25th $${pct(0.25)}, median $${pct(0.5)}, 75th $${pct(0.75)}, 90th $${pct(0.9)}`);
  console.log(`per run: bought ${mean(results.map((r) => r.bought)).toFixed(1)}, sold ${mean(results.map((r) => r.sold)).toFixed(1)}, `
    + `rescued from the bins ${mean(results.map((r) => r.rescued)).toFixed(1)} (${results.filter((r) => r.dives > 0).length} dived), `
    + `unsold at the end ${mean(results.map((r) => r.stock)).toFixed(1)}, Rep ${mean(results.map((r) => r.rep)).toFixed(1)}`);
  const blocks: Record<string, number> = {};
  for (const r of results) for (const a of r.blocked) blocks[a] = (blocks[a] ?? 0) + 1;
  const ranked = Object.entries(blocks).sort((a, b) => b[1] - a[1]);
  console.log(ranked.length ? `blocked by: ${ranked.map(([a, n]) => `${ARCHETYPES[a].label} ${n}`).join(', ')}` : 'nobody blocked the bot');
  const stalls = results.reduce((n, r) => n + r.stalls, 0);
  if (stalls > 0) console.log(`STALLED ${stalls} times: the bot found nothing that moved the clock. That is a bug.`);
}

/**
 * A rent curve from the bot's own purse. Week by week: play the knows-the-game bot up to that
 * Sunday with the rents already chosen, and set the rent where `target` of the runs still alive
 * can pay it, pawning everything if they must. It read cash alone until 2026-11-13, which the pawn
 * shop had made far too low. Done twice a week, because the rent a bot is facing changes how it spends.
 */
function suggestRent(runs: number, target: number): void {
  const round = (v: number): number => Math.max(50, Math.round(v / 50) * 50);
  const original = [...RENT];
  const curve = [RENT[0]];
  for (let w = 1; w < RENT.length; w++) {
    let rent = round(curve[w - 1] * 1.4);
    let alive = 0, middle = 0;
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < w; i++) RENT[i] = curve[i];
      RENT[w] = rent;
      const cash: number[] = [];
      for (let i = 0; i < runs; i++) {
        const r = playRun(`TUNE-${i}`, SHARP, w + 1);
        if (r.sales.length > w) cash.push(r.means[w * 7 + 6]);
      }
      cash.sort((a, b) => a - b);
      if (cash.length === 0) break;
      alive = cash.length;
      middle = median(cash);
      rent = round(cash[Math.floor((cash.length - 1) * (1 - target))]);
    }
    curve.push(rent);
    console.log(`week ${w + 1}: ${alive} of ${runs} runs alive, median Sunday cash and pawn $${middle}, rent $${rent} (${share(rent, middle)} of the median)`);
  }
  for (let i = 0; i < RENT.length; i++) RENT[i] = original[i];
  console.log(`\nexport const RENT = [${curve.join(', ')}];`);
}

function reportFullRuns(runs: number): void {
  for (const [name, policy] of Object.entries(POLICIES)) {
    const results: Result[] = [];
    for (let i = 0; i < runs; i++) results.push(playRun(`BOT-${i}`, policy, RENT.length));
    const wins = results.filter((r) => r.won).length;
    console.log(`\n${name}: ${runs} full runs, won ${wins} (${((wins / runs) * 100).toFixed(1)}%), median weeks paid ${median(results.map((r) => r.weeks))}`);
    console.log('  week   rent  reached   paid  of those   Sunday cash  (25th to 75th, as rent)   left on Monday   sold');
    for (let w = 0; w < RENT.length; w++) {
      const reached = results.filter((r) => r.sales.length > w);
      if (reached.length === 0) break;
      const paid = reached.filter((r) => r.weeks > w);
      const cell = (v: string | number, n: number): string => String(v).padStart(n);
      console.log(`  ${cell(w + 1, 4)} ${cell(`$${RENT[w]}`, 6)} ${cell(reached.length, 8)} ${cell(paid.length, 6)} ${cell(share(paid.length, reached.length), 9)} `
        + `${cell(`$${median(reached.map((r) => r.cash[w * 7 + 6]))}`, 13)} ${cell(`${at(reached.map((r) => r.cash[w * 7 + 6] / RENT[w]), 0.25).toFixed(2)} to ${at(reached.map((r) => r.cash[w * 7 + 6] / RENT[w]), 0.75).toFixed(2)}`, 24)} ${cell(paid.length ? `$${median(paid.map((r) => r.stake[w] ?? 0))}` : '-', 16)} ${cell(median(reached.map((r) => r.sales[w])), 6)}`);
    }
    console.log(`  per run: bought ${mean(results.map((r) => r.bought)).toFixed(1)}, sold ${mean(results.map((r) => r.sold)).toFixed(1)}, Rep at the end ${mean(results.map((r) => r.rep)).toFixed(1)}, upgrades bought ${mean(results.map((r) => r.upgrades)).toFixed(1)}, rent nights paid by pawning ${mean(results.map((r) => r.pawned)).toFixed(2)}`);
    const stalls = results.reduce((n, r) => n + r.stalls, 0);
    if (stalls > 0) console.log(`  STALLED ${stalls} times: the bot found nothing that moved the clock. That is a bug.`);
  }
}

/** Every kit, played by the bot that knows the game: how often it pays week one, and how often it wins. */
function reportKits(runs: number): void {
  for (const k of Object.values(KITS)) {
    const results: Result[] = [];
    for (let i = 0; i < runs; i++) results.push(playRun(`BOT-${i}`, SHARP, RENT.length, k.id));
    const first = results.filter((r) => r.weeks >= 1).length;
    const wins = results.filter((r) => r.won).length;
    console.log(`${k.name.padEnd(14)} week one ${share(first, runs).padStart(4)}   won ${share(wins, runs).padStart(4)}   median weeks paid ${median(results.map((r) => r.weeks))}`);
  }
}

// Reading argv without pulling in Node's type definitions.
const args = ((globalThis as { process?: { argv: string[] } }).process?.argv ?? []).slice(2);
const full = args.includes('full');
const count = Number(args.find((a) => /^\d+$/.test(a)));
const target = Number(args.find((a) => /^0\.\d+$/.test(a)));
// `try=200,380,720,1600` plays this run of the tool against another rent curve. Nothing is written.
const tryRent = args.find((a) => a.startsWith('try='))?.slice(4).split(',').map(Number);
if (tryRent && tryRent.length === RENT.length && tryRent.every((v) => v > 0)) { for (let i = 0; i < RENT.length; i++) RENT[i] = tryRent[i]; console.log(`trying rent ${RENT.join(', ')}`); }
if (args.includes('review')) review((seed, who, watch) => playRun(seed, PLAYERS[who], RENT.length, undefined, watch), count || 200);
else if (args.includes('kits')) reportKits(count || 200);
else if (args.includes('rent')) suggestRent(count || 300, target || 0.87);
else if (full) reportFullRuns(count || 300);
else reportWeekOne(count || 1000);
// The item list is only here so a missing import shows up as a failed run, not a silent zero.
if (Object.keys(ITEMS).length === 0) throw new Error('no items');
