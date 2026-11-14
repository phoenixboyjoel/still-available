// DRAFT — Joel edits. What the coach says in the tutorial. Agent-drafted (project exception to the studio copy rule).
// One idea per step. Each has to fit both of the coach's cards: CARD_LINES lines of CARD_CHARS, and SIDE_LINES of
// SIDE_CHARS. The validator checks it.
// What makes a step count as done, and what is lit up while it waits, is in src/screens/coach.ts, by the same id.

/** The practice week always runs on this seed. The validator checks its first feed has something a beginner can afford. */
export const TUTORIAL_SEED = 'PRACTICE-WEEK';

/** The room for words on the coach's card. */
export const CARD_CHARS = 27;
export const CARD_LINES = 5;
/** And on the narrow card it uses when the whole browser has to stay lit. */
export const SIDE_CHARS = 18;
export const SIDE_LINES = 7;

/** Said in place of the `feed` step when the first seller got away and you are sent back for another. */
export const TUTORIAL_RETRY = 'That one got away. It happens to everyone. Press MESSAGE on another.';

/** The name over the coach's card. */
export const COACH_NAME = 'COACH';

export const TUTORIAL: [id: string, text: string][] = [
  ['hello', 'New here? This is a practice week. Nothing in it is saved. I point, you click.'],
  ['rent', 'CASH is what you have. RENT is due Sunday night. Miss it and the run is over.'],
  ['clock', 'Time is money too. Every message, drive and repair moves this clock. Days end at 16:00.'],
  ['feed', 'This is the FEED: things for sale near you. Press MESSAGE on the one I lit up.'],
  ['reply', 'Pick a reply. FAIR is a sensible offer. Then mash any keys to type it, and press ENTER.'],
  ['gauges', 'That is them. Left bar is MOOD, right bar is PATIENCE. Every reply costs some patience.'],
  ['tactics', 'Order matters. FLATTER then FAIR lands softer. LOW can get you blocked for good.'],
  ['haggle', 'Keep at it until the price suits you, then ACCEPT. If they walk, there are others.'],
  ['slot', 'Agreed is not paid. Pick a time to meet. ASAP will do.'],
  ['map', 'Now the MAP. Press GO on your meetup, then MEET. Driving costs time, more the further it is.'],
  ['door', 'In person you see the truth. PAY if it matches the listing, or POINT IT OUT for money off.'],
  ['home', 'Yours now. On the MAP, click OLD TOWN: that is home, the only place to clean and fix.'],
  ['stock', 'Open STOCK and click the thing you just bought.'],
  ['fix', 'CLEAN IT and NEW PHOTOS cost time, but add value and bring buyers. Try one.'],
  ['price', 'Set a price with the arrows and press LIST IT. Near its worth, buyers write the same day.'],
  ['buyer', 'A buyer already! Open their chat, down here. Buyers start low, so make them come up.'],
  ['handover', 'Cash only moves in person. Pick a time, then MEET them on the MAP. Click the clock to wait.'],
  ['scam', 'Look: this one offers MORE than you asked. Nobody does that. Open the chat and REPORT.'],
  ['rep', 'REP brings buyers and better stock. CHARM, EYE and HUSTLE grow as you use them.'],
  ['bins', 'On Saturday the bins behind the mill are free stock. Mind the glass and the raccoon.'],
  ['payday', 'Pay rent on Sunday and the landlord hands you a relic. Dearer stock comes from week two.'],
  ['upgrades', 'UPGRADES are under STOCK. A longer day, better listings and a bigger feed pay best.'],
  ['bye', 'That is the loop: buy low, fix up, sell, make rent. Play on here, or call it done.'],
];
