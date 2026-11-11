import { C } from './palette.ts';
import { PixelBuf } from './pixel-buf.ts';

/** The second batch of item sprites (step 3). Same rules as items.ts: 32x32, palette only. */

const SIZE = 32;

/** Wraps a drawing in a fresh buffer and outlines it. */
const art = (draw: (b: PixelBuf) => void) => (): PixelBuf => {
  const b = new PixelBuf(SIZE, SIZE);
  draw(b);
  b.outline(C.black);
  return b;
};

const headphones = art((b) => {
  for (let a = Math.PI; a <= Math.PI * 2 + 0.01; a += 0.04) {
    b.rect(Math.round(15 + 11 * Math.cos(a)), Math.round(15 + 11 * Math.sin(a)), 2, 2, C.grey0, 5);
  }
  b.rect(11, 4, 10, 2, C.plum1, 6);
  for (const x of [3, 23]) {
    b.rect(x, 14, 6, 13, C.plum1, 6);
    b.rect(x + 1, 16, 4, 9, C.red2, 7);
    b.rect(x + 1, 16, 4, 2, C.red3, 8);
  }
  b.line(5, 27, 8, 30, C.black, 2);
});

const boombox = art((b) => {
  b.rect(8, 4, 16, 2, C.grey1, 5);
  b.rect(8, 4, 2, 5, C.grey1, 5);
  b.rect(22, 4, 2, 5, C.grey1, 5);
  b.line(27, 9, 30, 2, C.grey1, 5);
  b.rect(2, 9, 28, 18, C.grey0, 4);
  b.rect(2, 9, 28, 2, C.grey1, 6);
  for (const x of [8.5, 23.5]) {
    b.ellipse(x, 19.5, 4.5, 4.5, C.black, 3, -1);
    b.ellipse(x, 19.5, 1.5, 1.5, C.grey1, 5, 2);
  }
  b.rect(13, 12, 6, 5, C.plum1, 3);
  b.rect(14, 14, 1, 1, C.cream, 4);
  b.rect(17, 14, 1, 1, C.cream, 4);
  b.rect(13, 19, 6, 2, C.red2, 6);
  b.rect(13, 22, 6, 3, C.teal3, 4);
});

const gameConsole = art((b) => {
  b.rect(4, 11, 24, 9, C.grey1, 5);
  b.rect(4, 11, 24, 2, C.cream, 6);
  b.rect(9, 14, 14, 2, C.black, 2);
  b.rect(22, 17, 3, 1, C.red2, 7);
  b.rect(6, 17, 4, 2, C.plum1, 4);
  b.line(15, 20, 14, 24, C.black, 2);
  b.rect(8, 24, 14, 5, C.grey0, 5);
  b.rect(10, 26, 3, 1, C.black, 6);
  b.rect(11, 25, 1, 3, C.black, 6);
  b.rect(17, 26, 1, 1, C.red2, 7);
  b.rect(19, 25, 1, 1, C.red2, 7);
});

const laptop = art((b) => {
  b.rect(6, 5, 20, 15, C.grey0, 4);
  b.rect(8, 7, 16, 11, C.navy, 3);
  b.line(9, 8, 13, 8, C.sky, 4);
  b.line(9, 10, 11, 10, C.blue, 4);
  b.rect(4, 20, 24, 2, C.grey1, 6);
  b.rect(3, 22, 26, 4, C.grey0, 5);
  b.rect(6, 22, 20, 2, C.plum1, 3);
  b.rect(13, 24, 6, 1, C.grey1, 6);
});

const monitor = art((b) => {
  b.rect(3, 4, 26, 18, C.plum1, 4);
  b.rect(5, 6, 22, 14, C.teal1, 3);
  b.line(7, 8, 12, 8, C.lcd, 5);
  b.line(7, 10, 9, 10, C.teal3, 5);
  b.rect(25, 20, 2, 1, C.teal3, 6);
  b.rect(14, 22, 4, 4, C.grey0, 4);
  b.rect(9, 26, 14, 2, C.grey0, 5);
});

