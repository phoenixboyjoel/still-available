import { describe, expect, it } from 'vitest';
import { collect, collectionCounts, emptyLog, restoreLog, serialiseLog } from '../src/collection.ts';
import { ITEMS } from '../src/content/items.ts';
import { UPGRADES } from '../src/content/upgrades.ts';
import { act, closeNow, newGame, spawn } from '../src/sim/game.ts';
import { grantRelic } from '../src/sim/relics.ts';
import { plainGoods } from '../src/sim/stock.ts';
import { buyUpgrade } from '../src/sim/upgrades.ts';
import { own } from '../src/sim/world.ts';

describe('the collection log', () => {
  it('starts empty and picks up what a new run holds', () => {
    const log = emptyLog();
    const state = newGame('C1');
    expect(collect(log, state)).toBe(true);
    expect(Object.keys(log.items).sort()).toEqual(['drill', 'tv']);
    expect(log.bestCash).toBe(state.cash);
    expect(collectionCounts(log).items).toEqual({ have: 2, of: Object.keys(ITEMS).length });
  });

  it('looking again changes nothing', () => {
    const log = emptyLog();
    const state = newGame('C2');
    collect(log, state);
    const before = serialiseLog(log);
    expect(collect(log, state)).toBe(false);
    expect(serialiseLog(log)).toBe(before);
  });

  it('remembers who you met, how it went, and the best price for a thing', () => {
    const log = emptyLog();
    const state = newGame('C3');
    const buyer = spawn(state, 'lowballer', 'drill');
    collect(log, state);
    expect(log.people.lowballer).toEqual({ dealt: false, blocked: false, reported: false, scammed: false });
    act(state, buyer.id, 'accept');
    closeNow(state, buyer);
    const liar = spawn(state, 'scammer', 'tv');
    act(state, liar.id, 'report');
    collect(log, state);
    expect(log.people.lowballer.dealt).toBe(true);
    expect(log.people.scammer.reported).toBe(true);
    expect(log.items.drill.sold).toBe(true);
    expect(log.items.drill.best).toBe(buyer.dealPrice);
    // A worse sale later does not lower the best one.
    const best = log.items.drill.best;
    own(state, plainGoods('drill'), 0, 'shelf');
    const cheap = spawn(state, 'lowballer', 'drill');
    cheap.person.price = 1;
    act(state, cheap.id, 'accept');
    closeNow(state, cheap);
    collect(log, state);
    expect(log.items.drill.best).toBe(best);
  });

  it('keeps relics, upgrades and the furthest you got, across runs', () => {
    const log = emptyLog();
    const first = newGame('C4');
    first.cash = 900;
    grantRelic(first, 'thermos');
    buyUpgrade(first, 'coffee');
    first.weeksPaid = 3;
    collect(log, first);
    const second = newGame('C5');
    grantRelic(second, 'loupe');
    second.weeksPaid = 1;
    collect(log, second);
    expect(log.relics).toEqual(['thermos', 'loupe']);
    expect(log.upgrades).toEqual(['coffee']);
    expect(log.bestWeeks).toBe(3);
    expect(log.bestCash).toBe(900 - UPGRADES.coffee.levels[0].price); // less the coffee machine
  });

  it('survives being saved, and shrugs off a mangled save', () => {
    const log = emptyLog();
    collect(log, newGame('C6'));
    log.runs = 4; log.wins = 1;
    expect(restoreLog(serialiseLog(log))).toEqual(log);
    expect(restoreLog(null)).toEqual(emptyLog());
    expect(restoreLog('not json')).toEqual(emptyLog());
    expect(restoreLog('{"version":9}')).toEqual(emptyLog());
    const partial = restoreLog('{"version":1,"items":{"lamp":{"sold":true,"best":"lots"}},"relics":["thermos",7],"runs":-3}');
    expect(partial.items.lamp).toEqual({ sold: true, best: 0 });
    expect(partial.relics).toEqual(['thermos']);
    expect(partial.runs).toBe(0);
  });

  it('does not count things the game no longer has', () => {
    const log = emptyLog();
    log.items.jetpack = { sold: false, best: 0 };
    log.relics.push('crown');
    const n = collectionCounts(log);
    expect(n.items.have).toBe(0);
    expect(n.relics.have).toBe(0);
  });
});
