// DRAFT — Joel edits. What people say in person. Agent-drafted (project exception to the studio copy rule).
// Slots: {item} {price} (the agreed price) {offer} (the new number on the table).
// Keyed by what the OTHER person is: a seller means you came to buy.

export const MEET_LINES = {
  seller: {
    arrive: ["There you are. It's right here, have a look.", 'You found the place. Here it is.'],
    raise: ["Thing is, I had another offer since we talked. It's {offer} now.", 'I looked it up again. I need {offer} for it.'],
    holdWin: ['Fine. {price}. A deal is a deal.', 'Alright, alright. {price}.'],
    holdLose: ["Then I'll sell it to the other guy.", 'No. Forget it.'],
    pointWin: ['Huh. I never noticed that. {offer}, then.', "Ok, that's fair. Call it {offer}."],
    pointLose: ["It's sold as is. {price} or leave it.", 'You saw the photos. {price}.'],
    paid: ['Pleasure. Enjoy it.', 'All yours. Take care.'],
    walked: ['Suit yourself.', 'You drove all this way for that?'],
    stayTalk: ["Anyway. That's the whole story. Good talking to you.", "Well, I've kept you long enough."],
    juicer: ["Tell you what. Since you stuck around: the {item}, {offer}, and it's yours.", 'I was going to list the {item}. {offer} to you, today only.'],
    juicerPaid: ['Good. It should go to someone who gets it.'],
    juicerPass: ['No? Your loss.'],
  },
  buyer: {
    arrive: ['Hi, here for the {item}.', 'This the {item}? Nice.'],
    cut: ['So, I only brought {offer}.', "Looking at it in person, I'm thinking {offer}."],
    holdWin: ['Ok ok. {price}. Had to try.', 'Fine, {price}.'],
    holdLose: ["Then no. I'm out.", 'Nah. Not for {price}.'],
    cash: ['Here you go, {price}.', '{price}, all there.'],
    funny: ['Here you go. {price}. Fresh from the bank.', "Brand new bills. {price}. Count it later, I'm double parked."],
    paid: ['Thanks. Take care.', 'Perfect. See you.'],
    refused: ["What? It's good money. Whatever.", 'Seriously? Fine.'],
    refusedFunny: ['Uh. I have to go.', 'Never mind then.'],
    sentAway: ['Wow. Ok.', 'I drove here for this?'],
  },
} as const;

/** How each seller who might ask you to stay puts it. */
export const STAY_OFFERS: Record<string, string[]> = {
  estateGrandma: ["There's more in the back room if you have time, dear. Stay for tea?", 'My husband kept everything. Would you like to see the rest?'],
  gearEvangelist: ['You have to hear the other system before you go. Got a few hours?', "I have a whole room of this. Want the tour? It's a long tour."],
  firmDad: ["Got more in the garage if you want to look. It'll take a while.", "I'm clearing the whole shed. You want to dig through it?"],
};

/** System lines for the scene. Not said by anyone. */
export const MEET_NOTES = {
  noShowAway: 'You wait half an hour. Nobody comes.',
  noShowHome: 'Half an hour past the time. They never showed.',
  funnyTell: 'Eye: the bills feel waxy and the serial numbers match.',
  funnyTaken: 'Later, at the bank: every bill was fake. You gave away the {item}.',
  funnyDodged: 'Those bills were fake. Good eye.',
  refusedReal: 'That was real money. They left a one-star review. Rep -1.',
  haul: "It won't fit in the trunk. You tie it down and drive it straight home.",
  stayNothing: 'Three hours of stories and nothing for sale. You did learn a lot.',
  missed: 'You never turned up. Rep -1.',
  leftAtHome: 'You left the {item} at home.',
} as const;
