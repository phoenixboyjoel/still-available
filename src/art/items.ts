import { MORE_ITEM_ART } from './items-more.ts';
import { TIER_ITEM_ART } from './items-tiers.ts';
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

function turntable(): PixelBuf {
  const b = new PixelBuf(ITEM_SIZE, ITEM_SIZE);
  b.rect(2, 10, 28, 16, C.brown0, 3);
  b.rect(3, 11, 26, 13, C.grey0, 4);
  b.ellipse(13, 17.5, 8, 6, C.black, 5, 1);
  b.ellipse(13, 17.5, 3, 2.2, C.red2, 6, 1);
  b.set(13, 17, C.cream, 7);
  b.line(25, 12, 19, 20, C.grey1, 8);
  b.rect(24, 11, 3, 3, C.cream, 8);
  b.rect(24, 21, 3, 2, C.orange, 6);
  b.rect(4, 26, 3, 2, C.black, 2);
  b.rect(25, 26, 3, 2, C.black, 2);
  b.outline(C.black);
  return b;
}

function receiver(): PixelBuf {
  const b = new PixelBuf(ITEM_SIZE, ITEM_SIZE);
  b.rect(2, 9, 28, 15, C.brown0, 3);
  b.rect(3, 11, 26, 12, C.grey1, 5);
  b.rect(5, 13, 14, 4, C.teal0, 3);
  b.rect(6, 14, 6, 2, C.yellow, 4);
  b.line(14, 13, 14, 16, C.red2, 4);
  b.ellipse(24, 16, 3.2, 3.2, C.grey0, 6, 3);
  for (const x of [6, 10, 14, 18]) b.ellipse(x, 20.5, 1.2, 1.2, C.plum1, 6, 2);
  b.rect(4, 24, 3, 2, C.black, 2);
  b.rect(25, 24, 3, 2, C.black, 2);
  b.outline(C.black);
  return b;
}

function tv(): PixelBuf {
  const b = new PixelBuf(ITEM_SIZE, ITEM_SIZE);
  b.rect(3, 5, 26, 21, C.grey0, 4);
  b.rect(5, 7, 17, 15, C.black, 2);
  b.ellipse(13.5, 14.5, 8, 7, C.teal1, 3, 3);
  b.line(9, 11, 12, 9, C.lcd, 6);
  b.rect(24, 8, 3, 3, C.plum1, 6);
  b.rect(24, 13, 3, 3, C.plum1, 6);
  for (let y = 18; y < 23; y += 2) b.rect(24, y, 3, 1, C.plum2, 3);
  b.rect(6, 26, 4, 2, C.plum1, 2);
  b.rect(22, 26, 4, 2, C.plum1, 2);
  b.line(12, 5, 8, 1, C.grey1, 5);
  b.line(18, 5, 23, 1, C.grey1, 5);
  b.outline(C.black);
  return b;
}

function drill(): PixelBuf {
  const b = new PixelBuf(ITEM_SIZE, ITEM_SIZE);
  b.rect(8, 8, 15, 8, C.orange, 6);
  b.rect(8, 8, 15, 2, C.yellow, 7);
  b.rect(23, 10, 4, 4, C.grey0, 5);
  b.rect(27, 11, 4, 2, C.grey1, 6);
  b.rect(11, 16, 6, 9, C.plum1, 5);
  b.rect(8, 24, 12, 5, C.orange, 6);
  b.rect(8, 27, 12, 2, C.red2, 5);
  b.rect(17, 17, 2, 3, C.red2, 7);
  b.outline(C.black);
  return b;
}

function records(): PixelBuf {
  const b = new PixelBuf(ITEM_SIZE, ITEM_SIZE);
  const sleeves = [C.red2, C.navy, C.yellow, C.teal2, C.cream, C.plum3, C.orange, C.blue];
  sleeves.forEach((c, i) => b.rect(5 + i * 3, 6 - (i % 3), 2, 16, c, 5 + (i % 2)));
  b.rect(3, 14, 26, 14, C.brown1, 7);
  b.rect(3, 14, 26, 2, C.skin, 8);
  b.rect(12, 19, 8, 3, C.brown0, 4);
  b.line(3, 27, 28, 27, C.brown0, 5);
  b.outline(C.black);
  return b;
}

export const ITEM_ART: Record<string, () => PixelBuf> = {
  'item.turntable': turntable,
  'item.receiver': receiver,
  'item.tv': tv,
  'item.drill': drill,
  'item.records': records,
  'item.speakers': speakers,
  'item.lamp': lamp,
  'item.chair': chair,
  ...MORE_ITEM_ART,
  ...TIER_ITEM_ART,
};
