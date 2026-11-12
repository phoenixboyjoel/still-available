import type { Category, ItemDef, SceneId, Size, Tier } from '../sim/types.ts';

// Blurbs are DRAFT — Joel edits. Values are starting numbers for the bot to tune.
// `value` is what a genuine, clean one in good condition resells for.

const SCENE_OF: Record<Category, SceneId> = {
  audio: 'audioTech', tech: 'audioTech',
  furniture: 'home', decor: 'home',
  media: 'vintage', collectible: 'vintage',
  tool: 'tools', appliance: 'tools',
};

type Row = [id: string, name: string, value: number, size: Size, blurbs: string[], fakeable?: boolean];

const ROWS: Record<Category, Row[]> = {
  audio: [
    ['speakers', 'speakers', 180, 'L', ['Pair of floor speakers. LOUD. Wife says they go.', 'Tower speakers, work great, foam is original.', "Speakers. Neighbors hate them. That's the review."]],
    ['turntable', 'turntable', 140, 'M', ['Belt drive turntable. Needs a belt.', 'Record player, spins, dust cover has a crack.', "Turntable. Spins both ways if you believe in it."]],
    ['receiver', 'receiver', 120, 'M', ['Silver face receiver. All lights work but one.', 'Heavy old receiver. Left channel is shy.', "Receiver. Weighs more than my regrets. Works."]],
    ['headphones', 'headphones', 60, 'S', ['Studio headphones. Pads are a bit flat.', 'Good cans. Cable is the long curly kind.', "Headphones. One ear is louder. Tilt your head."], true],
    ['boombox', 'boombox', 75, 'M', ['Big boombox. Both tape decks. Takes 8 D cells.', 'Radio works. Tape side eats tapes sometimes.', "Boombox. Comes with a tape stuck in it. Enjoy."]],
  ],
  tech: [
    ['tv', 'tube tv', 90, 'L', ['Old tube TV. Gamers want these apparently.', 'Works. Weighs as much as a person.', "Tube TV. Makes that noise only kids can hear."]],
    ['console', 'game console', 110, 'S', ['Old console from the kids room. One controller.', "Console, powers on, didn't test further.", "Console. Smells like 1998 and pizza rolls."], true],
    ['laptop', 'laptop', 160, 'S', ['Laptop. Battery lasts about a meeting.', 'Work laptop, wiped. Sticker residue on lid.', "Laptop. Fan sounds like a small aircraft."]],
    ['monitor', 'monitor', 70, 'M', ['Flat monitor with stand. No cable.', 'Second monitor. One corner is a bit warm.', "Monitor. One dead pixel. I named him Greg."]],
    ['synth', 'synth', 150, 'M', ['Keyboard synth from my band days. Most keys work.', 'Synth with stand. Sounds like the 80s.', "Synth. Has a demo song. You will hear it a lot."]],
  ],
  furniture: [
    ['chair', 'office chair', 110, 'M', ['Executive chair from my old office. Real leather I think.', 'Office chair. Goes up and down. Mostly up.', "Chair. Squeaks when you lie. Good for meetings."]],
    ['bookshelf', 'bookshelf', 70, 'L', ['Tall bookshelf. Solid wood, not the flat pack stuff.', 'Five shelves. One sags in a charming way.', "Bookshelf. Leans a little. So did the tower."]],
    ['sidetable', 'side table', 45, 'M', ['Little side table. Ring marks add character.', 'End table, sturdy, drawer sticks.', "Side table. Held my coffee for nine years. Loyal."]],
    ['dresser', 'dresser', 150, 'L', ['Six drawer dresser. Bring a friend and a truck.', 'Old dresser. Dovetail joints. Smells like a closet.', "Dresser. Bottom drawer is haunted or just stuck."]],
    ['armchair', 'armchair', 130, 'L', ['Reading armchair. The cat liked it too.', 'Big comfy chair. Too big for the new place.', "Armchair. Shaped like my dad now. Sorry."]],
  ],
  decor: [
    ['lamp', 'brass lamp', 60, 'S', ["Solid brass lamp. Heavy. They don't make them like this.", 'Vintage lamp, shade included, bulb not included.', "Lamp. Turns on. Turns off. Lamp things."]],
    ['mirror', 'wall mirror', 55, 'M', ['Wall mirror with gold frame. Makes a room bigger.', 'Mirror. No cracks. Seven years good luck included.', "Mirror. Shows you exactly as you are. Sorry."]],
    ['rug', 'area rug', 85, 'M', ['Wool rug, rolled up in the garage since the move.', 'Area rug. Pattern hides everything.', "Rug. Really tied the room together. Room is gone."]],
    ['clock', 'wall clock', 40, 'S', ['Wall clock. Ticks loud. Keeps okay time.', "Kitchen clock from my mom's house.", "Clock. Right twice a day and proud of it."]],
    ['vase', 'vase', 35, 'S', ['Tall vase. Might be something. Might not.', 'Glazed vase, no chips that I can see.', "Vase. Could be Ming. Could be garden centre."], true],
  ],
  media: [
    ['records', 'record crate', 80, 'S', ['Crate of LPs from the attic. Not sorted.', 'About 40 records. Some are probably good.', "Records. Mostly polka. One banger. Find it."]],
    ['comics', 'comic box', 120, 'S', ['Long box of comics. Bagged. Mostly.', 'Comics from when I was a kid. Mom kept them.', "Comics. Read once, cried twice, bagged since."], true],
    ['carts', 'game carts', 90, 'S', ['Stack of game cartridges. Blow in them first.', 'Old games, no boxes. Names in marker on a few.', "Game carts. Saves still on them. Don't delete Kyle."], true],
    ['tapes', 'vhs tapes', 30, 'S', ['Box of VHS. Some taped off TV with the ads.', 'Movies on tape. Be kind, rewind.', "VHS tapes. One is my wedding. Tape over it."]],
    ['books', 'old books', 45, 'S', ['Box of hardcovers. A few are quite old.', "Books from an estate. Didn't look inside.", "Old books. Smell like a wizard died. In a good way."]],
  ],
  collectible: [
    ['camera', 'film camera', 95, 'S', ['Film camera with lens. Shutter sounds right.', "Dad's old camera. Leather case included.", "Camera. Still has film in it. No idea of what."]],
    ['typewriter', 'typewriter', 110, 'M', ['Manual typewriter. Types. Ribbon is dry.', 'Typewriter in its case. The E sticks.', "Typewriter. Loud. Honest. No autocorrect."]],
    ['robot', 'toy robot', 140, 'S', ['Tin robot. Winds up. Walks in a circle.', 'Old toy robot, had it since I was six.', "Toy robot. Eyes light up. Follows you a bit."], true],
    ['neon', 'neon sign', 200, 'M', ['Neon OPEN sign from the shop. Buzzes.', 'Real neon, not LED. Fragile. Pickup only.', "Neon sign. Says OPEN. We were not. Long story."], true],
    ['cards', 'card binder', 160, 'S', ['Binder of trading cards. Some shiny ones.', 'Card collection. Nephew says a few are worth money.', "Cards. Kept in a shoebox like a fool. Mint-ish."], true],
  ],
  tool: [
    ['drill', 'power drill', 70, 'S', ['Drill with two batteries. One holds a charge.', 'Good drill. Case is long gone.', "Drill. Made every hole in my house. Some on purpose."]],
    ['toolbox', 'toolbox', 60, 'M', ["Steel toolbox, full. Didn't sort it.", 'Toolbox with whatever is in it. Heavy.', "Toolbox. 40 allen keys and one mystery."]],
    ['saw', 'table saw', 190, 'L', ['Table saw. Still has all its guards. So do I.', 'Contractor saw. Fence is true. Loud.', "Table saw. I have nine fingers. Unrelated."]],
    ['ladder', 'ladder', 65, 'L', ['Extension ladder. Aluminum. Goes up.', "Tall ladder. Paint on it is free.", "Ladder. Gets you up. Getting down is on you."]],
    ['sockets', 'socket set', 50, 'S', ['Socket set. Missing the 10mm, obviously.', 'Sockets in a case, metric and the other one.', "Socket set. Complete except the one you need."]],
  ],
  appliance: [
    ['microwave', 'microwave', 45, 'M', ['Microwave. Heats. Turntable turns.', 'Works fine. Beeps a lot when done.', "Microwave. Popcorn button is a lie. Rest works."]],
    ['fridge', 'mini fridge', 90, 'M', ['Mini fridge from the dorm. Cold.', 'Bar fridge. Hums a little. Keeps drinks cold.', "Mini fridge. Kept one beer cold for two years."]],
    ['mixer', 'stand mixer', 150, 'M', ['Stand mixer with bowl. Used twice. Three times.', 'Heavy mixer. Wedding gift. Long story.', "Mixer. Could knead a tyre. Mostly made one cake."], true],
    ['vacuum', 'vacuum', 70, 'M', ['Upright vacuum. Sucks, in the good way.', 'Vacuum. Needs a bag. Maybe a belt.', "Vacuum. Screams but it works. Like me."]],
    ['coffee', 'coffee maker', 55, 'S', ['Coffee maker with the timer. Carafe is fine.', 'Makes coffee. Switched to tea.', "Coffee maker. Makes it strong. Makes it angry."]],
  ],
};

