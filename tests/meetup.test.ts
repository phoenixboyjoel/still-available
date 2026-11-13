import { describe as suite, expect, it } from 'vitest';
import { ARCHETYPES } from '../src/content/archetypes.ts';
import { HOME, MEET, ZONES } from '../src/content/town.ts';
import { act, closeNow, flipOptions, newGame, nextDay, optionsFor, spawn, wait } from '../src/sim/game.ts';
import { agenda, drive, meetAct, meetBlock, meetOptions, meetupFor, schedule, slotOptions, startMeeting, travelTicks } from '../src/sim/meetup.ts';
import { worth } from '../src/sim/stock.ts';
import type { GameState, ItemState, Meetup, Thread } from '../src/sim/types.ts';

const seeds = Array.from({ length: 80 }, (_, i) => `M-${i}`);

/** Agree a price with someone at their opening number. `friend` makes them a Real One: no flaking, no games. */
function agree(state: GameState, archetype: string, item: string, opts: { goods?: Partial<ItemState>; friend?: boolean; zone?: string } = {}): Thread {
  const t = spawn(state, archetype, item, opts.goods);
  // Whatever they asked is dropped, not answered: a bad answer could end the chat, and that is not what these tests are about.
  t.pending = null;
  if (opts.friend) t.person.realOne = 90;
  t.person.zone = opts.zone ?? 'river';
  expect(act(state, t.id, 'accept')).toBe(true);
  expect(t.outcome).toBe('agreed');
  return t;
}

function book(state: GameState, t: Thread, key = 'asap'): Meetup {
  const m = schedule(state, t.id, key);
  expect(m).not.toBeNull();
  return m!;
}

function rich(seed: string): GameState {
  const state = newGame(seed);
  state.cash = 2000;
  return state;
}

suite('getting around', () => {
  it('driving time is symmetric, zero on the spot, and never under a tick', () => {
    const state = newGame('MAP');
    for (const a of ZONES) {
      for (const b of ZONES) {
        const t = travelTicks(state, a.id, b.id);
        expect(t).toBe(travelTicks(state, b.id, a.id));
        if (a.id === b.id) expect(t).toBe(0); else expect(t).toBeGreaterThanOrEqual(1);
      }
    }
    const far = travelTicks(state, HOME, 'heights');
    state.stats.hustle.level = 2;
    expect(travelTicks(state, HOME, 'heights')).toBe(far - 1);
  });

  it('driving costs the time it says, and you cannot work on stock while out', () => {
    const state = newGame('DRIVE');
    const need = travelTicks(state, HOME, 'lake');
    expect(drive(state, 'lake')).toBe(true);
    expect(state.tick).toBe(need);
    expect(state.zone).toBe('lake');
    expect(state.ledger.driven).toBe(need);
    expect(flipOptions(state, state.inventory[0]).every((f) => !f.enabled)).toBe(true);
    expect(drive(state, 'lake')).toBe(false);
    expect(drive(state, 'nowhere')).toBe(false);
  });
});