const synth = art((b) => {
  b.line(6, 23, 12, 30, C.grey0, 3);
  b.line(26, 23, 20, 30, C.grey0, 3);
  b.rect(1, 11, 30, 12, C.plum2, 4);
  b.rect(2, 12, 28, 4, C.plum1, 5);
  for (const x of [4, 8, 12]) b.rect(x, 13, 2, 2, C.orange, 7);
  b.rect(18, 13, 8, 2, C.teal3, 4);
  b.rect(2, 17, 28, 5, C.cream, 6);
  for (const x of [4, 6, 10, 12, 14, 18, 20, 24, 26]) b.rect(x, 17, 1, 3, C.black, 7);
});

const bookshelf = art((b) => {
  b.rect(6, 2, 20, 28, C.brown0, 5);
  b.rect(6, 2, 20, 1, C.brown1, 6);
  const cols = [C.red2, C.navy, C.yellow, C.teal2, C.cream, C.plum3, C.orange, C.blue];
  [4, 11, 18, 25].forEach((y, row) => {
    const h = row === 3 ? 4 : 5;
    b.rect(8, y, 16, h, C.plum1, 2);
    const n = row === 3 ? 3 : 8 - row;
    for (let i = 0; i < n; i++) b.rect(8 + i * 2, y + (i % 2), 2, h - (i % 2), cols[(i + row * 3) % cols.length], 4);
  });
});

const sidetable = art((b) => {
  b.rect(7, 16, 2, 13, C.brown0, 5);
  b.rect(23, 16, 2, 13, C.brown0, 5);
  b.rect(8, 23, 16, 2, C.brown1, 4);
  b.rect(7, 12, 18, 5, C.brown0, 5);
  b.rect(9, 13, 14, 3, C.brown1, 6);
  b.rect(15, 14, 2, 1, C.yellow, 8);
  b.rect(5, 9, 22, 3, C.brown1, 7);
  b.rect(5, 9, 22, 1, C.skin, 8);
});

const dresser = art((b) => {
  b.rect(4, 27, 3, 3, C.plum1, 2);
  b.rect(25, 27, 3, 3, C.plum1, 2);
  b.rect(3, 5, 26, 22, C.brown0, 4);
  b.rect(2, 4, 28, 2, C.brown1, 7);
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 2; c++) {
      b.rect(5 + c * 12, 8 + r * 6, 10, 5, C.brown1, 6);
      b.rect(9 + c * 12, 10 + r * 6, 2, 1, C.yellow, 8);
    }
  }
});

const armchair = art((b) => {
  b.rect(5, 27, 3, 3, C.brown0, 2);
  b.rect(24, 27, 3, 3, C.brown0, 2);
  b.ellipse(16, 10, 10, 7, C.blue, 4, 3);
  b.rect(6, 10, 20, 10, C.blue, 5);
  b.rect(5, 23, 22, 4, C.navy, 4);
  b.rect(8, 17, 16, 6, C.sky, 7);
  for (const x of [3, 24]) {
    b.rect(x, 14, 5, 11, C.navy, 7);
    b.ellipse(x + 2.5, 13.5, 2.5, 2, C.blue, 7, 1);
  }
});

const mirror = art((b) => {
  b.rect(15, 1, 2, 2, C.orange, 5);
  b.ellipse(16, 16, 10, 14, C.yellow, 4, 2);
  b.ellipse(16, 16, 8, 12, C.sky, 3, 1);
  b.ellipse(16, 21, 6, 6, C.blue, 3, 1);
  b.line(12, 11, 15, 7, C.cream, 6);
  b.line(13, 14, 18, 8, C.lcd, 5);
});

const rug = art((b) => {
  for (let x = 3; x < 29; x += 2) { b.set(x, 7, C.cream, 1); b.set(x, 24, C.cream, 1); }
  b.rect(3, 8, 26, 16, C.red1, 2);
  b.rect(5, 10, 22, 12, C.orange, 2.5);
  b.rect(7, 12, 18, 8, C.red0, 2);
  b.line(10, 16, 16, 13, C.yellow, 3);
  b.line(16, 13, 22, 16, C.yellow, 3);
  b.line(22, 16, 16, 19, C.yellow, 3);
  b.line(16, 19, 10, 16, C.yellow, 3);
  b.rect(15, 15, 2, 2, C.cream, 3);
  for (const x of [8, 23]) { b.set(x, 13, C.navy, 3); b.set(x, 18, C.navy, 3); }
});

