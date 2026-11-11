// DRAFT — Joel edits. Agent-drafted character lines (project exception to the studio copy rule).
// A buyer: {price} is what they are offering, {offer} is what the player asked for.
import type { ArchetypeDef } from '../../sim/types.ts';

export const freebieSeeker: ArchetypeDef = {
  id: 'freebieSeeker',
  label: 'Freebie Seeker',
  role: 'buyer',
  styles: ['excited', 'plain'],
  patience: [4, 6],
  openPct: [0, 0.1],
  limitPct: [0.2, 0.4],
  startMood: [0, 1],
  startReal: [45, 55],
  replyWindow: 8,
  noShow: 0.25,
  doorHaggle: 0.4,
  reactions: {
    lowball: { mood: -2, patience: -1, real: -10, concede: 0.05 },
    fair: { mood: -1, patience: -1, real: -4, concede: 0.25 },
    firm: { mood: -2, patience: -1, real: -8, concede: 0.1 },
    flatter: { mood: 1, patience: -1, real: 2, concede: 0.1 },
    sob: { mood: -1, patience: -1, real: -6, concede: 0 },
    deliver: { mood: 2, patience: 0, real: 10, concede: 0.8 },
  },
  hot: [
    { id: 'hot-firm', tactic: 'firm', hint: 'Review she left: "RUDE. Would not even consider helping a neighbor. 1 star."' },
    { id: 'hot-sob', tactic: 'sob', hint: 'Post: "Dont tell ME about hard times."' },
  ],
  soft: [
    { id: 'soft-deliver', tactic: 'deliver', hint: 'Every comment she leaves ends with "can you deliver?"' },
    { id: 'soft-flatter', tactic: 'flatter', hint: 'Bio: "Just a mama doing her best!!"' },
  ],
  questions: [],
  questionChance: 0,
  tangents: [
    {
      id: 'free-story',
      line: 'Its for my sisters kids church fundraiser and also my car is in the shop and also it is my birthday!',
      ticks: 2,
      indulge: 'Thank you for understanding!! Not everyone on here has a heart.',
      cut: 'Wow. Ok.',
    },
  ],
  tangentChance: 0.3,
  moves: [
    { id: 'free-deliver', when: 'any', chance: 0.5, lines: ['Can you deliver? I am only 40 minutes away!', 'And you would drop it off right?'] },
    { id: 'free-review', when: 'pushed', chance: 0.3, mood: -1, lines: ['I leave reviews you know.'] },
  ],
  bios: ['Just a mama doing her best!! ISO free or cheap anything.', 'Blessed. Looking for deals. Can you deliver?'],
  scenes: [],
  face: { bun: true },
  lines: {
    open: ['Hi! Is the {item} free? I saw it has been listed a while!', 'Would you do {price}? And can you deliver?', 'Is this still available and is it free!'],
    bad: ['{offer}?! For a USED {item}?', 'Wow. Some people. It is for a CHILD.'],
    counter: ['Fine I can do {price} but that is my grocery money.', 'Ok {price}. But only if you bring it to me.'],
    neutral: ['I really can only do {price}.', 'It has been listed for days. {price}.'],
    warm: ['Aww thank you!!', 'You are so sweet!'],
    deal: ['Yay!! Thank you! God bless!', 'Thank you so much!! I will tell everyone how nice you are!'],
    block: ['Reported for being rude. Blocked.', 'I hope you have the day you deserve.'],
    callback: ['Wait! {price}! Final offer and I will leave a nice review!'],
    hot: ['EXCUSE me? I am leaving a review.', 'I have never been spoken to like this on here.'],
    soft: ['You are an ANGEL. {price} and five stars!', 'Oh my gosh yes! {price}! Thank you!!'],
    nudge: ['Hello?? I really need this!', 'Are you there? Please!'],
  },
};
