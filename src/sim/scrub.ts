import { SCRUB } from '../content/flipping.ts';
import { PRNG } from './prng.ts';

/**
 * Cleaning something by hand: grime lies over the item's picture, one cell per pixel, and a rag rubs it
 * off. Pure and self-contained: it never touches the run. The screen plays it and hands `flip()` the
 * share that came off; nothing here uses the run's dice, so playing it cannot change what a seed deals.
 */
export interface Scrub {
  /** The picture is `size` cells square. */
  size: number;
  /** How thick the grime is on each cell. 0 is clean; dust is about 1, a stain several. */
  grime: Float32Array;
  /** All the grime there was to begin with. */
  start: number;
  /** Rag left, in cells of rubbing. */
  rag: number;
  ragMax: number;
  /** The rag has been put to it. From here there is no backing out for free. */
  touched: boolean;
}

export type ScrubResult = 'grimy' | 'clean' | 'spotless';

/**
 * Lays the grime. `solid` says which cells of the picture are the item (anything truthy); `seed` fixes
 * where the stains fall, so the same item is dirty the same way every time you look at it.
 */
export function newScrub(solid: ArrayLike<number | boolean>, size: number, seed: number): Scrub {
  const rng = new PRNG(seed);
  const grime = new Float32Array(size * size);
  const cells: number[] = [];
  for (let i = 0; i < size * size; i++) if (solid[i]) { cells.push(i); grime[i] = rng.range(SCRUB.dust[0], SCRUB.dust[1]); }
  const stains = Math.max(SCRUB.stains.least, Math.round(cells.length / SCRUB.stains.cellsEach));
  let stained = 0;
  for (let n = 0; n < stains && cells.length > 0; n++) {
    const at = cells[rng.int(0, cells.length - 1)];
    const cx = (at % size) + 0.5, cy = Math.floor(at / size) + 0.5;
    const r = rng.range(SCRUB.stains.radius[0], SCRUB.stains.radius[1]);
    for (const i of cells) {
      const dx = (i % size) + 0.5 - cx, dy = Math.floor(i / size) + 0.5 - cy;
      if (dx * dx + dy * dy <= r * r && grime[i] < SCRUB.stains.depth) { grime[i] = SCRUB.stains.depth; stained += 1; }
    }
  }
  const ragMax = Math.round(SCRUB.rag.base + SCRUB.rag.perCell * cells.length + SCRUB.rag.perStained * stained);
  return { size, grime, start: left(grime), rag: ragMax, ragMax, touched: false };
}

function left(grime: Float32Array): number {
  let sum = 0;
  for (let i = 0; i < grime.length; i++) sum += grime[i];
  return sum;
}

/** The share of the grime that has come off, 0..1. */
export function shine(s: Scrub): number {
  return s.start <= 0 ? 1 : 1 - left(s.grime) / s.start;
}

/**
 * Rubs the rag from one spot to another, in cells of the picture. Rubbing wears the rag whether or not
 * anything is under it; lifting it and putting it down somewhere else costs nothing. A rub that goes
 * nowhere is a dab. Returns how much grime came off.
 */
export function wipe(s: Scrub, x0: number, y0: number, x1: number, y1: number): number {
  if (s.rag <= 0) return 0;
  const want = Math.max(SCRUB.dab, Math.hypot(x1 - x0, y1 - y0));
  const dist = Math.min(want, s.rag);
  const reach = dist / want;
  const steps = Math.max(1, Math.ceil(dist / 0.5));
  const bite = (SCRUB.bite * dist) / steps;
  const r = SCRUB.radius;
  let off = 0;
  for (let k = 1; k <= steps; k++) {
    const t = (k / steps) * reach;
    const px = x0 + (x1 - x0) * t, py = y0 + (y1 - y0) * t;
    for (let y = Math.max(0, Math.floor(py - r)); y <= Math.min(s.size - 1, Math.floor(py + r)); y++) {
      for (let x = Math.max(0, Math.floor(px - r)); x <= Math.min(s.size - 1, Math.floor(px + r)); x++) {
        const i = y * s.size + x;
        if (s.grime[i] <= 0) continue;
        const dx = x + 0.5 - px, dy = y + 0.5 - py;
        if (dx * dx + dy * dy > r * r) continue;
        const took = Math.min(s.grime[i], bite);
        s.grime[i] -= took;
        off += took;
      }
    }
  }
  s.rag = Math.max(0, s.rag - dist);
  s.touched = true;
  return off;
}

/** What a job that got this share off comes to. */
export function scrubResult(share: number): ScrubResult {
  return share >= SCRUB.spotless ? 'spotless' : share >= SCRUB.clean ? 'clean' : 'grimy';
}