const clock = art((b) => {
  b.ellipse(16, 16, 12, 12, C.brown1, 4, 2);
  b.ellipse(16, 16, 10, 10, C.cream, 5, 1);
  for (const [x, y] of [[16, 8], [23, 16], [16, 23], [8, 16]]) b.rect(x - 1, y - 1, 2, 2, C.plum1, 6);
  b.line(16, 16, 16, 10, C.black, 7);
  b.line(16, 16, 20, 18, C.red2, 7);
  b.rect(15, 15, 2, 2, C.black, 8);
});

const vase = art((b) => {
  for (let y = 5; y < 29; y++) {
    const half = y < 7 ? 4 : y < 11 ? 3 : Math.round(3 + 6 * Math.sin(((y - 11) / 19) * Math.PI));
    const c = y === 16 || y === 17 ? C.cream : y === 19 ? C.orange : C.teal2;
    for (let x = -half; x < half; x++) {
      const d = ((x + 0.5) * (x + 0.5)) / (half * half);
      b.set(16 + x, y, c, 4 + 4 * Math.sqrt(Math.max(0, 1 - d)));
    }
  }
  b.rect(12, 29, 8, 1, C.teal1, 4);
  b.line(12, 13, 11, 20, C.lcd, 9);
});

const comics = art((b) => {
  const cols = [C.red2, C.yellow, C.blue, C.cream, C.orange, C.teal2, C.red3, C.sky, C.plum3, C.yellow];
  cols.forEach((c, i) => b.rect(6 + i * 2, 6 + (i % 3), 2, 9, c, 4 + (i % 2)));
  b.rect(4, 13, 24, 15, C.cream, 6);
  b.rect(4, 13, 24, 2, C.grey1, 7);
  b.rect(12, 18, 8, 4, C.grey1, 5);
  b.rect(13, 19, 6, 1, C.plum1, 5);
  b.line(4, 27, 27, 27, C.grey1, 5);
});

const carts = art((b) => {
  [C.red2, C.yellow, C.blue].forEach((c, i) => {
    const x = 5 + (i % 2) * 3, y = 5 + i * 8;
    b.rect(x, y, 20, 7, C.grey0, 5 + i);
    b.rect(x, y, 20, 1, C.grey1, 6 + i);
    b.rect(x + 3, y + 1, 14, 4, c, 6 + i);
    b.rect(x + 4, y + 2, 5, 2, C.cream, 6 + i);
    b.rect(x + 2, y + 6, 16, 1, C.plum1, 4);
  });
});

const tapes = art((b) => {
  const labels = [C.cream, C.yellow, C.sky, C.red3, C.cream, C.lcd];
  labels.forEach((c, i) => {
    b.rect(5 + i * 4, 6 + (i % 2), 3, 10, C.black, 5);
    b.rect(5 + i * 4, 8 + (i % 2), 3, 3, c, 6);
  });
  b.rect(3, 14, 26, 14, C.brown1, 7);
  b.rect(3, 14, 26, 2, C.skin, 8);
  b.rect(11, 19, 10, 4, C.cream, 6);
  b.rect(12, 20, 7, 1, C.plum1, 6);
  b.line(3, 27, 28, 27, C.brown0, 5);
});

const books = art((b) => {
  b.rect(8, 4, 16, 4, C.plum3, 9);
  b.rect(22, 5, 2, 2, C.cream, 8);
  [C.red1, C.navy, C.teal1, C.brown0].forEach((c, i) => {
    const x = 5 + (i % 2) * 2, w = 22 - (i % 2) * 3, y = 8 + i * 5;
    b.rect(x, y, w, 5, c, 8 - i);
    b.rect(x + w - 2, y + 1, 2, 3, C.cream, 7 - i);
    b.rect(x + 2, y + 2, 5, 1, C.yellow, 9 - i);
  });
});

