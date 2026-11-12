import { ITEMS } from '../content/items.ts';
import { RELICS } from '../content/relics.ts';
import { DIVE, DUMP_HABITS, DUMP_LUCKY_HABITS, FRAGILE, GLASS_SHAPES, ITEM_SHAPES, JUNK, JUNK_WEIGHTS, SATURDAY, WEEKEND_NOTES } from '../content/weekend.ts';
import type { Cells } from '../content/weekend.ts';
import type { PRNG } from './prng.ts';
import { grantRelic, relicSum, rollRelics } from './relics.ts';
import { aThing, rollGoods, space, spaceUsed } from './stock.ts';
import { TICKS_PER_DAY } from './types.ts';
import type { Dive, GameState, Piece, Rescued, Tone } from './types.ts';
import { advance, gainStat, news, own, weighted } from './world.ts';

/**
 * Saturday's dumpster dive. The pile is pieces stacked on a grid and seen from above; you pull
 * them out one at a time on limited stamina while the noise you make brings the guard. Then
 * whatever you rescued has to be fitted into the trunk as shapes.
 */

// --- Shapes --------------------------------------------------------------------------------------

function normalised(cells: Cells): Cells {
  const mx = Math.min(...cells.map((c) => c[0])), my = Math.min(...cells.map((c) => c[1]));
  return cells.map(([x, y]) => [x - mx, y - my] as [number, number]);
}

/** A shape turned a quarter-turn clockwise `rot` times, moved back to the origin. */
export function rotated(cells: Cells, rot: number): Cells {
  let out = cells;
  for (let i = 0; i < ((rot % 4) + 4) % 4; i++) out = out.map(([x, y]) => [-y, x] as [number, number]);
  return normalised(out);
}

/** The footprint of an item. Fixed per item, so you learn which things pack badly. */
export function shapeOf(itemId: string): Cells {
  const size = ITEMS[itemId].size;
  if (size === 'L') return [];
  const shapes = ITEM_SHAPES[size];
  let h = 0;
  for (const ch of itemId) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return shapes[h % shapes.length];
}

// --- Reading the pile ----------------------------------------------------------------------------

const covers = (p: Piece, x: number, y: number): boolean => p.cells.some((c) => c[0] === x && c[1] === y);
const overlap = (a: Piece, b: Piece): boolean => a.cells.some((c) => covers(b, c[0], c[1]));

/** What you see in one square: the highest thing there. */
export function topAt(dive: Dive, x: number, y: number): Piece | null {
  let top: Piece | null = null;
  for (const p of dive.pile) if (covers(p, x, y) && (!top || p.z > top.z)) top = p;
  return top;
}

/** Everything lying on a piece. */
export function above(dive: Dive, p: Piece): Piece[] {
  return dive.pile.filter((q) => q !== p && q.z > p.z && overlap(p, q));
}

export function load(dive: Dive, p: Piece): number {
  return above(dive, p).reduce((n, q) => n + q.weight, 0);
}

/** The squares of a piece that nothing is covering. */
export function visibleCells(dive: Dive, p: Piece): Cells {
  return p.cells.filter(([x, y]) => topAt(dive, x, y) === p);
}

/** The thing a piece is resting on in one square, if anything. */
function under(dive: Dive, p: Piece, x: number, y: number): Piece | null {
  let best: Piece | null = null;
  for (const q of dive.pile) if (q !== p && q.z < p.z && covers(q, x, y) && (!best || q.z > best.z)) best = q;
  return best;
}

function onGlass(dive: Dive, p: Piece): boolean {
  return p.kind !== 'glass' && p.cells.some(([x, y]) => under(dive, p, x, y)?.kind === 'glass');
}

/** Whether you can tell what a piece is: junk always, an item once enough of it shows or your Eye is good. */
export function known(state: GameState, p: Piece): boolean {
  const dive = state.dive;
  if (!dive || p.kind !== 'item') return true;
  return state.stats.eye.level >= DIVE.eyeKnow || visibleCells(dive, p).length * 2 >= p.cells.length;
}

