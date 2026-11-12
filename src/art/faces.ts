import { PRNG } from '../sim/prng.ts';
import { C } from './palette.ts';
import { PixelBuf } from './pixel-buf.ts';
import type { FaceHints } from '../sim/types.ts';

export const FACE_SIZE = 64;

/**
 * Modular portrait generator. One seed, one face: every part is rolled from the seed so a
 * person looks the same all run. Shading is left to the lit-sprite shader — parts only set
 * colour and height.
 */
export function drawFace(seed: number, hints: FaceHints = {}): PixelBuf {
  const r = new PRNG(seed);
  const b = new PixelBuf(FACE_SIZE, FACE_SIZE);
  if (hints.blank) return blankAvatar(b);
  const skin = r.pick([C.skin, C.skin, C.brown1, C.brown0]);
  const skinShade = skin === C.skin ? C.brown1 : skin === C.brown1 ? C.brown0 : C.plum3;
  const hair = hints.old ? r.pick([C.grey1, C.grey1, C.cream]) : r.pick([C.plum1, C.brown0, C.grey1, C.grey0, C.orange]);
  const shirt = r.pick([C.navy, C.red1, C.teal1, C.grey0, C.plum3, C.blue]);
  const headRx = r.int(13, 16);
  const headRy = r.int(16, 19);
  const top = hints.bun ? 'long' : hints.headphones ? r.pick(['bald', 'short'] as const) : r.pick(['bald', 'short', 'short', 'cap', 'cap', 'long'] as const);
  const glasses = !hints.shades && r.bool(hints.old ? 0.8 : 0.45);
  const rolled = hints.bun ? 'none' : r.pick(['none', 'stache', 'stache', 'beard'] as const);
  const lip = hints.shaven ? 'none' : rolled;
  const cy = 29;

  // Backdrop: monitor phosphor with faint scan rows.
  b.rect(0, 0, 64, 64, C.teal1, 0);
  for (let y = 0; y < 64; y += 3) b.rect(0, y, 64, 1, C.teal0, 0);

  // Shoulders and neck.
  b.ellipse(32, 66, 27, 17, shirt, 2, 3);
  b.line(22, 52, 32, 60, C.plum1, 2);
  b.line(42, 52, 32, 60, C.plum1, 2);
  b.rect(27, 42, 10, 10, skinShade, 3);

  if (top === 'long') b.ellipse(32, cy + 2, headRx + 4, headRy + 5, hair, 3, 2);

  // Ears, then the head dome over them.
  b.ellipse(32 - headRx, cy + 1, 2.5, 4, skinShade, 3, 1);
  b.ellipse(32 + headRx, cy + 1, 2.5, 4, skinShade, 3, 1);
  b.ellipse(32, cy, headRx, headRy, skin, 4, 5);
  // Jaw shadow band: a hand-placed shade row so the chin reads even on the low preset.
  b.swap(32 - headRx, cy + headRy - 4, headRx * 2, 4, skin, skinShade);

  // Hair / hat.
  if (top === 'short' || top === 'long') {
    for (let y = cy - headRy - 1; y < cy - headRy + 8; y++) {
      for (let x = 32 - headRx - 1; x <= 32 + headRx; x++) {
        const dx = (x + 0.5 - 32) / (headRx + 1);
        const dy = (y + 0.5 - cy) / (headRy + 1.5);
        if (dx * dx + dy * dy <= 1) b.set(x, y, hair, 9);
      }
    }
  } else if (top === 'cap') {
    const cap = r.pick([C.red1, C.navy, C.teal2, C.plum2]);
    for (let y = cy - headRy - 2; y < cy - headRy + 9; y++) {
      for (let x = 32 - headRx - 2; x <= 32 + headRx + 1; x++) {
        const dx = (x + 0.5 - 32) / (headRx + 1.5);
        const dy = (y + 0.5 - (cy - headRy + 9)) / 11;
        const d = dx * dx + dy * dy;
        if (d <= 1) b.set(x, y, cap, 8 + 3 * Math.sqrt(1 - d));
      }
    }
    b.rect(32 - headRx - 5, cy - headRy + 9, headRx * 2 + 10, 3, cap, 11); // brim
    b.rect(30, cy - headRy + 1, 5, 4, C.cream, 10); // patch
  }

  // Brows, eyes, nose, mouth.
  const eyeY = cy;
  const browTilt = r.int(-1, 1);
  b.line(24, eyeY - 4 + browTilt, 29, eyeY - 4, hair === C.grey1 ? C.grey0 : C.plum1, 8);
  b.line(35, eyeY - 4, 40, eyeY - 4 + browTilt, hair === C.grey1 ? C.grey0 : C.plum1, 8);
  b.rect(25, eyeY - 1, 4, 3, C.cream, 7);
  b.rect(36, eyeY - 1, 4, 3, C.cream, 7);
  b.rect(27, eyeY - 1, 2, 3, C.black, 6);
  b.rect(37, eyeY - 1, 2, 3, C.black, 6);
  b.rect(31, eyeY + 1, 3, 7, skin, 11);
  b.rect(30, eyeY + 7, 5, 2, skinShade, 10);
  const mouthY = eyeY + 12;
  const frown = r.int(-1, 1);
  b.line(27, mouthY + frown, 32, mouthY, C.red0, 7);
  b.line(32, mouthY, 37, mouthY + frown, C.red0, 7);

  if (lip === 'stache') b.rect(26, mouthY - 3, 13, 3, hair, 10);
  if (lip === 'beard') {
    for (let y = mouthY - 3; y < cy + headRy + 3; y++) {
      for (let x = 32 - headRx; x <= 32 + headRx; x++) {
        const dx = (x + 0.5 - 32) / headRx;
        const dy = (y + 0.5 - cy) / (headRy + 3);
        const d = dx * dx + dy * dy;
        if (d <= 1 && (d > 0.42 || y >= mouthY + 3) && b.get(x, y) !== C.red0) b.set(x, y, hair, 9);
      }
    }
    b.rect(26, mouthY - 3, 13, 2, hair, 10);
  }

  if (glasses) {
    const g = C.plum1;
    for (const gx of [23, 34]) {
      b.rect(gx, eyeY - 3, 8, 1, g, 12);
      b.rect(gx, eyeY + 3, 8, 1, g, 12);
      b.rect(gx, eyeY - 3, 1, 7, g, 12);
      b.rect(gx + 7, eyeY - 3, 1, 7, g, 12);
    }
    b.rect(31, eyeY - 1, 3, 1, g, 12);
    b.set(25, eyeY - 2, C.lcd, 12); // glint
    b.set(36, eyeY - 2, C.lcd, 12);
  }
  if (hints.bun) {
    b.ellipse(32, cy - headRy - 3, 6, 5, hair, 9, 3);
    b.set(26, mouthY + 1, C.red2, 7); // lipstick corners
    b.set(38, mouthY + 1, C.red2, 7);
    b.rect(32 - headRx - 1, cy + 6, 2, 2, C.yellow, 8); // earrings
    b.rect(32 + headRx, cy + 6, 2, 2, C.yellow, 8);
  }
  if (hints.shades) {
    b.rect(22, eyeY - 3, 21, 2, C.black, 12);
    b.rect(23, eyeY - 2, 8, 5, C.black, 12);
    b.rect(34, eyeY - 2, 8, 5, C.black, 12);
    b.line(24, eyeY - 1, 26, eyeY - 1, C.sky, 13);
    b.line(35, eyeY - 1, 37, eyeY - 1, C.sky, 13);
  }
  if (hints.headphones) {
    for (let x = 32 - headRx - 3; x <= 32 + headRx + 3; x++) {
      const dx = (x - 32) / (headRx + 3);
      b.rect(x, Math.round(cy - 2 - Math.sqrt(Math.max(0, 1 - dx * dx)) * (headRy + 4)), 1, 3, C.plum1, 12);
    }
    b.ellipse(32 - headRx - 1, cy + 1, 4, 6, C.red1, 11, 3);
    b.ellipse(32 + headRx + 1, cy + 1, 4, 6, C.red1, 11, 3);
  }
  return b;
}

/** The default grey silhouette of an account with no photo. */
function blankAvatar(b: PixelBuf): PixelBuf {
  b.rect(0, 0, 64, 64, C.grey0, 0);
  b.ellipse(32, 66, 24, 20, C.grey1, 2, 2);
  b.ellipse(32, 27, 12, 14, C.grey1, 3, 2);
  return b;
}
