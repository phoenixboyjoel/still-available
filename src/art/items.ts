import { C } from './palette.ts';
import { PixelBuf } from './pixel-buf.ts';

export const ITEM_SIZE = 32;

function speakers(): PixelBuf {
  const b = new PixelBuf(ITEM_SIZE, ITEM_SIZE);
  for (const x of [3, 18]) {
    b.rect(x, 3, 11, 27, C.brown0, 4);
    b.rect(x + 1, 4, 9, 25, C.plum1, 3);
    b.ellipse(x + 5.5, 9.5, 2.5, 2.5, C.grey0, 4, 2);
    b.ellipse(x + 5.5, 19.5, 4, 4, C.grey0, 2, -2);
    b.ellipse(x + 5.5, 19.5, 1.5, 1.5, C.grey1, 4, 2);
    b.rect(x + 3, 26, 5, 1, C.orange, 4);
  }
  b.outline(C.black);
  return b;
}

function lamp(): PixelBuf {
  const b = new PixelBuf(ITEM_SIZE, ITEM_SIZE);
  for (let y = 3; y < 14; y++) {
    const half = 4 + Math.floor((y - 3) * 0.7);
    b.rect(16 - half, y, half * 2, 1, y < 5 ? C.yellow : C.cream, 6 - Math.abs(y - 8) * 0.3);
  }
  b.rect(15, 14, 2, 10, C.orange, 5);
  b.ellipse(16, 20, 3, 3.5, C.orange, 5, 3);
  b.ellipse(16, 27, 7, 2.5, C.brown1, 3, 2);
  b.rect(10, 28, 12, 2, C.brown0, 2);
  b.outline(C.black);
  return b;
}

function chair(): PixelBuf {
  const b = new PixelBuf(ITEM_SIZE, ITEM_SIZE);
  b.ellipse(16, 9, 8, 7, C.plum2, 4, 4);
  b.rect(10, 12, 12, 6, C.plum2, 5);
  b.rect(8, 17, 16, 5, C.plum3, 7);
  b.rect(6, 13, 3, 6, C.grey0, 6);
  b.rect(23, 13, 3, 6, C.grey0, 6);
  b.rect(15, 22, 2, 5, C.grey1, 4);
  b.line(16, 27, 7, 29, C.grey0, 3);
  b.line(16, 27, 25, 29, C.grey0, 3);
  b.line(16, 27, 16, 30, C.grey0, 3);
  for (const x of [6, 15, 24]) b.rect(x, 29, 3, 2, C.black, 2);
  b.outline(C.black);
  return b;
}

export const ITEM_ART: Record<string, () => PixelBuf> = {
  'item.speakers': speakers,
  'item.lamp': lamp,
  'item.chair': chair,
};
