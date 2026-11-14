import { drawFace } from '../art/faces.ts';
import { C } from '../art/palette.ts';
import { HOME } from '../content/town.ts';
import { CARD_CHARS, CARD_LINES, COACH_NAME, SIDE_CHARS, SIDE_LINES, TUTORIAL, TUTORIAL_RETRY } from '../content/tutorial.ts';
import { FLAT, RELIEF } from '../render/batch.ts';
import type { Batch } from '../render/batch.ts';
import { spawn } from '../sim/game.ts';
import type { GameState } from '../sim/types.ts';
import { wrap } from '../ui/ui.ts';
import type { Ui } from '../ui/ui.ts';

/** What the coach can see of the desk. `modal` is when something else has the whole screen. */
export interface DeskView { page: string; activeThread: number | null; activeItem: number | null; composing: boolean; modal: boolean }
type Box = [x: number, y: number, w: number, h: number];
interface Ctx { state: GameState; view: DeskView; coach: Coach }

/**
 * A lesson is either something to read (a click moves on) or something to do (it moves on by itself
 * when the game shows you did it). `box` is the part of the desk left lit (or the parts), and while a
 * lesson waits on you nothing else takes a click. `enter` runs once when the step starts.
 * `lost` sends you back to the feed for another go: the seller you were working on is gone.
 */
interface Lesson { done?: (c: Ctx) => boolean; box?: (c: Ctx) => Box | Box[] | null; enter?: (c: Ctx) => void; lost?: (c: Ctx) => boolean }

const sellers = (s: GameState) => s.threads.filter((t) => t.person.role === 'seller');
const buyers = (s: GameState) => s.threads.filter((t) => t.person.role === 'buyer');
/** The sellers you have written to since the feed lesson last began. */
const mine = ({ state, coach }: Ctx) => sellers(state).filter((t) => t.id > coach.since);
const sold = (s: GameState): number => s.totals.sold + s.ledger.sold;
/** The listing a beginner should try first: the cheapest on the first page that is not a knock-off or already tried. */
function firstBuy(s: GameState): number {
  let best = -1;
  s.listings.slice(0, 4).forEach((l, i) => {
    if (l.goods.fake || l.threadId !== null || l.person.ask > s.cash) return;
    if (best < 0 || l.person.ask < s.listings[best].person.ask) best = i;
  });
  return best;
}
/** Nothing bought yet, and nobody left who is selling to you. */
const gotAway = ({ state, coach }: Ctx): boolean => state.inventory.length <= coach.owned && !state.meeting
  && !sellers(state).some((t) => t.outcome === 'open' || t.outcome === 'agreed');

const TAB = { feed: [96, 238, 32, 26] as Box, stock: [130, 238, 36, 26] as Box, map: [218, 238, 28, 26] as Box, chats: [248, 238, 102, 26] as Box };
/** The browser window, and the browser with the row of tabs under it. */
const BROWSER: Box = [96, 6, 254, 228];
const MIDDLE: Box = [96, 6, 254, 258];
const REPLIES: Box = [96, 176, 254, 58];
const CLOCK: Box = [6, 38, 84, 26];
/** The screen on the right with their face and the two bars. */
const MONITOR: Box = [356, 6, 118, 150];
/** A chat, with who you are talking to. */
const CHAT: Box[] = [BROWSER, MONITOR];
const TALKING: Box[] = [MIDDLE, MONITOR];
const inChat = (v: DeskView): boolean => v.page === 'chat' || v.page === 'profile';
const onMap = (v: DeskView): boolean => v.page === 'map' || v.page === 'meet';

