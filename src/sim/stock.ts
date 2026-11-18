import {
  CONDITION_LABEL, CONDITION_VALUE, DEFECTS, DEFECT_CHANCE, DIRTY_VALUE, SPOTLESS_VALUE, FAKE_VALUE, GUESS_SPREAD, INSIGHT, INTEREST,
  SECOND_DEFECT_CHANCE, SHELF_SPACE, SIZE_UNITS, TIERS, TRUNK_SPACE,
} from '../content/flipping.ts';
import { STALL } from '../content/combos.ts';
import { ITEMS } from '../content/items.ts';
import { MEET } from '../content/town.ts';
import type { PRNG } from './prng.ts';
import { relicMul, relicSum } from './relics.ts';
import { CONDITIONS } from './types.ts';
import type { DefectDef, GameState, Habits, ItemState, OwnedItem } from './types.ts';

/** Items: what one is worth, what you can tell about it, where it fits and who wants it. */

const round5 = (v: number): number => (v >= 40 ? Math.round(v / 5) * 5 : Math.max(1, Math.round(v)));

export function defectDef(itemId: string, defectId: string): DefectDef | null {
  return DEFECTS[ITEMS[itemId].category].find((d) => d.id === defectId) ?? null;
}

/** What it would actually resell for, as it stands. */
export function worth(g: ItemState): number {
  let v = ITEMS[g.itemId].value * CONDITION_VALUE[g.cond];
  for (const id of g.defects) v *= 1 - (defectDef(g.itemId, id)?.hit ?? 0);
  if (g.dirty) v *= DIRTY_VALUE;
  else if (g.spotless) v *= SPOTLESS_VALUE;
  if (g.fake) v *= FAKE_VALUE;
  return Math.max(1, Math.round(v));
}

/** What the listing claims it is worth: the stated condition and nothing wrong. */
export function claimedWorth(g: ItemState): number {
  return worth({ ...g, cond: g.listed, defects: [], dirty: false, fake: false });
}

/** The item's name with its article: "a lamp", "an old guitar", "some vhs tapes". */
export function aThing(itemId: string): string {
  const name = ITEMS[itemId].name;
  return `${name.endsWith('s') ? 'some' : /^[aeiou]/.test(name) ? 'an' : 'a'} ${name}`;
}

/** A plain example of an item, for starter stock, gifts, tests and the debug hook. */
export function plainGoods(itemId: string, over: Partial<ItemState> = {}): ItemState {
  return { itemId, listed: 'good', cond: 'good', defects: [], dirty: false, fake: false, noise: 0.5, ...over };
}

export function rollGoods(rng: PRNG, itemId: string, habits: Habits): ItemState {
  const item = ITEMS[itemId];
  const at = rng.weightedIndex(habits.cond);
  const cond = CONDITIONS[at];
  const defects: string[] = [];
  const pool = rng.shuffle(DEFECTS[item.category].map((d) => d.id));
  if (rng.bool(DEFECT_CHANCE[cond])) {
    defects.push(pool[0]);
    if (rng.bool(SECOND_DEFECT_CHANCE)) defects.push(pool[1]);
  }
  const dirty = rng.bool(habits.dirty);
  const fake = !!item.fakeable && rng.bool(habits.fake);
  let listed = at;
  if (rng.bool(habits.over)) listed = Math.min(3, at + 1);
  else if (rng.bool(habits.under)) listed = Math.max(0, at - 1);
  return { itemId, listed: CONDITIONS[listed], cond, defects, dirty, fake, noise: rng.next() };
}

export interface Sight { cond: boolean; defects: boolean; fake: boolean }

/** What you can tell. In hand you know everything; from photos it takes Eye and knowing the scene. */
export function sight(state: GameState, g: ItemState, owned: boolean): Sight {
  if (owned) return { cond: true, defects: true, fake: true };
  const loupe = relicSum(state, 'seeDefects') > 0;
  const insight = state.stats.eye.level + state.scenes[ITEMS[g.itemId].scene].level;
  return { cond: loupe || insight >= INSIGHT.condition, defects: loupe || insight >= INSIGHT.defects, fake: insight >= INSIGHT.fake };
}

