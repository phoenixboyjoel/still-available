/**
 * The critic. `npm run sim -- review` has four bots play whole runs while this watches, then it says
 * how long a run takes to play and marks the game GOOD, OK or SHITE on each thing a bot can measure.
 *
 * What it cannot do: tell whether a joke lands, whether a screen reads well, or whether any of it is
 * fun. It measures the shape of a run (length, dead time, tension, whether skill and luck both show,
 * how different two runs are, what content never turns up). A SHITE here is a real problem. A GOOD
 * here only means the bones are sound.
 *
 * Every number in HUMAN and BAR is a judgment, not a measurement. Change them and the verdicts move.
 */
import { OPENER_NOTE, OVERNIGHT } from '../src/content/archetypes.ts';
import { COMBOS } from '../src/content/combos.ts';
import { ITEMS } from '../src/content/items.ts';
import { REGULARS } from '../src/content/regulars.ts';
import { RELICS } from '../src/content/relics.ts';
import { RENT } from '../src/content/run.ts';
import { UPGRADES } from '../src/content/upgrades.ts';
import { pawnPrice } from '../src/sim/game.ts';
import { activeCombos } from '../src/sim/relics.ts';
import { worth } from '../src/sim/stock.ts';
import { TICKS_PER_DAY } from '../src/sim/types.ts';
import type { GameState, Outcome } from '../src/sim/types.ts';

/**
 * How long a person takes over each thing, in seconds. Guesses, not timings: nobody has been
 * clocked playing this. TODO(joel): play one week with a stopwatch and correct these.
 */
export const HUMAN = {
  /** Characters read per second (about 180 words a minute). */
  read: 15,
  /** Characters a second while mashing: each key press types three (desk.ts), at about five presses a second. */
  mash: 15,
  /** Looking over the reply menu and picking one. */
  choose: 4,
  /** A click at the desk: open a listing, set a price, clean something, book a slot, buy an upgrade. */
  desk: 3,
  /** Scrubbing one thing clean by hand, in place of the click. */
  scrub: 10,
  /** Picking somewhere on the map and watching the drive. */
  drive: 4,
  /** One choice at a meetup, on top of reading what was said. */
  meet: 4,
  /** One pull, shoo or placed piece on Saturday. */
  dive: 3,
  /** One tick of waiting with nothing to do. */
  wait: 0.4,
  /** Looking over the feed in the morning, and the summary at night. */
  morning: 12,
  night: 6,
};

/** The bars. `good` and `ok` are [low, high] ranges or single thresholds, as each check says. */
export const BAR = {
  /** Minutes a winning run should take. */
  runMinutes: { good: [30, 75], ok: [20, 120] },
  /** Share of the clock spent with nothing to do, at most. */
  deadAir: { good: 0.2, ok: 0.35 },
  /** How many times longer the last week is to play than the first, at most. */
  bloat: { good: 1.75, ok: 2.5 },
  /** Share of runs the bot that knows the game should win. Joel chose about 1 in 3 (2026-11-11). */
  winRate: { good: [0.25, 0.45], ok: [0.15, 0.6] },
  /** Share of the run's weeks a first-timer should pay in a middling run, at least. */
  firstRunWeeks: { good: 0.5, ok: 0.25 },
  /** Extra weeks paid by knowing the game, and by thinking at all, at least, as a share of the run's weeks. */
  skillWeeks: { good: 0.18, ok: 0.09 },
  thinkWeeks: 0.04,
  /** Share of rent nights that land within a quarter of the rent either way, or are only paid by pawning, at least. */
  close: { within: 0.25, good: 0.4, ok: 0.25 },
  /** Share of all evictions that happen in the one worst week, at most. */
  wall: { good: 0.3, ok: 0.45 },
  /** Different builds per run that got three weeks in, at least. */
  builds: { good: 0.7, ok: 0.4 },
  /** Share of those runs that switch a combo on, at least. */
  combos: { good: 0.4, ok: 0.15 },
  /** Weeks between the best and worst first relic, at most. */
  relicSpread: { good: 1, ok: 2 },
  /** How alike the people in two first weeks are (0 nobody in common, 1 the same crowd). */
  crowd: { good: [0.2, 0.6], ok: [0.1, 0.75] },
  /** Things in the game that never turned up in any run, at most. */
  unused: { good: 0, ok: 3 },
  /** Share of first weeks where at least one chat goes wrong, at least. */
  wrong: { good: 0.6, ok: 0.3 },
  /** Flow. The longest stretch of a run with no deal closing, in minutes of play, at most. */
  drought: { good: 5, ok: 8 },
  /** Share of weekdays on which nothing is bought or sold, at most. */
  dud: { good: 0.1, ok: 0.25 },
  /** Share of days that end with somebody still waiting on your reply, at most. */
  cutShort: { good: 0.3, ok: 0.5 },
  /** Share of days whose last `tail` ticks are all waiting, at most. */
  trailsOff: { tail: 4, good: 0.15, ok: 0.3 },
  /** Share of chats kept overnight that end in a deal, at least. */
  carried: { good: 0.4, ok: 0.25 },
  /**
   * Share of evictions where the pawn shop would have paid the shortfall, at most. Until the pawn shop this counted
   * stock at what it was truly worth, and nine evictions in ten failed it. A bot always pawns, so this is a guard:
   * anything above zero is a bug in the bot or the game. The true-worth figure is still printed.
   */
  robbed: { good: 0.02, ok: 0.1 },
};

