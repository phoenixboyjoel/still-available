import type { ArchetypeDef } from '../sim/types.ts';
import { FIRM_DAD_LINES } from './lines/firm-dad.ts';

/** Numbers here are the truth; line banks never carry rules. Starting values, to be tuned by the bot. */
export const ARCHETYPES: Record<string, ArchetypeDef> = {
  firmDad: {
    id: 'firmDad',
    label: 'Firm-Price Dad',
    style: 'caps',
    patience: [5, 7],
    floorPct: [0.62, 0.78],
    startMood: [-1, 0],
    startReal: [35, 50],
    reactions: {
      lowball: { mood: -2, patience: -2, real: -15, concede: 0.05 },
      fair: { mood: 0, patience: -1, real: 0, concede: 0.35 },
      split: { mood: 0, patience: -1, real: 2, concede: 0.5 },
      flatter: { mood: 1, patience: -1, real: 8, concede: 0 },
      cashNow: { mood: 1, patience: -1, real: 4, concede: 0.25 },
    },
    lines: FIRM_DAD_LINES,
  },
};

export const FIRST_NAMES = ['Gary', 'Dale', 'Rick', 'Doug', 'Terry', 'Randy', 'Wayne', 'Keith', 'Barb', 'Lorraine', 'Deb', 'Russ'];
export const LAST_INITIALS = 'BCDFGHKLMPRSTW';
