/**
 * Balance bot. Plays week one many times as a careful first-timer and reports how often rent is
 * made. It only uses what a player can see: listed prices, its own price guesses, the reply menu.
 * Run with `npm run sim` (1000 runs) or `npm run sim -- 200`.
 */
import { ARCHETYPES } from '../src/content/archetypes.ts';
import { ITEMS } from '../src/content/items.ts';
import { RENT } from '../src/content/run.ts';
import { HOME, MEET } from '../src/content/town.ts';
import { DIVE, SATURDAY } from '../src/content/weekend.ts';
import { diveBlock, finishPacking, known, leaveDive, place, pull, pullInfo, shoo, shooBlock, startDive, trunkCols } from '../src/sim/dive.ts';
import { act, flip, flipOptions, newGame, openThread, optionsFor, setPrice, wait } from '../src/sim/game.ts';
import { agenda, drive, meetAct, meetBlock, meetOptions, schedule, slotOptions, startMeeting, travelTicks } from '../src/sim/meetup.ts';
import { guess, inspect, roomFor } from '../src/sim/stock.ts';
import { DAY_NAMES, TICKS_PER_DAY } from '../src/sim/types.ts';
import type { GameState, ItemState, Thread } from '../src/sim/types.ts';
import { endDay } from '../src/sim/week.ts';

/** How the bot plays. These are the bot's habits, not game numbers. */
const POLICY = {
  /** Pay up to this share of what it guesses a thing is worth; open on things listed under `browse`. */
  buyMax: 0.7,
  browse: 1.15,
  /** Take an offer at this share of worth; give up on a buyer under `sellWalk` after `sellTries` replies. */
  sellTake: 0.85,
  sellWalk: 0.6,
  sellTries: 4,
  /** Walk at once from a buyer whose offer is under this share of worth. */
  timeWaster: 0.15,
  /** List at this share of its guess, dropping by `markdown` each morning it has not sold. */
  sticker: 1.1,
  markdown: 0.08,
  buyTries: 6,
  /** Chats it will have open at once when buying. */
  openBuys: 2,
};

const mid = (state: GameState, g: ItemState, owned: boolean): number => { const [lo, hi] = guess(state, g, owned); return (lo + hi) / 2; };
const replies = (t: Thread): number => t.log.filter((m) => m.from === 'you').length;

function replyBuying(state: GameState, t: Thread): void {
  const opts = optionsFor(state, t).filter((o) => o.enabled);
  const send = (key: string): boolean => opts.some((o) => o.key === key) && act(state, t.id, key);
  if (t.pending?.kind === 'question') { act(state, t.id, opts[Math.floor(opts.length / 2)].key); return; }
  if (t.pending?.kind === 'tangent') { if (!send(opts[0].ticks <= 4 && state.tick < 40 ? 'indulge' : 'cut')) send('cut'); return; }
  const cap = Math.min(state.cash, mid(state, t.goods!, false) * POLICY.buyMax);
  if (t.person.price <= cap && send('accept')) return;
  const n = replies(t);
  if (n > POLICY.buyTries) { send('walk'); return; }
  // Soften them up, name the flaw, then put numbers down, never one it would regret having accepted.
  for (const key of ['flatter', 'flaw', 'fair', 'cashNow', 'split', 'sob', 'firm', 'stall'].slice(n > 2 ? 1 : 0)) {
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
  if (!o) return;
  if (t.pending) { act(state, t.id, opts[0].key); return; }
  const value = mid(state, o, true);
  // Someone offering more than the sticker is the oldest trick there is.
  if (t.person.price > t.person.ask && send('report')) return;
  if (t.person.price >= value * POLICY.sellTake && send('accept')) return;
  const n = replies(t);
  // Someone who opens at next to nothing is not going to get anywhere near it. Do not feed them.
  if (t.person.price < value * (t.calledBack ? POLICY.sellWalk : POLICY.timeWaster)) { send('walk'); return; }
  if (n >= POLICY.sellTries) { if (!(t.person.price >= value * POLICY.sellWalk && send('accept'))) send('walk'); return; }
  for (const key of ['fair', 'firm', 'split', 'flatter', 'lowball']) {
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

  const waiting = state.threads.filter((t) => t.outcome === 'open').sort((a, b) => (a.replyBy ?? 99) - (b.replyBy ?? 99))[0];
  if (waiting) { (waiting.person.role === 'seller' ? replyBuying : replySelling)(state, waiting); return true; }

  // Saturday morning, with nobody due for a while: the bins.
  if (state.day % 7 === SATURDAY && state.divedOn !== state.day && (!next || next.tick - state.tick > DIVE.ticks + 8) && state.tick < 24) {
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
  if (buys < POLICY.openBuys && state.tick < 44) {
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

interface Tally { dives: number; rescued: number }

interface Result { won: boolean; cash: number[]; bought: number; sold: number; blocked: string[]; dives: number; rescued: number; rep: number; stock: number }

function playWeek(seed: string): Result {
  const state = newGame(seed);
  const cash: number[] = [];
  const tally: Tally = { dives: 0, rescued: 0 };
  for (let day = 0; day < 7; day++) {
    // Yesterday's unsold stock gets cheaper.
    for (const o of state.inventory) if (o.price !== null && day > 0) setPrice(state, o.uid, Math.max(5, Math.round((o.price * (1 - POLICY.markdown)) / 5) * 5));
    let guard = 0;
    while (state.tick < TICKS_PER_DAY && guard++ < 600) if (!turn(state, tally)) wait(state, 1);
    while (state.meeting && guard++ < 700) playMeeting(state);
    while (state.dive && guard++ < 800) playDive(state, tally);
    cash.push(state.cash);
    if (day < 6) endDay(state);
  }
  const won = state.cash >= state.rent;
  const blocked = state.threads.filter((t) => t.outcome === 'blocked').map((t) => t.person.archetype);
  const totals = { bought: state.totals.bought + state.ledger.bought, sold: state.totals.sold + state.ledger.sold };
  return { won, cash, ...totals, blocked, dives: tally.dives, rescued: tally.rescued, rep: state.rep, stock: state.inventory.length };
}

const median = (xs: number[]): number => { const s = [...xs].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };
const mean = (xs: number[]): number => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);

// Reading argv without pulling in Node's type definitions.
const argv = (globalThis as { process?: { argv: string[] } }).process?.argv ?? [];
const runs = Math.max(1, Number(argv[2]) || 1000);
const results: Result[] = [];
for (let i = 0; i < runs; i++) results.push(playWeek(`BOT-${i}`));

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
// The item list is only here so a missing import shows up as a failed run, not a silent zero.
if (Object.keys(ITEMS).length === 0) throw new Error('no items');
