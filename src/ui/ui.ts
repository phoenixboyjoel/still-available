import { FONT_ADVANCE } from '../art/atlas.ts';
import { C } from '../art/palette.ts';
import { AMBIENT, Batch, FLAT } from '../render/batch.ts';

/** Per-frame input, in 480x270 screen pixels. */
export interface Input {
  mx: number;
  my: number;
  /** True only on the frame the button went down. */
  clicked: boolean;
  /** True for as long as the button is held. */
  down: boolean;
  /** Printable keys and named keys pressed this frame. */
  keys: string[];
}

export function wrap(text: string, maxChars: number): string[] {
  const out: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    if (line.length && line.length + 1 + word.length > maxChars) { out.push(line); line = word; }
    else line = line.length ? `${line} ${word}` : word;
  }
  if (line.length) out.push(line);
  return out;
}

export const textWidth = (s: string, scale = 1): number => s.length * FONT_ADVANCE * scale;

/** Drawing helpers that give every panel the same bevelled, chunky look. */
export class Ui {
  /** Set by the screen each frame; what the mouse is over, for the context panel. */
  hint = '';
  /** True for the frame a button was clicked. Whoever plays the click sound clears it. */
  pressed = false;

  constructor(readonly b: Batch, public input: Input) {}

  over(x: number, y: number, w: number, h: number): boolean {
    const { mx, my } = this.input;
    return mx >= x && my >= y && mx < x + w && my < y + h;
  }

  /**
   * Raised panel, drawn like a chunky plastic key: black keyline, one bright row along the top, a
   * flat face, and a dark lip along the bottom. `lip` is how many rows the lip takes; small panels get one.
   */
  panel(x: number, y: number, w: number, h: number, fill: number, light: number, dark: number, lip = h >= 16 ? 2 : 1): void {
    const b = this.b;
    b.rect(x, y, w, h, C.black);
    b.rect(x + 1, y + 1, w - 2, h - 2, dark);
    b.rect(x + 1, y + 1, w - 2, h - 2 - lip, fill);
    b.rect(x + 1, y + 1, w - 2, 1, light);
  }

  /** Sunken readout, like an LCD window. */
  lcd(x: number, y: number, w: number, h: number, fill: number = C.teal3): void {
    const b = this.b;
    b.rect(x, y, w, h, C.black);
    b.rect(x + 1, y + 1, w - 2, h - 2, C.teal1);
    b.rect(x + 2, y + 2, w - 3, h - 3, fill);
  }

  redPanel(x: number, y: number, w: number, h: number): void {
    this.panel(x, y, w, h, C.red1, C.red3, C.red0);
  }

  label(s: string, x: number, y: number, c: number = C.plum1, scale = 1): void {
    this.b.text(s, x, y, c, scale);
  }

  labelRight(s: string, right: number, y: number, c: number = C.plum1, scale = 1): void {
    this.b.text(s, right - textWidth(s, scale), y, c, scale);
  }

  labelCentre(s: string, x: number, w: number, y: number, c: number = C.plum1, scale = 1): void {
    this.b.text(s, Math.round(x + (w - textWidth(s, scale)) / 2), y, c, scale);
  }

  /** Returns true on the frame it is clicked. Disabled buttons still report hover hints. */
  button(x: number, y: number, w: number, h: number, text: string, enabled = true, hint = ''): boolean {
    const hot = this.over(x, y, w, h);
    if (hot && hint) this.hint = hint;
    if (!enabled) {
      this.panel(x, y, w, h, C.plum2, C.plum3, C.plum1);
      this.labelCentre(text, x, w, y + Math.floor((h - (h >= 16 ? 2 : 1) - 7) / 2), C.grey1);
      return false;
    }
    // Under the mouse a button lights up and sits a pixel lower, like a key going down.
    const lip = h >= 16 ? 2 : 1;
    if (hot) this.panel(x, y + 1, w, h - 1, C.orange, C.yellow, C.red2, lip - 1);
    else this.panel(x, y, w, h, C.red2, C.red3, C.red0, lip);
    this.labelCentre(text, x, w, y + Math.floor((h - lip - 7) / 2) + (hot ? 1 : 0), hot ? C.plum1 : C.cream);
    if (hot && this.input.clicked) this.pressed = true;
    return hot && this.input.clicked;
  }

  /** Vertical gauge, filled from the bottom. `frac` is 0..1. */
  gauge(x: number, y: number, w: number, h: number, frac: number, fill: number): void {
    this.b.rect(x, y, w, h, C.black);
    this.b.rect(x + 1, y + 1, w - 2, h - 2, C.plum1, FLAT);
    const fh = Math.round((h - 2) * Math.max(0, Math.min(1, frac)));
    this.b.rect(x + 1, y + h - 1 - fh, w - 2, fh, fill, AMBIENT);
    for (let ty = y + 6; ty < y + h - 2; ty += 8) this.b.rect(x + w - 3, ty, 2, 1, C.black, FLAT);
  }
}
