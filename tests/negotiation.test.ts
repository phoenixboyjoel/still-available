import { describe, expect, it } from 'vitest';
import { ARCHETYPES, RARITY_REAL } from '../src/content/archetypes.ts';
import { REPORT_REP_PER_DAY } from '../src/content/run.ts';
import { act, closeNow, newGame, nextDay, optionsFor, spawn, START_CASH } from '../src/sim/game.ts';
import { PRNG } from '../src/sim/prng.ts';
import type { GameState, Thread } from '../src/sim/types.ts';

const seeds = Array.from({ length: 120 }, (_, i) => `T-${i}`);
const ids = Object.keys(ARCHETYPES);
const itemFor = (id: string): string => (id === 'gearEvangelist' ? 'speakers' : 'lamp');

/** Answer anything pending (first option), so a haggle policy can carry on. */
function clearPending(state: GameState, t: Thread): void {
  let guard = 0;
  while (t.outcome === 'open' && t.pending && guard++ < 5) act(state, t.id, optionsFor(state, t)[0].key);
}

function play(seed: string, archetype: string, keys: string[]): { state: GameState; t: Thread } {
  const state = newGame(seed);
  state.cash = 1000;
  // Sellers' things are grimy, so there is always a flaw to point at.
  const t = spawn(state, archetype, itemFor(archetype), ARCHETYPES[archetype].role === 'seller' ? { dirty: true } : {});
  for (const k of keys) {
    clearPending(state, t);
    if (t.outcome !== 'open') break;
    act(state, t.id, k);
  }
  // Step 4 made the handover a meetup; these tests are about the haggle, so settle it on the spot.
  closeNow(state, t);
  return { state, t };
}

