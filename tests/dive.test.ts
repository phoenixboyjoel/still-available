import { describe, expect, it } from 'vitest';
import { FEED_SIZE } from '../src/content/archetypes.ts';
import { FLIP_TICKS, TRUNK_SPACE } from '../src/content/flipping.ts';
import { ITEMS } from '../src/content/items.ts';
import { HOME } from '../src/content/town.ts';
import { DIVE, SATURDAY, SUNDAY } from '../src/content/weekend.ts';
import {
  above, diveBlock, finishPacking, fitsAt, leaveDive, load, packedCells, place, pull, pullInfo, shapeOf, shoo, startDive, topAt,
  trunkBlocked, trunkCols, unplace,
} from '../src/sim/dive.ts';
import { flipOptions, newGame, nextDay } from '../src/sim/game.ts';
import { drive } from '../src/sim/meetup.ts';
import { plainGoods, spaceUsed } from '../src/sim/stock.ts';
import type { Dive, GameState, Piece } from '../src/sim/types.ts';
import { own } from '../src/sim/world.ts';

function saturday(seed: string): GameState {
  const state = newGame(seed);
  while (state.day % 7 !== SATURDAY) nextDay(state);
  return state;
}

function atBins(seed: string): GameState {
  const state = saturday(seed);
  drive(state, DIVE.zone);
  expect(startDive(state)).toBe(true);
  return state;
}

let ids = 1000;
function piece(kind: Piece['kind'], cells: [number, number][], z: number, over: Partial<Piece> = {}): Piece {
  return { id: ids++, kind, junk: kind === 'junk' ? 'bag' : null, goods: null, cells, z, weight: kind === 'junk' ? 1 : 0, fragile: false, nest: false, ...over };
}
const item = (id: string, cells: [number, number][], z: number, over: Partial<Piece> = {}): Piece =>
  piece('item', cells, z, { goods: plainGoods(id), weight: ITEMS[id].size === 'M' ? 2 : 1, ...over });

/** A dive with a pile built by hand, plenty of stamina and a patient guard. */
function rigged(pile: Piece[], over: Partial<Dive> = {}): GameState {
  const state = atBins('RIG');
  state.dive = { phase: 'dig', pile, stamina: 20, maxStamina: 20, heat: 0, limit: 99, raccoon: null, haul: [], trinket: false, caught: false, said: [], ...over };
  return state;
}

describe('getting to the bins', () => {
  it('is Saturday only, at the bins, once, and costs a slice of the day', () => {
    const monday = newGame('D1');
    expect(diveBlock(monday)).toMatch(/Saturday/);
    const state = saturday('D1');
    expect(diveBlock(state)).toMatch(/not at the bins/);
    drive(state, DIVE.zone);
    const before = state.tick;
    expect(startDive(state)).toBe(true);
    expect(state.tick).toBe(before + DIVE.ticks);
    expect(state.dive!.phase).toBe('dig');
    expect(drive(state, HOME)).toBe(false);
    leaveDive(state);
    if (state.dive) finishPacking(state);
    expect(state.dive).toBeNull();
    expect(diveBlock(state)).toMatch(/today/);
  });

  it('tells you on Saturday morning', () => {
    const state = saturday('D2');
    expect(state.news.some((n) => n.day === state.day && /bins/.test(n.text))).toBe(true);
  });
});

describe('the pile', () => {
  it('is a legal stack for any seed', () => {
    for (let i = 0; i < 40; i++) {
      const dive = atBins(`PILE-${i}`).dive!;
      expect(dive.pile.length).toBeGreaterThan(8);
      for (const p of dive.pile) {
        expect(p.z).toBeLessThan(DIVE.layers);
        for (const [x, y] of p.cells) {
          expect(x >= 0 && y >= 0 && x < DIVE.cols && y < DIVE.rows).toBe(true);
        }
        if (p.kind === 'relic') expect(p.z).toBe(0);
        if (p.kind === 'item') expect(ITEMS[p.goods!.itemId].size).not.toBe('L');
        // Nothing floats, and nothing shares a square with something at its own depth.
        const below = dive.pile.filter((q) => q !== p && q.cells.some((c) => p.cells.some((d) => c[0] === d[0] && c[1] === d[1])));
        expect(below.every((q) => q.z !== p.z)).toBe(true);
        if (p.z > 0) expect(below.some((q) => q.z === p.z - 1)).toBe(true);
      }
    }
  });

  it('is the same pile for the same seed', () => {
    const a = atBins('SAME').dive!, b = atBins('SAME').dive!;
    expect(a.pile.map((p) => [p.kind, p.z, p.cells])).toEqual(b.pile.map((p) => [p.kind, p.z, p.cells]));
    expect(a.limit).toBe(b.limit);
  });

  it('gives every small thing three squares and every medium thing six', () => {
    for (const it of Object.values(ITEMS)) {
      expect(shapeOf(it.id).length).toBe(it.size === 'S' ? 3 : it.size === 'M' ? 6 : 0);
    }
  });
});