/** What the bot calls while it plays. */
export interface Watch {
  /** After everything the bot does; `acted` is false when it could only wait. */
  step(state: GameState, acted: boolean): void;
  /** Each night, before bed. */
  night(state: GameState): void;
}

/** What the bot hands back for a run: the part of its result the critic reads. */
export interface Played { cash: number[]; weeks: number; won: boolean; stalls: number; pawned: number; saved: number[] }

interface Seen { len: number; price: number; pending: boolean }

/** Watches one run and writes down what a person would have sat through. */
export class Recorder implements Watch {
  seconds: number[] = RENT.map(() => 0);
  ticks: number[] = RENT.map(() => 0);
  waited: number[] = RENT.map(() => 0);
  actions = 0;
  items = new Set<string>();
  people = new Set<string>();
  combos = new Set<string>();
  relics: string[] = [];
  upgrades: string[] = [];
  outcomes = new Map<number, Outcome>();
  /** Chats that had gone wrong by the first Sunday. */
  wrongWeekOne = 0;
  /** By reply: times used, and the ground it won, as a share of the asking price. */
  tactics: Record<string, { uses: number; gain: number; lost: number }> = {};
  /** The first week's crowd, and where the seconds went. */
  early = new Set<string>();
  spent = { reading: 0, choosing: 0, typing: 0, clicking: 0, waiting: 0 };
  /** Seconds and replies spent in each chat, by thread id. */
  chat = new Map<number, { secs: number; replies: number }>();
  /** Flow: when each deal closed (seconds of play), and what each day and each Sunday looked like. */
  payoffs: number[] = [];
  days: { weekday: boolean; deals: number; hanging: number; tail: number }[] = [];
  sundays: { cash: number; rent: number; stock: number; pawn: number }[] = [];
  carried = new Set<number>();
  /** Chats opened with the reply that person loves, chats where a hated one was used, and chats haggled in at all. */
  openers = new Set<number>();
  stung = new Set<number>();
  haggled = new Set<number>();
  nights = 0;
  /** Ticks of the clock, and ticks spent waiting, by time of day. */
  clockBy: number[] = Array.from({ length: TICKS_PER_DAY }, () => 0);
  waitBy: number[] = Array.from({ length: TICKS_PER_DAY }, () => 0);
  private deals = 0;
  private dealsAtDawn = 0;
  private tail = 0;
  private seen = new Map<number, Seen>();
  private clock = 0;
  private zone = '';
  private busy = false;
  private grimy = 0;
  private owned = 0;

