import { C, RAMP_DARK } from '../art/palette.ts';
import { ITEMS } from '../content/items.ts';
import { DIVE } from '../content/weekend.ts';
import { AMBIENT, FLAT } from '../render/batch.ts';
import type { Batch } from '../render/batch.ts';
import { clockText } from '../sim/game.ts';
import {
  finishPacking, fitsAt, known, leaveDive, packedCells, pieceName, place, pull, pullInfo, shoo, shooBlock, topAt, trunkBlocked, trunkCols, unplace,
  visibleCells,
} from '../sim/dive.ts';
import type { Dive, GameState, ItemState, Piece, Rescued, Tone } from '../sim/types.ts';
import { wrap } from '../ui/ui.ts';
import type { Ui } from '../ui/ui.ts';

/** Where the browser's content area starts, and the two grids inside it. */
const X = 104;
const PILE = { x: X, y: 38, cell: 22 };
const TRUNK = { x: X, y: 40 };
const SIDE = { x: X + DIVE.cols * PILE.cell + 6, w: 58 };

const JUNK_COLOUR: Record<string, number> = { bag: C.plum3, box: C.brown1, pallet: C.brown0, mattress: C.grey1, tyre: C.grey0 };
const PACK_COLOURS = [C.sky, C.orange, C.teal3, C.skin, C.grey1, C.yellow, C.cream];
const TONE: Record<Tone, number> = { plain: C.plum1, good: C.teal0, bad: C.red1, rare: C.navy };

type Cell = [number, number];
const key = (x: number, y: number): string => `${x},${y}`;

/** The longest run of squares side by side, for writing a name across. */
function longestRun(cells: Cell[]): { x: number; y: number; n: number } {
  const set = new Set(cells.map((c) => key(c[0], c[1])));
  let best = { x: 0, y: 0, n: 0 };
  for (const [x, y] of cells) {
    if (set.has(key(x - 1, y))) continue;
    let n = 1;
    while (set.has(key(x + n, y))) n += 1;
    if (n > best.n) best = { x, y, n };
  }
  return best;
}

/** Saturday's two screens: the pile, then the trunk. Reads the dive and sends it commands. */
export class DiveView {
  /** The rescued thing you are holding over the trunk, and which way up. */
  private held: number | null = null;
  private rot = 0;
  /** The item under the mouse, for the monitor on the right. */
  hover: ItemState | null = null;

  constructor(private ui: Ui, private b: Batch) {}

  draw(state: GameState, time: number, itemHint: (g: ItemState) => string): void {
    this.hover = null;
    const dive = state.dive;
    if (!dive) return;
    if (dive.phase === 'dig') { this.held = null; this.drawDig(state, dive, time); }
    else this.drawPack(state, dive, itemHint);
    // What just happened, newest at the bottom.
    const lines: { text: string; colour: number }[] = [];
    for (const s of dive.said) for (const l of wrap(s.text, 39)) lines.push({ text: l, colour: TONE[s.tone] });
    lines.slice(-5).forEach((l, i) => this.ui.label(l.text, X, 178 + i * 10, l.colour));
  }

  /** Lines along the sides of a set of squares that have no neighbour in the set. */
  private edges(cells: Cell[], ox: number, oy: number, size: number, colour: number, inset = 0): void {
    const set = new Set(cells.map((c) => key(c[0], c[1])));
    for (const [cx, cy] of cells) {
      const x = ox + cx * size + inset, y = oy + cy * size + inset, s = size - inset * 2;
      if (!set.has(key(cx, cy - 1))) this.b.rect(x, y, s, 1, colour, FLAT);
      if (!set.has(key(cx, cy + 1))) this.b.rect(x, y + s - 1, s, 1, colour, FLAT);
      if (!set.has(key(cx - 1, cy))) this.b.rect(x, y, 1, s, colour, FLAT);
      if (!set.has(key(cx + 1, cy))) this.b.rect(x + s - 1, y, 1, s, colour, FLAT);
    }
  }

  private pieceColour(state: GameState, p: Piece): number {
    let c: number = p.kind === 'glass' ? C.sky : p.kind === 'relic' ? C.yellow : p.kind === 'junk' ? JUNK_COLOUR[p.junk ?? ''] ?? C.grey0
      : known(state, p) ? C.lcd : C.teal2;
    // Deeper things sit in shadow.
    for (let i = p.z; i < DIVE.layers - 1; i++) c = RAMP_DARK[c];
    return c;
  }

