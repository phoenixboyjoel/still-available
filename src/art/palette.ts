/**
 * The 24 colours. Everything on screen is quantised back to these by the renderer.
 * Second version (2026-11-11): the same slots doing the same jobs, brighter and more saturated,
 * for a chunkier, friendlier look. The first, grittier set is in git history at 4fa6166.
 */
export const PALETTE_HEX = [
  '#120c1c', '#231736', '#3a2356', '#5a3472', // 0-3  plum darks
  '#1f4a4a', '#2f7a6e', '#4fb08a', '#9ad9a8', // 4-7  teal greens
  '#d6efc0', '#fbf0d0',                       // 8-9  lcd pale, cream
  '#8a1838', '#c8243f', '#ef3d45', '#ff7a4d', // 10-13 reds
  '#ffab3d', '#ffe14d',                       // 14-15 orange, yellow
  '#8a4d2c', '#c98442', '#f2c58e',            // 16-18 browns, skin
  '#2a4590', '#3f85d6', '#84ccf2',            // 19-21 blues
  '#6a6088', '#b3aecb',                       // 22-23 greys
] as const;

export const C = {
  black: 0, plum1: 1, plum2: 2, plum3: 3,
  teal0: 4, teal1: 5, teal2: 6, teal3: 7,
  lcd: 8, cream: 9,
  red0: 10, red1: 11, red2: 12, red3: 13,
  orange: 14, yellow: 15,
  brown0: 16, brown1: 17, skin: 18,
  navy: 19, blue: 20, sky: 21,
  grey0: 22, grey1: 23,
} as const;

export const PALETTE_RGB: [number, number, number][] = PALETTE_HEX.map((h) => [
  parseInt(h.slice(1, 3), 16) / 255,
  parseInt(h.slice(3, 5), 16) / 255,
  parseInt(h.slice(5, 7), 16) / 255,
]);

/** Where each colour goes one step into shadow, and one step into light. Indexed like the palette. */
export const RAMP_DARK = [0, 0, 1, 2, 1, 4, 5, 6, 7, 8, 2, 10, 11, 12, 13, 14, 2, 16, 17, 1, 19, 20, 3, 22];
export const RAMP_LIGHT = [1, 2, 3, 22, 5, 6, 7, 8, 9, 9, 11, 12, 13, 14, 15, 9, 17, 18, 9, 20, 21, 9, 23, 9];
