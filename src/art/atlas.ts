import { GLYPHS } from './font-glyphs.ts';
import { PALETTE_HEX } from './palette.ts';
import { PixelBuf } from './pixel-buf.ts';

export interface Region { x: number; y: number; w: number; h: number }

// Big enough for every item plus a week of generated faces (64px each, never evicted).
export const ATLAS_SIZE = 1024;
/** Palette index that writes pure white, for glyphs and flat fills that get tinted at draw time. */
export const WHITE = 24;
export const GLYPH_W = 5;
export const GLYPH_H = 8;
/** Horizontal advance and line height of the bitmap font, in pixels. */
export const FONT_ADVANCE = 6;
export const FONT_LINE = 10;

const EXTRA: Record<string, string[]> = {
  $: ['..#..', '.####', '#.#..', '.###.', '..#.#', '####.', '..#..'],
};

/**
 * Two parallel pixel sheets built at boot: colour (RGBA) and height (R). Sprites are packed on
 * shelves with a 1px gutter so the shader's neighbour-height taps never read the next sprite.
 */
export class Atlas {
  readonly color = new Uint8Array(ATLAS_SIZE * ATLAS_SIZE * 4);
  readonly height = new Uint8Array(ATLAS_SIZE * ATLAS_SIZE * 4);
  /** Bumped on every write so the renderer knows to re-upload. */
  version = 0;
  private regions = new Map<string, Region>();
  private penX = 1;
  private penY = 1;
  private shelfH = 0;
  private rgb = PALETTE_HEX.map((h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]);

  constructor() {
    const white = new PixelBuf(4, 4);
    white.rect(0, 0, 4, 4, WHITE, 0);
    this.add('white', white);
    for (const [ch, rows] of Object.entries({ ...GLYPHS, ...EXTRA })) {
      const g = new PixelBuf(GLYPH_W, GLYPH_H);
      rows.forEach((row, y) => { for (let x = 0; x < GLYPH_W; x++) if (row[x] === '#') g.set(x, y, WHITE, 0); });
      this.add(`g:${ch}`, g);
    }
  }

  has(name: string): boolean { return this.regions.has(name); }

  get(name: string): Region {
    const r = this.regions.get(name);
    if (!r) throw new Error(`atlas has no sprite "${name}"`);
    return r;
  }

  glyph(ch: string): Region {
    return this.regions.get(`g:${ch}`) ?? this.regions.get('g:?')!;
  }

  add(name: string, buf: PixelBuf): Region {
    if (this.penX + buf.w + 1 > ATLAS_SIZE) { this.penX = 1; this.penY += this.shelfH + 1; this.shelfH = 0; }
    if (this.penY + buf.ht + 1 > ATLAS_SIZE) throw new Error('atlas is full');
    const region = { x: this.penX, y: this.penY, w: buf.w, h: buf.ht };
    for (let y = 0; y < buf.ht; y++) {
      for (let x = 0; x < buf.w; x++) {
        const c = buf.idx[y * buf.w + x];
        if (c < 0) continue;
        const o = ((region.y + y) * ATLAS_SIZE + region.x + x) * 4;
        const rgb = c === WHITE ? [255, 255, 255] : this.rgb[c];
        this.color[o] = rgb[0]; this.color[o + 1] = rgb[1]; this.color[o + 2] = rgb[2]; this.color[o + 3] = 255;
        this.height[o] = Math.max(0, Math.min(255, Math.round(buf.h[y * buf.w + x] * 20)));
        this.height[o + 3] = 255;
      }
    }
    this.penX += buf.w + 1;
    this.shelfH = Math.max(this.shelfH, buf.ht);
    this.regions.set(name, region);
    this.version++;
    return region;
  }
}
