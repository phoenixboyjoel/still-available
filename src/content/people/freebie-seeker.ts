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
  replyWindow: 6,
  noShow: 0.15,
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
    { id: 'hot-firm', tactic: 'firm', hint: 'Review she left: "RUDE. Wouldn\'t even consider helping a neighbor. 1 star."' },
    { id: 'hot-sob', tactic: 'sob', hint: 'Post: "Don\'t tell ME about hard times."' },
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
      line: "It's for my sister's kids' church fundraiser and also my car is in the shop and also it's my birthday!",
      ticks: 1,
      indulge: 'Thank you for understanding!! Not everyone on here has a heart.',
      cut: 'Wow. Ok.',
    },
  ],
  tangentChance: 0.3,
  moves: [
    { id: 'free-deliver', when: 'any', chance: 0.5, lines: ["Can you deliver? I'm only 40 minutes away!", "And you'd drop it off right?", "Can you deliver? And maybe carry it up? Third floor!"] },
    { id: 'free-review', when: 'pushed', chance: 0.3, mood: -1, lines: ['I leave reviews you know.', "I have 4,000 followers in the mom group. Just so you know."] },
  ],
  bios: ['Just a mama doing her best!! ISO free or cheap anything.', 'Blessed. Looking for deals. Can you deliver?', "Live laugh love a bargain!!"],
  scenes: [],
  face: { bun: true },
  lines: {
    open: ["Hi! Is the {item} free? I saw it's been listed a while!", 'Would you do {price}? And can you deliver?', 'Is this still available and is it free!', "Hi! Is the {item} still free? I know it never said free!"],
    bad: ['{offer}?! For a USED {item}?', "Wow. Some people. It's for a CHILD.", "I could get that at a garage sale for a QUARTER."],
    counter: ["Fine I can do {price} but that's my grocery money.", 'Ok {price}. But only if you bring it to me.', "I found {price} in the car. That's ALL the car money."],
    neutral: ['I really can only do {price}.', "It's been listed for days. {price}.", "My budget is {price} and a positive attitude."],
    warm: ['Aww thank you!!', "You're so sweet!", "Aww! Sending you a virtual casserole!"],
    deal: ['Yay!! Thank you! God bless!', "Thank you so much!! I'll tell everyone how nice you are!", "YAY! You just made a whole family happy! Can you deliver?"],
    block: ['Reported for being rude. Blocked.', 'I hope you have the day you deserve.', "Unfollowed. Blocked. Prayed for."],
    callback: ["Wait! {price}! Final offer and I'll leave a nice review!", "Wait! {price} and I'll name the hamster after you!"],
    hot: ["EXCUSE me? I'm leaving a review.", "I've never been spoken to like this on here.", "I am SHAKING. Do you talk to your mother like this?"],
    soft: ["You're an ANGEL. {price} and five stars!", 'Oh my gosh yes! {price}! Thank you!!', "You are a SAINT. {price} and I'm telling the whole group chat!"],
    nudge: ['Hello?? I really need this!', 'Are you there? Please!', "Hello?? My kids keep asking about the {item}!"],
  },
};
