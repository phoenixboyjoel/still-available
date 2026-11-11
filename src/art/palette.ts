/** The 24 colours. Everything on screen is quantised back to these by the renderer. */
export const PALETTE_HEX = [
  '#0f0a14', '#1f1424', '#33203a', '#4a2c4a', // 0-3  plum darks
  '#243532', '#3c5650', '#5e8272', '#8fb09a', // 4-7  teal greens
  '#c3d6b6', '#ece6c8',                       // 8-9  lcd pale, cream
  '#6e1a2c', '#a3243a', '#d43a3f', '#ef6a45', // 10-13 reds
  '#f6a04a', '#f8d266',                       // 14-15 orange, yellow
  '#7a4a32', '#b07a4c', '#e0b98a',            // 16-18 browns, skin
  '#2c3f66', '#4a6fa0', '#86b5d6',            // 19-21 blues
  '#5c5470', '#a39cb0',                       // 22-23 greys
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