export function pieceName(state: GameState, p: Piece): string {
  if (p.kind === 'glass') return 'broken glass';
  if (p.kind === 'relic') return 'something odd';
  if (p.kind === 'junk') return JUNK[p.junk ?? '']?.name ?? 'junk';
  return known(state, p) && p.goods ? ITEMS[p.goods.itemId].name : 'something';
}

// --- Building the pile ---------------------------------------------------------------------------

function settle(pile: Piece[]): void {
  const done: Piece[] = [];
  for (const p of [...pile].sort((a, b) => a.z - b.z)) {
    let z = 0;
    for (const q of done) if (overlap(p, q)) z = Math.max(z, q.z + 1);
    p.z = z;
    done.push(p);
  }
}

function drop(rng: PRNG, pile: Piece[], shape: Cells, make: (cells: Cells, z: number) => Piece): Piece | null {
  const w = Math.max(...shape.map((c) => c[0])) + 1, h = Math.max(...shape.map((c) => c[1])) + 1;
  if (w > DIVE.cols || h > DIVE.rows) return null;
  for (let tries = 0; tries < 12; tries++) {
    const ox = rng.int(0, DIVE.cols - w), oy = rng.int(0, DIVE.rows - h);
    const cells = shape.map(([x, y]) => [x + ox, y + oy] as [number, number]);
    let z = 0;
    for (const q of pile) if (cells.some((c) => covers(q, c[0], c[1]))) z = Math.max(z, q.z + 1);
    if (z >= DIVE.layers) continue;
    const p = make(cells, z);
    pile.push(p);
    return p;
  }
  return null;
}

function buildPile(state: GameState): { pile: Piece[]; raccoon: Dive['raccoon'] } {
  const rng = state.rng;
  const pile: Piece[] = [];
  const base = (kind: Piece['kind'], cells: Cells, z: number): Piece =>
    ({ id: state.nextId++, kind, junk: null, goods: null, cells, z, weight: 0, fragile: false, nest: false });

  // Deep things go in first, so they end up underneath.
  const queue: { order: number; add: () => void }[] = [];
  const lucky = relicSum(state, 'dumpLuck') > 0;
  if (rng.bool(lucky ? DIVE.luckyRelicChance : DIVE.relicChance)) queue.push({ order: -10, add: () => { drop(rng, pile, [[0, 0]], (c, z) => base('relic', c, z)); } });
  // Nobody throws out the good stuff: the bins are junk.
  const pool = rng.shuffle(Object.values(ITEMS).filter((i) => i.size !== 'L' && i.tier === 1));
  for (const item of pool.slice(0, rng.int(DIVE.items[0], DIVE.items[1]))) {
    const goods = rollGoods(rng, item.id, lucky ? DUMP_LUCKY_HABITS : DUMP_HABITS);
    const shape = rotated(shapeOf(item.id), rng.int(0, 3));
    queue.push({
      order: rng.next(),
      add: () => { drop(rng, pile, shape, (c, z) => ({ ...base('item', c, z), goods, weight: item.size === 'M' ? 2 : 1, fragile: FRAGILE.includes(item.category) })); },
    });
  }
  for (let i = rng.int(DIVE.glass[0], DIVE.glass[1]); i > 0; i--) {
    const shape = rotated(rng.pick(GLASS_SHAPES), rng.int(0, 3));
    queue.push({ order: rng.next() + 0.2, add: () => { drop(rng, pile, shape, (c, z) => base('glass', c, z)); } });
  }
  for (let i = rng.int(DIVE.junk[0], DIVE.junk[1]); i > 0; i--) {
    const id = weighted(rng, JUNK_WEIGHTS);
    const shape = rng.pick(JUNK[id].shapes);
    queue.push({ order: rng.next() + 0.5, add: () => { drop(rng, pile, shape, (c, z) => ({ ...base('junk', c, z), junk: id, weight: JUNK[id].weight })); } });
  }
  queue.sort((a, b) => a.order - b.order);
  for (const q of queue) q.add();

  let raccoon: Dive['raccoon'] = null;
  const bags = pile.filter((p) => p.junk === 'bag');
  if (bags.length > 0 && rng.bool(DIVE.raccoonChance)) {
    const nest = rng.pick(bags);
    nest.nest = true;
    raccoon = { x: nest.cells[0][0], y: nest.cells[0][1], state: 'hidden' };
  }
  return { pile, raccoon };
}