/** The item as you believe it to be. */
function believed(state: GameState, g: ItemState, owned: boolean): ItemState {
  const s = sight(state, g, owned);
  return { ...g, cond: s.cond ? g.cond : g.listed, defects: s.defects ? g.defects : [], fake: s.fake && g.fake };
}

/** Your price guess, low and high. It narrows as you learn the scene. */
export function guess(state: GameState, g: ItemState, owned: boolean): [number, number] {
  const b = worth(believed(state, g, owned));
  const spread = (GUESS_SPREAD[state.scenes[ITEMS[g.itemId].scene].level] ?? 0) * relicMul(state, 'guessMul');
  const shift = b * spread * (g.noise - 0.5) * 1.2;
  return [round5(b * (1 - spread) + shift), round5(b * (1 + spread) + shift)];
}

/** Things you can actually see wrong with someone else's item. Each reads after "I can see". */
export function issues(state: GameState, g: ItemState): string[] {
  const s = sight(state, g, false);
  const out: string[] = [];
  if (s.fake && g.fake) out.push('details that are wrong for a real one');
  if (s.defects) for (const id of g.defects) { const d = defectDef(g.itemId, id); if (d) out.push(d.label); }
  if (s.cond && CONDITIONS.indexOf(g.cond) < CONDITIONS.indexOf(g.listed)) out.push(`wear that says ${g.cond}, not ${g.listed}`);
  if (g.dirty) out.push('a lot of grime on it');
  return out;
}

/** Short lines for the item card: what you know and what you do not. */
export function describe(state: GameState, g: ItemState, owned: boolean): string[] {
  const s = sight(state, g, owned);
  const out: string[] = [];
  if (!s.cond) out.push(`Listed as ${CONDITION_LABEL[g.listed]}.`);
  else if (g.cond !== g.listed && !owned) out.push(`Listed ${CONDITION_LABEL[g.listed]}, looks ${CONDITION_LABEL[g.cond]}.`);
  else out.push(`Condition ${CONDITION_LABEL[g.cond]}.`);
  if (!s.defects) out.push("Defects: can't tell.");
  else if (g.defects.length === 0) out.push('Nothing wrong with it.');
  else for (const id of g.defects) out.push(`Has ${defectDef(g.itemId, id)?.label ?? id}.`);
  if (g.dirty) out.push('Filthy.');
  else if (g.spotless) out.push('Spotless.');
  if (ITEMS[g.itemId].fakeable) out.push(!s.fake ? "Real? Can't tell." : g.fake ? 'A FAKE.' : 'Genuine.');
  return out;
}

/**
 * Looking it over in person, before you pay. Condition and defects are plain to see; a fake still
 * takes an eye, though less of one than photos do. `worth` is its value as far as you can tell.
 */
export function inspect(state: GameState, g: ItemState): { lines: string[]; worse: boolean; worth: number } {
  const insight = state.stats.eye.level + state.scenes[ITEMS[g.itemId].scene].level + MEET.inPersonInsight;
  const seenFake = g.fake && insight >= INSIGHT.fake;
  const lines: string[] = [];
  const down = CONDITIONS.indexOf(g.cond) < CONDITIONS.indexOf(g.listed);
  lines.push(g.cond === g.listed ? `${CONDITION_LABEL[g.cond]}, as listed.` : `${CONDITION_LABEL[g.cond]}, not ${CONDITION_LABEL[g.listed]}.`);
  for (const id of g.defects) lines.push(`Has ${defectDef(g.itemId, id)?.label ?? id}.`);
  if (g.dirty) lines.push('Filthy.');
  if (ITEMS[g.itemId].fakeable) lines.push(seenFake ? "And it's a FAKE." : insight >= INSIGHT.fake ? 'Genuine.' : 'Looks real to you.');
  return { lines, worse: down || g.defects.length > 0 || seenFake, worth: worth({ ...g, fake: seenFake }) };
}

/** What you learn when it is in your hands, compared with what the listing said. */
export function reveal(g: ItemState): { text: string; good: boolean } | null {
  if (g.fake) return { text: "In hand: it's a fake.", good: false };
  const diff = CONDITIONS.indexOf(g.cond) - CONDITIONS.indexOf(g.listed);
  const wrong = g.defects.map((id) => defectDef(g.itemId, id)?.label ?? id);
  if (diff < 0 || wrong.length > 0) {
    const parts = [diff < 0 ? `it's ${g.cond}, not ${g.listed}` : '', ...wrong].filter((x) => x !== '');
    return { text: `In hand: ${parts.join(', ')}.`, good: false };
  }
  if (diff > 0) return { text: `In hand: it's ${g.cond}. Better than they said.`, good: true };
  return null;
}

