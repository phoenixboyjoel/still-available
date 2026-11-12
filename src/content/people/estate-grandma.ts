// DRAFT — Joel edits. Agent-drafted character lines (project exception to the studio copy rule).
import type { ArchetypeDef } from '../../sim/types.ts';

export const estateGrandma: ArchetypeDef = {
  id: 'estateGrandma',
  label: 'Estate Grandma',
  names: ['Barb', 'Lorraine', 'Deb', 'Sheila', 'Tina', 'Jo', 'Pat'],
  role: 'seller',
  styles: ['ellipses'],
  patience: [8, 10],
  // She has no idea what it is worth, so the ask is already a bargain.
  openPct: [0.4, 0.7],
  limitPct: [0.5, 0.7],
  startMood: [1, 2],
  startReal: [40, 55],
  replyWindow: 24,
  noShow: 0.02,
  doorHaggle: 0,
  stay: 0.55,
  reactions: {
    lowball: { mood: -2, patience: -1, real: -20, concede: 0.5 },
    flaw: { mood: -1, patience: -1, real: -10, concede: 0.3 },
    flatter: { mood: 1, patience: 0, real: 8, concede: 0.05 },
    sob: { mood: 1, patience: -1, real: 4, concede: 0.4 },
    cashNow: { mood: 0, patience: -1, real: 0, concede: 0.1 },
    stall: { mood: 0, patience: 0, real: 2, concede: 0 },
  },
  hot: [
    { id: 'hot-lowball', tactic: 'lowball', hint: 'Comment from her daughter: "Mom, STOP letting people talk you down."' },
    { id: 'hot-flaw', tactic: 'flaw', hint: 'Post: "A man said Harolds chair was junk. I cried in the car."' },
  ],
  soft: [
    { id: 'soft-flatter', tactic: 'flatter', hint: 'Every listing says "it was very loved".' },
    { id: 'soft-sob', tactic: 'sob', hint: 'Shared: "If you see someone struggling, BE the helper."' },
  ],
  questions: [
    {
      id: 'gran-know',
      scene: 'vintage',
      ask: 'I dont really know what this is... do you know what the {item} is for, dear?',
      answers: [
        { text: 'Tell her honestly', rarity: 'common' },
        { text: 'Explain how it works', rarity: 'uncommon' },
        { text: 'Tell her what it is worth', rarity: 'rare' },
        { text: 'It is worthless really', rarity: 'insult' },
        { text: 'No idea either', rarity: 'wrong' },
      ],
      replies: {
        good: 'Oh thank you. Harold never explained anything.',
        great: 'You didnt have to tell me that. Thats very honest of you dear.',
        wrong: 'Oh. Well. We can both be confused then.',
        insult: 'Oh... I see. Harold was very fond of it.',
      },
    },
  ],
  questionChance: 0.4,
  tangents: [
    {
      id: 'gran-harold',
      line: 'My Harold bought that the year we moved in. He carried it up the stairs himself, with his back, well, let me tell you about his back',
      ticks: 5,
      scene: 'vintage',
      indulge: 'Anyway. Thank you for listening to an old woman. You remind me of my grandson.',
      cut: 'Oh. Yes. Of course. You young people are so busy.',
    },
    {
      id: 'gran-photos',
      line: 'Do you want to see a photo of it in the old house? I have to find the album. One moment. It is a big album',
      ticks: 4,
      indulge: 'There. Wasnt it a lovely room. I am glad it is going to someone nice.',
      cut: 'No no, thats alright dear.',
    },
  ],
  tangentChance: 0.55,
  moves: [
    { id: 'gran-daughter', when: 'concede', chance: 0.25, priceBack: 0.7, lines: ['My daughter is reading over my shoulder and says {price}. She is very firm.'] },
    { id: 'gran-cookies', when: 'any', chance: 0.15, mood: 1, lines: ['If you come before 3 there are lemon bars.'] },
  ],
  bios: ['Downsizing. Everything was very loved.', 'Clearing out the house. Please be patient I type with one finger.'],
  scenes: ['home', 'vintage', 'audioTech'],
  // Does not know what she has: undersells it, never wiped it, never a fake.
  habits: { over: 0, under: 0.55, fake: 0, dirty: 0.7, cond: [1, 3, 3, 2] },
  face: { old: true, bun: true },
  lines: {
    open: ['Hello dear. Yes it is still here. I was thinking {price}, is that alright?', 'Oh yes. {price}. It was very loved.'],
    bad: ['Oh. {offer}. I suppose... no. No I dont think Harold would like that.', 'That seems very low dear. I am not sure about you.'],
    counter: ['Well alright. {price} then. If you think that is fair.', 'I could do {price}. Would that help?'],
    neutral: ['I was hoping for {price}. Is that too much?', 'It is {price} dear.'],
    warm: ['Oh arent you sweet.', 'What a nice thing to say. It was very loved.'],
    deal: ['Lovely. Come any time, I am always home. Ring twice.', 'Oh good. I will wipe it down for you.'],
    block: ['I dont think I want to sell it to you. Goodbye.', 'My daughter is going to block you now. I dont know how.'],
    callback: ['Oh dont go. {price}? I just want it to have a home.'],
    hot: ['That was unkind. I dont know why people are unkind on here.', 'Oh dear. That hurt my feelings a little.'],
    soft: ['Bless you. {price}, and I will not hear another word.', 'You are a good one. {price} dear.'],
    nudge: ['Hello dear, are you still there?', 'I am not sure if my message sent. Hello?'],
  },
};
