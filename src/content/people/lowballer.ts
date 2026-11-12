// DRAFT — Joel edits. Agent-drafted character lines (project exception to the studio copy rule).
// A buyer: {price} is what they are offering, {offer} is what the player asked for.
import type { ArchetypeDef } from '../../sim/types.ts';

export const lowballer: ArchetypeDef = {
  id: 'lowballer',
  label: 'Lowballer',
  role: 'buyer',
  styles: ['lower', 'plain'],
  patience: [5, 8],
  openPct: [0.25, 0.4],
  limitPct: [0.7, 0.95],
  startMood: [0, 1],
  startReal: [40, 50],
  replyWindow: 10,
  noShow: 0.12,
  doorHaggle: 0.45,
  reactions: {
    lowball: { mood: 0, patience: -1, real: 2, concede: 0.12 },
    firm: { mood: 0, patience: -1, real: 6, concede: 0.3 },
    flatter: { mood: 0, patience: -1, real: -3, concede: 0 },
    sob: { mood: 0, patience: -1, real: -4, concede: 0.05 },
    stall: { mood: 0, patience: -1, real: 3, concede: 0.25 },
  },
  hot: [
    { id: 'hot-flatter', tactic: 'flatter', hint: 'Review he left: "seller tried to butter me up. 2 stars."' },
    { id: 'hot-sob', tactic: 'sob', hint: 'Post: "everyones got a story. i got cash."' },
  ],
  soft: [
    { id: 'soft-firm', tactic: 'firm', hint: 'Review he left: "wouldnt budge. honestly fair play. 5 stars."' },
    { id: 'soft-stall', tactic: 'stall', hint: 'Post: "hate when sellers go quiet. makes me think someone else is buying"' },
  ],
  questions: [],
  questionChance: 0,
  tangents: [],
  tangentChance: 0,
  moves: [
    { id: 'low-today', when: 'pushed', chance: 0.35, lines: ['i can come TODAY tho. right now. {price}'] },
    { id: 'low-saw-cheaper', when: 'any', chance: 0.25, patience: -1, lines: ['theres one in the next town for less just saying', "my cousin has two of these and hes giving me one. probably"] },
    { id: 'low-trade', when: 'any', chance: 0.15, lines: ['would you take {price} plus a paintball gun. barely used', "would you take {price} and a kayak. it floats mostly", "i can do {price} and half a pizza. its good pizza"] },
  ],
  bios: ['cash buyer. fast pickup. dont be offended by offers.', 'i buy everything. make me a deal.', "everything is negotiable. especially your price."],
  scenes: [],
  face: {},
  lines: {
    open: ['hey would you take {price} for the {item}', '{price} cash today for the {item}?', 'whats the lowest youll go. i got {price}', "i got {price} and a firm handshake", "would u do {price}. my final offer is also {price}"],
    bad: ['{offer}? its used man', 'lol {offer}. ok. good luck with that', "{offer}?? i can get a new one for that. i wont. but i could"],
    counter: ['ok ok. {price}', 'fine {price}. thats me being generous', 'i can stretch to {price}', "{price} and thats me skipping lunch"],
    neutral: ['{price}. cash. today', 'still at {price}', "{price}. i can do this all day"],
    warm: ['ha ok', 'sure man', "lol ok ur alright"],
    deal: ['deal. omw', 'ok deal. dont sell it to anyone else', "deal. my wife is gonna kill me"],
    block: ['forget it. blocked', 'not worth it. bye', "ur loss. enjoy ur {item} forever"],
    callback: ['wait wait. {price}. final', "ok ok ok. {price}. dont tell anyone"],
    hot: ['dont do that. just give me a number', 'yeah no. that stuff doesnt work on me', "bro i can smell a sales pitch"],
    soft: ['alright respect. {price}', 'ok you got me. {price}', "ok that was cold. i like it. {price}"],
    nudge: ['??', 'so is that a yes', "hello. i have cash. cash is real money"],
  },
};