suite('agreeing is not the same as done', () => {
  it('a price agreed in chat moves no cash until the meetup', () => {
    const state = rich('AGREE');
    const t = agree(state, 'estateGrandma', 'lamp', { friend: true });
    expect(state.cash).toBe(2000);
    expect(state.inventory.some((o) => o.itemId === 'lamp')).toBe(false);
    const slots = slotOptions(state, t);
    expect(slots.length).toBeGreaterThanOrEqual(2);
    expect(slots[0].key).toBe('asap');
    expect(slots[slots.length - 1].day).toBe(state.day + 1);
    for (const s of slots) if (s.day === state.day) expect(s.tick).toBeGreaterThan(state.tick);
  });

  it('buying: drive there, look it over, pay, and it rides home in the trunk', () => {
    const state = rich('BUY');
    const t = agree(state, 'estateGrandma', 'lamp', { friend: true });
    const m = book(state, t);
    expect(meetBlock(state, m)).toContain('RIVERSIDE');
    expect(startMeeting(state, m.id)).toBe(false);
    drive(state, 'river');
    expect(startMeeting(state, m.id)).toBe(true);
    expect(state.tick).toBeGreaterThanOrEqual(m.tick);
    expect(state.meeting!.stage).toBe('inspect');
    expect(meetOptions(state).find((o) => o.key === 'point')!.enabled).toBe(false);
    expect(meetAct(state, 'pay')).toBe(true);
    expect(t.outcome).toBe('deal');
    expect(state.cash).toBe(2000 - t.dealPrice!);
    const lamp = state.inventory.find((o) => o.itemId === 'lamp')!;
    expect(lamp.where).toBe('trunk');
    expect(state.ledger.bought).toBe(1);
    // Finish the scene however it goes, then drive home: the trunk is unloaded.
    let guard = 0;
    while (state.meeting && guard++ < 5) meetAct(state, meetOptions(state).find((o) => o.key === 'leave' || o.key === 'pass')!.key);
    expect(state.meeting).toBeNull();
    drive(state, HOME);
    expect(lamp.where).toBe('shelf');
  });

  it('something too big for the trunk goes straight home with you', () => {
    const state = rich('HAUL');
    const t = agree(state, 'firmDad', 'speakers', { friend: true });
    const m = book(state, t);
    drive(state, 'river');
    startMeeting(state, m.id);
    meetAct(state, 'pay');
    expect(state.meeting!.haulHome).toBe(true);
    let guard = 0;
    while (state.meeting && guard++ < 5) meetAct(state, meetOptions(state).find((o) => o.key === 'leave' || o.key === 'pass')!.key);
    expect(state.zone).toBe(HOME);
    expect(state.inventory.find((o) => o.itemId === 'speakers')!.where).toBe('shelf');
  });

  it('pointing out what the listing hid can only lower the price', () => {
    let won = 0, lost = 0;
    for (const seed of seeds) {
      const state = rich(seed);
      const t = agree(state, 'firmDad', 'chair', { friend: true, goods: { listed: 'good', cond: 'fair', defects: ['furn-wobble'] } });
      const m = book(state, t);
      drive(state, 'river');
      startMeeting(state, m.id);
      const before = state.meeting!.price;
      const point = meetOptions(state).find((o) => o.key === 'point')!;
      expect(point.enabled).toBe(true);
      meetAct(state, 'point');
      expect(state.meeting!.price).toBeLessThanOrEqual(before);
      if (state.meeting!.price < before) won++; else lost++;
      expect(meetOptions(state).find((o) => o.key === 'point')!.enabled).toBe(false);
      expect(state.stats.eye.xp).toBeGreaterThanOrEqual(1);
    }
    expect(won).toBeGreaterThan(10);
    expect(lost).toBeGreaterThan(5);
  });

  it('walking away at the door costs nothing but the drive', () => {
    const state = rich('WALK');
    const t = agree(state, 'firmDad', 'lamp', { friend: true });
    const m = book(state, t);
    drive(state, 'river');
    startMeeting(state, m.id);
    meetAct(state, 'walk');
    expect(t.outcome).toBe('walked');
    expect(state.cash).toBe(2000);
    expect(state.rep).toBe(0);
    expect(m.state).toBe('done');
  });
});