describe('negotiation', () => {
  it('same seed and same commands give the same game', () => {
    const keys = ['flatter', 'fair', 'split', 'firm', 'accept'];
    for (const id of ids) {
      const a = play('SAME', id, keys);
      const b = play('SAME', id, keys);
      expect(JSON.stringify({ ...a.state, rng: 0 })).toBe(JSON.stringify({ ...b.state, rng: 0 }));
    }
  });

  it('random play never breaks the rules, for every archetype', () => {
    for (const id of ids) {
      for (const seed of seeds) {
        const state = newGame(seed);
        const t = spawn(state, id, itemFor(id));
        const rng = new PRNG(`policy-${seed}`);
        let guard = 0;
        while (t.outcome === 'open' && guard++ < 40) {
          const opts = optionsFor(state, t).filter((o) => o.enabled);
          if (opts.length === 0) break;
          expect(act(state, t.id, rng.pick(opts).key)).toBe(true);
          expect(Number.isFinite(t.person.price)).toBe(true);
          expect(t.person.price).toBeGreaterThanOrEqual(0);
        }
        expect(state.cash).toBeGreaterThanOrEqual(0);
        expect(t.person.mood).toBeGreaterThanOrEqual(-3);
        expect(t.person.realOne).toBeGreaterThanOrEqual(0);
        expect(t.person.realOne).toBeLessThanOrEqual(100);
        if (t.outcome === 'agreed') {
          const p = t.person;
          if (p.role === 'seller') expect(t.dealPrice!).toBeGreaterThanOrEqual(Math.floor(p.limit * 0.8) - 5);
          else expect(t.dealPrice!).toBeLessThanOrEqual(Math.ceil(p.limit * 1.2) + 5);
        }
      }
    }
  });

  it('every reply has a filled-in player line, for every archetype', () => {
    for (const id of ids) {
      const { state, t } = play('LINES', id, []);
      clearPending(state, t);
      for (const o of optionsFor(state, t)) {
        expect(o.line.length).toBeGreaterThan(3);
        expect(o.line).not.toContain('{');
      }
    }
  });

  it('repeated lowballs get a Firm-Price Dad to block you', () => {
    const blocked = seeds.filter((s) => play(s, 'firmDad', ['lowball', 'lowball', 'lowball']).t.outcome === 'blocked');
    expect(blocked.length).toBeGreaterThan(seeds.length * 0.8);
  });

  it('a block costs rep; a deal moves cash and stock', () => {
    const b = play('B', 'firmDad', ['lowball', 'lowball', 'lowball', 'lowball']);
    expect(b.t.outcome).toBe('blocked');
    expect(b.state.rep).toBe(-1);
    const d = play('D', 'estateGrandma', ['accept']);
    expect(d.t.outcome).toBe('deal');
    expect(d.state.cash).toBe(1000 - d.t.dealPrice!);
    expect(d.state.inventory.some((i) => i.itemId === 'lamp' && i.paid === d.t.dealPrice)).toBe(true);
  });

  it('deeper-cut answers earn more respect (the Krillion rule)', () => {
    expect(RARITY_REAL.common).toBeLessThan(RARITY_REAL.uncommon);
    expect(RARITY_REAL.uncommon).toBeLessThan(RARITY_REAL.rare);
    expect(RARITY_REAL.rare).toBeLessThan(RARITY_REAL.superRare);
    const gain = (seed: string, level: number, want: string): number | null => {
      const state = newGame(seed);
      state.scenes.audioTech.level = level;
      const t = spawn(state, 'gearEvangelist', 'speakers');
      if (t.pending?.kind !== 'question') return null;
      const pending = t.pending;
      const q = ARCHETYPES.gearEvangelist.questions.find((x) => x.id === pending.id)!;
      const idx = q.answers.findIndex((a) => a.rarity === want);
      const opt = optionsFor(state, t).find((o) => o.key === `ans:${idx}`);
      if (!opt) return null;
      const before = t.person.realOne;
      act(state, t.id, opt.key);
      return t.person.realOne - before;
    };
    // A seed where the evangelist opens with a question.
    const seed = seeds.find((s) => gain(s, 3, 'common') !== null)!;
    expect(seed).toBeDefined();
    expect(gain(seed, 3, 'rare')!).toBeGreaterThan(gain(seed, 3, 'common')!);
    expect(gain(seed, 3, 'insult')!).toBeLessThan(0);
    // A rare answer is not on the menu until you know the scene.
    expect(gain(seed, 0, 'rare')).toBeNull();
  });

  it('hitting a hot button is worse than the same tactic on someone without it', () => {
    let hot = 0, cold = 0, nHot = 0, nCold = 0;
    for (const seed of seeds) {
      const { t } = play(seed, 'firmDad', ['flaw']);
      if (t.person.hot.tactic === 'flaw') { hot += t.person.realOne; nHot++; } else { cold += t.person.realOne; nCold++; }
    }
    expect(nHot).toBeGreaterThan(5);
    expect(nCold).toBeGreaterThan(5);
    expect(hot / nHot).toBeLessThan(cold / nCold - 8);
  });

  it('scammers: accepting loses the item, reporting earns rep, false reports cost it', () => {
    const scam = play('S1', 'scammer', ['accept']);
    expect(scam.t.outcome).toBe('scammed');
    expect(scam.state.inventory.some((i) => i.uid === scam.t.stockUid)).toBe(false);
    expect(scam.state.cash).toBeLessThan(1000);
    const rep = play('S2', 'scammer', ['report']);
    expect(rep.t.outcome).toBe('reported');
    expect(rep.state.rep).toBe(1);
    // Only the first report of the day is worth a point; the next morning it is again.
    const farm = newGame('S4');
    const report = (): Thread => { const t = spawn(farm, 'scammer', 'lamp'); act(farm, t.id, 'report'); return t; };
    expect(report().outcome).toBe('reported');
    expect(farm.rep).toBe(REPORT_REP_PER_DAY);
    const second = report();
    expect(second.outcome).toBe('reported');
    expect(second.log[second.log.length - 1].text).not.toContain('Rep');
    expect(farm.rep).toBe(REPORT_REP_PER_DAY);
    nextDay(farm);
    report();
    expect(farm.rep).toBe(REPORT_REP_PER_DAY + 1);
    const wrong = play('S3', 'lowballer', ['report']);
    expect(wrong.t.outcome).toBe('blocked');
    expect(wrong.state.rep).toBe(-1);
  });

  it('selling: cash goes up, the item leaves, and other buyers are told it is gone', () => {
    const state = newGame('SELL');
    const a = spawn(state, 'lowballer', 'lamp');
    const b = spawn(state, 'ghoster', 'lamp');
    expect(a.stockUid).toBe(b.stockUid);
    const cash = state.cash;
    act(state, a.id, 'accept');
    closeNow(state, a);
    expect(a.outcome).toBe('deal');
    expect(state.cash).toBe(cash + a.dealPrice!);
    expect(state.inventory.some((i) => i.uid === a.stockUid)).toBe(false);
    expect(b.outcome).toBe('gone');
    expect(state.cash).toBeGreaterThanOrEqual(START_CASH);
  });

  it('holding firm gets more out of a lowballer than taking the first offer', () => {
    let first = 0, held = 0, n = 0;
    for (const seed of seeds) {
      const a = play(seed, 'lowballer', ['accept']);
      const b = play(seed, 'lowballer', ['lowball', 'firm', 'stall', 'firm', 'accept']);
      if (b.t.outcome !== 'deal') continue;
      first += a.t.dealPrice!; held += b.t.dealPrice!; n++;
    }
    expect(n).toBeGreaterThan(seeds.length / 2);
    expect(held / n).toBeGreaterThan((first / n) * 1.3);
  });

  it('a Real One comes back with a private listing', () => {
    const state = newGame('REAL');
    state.cash = 1000;
    const t = spawn(state, 'estateGrandma', 'lamp');
    clearPending(state, t);
    t.person.realOne = 90;
    act(state, t.id, 'accept');
    closeNow(state, t);
    expect(t.outcome).toBe('deal');
    expect(state.contacts.some((c) => c.name === t.person.name && c.standing === 'realOne')).toBe(true);
    nextDay(state);
    const priv = state.listings.find((l) => l.isPrivate);
    expect(priv).toBeDefined();
    expect(priv!.person.name).toBe(t.person.name);
    expect(priv!.person.realOne).toBeGreaterThanOrEqual(70);
  });
});