describe('pulling', () => {
  it('costs 1 plus the weight on top, and what was on top drops down', () => {
    const bottom = item('drill', [[0, 0], [1, 0], [2, 0]], 0);
    const bag = piece('junk', [[0, 0], [1, 0]], 1);
    const pallet = piece('junk', [[1, 0], [2, 0]], 2, { junk: 'pallet', weight: 2 });
    const state = rigged([bottom, bag, pallet]);
    const dive = state.dive!;
    expect(above(dive, bottom).length).toBe(2);
    expect(load(dive, bottom)).toBe(3);
    expect(pullInfo(state, bottom.id)!.cost).toBe(4);
    expect(topAt(dive, 1, 0)).toBe(pallet);
    expect(pull(state, bottom.id)).toBe(true);
    expect(dive.stamina).toBe(16);
    expect(dive.haul.map((h) => h.goods.itemId)).toEqual(['drill']);
    expect(bag.z).toBe(0);
    expect(pallet.z).toBe(1);
  });

  it('will not let you pull what you have no strength for', () => {
    const bottom = item('drill', [[0, 0]], 0);
    const state = rigged([bottom, piece('junk', [[0, 0]], 1, { weight: 2 })], { stamina: 2 });
    expect(pullInfo(state, bottom.id)!.enabled).toBe(false);
    expect(pull(state, bottom.id)).toBe(false);
  });

  it('breaks a fragile thing dragged out from under weight, and spares one pulled clear', () => {
    const lamp = item('lamp', [[0, 0], [1, 0]], 0, { fragile: true });
    const bag = piece('junk', [[0, 0]], 1);
    const clear = item('vase', [[3, 0]], 0, { fragile: true });
    const state = rigged([lamp, bag, clear]);
    expect(pullInfo(state, lamp.id)!.warns.join(' ')).toMatch(/break/);
    pull(state, lamp.id);
    pull(state, clear.id);
    expect(state.dive!.haul.map((h) => h.goods.itemId)).toEqual(['vase']);
    expect(state.dive!.heat).toBe(1 + DIVE.breakNoise + 1);
  });

  it('cuts you when you lift something off glass you could not see', () => {
    const glass = piece('glass', [[0, 0], [1, 0]], 0);
    const bag = piece('junk', [[0, 0], [1, 0]], 1);
    const state = rigged([glass, bag]);
    expect(pullInfo(state, glass.id)!.enabled).toBe(false);
    expect(pullInfo(state, bag.id)!.warns).toEqual([]);
    state.stats.eye.level = DIVE.eyeWarn;
    expect(pullInfo(state, bag.id)!.warns.join(' ')).toMatch(/glints/);
    pull(state, bag.id);
    expect(state.dive!.stamina).toBe(20 - 1 - DIVE.cut);
    // Out in the open it can be cleared safely.
    pull(state, glass.id);
    expect(state.dive!.stamina).toBe(20 - 1 - DIVE.cut - 1);
  });

  it('has a raccoon that comes out when its bag is uncovered, bites, and can be scared off', () => {
    const nest = piece('junk', [[2, 2], [3, 2]], 0, { nest: true });
    const lid = piece('junk', [[2, 2]], 1);
    const state = rigged([nest, lid], { raccoon: { x: 2, y: 2, state: 'hidden' } });
    const dive = state.dive!;
    pull(state, lid.id);
    expect(dive.raccoon!.state).toBe('out');
    expect([dive.raccoon!.x, dive.raccoon!.y]).toEqual([2, 2]);
    expect(pullInfo(state, nest.id)!.warns.join(' ')).toMatch(/raccoon/);
    const before = dive.stamina;
    pull(state, nest.id);
    expect(dive.stamina).toBe(before - DIVE.bite);
    expect(dive.pile).toContain(nest);
    expect(shoo(state)).toBe(true);
    expect(dive.raccoon!.state).toBe('gone');
    expect(shoo(state)).toBe(false);
  });

  it('ends with the guard: you keep only what you can run with', () => {
    const small = item('drill', [[0, 0]], 0);
    const medium = item('toolbox', [[2, 0]], 0);
    const last = piece('junk', [[4, 0]], 0);
    const state = rigged([small, medium, last], { limit: 4 });
    pull(state, small.id);
    pull(state, medium.id);
    expect(state.dive!.phase).toBe('dig');
    pull(state, last.id);
    expect(state.dive!.caught).toBe(true);
    expect(state.dive!.phase).toBe('pack');
    expect(state.dive!.haul.map((h) => h.goods.itemId)).toEqual(['drill']);
  });

  it('pockets a relic from the bottom', () => {
    const relic = piece('relic', [[0, 0]], 0);
    const state = rigged([relic]);
    pull(state, relic.id);
    leaveDive(state);
    expect(state.dive).toBeNull();
    expect(state.relics.length).toBe(1);
  });
});