const camera = art((b) => {
  b.rect(12, 7, 8, 4, C.grey1, 7);
  b.rect(6, 9, 3, 2, C.grey1, 7);
  b.rect(4, 11, 24, 14, C.plum1, 5);
  b.rect(4, 11, 24, 3, C.grey1, 6);
  b.ellipse(16, 19, 6, 6, C.grey0, 6, 2);
  b.ellipse(16, 19, 4, 4, C.black, 5, -1);
  b.ellipse(16, 19, 2, 2, C.navy, 6, 2);
  b.set(15, 18, C.sky, 8);
  b.rect(24, 15, 2, 2, C.red2, 7);
});

const typewriter = art((b) => {
  b.rect(9, 2, 14, 9, C.cream, 5);
  b.line(11, 4, 20, 4, C.grey1, 5);
  b.line(11, 6, 18, 6, C.grey1, 5);
  b.rect(2, 9, 28, 4, C.plum1, 6);
  b.rect(1, 10, 2, 2, C.grey1, 7);
  b.rect(29, 10, 2, 2, C.grey1, 7);
  b.rect(3, 13, 26, 14, C.teal1, 4);
  b.rect(3, 13, 26, 2, C.teal2, 6);
  b.ellipse(16, 17, 6, 2, C.black, 3);
  for (let r = 0; r < 3; r++) for (let x = 6 + r; x < 26 - r; x += 2) b.set(x, 21 + r * 2, C.cream, 7);
  b.rect(11, 27, 10, 1, C.grey1, 6);
});

const robot = art((b) => {
  b.line(16, 3, 16, 1, C.grey0, 5);
  b.rect(15, 0, 2, 2, C.yellow, 7);
  b.rect(11, 3, 10, 8, C.grey1, 6);
  b.rect(13, 6, 2, 2, C.red2, 8);
  b.rect(17, 6, 2, 2, C.red2, 8);
  b.rect(13, 9, 6, 1, C.plum1, 5);
  b.rect(5, 13, 3, 9, C.grey0, 5);
  b.rect(24, 13, 3, 9, C.grey0, 5);
  b.rect(8, 14, 1, 2, C.grey0, 5);
  b.rect(23, 14, 1, 2, C.grey0, 5);
  b.rect(9, 12, 14, 11, C.red2, 6);
  b.rect(9, 12, 14, 2, C.red3, 7);
  b.rect(12, 15, 8, 5, C.yellow, 7);
  b.rect(13, 16, 2, 2, C.navy, 8);
  b.line(17, 18, 18, 16, C.plum1, 8);
  b.rect(11, 23, 4, 6, C.grey0, 5);
  b.rect(17, 23, 4, 6, C.grey0, 5);
  b.rect(9, 28, 6, 2, C.plum1, 4);
  b.rect(17, 28, 6, 2, C.plum1, 4);
});

const neon = art((b) => {
  b.line(6, 8, 6, 2, C.grey0, 2);
  b.line(25, 8, 25, 2, C.grey0, 2);
  b.rect(2, 8, 28, 16, C.plum1, 2);
  const tube = (x0: number, y0: number, x1: number, y1: number): void => b.line(x0, y0, x1, y1, C.red3, 9);
  // O P E N, one stroke at a time.
  tube(4, 12, 4, 19); tube(7, 12, 7, 19); tube(4, 12, 7, 12); tube(4, 19, 7, 19);
  tube(10, 12, 10, 19); tube(10, 12, 13, 12); tube(13, 12, 13, 15); tube(10, 15, 13, 15);
  tube(16, 12, 16, 19); tube(16, 12, 19, 12); tube(16, 15, 18, 15); tube(16, 19, 19, 19);
  tube(22, 12, 22, 19); tube(22, 12, 26, 19); tube(26, 12, 26, 19);
  b.line(3, 10, 28, 10, C.sky, 8);
  b.line(3, 21, 28, 21, C.sky, 8);
});

