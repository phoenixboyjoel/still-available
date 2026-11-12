import { C } from '../art/palette.ts';
import { HOME } from '../content/town.ts';
import { TUTORIAL } from '../content/tutorial.ts';
import { FLAT } from '../render/batch.ts';
import type { Batch } from '../render/batch.ts';
import { spawn } from '../sim/game.ts';
import type { GameState } from '../sim/types.ts';
import { wrap } from '../ui/ui.ts';
import type { Ui } from '../ui/ui.ts';

/** What the coach can see of the desk. */
export interface DeskView { page: string; activeThread: number | null; activeItem: number | null; composing: boolean }
type Box = [x: number, y: number, w: number, h: number];
interface Ctx { state: GameState; view: DeskView; coach: Coach }

/**
 * A lesson is either something to read (NEXT moves on) or something to do (it moves on by itself
 * when the game shows you did it). `box` is what to look at; `enter` runs once when the step starts.
 */
interface Lesson { done?: (c: Ctx) => boolean; box?: (c: Ctx) => Box | null; enter?: (c: Ctx) => void }

const sellers = (s: GameState) => s.threads.filter((t) => t.person.role === 'seller');
const buyers = (s: GameState) => s.threads.filter((t) => t.person.role === 'buyer');
/** The listing a beginner should try first: the cheapest on the first page that is not a knock-off. */
function firstBuy(s: GameState): number {
  let best = -1;
  s.listings.slice(0, 4).forEach((l, i) => {
    if (l.goods.fake || l.person.ask > s.cash) return;
    if (best < 0 || l.person.ask < s.listings[best].person.ask) best = i;
  });
  return best;
}

const TAB = { stock: [130, 238, 36, 26] as Box, map: [218, 238, 28, 26] as Box };
const BROWSER: Box = [100, 24, 246, 208];

const LESSONS: Record<string, Lesson> = {
  hello: {},
  rent: { box: () => [6, 68, 84, 35] },
  clock: { box: () => [6, 38, 84, 26] },
  feed: {
    box: ({ state, view }) => { const i = firstBuy(state); return view.page === 'feed' && i >= 0 ? [104, 37 + i * 48, 238, 46] : null; },
    done: ({ state }) => sellers(state).length > 0,
  },
  reply: { box: ({ view }) => (view.page === 'chat' ? [100, 178, 246, 54] : null), done: ({ state }) => sellers(state).some((t) => t.lastTactic !== null || t.outcome !== 'open') },
  gauges: { box: () => [356, 22, 118, 106] },
  tactics: {},
  haggle: { done: ({ state }) => sellers(state).some((t) => t.outcome === 'agreed' || t.outcome === 'deal') },
  slot: { done: ({ state, coach }) => state.meetups.some((m) => m.state === 'set') || !!state.meeting || state.inventory.length > coach.owned },
  map: { box: ({ view }) => (view.page === 'map' || view.page === 'meet' ? null : TAB.map), done: ({ state, coach }) => !!state.meeting || state.inventory.length > coach.owned },
  door: { done: ({ state, coach }) => state.inventory.length > coach.owned },
  home: { box: ({ view }) => (view.page === 'map' || view.page === 'meet' ? null : TAB.map), done: ({ state }) => state.zone === HOME && !state.meeting },
  stock: { box: ({ view }) => (view.page === 'stock' ? BROWSER : TAB.stock), done: ({ view }) => view.page === 'item' },
  fix: {
    enter: (c) => { c.coach.mark = c.state.tick; },
    done: ({ state, coach }) => state.tick > coach.mark || state.inventory.some((o) => o.photos || o.title),
  },
  price: { done: ({ state }) => state.inventory.some((o) => o.price !== null) },
  buyer: {
    // A buyer who is sure to turn up, so the lesson does not wait on luck.
    enter: ({ state }) => { const o = state.inventory.find((i) => i.price !== null); if (o && buyers(state).length === 0) spawn(state, 'lowballer', o.itemId); },
    done: ({ state }) => buyers(state).some((t) => t.outcome !== 'open'),
  },
  handover: {},
  scam: {},
  rep: { box: () => [6, 196, 84, 68] },
  bins: {},
  payday: {},
  upgrades: { box: ({ view }) => (view.page === 'stock' || view.page === 'gear' ? null : TAB.stock) },
  bye: {},
};

/** The steps the coach knows how to judge. The validator checks every tutorial text has one. */
export const COACH_STEPS = Object.keys(LESSONS);

/** The tutorial's coach: a panel of advice over the notice board, and a yellow box around what it means. */
export class Coach {
  step = 0;
  /** How many things you owned when the lesson started, to tell when you have bought one. */
  owned = -1;
  /** A clock reading a step took when it began. */
  mark = 0;
  private entered = -1;
  private time = 0;

  constructor(private ui: Ui, private b: Batch, private finish: () => void) {}

  /** Call after the desk has drawn itself, so the coach lands on top. */
  update(dt: number, state: GameState, view: DeskView): void {
    const { ui, b } = this;
    this.time += dt;
    if (this.owned < 0) this.owned = state.inventory.length;
    const [id, text] = TUTORIAL[this.step];
    const lesson = LESSONS[id] ?? {};
    const ctx: Ctx = { state, view, coach: this };
    if (this.entered !== this.step) { this.entered = this.step; lesson.enter?.(ctx); }
    const last = this.step === TUTORIAL.length - 1;
    if (lesson.done?.(ctx) && !last) { this.step += 1; return; }

    const box = lesson.box?.(ctx) ?? null;
    if (box && Math.floor(this.time * 3) % 2 === 0) {
      const [x, y, w, h] = box;
      b.rect(x, y, w, 2, C.yellow, FLAT); b.rect(x, y + h - 2, w, 2, C.yellow, FLAT);
      b.rect(x, y, 2, h, C.yellow, FLAT); b.rect(x + w - 2, y, 2, h, C.yellow, FLAT);
    }
    // Something under the mouse has a hint of its own: let the notice board show it.
    if (ui.hint) return;

    const x = 361, y = 162, w = 108;
    b.rect(x, y, w, 97, C.cream, FLAT);
    b.rect(x, y, w, 11, C.red1, FLAT);
    ui.label('COACH', x + 4, y + 2, C.cream);
    ui.labelRight(`${this.step + 1}/${TUTORIAL.length}`, x + w - 4, y + 2, C.yellow);
    wrap(text, 17).slice(0, 7).forEach((line, i) => ui.label(line, x + 4, y + 14 + i * 10, C.plum1));
    if (last) { if (ui.button(x + w - 44, y + 84, 42, 12, 'DONE')) this.finish(); return; }
    // A step you do moves on by itself; SKIP is there so nobody is ever stuck on one.
    if (ui.button(x + w - 44, y + 84, 42, 12, lesson.done ? 'SKIP' : 'NEXT')) this.step += 1;
    if (lesson.done && Math.floor(this.time * 2) % 2 === 0) ui.label('YOUR MOVE', x + 4, y + 87, C.red1);
  }
}