const LESSONS: Record<string, Lesson> = {
  hello: {},
  rent: { box: () => [6, 68, 84, 35] },
  clock: { box: () => CLOCK },
  feed: {
    box: ({ state, view }) => { const i = firstBuy(state); return view.page !== 'feed' ? TAB.feed : i >= 0 ? [100, 37 + i * 48, 246, 46] : BROWSER; },
    done: (c) => mine(c).some((t) => t.outcome === 'open' || t.outcome === 'agreed'),
    enter: (c) => { c.coach.since = Math.max(0, ...c.state.threads.map((t) => t.id)); },
  },
  reply: { box: ({ view }) => (inChat(view) ? CHAT : TALKING), done: (c) => mine(c).some((t) => t.lastTactic !== null || t.outcome === 'agreed'), lost: gotAway },
  gauges: { box: () => MONITOR },
  tactics: { box: ({ view }) => (inChat(view) ? REPLIES : null) },
  haggle: { box: () => TALKING, done: ({ state, coach }) => sellers(state).some((t) => t.outcome === 'agreed') || state.inventory.length > coach.owned, lost: gotAway },
  slot: { box: ({ view }) => (inChat(view) ? CHAT : TALKING), done: ({ state, coach }) => state.meetups.some((m) => m.state === 'set') || !!state.meeting || state.inventory.length > coach.owned, lost: gotAway },
  map: { box: ({ view }) => (onMap(view) ? BROWSER : TAB.map), done: ({ state, coach }) => !!state.meeting || state.inventory.length > coach.owned, lost: gotAway },
  door: { box: () => CHAT, done: ({ state, coach }) => state.inventory.length > coach.owned && !state.meeting, lost: gotAway },
  home: { box: ({ view }) => (onMap(view) ? BROWSER : TAB.map), done: ({ state }) => state.zone === HOME && !state.meeting },
  stock: { box: ({ view }) => (view.page === 'stock' ? BROWSER : TAB.stock), done: ({ view }) => view.page === 'item' },
  fix: {
    box: ({ view }) => (view.page === 'item' ? BROWSER : MIDDLE),
    enter: (c) => { c.coach.mark = c.state.tick + c.state.day * 1000; },
    done: ({ state, coach }) => state.tick + state.day * 1000 > coach.mark || state.inventory.some((o) => o.photos || o.title),
  },
  price: { box: ({ view }) => (view.page === 'item' ? BROWSER : MIDDLE), done: ({ state }) => state.inventory.some((o) => o.price !== null) },
  buyer: {
    // A buyer who is sure to turn up, so the lesson does not wait on luck.
    enter: ({ state }) => { const o = state.inventory.find((i) => i.price !== null); if (o && buyers(state).length === 0) spawn(state, 'lowballer', o.itemId); },
    box: ({ view }) => (inChat(view) ? TALKING : TAB.chats),
    done: ({ state }) => buyers(state).length === 0 || buyers(state).some((t) => t.outcome !== 'open'),
  },
  handover: {
    // The clock too: there may be nothing to do but wait for them.
    box: () => [...TALKING, CLOCK],
    enter: (c) => { c.coach.mark = sold(c.state); },
    // Nobody agreed to buy: there is nothing to hand over, so this one is only read.
    done: ({ state, coach }) => !state.meeting && (sold(state) > coach.mark || !buyers(state).some((t) => t.outcome === 'agreed')),
  },
  scam: {
    enter: (c) => {
      const o = c.state.inventory.find((i) => i.where !== 'trunk') ?? c.state.inventory[0];
      c.coach.mark = o ? spawn(c.state, 'scammer', o.itemId).id : -1;
    },
    box: ({ view, coach }) => (inChat(view) && view.activeThread === coach.mark ? CHAT : TAB.chats),
    done: ({ state, coach }) => state.threads.find((t) => t.id === coach.mark)?.outcome !== 'open',
  },
  rep: { box: () => [6, 196, 84, 68] },
  bins: {},
  payday: {},
  upgrades: {},
  bye: {},
};

/** The steps the coach knows how to judge. The validator checks every tutorial text has one. */
export const COACH_STEPS = Object.keys(LESSONS);

const CARD = { w: 252, h: 80 };
/** Where the card may sit, best first. It takes the first that keeps clear of what is lit. */
const SPOTS: [number, number][] = [[114, 184], [114, 6], [114, 95], [222, 95], [6, 95]];
/** When nowhere is clear, a narrow card goes over the notice board instead, and reads out what the board would have. */
const SIDE: Box = [356, 158, 118, 106];
const overlap = (a: Box, b: Box): number => Math.max(0, Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]));
const inside = (x: number, y: number, r: Box): boolean => x >= r[0] && y >= r[1] && x < r[0] + r[2] && y < r[1] + r[3];
/** Letters a second, as the coach talks. */
const TALK = 60;

