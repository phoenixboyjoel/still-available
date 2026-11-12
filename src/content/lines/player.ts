// DRAFT — Joel edits. What the player types for each tactic.
// Slots: {item} {price} (their standing number) {offer} (your number) {issue} (what you can see wrong).
import type { Role, Tactic } from '../../sim/types.ts';

export const PLAYER_OPEN = ['Hi, is this still available?'];

/** Keyed by what the OTHER person is: against a seller you are buying. */
export const PLAYER_LINES: Record<Role, Partial<Record<Tactic, string[]>>> = {
  seller: {
    lowball: ['Would you take {offer}?', '{offer} cash and I can come today.', 'Best I can do is {offer}.', "I've got {offer} and a dream."],
    fair: ['Could you do {offer}? Seems fair for a used one.', 'I can do {offer} for it.'],
    split: ['Meet in the middle at {offer}?', 'Split the difference, {offer}?'],
    firm: ["I'm staying at {offer}. That's my number.", '{offer} is what I have. I can wait.'],
    flatter: ["That's a really clean {item}. You've obviously looked after it.", "Nice {item} by the way. You don't see them this clean."],
    flaw: ['I can see {issue} in the photos. Any room on the price?', 'Noticed {issue}. Would you knock a bit off for that?'],
    sob: ['Money is tight this month, rent is due Sunday. Any chance you could help me out?', "I'm between jobs right now. Any chance you could do a bit better?", "My landlord texts me every morning. Every. Morning. Help me out?"],
    stall: ['Let me think about it and get back to you.', 'Give me a bit, I need to check something.', "Hang on, my other phone is ringing. I don't have another phone."],
    cashNow: ["I can be there in 20 minutes with cash. What's the best you can do?", 'Cash in hand, leaving now. Any room on the price?', "I have cash and a car with the engine running. Best price?"],
    accept: ['Ok, {price} works. Where do I meet you?', "{price} it is. I'll take it."],
    walk: ["I think I'll pass. Good luck with the sale.", 'Too rich for me. Thanks anyway.', "I'm going to go and stare at my wallet instead."],
    report: ["Reporting this account."],
  },
  buyer: {
    lowball: ["It's listed at {offer} and that's the price.", "Asking {offer}. It's worth it."],
    fair: ['I could come down to {offer}.', "{offer} and it's yours."],
    split: ['Meet in the middle at {offer}?', 'Call it {offer}?'],
    firm: ["{offer}. I'm not going lower.", "Still {offer}. It'll sell.", "{offer}. The price has feelings and you're hurting them."],
    flatter: ['You obviously know your stuff.', "I'd rather it went to someone like you, to be honest."],
    sob: ['I need this to make rent Sunday. Can you come up a bit?', "I'm selling it because I have to. Help me out?", "Rent's due Sunday and my landlord knows where I live. He owns it."],
    stall: ['I have a couple of other people asking. Let me see.', 'Let me think on it.', "Three people are asking. One of them is nice."],
    deliver: ['I could drop it round if we can agree a price.', "I'll bring it to you. What can you do for that?"],
    accept: ['Ok, {price} works. When can you pick up?', '{price}. Deal.'],
    walk: ["I'll hold out for more. Thanks though.", 'No thanks. Good luck.', "No thanks. Me and the {item} will be fine."],
    report: ["Reporting this account."],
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
  indulge: ['Go on, I have time.', 'No, tell me. I want to hear it.', "Go on then. I've got nowhere to be. (You have places to be.)"],
  cut: ["Sorry, I'm in a rush. About the price?", 'Ha, sure. So, the price?', "Love that for you. The price though?"],
};
