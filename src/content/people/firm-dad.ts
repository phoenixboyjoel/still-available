// DRAFT — Joel edits. Agent-drafted character lines (project exception to the studio copy rule).
// Slots: {item} {price} {offer} {kin}. The typing-style filter runs after slot fill.
import type { ArchetypeDef } from '../../sim/types.ts';

export const firmDad: ArchetypeDef = {
  id: 'firmDad',
  label: 'Firm-Price Dad',
  names: ['Gary', 'Dale', 'Rick', 'Doug', 'Terry', 'Randy', 'Wayne', 'Keith', 'Russ', 'Marv', 'Lou'],
  role: 'seller',
  styles: ['caps', 'caps', 'plain'],
  patience: [5, 7],
  openPct: [0.85, 1.1],
  limitPct: [0.62, 0.78],
  startMood: [-1, 0],
  startReal: [35, 50],
  replyWindow: 12,
  noShow: 0.03,
  doorHaggle: 0.1,
  stay: 0.3,
  reactions: {
    lowball: { mood: -2, patience: -2, real: -15, concede: 0.05 },
    flaw: { mood: -1, patience: -1, real: -4, concede: 0.2 },
    firm: { mood: 0, patience: -1, real: 4, concede: 0.2 },
  },
  hot: [
    { id: 'hot-lowball', tactic: 'lowball', hint: 'Pinned post: "NO LOWBALLERS. I KNOW WHAT I GOT."' },
    { id: 'hot-flaw', tactic: 'flaw', hint: 'Left a 1-star review on a buyer who "nitpicked a perfectly good mower".' },
  ],
  soft: [
    { id: 'soft-cash', tactic: 'cashNow', hint: 'Every listing ends with "CASH ONLY. SERIOUS BUYERS."' },
    { id: 'soft-flatter', tactic: 'flatter', hint: 'Album: "Things I have kept in mint condition" (41 photos).' },
  ],
  questions: [
    {
      id: 'dad-store',
      scene: 'tools',
      ask: 'Before I sell to you. Whats the first thing you do with a used {item}?',
      answers: [
        { text: 'Clean it properly', rarity: 'common' },
        { text: 'Read the manual', rarity: 'uncommon' },
        { text: 'Check the serial plate', rarity: 'rare' },
        { text: 'Flip it for double', rarity: 'insult' },
        { text: 'Plug it in and hope', rarity: 'wrong' },
      ],
      replies: {
        good: 'Good. Thats the right answer.',
        great: 'Now THAT is somebody who was raised right.',
        wrong: 'No. Thats how things get broken.',
        insult: 'I knew it. A flipper.',
      },
    },
  ],
  questionChance: 0.25,
  tangents: [
    {
      id: 'dad-garage',
      line: 'You know I built that whole garage myself. 1994. Inspector said he never saw framing that square.',
      ticks: 3,
      scene: 'tools',
      indulge: 'Exactly. Nobody builds like that now. Anyway.',
      cut: 'Fine. I wont bore you.',
    },
  ],
  tangentChance: 0.2,
  moves: [
    { id: 'dad-other', when: 'pushed', chance: 0.35, patience: -1, lines: ['Got another guy coming at 4. He didnt ask for a discount.', "Guy named Dale is coming at 4 with cash. Dale never asks questions."] },
    { id: 'dad-wife', when: 'concede', chance: 0.25, priceBack: 0.5, mood: -1, lines: ['Hold on. {kin} says I went too low. Its {price} now.'] },
  ],
  bios: ['Retired. If the ad is up its available.', 'Dont ask if its available. Read the ad.', "I KNOW WHAT I GOT. Stop asking what I got."],
  scenes: ['tools', 'home', 'audioTech'],
  // Honest about condition, if not about the price. Garage dust.
  habits: { over: 0.1, under: 0.05, fake: 0, dirty: 0.5, cond: [1, 3, 4, 1] },
  face: {},
  lines: {
    open: [
      'Yes its available. {price} firm. I know what I got.',
      'Still here. {price}. No lowballers, I know what I got.',
      'Available. Price is {price}. Dont waste my time.',
      "Yes. {price}. If the ad is up its available. Thats how ads work.",
      "Available. {price}. I know what I got. Do you know what I got? I do.",
    ],
    bad: [
      '{offer}?? I got {offer} in gas just driving it home. No.',
      'Is this a joke. I said no lowballers. It says it right in the ad.',
      'My nephew warned me about people like you.',
      "{offer}. Ha. Good one. I read that to the dog and he left the room.",
    ],
    counter: [
      'Ok. For a serious buyer I could do {price}. Thats it.',
      '{kin} says I have to clear the garage so {price}. Final.',
      "Fine. {price}. But youre getting a steal.",
      "I talked it over with the {item}. We agreed on {price}.",
    ],
    neutral: ['Price is {price}. Its a good {item}.', 'I dont need to sell it. {price}.', 'Had three other people ask today. {price}.', "Its {price}. It was {price} this morning. It will be {price} at my funeral."],
    warm: [
      'Well thank you. Took care of it for years. Not many people notice.',
      'Finally somebody who gets it. They dont make them like this.',
      'Appreciate that. You seem alright.',
      "Huh. You might be the first normal person on this site.",
    ],
    deal: ['Ok deal. Cash only. Dont be late.', 'Deal. Bring exact change, I dont have any.', 'Sold. Its going to a good home I can tell.', "Deal. Meet in the driveway. Do not come to the door. Do not look at the lawn."],
    block: ["We are done here. Blocked.", 'Lose my number. Reported.', 'I would rather take it to the dump.', "Blocked. And I am telling the neighbors about you."],
    callback: ['Hang on hang on. {price}. Thats as low as I go.', 'Wait. {kin} is on me about the garage. {price} and its yours.', "Fine. FINE. {price}. I am not happy and I want that on record."],
    hot: ['Thats it. I TOLD you. Its in the ad in capital letters.', 'You people are all the same. Unbelievable.', "I typed NO LOWBALLERS with my own two fingers. Both of them."],
    soft: ['See, now youre talking my language. {price} for you.', 'Thats what I like to hear. I can work with that. {price}.', "Cash and no nonsense. Where were you ten years ago. {price}."],
    nudge: ['Still there? I got other people asking.', 'Hello? Yes or no.', "I can see the little dots. Type faster."],
  },
};
