// DRAFT — Joel edits. Agent-drafted character lines (project exception to the studio copy rule).
// Slots: {item} {price} {offer}. The typing-style filter runs after slot fill.
import type { LineBucket } from '../../sim/types.ts';

export const FIRM_DAD_LINES: Record<LineBucket, string[]> = {
  open: [
    'Yes its available. {price} firm. I know what I got.',
    'Still here. {price}. No lowballers, I know what I got.',
    'Available. Price is {price}. Dont waste my time.',
  ],
  bad: [
    '{offer}?? I got {offer} in gas just driving it home. No.',
    'Is this a joke. I said no lowballers. It says it right in the ad.',
    'My nephew warned me about people like you.',
  ],
  counter: [
    'Ok. For a serious buyer I could do {price}. Thats it.',
    'Wife says I have to clear the garage so {price}. Final.',
    'Fine. {price}. But you are getting a steal.',
  ],
  neutral: [
    'Price is {price}. Its a good {item}.',
    'I dont need to sell it. {price}.',
    'Had three other people ask today. {price}.',
  ],
  warm: [
    'Well thank you. Took care of it for years. Not many people notice.',
    'Finally somebody who gets it. They dont make them like this.',
    'Appreciate that. You seem alright.',
  ],
  deal: [
    'Ok deal. Cash only. Dont be late.',
    'Deal. Bring exact change, I dont have any.',
    'Sold. Its going to a good home I can tell.',
  ],
  block: [
    'We are done here. Blocked.',
    'Lose my number. Reported.',
    'I would rather take it to the dump.',
  ],
  callback: [
    'Hang on hang on. {price}. Thats as low as I go.',
    'Wait. Wife is on me about the garage. {price} and its yours.',
  ],
};
