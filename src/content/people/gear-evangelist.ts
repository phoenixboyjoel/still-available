// DRAFT — Joel edits. Agent-drafted character lines (project exception to the studio copy rule).
// Album and artist names below are invented placeholders. TODO(joel): swap in real deep cuts if wanted.
import type { ArchetypeDef } from '../../sim/types.ts';

export const gearEvangelist: ArchetypeDef = {
  id: 'gearEvangelist',
  label: 'Gear Evangelist',
  role: 'seller',
  styles: ['plain', 'lower'],
  patience: [7, 9],
  openPct: [0.95, 1.2],
  limitPct: [0.6, 0.75],
  startMood: [0, 1],
  startReal: [25, 40],
  reactions: {
    lowball: { mood: -1, patience: -2, real: -12, concede: 0.05 },
    fair: { mood: 0, patience: -1, real: 0, concede: 0.2 },
    flatter: { mood: 1, patience: 0, real: 6, concede: 0 },
    flaw: { mood: 0, patience: -1, real: 8, concede: 0.25 },
    cashNow: { mood: 0, patience: -1, real: -3, concede: 0.15 },
    sob: { mood: 0, patience: -1, real: -5, concede: 0.05 },
  },
  hot: [
    { id: 'hot-cash', tactic: 'cashNow', hint: 'Bio: "If you are in a hurry, this is not the listing for you."' },
    { id: 'hot-lowball', tactic: 'lowball', hint: 'Post: "Had a guy offer me half. HALF. For a matched pair."' },
  ],
  soft: [
    { id: 'soft-flaw', tactic: 'flaw', hint: 'Post: "I respect anyone who actually inspects the gear before buying."' },
    { id: 'soft-flatter', tactic: 'flatter', hint: 'Album: "The listening room" (112 photos, all of the same shelf).' },
  ],
  questions: [
    {
      id: 'gear-test-album',
      scene: 'audioTech',
      ask: 'Ok real question. If you come by, what are we putting on to test the {item}?',
      answers: [
        { text: 'A classic rock LP', rarity: 'common' },
        { text: 'A live jazz trio', rarity: 'uncommon' },
        { text: 'Solo upright bass', rarity: 'rare' },
        { text: 'A mono test pressing', rarity: 'superRare' },
        { text: 'Whatever is on my phone', rarity: 'wrong' },
        { text: 'It all sounds the same', rarity: 'insult' },
      ],
      replies: {
        good: 'Solid. Safe, but solid. You have ears.',
        great: 'Oh. OH. Ok you are one of us. I have that. I have TWO of that.',
        wrong: 'A phone. Through these. I need a minute.',
        insult: 'I am going to pretend I did not read that.',
      },
    },
    {
      id: 'gear-cables',
      scene: 'audioTech',
      ask: 'Quick one. What matters most in a setup?',
      answers: [
        { text: 'The speakers', rarity: 'common' },
        { text: 'The room itself', rarity: 'uncommon' },
        { text: 'Speaker placement', rarity: 'rare' },
        { text: 'The source recording', rarity: 'superRare' },
        { text: 'Gold cables', rarity: 'wrong' },
        { text: 'A big subwoofer', rarity: 'insult' },
      ],
      replies: {
        good: 'Correct. Most people never get that far.',
        great: 'Yes. YES. Nobody says that. I have been saying that for twenty years.',
        wrong: 'That is what the guy at the store wants you to think.',
        insult: 'Please do not put a subwoofer near these.',
      },
    },
    {
      id: 'gear-vinyl',
      scene: 'audioTech',
      ask: 'Last thing. How do you store your records?',
      answers: [
        { text: 'Upright on a shelf', rarity: 'common' },
        { text: 'Upright, inner sleeves', rarity: 'uncommon' },
        { text: 'Outer sleeves, by label', rarity: 'rare' },
        { text: 'In a stack on the floor', rarity: 'wrong' },
        { text: 'I just stream', rarity: 'insult' },
      ],
      replies: {
        good: 'Good. Upright. Thank you.',
        great: 'By label. I could cry.',
        wrong: 'A STACK. They warp. They WARP.',
        insult: 'Then why are we talking.',
      },
    },
  ],
  questionChance: 0.7,
  tangents: [
    {
      id: 'gear-three-hours',
      line: 'Since you asked about the {item}, you need the whole history. So in 1978 the engineers split into two camps...',
      ticks: 12,
      scene: 'audioTech',
      indulge: '...and THAT is why the crossover matters. Anyway. You listened. Nobody listens.',
      cut: 'Right. Sure. Busy. Everyone is busy.',
    },
    {
      id: 'gear-cable-theory',
      line: 'Can I tell you my theory about cables. It will take a second. It will not take a second.',
      ticks: 6,
      scene: 'audioTech',
      indulge: 'So you see it is really about the connectors. Thank you for letting me finish.',
      cut: 'No no, that is fine. It is only my life is work.',
    },
  ],
  tangentChance: 0.45,
  moves: [
    { id: 'gear-second-thoughts', when: 'concede', chance: 0.2, priceBack: 0.6, lines: ['Actually now I am wondering if I should keep it. {price}. I am attached.'] },
    { id: 'gear-pop-quiz', when: 'pushed', chance: 0.3, real: -5, lines: ['You keep talking price and you have not asked one thing about the gear.'] },
  ],
  bios: ['Two channels. No shortcuts. Ask me anything, I mean it.', 'Thinning the collection. It is not getting thinner.'],
  scenes: ['audioTech'],
  // Looked after, described exactly, priced like it.
  habits: { over: 0.05, under: 0, fake: 0, dirty: 0.05, cond: [0, 1, 4, 3] },
  face: { headphones: true },
  lines: {
    open: [
      'It is available! {price}. Before we talk price, do you know what you are looking at?',
      'Yes still here. {price}. I should say up front I only sell to people who will use it.',
    ],
    bad: ['{offer}. For this. I am not angry, I am just going to need you to look at the ad again.', 'That number tells me you have not heard one.'],
    counter: ['For someone who would actually use it, {price}.', 'I could see {price}. It is a lot of {item} for {price}.'],
    neutral: ['It is {price}. The price is the price. The gear is the gear.', 'I am in no rush. {price}.'],
    warm: ['Thank you. I rebuilt it myself. Took a winter.', 'You noticed. Most people just ask if it is loud.'],
    deal: ['Deal. Bring a record. We are testing it before you leave, that is not optional.', 'Sold. I feel good about this. Give me an hour when you get here.'],
    block: ['No. It is not for you. Blocking.', 'I would rather it sit in my hallway forever.'],
    callback: ['Wait. You were listening. {price} and I will throw in the cables.'],
    hot: ['And there it is. I KNEW it.', 'This is exactly the kind of buyer I wrote the ad to avoid.'],
    soft: ['Ok I like you. {price}. Do not tell the forum.', 'See, that is a real question. {price} for you.'],
  },
};