// --- The dig -------------------------------------------------------------------------------------

function tellDive(dive: Dive, text: string, tone: Tone = 'plain'): void {
  dive.said.push({ text, tone });
  if (dive.said.length > 6) dive.said.shift();
}

/** Why you cannot go through the bins right now, or '' if you can. */
export function diveBlock(state: GameState): string {
  if (state.day % 7 !== SATURDAY) return 'the bins are only full on Saturday';
  if (state.dive) return 'you are already in there';
  if (state.divedOn === state.day) return 'you have been through them today';
  if (state.meeting) return 'you are in the middle of a meetup';
  if (state.zone !== DIVE.zone) return 'you are not at the bins';
  if (state.tick + DIVE.ticks > TICKS_PER_DAY) return 'not enough day left';
  return '';
}

/** Climb in. The trip costs the same slice of the day however it goes. */
export function startDive(state: GameState): boolean {
  if (diveBlock(state) !== '') return false;
  state.divedOn = state.day;
  advance(state, DIVE.ticks);
  const { pile, raccoon } = buildPile(state);
  const stamina = DIVE.stamina + DIVE.staminaPerHustle * state.stats.hustle.level;
  state.dive = {
    phase: 'dig', pile, stamina, maxStamina: stamina, heat: 0, limit: state.rng.int(DIVE.guard[0], DIVE.guard[1]),
    raccoon, haul: [], trinket: false, caught: false, said: [],
  };
  tellDive(state.dive, WEEKEND_NOTES.arrive);
  wake(state.dive);
  return true;
}

/** The raccoon comes out once nothing is lying on its bag, or the bag is gone. */
function wake(dive: Dive, at?: [number, number]): boolean {
  const r = dive.raccoon;
  if (!r || r.state !== 'hidden') return false;
  const nest = dive.pile.find((p) => p.nest);
  if (nest && above(dive, nest).length > 0) return false;
  const cell = nest ? nest.cells[0] : at ?? [r.x, r.y];
  r.x = cell[0]; r.y = cell[1];
  r.state = 'out';
  tellDive(dive, WEEKEND_NOTES.raccoon, 'bad');
  return true;
}

function wander(state: GameState): void {
  const r = state.dive?.raccoon;
  if (!r || r.state !== 'out') return;
  const moves = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [r.x + dx, r.y + dy])
    .filter(([x, y]) => x >= 0 && y >= 0 && x < DIVE.cols && y < DIVE.rows);
  const to = state.rng.pick(moves);
  r.x = to[0]; r.y = to[1];
}

function raccoonOn(dive: Dive, p: Piece): boolean {
  const r = dive.raccoon;
  return !!r && r.state === 'out' && topAt(dive, r.x, r.y) === p;
}

export interface PullInfo {
  name: string;
  /** Stamina it takes: 1, plus the weight of whatever is lying on it. */
  cost: number;
  enabled: boolean;
  why: string;
  /** Things you can tell will go wrong. */
  warns: string[];
}