suite('selling in person', () => {
  it('buyers come to you unless you offered to deliver', () => {
    const state = newGame('PICKUP');
    const t = agree(state, 'lowballer', 'drill', { friend: true });
    const m = book(state, t);
    expect(m.pickup).toBe(true);
    expect(m.zone).toBe(HOME);
    const cash = state.cash;
    expect(startMeeting(state, m.id)).toBe(true);
    expect(state.meeting!.stage).toBe('cash');
    meetAct(state, 'hand');
    expect(t.outcome).toBe('deal');
    expect(state.cash).toBe(cash + t.dealPrice!);
    expect(state.inventory.some((o) => o.itemId === 'drill')).toBe(false);
    expect(state.ledger.sold).toBe(1);
  });

  it('a delivery is at their place, and the item rides in the trunk', () => {
    const state = newGame('DELIVER');
    const t = spawn(state, 'lowballer', 'drill');
    t.person.realOne = 90;
    t.person.zone = 'mill';
    expect(act(state, t.id, 'deliver')).toBe(true);
    if (t.outcome === 'open') act(state, t.id, 'accept');
    expect(t.outcome).toBe('agreed');
    expect(t.delivery).toBe(true);
    const m = book(state, t);
    expect(m.pickup).toBe(false);
    expect(m.zone).toBe('mill');
    const drill = state.inventory.find((o) => o.itemId === 'drill')!;
    drive(state, 'mill');
    expect(drill.where).toBe('trunk');
    expect(startMeeting(state, m.id)).toBe(true);
    meetAct(state, 'hand');
    expect(t.outcome).toBe('deal');
  });

  it('large things cannot be delivered', () => {
    const state = newGame('BIG');
    const t = spawn(state, 'lowballer', 'tv');
    const o = optionsFor(state, t).find((x) => x.key === 'deliver')!;
    expect(o.enabled).toBe(false);
    expect(o.why).toContain('trunk');
  });

  it('counterfeit cash: taking it loses the item, refusing it is right; refusing real money costs Rep', () => {
    const run = (funny: boolean, key: string): { state: GameState; t: Thread } => {
      const state = newGame(`FUNNY-${funny}-${key}`);
      const t = agree(state, 'lowballer', 'drill', { friend: true });
      startMeeting(state, book(state, t).id);
      state.meeting!.funny = funny;
      meetAct(state, key);
      return { state, t };
    };
    const taken = run(true, 'hand');
    expect(taken.t.outcome).toBe('scammed');
    expect(taken.state.cash).toBe(150);
    expect(taken.state.inventory.some((o) => o.itemId === 'drill')).toBe(false);
    const dodged = run(true, 'refuse');
    expect(dodged.t.outcome).toBe('walked');
    expect(dodged.state.rep).toBe(0);
    expect(dodged.state.inventory.some((o) => o.itemId === 'drill')).toBe(true);
    const rude = run(false, 'refuse');
    expect(rude.state.rep).toBe(-1);
  });

  it('an item lost to counterfeit cash closes every other chat about it', () => {
    const state = newGame('FUNNY-OTHERS');
    const a = agree(state, 'lowballer', 'drill', { friend: true });
    const asking = spawn(state, 'lowballer', 'drill');
    asking.person.patience = 99;
    asking.stockUid = a.stockUid;
    const booked = agree(state, 'ghoster', 'drill', { friend: true });
    booked.stockUid = a.stockUid;
    const mb = book(state, booked, 'tomorrow');
    startMeeting(state, book(state, a).id);
    state.meeting!.funny = true;
    meetAct(state, 'hand');
    expect(a.outcome).toBe('scammed');
    expect(asking.outcome).toBe('gone');
    expect(booked.outcome).toBe('gone');
    expect(mb.state).toBe('done');
    // Nothing is left open about a thing you do not have.
    expect(state.threads.some((t) => (t.outcome === 'open' || t.outcome === 'agreed') && t.stockUid !== null && !state.inventory.some((o) => o.uid === t.stockUid))).toBe(false);
  });

  it('once it is sold, anyone else booked for it is cancelled', () => {
    const state = newGame('TWO');
    const a = agree(state, 'lowballer', 'drill', { friend: true });
    const b = agree(state, 'ghoster', 'drill', { friend: true });
    const mb = book(state, b, 'tomorrow');
    startMeeting(state, book(state, a).id);
    meetAct(state, 'hand');
    expect(b.outcome).toBe('gone');
    expect(mb.state).toBe('done');
    expect(agenda(state).length).toBe(0);
  });
});

suite('people being people', () => {
  it('ghosters often do not show; real ones always do', () => {
    let flaked = 0;
    for (const seed of seeds) {
      const state = newGame(seed);
      const t = agree(state, 'ghoster', 'drill');
      const m = book(state, t);
      const before = state.tick;
      expect(startMeeting(state, m.id)).toBe(true);
      if (t.outcome === 'ghosted') {
        flaked++;
        expect(state.tick).toBeGreaterThan(before);
        expect(state.inventory.some((o) => o.itemId === 'drill')).toBe(true);
        expect(state.ledger.noShows).toBe(1);
        expect(meetOptions(state).map((o) => o.key)).toEqual(['leave']);
      }
      const friend = newGame(seed);
      const f = agree(friend, 'ghoster', 'drill', { friend: true });
      startMeeting(friend, book(friend, f).id);
      expect(f.outcome).toBe('agreed');
    }
    expect(flaked).toBeGreaterThan(seeds.length * 0.3);
    expect(flaked).toBeLessThan(seeds.length * 0.95);
  });

  it('lowballers try it on at the door; you can take it, hold, or send them off', () => {
    let tried = 0, heldWon = 0, heldLost = 0;
    for (const seed of seeds) {
      for (const key of ['take', 'hold']) {
        const state = newGame(seed);
        const t = agree(state, 'lowballer', 'drill');
        startMeeting(state, book(state, t).id);
        const meeting = state.meeting!;
        if (meeting.stage !== 'door') continue;
        tried++;
        const agreed = meeting.price, door = meeting.doorPrice!;
        expect(door).toBeLessThan(agreed);
        meetAct(state, key);
        if (key === 'take') { expect(meeting.price).toBe(door); expect(meeting.stage).toBe('cash'); }
        else if (t.outcome === 'walked') heldLost++;
        else { heldWon++; expect(meeting.price).toBe(agreed); }
      }
    }
    expect(tried).toBeGreaterThan(20);
    expect(heldWon).toBeGreaterThan(3);
    expect(heldLost).toBeGreaterThan(3);
  });

  it('staying three hours costs three hours and sometimes turns up a bargain', () => {
    let offers = 0, juicers = 0, talk = 0;
    for (const seed of seeds) {
      const state = rich(seed);
      const t = agree(state, 'estateGrandma', 'lamp', { friend: true });
      drive(state, 'river');
      startMeeting(state, book(state, t).id);
      meetAct(state, 'pay');
      if (state.meeting!.stage !== 'stay') continue;
      offers++;
      const tick = state.tick;
      meetAct(state, 'stay');
      expect(state.tick).toBe(tick + MEET.stayTicks);
      if ((state.meeting!.stage as string) === 'juicer') {
        juicers++;
        const j = state.meeting!.juicer!;
        expect(j.price).toBeLessThanOrEqual(Math.ceil(worth(j.goods) * 0.5) + 3);
        const cash = state.cash, n = state.inventory.length;
        if (meetOptions(state).find((o) => o.key === 'buy')!.enabled) {
          meetAct(state, 'buy');
          expect(state.cash).toBe(cash - j.price);
          expect(state.inventory.length).toBe(n + 1);
        }
      } else talk++;
    }
    expect(offers).toBeGreaterThan(seeds.length * 0.3);
    expect(juicers).toBeGreaterThan(talk);
    expect(talk).toBeGreaterThan(0);
  });
});

