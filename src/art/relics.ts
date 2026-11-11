import { C } from './palette.ts';
import { PixelBuf } from './pixel-buf.ts';

/** Relic icons: 20x20, drawn at their own size in the desk's relic slots and doubled on cards. */
export const RELIC_SIZE = 20;

const icon = (draw: (b: PixelBuf) => void): (() => PixelBuf) => () => {
  const b = new PixelBuf(RELIC_SIZE, RELIC_SIZE);
  draw(b);
  b.outline(C.black);
  return b;
};

export const RELIC_ART: Record<string, () => PixelBuf> = {
  'relic.sunglasses': icon((b) => {
    b.rect(2, 7, 16, 2, C.plum2, 4);
    b.ellipse(6, 11, 4, 3.5, C.plum1, 3, 2);
    b.ellipse(14, 11, 4, 3.5, C.plum1, 3, 2);
    b.rect(4, 9, 2, 1, C.sky, 6);
    b.rect(12, 9, 2, 1, C.sky, 6);
  }),
  'relic.thermos': icon((b) => {
    b.rect(7, 5, 7, 13, C.teal1, 5);
    b.rect(8, 5, 2, 13, C.teal3, 6);
    b.rect(7, 2, 7, 3, C.red2, 6);
    b.rect(8, 1, 5, 1, C.red3, 6);
    b.rect(7, 10, 7, 1, C.grey1, 5);
    b.rect(14, 7, 2, 5, C.teal0, 3);
  }),
  'relic.labelMaker': icon((b) => {
    b.rect(3, 6, 12, 10, C.blue, 5);
    b.rect(4, 7, 10, 3, C.lcd, 3);
    for (let i = 0; i < 4; i++) b.rect(4 + i * 3, 12, 2, 2, C.navy, 6);
    b.rect(15, 9, 4, 4, C.cream, 4);
    b.rect(16, 10, 2, 1, C.plum1, 4);
  }),
  'relic.gasCard': icon((b) => {
    b.rect(2, 5, 16, 11, C.orange, 4);
    b.rect(2, 7, 16, 2, C.plum1, 4);
    b.rect(4, 11, 5, 3, C.yellow, 6);
    b.rect(11, 12, 5, 1, C.red1, 4);
  }),
  'relic.handshake': icon((b) => {
    b.rect(1, 8, 6, 6, C.navy, 3);
    b.rect(13, 8, 6, 6, C.red1, 3);
    b.rect(6, 8, 8, 6, C.skin, 5);
    b.rect(8, 7, 5, 2, C.skin, 6);
    for (let i = 0; i < 3; i++) b.rect(8 + i * 2, 10, 1, 3, C.brown1, 4);
  }),
  'relic.burner': icon((b) => {
    b.rect(6, 2, 8, 16, C.grey0, 5);
    b.rect(7, 3, 6, 5, C.teal3, 3);
    for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) b.rect(7 + x * 2, 10 + y * 2, 1, 1, C.cream, 6);
    b.rect(12, 0, 1, 2, C.grey1, 4);
  }),
  'relic.toolbox': icon((b) => {
    b.rect(2, 9, 16, 8, C.red2, 5);
    b.rect(2, 8, 16, 2, C.red3, 6);
    b.rect(7, 4, 6, 1, C.grey1, 5);
    b.rect(7, 4, 1, 4, C.grey1, 5);
    b.rect(12, 4, 1, 4, C.grey1, 5);
    b.rect(9, 11, 2, 2, C.yellow, 7);
  }),
  'relic.hatchback': icon((b) => {
    b.rect(2, 10, 16, 5, C.sky, 5);
    b.rect(5, 6, 9, 4, C.sky, 6);
    b.rect(6, 7, 3, 3, C.lcd, 3);
    b.rect(10, 7, 3, 3, C.lcd, 3);
    b.ellipse(6, 15.5, 2, 2, C.plum1, 6, 1);
    b.ellipse(14, 15.5, 2, 2, C.plum1, 6, 1);
    b.rect(17, 11, 1, 2, C.red2, 6);
  }),
  'relic.loupe': icon((b) => {
    b.ellipse(8, 8, 6, 6, C.yellow, 4, 2);
    b.ellipse(8, 8, 4, 4, C.sky, 2, 3);
    b.rect(6, 6, 2, 1, C.cream, 6);
    b.line(13, 13, 17, 17, C.brown0, 5);
    b.line(12, 13, 16, 17, C.brown0, 5);
  }),
  'relic.raccoon': icon((b) => {
    b.rect(3, 3, 4, 4, C.grey0, 4);
    b.rect(13, 3, 4, 4, C.grey0, 4);
    b.ellipse(10, 11, 7, 6, C.grey1, 4, 3);
    b.rect(4, 9, 12, 3, C.plum1, 5);
    b.rect(6, 10, 2, 1, C.yellow, 7);
    b.rect(12, 10, 2, 1, C.yellow, 7);
    b.rect(9, 14, 2, 2, C.plum1, 7);
  }),
};
