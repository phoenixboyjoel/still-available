import { describe as suite, expect, it } from 'vitest';
import { ITEM_ART } from '../src/art/items.ts';
import { DIRTY_VALUE, SCRUB, SPOTLESS_VALUE } from '../src/content/flipping.ts';
import { flip, flipOptions, newGame } from '../src/sim/game.ts';
import { newScrub, scrubResult, shine, wipe } from '../src/sim/scrub.ts';
import type { Scrub } from '../src/sim/scrub.ts';
import { describe, worth } from '../src/sim/stock.ts';
import type { GameState, OwnedItem } from '../src/sim/types.ts';

const ART = Object.entries(ITEM_ART).map(([name, draw]) => { const buf = draw(); return { name, size: buf.w, solid: Array.from(buf.idx, (c) => c !== -1) }; });
const SEEDS = [1, 7, 4242];

/** A tidy hand: back and forth across each band of the picture, lifting between bands. */
function mow(s: Scrub, solid: boolean[], lane = 4): void {
  const n = s.size;
  for (let y = lane / 2; y < n; y += lane) {
    let lo = n, hi = -1;
    for (let yy = Math.max(0, Math.floor(y - lane / 2)); yy <= Math.min(n - 1, Math.ceil(y + lane / 2)); yy++) {
      for (let x = 0; x < n; x++) if (solid[yy * n + x]) { lo = Math.min(lo, x); hi = Math.max(hi, x); }
    }
    if (hi >= 0) wipe(s, lo, y, hi + 1, y);
  }
}
/** Then going back for whatever is thickest, a short rub at a time. */
function spots(s: Scrub): void {
  for (let guard = 0; guard < 600 && s.rag > 0; guard++) {
    let best = -1;
    for (let i = 0; i < s.grime.length; i++) if (s.grime[i] > 0.01 && (best < 0 || s.grime[i] > s.grime[best])) best = i;
    if (best < 0) return;
    const x = (best % s.size) + 0.5, y = Math.floor(best / s.size) + 0.5;
    wipe(s, x - 1, y, x + 1, y);
  }
}
/** A careless hand: scribbles over the whole square, item or not, and never lifts. */
function scribble(s: Scrub): void {
  for (let y = 2; y < s.size && s.rag > 0; y += 4) { wipe(s, 0, y, s.size, y); wipe(s, s.size, y, s.size, y + 4); }
}

function stock(state: GameState, itemId: string): OwnedItem {
  return state.inventory.find((o) => o.itemId === itemId)!;
}

suite('the grime', () => {
  it('lies only on the item, and the same item is dirty the same way every time', () => {
    for (const { solid, size } of ART.slice(0, 8)) {
      const a = newScrub(solid, size, 99), b = newScrub(solid, size, 99), c = newScrub(solid, size, 100);
      expect(Array.from(a.grime)).toEqual(Array.from(b.grime));
      expect(Array.from(a.grime)).not.toEqual(Array.from(c.grime));
      a.grime.forEach((g, i) => expect(g > 0).toBe(solid[i]));
      expect(shine(a)).toBe(0);
      expect(a.touched).toBe(false);
    }
  });

  it('has stains that take more than one pass', () => {
    const { solid, size } = ART[0];
    const s = newScrub(solid, size, 3);
    const deep = Array.from(s.grime).filter((g) => g >= SCRUB.stains.depth).length;
    expect(deep).toBeGreaterThan(0);
    mow(s, solid);
    expect(Array.from(s.grime).some((g) => g > 0.5)).toBe(true);
  });
});

suite('the rag', () => {
  it('wears with rubbing, not with lifting, and stops when it is gone', () => {
    const { solid, size } = ART[0];
    const s = newScrub(solid, size, 1);
    const off = wipe(s, 4, 16, 28, 16);
    expect(off).toBeGreaterThan(0);
    expect(s.rag).toBeCloseTo(s.ragMax - 24, 5);
    expect(s.touched).toBe(true);
    // The next rub starts somewhere else entirely: the jump between costs nothing.
    wipe(s, 4, 4, 5, 4);
    expect(s.rag).toBeCloseTo(s.ragMax - 25, 5);
    s.rag = 3;
    wipe(s, 0, 20, 30, 20);
    expect(s.rag).toBe(0);
    expect(wipe(s, 0, 24, 30, 24)).toBe(0);
  });

  it('a press that goes nowhere is a dab', () => {
    const { solid, size } = ART[0];
    const s = newScrub(solid, size, 1);
    const at = solid.findIndex((v, i) => v && solid[i + 1] && solid[i + size]);
    wipe(s, (at % size) + 0.5, Math.floor(at / size) + 0.5, (at % size) + 0.5, Math.floor(at / size) + 0.5);
    expect(s.rag).toBeCloseTo(s.ragMax - SCRUB.dab, 5);
    expect(shine(s)).toBeGreaterThan(0);
  });
});

