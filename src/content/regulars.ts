// DRAFT — Joel edits. The cast: names, bios and tastes are agent-drafted (project exception to the studio copy rule).
//
// The regulars are the same people in every run. Each one is a personality type (their archetype:
// how they talk and haggle) plus things that are theirs alone: one move they hate, one they love,
// and the kinds of thing they sell or want. Learning those is the point, so they never change
// between runs. Add a person by adding a row; the validator checks it.

import type { Category, FaceHints, ReactTactic, TypingStyle } from '../sim/types.ts';

export interface RegularDef {
  id: string;
  /** As it shows on their page. First name and an initial; unique. */
  name: string;
  archetype: string;
  style: TypingStyle;
  zone: string;
  /** The reply that sets them off, and the one that wins them over. */
  hates: ReactTactic;
  loves: ReactTactic;
  /** A seller lists these; a buyer wants these and pays more for them. Empty means anything. */
  cats: Category[];
  bio: string;
}

type Row = [id: string, name: string, style: TypingStyle, zone: string, hates: ReactTactic, loves: ReactTactic, cats: Category[], bio: string];

const CAST: Record<string, Row[]> = {
  estateGrandma: [
    ['gran-barb', 'Barb H.', 'ellipses', 'edge', 'lowball', 'flatter', ['decor', 'furniture'], 'Downsizing. Everything was very loved.'],
    ['gran-lorraine', 'Lorraine P.', 'ellipses', 'lake', 'flaw', 'sob', ['media', 'collectible'], "Clearing Harold's den. He kept every receipt."],
    ['gran-dot', 'Dot M.', 'ellipses', 'heights', 'cashNow', 'stall', ['appliance', 'decor'], 'I type with one finger. Be patient.'],
    ['gran-pearl', 'Pearl W.', 'ellipses', 'river', 'stall', 'flatter', ['audio', 'media'], "My late husband's hi-fi. I prefer the radio."],
    ['gran-edna', 'Edna K.', 'plain', 'market', 'sob', 'firm', ['furniture', 'tool'], 'Forty years a bank teller. I can count.'],
    ['gran-mavis', 'Mavis T.', 'plain', 'mill', 'flatter', 'flaw', ['collectible', 'decor'], "Don't butter me up. I raised five boys."],
  ],
  firmDad: [
    ['dad-gary', 'Gary B.', 'caps', 'edge', 'lowball', 'cashNow', ['tool', 'appliance'], 'Retired. If the ad is up its available.'],
    ['dad-dale', 'Dale R.', 'caps', 'heights', 'flaw', 'flatter', ['tool', 'furniture'], 'I KNOW WHAT I GOT.'],
    ['dad-doug', 'Doug S.', 'plain', 'lake', 'stall', 'firm', ['audio', 'tech'], 'Coach. Little league. Twenty two seasons.'],
    ['dad-terry', 'Terry F.', 'caps', 'river', 'sob', 'cashNow', ['appliance', 'tool'], 'No holds. No trades. No nonsense.'],
    ['dad-wayne', 'Wayne C.', 'plain', 'mill', 'flatter', 'flaw', ['tool', 'tech'], 'Built my own deck. Ask me about it. Or dont.'],
    ['dad-randy', 'Randy L.', 'caps', 'market', 'cashNow', 'stall', ['furniture', 'decor'], 'Wife says the garage goes or I do.'],
  ],
  gearEvangelist: [
    ['gear-keith', 'Keith D.', 'plain', 'heights', 'cashNow', 'flaw', ['audio'], 'Two channels. No shortcuts.'],
    ['gear-lou', 'Lou G.', 'plain', 'river', 'lowball', 'flatter', ['audio', 'media'], "Thinning the collection. It's not getting thinner."],
    ['gear-pat', 'Pat W.', 'lower', 'lake', 'stall', 'firm', ['audio', 'tech'], 'Ask me about my turntable. Clear your day.'],
    ['gear-tina', 'Tina M.', 'plain', 'market', 'sob', 'flaw', ['tech', 'audio'], 'I solder for fun. I am fun.'],
    ['gear-russ', 'Russ K.', 'lower', 'mill', 'flatter', 'cashNow', ['media', 'audio'], 'Vinyl only. Do not say the word streaming.'],
    ['gear-marv', 'Marv H.', 'plain', 'edge', 'firm', 'split', ['audio', 'collectible'], 'Sixty years of hi-fi and one good ear left.'],
  ],
  resellerShark: [
    ['shark-jo', 'Jo D.', 'lower', 'market', 'sob', 'firm', ['collectible', 'media'], 'buy sell trade. comps are comps.'],
    ['shark-deb', 'Deb C.', 'lower', 'heights', 'flatter', 'flaw', ['tech', 'collectible'], 'full time. dont ask my bottom dollar.'],
    ['shark-vic', 'Vic T.', 'lower', 'lake', 'stall', 'cashNow', ['audio', 'tech'], 'no holds. no stories. no refunds.'],
    ['shark-ray', 'Ray P.', 'lower', 'mill', 'lowball', 'firm', ['tool', 'appliance'], 'i price to sold listings. look it up.'],
    ['shark-kim', 'Kim S.', 'lower', 'river', 'sob', 'split', ['decor', 'furniture'], 'estate sales at dawn. you snooze you lose.'],
    ['shark-ned', 'Ned B.', 'lower', 'edge', 'flatter', 'flaw', ['media', 'collectible'], 'graded, bagged, boarded. mostly.'],
  ],
  ghoster: [
    ['ghost-sam', 'Sam R.', 'lower', 'river', 'stall', 'deliver', ['tech', 'media'], 'no car rn'],
    ['ghost-alex', 'Alex T.', 'plain', 'market', 'firm', 'fair', ['decor', 'furniture'], '.'],
    ['ghost-jess', 'Jess K.', 'lower', 'heights', 'sob', 'split', ['audio', 'tech'], 'new phone who dis'],
    ['ghost-max', 'Max W.', 'lower', 'lake', 'flatter', 'deliver', ['media', 'collectible'], 'sorry just seeing this'],
    ['ghost-kai', 'Kai L.', 'plain', 'mill', 'stall', 'fair', ['tool', 'appliance'], 'will reply later (will not)'],
    ['ghost-noor', 'Noor B.', 'lower', 'edge', 'firm', 'deliver', ['furniture', 'decor'], 'between phones'],
  ],
  lowballer: [
    ['low-chad', 'Chad P.', 'lower', 'mill', 'flatter', 'firm', ['tool', 'tech'], 'cash buyer. dont be offended by offers.'],
    ['low-brett', 'Brett M.', 'lower', 'market', 'sob', 'stall', ['audio', 'tech'], 'i buy everything. make me a deal.'],
    ['low-tony', 'Tony G.', 'plain', 'lake', 'flatter', 'firm', ['appliance', 'furniture'], 'everything is negotiable. especially your price.'],
    ['low-rick', 'Rick D.', 'lower', 'edge', 'stall', 'split', ['collectible', 'media'], 'i know a guy who has two of those'],
    ['low-cody', 'Cody H.', 'lower', 'river', 'sob', 'firm', ['tech', 'media'], 'will trade for a kayak'],
    ['low-walt', 'Walt S.', 'plain', 'heights', 'firm', 'fair', ['tool', 'appliance'], 'pensioner. fixed income. fixed offers.'],
  ],
  freebieSeeker: [
    ['free-sheila', 'Sheila C.', 'excited', 'river', 'firm', 'deliver', ['furniture', 'appliance'], 'Just a mama doing her best!!'],
    ['free-brenda', 'Brenda L.', 'excited', 'market', 'sob', 'flatter', ['decor', 'media'], 'Blessed. Looking for deals. Can you deliver?'],
    ['free-carol', 'Carol F.', 'plain', 'heights', 'stall', 'deliver', ['appliance', 'decor'], 'Live laugh love a bargain!!'],
    ['free-trish', 'Trish B.', 'excited', 'mill', 'firm', 'sob', ['furniture', 'tech'], 'Single mom of four. Five if you count Greg.'],
    ['free-joy', 'Joy P.', 'plain', 'lake', 'flatter', 'split', ['media', 'collectible'], 'It is for the church. Everything is for the church.'],
    ['free-dawn', 'Dawn R.', 'excited', 'edge', 'sob', 'flatter', ['decor', 'furniture'], 'ISO free or cheap ANYTHING!!'],
  ],
  // The same six accounts keep coming back under the same names. Spotting one on sight is the reward.
  scammer: [
    ['scam-prince', 'Prince A.', 'plain', 'edge', 'firm', 'deliver', [], 'Prince. Engineer. Doctor. Abroad. Kindly be patient.'],
    ['scam-mercy', 'Dr Mercy', 'plain', 'lake', 'firm', 'deliver', [], 'God fearing. Honest buyer. Currently abroad on a mission.'],
    ['scam-lee', 'Capt Lee', 'plain', 'river', 'firm', 'deliver', [], 'Captain of a ship. The ship is at sea.'],
    ['scam-rose', 'Agent Rose', 'plain', 'market', 'firm', 'deliver', [], 'Agent of shipping. Shipping agent.'],
    ['scam-hope', 'Sgt Hope', 'plain', 'mill', 'firm', 'deliver', [], 'Deployed overseas. Wire only kindly.'],
    ['scam-cousin', 'Mr Kindly', 'plain', 'heights', 'firm', 'deliver', [], 'Buying for my cousin. Serious buyer kindly.'],
  ],
};

