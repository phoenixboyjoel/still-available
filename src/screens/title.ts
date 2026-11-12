import { C } from '../art/palette.ts';
import { ITEMS, SCENE_LABELS } from '../content/items.ts';
import { STAT_LABELS } from '../content/flipping.ts';
import { KITS } from '../content/kits.ts';
import type { KitDef } from '../content/kits.ts';
import { RELICS } from '../content/relics.ts';
import { RENT } from '../content/run.ts';
import { FLAT, RELIEF } from '../render/batch.ts';
import type { Batch } from '../render/batch.ts';
import { DAY_NAMES } from '../sim/types.ts';
import type { GameState, SceneId, StatId } from '../sim/types.ts';
import { wrap } from '../ui/ui.ts';
import type { Ui } from '../ui/ui.ts';

const SEED_CHARS = /^[A-Za-z0-9-]$/;
const SEED_MAX = 16;

/** What the title shows about one save file. */
export interface FileInfo {
  exists: boolean;
  /** Like "12/74". */
  found: string;
  runs: number;
  bestWeeks: number;
  run: GameState | null;
}

export interface TitleHooks {
  files: () => FileInfo[];
  open: (file: number) => void;
  erase: (file: number) => void;
  /** The open file's run in progress, if it has one. */
  run: () => GameState | null;
  resume: () => void;
  start: (seed: string, kit: string) => void;
  tutorial: () => void;
  collection: () => void;
  collected: () => string;
  /** Whether the open file has earned this kit. */
  kitOpen: (kit: KitDef) => boolean;
  reroll: () => string;
  muted: () => boolean;
  /** The name of the picture setting, for the footer. */
  picture: () => string;
}

const where = (s: GameState): string => `WEEK ${Math.floor(s.day / 7) + 1} ${DAY_NAMES[s.day % 7]}  $${s.cash} OF $${s.rent}`;

/**
 * The front of the game, in three steps: pick a save file, then the menu for that file, then, for
 * a new run, the kit you start with and the seed. Nothing starts until you say so.
 */
export class TitleScreen {
  mode: 'files' | 'menu' | 'setup' = 'files';
  /** Which file is open, for the menu's heading. */
  file = 0;
  private editing = false;
  private time = 0;
  /** The file whose X was clicked once. A second click erases it; a click anywhere else lets it off. */
  private doomed: number | null = null;
  private kit = 0;

  constructor(private ui: Ui, private b: Batch, public seed: string, private on: TitleHooks) {}

  update(dt: number): void {
    this.time += dt;
    const { ui, b } = this;
    ui.hint = '';
    b.begin();
    b.setLights(0.74, [{ x: 240, y: -40, z: 120, radius: 560, power: 0.55 }, { x: 240, y: 300, z: 60, radius: 200, power: 0.25 }]);
    b.rect(0, 0, 480, 270, C.plum3);
    b.rect(2, 2, 476, 266, C.black);
    b.rect(3, 3, 474, 264, C.plum2);

    if (this.mode === 'setup') this.drawSetup();
    else {
      ui.panel(90, 12, 300, 234, C.red1, C.red3, C.red0);
      b.rect(93, 15, 294, 13, C.red0);
      ui.label('PALBOOK BAZAAR', 96, 18, C.orange);
      b.rect(93, 29, 294, 214, C.black);
      b.rect(94, 30, 292, 212, C.lcd);
      // TODO(joel): working title. The real one, and anything said under it, is yours to write.
      ui.labelCentre('STILL AVAILABLE?', 90, 300, 40, C.plum1, 3);
      ui.labelCentre('(WORKING TITLE)', 90, 300, 68, C.teal1);
      if (this.mode === 'files') this.drawFiles(); else this.drawMenu();
    }
    ui.labelCentre(ui.hint ? ui.hint.slice(0, 78) : `F2 PICTURE: ${this.on.picture()}    F4 SOUND ${this.on.muted() ? 'OFF' : 'ON'}`, 0, 480, 254, C.lcd);
  }

