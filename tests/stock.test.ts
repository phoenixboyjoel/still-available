import { describe as suite, expect, it } from 'vitest';
import { ARCHETYPES, FEED_SIZE } from '../src/content/archetypes.ts';
import { INTEREST, SHELF_SPACE, STAT_XP, TIERS, TRUNK_SPACE } from '../src/content/flipping.ts';
import { ITEMS } from '../src/content/items.ts';
import { REGULARS } from '../src/content/regulars.ts';
import { act, closeNow, flip, flipOptions, moveItem, newGame, nextDay, openThread, optionsFor, setPrice, spawn, wait } from '../src/sim/game.ts';
import { agenda, drive, meetAct, meetBlock, meetOptions, schedule, slotOptions, startMeeting } from '../src/sim/meetup.ts';
import { PRNG } from '../src/sim/prng.ts';
import { aThing, describe, feedTiers, guess, interest, issues, partsCost, plainGoods, spaceUsed, worth } from '../src/sim/stock.ts';
import { CATEGORIES, TICKS_PER_DAY } from '../src/sim/types.ts';
import type { GameState, OwnedItem } from '../src/sim/types.ts';
import { own } from '../src/sim/world.ts';

const seeds = Array.from({ length: 60 }, (_, i) => `S-${i}`);

function stock(state: GameState, itemId: string): OwnedItem {
  return state.inventory.find((o) => o.itemId === itemId)!;
}

