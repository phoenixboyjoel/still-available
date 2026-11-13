import { describe, expect, it } from 'vitest';
import { OPENER_NOTE, OVERNIGHT } from '../src/content/archetypes.ts';
import { TRUNK_SPACE } from '../src/content/flipping.ts';
import { RELICS, RELIC_VALUES } from '../src/content/relics.ts';
import { PAWN, RELIC_OFFER, RELIC_SLOTS, RENT, START_CASH } from '../src/content/run.ts';
import { HOME } from '../src/content/town.ts';
import { DIVE, SUNDAY } from '../src/content/weekend.ts';
import { pull, startDive, trunkCols } from '../src/sim/dive.ts';
import { act, flipOptions, newGame, nextDay, openThread, optionsFor, pawn, pawnPrice, setPrice, spawn, wait } from '../src/sim/game.ts';
import { drive, travelTicks } from '../src/sim/meetup.ts';
import { grantRelic, relicMul, relicSum, rollRelics } from '../src/sim/relics.ts';
import { restore, serialise, SAVE_VERSION } from '../src/sim/save.ts';
import { fitsIn, guess, interest, plainGoods, sight, space } from '../src/sim/stock.ts';
import { TICKS_PER_DAY } from '../src/sim/types.ts';
import type { GameState } from '../src/sim/types.ts';
import { endDay, takeRelic } from '../src/sim/week.ts';
import { own } from '../src/sim/world.ts';

const withRelic = (seed: string, ...ids: string[]): GameState => {
  const state = newGame(seed);
  for (const id of ids) expect(grantRelic(state, id)).toBe(true);
  return state;
};
const toSunday = (state: GameState): void => { while (state.day % 7 !== SUNDAY) nextDay(state); };
const tonight = (state: GameState): void => { state.tick = TICKS_PER_DAY; };

