/**
 * A small sprite under construction: one palette index and one height per pixel.
 * Index -1 is transparent. Height (0..10) is what the lit-sprite shader turns into shading.
 */
export class PixelBuf {
  readonly idx: Int8Array;
  readonly h: Float32Array;

  constructor(readonly w: number, readonly ht: number) {
    this.idx = new Int8Array(w * ht).fill(-1);
    this.h = new Float32Array(w * ht);
  }

  set(x: number, y: number, c: number, height?: number): void {
    x |= 0; y |= 0;
    if (x < 0 || y < 0 || x >= this.w || y >= this.ht) return;
    const i = y * this.w + x;
    this.idx[i] = c;
    if (height !== undefined) this.h[i] = height;
  }

  get(x: number, y: number): number {
    if (x < 0 || y < 0 || x >= this.w || y >= this.ht) return -1;
    return this.idx[y * this.w + x];
  }

  rect(x: number, y: number, w: number, h: number, c: number, height?: number): void {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c, height);
  }

  /** Filled ellipse. `dome` > 0 bulges the height toward the centre so light wraps around it. */
  ellipse(cx: number, cy: number, rx: number, ry: number, c: number, base = 0, dome = 0): void {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x + 0.5 - cx) / rx;
        const dy = (y + 0.5 - cy) / ry;
        const d = dx * dx + dy * dy;
        if (d <= 1) this.set(x, y, c, base + dome * Math.sqrt(1 - d));
      }
    }
  }

  line(x0: number, y0: number, x1: number, y1: number, c: number, height?: number): void {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) this.set(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), c, height);
  }

  /** Recolour every pixel of `from` inside a rectangle. Used for hand-placed shade bands. */
  swap(x: number, y: number, w: number, h: number, from: number, to: number): void {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (this.get(i, j) === from) this.set(i, j, to);
  }

  /** A 1px outline around everything opaque. */
  outline(c: number): void {
    const src = this.idx.slice();
    const at = (x: number, y: number): number => (x < 0 || y < 0 || x >= this.w || y >= this.ht ? -1 : src[y * this.w + x]);
    for (let y = 0; y < this.ht; y++) {
      for (let x = 0; x < this.w; x++) {
        if (at(x, y) !== -1) continue;
        if (at(x - 1, y) !== -1 || at(x + 1, y) !== -1 || at(x, y - 1) !== -1 || at(x, y + 1) !== -1) this.set(x, y, c, 0);
      }
    }
  }

  /**
   * Text-grid authoring: one character per pixel, `.` transparent, `key` maps characters to
   * palette indices. `heights` is an optional parallel grid of digits 0-9.
   */
  static fromGrid(rows: string[], key: Record<string, number>, heights?: string[]): PixelBuf {
    const buf = new PixelBuf(rows[0].length, rows.length);
    rows.forEach((row, y) => {
      if (row.length !== buf.w) throw new Error(`grid row ${y} is ${row.length} wide, expected ${buf.w}`);
      for (let x = 0; x < row.length; x++) {
        const ch = row[x];
        if (ch === '.') continue;
        if (!(ch in key)) throw new Error(`grid character "${ch}" is not in the key`);
        buf.set(x, y, key[ch], heights ? Number(heights[y][x]) || 0 : 1);
      }
    });
    return buf;
  }
}