  private drawDig(state: GameState, dive: Dive, time: number): void {
    const { ui, b } = this;
    const { x: gx, y: gy, cell } = PILE;
    ui.label('THE BINS', X, 27, C.teal0);
    ui.labelRight(clockText(state.tick), SIDE.x + SIDE.w, 27, C.teal1);
    b.rect(gx - 2, gy - 2, DIVE.cols * cell + 4, DIVE.rows * cell + 4, C.black);
    b.rect(gx - 1, gy - 1, DIVE.cols * cell + 2, DIVE.rows * cell + 2, C.teal0);
    b.rect(gx, gy, DIVE.cols * cell, DIVE.rows * cell, C.black, FLAT);

    const mx = Math.floor((ui.input.mx - gx) / cell), my = Math.floor((ui.input.my - gy) / cell);
    const inside = mx >= 0 && my >= 0 && mx < DIVE.cols && my < DIVE.rows;
    const hot = inside ? topAt(dive, mx, my) : null;

    for (const p of dive.pile) {
      const seen = visibleCells(dive, p);
      if (seen.length === 0) continue;
      const colour = this.pieceColour(state, p);
      for (const [cx, cy] of seen) {
        const px = gx + cx * cell, py = gy + cy * cell;
        b.rect(px, py, cell, cell, colour, AMBIENT);
        const dark = RAMP_DARK[colour];
        if (p.kind === 'glass') { b.rect(px + 5, py + 13, 3, 3, C.cream, FLAT); b.rect(px + 12, py + 6, 4, 2, C.cream, FLAT); b.rect(px + 15, py + 15, 2, 3, C.lcd, FLAT); }
        else if (p.kind === 'relic') { b.rect(px + 9, py + 5, 4, 12, C.cream, FLAT); b.rect(px + 5, py + 9, 12, 4, C.cream, FLAT); }
        else if (p.junk === 'pallet') { b.rect(px, py + 6, cell, 2, dark, FLAT); b.rect(px, py + 14, cell, 2, dark, FLAT); }
        else if (p.junk === 'mattress') { for (let i = 3; i < cell; i += 6) b.rect(px + i, py, 1, cell, dark, FLAT); }
        else if (p.junk === 'tyre') { b.rect(px + 5, py + 5, 12, 12, dark, FLAT); }
        else if (p.junk === 'box') { b.rect(px, py + 10, cell, 2, dark, FLAT); }
        else if (p.junk === 'bag') { b.rect(px + 6, py + 5, 5, 2, C.grey0, FLAT); }
      }
      this.edges(seen, gx, gy, cell, C.black);
      if (p.kind === 'item') {
        const run = longestRun(seen);
        const text = known(state, p) ? pieceName(state, p).toUpperCase().slice(0, Math.floor((run.n * cell - 4) / 6)) : '?';
        ui.label(text, gx + run.x * cell + 3, gy + run.y * cell + 7, known(state, p) ? C.plum1 : C.cream);
      }
    }

    const r = dive.raccoon;
    if (r && r.state === 'out') {
      const px = gx + r.x * cell + 4, py = gy + r.y * cell + 5 + (Math.floor(time * 3) % 2);
      b.rect(px, py + 2, 14, 10, C.black);
      b.rect(px + 1, py + 3, 12, 8, C.grey1, FLAT);
      b.rect(px + 1, py, 3, 3, C.grey0, FLAT);
      b.rect(px + 10, py, 3, 3, C.grey0, FLAT);
      b.rect(px + 1, py + 5, 12, 3, C.black, FLAT);
      b.rect(px + 3, py + 6, 2, 1, C.yellow, FLAT);
      b.rect(px + 9, py + 6, 2, 1, C.yellow, FLAT);
    }

    if (hot) {
      const info = pullInfo(state, hot.id)!;
      this.edges(visibleCells(dive, hot), gx, gy, cell, info.enabled ? C.yellow : C.red2, 1);
      const isItem = hot.kind === 'item' && hot.goods && known(state, hot);
      if (isItem) this.hover = hot.goods;
      const what = isItem ? `A ${info.name}. Size ${ITEMS[hot.goods!.itemId].size}.${hot.fragile ? ' Fragile.' : ''}`
        : `${info.name[0].toUpperCase()}${info.name.slice(1)}.${hot.kind === 'item' ? ' Too buried to tell what.' : hot.weight >= 2 ? ' Heavy and loud.' : ''}`;
      const cost = info.enabled ? `Pull it: ${info.cost} of your strength${info.cost > 1 ? ', with what is on top' : ''}.` : `Not now: ${info.why}.`;
      ui.hint = [what, cost, ...info.warns].join(' ');
      if (ui.input.clicked && info.enabled) pull(state, hot.id);
    }

    // The two clocks: your arms and the guard.
    const sx = SIDE.x, sw = SIDE.w;
    ui.label('ARMS', sx, 38, C.teal0);
    ui.labelRight(String(dive.stamina), sx + sw, 38, dive.stamina <= 2 ? C.red1 : C.plum1);
    this.bar(sx, 48, sw, dive.stamina / dive.maxStamina, C.teal1);
    if (ui.over(sx, 37, sw, 20)) ui.hint = 'Your strength. A pull costs 1, plus the weight of everything lying on what you pull.';
    const left = dive.limit - dive.heat;
    ui.label('GUARD', sx, 62, C.teal0);
    ui.labelRight(String(Math.max(0, left)), sx + sw, 62, left <= 2 ? C.red1 : C.plum1);
    this.bar(sx, 72, sw, dive.heat / dive.limit, left <= 2 ? C.red2 : C.orange);
    if (ui.over(sx, 61, sw, 20)) ui.hint = 'Noise before the guard comes round. Every pull makes some; heavy things and breakages make more. Caught, you keep only small things.';
    ui.label(`GOT ${dive.haul.length}`, sx, 86, C.teal0);
    dive.haul.slice(-5).forEach((h, i) => ui.label(ITEMS[h.goods.itemId].name.slice(0, 9), sx, 96 + i * 10, C.plum1));
    if (dive.trinket) ui.label('+ ODD THING', sx - 4, 146, C.navy);

    const by = 154;
    const block = shooBlock(state);
    if (block === '' || dive.raccoon?.state === 'out') {
      if (ui.button(X, by, 70, 16, 'SHOO', block === '', block === '' ? 'Scare the raccoon off for good. Costs 1 strength and makes noise.' : `Not now: ${block}.`)) shoo(state);
    }
    const hint = dive.haul.length ? 'Stop digging and load the car with what you rescued.' : 'Give up and go. You have rescued nothing yet.';
    if (ui.button(X + DIVE.cols * PILE.cell - 90, by, 90, 16, 'LOAD THE CAR', true, hint)) leaveDive(state);
  }