suite('items', () => {
  it('there are forty junk items, five in each of eight categories, and one dearer thing per category per tier', () => {
    const tier = (t: number) => Object.values(ITEMS).filter((i) => i.tier === t);
    expect(tier(1).length).toBe(40);
    for (const c of CATEGORIES) {
      expect(tier(1).filter((i) => i.category === c).length).toBe(5);
      expect(tier(2).filter((i) => i.category === c).length).toBe(1);
      expect(tier(3).filter((i) => i.category === c).length).toBe(1);
    }
    expect(Object.keys(ITEMS).length).toBe(56);
  });

  it('week one is junk only; dearer stock arrives with the weeks and never before its week', () => {
    const seen = TIERS.feed.map(() => [0, 0, 0]);
    for (let s = 0; s < 12; s++) {
      const state = newGame(`TIER-${s}`);
      for (let day = 0; day < TIERS.feed.length * 7; day++) {
        for (const l of state.listings) seen[Math.floor(day / 7)][ITEMS[l.itemId].tier - 1] += 1;
        nextDay(state);
      }
    }
    expect(seen[0][1] + seen[0][2]).toBe(0);
    expect(seen[1][1]).toBeGreaterThan(0);
    for (let w = 0; w < 2; w++) expect(seen[w][2]).toBe(0);
    expect(seen[3][2]).toBeGreaterThan(seen[2][2]);
    expect(seen[3][0] / (seen[3][0] + seen[3][1] + seen[3][2])).toBeLessThan(0.6);
  });

  it('Rep moves the feed toward dearer stock, but cannot open a tier early', () => {
    const state = newGame('REP-FEED');
    state.rep = 50;
    expect(feedTiers(state)).toEqual([1, 0, 0]);
    state.day = 7;
    const good = feedTiers(state);
    state.rep = -50;
    const bad = feedTiers(state);
    state.rep = 0;
    const plain = feedTiers(state);
    expect(good[1]).toBeGreaterThan(plain[1]);
    expect(bad[1]).toBeLessThan(plain[1]);
    expect(bad[1]).toBeGreaterThanOrEqual(0);
    expect(good[2]).toBe(0);
    for (const w of [good, bad, plain]) expect(w[0] + w[1] + w[2]).toBeCloseTo(1, 6);
  });

  it('item names take the article that fits them', () => {
    expect(aThing('lamp')).toBe('a brass lamp');
    expect(aThing('guitar')).toBe('an old guitar');
    expect(aThing('tapes')).toBe('some vhs tapes');
    expect(aThing('speakers')).toBe('some speakers');
  });

  it('the feed is the cast: the same people, selling the kinds of thing they sell', () => {
    const seen = new Set<string>();
    for (let s = 0; s < 40; s++) {
      const state = newGame(`CAST-${s}`);
      const today = state.listings.map((l) => l.person.regular);
      expect(new Set(today).size).toBe(today.length); // nobody lists twice in a morning
      for (const l of state.listings) {
        const r = REGULARS[l.person.regular!];
        expect(r).toBeDefined();
        seen.add(r.id);
        expect(l.person.name).toBe(r.name);
        expect(l.person.archetype).toBe(r.archetype);
        expect(l.person.hot.tactic).toBe(r.hates);
        expect(l.person.soft.tactic).toBe(r.loves);
        expect(r.cats).toContain(ITEMS[l.itemId].category);
      }
    }
    // Forty mornings is enough to meet every seller there is.
    expect(seen.size).toBe(Object.values(REGULARS).filter((r) => ARCHETYPES[r.archetype].role === 'seller').length);
  });

  it('a regular is the same person every run, and one who blocked you stays gone', () => {
    const a = newGame('SAME-A'), b = newGame('SAME-B');
    const who = a.listings[0].person.regular!;
    const again = [...Array(30)].map((_, i) => newGame(`SAME-${i}`)).flatMap((s) => s.listings).find((l) => l.person.regular === who && l !== a.listings[0])!;
    expect(again.person.face).toBe(a.listings[0].person.face);
    expect(again.person.name).toBe(a.listings[0].person.name);
    expect(b.listings.length).toBeGreaterThan(0);
    a.contacts.push({ name: a.listings[0].person.name, archetype: a.listings[0].person.archetype, face: a.listings[0].person.face, style: 'plain', standing: 'blocked', tipped: false, regular: who });
    for (let d = 0; d < 20; d++) { nextDay(a); expect(a.listings.some((l) => l.person.regular === who)).toBe(false); }
  });

  it('dear things draw fewer buyers and take dearer parts', () => {
    const state = newGame('TIER-BUYERS');
    const at = (itemId: string): number => {
      const o = own(state, plainGoods(itemId), 0, 'shelf');
      setPrice(state, o.uid, worth(o));
      return interest(state, o);
    };
    const junk = at('lamp'), mid = at('watch'), top = at('rarerecord');
    expect(mid).toBeLessThan(junk);
    expect(top).toBeLessThan(mid);
    expect(partsCost(state, 'watch', 10)).toBe(10 * TIERS.parts[1]);
    expect(partsCost(state, 'lamp', 10)).toBe(10);
  });

  it('dirt, defects and being fake all cost value; condition scales it', () => {
    const base = worth(plainGoods('speakers'));
    expect(base).toBe(ITEMS.speakers.value);
    expect(worth(plainGoods('speakers', { dirty: true }))).toBeLessThan(base);
    expect(worth(plainGoods('speakers', { defects: ['audio-channel'] }))).toBeLessThan(base);
    expect(worth(plainGoods('robot', { fake: true }))).toBeLessThan(ITEMS.robot.value * 0.3);
    expect(worth(plainGoods('speakers', { cond: 'mint' }))).toBeGreaterThan(base);
    expect(worth(plainGoods('speakers', { cond: 'rough' }))).toBeLessThan(base);
  });

  it('the feed is the same for the same seed, has no repeats, and prices everything', () => {
    for (const seed of seeds.slice(0, 20)) {
      const a = newGame(seed), b = newGame(seed);
      expect(a.listings.length).toBe(FEED_SIZE);
      expect(a.listings.map((l) => `${l.itemId}:${l.person.ask}`)).toEqual(b.listings.map((l) => `${l.itemId}:${l.person.ask}`));
      expect(new Set(a.listings.map((l) => l.itemId)).size).toBe(FEED_SIZE);
      for (const l of a.listings) {
        expect(l.person.ask).toBeGreaterThan(0);
        expect(l.person.limit).toBeLessThanOrEqual(l.person.ask);
        if (l.goods.fake) expect(ITEMS[l.itemId].fakeable).toBe(true);
      }
    }
  });

  it('a grandma undersells and a shark oversells, on average', () => {
    const edge = (archetype: string): number => {
      let sum = 0, n = 0;
      for (const seed of seeds) {
        for (let day = 0, s = newGame(seed); day < 4; day++, nextDay(s)) {
          for (const l of s.listings.filter((x) => x.person.archetype === archetype)) { sum += worth(l.goods) / l.person.ask; n++; }
        }
      }
      expect(n).toBeGreaterThan(20);
      return sum / n;
    };
    // Worth per dollar asked: grandma is the bargain, the shark is the trap.
    expect(edge('estateGrandma')).toBeGreaterThan(edge('firmDad'));
    expect(edge('firmDad')).toBeGreaterThan(edge('resellerShark'));
  });
});

