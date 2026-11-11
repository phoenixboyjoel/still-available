import { C } from './palette.ts';
import { PixelBuf } from './pixel-buf.ts';

/** Sprites for the dearer stock, tiers 2 and 3. Same rules as items.ts: 32x32, palette only. */

const SIZE = 32;

/** Wraps a drawing in a fresh buffer and outlines it. */
const art = (draw: (b: PixelBuf) => void) => (): PixelBuf => {
  const b = new PixelBuf(SIZE, SIZE);
  draw(b);
  b.outline(C.black);
  return b;
};

// --- Tier 2 --------------------------------------------------------------------------------------

const tubeamp = art((b) => {
  b.rect(4, 18, 24, 9, C.grey0, 5);
  b.rect(4, 16, 24, 2, C.grey1, 6);
  for (const x of [6, 12, 18]) {
    b.ellipse(x + 1.5, 10.5, 2.5, 5.5, C.orange, 5, 3);
    b.rect(x + 1, 9, 1, 5, C.yellow, 8);
    b.rect(x, 15, 3, 1, C.plum1, 5);
  }
  b.rect(23, 8, 5, 8, C.plum1, 6);
  b.rect(23, 8, 5, 1, C.plum3, 7);
  b.ellipse(9, 22.5, 1.5, 1.5, C.cream, 7, 1);
  b.ellipse(15, 22.5, 1.5, 1.5, C.cream, 7, 1);
  b.rect(20, 21, 5, 3, C.lcd, 7);
  b.rect(5, 27, 3, 2, C.black, 3);
  b.rect(24, 27, 3, 2, C.black, 3);
});

const camcorder = art((b) => {
  b.rect(8, 7, 7, 3, C.grey1, 5);
  b.rect(10, 10, 2, 1, C.grey0, 4);
  b.rect(20, 6, 6, 5, C.plum2, 5);
  b.rect(26, 7, 3, 3, C.plum1, 4);
  b.rect(8, 11, 16, 12, C.plum1, 5);
  b.rect(8, 11, 16, 2, C.grey0, 6);
  b.rect(2, 13, 6, 8, C.grey0, 6);
  b.ellipse(3.5, 17, 2, 3, C.sky, 6, 2);
  b.rect(11, 14, 2, 2, C.red2, 7);
  b.rect(14, 15, 9, 6, C.grey0, 6);
  b.rect(15, 16, 7, 4, C.navy, 5);
  b.rect(10, 23, 12, 2, C.brown0, 4);
});

const credenza = art((b) => {
  b.rect(2, 10, 28, 14, C.brown1, 5);
  b.rect(1, 9, 30, 2, C.skin, 7);
  b.line(11, 11, 11, 23, C.brown0, 4);
  b.line(20, 11, 20, 23, C.brown0, 4);
  for (let y = 13; y <= 21; y += 2) b.line(22, y, 28, y, C.brown0, 4);
  for (const x of [9, 13]) b.rect(x, 16, 1, 3, C.yellow, 7);
  b.rect(3, 24, 26, 1, C.brown0, 3);
  b.line(4, 25, 3, 29, C.brown0, 4);
  b.line(27, 25, 28, 29, C.brown0, 4);
});

const chandelier = art((b) => {
  b.line(16, 1, 16, 7, C.grey1, 4);
  b.line(16, 10, 6, 16, C.yellow, 5);
  b.line(16, 10, 26, 16, C.yellow, 5);
  b.line(16, 11, 11, 18, C.yellow, 5);
  b.line(16, 11, 21, 18, C.yellow, 5);
  b.ellipse(16, 9, 3, 2.5, C.yellow, 6, 2);
  for (const [x, y] of [[5, 11], [25, 11], [10, 13], [20, 13]]) {
    b.rect(x, y, 2, 5, C.cream, 6);
    b.rect(x, y - 2, 2, 2, C.orange, 8);
  }
  for (const x of [6, 11, 21, 26]) b.line(x, 19, x, 23, C.sky, 5);
  b.line(16, 12, 16, 24, C.sky, 5);
  b.ellipse(16, 27, 1.5, 2.5, C.sky, 6, 2);
});