suite('time pressure', () => {
  it('leave someone waiting and they nudge, lose patience, then go', () => {
    const state = newGame('NUDGE');
    const t = spawn(state, 'lowballer', 'drill');
    const patience = t.person.patience;
    const window = ARCHETYPES.lowballer.replyWindow;
    expect(t.replyBy).toBe(state.tick + window);
    const said = t.log.length;
    wait(state, window);
    expect(t.person.patience).toBe(patience - 1);
    expect(t.log.length).toBe(said + 1);
    expect(t.log[t.log.length - 1].from).toBe('them');
    // Answering resets their clock. FAIR, because some of the cast cannot stand a STALL; and not a reply
    // this one loves, which would settle it on the spot.
    t.person.soft.tactic = 'sob';
    act(state, t.id, 'fair');
    t.person.patience = Math.min(t.person.patience, 1);
    if (t.outcome === 'open') expect(t.replyBy).toBeGreaterThan(state.tick);
    // Their window can outlast what is left of a short day, so bring it to the next tick.
    if (t.outcome === 'open') t.replyBy = state.tick + 1;
    wait(state, 1);
    expect(t.outcome).toBe('ghosted');
  });

  it('miss a meetup and it costs you Rep', () => {
    const state = rich('MISS');
    const t = agree(state, 'estateGrandma', 'lamp', { friend: true });
    const m = book(state, t);
    wait(state, m.tick - state.tick + MEET.grace);
    expect(m.state).toBe('set');
    wait(state, 1);
    expect(m.state).toBe('missed');
    expect(t.outcome).toBe('ghosted');
    expect(state.rep).toBe(-1);
    expect(state.ledger.missed).toBe(1);
  });

  it('overnight: a price with no time fixed is booked for the morning, a booked meetup stays, and you wake up at home', () => {
    const state = rich('NIGHT');
    const loose = agree(state, 'estateGrandma', 'lamp', { friend: true });
    const kept = agree(state, 'firmDad', 'chair', { friend: true });
    const m = book(state, kept, 'tomorrow');
    drive(state, 'lake');
    nextDay(state);
    expect(loose.outcome).toBe('agreed');
    expect(meetupFor(state, loose.id)!.day).toBe(state.day);
    expect(kept.outcome).toBe('agreed');
    expect(meetupFor(state, kept.id)).toBe(m);
    expect(state.zone).toBe(HOME);
    expect(state.ledger.startCash).toBe(state.cash);
    expect(state.rep).toBe(0);
  });

  it('closeNow settles an agreed deal for tests and the bot', () => {
    const state = rich('NOW');
    const t = agree(state, 'estateGrandma', 'lamp');
    expect(closeNow(state, t)).toBe(true);
    expect(t.outcome).toBe('deal');
    expect(state.inventory.some((o) => o.itemId === 'lamp')).toBe(true);
    expect(closeNow(state, t)).toBe(false);
  });
});