suite('what you can see', () => {
  it('a beginner cannot see defects or fakes; Eye and scene knowledge reveal them', () => {
    const state = newGame('EYE');
    const g = plainGoods('robot', { listed: 'good', cond: 'fair', defects: ['coll-crack'], fake: true });
    expect(issues(state, g)).toEqual([]);
    expect(describe(state, g, false).join(' ')).toContain("can't tell");
    const blind = guess(state, g, false);
    expect(blind[1]).toBeGreaterThan(worth(g) * 3);

    state.stats.eye.level = 1;
    expect(issues(state, g).join(' ')).toContain('fair, not good');
    state.stats.eye.level = 2;
    expect(issues(state, g).join(' ')).toContain('hairline crack');
    state.scenes.vintage.level = 1;
    expect(issues(state, g)[0]).toContain('wrong for a real one');
    expect(describe(state, g, false).join(' ')).toContain('FAKE');
  });

  it('your price guess always brackets the believed value and tightens with scene level', () => {
    const state = newGame('GUESS');
    for (const id of Object.keys(ITEMS)) {
      const g = plainGoods(id, { noise: (id.length * 37 % 100) / 100 });
      const w = worth(g);
      const wide = guess(state, g, true);
      expect(wide[0]).toBeLessThanOrEqual(w + 3);
      expect(wide[1]).toBeGreaterThanOrEqual(w - 3);
      state.scenes[ITEMS[id].scene].level = 3;
      const exact = guess(state, g, true);
      expect(exact[1] - exact[0]).toBeLessThanOrEqual(wide[1] - wide[0]);
      expect(exact[0]).toBe(exact[1]);
      state.scenes[ITEMS[id].scene].level = 0;
    }
  });

  it('FLAW needs something you can actually see', () => {
    const state = newGame('FLAW');
    state.cash = 1000;
    const clean = spawn(state, 'firmDad', 'lamp');
    clean.pending = null;
    expect(optionsFor(state, clean).find((o) => o.key === 'flaw')!.enabled).toBe(false);
    const grimy = spawn(state, 'firmDad', 'chair', { dirty: true });
    grimy.pending = null;
    const flaw = optionsFor(state, grimy).find((o) => o.key === 'flaw')!;
    expect(flaw.enabled).toBe(true);
    expect(flaw.line).toContain('grime');
    const floor = grimy.person.limit;
    act(state, grimy.id, 'flaw');
    if (grimy.outcome === 'open') expect(grimy.person.limit).toBeLessThan(floor);
    expect(state.stats.eye.xp).toBe(1);
  });

  it('buying shows you what it really was', () => {
    const state = newGame('REVEAL');
    state.cash = 1000;
    const t = spawn(state, 'estateGrandma', 'cards', { fake: true });
    while (t.pending) act(state, t.id, optionsFor(state, t)[0].key);
    act(state, t.id, 'accept');
    closeNow(state, t);
    expect(t.outcome).toBe('deal');
    expect(t.log.some((m) => m.text.includes('fake'))).toBe(true);
    expect(stock(state, 'cards').fake).toBe(true);
  });
});

suite('selling', () => {
  it('interest falls as the price rises, and dies well above what it is worth', () => {
    const state = newGame('INT');
    const o = stock(state, 'drill');
    const w = worth(o);
    const at = (mult: number): number => { setPrice(state, o.uid, Math.round(w * mult)); return interest(state, o); };
    expect(at(0.6)).toBeGreaterThan(at(1));
    expect(at(1)).toBeGreaterThan(at(1.3));
    expect(at(2)).toBe(0);
    setPrice(state, o.uid, null);
    expect(interest(state, o)).toBe(0);
  });

  it('a better listing and a better rating both bring more interest', () => {
    const state = newGame('QUAL');
    const o = stock(state, 'drill');
    setPrice(state, o.uid, worth(o));
    const bare = interest(state, o);
    o.photos = true; o.title = true;
    const good = interest(state, o);
    expect(good).toBeGreaterThan(bare);
    state.rep = 3;
    expect(interest(state, o)).toBeGreaterThan(good);
    state.rep = -3;
    expect(interest(state, o)).toBeLessThan(good);
  });

  it('nobody writes about things that are not listed; cheap listings get more messages than dear ones', () => {
    const messages = (mult: number | null): number => {
      let n = 0;
      for (const seed of seeds) {
        const state = newGame(seed);
        if (mult !== null) for (const o of state.inventory) setPrice(state, o.uid, Math.round(worth(o) * mult));
        wait(state, TICKS_PER_DAY);
        n += state.threads.filter((t) => t.stockUid !== null).length;
      }
      return n;
    };
    expect(messages(null)).toBe(0);
    const cheap = messages(0.7), dear = messages(1.4);
    expect(cheap).toBeGreaterThan(seeds.length);
    expect(cheap).toBeGreaterThan(dear * 2);
  });

  it('overpricing does not raise what a buyer will pay', () => {
    for (const seed of seeds) {
      const state = newGame(seed);
      const o = stock(state, 'tv');
      setPrice(state, o.uid, worth(o) * 5);
      const t = spawn(state, 'lowballer', 'tv');
      expect(t.person.ask).toBe(worth(o) * 5);
      // The ceiling is on its worth, a little higher for someone who wants that kind of thing, never on your sticker.
      expect(t.person.limit).toBeLessThanOrEqual(Math.ceil(worth(o) * INTEREST.buyerCeiling * INTEREST.likesPay) + 3);
    }
  });

  it('waiting stops at the end of the day', () => {
    const state = newGame('WAIT');
    expect(wait(state, 4)).toBe(true);
    expect(state.tick).toBe(4);
    expect(wait(state, 500)).toBe(true);
    expect(state.tick).toBe(TICKS_PER_DAY);
    expect(wait(state, 1)).toBe(false);
  });

  it('never more buyers on one item than the cap, in a day or at once', () => {
    for (const seed of seeds.slice(0, 20)) {
      const state = newGame(seed);
      for (const o of state.inventory) setPrice(state, o.uid, 1);
      wait(state, TICKS_PER_DAY);
      for (const o of state.inventory) {
        expect(o.asks).toBeLessThanOrEqual(INTEREST.maxPerItemPerDay);
        expect(state.threads.filter((t) => t.outcome === 'open' && t.stockUid === o.uid).length).toBeLessThanOrEqual(INTEREST.maxOpenPerItem);
      }
    }
  });
});