describe('packing the trunk', () => {
  function packing(itemIds: string[]): GameState {
    const state = rigged(itemIds.map((id, i) => item(id, [[i, 0]], 0)));
    for (const p of [...state.dive!.pile]) pull(state, p.id);
    leaveDive(state);
    return state;
  }

  it('takes shapes that fit and refuses ones that overlap or hang out', () => {
    const state = packing(['toolbox', 'microwave', 'drill']);
    const [a, b, c] = state.dive!.haul;
    // A medium thing is six squares; some turn of it sits in the corner of a 4x3 trunk.
    expect([0, 1, 2, 3].some((r) => place(state, a.id, 0, 0, r))).toBe(true);
    expect(packedCells(a).length).toBe(6);
    expect(fitsAt(state, b.id, 0, 0, 0)).toBe(false);
    expect(fitsAt(state, b.id, 3, 2, 0)).toBe(false);
    expect(fitsAt(state, c.id, -1, 0, 0)).toBe(false);
    expect(unplace(state, a.id)).toBe(true);
    expect(a.at).toBeNull();
  });

  it('never holds more than the trunk does, and what you leave is gone', () => {
    const state = packing(['drill', 'sockets', 'lamp', 'clock', 'camera', 'coffee']);
    const dive = state.dive!;
    for (const h of dive.haul) {
      search: for (let rot = 0; rot < 4; rot++) for (let y = 0; y < DIVE.trunkRows; y++) for (let x = 0; x < trunkCols(state); x++) {
        if (place(state, h.id, x, y, rot)) break search;
      }
    }
    const kept = dive.haul.filter((h) => h.at).length;
    expect(kept).toBeGreaterThan(1);
    expect(kept).toBeLessThanOrEqual(TRUNK_SPACE);
    const owned = state.inventory.length;
    finishPacking(state);
    expect(state.dive).toBeNull();
    expect(state.inventory.length).toBe(owned + kept);
    expect(spaceUsed(state, 'trunk')).toBeLessThanOrEqual(TRUNK_SPACE);
    expect(state.inventory.slice(-kept).every((o) => o.where === 'trunk' && o.paid === 0)).toBe(true);
    drive(state, HOME);
    expect(state.inventory.slice(-kept).every((o) => o.where === 'shelf')).toBe(true);
  });

  it('loses the columns taken by what was already in the car', () => {
    const state = saturday('BLOCK');
    own(state, plainGoods('toolbox'), 0, 'trunk');
    drive(state, DIVE.zone);
    startDive(state);
    state.dive = { ...state.dive!, pile: [item('drill', [[0, 0]], 0)], stamina: 9, limit: 99, raccoon: null };
    pull(state, state.dive.pile[0].id);
    leaveDive(state);
    expect(trunkBlocked(state)).toBe(2);
    const h = state.dive!.haul[0];
    const upright = [0, 1, 2, 3].find((r) => packedCells(h, [0, 0], r).every((c) => c[0] === 0))!;
    expect(place(state, h.id, 1, 0, upright)).toBe(false);
    expect(place(state, h.id, 2, 0, upright)).toBe(true);
  });
});

describe('a whole dive', () => {
  it('can be played greedily on any seed without breaking anything', () => {
    for (let i = 0; i < 60; i++) {
      const state = atBins(`GREEDY-${i}`);
      let guard = 0;
      while (state.dive?.phase === 'dig' && guard++ < 80) {
        const dive = state.dive;
        const can = dive.pile.filter((p) => pullInfo(state, p.id)!.enabled).sort((a, b) => pullInfo(state, a.id)!.cost - pullInfo(state, b.id)!.cost);
        if (can.length === 0 || dive.limit - dive.heat <= 2) { leaveDive(state); break; }
        const s = dive.stamina, n = dive.pile.length;
        expect(pull(state, can[0].id)).toBe(true);
        if (state.dive) expect(state.dive.stamina < s || state.dive.pile.length < n).toBe(true);
      }
      if (state.dive?.phase === 'dig') leaveDive(state);
      if (state.dive) {
        expect(state.dive.stamina).toBeGreaterThanOrEqual(0);
        for (const h of state.dive.haul) {
          search: for (let rot = 0; rot < 4; rot++) for (let y = 0; y < DIVE.trunkRows; y++) for (let x = 0; x < trunkCols(state); x++) {
            if (place(state, h.id, x, y, rot)) break search;
          }
        }
        finishPacking(state);
      }
      expect(state.dive).toBeNull();
      expect(spaceUsed(state, 'trunk')).toBeLessThanOrEqual(TRUNK_SPACE);
      expect(Number.isFinite(state.cash)).toBe(true);
      nextDay(state);
      expect(state.day % 7).toBe(SUNDAY);
    }
  });
});

describe('Sunday', () => {
  it('halves the time work takes and thins the feed', () => {
    const state = newGame('SUN');
    const drill = state.inventory[0];
    expect(flipOptions(state, drill).find((f) => f.action === 'clean')!.ticks).toBe(FLIP_TICKS.clean);
    while (state.day % 7 !== SUNDAY) nextDay(state);
    expect(flipOptions(state, drill).find((f) => f.action === 'clean')!.ticks).toBe(Math.max(1, Math.round(FLIP_TICKS.clean / 2)));
    expect(state.listings.length).toBeLessThanOrEqual(Math.round(FEED_SIZE / 2));
    nextDay(state);
    expect(state.listings.length).toBeGreaterThan(Math.round(FEED_SIZE / 2));
  });
});