  private bar(x: number, y: number, w: number, frac: number, fill: number): void {
    this.b.rect(x, y, w, 8, C.black);
    this.b.rect(x + 1, y + 1, w - 2, 6, C.cream, FLAT);
    this.b.rect(x + 1, y + 1, Math.round((w - 2) * Math.max(0, Math.min(1, frac))), 6, fill, FLAT);
  }

  private drawPack(state: GameState, dive: Dive, itemHint: (g: ItemState) => string): void {
    const { ui, b } = this;
    const { x: tx, y: ty } = TRUNK;
    const cols = trunkCols(state), rows = DIVE.trunkRows;
    // A bigger car gets smaller squares so it still fits beside the list.
    const cell = cols > 8 ? 16 : cols > 4 ? 20 : 30;
    ui.label('LOAD THE CAR', X, 27, C.teal0);
    ui.labelRight('WHAT YOU LEAVE IS GONE', X + 240, 27, C.teal1);
    b.rect(tx - 2, ty - 2, cols * cell + 4, rows * cell + 4, C.black);
    b.rect(tx - 1, ty - 1, cols * cell + 2, rows * cell + 2, C.grey0);
    b.rect(tx, ty, cols * cell, rows * cell, C.plum2);
    for (let cy = 0; cy < rows; cy++) for (let cx = 0; cx < cols; cx++) b.rect(tx + cx * cell + 1, ty + cy * cell + 1, cell - 2, cell - 2, C.plum3, FLAT);
    const blocked = trunkBlocked(state);
    for (let cx = 0; cx < blocked; cx++) {
      b.rect(tx + cx * cell, ty, cell, rows * cell, C.plum1, FLAT);
      for (let i = 4; i < rows * cell; i += 8) b.rect(tx + cx * cell + 3, ty + i, cell - 6, 2, C.plum3, FLAT);
    }
    if (blocked > 0 && ui.over(tx, ty, blocked * cell, rows * cell)) ui.hint = 'Taken up by what was already in the car.';

    const at = new Map<string, Rescued>();
    dive.haul.forEach((h, i) => {
      const cells = packedCells(h);
      if (cells.length === 0) return;
      for (const [cx, cy] of cells) { at.set(key(cx, cy), h); b.rect(tx + cx * cell, ty + cy * cell, cell, cell, PACK_COLOURS[i % PACK_COLOURS.length], AMBIENT); }
      this.edges(cells, tx, ty, cell, C.black);
      const run = longestRun(cells);
      ui.label(ITEMS[h.goods.itemId].name.toUpperCase().slice(0, Math.floor((run.n * cell - 4) / 6)), tx + run.x * cell + 3, ty + run.y * cell + Math.floor(cell / 2) - 4, C.plum1);
    });

    if (ui.input.keys.includes('r') || ui.input.keys.includes('R')) this.rot = (this.rot + 1) % 4;
    const held = dive.haul.find((h) => h.id === this.held) ?? null;
    const mx = Math.floor((ui.input.mx - tx) / cell), my = Math.floor((ui.input.my - ty) / cell);
    const inside = ui.over(tx, ty, cols * cell, rows * cell);
    if (inside && held) {
      const ok = fitsAt(state, held.id, mx, my, this.rot);
      const ghost = packedCells(held, [mx, my], this.rot).filter(([cx, cy]) => cx >= 0 && cy >= 0 && cx < cols && cy < rows);
      this.edges(ghost, tx, ty, cell, ok ? C.yellow : C.red2, 2);
      this.edges(ghost, tx, ty, cell, ok ? C.yellow : C.red2, 3);
      ui.hint = ok ? `Put the ${ITEMS[held.goods.itemId].name} here. R or TURN IT turns it.` : 'It does not fit there. Try turning it.';
      if (ui.input.clicked && ok) { place(state, held.id, mx, my, this.rot); this.held = null; }
    } else if (inside && !held) {
      const h = at.get(key(mx, my));
      if (h) {
        this.hover = h.goods;
        ui.hint = `${itemHint(h.goods)} Click to take it back out.`;
        if (ui.input.clicked) { this.rot = h.rot; unplace(state, h.id); this.held = h.id; }
      }
    }

    // The rescued things, in or out.
    const lx = tx + cols * cell + 8, lw = 244 - (cols * cell + 8);
    const chars = Math.floor((lw - 22) / 6);
    dive.haul.slice(0, 7).forEach((h, i) => {
      const y = ty - 2 + i * 15;
      const hot = ui.over(lx, y, lw, 14);
      const mine = h.id === this.held;
      b.rect(lx, y, lw, 14, C.black);
      b.rect(lx + 1, y + 1, lw - 2, 12, mine ? C.yellow : hot ? C.lcd : C.cream);
      ui.label(ITEMS[h.goods.itemId].name.slice(0, chars), lx + 4, y + 3, C.plum1);
      ui.labelRight(h.at ? 'IN' : ITEMS[h.goods.itemId].size, lx + lw - 4, y + 3, h.at ? C.teal0 : C.red1);
      if (hot) {
        this.hover = h.goods;
        ui.hint = `${itemHint(h.goods)} ${h.at ? 'Click to take it back out.' : 'Click to pick it up, then click a spot in the trunk.'}`;
        if (ui.input.clicked) {
          if (h.at) unplace(state, h.id);
          this.held = mine ? null : h.id;
          if (!mine) this.rot = h.rot;
        }
      }
    });

    const by = ty + rows * 30 + 8;
    if (ui.button(tx, by, 56, 16, 'TURN IT', held !== null, held ? 'Turn what you are holding a quarter turn. The R key does the same.' : 'Pick something up first.')) this.rot = (this.rot + 1) % 4;
    const inCar = dive.haul.filter((h) => h.at).length;
    const out = dive.haul.length - inCar;
    const hint = `Shut the trunk and go. ${inCar} in the car${out > 0 ? `, ${out} left by the bins for good` : ''}.`;
    if (ui.button(tx + 60, by, 62, 16, 'DRIVE OFF', true, hint)) { finishPacking(state); this.held = null; return; }
    if (held) {
      // What you are holding, and which way up.
      const shape = packedCells(held, [0, 0], this.rot);
      const px = lx + 4, py = by - 2;
      for (const [cx, cy] of shape) b.rect(px + cx * 7, py + cy * 7, 6, 6, C.yellow, FLAT);
      ui.label('HOLDING', px + 34, py + 2, C.teal1);
      ui.label(ITEMS[held.goods.itemId].name.slice(0, 11), px + 34, py + 12, C.plum1);
    } else if (dive.haul.length > 0 && inCar === 0) ui.label('Click a thing, then the trunk.', lx - 60, by + 22, C.teal1);
  }
}