const cards = art((b) => {
  b.rect(21, 9, 8, 10, C.yellow, 3);
  b.rect(22, 10, 6, 5, C.red2, 4);
  b.rect(20, 19, 8, 9, C.cream, 3);
  b.rect(21, 20, 6, 4, C.blue, 4);
  b.rect(5, 4, 19, 24, C.navy, 6);
  b.rect(5, 4, 4, 24, C.blue, 7);
  for (const y of [8, 15, 22]) b.rect(6, y, 2, 2, C.grey1, 8);
  b.rect(12, 7, 9, 5, C.cream, 7);
  b.rect(13, 8, 6, 1, C.plum1, 7);
  b.rect(13, 10, 4, 1, C.plum1, 7);
});

const toolbox = art((b) => {
  b.rect(11, 5, 10, 2, C.grey1, 6);
  b.rect(11, 5, 2, 5, C.grey1, 6);
  b.rect(19, 5, 2, 5, C.grey1, 6);
  b.rect(3, 14, 26, 13, C.red1, 5);
  b.rect(3, 24, 26, 3, C.red0, 4);
  b.rect(2, 10, 28, 5, C.red2, 7);
  b.rect(2, 10, 28, 1, C.red3, 8);
  b.rect(7, 13, 3, 4, C.yellow, 8);
  b.rect(22, 13, 3, 4, C.yellow, 8);
});

const saw = art((b) => {
  b.ellipse(16, 10, 7, 7, C.grey0, 4);
  b.ellipse(16, 10, 2, 2, C.grey1, 5);
  for (let a = Math.PI; a < Math.PI * 2; a += 0.45) b.set(16 + 8 * Math.cos(a), 10 + 8 * Math.sin(a), C.grey1, 4);
  for (const [x0, x1] of [[6, 3], [25, 28]]) {
    b.line(x0, 22, x1, 30, C.grey0, 3);
    b.line(x0 + 1, 22, x1 + 1, 30, C.grey0, 3);
  }
  b.rect(5, 14, 22, 8, C.orange, 5);
  b.rect(5, 20, 22, 2, C.red2, 4);
  b.rect(8, 16, 3, 3, C.red2, 7);
  b.rect(14, 16, 9, 2, C.plum1, 4);
  b.rect(2, 10, 28, 4, C.grey1, 7);
  b.rect(22, 8, 2, 2, C.red2, 8);
});

const ladder = art((b) => {
  for (let y = 4; y < 29; y += 4) b.rect(10, y, 12, 2, C.grey0, 5);
  b.rect(8, 1, 2, 29, C.grey1, 6);
  b.rect(22, 1, 2, 29, C.grey1, 6);
  b.rect(7, 29, 4, 2, C.orange, 4);
  b.rect(21, 29, 4, 2, C.orange, 4);
  b.rect(8, 12, 2, 3, C.red2, 7);
});

const sockets = art((b) => {
  b.rect(2, 5, 28, 7, C.red1, 5);
  b.rect(2, 5, 28, 1, C.red3, 6);
  b.rect(10, 7, 12, 3, C.cream, 6);
  b.rect(11, 8, 8, 1, C.plum1, 6);
  b.rect(2, 12, 28, 15, C.red0, 4);
  b.rect(3, 13, 26, 13, C.plum1, 3);
  for (let i = 0; i < 8; i++) b.ellipse(5.5 + i * 3, 16.5, 1.4 - i * 0.07, 1.8 - i * 0.1, C.grey1, 6, 2);
  b.rect(5, 21, 16, 2, C.grey1, 6);
  b.ellipse(23, 22, 2.5, 2.5, C.grey0, 6, 2);
});

const microwave = art((b) => {
  b.rect(4, 25, 3, 2, C.black, 2);
  b.rect(25, 25, 3, 2, C.black, 2);
  b.rect(2, 8, 28, 17, C.grey1, 5);
  b.rect(2, 8, 28, 1, C.cream, 6);
  b.rect(4, 10, 17, 13, C.black, 3);
  b.rect(5, 11, 15, 11, C.teal0, 2);
  b.line(7, 13, 11, 13, C.teal1, 3);
  b.rect(23, 10, 5, 13, C.grey0, 4);
  b.rect(24, 11, 3, 2, C.lcd, 5);
  for (let y = 15; y < 22; y += 2) { b.set(24, y, C.cream, 6); b.set(26, y, C.cream, 6); }
});