describe('relics', () => {
  it('are ten, every one of them does something, and none repeats in an offer', () => {
    expect(Object.keys(RELICS).length).toBe(10);
    for (const id of Object.keys(RELICS)) expect(Object.keys(RELIC_VALUES[id] ?? {}).length).toBeGreaterThan(0);
    const state = newGame('R0');
    for (let i = 0; i < 50; i++) {
      const offer = rollRelics(state);
      expect(offer.length).toBe(RELIC_OFFER);
      expect(new Set(offer).size).toBe(RELIC_OFFER);
    }
    grantRelic(state, 'thermos');
    for (let i = 0; i < 50; i++) expect(rollRelics(state)).not.toContain('thermos');
    expect(grantRelic(state, 'thermos')).toBe(false);
  });

  it('stop being offered once every slot is full', () => {
    const state = newGame('R1');
    for (const id of Object.keys(RELICS).slice(0, RELIC_SLOTS)) grantRelic(state, id);
    expect(rollRelics(state)).toEqual([]);
  });

  it('answer hooks: nothing held is 0 for a sum and 1 for a multiplier', () => {
    const state = newGame('R2');
    expect(relicSum(state, 'trunkAdd')).toBe(0);
    expect(relicMul(state, 'buyMul')).toBe(1);
  });

  it('Cool Sunglasses: tomorrow, sellers ask less for the same things', () => {
    const plain = newGame('R3'), cool = withRelic('R3', 'sunglasses');
    nextDay(plain); nextDay(cool);
    expect(cool.listings.map((l) => l.itemId)).toEqual(plain.listings.map((l) => l.itemId));
    const sum = (s: GameState): number => s.listings.reduce((n, l) => n + l.person.ask, 0);
    expect(sum(cool)).toBeLessThan(sum(plain) * 0.95);
  });

  it('Thermos: the day starts an hour early', () => {
    const state = withRelic('R4', 'thermos');
    nextDay(state);
    expect(state.tick).toBe(-2);
    wait(state, 2);
    expect(state.tick).toBe(0);
  });

  it('Gas Card: every drive is a tick shorter, never under one', () => {
    const plain = newGame('R5'), card = withRelic('R5', 'gasCard');
    expect(travelTicks(card, HOME, 'heights')).toBe(travelTicks(plain, HOME, 'heights') - 1);
    expect(travelTicks(card, HOME, 'market')).toBeGreaterThanOrEqual(1);
  });

  it('Hatchback: twice the trunk, large things fit, and the packing grid is wider', () => {
    const plain = newGame('R6'), hatch = withRelic('R6', 'hatchback');
    expect(space(hatch, 'trunk')).toBe(TRUNK_SPACE * 2);
    expect(fitsIn(plain, 'speakers', 'trunk')).toBe(false);
    expect(fitsIn(hatch, 'speakers', 'trunk')).toBe(true);
    expect(trunkCols(hatch)).toBe(8);
  });

  it('Jewellers Loupe: defects on a listing are plain to see', () => {
    const goods = plainGoods('drill', { defects: ['tool-battery'] });
    expect(sight(newGame('R7'), goods, false).defects).toBe(false);
    expect(sight(withRelic('R7', 'loupe'), goods, false).defects).toBe(true);
  });

  it('Dads Toolbox: repairs take half the time, cleaning does not', () => {
    const plain = newGame('R8'), handy = withRelic('R8', 'toolbox');
    for (const s of [plain, handy]) own(s, plainGoods('receiver', { defects: ['audio-crackle'], dirty: true }), 0, 'shelf');
    const opts = (s: GameState) => flipOptions(s, s.inventory[s.inventory.length - 1]);
    const fix = (s: GameState): number => opts(s).find((f) => f.action.startsWith('fix:'))!.ticks;
    expect(fix(handy)).toBeLessThan(fix(plain));
    expect(opts(handy).find((f) => f.action === 'clean')!.ticks).toBe(opts(plain).find((f) => f.action === 'clean')!.ticks);
  });

  it('Label Maker: the same listing draws more interest', () => {
    const plain = newGame('R9'), neat = withRelic('R9', 'labelMaker');
    for (const s of [plain, neat]) setPrice(s, s.inventory[0].uid, 40);
    expect(interest(neat, neat.inventory[0])).toBeGreaterThan(interest(plain, plain.inventory[0]));
  });

  it('Firm Handshake: the same reply moves them further', () => {
    let further = 0;
    for (let i = 0; i < 20; i++) {
      const plain = newGame(`RA-${i}`), firm = withRelic(`RA-${i}`, 'handshake');
      const drop = (s: GameState): number => {
        const t = spawn(s, 'firmDad', 'drill');
        const before = t.person.price;
        if (t.pending) return 0;
        act(s, t.id, 'fair');
        return before - t.person.price;
      };
      const a = drop(plain), b = drop(firm);
      expect(b).toBeGreaterThanOrEqual(a);
      if (b > a) further += 1;
    }
    expect(further).toBeGreaterThan(0);
  });

  it('Burner Phone: a block costs no Rep', () => {
    const blockedRep = (s: GameState): number => {
      const t = spawn(s, 'firmDad', 'drill');
      for (let i = 0; i < 12 && t.outcome === 'open'; i++) {
        const o = optionsFor(s, t).find((x) => x.enabled && (x.key === 'lowball' || x.key === 'cut' || x.key.startsWith('ans:')));
        if (!o) break;
        act(s, t.id, o.key);
      }
      return t.outcome === 'blocked' ? s.rep : NaN;
    };
    let seen = 0;
    for (let i = 0; i < 30; i++) {
      const plain = blockedRep(newGame(`RB-${i}`)), burner = blockedRep(withRelic(`RB-${i}`, 'burner'));
      if (Number.isNaN(plain) || Number.isNaN(burner)) continue;
      seen += 1;
      expect(burner).toBe(0);
      expect(plain).toBe(-1);
    }
    expect(seen).toBeGreaterThan(0);
  });

  it('Raccoons Blessing: the raccoon never bites', () => {
    const state = withRelic('RC', 'raccoon');
    while (state.day % 7 !== 5) nextDay(state);
    drive(state, DIVE.zone);
    startDive(state);
    const dive = state.dive!;
    const top = dive.pile.find((p) => dive.pile.every((q) => q === p || q.z <= p.z || !q.cells.some((c) => p.cells.some((d) => c[0] === d[0] && c[1] === d[1]))))!;
    dive.raccoon = { x: top.cells[0][0], y: top.cells[0][1], state: 'out' };
    const n = dive.pile.length;
    pull(state, top.id);
    expect(dive.pile.length).toBe(n - 1);
  });
});

