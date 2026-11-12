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
  replyWindow: 16,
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
    { id: 'hot-flaw', tactic: 'flaw', hint: 'Post: "A man said Harold\'s chair was junk. I cried in the car."' },
  ],
  soft: [
    { id: 'soft-flatter', tactic: 'flatter', hint: 'Every listing says "it was very loved".' },
    { id: 'soft-sob', tactic: 'sob', hint: 'Shared: "If you see someone struggling, BE the helper."' },
  ],
  questions: [
    {
      id: 'gran-know',
      scene: 'vintage',
      ask: "I don't really know what this is... do you know what the {item} is for, dear?",
      answers: [
        { text: 'Tell her honestly', rarity: 'common' },
        { text: 'Explain how it works', rarity: 'uncommon' },
        { text: "Tell her what it's worth", rarity: 'rare' },
        { text: "It's worthless really", rarity: 'insult' },
        { text: 'No idea either', rarity: 'wrong' },
      ],
      replies: {
        good: 'Oh thank you. Harold never explained anything.',
        great: "You didn't have to tell me that. That's very honest of you dear.",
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
      ticks: 3,
      scene: 'vintage',
      indulge: 'Anyway. Thank you for listening to an old woman. You remind me of my grandson.',
      cut: 'Oh. Yes. Of course. You young people are so busy.',
    },
    {
      id: 'gran-photos',
      line: "Do you want to see a photo of it in the old house? I have to find the album. One moment. It's a big album",
      ticks: 2,
      indulge: "There. Wasn't it a lovely room. I'm glad it's going to someone nice.",
      cut: "No no, that's alright dear.",
    },
  ],
  tangentChance: 0.55,
  moves: [
    { id: 'gran-daughter', when: 'concede', chance: 0.25, priceBack: 0.7, lines: ['My daughter is reading over my shoulder and says {price}. She is very firm.'] },
    { id: 'gran-cookies', when: 'any', chance: 0.15, mood: 1, lines: ['If you come before 3 there are lemon bars.', "Wear a jacket when you come, it's meant to turn.", "Do you like butterscotch? I have a great deal of butterscotch."] },
  ],
  bios: ['Downsizing. Everything was very loved.', 'Clearing out the house. Please be patient I type with one finger.', "Selling Harold's things. He would have hated this website."],
  scenes: ['home', 'vintage', 'audioTech'],
  // Does not know what she has: undersells it, never wiped it, never a fake.
  habits: { over: 0, under: 0.55, fake: 0, dirty: 0.7, cond: [1, 3, 3, 2] },
  face: { old: true, bun: true },
  lines: {
    open: ["Hello dear. Yes it's still here. I was thinking {price}, is that alright?", 'Oh yes. {price}. It was very loved.', "Hello dear. Is this the email? Yes the {item} is here. {price} I think."],
    bad: ["Oh. {offer}. I suppose... no. No I don't think Harold would like that.", "That seems very low dear. I'm not sure about you.", "Oh my. Is {offer} a lot? It doesn't sound like a lot."],
    counter: ["Well alright. {price} then. If you think that's fair.", 'I could do {price}. Would that help?', "My daughter says I'm a pushover. {price}. There, I pushed."],
    neutral: ['I was hoping for {price}. Is that too much?', "It's {price} dear.", "I asked the cat and she said {price}."],
    warm: ["Oh aren't you sweet.", 'What a nice thing to say. It was very loved.', "You sound like a nice young person. Do you eat enough?"],
    deal: ["Lovely. Come any time, I'm always home. Ring twice.", "Oh good. I'll wipe it down for you.", "Wonderful. Bring a bag, I'm sending you home with soup."],
    block: ["I don't think I want to sell it to you. Goodbye.", "My daughter is going to block you now. I don't know how.", "I am putting the telephone in the drawer now. Goodbye."],
    callback: ["Oh don't go. {price}? I just want it to have a home.", "Wait dear, I pressed the wrong thing. {price}?"],
    hot: ["That was unkind. I don't know why people are unkind on here.", 'Oh dear. That hurt my feelings a little.', "Harold would have had words with you. Short ones."],
    soft: ["Bless you. {price}, and I won't hear another word.", "You're a good one. {price} dear.", "Harold would have liked you. {price}."],
    nudge: ['Hello dear, are you still there?', "I'm not sure if my message sent. Hello?", "Hello? I think I closed you. Are you still in there?"],
  },
};
