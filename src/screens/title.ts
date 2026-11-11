import { C } from '../art/palette.ts';
import { RENT, START_CASH } from '../content/run.ts';
import type { Batch } from '../render/batch.ts';
import { DAY_NAMES } from '../sim/types.ts';
import type { GameState } from '../sim/types.ts';
import type { Ui } from '../ui/ui.ts';

const SEED_CHARS = /^[A-Za-z0-9-]$/;
const SEED_MAX = 16;

/** The front door: carry on with the run in progress, or start one on a seed you can read and type. */
export class TitleScreen {
  private editing = false;
  private time = 0;

  constructor(
    private ui: Ui, private b: Batch,
    public seed: string,
    /** The run in progress, if there is one to resume. */
    public saved: GameState | null,
    private on: { resume: () => void; start: (seed: string) => void; reroll: () => string; muted: () => boolean },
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

    ui.panel(90, 26, 300, 218, C.red1, C.red3, C.red0);
    b.rect(93, 29, 294, 13, C.red0);
    ui.label('PALBOOK BAZAAR', 96, 32, C.orange);
    b.rect(93, 43, 294, 198, C.black);
    b.rect(94, 44, 292, 196, C.lcd);

    // TODO(joel): working title. The real one, and anything said under it, is yours to write.
    ui.labelCentre('STILL AVAILABLE?', 90, 300, 58, C.plum1, 3);
    ui.labelCentre('(WORKING TITLE)', 90, 300, 86, C.teal1);
    ui.labelCentre(`$${START_CASH} IN HAND.  $${RENT[0]} DUE SUNDAY NIGHT.`, 90, 300, 104, C.red1);

    const s = this.saved;
    if (s) {
      const where = `WEEK ${Math.floor(s.day / 7) + 1} ${DAY_NAMES[s.day % 7]}   $${s.cash}   SEED ${s.seed}`;
      if (ui.button(150, 124, 180, 20, 'CONTINUE', true, 'Pick the run up from the morning of the day you were on.')) this.on.resume();
      ui.labelCentre(where.slice(0, 46), 90, 300, 148, C.teal0);
    }

    const y = s ? 168 : 136;
    if (ui.button(150, y, 180, 20, 'NEW RUN', true, s ? 'Start over on the seed below. The run in progress is lost.' : 'Start a run on the seed below.')) {
      this.on.start(this.seed.length > 0 ? this.seed : this.on.reroll());
    }
    ui.label('SEED', 150, y + 30, C.teal1);
    ui.lcd(180, y + 26, 110, 15, this.editing ? C.cream : C.teal3);
    const caret = this.editing && Math.floor(this.time * 3) % 2 === 0 ? '_' : '';
    ui.label(`${this.seed}${caret}`, 184, y + 30, C.plum1);
    if (ui.over(180, y + 26, 110, 15)) {
      ui.hint = 'Same seed, same people, same bins. Click to type one.';
      if (ui.input.clicked) this.editing = true;
    } else if (ui.input.clicked) this.editing = false;
    if (ui.button(294, y + 26, 36, 15, 'ROLL', true, 'A new random seed.')) { this.seed = this.on.reroll(); this.editing = false; }

    if (this.editing) {
      for (const k of ui.input.keys) {
        if (k === 'Backspace') this.seed = this.seed.slice(0, -1);
        else if (k === 'Enter' || k === 'Escape') this.editing = false;
        else if (SEED_CHARS.test(k) && this.seed.length < SEED_MAX) this.seed += k.toUpperCase();
      }
    }
    ui.labelCentre(ui.hint ? ui.hint.slice(0, 76) : `F2 PICTURE QUALITY    F4 SOUND ${this.on.muted() ? 'OFF' : 'ON'}`, 0, 480, 252, C.lcd);
  }
}