export const REGULARS: Record<string, RegularDef> = {};
for (const [archetype, rows] of Object.entries(CAST)) {
  for (const [id, name, style, zone, hates, loves, cats, bio] of rows) REGULARS[id] = { id, name, archetype, style, zone, hates, loves, cats, bio };
}

/** Cast members whose portrait should never roll a moustache or a beard. */
const SHAVEN = new Set(['gear-tina', 'shark-jo', 'shark-deb', 'shark-kim', 'ghost-jess', 'ghost-noor']);
/** Anything about a cast member's portrait that their type does not already say. */
export const regularLook = (id: string | undefined): FaceHints => (id && SHAVEN.has(id) ? { shaven: true } : {});

/** A regular's face never changes: the portrait generator is seeded from where they sit in the cast. */
export const regularFace = (id: string): number => (Object.keys(REGULARS).indexOf(id) + 1) * 7919 + 13;

/** What shows on a profile page for someone who hates, or loves, a kind of reply. A clue, not a label. */
export const HATE_HINTS: Partial<Record<ReactTactic, string>> = {
  lowball: 'Pinned post: "Insulting offers get blocked."',
  flaw: 'Review they left: "Picked it apart to get a discount. Rude."',
  sob: 'Post: "Everybody has a story. Mine is: no."',
  stall: 'Post: "Go quiet on me and it goes to the next person."',
  flatter: 'Post: "A compliment means a bad number is coming."',
  cashNow: 'Bio: "In a hurry? Wrong person."',
  firm: 'Review they left: "Would not budge. Like talking to a wall."',
};
export const LOVE_HINTS: Partial<Record<ReactTactic, string>> = {
  flatter: 'Album: 40 photos of things they have looked after.',
  flaw: 'Post: "I respect anyone who actually looks before they buy."',
  sob: 'Shared: "If you see someone struggling, be the helper."',
  cashNow: 'Every post ends "CASH. TODAY."',
  firm: 'Post: "Pick a number and stand on it. I respect that."',
  stall: 'Post: "I hate silence. I always think someone else got it."',
  split: 'Post: "Meet me halfway and we are friends for life."',
  deliver: 'Bio: "No car right now."',
  fair: 'Review they left: "Fair price, no games. Five stars."',
};