  step(state: GameState, acted: boolean): void {
    const week = Math.min(RENT.length - 1, Math.floor(state.day / 7));
    const now = state.day * TICKS_PER_DAY + state.tick;
    const moved = Math.max(0, now - this.clock);
    this.clock = now;
    this.ticks[week] += moved;
    let spoke = false;
    const before = Object.values(this.spent).reduce((a, c) => a + c, 0);
    for (const t of state.threads) {
      const was = this.seen.get(t.id) ?? { len: 0, price: t.person.ask, pending: false };
      if (t.log.length === was.len) { was.pending = t.pending !== null; this.seen.set(t.id, was); continue; }
      let mine = false;
      const sofar = Object.values(this.spent).reduce((a, c) => a + c, 0);
      const row = this.chat.get(t.id) ?? { secs: 0, replies: 0 };
      for (const m of t.log.slice(was.len)) {
        if (m.from === 'you') { this.spent.choosing += HUMAN.choose; this.spent.typing += m.text.length / HUMAN.mash; mine = true; row.replies += 1; } else this.spent.reading += m.text.length / HUMAN.read;
      }
      // A reply that was a haggling move, not an answer to a question: what did it win?
      if (mine && !was.pending && t.lastTactic && !state.meeting) {
        const use = (this.tactics[t.lastTactic] ??= { uses: 0, gain: 0, lost: 0 });
        const won = t.person.role === 'seller' ? was.price - t.person.price : t.person.price - was.price;
        use.uses += 1;
        use.gain += won / Math.max(1, t.person.ask);
        if (t.outcome === 'ghosted' || t.outcome === 'blocked') use.lost += 1;
      }
      spoke ||= mine;
      row.secs += Object.values(this.spent).reduce((a, c) => a + c, 0) - sofar;
      this.chat.set(t.id, row);
      this.seen.set(t.id, { len: t.log.length, price: t.person.price, pending: t.pending !== null });
    }
    const busy = state.meeting !== null || state.dive !== null;
    // Fewer grimy things and the same stock: something was cleaned, which a person does by hand.
    const grimy = state.inventory.filter((o) => o.dirty).length;
    if (!acted) { this.waited[week] += moved; this.spent.waiting += moved * HUMAN.wait; } else {
      this.actions += 1;
      if (state.dive) this.spent.clicking += HUMAN.dive;
      else if (state.meeting || this.busy) this.spent.choosing += HUMAN.meet;
      else if (state.zone !== this.zone) this.spent.clicking += HUMAN.drive;
      else if (!spoke) this.spent.clicking += state.inventory.length === this.owned && grimy < this.grimy ? HUMAN.scrub : HUMAN.desk;
    }
    this.busy = busy;
    this.zone = state.zone;
    this.grimy = grimy;
    this.owned = state.inventory.length;
    if (moved <= TICKS_PER_DAY) for (let k = 0; k < moved; k++) {
      const at = Math.min(TICKS_PER_DAY - 1, Math.max(0, state.tick - 1 - k));
      this.clockBy[at] += 1;
      if (!acted) this.waitBy[at] += 1;
    }
    this.tail = acted ? 0 : this.tail + moved;
    const deals = state.totals.sold + state.ledger.sold + state.totals.bought + state.ledger.bought;
    if (deals > this.deals) this.payoffs.push(Object.values(this.spent).reduce((a, c) => a + c, 0));
    this.deals = deals;
    this.seconds[week] += Object.values(this.spent).reduce((a, c) => a + c, 0) - before;
  }

  night(state: GameState): void {
    const week = Math.min(RENT.length - 1, Math.floor(state.day / 7));
    this.seconds[week] += HUMAN.morning + HUMAN.night;
    this.spent.reading += HUMAN.morning + HUMAN.night;
    for (const o of state.inventory) this.items.add(o.itemId);
    const open = state.threads.filter((t) => t.outcome === 'open');
    this.days.push({ weekday: state.day % 7 < 5, deals: this.deals - this.dealsAtDawn, hanging: open.filter((t) => t.log[t.log.length - 1]?.from !== 'you').length, tail: this.tail });
    this.dealsAtDawn = this.deals;
    this.tail = 0;
    this.nights += 1;
    for (const t of open) if (t.lastTactic !== null && t.person.patience > OVERNIGHT.patience) this.carried.add(t.id);
    if (state.day % 7 === 6) this.sundays.push({ cash: state.cash, rent: state.rent, stock: state.inventory.reduce((n, o) => n + worth(o), 0), pawn: state.inventory.reduce((n, o) => n + pawnPrice(state, o), 0) });
    for (const t of state.threads) {
      if (t.person.regular) { this.people.add(t.person.regular); if (state.day < 7) this.early.add(t.person.regular); }
      if (t.outcome === 'deal') this.items.add(t.itemId);
      this.outcomes.set(t.id, t.outcome);
      if (t.lastTactic !== null) this.haggled.add(t.id);
      if (t.sawHot) this.stung.add(t.id);
      if (t.log.some((m) => m.from === 'system' && m.text === OPENER_NOTE)) this.openers.add(t.id);
    }
    for (const c of activeCombos(state)) this.combos.add(c.id);
    this.relics = [...state.relics];
    this.upgrades = Object.entries(state.upgrades).filter(([, n]) => n > 0).map(([id, n]) => `${id}${n}`);
    if (state.day === 6) this.wrongWeekOne = [...this.outcomes.values()].filter((o) => o === 'ghosted' || o === 'blocked' || o === 'scammed').length + state.ledger.noShows + state.totals.noShows;
  }

