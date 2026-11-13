// DRAFT — Joel edits. What the coach says in the tutorial. Agent-drafted (project exception to the studio copy rule).
// One idea per step. Each has to fit the notice panel: seven lines of 17. The validator checks it.
// What makes a step count as done is in src/screens/coach.ts, by the same id.

/** The practice week always runs on this seed. The validator checks its first feed has something a beginner can afford. */
export const TUTORIAL_SEED = 'PRACTICE-WEEK';

export const TUTORIAL: [id: string, text: string][] = [
  ['hello', 'Welcome. This is a practice week. Nothing here is saved, so poke at everything.'],
  ['rent', 'CASH is what you have. RENT is what you owe by Sunday night. Miss it and the run ends.'],
  ['clock', 'Time is money too. Every message, drive and repair moves the clock. Days end at 16:00.'],
  ['feed', 'This is the FEED: things for sale near you. Click MESSAGE on the one in the yellow box.'],
  ['reply', 'Pick a reply. FAIR is a sensible offer. Mash any keys to type it, then press ENTER.'],
  ['gauges', 'Left bar: MOOD. Right bar: PATIENCE. Insults drain mood. Every reply drains patience.'],
  ['tactics', 'Hover a reply to read it. FLATTER then FAIR lands softer. LOW can get you blocked.'],
  ['haggle', 'Keep going until the price suits you, then ACCEPT. If they walk, message someone else.'],
  ['slot', 'Agreed is not paid. Now pick when to meet. ASAP is fine.'],
  ['map', 'Open the MAP and press GO on your meetup. Driving costs time, more the further it is.'],
  ['door', 'In person you see the truth. PAY if it matches the listing, or POINT IT OUT for money off.'],
  ['home', 'Yours now. Open the MAP and drive HOME. You can only clean and fix things there.'],
  ['stock', 'Open STOCK, down at the bottom, and click the thing you just bought.'],
  ['fix', 'CLEAN IT and NEW PHOTOS take time but add value and bring buyers. Try one.'],
  ['price', 'Set a price with the arrows and LIST IT. Near its worth, buyers write the same day.'],
  ['buyer', 'A buyer wrote in! Click their tab at the bottom. Buyers start low: HOLD, then ACCEPT.'],
  ['handover', 'A buyer comes to you, or you DELIVER. Either way, cash only moves at the meetup.'],
  ['scam', 'Anyone offering MORE than you asked is a scammer. REPORT them. It earns you REP.'],
  ['rep', 'REP brings buyers and better stock. CHARM, EYE and HUSTLE grow as you use them.'],
  ['bins', 'On Saturday the bins behind the mill are free stock. Mind the glass and the raccoon.'],
  ['payday', 'Pay rent on Sunday and the landlord hands you a relic. Dearer stock comes from week two.'],
  ['upgrades', 'UPGRADES are under STOCK. A longer day, better listings and a bigger feed pay best.'],
  ['bye', 'That is the loop: buy low, fix up, sell, make rent. Play on here, or press DONE.'],
];
