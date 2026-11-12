import { describe, expect, it } from 'vitest';
import { SHELF_SPACE, TRUNK_SPACE } from '../src/content/flipping.ts';
import { COMBOS, STALL } from '../src/content/combos.ts';
import { RELIC_VALUES } from '../src/content/relics.ts';
import { UPGRADES } from '../src/content/upgrades.ts';
import { flipOptions, newGame, nextDay, setPrice } from '../src/sim/game.ts';
import { drive } from '../src/sim/meetup.ts';
import { activeCombos, grantRelic, relicMul, relicSum } from '../src/sim/relics.ts';
import { restore, serialise } from '../src/sim/save.ts';
import { guess, inStall, interest, plainGoods, space } from '../src/sim/stock.ts';
import type { GameState } from '../src/sim/types.ts';
import { buyUpgrade, nextUpgrade, upgradeBlock, upgradeLevel } from '../src/sim/upgrades.ts';
import { own } from '../src/sim/world.ts';

function rich(seed: string): GameState {
  const state = newGame(seed);
  state.cash = 5000;
  return state;
}

describe('upgrades', () => {
  it('buying takes the money, raises the level, and stops at the top', () => {
    const state = rich('U1');
    const first = UPGRADES.storage.levels[0].price;
    expect(buyUpgrade(state, 'storage')).toBe(true);
    expect(state.cash).toBe(5000 - first);
    expect(upgradeLevel(state, 'storage')).toBe(1);
    expect(state.ledger.spent).toBe(first);
    while (nextUpgrade(state, 'storage')) expect(buyUpgrade(state, 'storage')).toBe(true);
    expect(upgradeLevel(state, 'storage')).toBe(UPGRADES.storage.levels.length);
    expect(buyUpgrade(state, 'storage')).toBe(false);
    expect(upgradeBlock(state, 'storage')).toContain('all');
    expect(buyUpgrade(state, 'nonsense')).toBe(false);
  });

  it('you need the cash and you need to be at home', () => {
    const poor = newGame('U2');
    poor.cash = UPGRADES.coffee.levels[0].price - 1;
    expect(buyUpgrade(poor, 'coffee')).toBe(false);
    expect(upgradeBlock(poor, 'coffee')).toContain('$');
    expect(poor.upgrades.coffee).toBeUndefined();
    const out = rich('U3');
    drive(out, 'market');
    expect(buyUpgrade(out, 'coffee')).toBe(false);
    expect(upgradeBlock(out, 'coffee')).toContain('home');
  });

  it('every level you hold counts, and only those', () => {
    const state = rich('U4');
    expect(space(state, 'shelf')).toBe(SHELF_SPACE);
    buyUpgrade(state, 'storage');
    expect(space(state, 'shelf')).toBe(SHELF_SPACE + UPGRADES.storage.levels[0].values.shelfAdd!);
    buyUpgrade(state, 'storage');
    expect(space(state, 'shelf')).toBe(SHELF_SPACE + UPGRADES.storage.levels[0].values.shelfAdd! + UPGRADES.storage.levels[1].values.shelfAdd!);
    expect(space(state, 'trunk')).toBe(TRUNK_SPACE);
  });

  it('each upgrade changes the thing it says it changes', () => {
    const state = rich('U5');
    // Coffee: the day starts earlier.
    buyUpgrade(state, 'coffee');
    nextDay(state);
    expect(state.tick).toBe(-UPGRADES.coffee.levels[0].values.dayTicks!);
    // Price guide: guesses on a thing you know nothing about get tighter.
    const g = plainGoods('lamp');
    const wide = guess(newGame('U5'), g, false);
    buyUpgrade(state, 'guide');
    const tight = guess(state, g, false);
    expect(tight[1] - tight[0]).toBeLessThan(wide[1] - wide[0]);
    // Photo kit: a listing draws more interest.
    const o = own(state, plainGoods('lamp'), 0, 'shelf');
    setPrice(state, o.uid, 60);
    const before = interest(state, o);
    buyUpgrade(state, 'photo');
    expect(interest(state, o)).toBeGreaterThan(before);
    // Early alerts: more to choose from tomorrow morning. Not on a Sunday, which is always thin.
    const usual = state.listings.length;
    buyUpgrade(state, 'alerts');
    nextDay(state);
    expect(state.listings.length).toBe(usual + UPGRADES.alerts.levels[0].values.feedAdd!);
    // Workbench: quicker repairs, then cheaper parts.
    const broken = own(state, plainGoods('speakers', { defects: ['audio-channel'] }), 0, 'shelf');
    const fix = () => flipOptions(state, broken).find((f) => f.action === 'fix:audio-channel')!;
    const slow = fix();
    buyUpgrade(state, 'bench');
    expect(fix().ticks).toBeLessThan(slow.ticks);
    expect(fix().parts).toBe(slow.parts);
    buyUpgrade(state, 'bench');
    expect(fix().parts).toBe(Math.round(slow.parts * UPGRADES.bench.levels[1].values.partsMul!));
  });

  it('an upgrade and a relic that answer the same hook stack', () => {
    const state = rich('U6');
    grantRelic(state, 'thermos');
    buyUpgrade(state, 'coffee');
    // The two stack, and holding both is a combo with a little more on top.
    expect(relicSum(state, 'dayTicks')).toBe(RELIC_VALUES.thermos.dayTicks! + UPGRADES.coffee.levels[0].values.dayTicks! + COMBOS.nosleep.values.dayTicks!);
    grantRelic(state, 'toolbox');
    buyUpgrade(state, 'bench');
    expect(relicMul(state, 'repairMul')).toBeCloseTo(0.5 * UPGRADES.bench.levels[0].values.repairMul!, 6);
  });

  it('a combo switches on only when you hold everything it needs, and says so', () => {
    const state = rich('U8');
    expect(activeCombos(state)).toEqual([]);
    grantRelic(state, 'labelMaker');
    expect(activeCombos(state)).toEqual([]);
    const before = relicSum(state, 'qualityAdd');
    buyUpgrade(state, 'photo');
    expect(activeCombos(state).map((c) => c.id)).toEqual(['proseller']);
    expect(relicSum(state, 'qualityAdd')).toBe(before + UPGRADES.photo.levels[0].values.qualityAdd! + COMBOS.proseller.values.qualityAdd!);
    expect(state.news.some((n) => n.text.startsWith('COMBO: Pro Seller'))).toBe(true);
  });

  it('three of a kind listed at once is a stall, and a stall draws more buyers', () => {
    const state = rich('U9');
    const tools = ['drill', 'sockets', 'saw'].map((id) => state.inventory.find((o) => o.itemId === id) ?? own(state, plainGoods(id), 0, 'shelf'));
    setPrice(state, tools[0].uid, 60);
    setPrice(state, tools[1].uid, 50);
    const alone = interest(state, tools[0]);
    expect(inStall(state, tools[0])).toBe(false);
    setPrice(state, tools[2].uid, 190);
    expect(inStall(state, tools[0])).toBe(true);
    expect(interest(state, tools[0])).toBeCloseTo(alone * STALL.mul, 6);
  });

  it('what you bought survives a save', () => {
    const state = rich('U7');
    buyUpgrade(state, 'storage');
    buyUpgrade(state, 'coffee');
    const back = restore(serialise(state))!;
    expect(back.upgrades).toEqual({ storage: 1, coffee: 1 });
    expect(space(back, 'shelf')).toBe(space(state, 'shelf'));
  });
});