const signedbook = art((b) => {
  b.rect(25, 6, 2, 21, C.cream, 4);
  b.rect(7, 5, 18, 23, C.red0, 5);
  b.rect(7, 5, 3, 23, C.red1, 6);
  b.rect(12, 9, 10, 2, C.yellow, 6);
  b.rect(13, 13, 8, 1, C.yellow, 6);
  b.line(12, 22, 15, 19, C.cream, 6);
  b.line(15, 19, 17, 23, C.cream, 6);
  b.line(17, 23, 22, 19, C.cream, 6);
  b.rect(20, 28, 2, 3, C.red3, 5);
});

const watch = art((b) => {
  b.rect(13, 1, 6, 9, C.brown0, 4);
  b.rect(13, 22, 6, 9, C.brown0, 4);
  b.rect(14, 28, 4, 2, C.grey1, 6);
  b.rect(24, 15, 2, 2, C.yellow, 6);
  b.ellipse(16, 16, 7.5, 7.5, C.yellow, 6, 2);
  b.ellipse(16, 16, 5.5, 5.5, C.cream, 6, 1);
  for (const [x, y] of [[16, 11], [16, 20], [11, 16], [20, 16]]) b.set(x, y, C.navy, 7);
  b.line(16, 16, 16, 12, C.black, 7);
  b.line(16, 16, 19, 17, C.black, 7);
});

const welder = art((b) => {
  b.rect(10, 6, 10, 2, C.grey0, 6);
  b.rect(10, 8, 2, 2, C.grey0, 5);
  b.rect(18, 8, 2, 2, C.grey0, 5);
  b.rect(5, 10, 20, 17, C.red1, 5);
  b.rect(5, 10, 20, 3, C.red2, 6);
  b.ellipse(10, 18, 2.5, 2.5, C.grey1, 7, 1);
  b.ellipse(18, 18, 2.5, 2.5, C.grey1, 7, 1);
  b.line(8, 23, 22, 23, C.red0, 4);
  b.line(8, 25, 22, 25, C.red0, 4);
  b.line(25, 22, 29, 26, C.plum1, 3);
  b.line(29, 26, 28, 29, C.plum1, 3);
  b.rect(26, 29, 4, 2, C.grey0, 5);
  b.ellipse(8.5, 28.5, 2, 2, C.plum1, 4, 1);
  b.ellipse(21.5, 28.5, 2, 2, C.plum1, 4, 1);
});

const espresso = art((b) => {
  b.rect(8, 2, 4, 2, C.cream, 6);
  b.rect(14, 2, 4, 2, C.cream, 6);
  b.rect(5, 6, 22, 20, C.grey1, 5);
  b.rect(4, 4, 24, 3, C.grey0, 7);
  b.ellipse(10, 11.5, 2.5, 2.5, C.cream, 7, 1);
  b.set(10, 11, C.red2, 8);
  b.rect(20, 9, 4, 3, C.plum1, 6);
  b.rect(12, 14, 8, 3, C.grey0, 7);
  b.rect(13, 17, 6, 2, C.plum1, 6);
  b.line(19, 18, 25, 20, C.brown0, 6);
  b.rect(13, 21, 6, 4, C.cream, 6);
  b.line(6, 13, 3, 22, C.grey0, 6);
  b.rect(5, 25, 22, 3, C.grey0, 6);
  b.rect(7, 25, 18, 1, C.plum1, 4);
  b.rect(6, 28, 3, 2, C.black, 3);
  b.rect(23, 28, 3, 2, C.black, 3);
});

// --- Tier 3 --------------------------------------------------------------------------------------

