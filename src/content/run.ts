// The shape of a run: what you start with and what the landlord wants.
// Starting values, tuned with `npm run sim` so a careful first-timer makes week one about half the time.

export const START_CASH = 150;

/**
 * Rent due each Sunday night, week by week. Paying the last one wins the run. Week one is the first
 * build's number; the rest came from `npm run sim -- rent 0.87` on 2026-11-11 (docs/run-economy.md).
 */
export const RENT = [400, 500, 750, 1050, 1450, 2050, 3450, 4900];

/** Scam reports a day that earn a point of Rep. Past that, the account still goes but nobody thanks you. */
export const REPORT_REP_PER_DAY = 1;

/** Relics offered on payday. You take one. */
export const RELIC_OFFER = 3;
/** Relics you can hold. The desk has this many slots. */
export const RELIC_SLOTS = 9;