export function pullInfo(state: GameState, pieceId: number): PullInfo | null {
  const dive = state.dive;
  const p = dive?.pile.find((q) => q.id === pieceId);
  if (!dive || !p) return null;
  const on = above(dive, p);
  const cost = 1 + load(dive, p);
  const eye = state.stats.eye.level;
  let why = '';
  if (dive.phase !== 'dig') why = 'you are done digging';
  else if (p.kind === 'glass' && on.length > 0) why = 'something is lying on it';
  else if (dive.stamina < cost) why = dive.stamina <= 0 ? 'your arms are done' : 'too much on top for what you have left';
  const warns: string[] = [];
  if (raccoonOn(dive, p) && relicSum(state, 'dumpLuck') === 0) warns.push('The raccoon is sitting on it.');
  if (p.fragile && on.length > 0 && known(state, p)) warns.push('Fragile. It will break if you drag it out from under that.');
  if (eye >= DIVE.eyeWarn && onGlass(dive, p)) warns.push('Something glints underneath it.');
  if (eye >= DIVE.eyeWarn && p.nest && dive.raccoon?.state === 'hidden') warns.push('The bag is moving.');
  return { name: pieceName(state, p), cost, enabled: why === '', why, warns };
}

function finishDig(state: GameState): void {
  const dive = state.dive!;
  if (dive.heat >= dive.limit) {
    dive.caught = true;
    dive.haul = dive.haul.filter((h) => ITEMS[h.goods.itemId].size === 'S');
    tellDive(dive, WEEKEND_NOTES.caught, 'bad');
    news(state, WEEKEND_NOTES.caught, 'bad');
    toPacking(state);
  } else if (dive.stamina <= 0) tellDive(dive, WEEKEND_NOTES.spent);
}

/** Drag one thing out of the pile. Returns false only if nothing happened. */
export function pull(state: GameState, pieceId: number): boolean {
  const dive = state.dive;
  const info = pullInfo(state, pieceId);
  const p = dive?.pile.find((q) => q.id === pieceId);
  if (!dive || !p || !info || !info.enabled) return false;

  if (raccoonOn(dive, p) && relicSum(state, 'dumpLuck') === 0) {
    dive.stamina = Math.max(0, dive.stamina - DIVE.bite);
    dive.heat += DIVE.biteNoise;
    tellDive(dive, WEEKEND_NOTES.bite, 'bad');
    wander(state);
    finishDig(state);
    return true;
  }

  const crushed = p.fragile && above(dive, p).length > 0;
  const cut = onGlass(dive, p);
  dive.stamina -= info.cost;
  dive.heat += 1 + (p.weight >= 2 ? DIVE.heavyNoise : 0);
  dive.pile.splice(dive.pile.indexOf(p), 1);
  settle(dive.pile);

  if (p.kind === 'glass') tellDive(dive, WEEKEND_NOTES.glass);
  else if (p.kind === 'relic') { dive.trinket = true; tellDive(dive, WEEKEND_NOTES.relic, 'rare'); }
  else if (p.kind === 'junk') tellDive(dive, JUNK[p.junk ?? '']?.pulled ?? 'Out it goes.');
  else if (p.goods) {
    const name = ITEMS[p.goods.itemId].name;
    if (crushed) { dive.heat += DIVE.breakNoise; tellDive(dive, WEEKEND_NOTES.broke.replace('{item}', name), 'bad'); }
    else { dive.haul.push({ id: p.id, goods: p.goods, rot: 0, at: null }); tellDive(dive, WEEKEND_NOTES.rescued.replace('{thing}', aThing(p.goods.itemId)), 'good'); }
  }
  if (cut) {
    dive.stamina = Math.max(0, dive.stamina - DIVE.cut);
    dive.heat += DIVE.cutNoise;
    tellDive(dive, WEEKEND_NOTES.cut, 'bad');
  }
  if (!wake(dive, p.nest ? p.cells[0] : undefined)) wander(state);
  finishDig(state);
  return true;
}

/** Why you cannot scare the raccoon off, or '' if you can. */
export function shooBlock(state: GameState): string {
  const dive = state.dive;
  if (!dive || dive.phase !== 'dig') return 'you are not digging';
  if (dive.raccoon?.state !== 'out') return 'there is nothing to scare off';
  if (dive.stamina < 1) return 'your arms are done';
  return '';
}

