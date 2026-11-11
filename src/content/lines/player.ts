// DRAFT — Joel edits. What the player types for each tactic. Slots: {item} {price} {offer}.
import type { Tactic } from '../../sim/types.ts';

export const PLAYER_OPEN = ['Hi, is this still available?'];

export const PLAYER_LINES: Record<Tactic, string[]> = {
  lowball: ['Would you take {offer}?', '{offer} cash and I can come today.', 'Best I can do is {offer}.'],
  fair: ['Could you do {offer}? Seems fair for a used {item}.', 'I can do {offer} for it.'],
  split: ['Meet in the middle at {offer}?', 'Split the difference, {offer}?'],
  flatter: ['Honestly that is a really clean {item}. You clearly looked after it.', 'Nice {item}. You do not see them in that shape anymore.'],
  cashNow: ['I can be there in 20 minutes with cash. What is the best you can do?', 'Cash in hand, leaving now. Any room on the price?'],
  accept: ['Ok, {price} works. Where should I meet you?', '{price} it is. I will take it.'],
  walk: ['I think I will pass. Good luck with the sale.', 'Too rich for me. Thanks anyway.'],
};

export const TACTIC_LABELS: Record<Tactic, string> = {
  lowball: 'LOWBALL',
  fair: 'FAIR OFFER',
  split: 'SPLIT IT',
  flatter: 'FLATTER',
  cashNow: 'CASH NOW',
  accept: 'ACCEPT',
  walk: 'WALK AWAY',
};