export function spaceUsed(state: GameState, where: OwnedItem['where']): number {
  return state.inventory.filter((o) => o.where === where).reduce((n, o) => n + SIZE_UNITS[ITEMS[o.itemId].size], 0);
}

/** Units of room in a place. */
export function space(state: GameState, where: OwnedItem['where']): number {
  return where === 'shelf' ? SHELF_SPACE + relicSum(state, 'shelfAdd') : TRUNK_SPACE + relicSum(state, 'trunkAdd');
}

/** Whether large things go in your trunk. Not without the right car. */
export function trunkTakesLarge(state: GameState): boolean {
  return relicSum(state, 'trunkFitsL') > 0;
}

/** Whether one more of this item fits in a place. */
export function fitsIn(state: GameState, itemId: string, where: OwnedItem['where']): boolean {
  const size = ITEMS[itemId].size;
  if (where === 'trunk' && size === 'L' && !trunkTakesLarge(state)) return false;
  return spaceUsed(state, where) + SIZE_UNITS[size] <= space(state, where);
}

/** Where a new item would go: shelves first, then the trunk. Null means no room. */
export function roomFor(state: GameState, itemId: string): OwnedItem['where'] | null {
  return fitsIn(state, itemId, 'shelf') ? 'shelf' : fitsIn(state, itemId, 'trunk') ? 'trunk' : null;
}

/** 0..3: clean, good photos, a good title. */
export function quality(o: OwnedItem): number {
  return (o.dirty ? 0 : 1) + (o.photos ? 1 : 0) + (o.title ? 1 : 0);
}

/** Expected buyer messages a day for one of your listings. */
/**
 * How this morning's listings split between the tiers. The week sets it; Rep then moves a little
 * between junk and whatever dearer tiers are already open. A tier the week has not opened stays shut.
 */
export function feedTiers(state: GameState): number[] {
  const w = [...TIERS.feed[Math.min(Math.floor(state.day / 7), TIERS.feed.length - 1)]];
  const dear = w[1] + w[2];
  if (dear <= 0) return w;
  const shift = Math.max(-Math.min(TIERS.repShiftMax, dear), Math.min(TIERS.repShiftMax, w[0], state.rep * TIERS.repShift));
  w[0] -= shift;
  w[1] += shift * (w[1] / dear);
  w[2] += shift * (w[2] / dear);
  return w;
}

/** What the parts for a repair cost on this item: dear things take dear parts. */
export function partsCost(state: GameState, itemId: string, parts: number): number {
  return Math.round(parts * TIERS.parts[ITEMS[itemId].tier - 1] * relicMul(state, 'partsMul'));
}

/** Whether this listed item is part of a stall: enough things of its kind up for sale at once. */
export function inStall(state: GameState, o: OwnedItem): boolean {
  if (o.price === null) return false;
  const kind = ITEMS[o.itemId].category;
  return state.inventory.filter((i) => i.price !== null && ITEMS[i.itemId].category === kind).length >= STALL.size;
}

export function interest(state: GameState, o: OwnedItem): number {
  if (o.price === null) return 0;
  const r = o.price / worth(o);
  const c = INTEREST.curve;
  let mult = r <= c[0][0] ? c[0][1] : 0;
  for (let i = 1; i < c.length; i++) {
    if (r > c[i - 1][0] && r <= c[i][0]) mult = c[i - 1][1] + ((r - c[i - 1][0]) / (c[i][0] - c[i - 1][0])) * (c[i][1] - c[i - 1][1]);
  }
  const rep = Math.max(INTEREST.repClamp[0], Math.min(INTEREST.repClamp[1], 1 + INTEREST.perRep * state.rep));
  return (INTEREST.base + INTEREST.perQuality * (quality(o) + relicSum(state, 'qualityAdd'))) * mult * rep * TIERS.interest[ITEMS[o.itemId].tier - 1] * (inStall(state, o) ? STALL.mul : 1);
}
