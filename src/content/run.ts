// The shape of a run: what you start with and what the landlord wants.
// Starting values, tuned with `npm run sim` so a careful first-timer makes week one about half the time.

export const START_CASH = 150;

/** Rent due each Sunday night, week by week. Paying the last one wins the run. */
export const RENT = [400, 650, 1000, 1500, 2300, 3500, 5000, 8000];

/** Scam reports a day that earn a point of Rep. Past that, the account still goes but nobody thanks you. */
export const REPORT_REP_PER_DAY = 1;

/** Relics offered on payday. You take one. */
export const RELIC_OFFER = 3;
/** Relics you can hold. The desk has this many slots. */
export const RELIC_SLOTS = 9;
