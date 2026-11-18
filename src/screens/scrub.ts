import { ITEM_ART } from '../art/items.ts';
import { C } from '../art/palette.ts';
import { PixelBuf } from '../art/pixel-buf.ts';
import { SCRUB } from '../content/flipping.ts';
import { ITEMS } from '../content/items.ts';
import { FLAT, RELIEF } from '../render/batch.ts';
import type { Batch } from '../render/batch.ts';
import { newScrub, scrubResult, shine, wipe } from '../sim/scrub.ts';
import type { Scrub, ScrubResult } from '../sim/scrub.ts';
import { TICK_MINUTES } from '../sim/types.ts';
import type { OwnedItem } from '../sim/types.ts';
import type { Ui } from '../ui/ui.ts';
import type { Feel } from './feel.ts';

/** The item's picture, blown up, in the middle of the browser. One cell of grime is `cell` screen pixels. */
const PAD = { x: 143, y: 40, cell: 5 };
const X = 104, W = 238;
/** How long the verdict stays up before the item page comes back, seconds. */
const VERDICT = 1.3;
const WORD: Record<ScrubResult, string> = { grimy: 'STILL GRIMY', clean: 'CLEAN', spotless: 'SPOTLESS' };
const WORD_COLOUR: Record<ScrubResult, number> = { grimy: C.red1, clean: C.teal0, spotless: C.navy };

/** What the player did this frame, for the desk to act on. */
export type ScrubAct = 'stay' | 'back' | 'quick' | 'done' | 'close';

interface Job { uid: number; art: string; name: string; scrub: Scrub; last: [number, number] | null; armed: boolean }

/**
 * Cleaning something by hand: hold the button and rub the grime off the picture. It only plays the
 * game in src/sim/scrub.ts and reports what the player did; the desk sends the command that spends
 * the time and changes the item.
 */
export class ScrubView {
  private job: Job | null = null;
  private verdict: { result: ScrubResult; art: string; name: string; scrub: Scrub; t: number } | null = null;

  constructor(private ui: Ui, private b: Batch, private feel: Feel) {}

  start(o: OwnedItem): void {
    const art = ITEMS[o.itemId].art;
    const buf = ITEM_ART[art]();
    // The stains fall by which item it is, not by the run's dice: looking at it changes nothing.
    this.job = { uid: o.uid, art, name: ITEMS[o.itemId].name, scrub: newScrub(Array.from(buf.idx, (c) => c !== -1), buf.w, o.uid * 7919 + buf.w), last: null, armed: false };
    this.verdict = null;
  }

  /** The item being cleaned, or null. */
  get uid(): number | null { return this.job?.uid ?? null; }
  /** The rag has been put to it: walking away now still costs the time. */
  get touched(): boolean { return this.job?.scrub.touched ?? false; }
  /** The share of the grime that is off, for the command. */
  get share(): number { return this.job ? shine(this.job.scrub) : 0; }

  /** Put it down without a word: nothing was spent. */
  drop(): void { this.job = null; this.verdict = null; }

  /** The desk has sent the command; show how it came out. */
  finish(result: ScrubResult): void {
    if (this.job) this.verdict = { result, art: this.job.art, name: this.job.name, scrub: this.job.scrub, t: 0 };
    this.job = null;
  }

  private phased(kind: 'dust' | 'thin' | 'stain', i: number, j: number): string {
    const name = `grime:${kind}:${i % 2}${j % 2}`;
    if (!this.b.atlas.has(name)) {
      const buf = new PixelBuf(PAD.cell, PAD.cell);
      // The pattern is laid in screen pixels, so neighbouring cells join up whichever cell they start in.
      for (let y = 0; y < PAD.cell; y++) for (let x = 0; x < PAD.cell; x++) {
        const gx = x + (i % 2), gy = y + (j % 2);
        if (kind === 'thin' ? gx % 2 === 0 && gy % 2 === 0 : (gx + gy) % 2 === 0) buf.set(x, y, kind === 'stain' ? C.plum1 : C.brown0, 0);
      }
      this.b.atlas.add(name, buf);
    }
    return name;
  }

  private drawItem(art: string, s: Scrub | null): void {
    const { ui, b } = this;
    const side = PAD.cell * 32;
    ui.lcd(PAD.x - 3, PAD.y - 3, side + 6, side + 6, C.teal2);
    b.sprite(art, PAD.x, PAD.y, RELIEF, PAD.cell);
    if (!s) return;
    for (let j = 0; j < s.size; j++) for (let i = 0; i < s.size; i++) {
      const g = s.grime[j * s.size + i];
      if (g <= 0.04) continue;
      const x = PAD.x + i * PAD.cell, y = PAD.y + j * PAD.cell;
      if (g > 2) b.rect(x, y, PAD.cell, PAD.cell, C.plum1, FLAT);
      else if (g > 1.05) { b.rect(x, y, PAD.cell, PAD.cell, C.brown0, FLAT); b.sprite(this.phased('stain', i, j), x, y, FLAT); }
      else b.sprite(this.phased(g > 0.4 ? 'dust' : 'thin', i, j), x, y, FLAT);
    }
  }