suite('working on stock', () => {
  it('cleaning takes time, raises the value and improves the listing', () => {
    const state = newGame('CLEAN');
    const o = stock(state, 'drill');
    expect(o.dirty).toBe(true);
    const before = worth(o), tick = state.tick;
    expect(flip(state, o.uid, 'clean')).toBe(true);
    expect(o.dirty).toBe(false);
    expect(worth(o)).toBeGreaterThan(before);
    expect(state.tick).toBeGreaterThan(tick);
    expect(flip(state, o.uid, 'clean')).toBe(false);
    expect(flipOptions(state, o).map((f) => f.action)).toEqual(['photos', 'title']);
  });

  it('a repair needs the knowledge and the parts money, then removes the defect', () => {
    const state = newGame('FIX');
    const o = stock(state, 'drill');
    o.defects = ['tool-cord'];
    const fix = (): boolean => flip(state, o.uid, 'fix:tool-cord');
    expect(fix()).toBe(false); // level 0 in Tools
    state.scenes.tools.level = 1;
    state.cash = 0;
    expect(fix()).toBe(false); // cannot afford the cord
    state.cash = 50;
    const before = worth(o);
    expect(fix()).toBe(true);
    expect(o.defects).toEqual([]);
    expect(state.cash).toBe(40);
    expect(worth(o)).toBeGreaterThan(before);
  });

  it('Hustle levels up by doing the work, and makes it quicker', () => {
    const state = newGame('HUSTLE');
    const o = stock(state, 'drill');
    // A long repair, because a one-tick job has nothing left to save.
    o.defects = ['tool-bearing'];
    const fix = (): number => flipOptions(state, o).find((f) => f.action === 'fix:tool-bearing')!.ticks;
    const slow = fix();
    state.stats.hustle.level = 3;
    expect(fix()).toBeLessThan(slow);
    o.defects = [];
    state.stats.hustle.level = 0;
    for (const item of state.inventory) for (const f of flipOptions(state, item)) flip(state, item.uid, f.action);
    expect(state.stats.hustle.xp).toBeGreaterThanOrEqual(STAT_XP[0]);
    expect(state.stats.hustle.level).toBe(1);
    expect(state.news.some((n) => n.text.includes('HUSTLE'))).toBe(true);
  });
});