const reeltoreel = art((b) => {
  b.rect(4, 3, 24, 27, C.grey0, 4);
  b.rect(5, 4, 22, 24, C.plum1, 5);
  for (const x of [10.5, 21.5]) {
    b.ellipse(x, 10.5, 5, 5, C.grey1, 6, 1);
    b.ellipse(x, 10.5, 3.5, 3.5, C.brown0, 6);
    b.ellipse(x, 10.5, 1.5, 1.5, C.cream, 7);
  }
  b.line(8, 15, 15, 19, C.brown0, 6);
  b.line(24, 15, 17, 19, C.brown0, 6);
  b.rect(13, 18, 6, 3, C.grey1, 7);
  for (const x of [7, 19]) {
    b.rect(x, 22, 6, 4, C.yellow, 6);
    b.line(x + 1, 25, x + 4, 23, C.black, 7);
  }
  b.ellipse(16, 24, 1.5, 1.5, C.cream, 7, 1);
  b.rect(5, 28, 22, 1, C.grey1, 6);
});

const arcade = art((b) => {
  b.rect(8, 2, 16, 28, C.navy, 5);
  b.rect(8, 2, 16, 4, C.yellow, 7);
  b.rect(10, 3, 12, 2, C.red2, 7);
  b.rect(9, 7, 14, 10, C.plum1, 3);
  b.rect(10, 8, 12, 8, C.teal1, 4);
  b.rect(12, 10, 2, 2, C.lcd, 5);
  b.rect(17, 12, 3, 1, C.red3, 5);
  b.rect(15, 14, 2, 1, C.yellow, 5);
  b.rect(7, 17, 18, 3, C.grey0, 7);
  b.rect(11, 15, 1, 3, C.grey1, 8);
  b.rect(10, 14, 3, 2, C.red2, 9);
  b.rect(16, 18, 2, 1, C.red3, 8);
  b.rect(19, 18, 2, 1, C.yellow, 8);
  b.rect(13, 22, 6, 5, C.plum1, 4);
  b.rect(15, 23, 2, 2, C.orange, 6);
  b.line(9, 21, 9, 27, C.sky, 6);
  b.line(22, 21, 22, 27, C.sky, 6);
  b.rect(8, 28, 16, 2, C.plum1, 3);
});

const lounge = art((b) => {
  b.ellipse(10, 6, 4.5, 3, C.plum2, 6, 2);
  b.ellipse(13, 11, 7.5, 6, C.brown1, 5, 2);
  b.ellipse(13, 11, 5.5, 4.5, C.plum2, 6, 2);
  b.rect(8, 16, 16, 5, C.brown1, 5);
  b.rect(9, 15, 14, 4, C.plum2, 7);
  b.rect(9, 15, 14, 1, C.plum3, 8);
  b.rect(21, 11, 5, 3, C.plum3, 7);
  b.rect(15, 21, 2, 5, C.grey1, 5);
  b.line(9, 28, 16, 25, C.grey1, 5);
  b.line(23, 28, 16, 25, C.grey1, 5);
  b.rect(8, 28, 3, 1, C.grey0, 4);
  b.rect(21, 28, 3, 1, C.grey0, 4);
});

const painting = art((b) => {
  b.line(12, 5, 16, 2, C.grey1, 2);
  b.line(20, 5, 16, 2, C.grey1, 2);
  b.rect(6, 8, 20, 16, C.sky, 3);
  b.ellipse(20, 12, 2, 2, C.yellow, 3);
  b.ellipse(10, 23, 7, 5, C.teal1, 3);
  b.ellipse(21, 24, 8, 5, C.teal2, 3);
  b.rect(12, 17, 1, 4, C.brown0, 3);
  b.ellipse(12.5, 16, 2, 2, C.teal0, 3);
  b.rect(3, 5, 26, 3, C.yellow, 6);
  b.rect(3, 24, 26, 3, C.yellow, 6);
  b.rect(3, 5, 3, 22, C.yellow, 6);
  b.rect(26, 5, 3, 22, C.yellow, 6);
  for (const [x, y] of [[3, 5], [27, 5], [3, 25], [27, 25]]) b.rect(x, y, 2, 2, C.orange, 7);
  b.line(6, 8, 25, 8, C.brown0, 4);
  b.line(6, 8, 6, 23, C.brown0, 4);
});