export function shoo(state: GameState): boolean {
  const dive = state.dive;
  if (!dive || shooBlock(state) !== '') return false;
  dive.stamina -= 1;
  dive.heat += 1;
  dive.raccoon!.state = 'gone';
  tellDive(dive, WEEKEND_NOTES.shoo, 'good');
  finishDig(state);
  return true;
}

/** Stop digging and go and load the car. */
export function leaveDive(state: GameState): boolean {
  if (state.dive?.phase !== 'dig') return false;
  toPacking(state);
  return true;
}

function toPacking(state: GameState): void {
  const dive = state.dive!;
  dive.phase = 'pack';
  if (dive.haul.length === 0) finishPacking(state);
}

// --- Packing the trunk ---------------------------------------------------------------------------

/** How wide the trunk grid is: one column per unit of trunk space. */
export function trunkCols(state: GameState): number {
  return space(state, 'trunk');
}

/** Columns of the trunk grid already taken by what was in the car when you arrived. */
export function trunkBlocked(state: GameState): number {
  return Math.min(trunkCols(state), spaceUsed(state, 'trunk'));
}

/** The trunk squares a rescued thing covers where it has been put, or would at `at`. */
export function packedCells(r: Rescued, at: [number, number] | null = r.at, rot: number = r.rot): Cells {
  if (!at) return [];
  return rotated(shapeOf(r.goods.itemId), rot).map(([x, y]) => [x + at[0], y + at[1]] as [number, number]);
}

export function fitsAt(state: GameState, id: number, x: number, y: number, rot: number): boolean {
  const dive = state.dive;
  const r = dive?.haul.find((h) => h.id === id);
  if (!dive || !r || dive.phase !== 'pack') return false;
  const cells = packedCells(r, [x, y], rot);
  const taken = new Set(dive.haul.filter((h) => h !== r).flatMap((h) => packedCells(h).map((c) => `${c[0]},${c[1]}`)));
  return cells.every(([cx, cy]) => cx >= trunkBlocked(state) && cy >= 0 && cx < trunkCols(state) && cy < DIVE.trunkRows && !taken.has(`${cx},${cy}`));
}

/** Put a rescued thing in the trunk with its top-left corner at a square. */
export function place(state: GameState, id: number, x: number, y: number, rot: number): boolean {
  if (!fitsAt(state, id, x, y, rot)) return false;
  const r = state.dive!.haul.find((h) => h.id === id)!;
  r.at = [x, y];
  r.rot = ((rot % 4) + 4) % 4;
  return true;
}

export function unplace(state: GameState, id: number): boolean {
  const r = state.dive?.haul.find((h) => h.id === id);
  if (!r || !r.at || state.dive?.phase !== 'pack') return false;
  r.at = null;
  return true;
}

/** Shut the trunk. What is in it is yours; the rest stays by the bins. */
export function finishPacking(state: GameState): boolean {
  const dive = state.dive;
  if (!dive || dive.phase !== 'pack') return false;
  const kept = dive.haul.filter((h) => h.at);
  for (const h of kept) own(state, h.goods, 0, 'trunk');
  const left = dive.haul.length - kept.length;
  if (dive.trinket) {
    const found = rollRelics(state, 1)[0];
    if (found && grantRelic(state, found)) news(state, `${WEEKEND_NOTES.trinket.replace('{relic}', RELICS[found].name)} ${RELICS[found].text}`, 'rare');
    else news(state, WEEKEND_NOTES.trinketNone);
  }
  if (kept.length === 0) { if (!dive.caught) news(state, WEEKEND_NOTES.nothing); }
  else {
    const names = kept.map((h) => ITEMS[h.goods.itemId].name).join(', ');
    news(state, `From the bins: ${names}.${left > 0 ? ` ${left} left behind.` : ''} Drive home to unload.`, 'good');
    gainStat(state, null, 'eye', 1);
  }
  gainStat(state, null, 'hustle', 1);
  state.dive = null;
  return true;
}
