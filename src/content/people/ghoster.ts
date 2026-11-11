// DRAFT — Joel edits. Agent-drafted character lines (project exception to the studio copy rule).
// A buyer: {price} is what they are offering, {offer} is what the player asked for.
import type { ArchetypeDef } from '../../sim/types.ts';

export const ghoster: ArchetypeDef = {
  id: 'ghoster',
  label: 'Ghoster',
  role: 'buyer',
  styles: ['plain', 'lower'],
  // Almost no patience: most of them vanish, but the ones who stay pay close to full.
  patience: [1, 3],
  openPct: [0.8, 0.95],
  limitPct: [0.95, 1.0],
  startMood: [0, 1],
  startReal: [45, 55],
  reactions: {
    lowball: { mood: 0, patience: -1, real: 0, concede: 0.6 },
    fair: { mood: 0, patience: -1, real: 0, concede: 0.6 },
    split: { mood: 0, patience: -1, real: 0, concede: 0.6 },
    firm: { mood: 0, patience: -1, real: 0, concede: 0.5 },
    flatter: { mood: 0, patience: -1, real: 0, concede: 0 },
    sob: { mood: 0, patience: -2, real: 0, concede: 0 },
    stall: { mood: 0, patience: -2, real: 0, concede: 0 },
    deliver: { mood: 1, patience: 1, real: 5, concede: 0.5 },
  },
  hot: [{ id: 'hot-stall', tactic: 'stall', hint: 'Last active: 3 minutes ago. Then 6 days ago. Then 3 minutes ago.' }],
  soft: [{ id: 'soft-deliver', tactic: 'deliver', hint: 'Bio: "no car rn"' }],
  questions: [],
  questionChance: 0,
  tangents: [],
  tangentChance: 0,
  moves: [{ id: 'ghost-tomorrow', when: 'any', chance: 0.3, patience: -1, lines: ['ok let me check with my roommate', 'can i let you know tomorrow'] }],
  bios: ['no car rn', '.'],
  scenes: [],
  face: {},
  lines: {
    open: ['Is this still available?', 'Hi, is this still available?', 'still available?'],
    bad: ['oh', 'hm ok'],
    counter: ['ok i could do {price}', '{price}?'],
    neutral: ['ok', 'k'],
    warm: ['haha', 'thx'],
    deal: ['ok great. when can i come', 'perfect omw'],
    block: ['nvm'],
    callback: ['wait is it still available'],
    hot: ['ok i have to go'],
    soft: ['oh that would be amazing. {price} works', 'yes!! {price} if you can drop it off'],
  },
};