/**
 * The dearer stock: one thing per category in tier 2 and in tier 3. It only turns up in the feed
 * from the second week on (`TIERS.feed` in flipping.ts). Value bands are in `TIERS.value`.
 */
const DEARER: Record<2 | 3, Record<Category, Row>> = {
  2: {
    audio: ['tubeamp', 'tube amp', 420, 'M', ['Tube amp. Glows. Takes a minute to warm up, like me.', 'Valve amplifier from my uncle. He was particular.', "Tube amp. Warm sound. Warm room. Warm everything."]],
    tech: ['camcorder', 'camcorder', 300, 'S', ['Broadcast camcorder. Shot three weddings on it.', 'Pro video camera with the case and two batteries.', "Camcorder. Every tape is my kid falling over."]],
    furniture: ['credenza', 'credenza', 480, 'L', ["Mid century credenza. Teak I'm told.", 'Long sideboard with sliding doors. Very heavy.', "Credenza. Don't ask me what a credenza is."]],
    decor: ['chandelier', 'chandelier', 350, 'M', ['Brass chandelier, all the crystals, I counted.', 'Chandelier from the dining room. Bring a ladder.', "Chandelier. Too fancy for my ceiling. And me."]],
    media: ['signedbook', 'signed book', 320, 'S', ['Signed first printing. Signature is on the title page.', 'Author signed it to someone called Pat. Still.', "Signed book. Might say Best Wishes, Bob."], true],
    collectible: ['watch', 'wrist watch', 550, 'S', ["Mechanical watch. Runs. Was my grandfather's.", 'Old wind up watch, keeps time within reason.', "Watch. Ticks. Tocks. Judges you for being late."], true],
    tool: ['welder', 'welder', 380, 'M', ['Wire feed welder with the cart. Mask not included.', "Welder, barely used, the hobby didn't take.", "Welder. Fused two things I wanted apart. Works!"]],
    appliance: ['espresso', 'espresso rig', 450, 'M', ['Cafe espresso machine. One group. Needs plumbing in.', 'Proper espresso machine from the shop that closed.', "Espresso machine. I can see sounds now. Selling."]],
  },
  3: {
    audio: ['reeltoreel', 'reel to reel', 1100, 'M', ['Studio reel to reel. Serviced once, long ago.', 'Tape machine from a radio station. Weighs a lot.', "Reel to reel. For people who find vinyl too easy."]],
    tech: ['arcade', 'arcade cab', 1500, 'L', ['Arcade cabinet. Works. Has all my high scores.', 'Stand up arcade game from the pizza place.', "Arcade cab. High score is MOM. She won't stop."]],
    furniture: ['lounge', 'lounge chair', 1800, 'L', ['Designer lounge chair. The real one I believe.', 'Leather lounge chair. Ottoman went in the divorce.', "Lounge chair. Sat down in 2019. Just got up."], true],
    decor: ['painting', 'oil painting', 1400, 'M', ['Oil painting, signed, hung in the hall for 50 years.', 'Landscape in a gilt frame. Somebody was good.', "Oil painting. The eyes follow you. No eyes in it."], true],
    media: ['rarerecord', 'rare record', 950, 'S', ['First pressing. Played twice. I have the receipt.', 'The record collectors keep emailing me about.', "Rare record. Don't play it. Don't look at it."], true],
    collectible: ['guitar', 'old guitar', 2400, 'M', ['Sixties guitar. Original everything except strings.', "Dad's guitar from the band. Case smells of smoke.", "Old guitar. Wrote one song on it. It was bad."], true],
    tool: ['lathe', 'metal lathe', 1300, 'L', ['Metal lathe with tooling. Three phase. You move it.', "Machinist's lathe from a shop that shut. Cast iron.", "Lathe. Turns metal into smaller, rounder metal."]],
    appliance: ['range', 'enamel range', 1000, 'L', ['Enamel range from the forties. Everything lights.', 'Cream enamel stove. Restored. Mostly.', "Enamel range. Cooked for six kids. Fears nothing."]],
  },
};

export const ITEMS: Record<string, ItemDef> = {};
const define = (tier: Tier, category: Category, [id, name, value, size, blurbs, fakeable]: Row): void => {
  ITEMS[id] = { id, name, tier, value, size, category, scene: SCENE_OF[category], art: `item.${id}`, blurbs, fakeable };
};
for (const [category, rows] of Object.entries(ROWS) as [Category, Row[]][]) for (const row of rows) define(1, category, row);
for (const tier of [2, 3] as const) for (const [category, row] of Object.entries(DEARER[tier]) as [Category, Row][]) define(tier, category, row);

/** What is in the box of junk you start the run with. */
export const STARTER_STOCK = ['drill', 'tv'];

export const SCENE_LABELS = {
  audioTech: 'Audio & Tech',
  home: 'Home & Furniture',
  vintage: 'Vintage & Collectibles',
  tools: 'Tools & Appliances',
} as const;
