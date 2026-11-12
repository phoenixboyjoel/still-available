import { describe, expect, it } from 'vitest';
import { emptyLog, kitUnlocked } from '../src/collection.ts';
import { STAT_XP } from '../src/content/flipping.ts';
import { DEFAULT_KIT, KITS } from '../src/content/kits.ts';
import { START_CASH } from '../src/content/run.ts';
import { TUTORIAL, TUTORIAL_SEED } from '../src/content/tutorial.ts';
import { COACH_STEPS } from '../src/screens/coach.ts';
import { newGame } from '../src/sim/game.ts';
import { restore, serialise } from '../src/sim/save.ts';
import { SCENE_XP } from '../src/sim/types.ts';

describe('starting kits', () => {
  it('the default kit is the game as it always started', () => {
    const plain = newGame('K1');
    const named = newGame('K1', DEFAULT_KIT);
    expect(JSON.stringify({ ...plain, rng: 0 })).toBe(JSON.stringify({ ...named, rng: 0 }));
    expect(plain.cash).toBe(START_CASH);
    expect(plain.inventory.map((o) => o.itemId)).toEqual(['drill', 'tv']);
    expect(plain.kit).toBe(DEFAULT_KIT);
  });

  it('each kit starts you with what its card says', () => {
    for (const kit of Object.values(KITS)) {
      const s = newGame('K2', kit.id);
      expect(s.kit).toBe(kit.id);
      expect(s.cash).toBe(kit.cash);
      expect(s.rep).toBe(kit.rep);
      expect(s.inventory.map((o) => o.itemId)).toEqual(kit.stock);
      expect(s.relics).toEqual(kit.relics);
      for (const [id, level] of Object.entries(kit.scenes)) expect(s.scenes[id as keyof typeof s.scenes]).toEqual({ level, xp: SCENE_XP[level - 1] });
      for (const [id, level] of Object.entries(kit.stats)) expect(s.stats[id as keyof typeof s.stats]).toEqual({ level, xp: STAT_XP[level - 1] });
      expect(s.listings.length).toBeGreaterThan(0);
    }
  });

  it('an unknown kit falls back to the default, and the kit survives a save', () => {
    expect(newGame('K3', 'nonsense').kit).toBe(DEFAULT_KIT);
    const s = newGame('K4', 'garage');
    expect(restore(serialise(s))!.kit).toBe('garage');
  });

  it('kits unlock from what the save file has done', () => {
    const log = emptyLog();
    expect(kitUnlocked(log, KITS.junk)).toBe(true);
    for (const id of ['garage', 'crate', 'talker', 'pockets']) expect(kitUnlocked(log, KITS[id])).toBe(false);
    log.bestWeeks = 1;
    expect(kitUnlocked(log, KITS.garage)).toBe(true);
    expect(kitUnlocked(log, KITS.pockets)).toBe(false);
    log.bestWeeks = 3;
    expect(kitUnlocked(log, KITS.pockets)).toBe(true);
    log.people.gearEvangelist = { dealt: false, blocked: true, reported: false, scammed: false };
    expect(kitUnlocked(log, KITS.crate)).toBe(false);
    log.people.gearEvangelist.dealt = true;
    expect(kitUnlocked(log, KITS.crate)).toBe(true);
    for (const id of ['lamp', 'drill', 'tv', 'vase', 'rug', 'clock', 'mirror', 'chair', 'saw', 'ladder', 'sockets', 'toolbox', 'records', 'comics', 'carts', 'tapes', 'books', 'camera', 'robot']) log.items[id] = { sold: false, best: 0 };
    expect(kitUnlocked(log, KITS.talker)).toBe(false);
    log.items.neon = { sold: false, best: 0 };
    expect(kitUnlocked(log, KITS.talker)).toBe(true);
  });
});

describe('the tutorial', () => {
  it('has a lesson the coach can judge for every line, in an order that makes sense', () => {
    for (const [id] of TUTORIAL) expect(COACH_STEPS).toContain(id);
    const order = TUTORIAL.map(([id]) => id);
    for (const [before, after] of [['feed', 'reply'], ['reply', 'haggle'], ['haggle', 'slot'], ['slot', 'map'], ['door', 'stock'], ['price', 'buyer']]) {
      expect(order.indexOf(before)).toBeLessThan(order.indexOf(after));
    }
  });

  it('opens on a first page with something a beginner can afford that is not a fake', () => {
    const s = newGame(TUTORIAL_SEED);
    expect(s.listings.slice(0, 4).some((l) => !l.goods.fake && l.person.ask <= s.cash * 0.6)).toBe(true);
  });
});
