// DRAFT — Joel edits. The landlord's texts. Agent-drafted (project exception to the studio copy rule).
// Slots: {rent} (what is due Sunday) {short} (how far off you are right now).
// One text each morning, Monday first. `short` is sent while your cash is under the rent, `ok` once it is not.

export const LANDLORD_NAME = 'LANDLORD';

export const LANDLORD_TEXTS: { short: string; ok: string }[] = [
  { short: 'Rent is {rent}. Due Sunday night. Not Monday morning. Sunday night.', ok: "Rent is {rent}, due Sunday night. Look at you, with money." },
  { short: 'Just a reminder. {rent} by Sunday. I know you saw the first one.', ok: "Saw a lot of boxes going up the stairs. I don't want to know. Still {rent}." },
  { short: "Halfway through the week. You're {short} short. I did the maths twice.", ok: "Halfway. Whatever you're doing up there, keep doing it quietly." },
  { short: "Thursday. {short} to go. My nephew needs a place and he has a job.", ok: "Thursday. You look good for it. Don't buy a boat." },
  { short: "Friday. Still {short} short. I don't do extensions. I barely do hot water.", ok: 'Friday. {rent} on Sunday and we never have to talk.' },
  { short: 'Weekend. {short} short. I hear the bins behind the mill are full.', ok: "Enjoy your Saturday. I'll enjoy my Sunday." },
  { short: "Tonight. {rent}. You're {short} short and I'm not a bank. Banks have chairs.", ok: "Tonight. {rent}. I'll be round at ten. Have it flat, I hate folded money." },
];

export const LANDLORD_NOTES = {
  paid: 'All there. Huh. Here, a tenant left this behind. Pick one.',
  paidLast: "All there. You know what, I'm selling the building. Keep the flat.",
  evicted: "That's not {rent}. You have until morning to get your junk out.",
  noRelic: 'All there. See you next Sunday.',
} as const;
