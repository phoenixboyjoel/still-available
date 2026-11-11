// DRAFT — Joel edits. The landlord's texts. Agent-drafted (project exception to the studio copy rule).
// Slots: {rent} (what is due Sunday) {short} (how far off you are right now).
// One text each morning, Monday first. `short` is sent while your cash is under the rent, `ok` once it is not.

export const LANDLORD_NAME = 'LANDLORD';

export const LANDLORD_TEXTS: { short: string; ok: string }[] = [
  { short: 'Rent is {rent}. Due Sunday night. Not Monday morning. Sunday night.', ok: 'Rent is {rent}, due Sunday night. Glad one of you plans ahead.' },
  { short: 'Just a reminder. {rent} by Sunday. I know you saw the first one.', ok: 'Saw a lot of boxes going up the stairs. Rent is still {rent}.' },
  { short: 'Halfway through the week. You are {short} short by my maths.', ok: 'Halfway. Whatever you are doing up there, keep doing it quietly.' },
  { short: 'Thursday. {short} to go. My nephew needs a place, just saying.', ok: 'Thursday. You look good for it. Do not spend it.' },
  { short: 'Friday. Still {short} short. I do not do extensions.', ok: 'Friday. {rent} on Sunday and we never have to talk.' },
  { short: 'Weekend. {short} short. I hear the bins behind the mill are full.', ok: 'Enjoy your Saturday. I will enjoy my Sunday.' },
  { short: 'Tonight. {rent}. You are {short} short and I am not a bank.', ok: 'Tonight. {rent}. I will be round at ten.' },
];

export const LANDLORD_NOTES = {
  paid: 'All there. Huh. Here, a tenant left this behind. Pick one.',
  paidLast: 'All there. You know what, I am selling the building. Keep the flat.',
  evicted: 'That is not {rent}. You have until morning to get your junk out.',
  noRelic: 'All there. See you next Sunday.',
} as const;