  minutes(): number { return this.seconds.reduce((a, b) => a + b, 0) / 60; }
}

type Mark = 'GOOD' | 'OK' | 'SHITE';
interface Line { mark: Mark; name: string; found: string; bar: string }

const median = (xs: number[]): number => { const s = [...xs].sort((a, b) => a - b); return s[Math.floor(s.length / 2)] ?? 0; };
const mean = (xs: number[]): number => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
const pct = (v: number): string => `${Math.round(v * 100)}%`;
const inside = (v: number, r: number[]): boolean => v >= r[0] && v <= r[1];
const band = (v: number, bar: { good: number[]; ok: number[] }): Mark => (inside(v, bar.good) ? 'GOOD' : inside(v, bar.ok) ? 'OK' : 'SHITE');
const atMost = (v: number, bar: { good: number; ok: number }): Mark => (v <= bar.good ? 'GOOD' : v <= bar.ok ? 'OK' : 'SHITE');
const atLeast = (v: number, bar: { good: number; ok: number }): Mark => (v >= bar.good ? 'GOOD' : v >= bar.ok ? 'OK' : 'SHITE');
const overlap = (a: Set<string>, b: Set<string>): number => { let both = 0; for (const x of a) if (b.has(x)) both += 1; return both / Math.max(1, a.size + b.size - both); };

interface Run { r: Played; log: Recorder }
export type Player = 'first' | 'knows' | 'clueless' | 'explorer';

