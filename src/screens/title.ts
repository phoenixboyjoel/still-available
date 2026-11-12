import { C } from '../art/palette.ts';
import { RENT, START_CASH } from '../content/run.ts';
import type { Batch } from '../render/batch.ts';
import { DAY_NAMES } from '../sim/types.ts';
import type { GameState } from '../sim/types.ts';
import type { Ui } from '../ui/ui.ts';

const SEED_CHARS = /^[A-Za-z0-9-]$/;
const SEED_MAX = 16;

export interface TitleHooks {
  resume: (slot: number) => void;
  start: (slot: number, seed: string) => void;
  erase: (slot: number) => void;
  collection: () => void;
  /** What the COLLECTION button says after its name, like "12/56". */
  collected: () => string;
  reroll: () => string;
  muted: () => boolean;
}

/** The front door: three save slots, a seed you can read and type for the next new run, and the collection. */
export class TitleScreen {
  private editing = false;
  private time = 0;
  /** The slot whose X was clicked once. A second click erases it; a click anywhere else lets it off. */
  private doomed: number | null = null;

  constructor(
    private ui: Ui, private b: Batch,
    public seed: string,
    /** The run in each slot, or null where there is none. */
    public slots: (GameState | null)[],
    private on: TitleHooks,
  ) {}

  update(dt: number): void {
    this.time += dt;
    const { ui, b } = this;
    ui.hint = '';
    b.begin();
    b.setLights(0.74, [{ x: 240, y: -40, z: 120, radius: 560, power: 0.55 }, { x: 240, y: 300, z: 60, radius: 200, power: 0.25 }]);
    b.rect(0, 0, 480, 270, C.teal1);
    b.rect(2, 2, 476, 266, C.teal0);
    b.rect(3, 3, 474, 264, C.teal1);

    ui.panel(90, 12, 300, 234, C.red1, C.red3, C.red0);
    b.rect(93, 15, 294, 13, C.red0);
    ui.label('PALBOOK BAZAAR', 96, 18, C.orange);
    b.rect(93, 29, 294, 214, C.black);
    b.rect(94, 30, 292, 212, C.lcd);

    // TODO(joel): working title. The real one, and anything said under it, is yours to write.
    ui.labelCentre('STILL AVAILABLE?', 90, 300, 40, C.plum1, 3);
    ui.labelCentre('(WORKING TITLE)', 90, 300, 68, C.teal1);
    ui.labelCentre(`$${START_CASH} IN HAND.  $${RENT[0]} DUE SUNDAY NIGHT.`, 90, 300, 82, C.red1);

    let touched = false;
    this.slots.forEach((s, i) => {
      const x = 104, y = 98 + i * 28, w = 272;
      b.rect(x, y, w, 25, C.black);
      b.rect(x + 1, y + 1, w - 2, 23, s ? C.cream : C.teal3);
      ui.label(String(i + 1), x + 6, y + 9, C.red1);
      if (!s) {
        ui.label('EMPTY', x + 20, y + 9, C.teal1);
        if (ui.button(x + w - 66, y + 4, 62, 17, 'NEW RUN', true, 'Start a run here, on the seed below.')) this.on.start(i, this.seed.length > 0 ? this.seed : this.on.reroll());
        return;
      }
      ui.label(`WEEK ${Math.floor(s.day / 7) + 1} ${DAY_NAMES[s.day % 7]}   $${s.cash} OF $${s.rent}`, x + 20, y + 4, C.plum1);
      ui.label(`SEED ${s.seed}`.slice(0, 26), x + 20, y + 14, C.teal0);
      if (this.doomed === i) {
        if (ui.button(x + w - 110, y + 4, 106, 17, 'ERASE IT? CLICK', true, 'Click again and this run is gone for good.')) { this.on.erase(i); this.doomed = null; touched = true; }
        return;
      }
      if (ui.button(x + w - 86, y + 4, 62, 17, 'CONTINUE', true, 'Pick this run up from the morning of the day you were on.')) this.on.resume(i);
      if (ui.button(x + w - 21, y + 4, 17, 17, 'X', true, 'Erase this run to free the slot.')) { this.doomed = i; touched = true; }
    });
    if (ui.input.clicked && !touched) this.doomed = null;

    const y = 186;
    ui.label('SEED', 104, y + 4, C.teal1);
    ui.lcd(134, y, 110, 15, this.editing ? C.cream : C.teal3);
    const caret = this.editing && Math.floor(this.time * 3) % 2 === 0 ? '_' : '';
    ui.label(`${this.seed}${caret}`, 138, y + 4, C.plum1);
    if (ui.over(134, y, 110, 15)) {
      ui.hint = 'The seed for the next new run. Same seed, same people, same bins. Click to type one.';
      if (ui.input.clicked) this.editing = true;
    } else if (ui.input.clicked) this.editing = false;
    if (ui.button(248, y, 36, 15, 'ROLL', true, 'A new random seed.')) { this.seed = this.on.reroll(); this.editing = false; }
    ui.label('FOR A NEW RUN', 292, y + 4, C.teal1);

    if (ui.button(150, 212, 180, 20, `COLLECTION  ${this.on.collected()}`, true, 'Everything you have ever had your hands on, across every run.')) this.on.collection();

    if (this.editing) {
      for (const k of ui.input.keys) {
        if (k === 'Backspace') this.seed = this.seed.slice(0, -1);
        else if (k === 'Enter' || k === 'Escape') this.editing = false;
        else if (SEED_CHARS.test(k) && this.seed.length < SEED_MAX) this.seed += k.toUpperCase();
      }
    }
    ui.labelCentre(ui.hint ? ui.hint.slice(0, 78) : `F2 PICTURE QUALITY    F4 SOUND ${this.on.muted() ? 'OFF' : 'ON'}`, 0, 480, 254, C.lcd);
  }
}