/**
 * The tutorial's coach. It darkens the desk, leaves one thing lit, and says what to do with it on a
 * card. While it waits for you, a click anywhere else does nothing. It never touches the run except
 * to send in the two people its lessons need.
 */
export class Coach {
  step = 0;
  /** How many things you owned when the lesson started, to tell when you have bought one. */
  owned = -1;
  /** A number a step took when it began: a clock reading, a count, a chat. */
  mark = 0;
  /** The newest chat there was when the feed lesson began. */
  since = 0;
  /** PLAY ON: the lessons are over and the practice week is yours. */
  private ended = false;
  /** You pressed SKIP: do not send them back for another seller until they do a step themselves. */
  private skipping = false;
  private entered = -1;
  private time = 0;
  /** When the step on the card began, for the talking. */
  private began = 0;
  private retry = false;
  /** Where a click may land this frame, from last frame's lesson. */
  private allow: Box[] = [];
  private card: Box = [0, 0, 0, 0];
  private click = false;
  private paused = true;

  constructor(private ui: Ui, private b: Batch, private finish: () => void) {
    if (!b.atlas.has('coach')) b.atlas.add('coach', drawFace(7741, { old: true }));
  }

  /** Call before the desk reads the mouse: a click outside what is lit never reaches it. */
  before(view: DeskView): void {
    const input = this.ui.input;
    this.click = input.clicked;
    this.paused = view.modal || this.ended;
    if (this.paused || !input.clicked) return;
    const ok = this.allow.some((r) => inside(input.mx, input.my, r)) && !inside(input.mx, input.my, this.card);
    if (!ok) input.clicked = false;
  }

  private go(to: number): void {
    this.step = to;
    this.began = this.time;
  }