suite('space', () => {
  it('you cannot buy what you have no room for', () => {
    const state = newGame('ROOM');
    state.cash = 5000;
    // Starter stock is 5 units; speakers (4), a side table (2) and a lamp (1) fill the shelves.
    for (const id of ['speakers', 'sidetable', 'lamp']) {
      const t = spawn(state, 'estateGrandma', id);
      while (t.pending) act(state, t.id, optionsFor(state, t)[0].key);
      act(state, t.id, 'accept');
      closeNow(state, t);
      expect(t.outcome).toBe('deal');
    }
    expect(spaceUsed(state, 'shelf')).toBe(SHELF_SPACE);
    const big = spawn(state, 'estateGrandma', 'dresser');
    while (big.pending) act(state, big.id, optionsFor(state, big)[0].key);
    const accept = optionsFor(state, big).find((o) => o.key === 'accept')!;
    expect(accept.enabled).toBe(false);
    expect(accept.why).toContain('no room');
    // Something small still fits: it goes in the trunk.
    const small = spawn(state, 'estateGrandma', 'vase');
    while (small.pending) act(state, small.id, optionsFor(state, small)[0].key);
    act(state, small.id, 'accept');
    closeNow(state, small);
    expect(small.outcome).toBe('deal');
    expect(stock(state, 'vase').where).toBe('trunk');
  });

  it('large things do not go in the trunk, and trunk items cannot be worked on', () => {
    const state = newGame('TRUNK');
    const tv = stock(state, 'tv'), drill = stock(state, 'drill');
    expect(moveItem(state, tv.uid, 'trunk')).toBe(false);
    expect(moveItem(state, drill.uid, 'trunk')).toBe(true);
    expect(spaceUsed(state, 'trunk')).toBeLessThanOrEqual(TRUNK_SPACE);
    expect(flipOptions(state, drill).every((f) => !f.enabled)).toBe(true);
    expect(flip(state, drill.uid, 'clean')).toBe(false);
    expect(moveItem(state, drill.uid, 'shelf')).toBe(true);
    expect(flip(state, drill.uid, 'clean')).toBe(true);
  });
});

suite('a whole week of random play', () => {
  it('never breaks cash, space or the clock', () => {
    for (const seed of seeds.slice(0, 25)) {
      const state = newGame(seed);
      const rng = new PRNG(`bot-${seed}`);
      for (let day = 0; day < 5; day++) {
        let guard = 0;
        while (state.tick < TICKS_PER_DAY && guard++ < 400) {
          const roll = rng.next();
          const unbooked = state.threads.find((t) => t.outcome === 'agreed' && slotOptions(state, t).length > 0);
          const ready = agenda(state).find((m) => meetBlock(state, m) === '');
          if (state.meeting) {
            const opts = meetOptions(state).filter((o) => o.enabled);
            expect(opts.length).toBeGreaterThan(0);
            expect(meetAct(state, rng.pick(opts).key)).toBe(true);
          } else if (unbooked) {
            expect(schedule(state, unbooked.id, rng.pick(slotOptions(state, unbooked)).key)).not.toBeNull();
          } else if (ready && roll < 0.7) {
            expect(startMeeting(state, ready.id)).toBe(true);
          } else if (roll < 0.12 && agenda(state).some((m) => m.day === state.day)) {
            drive(state, rng.pick(agenda(state).filter((m) => m.day === state.day)).zone);
          } else if (roll < 0.2 && state.inventory.length > 0) {
            const o = rng.pick(state.inventory);
            if (o.price === null) setPrice(state, o.uid, Math.round(worth(o) * rng.range(0.6, 1.5)));
            else { const f = flipOptions(state, o).filter((x) => x.enabled); if (f.length) flip(state, o.uid, rng.pick(f).action); }
          } else if (roll < 0.3 && state.inventory.length > 0) {
            const o = rng.pick(state.inventory);
            moveItem(state, o.uid, o.where === 'shelf' ? 'trunk' : 'shelf');
          } else {
            const open = state.threads.filter((t) => t.outcome === 'open');
            const fresh = state.listings.filter((l) => l.threadId === null);
            if (open.length === 0 || (fresh.length > 0 && rng.bool(0.3))) {
              if (fresh.length === 0) { wait(state, 1); continue; }
              openThread(state, rng.pick(fresh).id);
            } else {
              const t = rng.pick(open);
              const opts = optionsFor(state, t).filter((o) => o.enabled);
              if (opts.length === 0) { wait(state, 1); continue; }
              expect(act(state, t.id, rng.pick(opts).key)).toBe(true);
            }
          }
          expect(state.cash).toBeGreaterThanOrEqual(0);
          expect(spaceUsed(state, 'shelf')).toBeLessThanOrEqual(SHELF_SPACE);
          expect(spaceUsed(state, 'trunk')).toBeLessThanOrEqual(TRUNK_SPACE);
          for (const o of state.inventory) if (ITEMS[o.itemId].size === 'L') expect(o.where).toBe('shelf');
          for (const t of state.threads) expect(t.person.patience).toBeGreaterThanOrEqual(-3);
        }
        expect(state.tick).toBeLessThanOrEqual(TICKS_PER_DAY + 16);
        nextDay(state);
      }
      for (const id of Object.keys(state.stats) as (keyof GameState['stats'])[]) expect(state.stats[id].level).toBeLessThanOrEqual(3);
      expect(Object.keys(ARCHETYPES).length).toBe(8);
    }
  });
});