describe('the end of the day', () => {
  it('is just tomorrow on a weekday, and only once the day is over', () => {
    const state = newGame('W0');
    expect(endDay(state)).toBe(false);
    tonight(state);
    expect(endDay(state)).toBe(true);
    expect(state.day).toBe(1);
    expect(state.phase).toBe('play');
  });

  it('evicts you on Sunday night if you are short', () => {
    const state = newGame('W1');
    toSunday(state);
    tonight(state);
    state.cash = RENT[0] - 1;
    endDay(state);
    expect(state.phase).toBe('evicted');
    expect(state.cash).toBe(RENT[0] - 1);
    expect(endDay(state)).toBe(false);
  });

  it('takes the rent, raises it and puts three relics on the table', () => {
    const state = newGame('W2');
    toSunday(state);
    tonight(state);
    state.cash = RENT[0] + 30;
    endDay(state);
    expect(state.phase).toBe('relic');
    expect(state.cash).toBe(30);
    expect(state.rent).toBe(RENT[1]);
    expect(state.weeksPaid).toBe(1);
    expect(state.offer!.length).toBe(RELIC_OFFER);
    expect(takeRelic(state, 'not-a-relic')).toBe(false);
    const pick = state.offer![1];
    expect(takeRelic(state, pick)).toBe(true);
    expect(state.relics).toEqual([pick]);
    expect(state.phase).toBe('play');
    expect(state.day).toBe(7);
    expect(state.offer).toBeNull();
  });

  it('wins the run when the last rent is paid', () => {
    const state = newGame('W3');
    state.weeksPaid = RENT.length - 1;
    state.rent = RENT[RENT.length - 1];
    state.cash = state.rent;
    toSunday(state);
    tonight(state);
    endDay(state);
    expect(state.phase).toBe('won');
  });

  it('keeps a running total of every day', () => {
    const state = newGame('W4');
    state.ledger.sold = 2; state.ledger.earned = 90;
    nextDay(state);
    state.ledger.sold = 1; state.ledger.earned = 40;
    nextDay(state);
    expect(state.totals.sold).toBe(3);
    expect(state.totals.earned).toBe(130);
    expect(state.totals.startCash).toBe(START_CASH);
  });

  it('brings a text from the landlord every morning, sharper when you are short', () => {
    const state = newGame('W5');
    const texts = (s: GameState): string[] => s.news.filter((n) => n.day === s.day && n.text.startsWith('LANDLORD')).map((n) => n.text);
    expect(texts(state).length).toBe(1);
    expect(texts(state)[0]).toContain(`$${RENT[0]}`);
    nextDay(state); nextDay(state);
    expect(texts(state)[0]).toContain(`$${RENT[0] - state.cash} short`);
    state.cash = RENT[0];
    nextDay(state);
    expect(texts(state)[0]).not.toContain('short');
  });
});

describe('saving', () => {
  function playABit(state: GameState): void {
    openThread(state, state.listings[0].id);
    setPrice(state, state.inventory[0].uid, 45);
    wait(state, 20);
    nextDay(state);
  }

  it('resumes a run with the same dice', () => {
    const a = newGame('S0');
    playABit(a);
    const b = restore(serialise(a))!;
    expect(b).not.toBeNull();
    expect(serialise(b)).toBe(serialise(a));
    for (const s of [a, b]) { openThread(s, s.listings[1].id); wait(s, 30); nextDay(s); wait(s, 10); }
    expect(serialise(b)).toBe(serialise(a));
    expect(b.threads.length).toBeGreaterThan(0);
  });

  it('refuses anything it did not write', () => {
    const good = serialise(newGame('S1'));
    expect(restore('not json')).toBeNull();
    expect(restore('{}')).toBeNull();
    expect(restore(good.replace(`"version":${SAVE_VERSION}`, `"version":${SAVE_VERSION + 1}`))).toBeNull();
    expect(restore(good.replace('"inventory":[', '"inventory":7,"x":['))).toBeNull();
    const over = newGame('S2');
    over.phase = 'evicted';
    expect(restore(serialise(over))).toBeNull();
  });
});