  /** Call after the desk has drawn itself, so the coach lands on top. */
  update(dt: number, state: GameState, view: DeskView): void {
    const { ui, b } = this;
    this.time += dt;
    if (this.owned < 0) this.owned = state.inventory.length;
    // The night, a relic, the leaving box: they have the screen, and the coach waits.
    if (this.paused || view.modal) { this.allow = []; return; }
    ui.input.clicked = this.click;

    const [id, words] = TUTORIAL[this.step];
    const lesson = LESSONS[id] ?? {};
    const ctx: Ctx = { state, view, coach: this };
    if (this.entered !== this.step) { this.entered = this.step; lesson.enter?.(ctx); }
    const last = this.step === TUTORIAL.length - 1;
    if (!this.skipping && lesson.lost?.(ctx)) { this.retry = true; this.go(TUTORIAL.findIndex(([k]) => k === 'feed')); return; }
    if (lesson.done?.(ctx) && !last) { if (id === 'feed') this.retry = false; this.skipping = false; this.go(this.step + 1); return; }

    const got = lesson.box?.(ctx) ?? null;
    const lit: Box[] = got === null ? [] : typeof got[0] === 'number' ? [got as Box] : (got as Box[]);
    this.allow = lesson.done ? lit : [];

    // Everything but the lit parts goes dark, a band of the screen at a time.
    const edges = [...new Set([0, 270, ...lit.flatMap((r) => [r[1], r[1] + r[3]])])].sort((p, q) => p - q);
    for (let i = 0; i + 1 < edges.length; i++) {
      const y0 = edges[i], y1 = edges[i + 1];
      let x = 0;
      for (const r of lit.filter((r) => r[1] <= y0 && r[1] + r[3] >= y1).sort((p, q) => p[0] - q[0])) {
        b.shade(x, y0, r[0] - x, y1 - y0);
        x = Math.max(x, r[0] + r[2]);
      }
      b.shade(x, y0, 480 - x, y1 - y0);
    }
    const glow = Math.floor(this.time * 3) % 2 === 0 ? C.yellow : C.orange;
    for (const [x, y, w, h] of lit) {
      b.rect(x - 1, y - 1, w + 2, 2, glow, FLAT); b.rect(x - 1, y + h - 1, w + 2, 2, glow, FLAT);
      b.rect(x - 1, y - 1, 2, h + 2, glow, FLAT); b.rect(x + w - 1, y - 1, 2, h + 2, glow, FLAT);
    }

    const text = id === 'feed' && this.retry ? TUTORIAL_RETRY : words;
    const covers = (p: [number, number]): number => lit.reduce((n, r) => n + overlap([p[0], p[1], CARD.w, CARD.h], r), 0);
    const spot = lit.length === 0 ? SPOTS[2] : SPOTS.find((p) => covers(p) === 0);
    const blink = Math.floor(this.time * 2) % 2 === 0;
    if (!spot) { this.side(text, lesson, blink, lit); return; }
    const [x, y] = spot;
    this.card = [x, y, CARD.w, CARD.h];
    ui.panel(x, y, CARD.w, CARD.h, C.cream, C.cream, C.grey1);
    b.rect(x + 1, y + 1, CARD.w - 2, 11, C.red1, FLAT);
    ui.label(COACH_NAME, x + 5, y + 3, C.cream);
    ui.labelRight(`${this.step + 1}/${TUTORIAL.length}`, x + CARD.w - 5, y + 3, C.yellow);
    b.rect(x + 5, y + 14, 60, 60, C.black, FLAT);
    b.sprite('coach', x + 3, y + 12, RELIEF);
    b.rect(x + 3, y + 12, 64, 2, C.cream, FLAT); b.rect(x + 3, y + 74, 64, 2, C.cream, FLAT);
    b.rect(x + 3, y + 12, 2, 64, C.cream, FLAT); b.rect(x + 65, y + 12, 2, 64, C.cream, FLAT);

    const total = text.length;
    const said = Math.min(total, Math.floor((this.time - this.began) * TALK));
    let left = said;
    wrap(text, CARD_CHARS).slice(0, CARD_LINES).forEach((line, i) => {
      if (left > 0) ui.label(line.slice(0, left), x + 72, y + 16 + i * 10, C.plum1);
      left -= line.length + 1;
    });
    const by = y + CARD.h - 15;
    if (lesson.done) {
      // A step you do moves on by itself; SKIP is there so nobody is ever stuck on one.
      if (blink) ui.label('YOUR MOVE', x + 72, by + 3, C.red1);
      if (ui.button(x + CARD.w - 40, by, 36, 12, 'SKIP', true)) this.skip();
      return;
    }
    const pressed = this.click || (!view.composing && (ui.input.keys.includes('Enter') || ui.input.keys.includes(' ')));
    if (last) {
      if (ui.button(x + CARD.w - 100, by, 46, 12, 'PLAY ON')) { this.ended = true; }
      if (ui.button(x + CARD.w - 50, by, 46, 12, 'DONE')) this.finish();
      return;
    }
    if (said >= total && blink) ui.labelRight('CLICK TO GO ON', x + CARD.w - 6, by + 3, C.red1);
    if (pressed) {
      ui.pressed = true;
      if (said < total) this.began = this.time - total / TALK;
      else this.go(this.step + 1);
    }
  }

  private skip(): void {
    this.skipping = true;
    this.go(this.step + 1);
  }

  /**
   * The narrow card, for a step that needs the whole browser lit. It sits where the notice board is, so
   * while the mouse is on something it reads out that thing's note instead of its own words.
   */
  private side(text: string, lesson: Lesson, blink: boolean, lit: Box[]): void {
    const { ui, b } = this;
    const [x, y, w, h] = SIDE;
    this.card = SIDE;
    ui.panel(x, y, w, h, C.cream, C.cream, C.grey1);
    b.rect(x + 1, y + 1, w - 2, 11, C.red1, FLAT);
    ui.label(COACH_NAME, x + 5, y + 3, C.cream);
    ui.labelRight(`${this.step + 1}/${TUTORIAL.length}`, x + w - 5, y + 3, C.yellow);
    // Only a note on something lit: the mouse may be resting on a dark part of the desk.
    const note = ui.hint !== '' && lit.some((r) => inside(ui.input.mx, ui.input.my, r));
    wrap(note ? ui.hint : text, SIDE_CHARS).slice(0, SIDE_LINES).forEach((line, i) => ui.label(line, x + 5, y + 15 + i * 10, note ? C.navy : C.plum1));
    if (lesson.done) {
      if (blink) ui.label('YOUR MOVE', x + 5, y + h - 12, C.red1);
      if (ui.button(x + w - 40, y + h - 15, 36, 12, 'SKIP', true)) this.skip();
    } else if (ui.button(x + w - 40, y + h - 15, 36, 12, 'NEXT')) this.go(this.step + 1);
  }
}
