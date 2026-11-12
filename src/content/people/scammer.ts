// DRAFT — Joel edits. Agent-drafted character lines (project exception to the studio copy rule).
// A buyer who offers MORE than the list price. Every line carries a tell. Reporting is the right play.
// "Zelpay" is an invented payment app name.
import type { ArchetypeDef } from '../../sim/types.ts';

export const scammer: ArchetypeDef = {
  id: 'scammer',
  label: 'Scammer',
  role: 'buyer',
  styles: ['plain'],
  patience: [5, 6],
  openPct: [1.2, 1.5],
  limitPct: [1.5, 1.5],
  startMood: [1, 1],
  startReal: [50, 50],
  replyWindow: 6,
  noShow: 0,
  doorHaggle: 0,
  reactions: {},
  hot: [{ id: 'hot-firm', tactic: 'firm', hint: 'Profile created this week. No photo. 0 listings.' }],
  soft: [{ id: 'soft-deliver', tactic: 'deliver', hint: 'Location: "Abroad on a mission". Friends: 3.' }],
  questions: [],
  questionChance: 0,
  tangents: [],
  tangentChance: 0,
  moves: [],
  bios: ['God fearing. Honest buyer. Currently abroad on a mission.', 'Buying for my cousin. Serious buyer kindly.', "Prince. Engineer. Doctor. Abroad. Kindly be patient."],
  scenes: [],
  scam: true,
  face: { blank: true },
  lines: {
    open: [
      'Hello dear seller. I will pay {price} for the {item} to hold it. My cousin will pick up. Kindly send your Zelpay.',
      'Good day. I offer {price}, more than asking, because I am abroad. I will send a check for extra and you refund the difference.',
      "Greetings of the day. I am a oil rig doctor at sea and will pay {price} for your {item} unseen. Kindly send bank details and mothers maiden name.",
    ],
    bad: ['Kindly do not delay. The mover is waiting.', 'I am a honest buyer. Why the hesitation dear.', "Do not be afraid dear. Many sellers trust me and are fine."],
    counter: ['I can add more, {price}. Just send me the 6 digit code you receive.', 'I will pay {price}. Kindly confirm your email for the payment.', "My secretary will send {price} by certified courier pigeon. Kindly share the code."],
    neutral: ['Kindly send the code so I can verify you are real.', 'My cousin is on the way. Send the Zelpay now.', 'I have sent payment. You must refund the extra first to release it.', "The payment is stuck in the internet. Send the fee and it will come unstuck."],
    warm: ['God bless you dear seller.', 'You are a trusted seller I can tell.', "You are like family to me now dear seller."],
    deal: ['Wonderful. I sent {price}. It is pending. Refund the extra to release it.', "Excellent. {price} is sent. You will see it after you pay the small unlocking fee."],
    block: ['You have lost a honest buyer.', "This is very unprofessional of you dear."],
    callback: ['Wait dear. I add more. {price}.', "Dear please. {price} and I include my blessing."],
    hot: ['Why are you being difficult. Kindly proceed.', "A real seller would not ask so many question."],
    soft: ['Yes yes. Only send the shipping agent fee first.', "Perfect. My shipping agent is called Gary and he only accept gift cards."],
    nudge: ['Kindly respond dear seller.', 'Hello? The mover is waiting.', "Kindly hurry. The ship leaves at dawn."],
  },
};