describe('overnight', () => {
  it('keeps a chat you were in the middle of, less patient, and lets one you never answered go cold', () => {
    const state = newGame('N1');
    state.cash = 1000;
    const talking = spawn(state, 'estateGrandma', 'lamp');
    const ignored = spawn(state, 'estateGrandma', 'lamp');
    // Granny opens with a story. Hear it out, then make a move.
    while (talking.pending) act(state, talking.id, optionsFor(state, talking).find((o) => o.enabled)!.key);
    const reply = optionsFor(state, talking).find((o) => o.enabled && ['fair', 'split', 'firm', 'stall'].includes(o.key))!;
    expect(act(state, talking.id, reply.key)).toBe(true);
    expect(talking.outcome).toBe('open');
    const patience = talking.person.patience;
    nextDay(state);
    expect(talking.outcome).toBe('open');
    expect(talking.person.patience).toBe(patience - OVERNIGHT.patience);
    expect(talking.replyBy).toBeGreaterThan(state.tick);
    expect(ignored.outcome).toBe('ghosted');
    // Night after night it runs out.
    for (let i = 0; i < 20 && talking.outcome === 'open'; i++) nextDay(state);
    expect(talking.outcome).toBe('ghosted');
  });
});

describe('the pawn shop', () => {
  it('pays a share of the low guess on the spot, and anyone asking about the thing is out of luck', () => {
    const state = newGame('P1');
    const o = state.inventory[0];
    setPrice(state, o.uid, 50);
    const asking = spawn(state, 'lowballer', o.itemId);
    asking.stockUid = o.uid;
    const price = pawnPrice(state, o);
    expect(price).toBe(Math.max(1, Math.round(guess(state, o, true)[0] * PAWN.rate)));
    const cash = state.cash, tick = state.tick, held = state.inventory.length;
    expect(pawn(state, o.uid)).toBe(true);
    expect(state.cash).toBe(cash + price);
    expect(state.tick).toBe(tick);
    expect(state.inventory.length).toBe(held - 1);
    expect(asking.outcome).toBe('gone');
    expect(pawn(state, o.uid)).toBe(false);
  });

  it('is open after hours at home, and shut anywhere else', () => {
    const state = newGame('P2');
    state.zone = 'elsewhere';
    expect(pawn(state, state.inventory[0].uid)).toBe(false);
    state.zone = HOME;
    state.tick = TICKS_PER_DAY;
    expect(pawn(state, state.inventory[0].uid)).toBe(true);
    // The night ends at home wherever the clock ran out, so the pawn shop is open then too.
    state.zone = 'elsewhere';
    expect(pawn(state, state.inventory[0].uid)).toBe(true);
  });

  it('saves a Sunday that ends a little short', () => {
    const state = newGame('P3');
    state.day = 6;
    state.tick = TICKS_PER_DAY;
    const o = state.inventory[0];
    state.cash = state.rent - pawnPrice(state, o);
    expect(pawn(state, o.uid)).toBe(true);
    expect(endDay(state)).toBe(true);
    expect(state.phase).not.toBe('evicted');
    expect(state.weeksPaid).toBe(1);
  });
});

describe('knowing someone', () => {
  const noted = (t: { log: { from: string; text: string }[] }): boolean => t.log.some((m) => m.from === 'system' && m.text === OPENER_NOTE);
  const buyer = (seed: string) => {
    const state = newGame(seed);
    const t = spawn(state, 'lowballer', 'drill');
    while (t.pending) act(state, t.id, optionsFor(state, t).find((o) => o.enabled)!.key);
    t.person.soft.tactic = 'flatter';
    t.person.hot.tactic = 'sob';
    return { state, t };
  };

  it('leading with the reply they love brings them most of the way at once', () => {
    const { state, t } = buyer('K1');
    const gap = Math.abs(t.person.limit - t.person.price);
    expect(act(state, t.id, 'flatter')).toBe(true);
    expect(noted(t)).toBe(true);
    expect(Math.abs(t.person.limit - t.person.price)).toBeLessThan(gap * 0.5);
  });

  it('is lost once you have set them off', () => {
    const { state, t } = buyer('K1');
    t.person.patience = 9;
    expect(act(state, t.id, 'sob')).toBe(true);
    if (t.outcome === 'open') { act(state, t.id, 'flatter'); expect(noted(t)).toBe(false); }
  });
});