  private drawFiles(): void {
    const { ui, b } = this;
    ui.labelCentre('PICK A SAVE FILE', 90, 300, 84, C.red1);
    let touched = false;
    this.on.files().forEach((f, i) => {
      const x = 104, y = 100 + i * 34, w = 272;
      b.rect(x, y, w, 30, C.black);
      b.rect(x + 1, y + 1, w - 2, 28, f.exists ? C.cream : C.teal3);
      ui.label(`FILE ${i + 1}`, x + 6, y + 5, C.red1);
      if (this.doomed === i) {
        if (ui.button(x + w - 110, y + 6, 106, 18, 'ERASE IT? CLICK', true, 'Click again and this file, its run and its collection are gone for good.')) { this.on.erase(i); this.doomed = null; touched = true; }
        return;
      }
      if (!f.exists) {
        ui.label('EMPTY', x + 6, y + 17, C.teal1);
        if (ui.button(x + w - 66, y + 6, 62, 18, 'NEW FILE', true, 'Start a save file here. It keeps its own run and its own collection.')) this.on.open(i);
        return;
      }
      // Thirty-odd characters is all the room there is beside the buttons.
      ui.label(`${f.found} FOUND  BEST WEEK ${f.bestWeeks}/${RENT.length}`, x + 52, y + 5, C.plum1);
      ui.label((f.run ? `RUN: ${where(f.run)}` : 'NO RUN IN PROGRESS').slice(0, 32), x + 6, y + 17, C.teal0);
      if (ui.over(x, y, w - 70, 30)) ui.hint = `${f.runs} run${f.runs === 1 ? '' : 's'} started on this file.`;
      if (ui.button(x + w - 64, y + 6, 40, 18, 'OPEN', true, 'Open this save file.')) this.on.open(i);
      if (ui.button(x + w - 21, y + 6, 17, 18, 'X', true, 'Erase this file: its run and everything it has collected.')) { this.doomed = i; touched = true; }
    });
    if (ui.input.clicked && !touched) this.doomed = null;
  }

  private drawMenu(): void {
    const { ui } = this;
    const run = this.on.run();
    ui.labelCentre(run ? `FILE ${this.file + 1}   RUN: ${where(run)}` : `FILE ${this.file + 1}   NO RUN IN PROGRESS`, 90, 300, 84, C.red1);
    let y = run ? 98 : 104;
    const button = (text: string, hint: string, act: () => void, h = 20): void => {
      if (ui.button(150, y, 180, h, text, true, hint)) act();
      y += h + 5;
    };
    if (run) button('CONTINUE', 'Pick your run up where you left it.', () => this.on.resume());
    button('NEW RUN', run ? 'Choose how to start a new run. Starting one replaces the run in progress.' : 'Choose how you start, then go.', () => { this.mode = 'setup'; });
    button('TUTORIAL', 'A guided practice week with a coach. Nothing in it is saved. Start here if you are new.', () => this.on.tutorial());
    button(`COLLECTION  ${this.on.collected()}`, 'Everything this file has ever had its hands on.', () => this.on.collection());
    button('CHANGE FILE', 'Back to the three save files.', () => { this.mode = 'files'; }, 15);
    if (ui.input.keys.includes('Escape')) this.mode = 'files';
  }