const rarerecord = art((b) => {
  b.ellipse(21, 16, 9, 9, C.plum2, 5, 1);
  b.ellipse(21, 16, 7.5, 7.5, C.plum1, 5);
  b.ellipse(21, 16, 6, 6, C.plum2, 5);
  b.ellipse(21, 16, 4.5, 4.5, C.plum1, 5);
  b.ellipse(21, 16, 3, 3, C.red2, 6);
  b.set(21, 16, C.cream, 6);
  b.rect(3, 6, 17, 20, C.navy, 6);
  b.ellipse(11.5, 16, 6, 6, C.orange, 6);
  b.ellipse(11.5, 16, 3, 3, C.navy, 6);
  b.rect(4, 7, 5, 3, C.yellow, 7);
  b.line(3, 25, 19, 25, C.blue, 7);
});

const guitar = art((b) => {
  for (let t = 0; t <= 11; t++) b.rect(15 + t, 13 - t, 2, 2, C.brown0, 6);
  b.rect(26, 0, 4, 4, C.brown1, 6);
  b.ellipse(12, 22, 7.5, 6.5, C.orange, 5, 2);
  b.ellipse(14, 15, 5, 4.5, C.orange, 5, 2);
  b.ellipse(12, 22, 5.5, 4.5, C.yellow, 6, 1);
  b.ellipse(13, 19, 2, 2, C.plum1, 4);
  b.ellipse(17, 23, 2, 3, C.brown0, 6);
  b.rect(8, 25, 6, 1, C.brown0, 7);
  b.line(11, 25, 27, 3, C.cream, 7);
});

const lathe = art((b) => {
  b.rect(4, 21, 4, 9, C.teal0, 4);
  b.rect(24, 21, 4, 9, C.teal0, 4);
  b.rect(8, 23, 16, 2, C.teal0, 3);
  b.rect(2, 18, 28, 3, C.grey0, 6);
  b.rect(2, 8, 9, 10, C.teal1, 6);
  b.rect(2, 8, 9, 2, C.teal2, 7);
  b.rect(5, 11, 2, 2, C.red2, 7);
  b.rect(11, 10, 3, 6, C.grey1, 7);
  b.rect(14, 12, 10, 2, C.cream, 7);
  b.rect(24, 10, 5, 8, C.teal1, 6);
  b.rect(16, 15, 4, 3, C.grey1, 7);
  b.ellipse(20, 22, 2, 2, C.plum1, 6, 1);
});

const range = art((b) => {
  b.rect(5, 3, 22, 5, C.cream, 6);
  b.ellipse(16, 5.5, 1.5, 1.5, C.navy, 7);
  b.rect(8, 7, 5, 1, C.grey1, 7);
  b.rect(19, 7, 5, 1, C.grey1, 7);
  b.rect(5, 8, 22, 20, C.cream, 5);
  b.rect(5, 8, 22, 2, C.plum1, 6);
  for (const x of [8, 12, 16, 20, 24]) b.rect(x - 1, 11, 2, 2, C.red2, 7);
  b.rect(7, 14, 18, 11, C.lcd, 6);
  b.rect(10, 16, 12, 6, C.navy, 4);
  b.rect(9, 14, 14, 1, C.grey1, 8);
  b.line(5, 26, 26, 26, C.teal2, 6);
  b.rect(6, 28, 2, 3, C.grey0, 4);
  b.rect(24, 28, 2, 3, C.grey0, 4);
});

export const TIER_ITEM_ART: Record<string, () => PixelBuf> = {
  'item.tubeamp': tubeamp,
  'item.camcorder': camcorder,
  'item.credenza': credenza,
  'item.chandelier': chandelier,
  'item.signedbook': signedbook,
  'item.watch': watch,
  'item.welder': welder,
  'item.espresso': espresso,
  'item.reeltoreel': reeltoreel,
  'item.arcade': arcade,
  'item.lounge': lounge,
  'item.painting': painting,
  'item.rarerecord': rarerecord,
  'item.guitar': guitar,
  'item.lathe': lathe,
  'item.range': range,
};
