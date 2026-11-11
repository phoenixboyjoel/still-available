// DRAFT — Joel edits. What the player types for each tactic.
// Slots: {item} {price} (their standing number) {offer} (your number) {issue} (what you can see wrong).
import type { Role, Tactic } from '../../sim/types.ts';

export const PLAYER_OPEN = ['Hi, is this still available?'];

/** Keyed by what the OTHER person is: against a seller you are buying. */
export const PLAYER_LINES: Record<Role, Partial<Record<Tactic, string[]>>> = {
  seller: {
    lowball: ['Would you take {offer}?', '{offer} cash and I can come today.', 'Best I can do is {offer}.'],
    fair: ['Could you do {offer}? Seems fair for a used {item}.', 'I can do {offer} for it.'],
    split: ['Meet in the middle at {offer}?', 'Split the difference, {offer}?'],
    firm: ['I am staying at {offer}. That is my number.', '{offer} is what I have. I can wait.'],
    flatter: ['Honestly that is a really clean {item}. You clearly looked after it.', 'Nice {item}. You do not see them in that shape anymore.'],
    flaw: ['I can see {issue}. Does the price reflect that?', 'Looking at the photos I can see {issue}. Any room on the price?'],
    sob: ['Money is tight this month, rent is due Sunday. Any chance you could help me out?', 'I am between things right now. Could you do a little better?'],
    stall: ['Let me think about it and get back to you.', 'Give me a bit, I need to check something.'],
    cashNow: ['I can be there in 20 minutes with cash. What is the best you can do?', 'Cash in hand, leaving now. Any room on the price?'],
    accept: ['Ok, {price} works. Where should I meet you?', '{price} it is. I will take it.'],
    walk: ['I think I will pass. Good luck with the sale.', 'Too rich for me. Thanks anyway.'],
    report: ['I am reporting this conversation.'],
  },
  buyer: {
    lowball: ['It is listed at {offer} and that is the price.', 'Asking {offer}. It is worth it.'],
    fair: ['I could come down to {offer}.', '{offer} and it is yours.'],
    split: ['Meet in the middle at {offer}?', 'Call it {offer}?'],
    firm: ['{offer}. I am not going lower.', 'Still {offer}. It will sell.'],
    flatter: ['You clearly know a good {item} when you see one.', 'Honestly you seem like the right person for it.'],
    sob: ['I need this to make rent Sunday. Can you come up a bit?', 'I am selling it because I have to. Help me out?'],
    stall: ['I have a couple of other people asking. Let me see.', 'Let me think on it.'],
    deliver: ['I could drop it off to you if we can agree on a price.', 'I will bring it to you. What can you do for that?'],
    accept: ['Ok, {price} works. When can you pick up?', '{price}. Deal.'],
    walk: ['I will hold out for a better offer. Thanks.', 'No thanks. Good luck.'],
    report: ['I am reporting this conversation.'],
  },
};

export const TACTIC_LABELS: Record<Role, Record<Tactic, string>> = {
  seller: {
    lowball: 'LOW', fair: 'FAIR', split: 'HALF', firm: 'HOLD', flatter: 'FLATTER', flaw: 'FLAW',
    sob: 'SOB STORY', stall: 'STALL', cashNow: 'CASH NOW', deliver: 'DELIVER', accept: 'ACCEPT', walk: 'WALK AWAY', report: 'REPORT',
  },
  buyer: {
    lowball: 'FULL', fair: 'DROP', split: 'HALF', firm: 'HOLD', flatter: 'FLATTER', flaw: 'FLAW',
    sob: 'SOB STORY', stall: 'STALL', cashNow: 'CASH NOW', deliver: 'DELIVER', accept: 'ACCEPT', walk: 'WALK AWAY', report: 'REPORT',
  },
};

export const TANGENT_REPLIES = {
  indulge: ['Go on, I have time.', 'No, tell me. I want to hear it.'],
  cut: ['Sorry, I am in a rush. About the price?', 'Ha, sure. So, the price?'],
};