  private drawSetup(): void {
    const { ui, b } = this;
    const kits = Object.values(KITS);
    const keys = ui.input.keys;
    if (!this.editing && keys.includes('ArrowLeft')) this.kit = (this.kit + kits.length - 1) % kits.length;
    if (!this.editing && keys.includes('ArrowRight')) this.kit = (this.kit + 1) % kits.length;
    const kit = kits[this.kit];
    const open = this.on.kitOpen(kit);

    ui.labelCentre('NEW RUN', 0, 480, 10, C.cream, 2);
    ui.labelCentre('PICK HOW YOU START', 0, 480, 30, C.lcd);

    // The card.
    const x = 130, y = 44, w = 220, h = 138;
    ui.panel(x, y, w, h, C.red1, C.red3, C.red0);
    b.rect(x + 3, y + 3, w - 6, h - 6, C.black);
    b.rect(x + 4, y + 4, w - 8, h - 8, open ? C.cream : C.teal3);
    ui.labelCentre(kit.name.toUpperCase(), x, w, y + 10, open ? C.red1 : C.teal0, 2);
    if (open) {
      // What is in the box: the stock, then the relics.
      const things = [...kit.stock.map((id) => ITEMS[id].art), ...kit.relics.map((id) => RELICS[id].art)];
      const tx = x + Math.floor((w - things.length * 36) / 2);
      things.forEach((art, i) => {
        b.rect(tx + i * 36, y + 32, 34, 34, C.teal2, FLAT);
        b.sprite(art, tx + i * 36 + (art.startsWith('relic.') ? 7 : 1), y + 33 + (art.startsWith('relic.') ? 6 : 0), RELIEF);
      });
      if (things.length === 0) ui.labelCentre('EMPTY SHELVES', x, w, y + 45, C.teal1);
      wrap(kit.text, 30).slice(0, 4).forEach((line, i) => ui.labelCentre(line, x, w, y + 72 + i * 10, C.plum1));
      const knows = [
        ...Object.entries(kit.scenes).map(([id, n]) => `${SCENE_LABELS[id as SceneId].split(' ')[0].toUpperCase()} ${n}`),
        ...Object.entries(kit.stats).map(([id, n]) => `${STAT_LABELS[id as StatId]} ${n}`),
      ];
      ui.labelCentre([`$${kit.cash}`, kit.rep !== 0 ? `REP ${kit.rep}` : '', ...knows].filter((s) => s !== '').join('   '), x, w, y + 118, C.red1);
    } else {
      ui.labelCentre('LOCKED', x, w, y + 44, C.teal0, 2);
      ui.labelCentre('TO UNLOCK IT:', x, w, y + 76, C.teal1);
      wrap(kit.unlockText, 30).slice(0, 2).forEach((line, i) => ui.labelCentre(line, x, w, y + 90 + i * 10, C.plum1));
    }
    if (ui.button(x - 30, y + 48, 22, 42, '<', true, 'The kit before this one. The left arrow key works too.')) this.kit = (this.kit + kits.length - 1) % kits.length;
    if (ui.button(x + w + 8, y + 48, 22, 42, '>', true, 'The next kit. The right arrow key works too.')) this.kit = (this.kit + 1) % kits.length;
    kits.forEach((k, i) => b.rect(240 - kits.length * 5 + i * 10, y + h + 5, 6, 4, i === this.kit ? C.yellow : this.on.kitOpen(k) ? C.lcd : C.teal0, FLAT));

    // The seed.
    const sy = 198;
    ui.label('SEED', 150, sy + 4, C.lcd);
    ui.lcd(180, sy, 110, 15, this.editing ? C.cream : C.teal3);
    const caret = this.editing && Math.floor(this.time * 3) % 2 === 0 ? '_' : '';
    ui.label(`${this.seed}${caret}`, 184, sy + 4, C.plum1);
    if (ui.over(180, sy, 110, 15)) {
      ui.hint = 'Same seed, same people, same bins. Click to type one.';
      if (ui.input.clicked) this.editing = true;
    } else if (ui.input.clicked) this.editing = false;
    if (ui.button(294, sy, 36, 15, 'ROLL', true, 'A new random seed.')) { this.seed = this.on.reroll(); this.editing = false; }

    const replaces = this.on.run() !== null;
    const go = (): void => this.on.start(this.seed.length > 0 ? this.seed : this.on.reroll(), kit.id);
    if (ui.button(170, 220, 140, 22, 'START THE RUN', open, open ? (replaces ? 'This replaces the run in progress on this file.' : 'Monday, 8:00. Rent is due Sunday night.') : 'This kit is locked.')) go();
    if (ui.button(100, 224, 56, 16, 'BACK')) this.mode = 'menu';
    if (replaces) ui.labelRight('REPLACES YOUR RUN', 440, 229, C.orange);

    if (this.editing) {
      for (const k of keys) {
        if (k === 'Backspace') this.seed = this.seed.slice(0, -1);
        else if (k === 'Enter' || k === 'Escape') this.editing = false;
        else if (SEED_CHARS.test(k) && this.seed.length < SEED_MAX) this.seed += k.toUpperCase();
      }
    } else if (keys.includes('Escape')) this.mode = 'menu';
    else if (keys.includes('Enter') && open) go();
  }
}