  private gauges(s: Scrub): void {
    const { ui, b } = this;
    ui.labelCentre('RAG', X, 36, 46, C.teal1);
    ui.gauge(X + 12, 58, 12, 120, s.rag / s.ragMax, s.rag / s.ragMax < 0.2 ? C.red2 : C.cream);
    if (ui.over(X, 44, 36, 136)) ui.hint = 'The rag wears out as you rub, on the item or off it. Lifting it costs nothing.';
    const sx = X + W - 36;
    ui.labelCentre('SHINE', sx, 36, 46, C.teal1);
    ui.gauge(sx + 12, 58, 12, 120, shine(s), C.sky);
    // The two marks to reach: clean, and spotless.
    for (const [at, colour] of [[SCRUB.clean, C.teal0], [SCRUB.spotless, C.navy]] as [number, number][]) {
      const y = 58 + 119 - Math.round(118 * at);
      b.rect(sx + 6, y, 5, 1, colour, FLAT);
      b.rect(sx + 25, y, 5, 1, colour, FLAT);
    }
    if (ui.over(sx, 44, 36, 136)) ui.hint = 'How much of the grime is off. The lower mark is clean, the top one spotless, which sells for more.';
  }

  /** Draws the page and plays a frame of it. `ticks` is what the job costs. */
  draw(dt: number, time: number, ticks: number): ScrubAct {
    const { ui, b } = this;
    const side = PAD.cell * 32;
    const v = this.verdict;
    if (v) {
      v.t += dt;
      ui.label(`CLEANING THE ${v.name.toUpperCase()}`, X, 28, C.teal1);
      this.drawItem(v.art, v.result === 'grimy' ? v.scrub : null);
      if (v.result === 'spotless') {
        // Glints, hopping about the picture.
        for (let n = 0; n < 6; n++) {
          const step = Math.floor(time * 6 + n * 1.7), gx = PAD.x + 12 + ((step * 53 + n * 97) % (side - 24)), gy = PAD.y + 12 + ((step * 31 + n * 61) % (side - 24));
          b.rect(gx - 2, gy, 5, 1, C.yellow, FLAT); b.rect(gx, gy - 2, 1, 5, C.yellow, FLAT); b.rect(gx, gy, 1, 1, C.cream, FLAT);
        }
      }
      const text = v.result === 'spotless' ? 'SPOTLESS!' : WORD[v.result];
      const w = text.length * 12 + 10;
      b.rect(PAD.x + (side - w) / 2 - 1, PAD.y + 66, w + 2, 26, WORD_COLOUR[v.result], FLAT);
      b.rect(PAD.x + (side - w) / 2, PAD.y + 67, w, 24, C.cream, FLAT);
      ui.labelCentre(text, PAD.x, side, PAD.y + 72, WORD_COLOUR[v.result], 2);
      ui.labelCentre(v.result === 'grimy' ? 'The time is gone. It needs doing again.' : v.result === 'spotless' ? 'It will sell for more like this.' : 'Good enough to sell.', X, W, 204, C.plum1);
      if (v.t >= VERDICT || (v.t > 0.25 && ui.input.clicked)) { this.verdict = null; return 'close'; }
      return 'stay';
    }
    const job = this.job;
    if (!job) return 'close';
    const s = job.scrub;
    ui.label(`CLEANING THE ${job.name.toUpperCase()}`, X, 28, C.teal1);
    this.drawItem(job.art, s);
    this.gauges(s);

    // The rag: only a press that began after the page opened counts, so the click that opened it does not rub.
    const { mx, my, down } = ui.input;
    if (!down) job.armed = true;
    const reach = SCRUB.radius * PAD.cell;
    const on = mx >= PAD.x - reach && my >= PAD.y - reach && mx < PAD.x + side + reach && my < PAD.y + side + reach;
    if (on && !ui.hint) ui.hint = 'Hold the button and rub. Lift it to move for free. Dark stains take a few goes.';
    if (down && job.armed && on && s.rag > 0) {
      const at: [number, number] = [(mx - PAD.x) / PAD.cell, (my - PAD.y) / PAD.cell];
      const from = job.last ?? at;
      const moved = Math.hypot(at[0] - from[0], at[1] - from[1]);
      if (!job.last || moved > 0) {
        const off = wipe(s, from[0], from[1], at[0], at[1]);
        if (off > 0.02) this.feel.fire('scrub'); else if (moved > 0.4) this.feel.fire('squeak');
      }
      job.last = at;
    } else job.last = null;
    if (on) {
      // The rag itself, under the pointer. It dips a pixel while it is pressed down.
      const rx = Math.round(mx) - 5, ry = Math.round(my) - 3 + (down && job.armed ? 1 : 0);
      b.rect(rx - 1, ry - 1, 13, 9, C.black, FLAT);
      b.rect(rx, ry, 11, 7, s.rag > 0 ? C.cream : C.grey0, FLAT);
      b.rect(rx, ry + 5, 11, 2, s.rag > 0 ? C.grey1 : C.plum3, FLAT);
      b.rect(rx + 3, ry + 1, 1, 4, C.grey1, FLAT);
    }

    const sofar = scrubResult(shine(s));
    const cost = `${ticks * TICK_MINUTES} minutes`;
    if (!s.touched) {
      ui.labelCentre('HOLD THE BUTTON AND RUB', X, W, 204, C.plum1);
      if (ui.button(X, 213, 60, 14, 'BACK', true, 'Leave it for now. Nothing spent.')) return 'back';
      if (ui.button(X + W - 90, 213, 90, 14, 'QUICK WIPE', true, `Skip the scrubbing. It comes out clean, never spotless. ${cost} either way.`)) return 'quick';
      return 'stay';
    }
    ui.labelCentre(s.rag > 0 ? `SO FAR: ${WORD[sofar]}` : 'THE RAG IS DONE', X, W, 204, WORD_COLOUR[sofar]);
    if (s.rag <= 0 && !down) return 'done';
    if (ui.button(X + W - 90, 213, 90, 14, 'DONE', true, `Stop here: ${WORD[sofar].toLowerCase()}. It took the ${cost} either way.`)) return 'done';
    return 'stay';
  }
}