suite('every item can be cleaned', () => {
  it('a careless scribble still gets it clean, but never spotless on its own', () => {
    let shone = 0;
    for (const { name, solid, size } of ART) for (const seed of SEEDS) {
      const s = newScrub(solid, size, seed);
      scribble(s);
      expect(scrubResult(shine(s)), `${name} seed ${seed}: ${shine(s).toFixed(2)}`).not.toBe('grimy');
      if (scrubResult(shine(s)) === 'spotless') shone += 1;
    }
    expect(shone / (ART.length * SEEDS.length)).toBeLessThan(0.1);
  });

  it('a tidy back-and-forth and then the stains gets it spotless with rag to spare', () => {
    for (const { name, solid, size } of ART) for (const seed of SEEDS) {
      const s = newScrub(solid, size, seed);
      mow(s, solid);
      const mowed = shine(s);
      spots(s);
      expect(scrubResult(shine(s)), `${name} seed ${seed}: ${mowed.toFixed(2)} then ${shine(s).toFixed(2)}`).toBe('spotless');
    }
  });

  it('the back-and-forth alone is usually not enough for spotless', () => {
    let shone = 0;
    for (const { solid, size } of ART) { const s = newScrub(solid, size, 7); mow(s, solid); if (scrubResult(shine(s)) === 'spotless') shone += 1; }
    expect(shone / ART.length).toBeLessThan(0.25);
  });
});

suite('cleaning by hand', () => {
  it('a plain wipe is what it always was: clean, never spotless', () => {
    const state = newGame('CLEAN');
    const o = stock(state, 'drill');
    const before = worth(o);
    expect(flip(state, o.uid, 'clean')).toBe(true);
    expect(o.dirty).toBe(false);
    expect(o.spotless).toBeUndefined();
    expect(worth(o) / before).toBeCloseTo(1 / DIRTY_VALUE, 1);
  });

  it('a good job comes out spotless and is worth more than a clean one', () => {
    const a = newGame('CLEAN'), b = newGame('CLEAN');
    const plain = stock(a, 'drill'), shiny = stock(b, 'drill');
    flip(a, plain.uid, 'clean', SCRUB.clean);
    expect(flip(b, shiny.uid, 'clean', SCRUB.spotless)).toBe(true);
    expect(plain.spotless).toBeUndefined();
    expect(shiny.spotless).toBe(true);
    expect(worth(shiny)).toBeGreaterThan(worth(plain));
    expect(worth(shiny) / worth(plain)).toBeCloseTo(SPOTLESS_VALUE, 1);
    expect(describe(b, shiny, true)).toContain('Spotless.');
    expect(a.tick).toBe(b.tick);
  });

  it('a bad job takes the time and leaves it grimy, to be done again', () => {
    const state = newGame('CLEAN');
    const o = stock(state, 'drill');
    const before = worth(o), tick = state.tick;
    expect(flip(state, o.uid, 'clean', SCRUB.clean - 0.01)).toBe(true);
    expect(o.dirty).toBe(true);
    expect(worth(o)).toBe(before);
    expect(state.tick).toBeGreaterThan(tick);
    expect(flipOptions(state, o).some((f) => f.action === 'clean')).toBe(true);
  });

  it('does not roll the run\'s dice', () => {
    const a = newGame('DICE'), b = newGame('DICE');
    const o = a.inventory.find((i) => i.dirty)!;
    const art = ART.find((x) => x.name === `item.${o.itemId}`) ?? ART[0];
    const s = newScrub(art.solid, art.size, o.uid);
    mow(s, art.solid);
    expect(a.rng.getState()).toEqual(b.rng.getState());
  });
});
