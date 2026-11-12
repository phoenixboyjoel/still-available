// The shape of a run: what you start with and what the landlord wants.
// Tuned with `npm run sim`. A careful first-timer makes week one about three times in four.

export const START_CASH = 150;

/**
 * Rent due each Sunday night, week by week. Paying the last one wins the run. Week one was eased from
 * 400 at Joel's call; weeks two to five came from `npm run sim -- rent 0.87`; the last three were
 * pushed up by hand to keep a full run at about one win in three (2026-11-11, docs/run-economy.md).
 */
export const RENT = [300, 500, 750, 1050, 1450, 2100, 3500, 4800];

/** Scam reports a day that earn a point of Rep. Past that, the account still goes but nobody thanks you. */
export const REPORT_REP_PER_DAY = 1;

/** Relics offered on payday. You take one. */
export const RELIC_OFFER = 3;
/** Relics you can hold. The desk has this many slots. */
export const RELIC_SLOTS = 9;