/** Play `runs` whole runs as each kind of player and print the review. */
export function review(play: (seed: string, who: Player, watch: Watch) => Played, runs: number): void {
  const games = {} as Record<Player, Run[]>;
  for (const who of ['first', 'knows', 'clueless', 'explorer'] as Player[]) {
    games[who] = [];
    for (let i = 0; i < runs; i++) { const log = new Recorder(); games[who].push({ r: play(`REVIEW-${i}`, who, log), log }); }
  }
  const { first, knows, clueless, explorer } = games;
  const lines: Line[] = [];
  const say = (mark: Mark, name: string, found: string, bar: string): void => { lines.push({ mark, name, found, bar }); };
  const weeksOf = (g: Run[]): number => mean(g.map((x) => x.r.weeks));

  // --- Playtime.
  const wins = knows.filter((x) => x.r.won);
  const winMin = median(wins.map((x) => x.log.minutes()));
  const b = BAR.runMinutes;
  say(wins.length ? band(winMin, b) : 'SHITE', 'RUN LENGTH', wins.length ? `a winning run takes about ${Math.round(winMin)} minutes` : 'nobody won a run', `${b.good[0]} to ${b.good[1]} min`);

  const all = [...knows, ...first];
  const dead = all.reduce((n, x) => n + x.log.waited.reduce((a, c) => a + c, 0), 0) / Math.max(1, all.reduce((n, x) => n + x.log.ticks.reduce((a, c) => a + c, 0), 0));
  say(atMost(dead, BAR.deadAir), 'DEAD AIR', `${pct(dead)} of the clock is spent waiting with nothing to do`, `${pct(BAR.deadAir.good)} at most`);

  const perWeek = RENT.map((_, w) => median(knows.filter((x) => x.r.weeks >= w + 1 || (x.r.weeks === w && x.log.ticks[w] > 0)).map((x) => x.log.seconds[w] / 60)));
  const reached = perWeek.filter((m) => m > 0);
  const bloat = reached.length > 1 ? reached[reached.length - 1] / reached[0] : 1;
  say(atMost(bloat, BAR.bloat), 'PACE', `the last week takes ${bloat.toFixed(1)}x as long to play as the first`, `${BAR.bloat.good}x at most`);

  // --- Difficulty and skill.
  const winRate = wins.length / runs;
  say(band(winRate, BAR.winRate), 'WIN RATE', `someone who knows the game wins ${pct(winRate)} of runs`, `${pct(BAR.winRate.good[0])} to ${pct(BAR.winRate.good[1])}`);

  const firstWeeks = median(first.map((x) => x.r.weeks));
  const firstOne = first.filter((x) => x.r.weeks >= 1).length / runs;
  say(atLeast(firstWeeks / RENT.length, BAR.firstRunWeeks), 'FIRST RUNS', `a careful first-timer pays ${firstWeeks} weeks of rent in a middling run (${pct(firstOne)} pay week one, ${pct(first.filter((x) => x.r.won).length / runs)} win)`, `${Math.ceil(BAR.firstRunWeeks.good * RENT.length)} of the ${RENT.length} weeks or more`);

  const skill = weeksOf(knows) - weeksOf(first), think = weeksOf(first) - weeksOf(clueless);
  say(think / RENT.length < BAR.thinkWeeks ? 'SHITE' : atLeast(skill / RENT.length, BAR.skillWeeks), 'SKILL SHOWS',
    `weeks paid: replies picked at random ${weeksOf(clueless).toFixed(1)}, careful ${weeksOf(first).toFixed(1)}, knows the game ${weeksOf(knows).toFixed(1)}; wins ${pct(clueless.filter((x) => x.r.won).length / runs)}, ${pct(first.filter((x) => x.r.won).length / runs)}, ${pct(winRate)}`,
    `+${(BAR.thinkWeeks * RENT.length).toFixed(1)} weeks for thinking, +${(BAR.skillWeeks.good * RENT.length).toFixed(1)} for knowing`);

  const per = (g: Run[], f: (x: Run) => number): string => pct(g.reduce((n, x) => n + f(x), 0) / Math.max(1, g.reduce((n, x) => n + x.log.haggled.size, 0)));
  const knowing = `of chats haggled in, opened on the loved reply: careful ${per(first, (x) => x.log.openers.size)}, knows the game ${per(knows, (x) => x.log.openers.size)}; hit a hated one: ${per(first, (x) => x.log.stung.size)}, ${per(knows, (x) => x.log.stung.size)}`;

  // --- Tension.
  let nights = 0, close = 0, romps = 0;
  const deaths = RENT.map(() => 0);
  for (const x of knows) {
    for (let w = 0; w <= Math.min(x.r.weeks, RENT.length - 1); w++) {
      const cash = x.r.cash[w * 7 + 6];
      if (cash === undefined) continue;
      nights += 1;
      const gap = (cash - RENT[w]) / RENT[w];
      if (Math.abs(gap) <= BAR.close.within || x.r.saved.includes(w)) close += 1;
      if (gap > 1) romps += 1;
    }
    if (!x.r.won && x.r.weeks < RENT.length) deaths[x.r.weeks] += 1;
  }
  say(atLeast(close / Math.max(1, nights), BAR.close), 'CLOSE CALLS', `${pct(close / Math.max(1, nights))} of rent nights land within ${pct(BAR.close.within)} of the rent or are paid by pawning (${pct(romps / Math.max(1, nights))} have double the rent or more)`, `${pct(BAR.close.good)} or more`);
  const died = deaths.reduce((a, c) => a + c, 0);
  const worst = deaths.indexOf(Math.max(...deaths));
  say(atMost(deaths[worst] / Math.max(1, died), BAR.wall), 'NO WALL', `${pct(deaths[worst] / Math.max(1, died))} of evictions happen in week ${worst + 1}`, `${pct(BAR.wall.good)} at most in any one week`);

  // --- Variety.
  const deep = explorer.filter((x) => x.r.weeks >= 3);
  const builds = new Set(deep.map((x) => [...x.log.relics, ...x.log.upgrades].sort().join(' ')));
  say(deep.length < 10 ? 'SHITE' : atLeast(builds.size / deep.length, BAR.builds), 'BUILDS', deep.length < 10 ? `only ${deep.length} runs got three weeks in` : `${builds.size} different builds in ${deep.length} runs that got three weeks in`, `${pct(BAR.builds.good)} of runs unlike any other`);
  const lit = deep.filter((x) => x.log.combos.size > 0).length / Math.max(1, deep.length);
  say(atLeast(lit, BAR.combos), 'COMBOS', `${pct(lit)} of those runs switch a combo on`, `${pct(BAR.combos.good)} or more`);

  const byFirst: Record<string, number[]> = {};
  for (const x of explorer) if (x.log.relics[0]) (byFirst[x.log.relics[0]] ??= []).push(x.r.weeks);
  const ranked = Object.entries(byFirst).filter(([, w]) => w.length >= 15).map(([id, w]) => ({ id, weeks: mean(w), n: w.length })).sort((x, y) => y.weeks - x.weeks);
  const spread = ranked.length > 1 ? ranked[0].weeks - ranked[ranked.length - 1].weeks : 0;
  say(ranked.length < 2 ? 'OK' : atMost(spread, BAR.relicSpread), 'RELICS', ranked.length < 2 ? 'too few runs took a relic to compare them' : `best first relic ${RELICS[ranked[0].id].name} (${ranked[0].weeks.toFixed(1)} weeks), worst ${RELICS[ranked[ranked.length - 1].id].name} (${ranked[ranked.length - 1].weeks.toFixed(1)})`, `${BAR.relicSpread.good} week apart at most (15 or more runs each; still noisy)`);

  let alike = 0, pairs = 0;
  for (let i = 0; i + 1 < knows.length; i += 2) { alike += overlap(knows[i].log.early, knows[i + 1].log.early); pairs += 1; }
  const crowd = alike / Math.max(1, pairs);
  say(band(crowd, BAR.crowd), 'THE CAST', `two first weeks share ${pct(crowd)} of their people; week one meets ${median(knows.map((x) => x.log.early.size))} of the ${Object.keys(REGULARS).length}, a whole run ${median(knows.map((x) => x.log.people.size))}`, `${pct(BAR.crowd.good[0])} to ${pct(BAR.crowd.good[1])} shared`);

  const everyone = [...first, ...knows, ...clueless, ...explorer];
  const never = (ids: string[], had: (x: Run) => Iterable<string>, from: Run[]): string[] => { const got = new Set<string>(); for (const x of from) for (const id of had(x)) got.add(id); return ids.filter((id) => !got.has(id)); };
  const unused = [
    ...never(Object.keys(ITEMS), (x) => x.log.items, everyone).map((id) => `item ${id}`),
    ...never(Object.keys(REGULARS), (x) => x.log.people, everyone).map((id) => `person ${id}`),
    ...never(Object.keys(RELICS), (x) => x.log.relics, explorer).map((id) => `relic ${id}`),
    ...never(Object.keys(UPGRADES), (x) => x.log.upgrades.map((u) => u.replace(/\d+$/, '')), explorer).map((id) => `upgrade ${id}`),
    ...never(Object.keys(COMBOS), (x) => x.log.combos, everyone).map((id) => `combo ${id}`),
  ];
  say(atMost(unused.length, BAR.unused), 'NOTHING WASTED', unused.length ? `never turned up in ${runs * 4} runs: ${unused.slice(0, 8).join(', ')}${unused.length > 8 ? ` and ${unused.length - 8} more` : ''}` : 'every item, person, relic, upgrade and combo turned up', 'nothing unused');

  const wrong = first.filter((x) => x.log.wrongWeekOne > 0).length / runs;
  say(atLeast(wrong, BAR.wrong), 'IT GOES WRONG', `${pct(wrong)} of first weeks have a chat that ends badly (ghosted, blocked, scammed or stood up)`, `${pct(BAR.wrong.good)} or more`);

  // --- Flow: does a day move, and does a run end fairly.
  const droughts: number[] = [], gaps: number[] = [];
  for (const x of knows) {
    let last = 0, worstGap = 0;
    for (const p of x.log.payoffs) { gaps.push((p - last) / 60); worstGap = Math.max(worstGap, (p - last) / 60); last = p; }
    if (x.log.payoffs.length) droughts.push(worstGap);
  }
  const drought = median(droughts);
  say(atMost(drought, BAR.drought), 'PAYOFFS', `a deal closes every ${median(gaps).toFixed(1)} minutes of play; the longest wait in a run is about ${drought.toFixed(1)}`, `${BAR.drought.good} minutes at most without one`);

  const kdays = knows.flatMap((x) => x.log.days);
  const week = kdays.filter((d) => d.weekday);
  const dud = week.filter((d) => d.deals === 0).length / Math.max(1, week.length);
  say(atMost(dud, BAR.dud), 'DUD DAYS', `${pct(dud)} of weekdays close no deal at all; a weekday closes ${mean(week.map((d) => d.deals)).toFixed(1)}`, `${pct(BAR.dud.good)} at most`);

  const cut = kdays.filter((d) => d.hanging > 0).length / Math.max(1, kdays.length);
  say(atMost(cut, BAR.cutShort), 'CUT SHORT', `${pct(cut)} of days end with someone still waiting on a reply (${mean(kdays.map((d) => d.hanging)).toFixed(1)} chats a night)`, `${pct(BAR.cutShort.good)} at most`);
  const trail = kdays.filter((d) => d.tail >= BAR.trailsOff.tail).length / Math.max(1, kdays.length);
  say(atMost(trail, BAR.trailsOff), 'TRAILS OFF', `${pct(trail)} of days end on ${BAR.trailsOff.tail} or more ticks of nothing to do`, `${pct(BAR.trailsOff.good)} at most`);

  let kept = 0, keptDeal = 0, keptNights = 0;
  for (const x of knows) { keptNights += x.log.nights; for (const id of x.log.carried) { kept += 1; if (x.log.outcomes.get(id) === 'deal') keptDeal += 1; } }
  say(atLeast(keptDeal / Math.max(1, kept), BAR.carried), 'OVERNIGHT', `${(kept / Math.max(1, keptNights)).toFixed(1)} chats are kept each night and ${pct(keptDeal / Math.max(1, kept))} of them end in a deal`, `${pct(BAR.carried.good)} or more`);

  let evicted = 0, near = 0, robbed = 0, held = 0;
  const short: number[] = [], cover: number[] = [];
  for (const x of [...knows, ...first]) {
    if (x.r.won) continue;
    const s = x.log.sundays[x.r.weeks];
    if (!s || s.cash >= s.rent) continue;
    evicted += 1;
    short.push((s.rent - s.cash) / s.rent);
    if (s.rent - s.cash <= s.rent * BAR.close.within) near += 1;
    if (s.stock > s.rent - s.cash) held += 1;
    if (s.pawn >= s.rent - s.cash) robbed += 1;
    cover.push(s.stock / (s.rent - s.cash));
  }
  say(atMost(robbed / Math.max(1, evicted), BAR.robbed), 'FAIR END', `${pct(robbed / Math.max(1, evicted))} of evictions could have been paid by pawning (${pct(held / Math.max(1, evicted))} hold stock truly worth more than the shortfall); ${pct(near / Math.max(1, evicted))} are short by ${pct(BAR.close.within)} of the rent or less (a middling one by ${pct(median(short))}, with stock worth ${median(cover).toFixed(1)}x the shortfall); the pawn shop saves ${pct(knows.reduce((n, x) => n + x.r.pawned, 0) / Math.max(1, nights))} of rent nights, and ${pct(wins.filter((x) => x.r.pawned > 0).length / Math.max(1, wins.length))} of wins needed it`, 'none: the pawn shop should always have been enough or not');

  const stalls = everyone.reduce((n, x) => n + x.r.stalls, 0);
  if (stalls > 0) say('SHITE', 'BUG', `a bot found nothing that moved the clock ${stalls} times`, 'never');

  // --- Print.
  console.log(`\nREVIEW: ${runs} whole runs each by four bots (seeds REVIEW-0 to REVIEW-${runs - 1})\n`);
  for (const l of lines) console.log(`  ${l.mark.padEnd(6)} ${l.name.padEnd(15)} ${l.found}\n${' '.repeat(25)}bar: ${l.bar}`);

  console.log('\nPLAYTIME (estimated from assumed seconds per action, not measured)');
  console.log(`  a win ${Math.round(winMin)} min; a middling run by someone who knows the game ${Math.round(median(knows.map((x) => x.log.minutes())))} min; a first-timer's ${Math.round(median(first.map((x) => x.log.minutes())))} min`);
  console.log(`  minutes by week: ${perWeek.map((m, w) => (m > 0 ? `w${w + 1} ${m.toFixed(0)}` : '')).filter(Boolean).join('  ')}`);
  const spent = { reading: 0, choosing: 0, typing: 0, clicking: 0, waiting: 0 };
  for (const x of knows) for (const k of Object.keys(spent) as (keyof typeof spent)[]) spent[k] += x.log.spent[k];
  const whole = Object.values(spent).reduce((a, c) => a + c, 0);
  console.log(`  where it goes: ${Object.entries(spent).map(([k, v]) => `${k} ${pct(v / whole)}`).join(', ')}`);
  console.log(`  a run is ${RENT.length * 7 * TICKS_PER_DAY} ticks of game clock, so a ${BAR.runMinutes.good[1]}-minute win would need ${((BAR.runMinutes.good[1] * 60) / (RENT.length * 7 * TICKS_PER_DAY)).toFixed(1)} seconds a tick; this estimate is ${((winMin * 60) / (RENT.length * 7 * TICKS_PER_DAY)).toFixed(1)}`);
  console.log(`  things done per minute: ${(knows.reduce((n, x) => n + x.log.actions, 0) / Math.max(1, knows.reduce((n, x) => n + x.log.minutes(), 0))).toFixed(1)}`);

  const clockBy = Array.from({ length: TICKS_PER_DAY }, (_, i) => knows.reduce((n, x) => n + x.log.clockBy[i], 0));
  const waitBy = Array.from({ length: TICKS_PER_DAY }, (_, i) => knows.reduce((n, x) => n + x.log.waitBy[i], 0));
  const third = Math.ceil(TICKS_PER_DAY / 3);
  const part = (from: number): string => pct(waitBy.slice(from, from + third).reduce((a, c) => a + c, 0) / Math.max(1, clockBy.slice(from, from + third).reduce((a, c) => a + c, 0)));
  console.log(`\nTHE DAY (knows the game): share of the clock spent waiting: first third ${part(0)}, middle ${part(third)}, last ${part(third * 2)}`);
  const perDay = [0, 1, 2, 3, 4, 5, 6].map((d) => mean(knows.flatMap((x) => x.log.days.filter((_, i) => i % 7 === d).map((y) => y.deals))));
  console.log(`  deals closed by day of the week: ${perDay.map((n, d) => `${'MTWTFSS'[d]} ${n.toFixed(1)}`).join('  ')}`);

  console.log(`\nKNOWING PEOPLE: ${knowing}`);

  console.log('\nREPLIES (picked at random; ground won per use as a share of the asking price). No mark: FLATTER, STALL and the like set up the next reply.');
  const rows: Record<string, { uses: number; gain: number; lost: number }> = {};
  for (const x of clueless) for (const [k, v] of Object.entries(x.log.tactics)) { const row = (rows[k] ??= { uses: 0, gain: 0, lost: 0 }); row.uses += v.uses; row.gain += v.gain; row.lost += v.lost; }
  for (const [k, v] of Object.entries(rows).filter(([, v]) => v.uses >= 30).sort((x, y) => y[1].gain / y[1].uses - x[1].gain / x[1].uses)) {
    console.log(`  ${k.padEnd(10)} used ${String(v.uses).padStart(6)}   wins ${((v.gain / v.uses) * 100).toFixed(1).padStart(5)}%   ends the chat badly ${pct(v.lost / v.uses).padStart(4)}`);
  }

  const ends: Partial<Record<Outcome, number>> = {};
  for (const x of knows) for (const o of x.log.outcomes.values()) ends[o] = (ends[o] ?? 0) + 1;
  const total = Object.values(ends).reduce((a, c) => a + c, 0);
  console.log(`\nHOW CHATS END (knows the game): ${Object.entries(ends).sort((x, y) => y[1] - x[1]).map(([o, n]) => `${o} ${pct(n / total)}`).join(', ')}`);
  const by: Record<string, { n: number; secs: number; replies: number }> = {};
  for (const x of knows) for (const [id, c] of x.log.chat) { const o = x.log.outcomes.get(id) ?? 'gone'; const row = (by[o] ??= { n: 0, secs: 0, replies: 0 }); row.n += 1; row.secs += c.secs; row.replies += c.replies; }
  const chatSecs = Object.values(by).reduce((a, c) => a + c.secs, 0);
  console.log('WHERE CHAT TIME GOES (knows the game): share of all chat time, then replies and seconds per chat');
  for (const [o, v] of Object.entries(by).sort((x, y) => y[1].secs - x[1].secs)) console.log(`  ${o.padEnd(9)} ${pct(v.secs / chatSecs).padStart(4)}   ${(v.replies / v.n).toFixed(1).padStart(5)} replies   ${(v.secs / v.n).toFixed(0).padStart(4)} s`);
  const deals = by.deal?.n ?? 1;
  console.log(`  a finished deal costs ${(knows.reduce((n, x) => n + x.log.minutes(), 0) / deals).toFixed(1)} minutes of play all told; a run that wins closes ${Math.round(mean(wins.map((x) => [...x.log.outcomes.values()].filter((o) => o === 'deal').length)))} of them`);
  if (ranked.length > 1) console.log(`FIRST RELIC, weeks paid after taking it: ${ranked.map((x) => `${RELICS[x.id].name} ${x.weeks.toFixed(1)} (${x.n})`).join(', ')}`);

  const count = (m: Mark): number => lines.filter((l) => l.mark === m).length;
  const shite = lines.filter((l) => l.mark === 'SHITE').map((l) => l.name);
  const headline = shite.length === 0 && count('GOOD') >= lines.length * 0.66 ? 'THIS IS GOOD' : shite.length >= 3 ? 'THIS IS SHITE' : 'NOT THERE YET';
  console.log(`\nVERDICT: ${headline}  (${count('GOOD')} good, ${count('OK')} ok, ${count('SHITE')} shite)${shite.length ? `\n  fix first: ${shite.join(', ')}` : ''}`);
  console.log('  A bot cannot tell whether it is fun, funny or readable. This is the shape of a run, nothing more.');
}
