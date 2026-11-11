// DRAFT — Joel edits. Agent-drafted character lines (project exception to the studio copy rule).
import type { ArchetypeDef } from '../../sim/types.ts';

export const resellerShark: ArchetypeDef = {
  id: 'resellerShark',
  label: 'Reseller Shark',
  role: 'seller',
  styles: ['lower'],
  patience: [4, 6],
  openPct: [1.0, 1.15],
  limitPct: [0.82, 0.92],
  startMood: [0, 0],
  startReal: [30, 45],
  reactions: {
    lowball: { mood: -1, patience: -2, real: -6, concede: 0 },
    fair: { mood: 0, patience: -1, real: 2, concede: 0.3 },
    firm: { mood: 0, patience: -1, real: 8, concede: 0.35 },
    flaw: { mood: 0, patience: -1, real: 10, concede: 0.4 },
    flatter: { mood: 0, patience: -1, real: -4, concede: 0 },
    sob: { mood: -1, patience: -2, real: -12, concede: 0 },
    stall: { mood: 0, patience: -2, real: 0, concede: 0 },
    cashNow: { mood: 1, patience: 0, real: 4, concede: 0.3 },
  },
  hot: [
    { id: 'hot-sob', tactic: 'sob', hint: 'Bio: "not a charity. comps are comps."' },
    { id: 'hot-flatter', tactic: 'flatter', hint: 'Post: "if you open with a compliment i already know the offer is bad"' },
  ],
  soft: [
    { id: 'soft-flaw', tactic: 'flaw', hint: 'Post: "show me a flaw i missed and ill knock it off. nobody ever can."' },
    { id: 'soft-firm', tactic: 'firm', hint: 'Post: "pick a number and stand on it. i respect that."' },
  ],
  questions: [
    {
      id: 'shark-comps',
      scene: 'vintage',
      ask: 'whats a clean {item} actually going for right now. curious if you know',
      answers: [
        { text: 'About what you ask', rarity: 'common' },
        { text: 'Depends on condition', rarity: 'uncommon' },
        { text: 'Sold listings, not asks', rarity: 'rare' },
        { text: 'Way less than this', rarity: 'insult' },
        { text: 'No clue honestly', rarity: 'wrong' },
      ],
      replies: {
        good: 'ok so you looked. fine',
        great: 'sold comps. ok. you do this too',
        wrong: 'then why would i move on price',
        insult: 'then go buy that one',
      },
    },
  ],
  questionChance: 0.35,
  tangents: [],
  tangentChance: 0,
  moves: [
    { id: 'shark-relist', when: 'pushed', chance: 0.4, patience: -1, lines: ['i can relist this for more tonight. your call'] },
    { id: 'shark-watchers', when: 'any', chance: 0.2, patience: -1, lines: ['14 watchers on this btw'] },
  ],
  bios: ['buy sell trade. no holds. comps are comps.', 'full time. dont ask my bottom dollar.'],
  scenes: [],
  // Cleans everything, oversells it, and some of it is not real.
  habits: { over: 0.45, under: 0, fake: 0.35, dirty: 0.05, cond: [2, 4, 3, 1] },
  face: { shades: true },
  lines: {
    open: ['yes. {price}. priced to comps', 'available. {price}. no holds'],
    bad: ['{offer} lol', 'no. thats under my cost'],
    counter: ['{price}. thats the number', 'can do {price}. thats my margin gone'],
    neutral: ['{price}', 'its {price}. it will sell'],
    warm: ['ok', 'sure'],
    deal: ['done. cash. 10 min window, i dont wait', 'sold. dont be late'],
    block: ['blocked', 'not wasting more time. blocked'],
    callback: ['fine. {price}. last one'],
    hot: ['see this is why i dont do chat', 'no. and now its a no on everything'],
    soft: ['ok fair. {price}', 'respect. {price} and were done'],
  },
};