const fridge = art((b) => {
  b.rect(8, 29, 3, 1, C.black, 2);
  b.rect(21, 29, 3, 1, C.black, 2);
  b.rect(7, 3, 18, 26, C.cream, 5);
  b.rect(22, 3, 3, 26, C.lcd, 4);
  b.rect(7, 10, 18, 1, C.grey1, 3);
  b.rect(20, 5, 1, 4, C.grey0, 7);
  b.rect(20, 12, 1, 7, C.grey0, 7);
  b.rect(9, 5, 4, 2, C.sky, 6);
});

const mixer = art((b) => {
  b.rect(6, 25, 20, 4, C.red2, 5);
  b.rect(6, 28, 20, 1, C.red0, 4);
  b.rect(7, 10, 5, 15, C.red2, 6);
  b.line(19, 12, 19, 17, C.grey0, 5);
  for (let y = 17; y < 25; y++) {
    const half = Math.round(7 - (y - 17) * 0.5);
    b.rect(19 - half, y, half * 2, 1, C.grey1, 6 + (y === 17 ? 1 : 0));
  }
  b.rect(12, 16, 14, 1, C.cream, 7);
  b.ellipse(17, 9, 10, 4.5, C.red2, 6, 3);
  b.rect(9, 13, 2, 2, C.grey1, 8);
  b.line(10, 7, 20, 6, C.red3, 9);
});

const vacuum = art((b) => {
  b.line(19, 1, 17, 12, C.grey0, 5);
  b.line(20, 1, 18, 12, C.grey0, 5);
  b.rect(17, 0, 5, 2, C.plum1, 6);
  b.ellipse(16, 16, 5, 8, C.navy, 5, 3);
  b.rect(14, 13, 4, 3, C.yellow, 8);
  b.line(11, 20, 8, 24, C.black, 3);
  b.rect(7, 24, 18, 4, C.red2, 6);
  b.rect(6, 27, 20, 2, C.plum1, 4);
  b.ellipse(23, 27, 2, 2, C.black, 5, 1);
});

const coffee = art((b) => {
  b.rect(7, 5, 18, 22, C.plum1, 4);
  b.rect(7, 5, 18, 6, C.grey0, 6);
  b.rect(10, 7, 6, 2, C.lcd, 7);
  b.rect(21, 7, 2, 2, C.red2, 7);
  b.rect(9, 12, 14, 13, C.black, 2);
  b.ellipse(15, 19, 5, 5, C.sky, 5, 2);
  b.rect(11, 19, 9, 4, C.brown0, 6);
  b.rect(12, 14, 6, 1, C.grey1, 6);
  b.rect(20, 16, 3, 6, C.black, 6);
  b.rect(6, 26, 20, 3, C.grey0, 6);
});

export const MORE_ITEM_ART: Record<string, () => PixelBuf> = {
  'item.headphones': headphones,
  'item.boombox': boombox,
  'item.console': gameConsole,
  'item.laptop': laptop,
  'item.monitor': monitor,
  'item.synth': synth,
  'item.bookshelf': bookshelf,
  'item.sidetable': sidetable,
  'item.dresser': dresser,
  'item.armchair': armchair,
  'item.mirror': mirror,
  'item.rug': rug,
  'item.clock': clock,
  'item.vase': vase,
  'item.comics': comics,
  'item.carts': carts,
  'item.tapes': tapes,
  'item.books': books,
  'item.camera': camera,
  'item.typewriter': typewriter,
  'item.robot': robot,
  'item.neon': neon,
  'item.cards': cards,
  'item.toolbox': toolbox,
  'item.saw': saw,
  'item.ladder': ladder,
  'item.sockets': sockets,
  'item.microwave': microwave,
  'item.fridge': fridge,
  'item.mixer': mixer,
  'item.vacuum': vacuum,
  'item.coffee': coffee,
};
