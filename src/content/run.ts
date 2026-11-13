// The shape of a run: what you start with and what the landlord wants.
// Tuned with `npm run sim`. A careful first-timer makes week one about nine times in ten.

export const START_CASH = 150;

/**
 * Rent due each Sunday night, week by week. Paying the last one wins the run. A run was eight weeks
 * (300 to 5200) until 2026-11-11, when the critic timed a win at nine hours and 300 deals. Four weeks
 * of shorter days (shorter twice on 2026-11-12, the second time with the pawn shop), set by hand against `npm run sim -- full` so the bot that knows the game wins
 * about one run in three (docs/run-economy.md, "The short run").
 */
export const RENT = [160, 300, 780, 1575];

/**
 * The pawn shop takes anything you own, at home, at any hour, for this share of the least you think it
 * is worth. It is there so a Sunday that ends short with full shelves is a choice and not a wall.
 */
export const PAWN = { rate: 0.4 };
/** What a chat about a pawned thing is told. DRAFT - Joel edits. */
export const PAWNED_NOTE = 'You pawned it.';

/** Scam reports a day that earn a point of Rep. Past that, the account still goes but nobody thanks you. */
export const REPORT_REP_PER_DAY = 1;

/** Relics offered on payday. You take one. */
export const RELIC_OFFER = 3;
/** Relics you can hold. The desk has this many slots. */
export const RELIC_SLOTS = 9;
