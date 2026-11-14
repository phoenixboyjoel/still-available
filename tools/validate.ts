/**
 * Content gate. Fails the build (exit 1) when a character or item is incomplete, so a new
 * batch of content cannot ship with a hole in it. Run with `npm run validate`.
 */
import { ITEM_ART } from '../src/art/items.ts';
import { MUSIC, SFX } from '../src/audio/sounds.ts';
import { RELIC_ART } from '../src/art/relics.ts';
import { ARCHETYPES, BUYER_WEIGHTS, SELLER_WEIGHTS, reactionFor } from '../src/content/archetypes.ts';
import { DEFECTS, INTEREST, SHELF_SPACE, SIZE_UNITS, TIERS, TRUNK_SPACE } from '../src/content/flipping.ts';
import { ITEMS, STARTER_STOCK } from '../src/content/items.ts';
import { LANDLORD_NOTES, LANDLORD_TEXTS } from '../src/content/lines/landlord.ts';
import { MEET_LINES, MEET_NOTES, STAY_OFFERS } from '../src/content/lines/meetup.ts';
import { PLAYER_LINES, TACTIC_LABELS } from '../src/content/lines/player.ts';
import { RARITY_WEIGHTS, RELICS, RELIC_RARITIES, RELIC_VALUES } from '../src/content/relics.ts';
import { RELIC_OFFER, RELIC_SLOTS, RENT, START_CASH } from '../src/content/run.ts';
import { UPGRADES } from '../src/content/upgrades.ts';
import { COMBOS, STALL } from '../src/content/combos.ts';
import { DEFAULT_KIT, KITS } from '../src/content/kits.ts';
import { HATE_HINTS, LOVE_HINTS, REGULARS } from '../src/content/regulars.ts';
import { CARD_CHARS, CARD_LINES, SIDE_CHARS, SIDE_LINES, TUTORIAL, TUTORIAL_RETRY, TUTORIAL_SEED } from '../src/content/tutorial.ts';
import { COACH_STEPS } from '../src/screens/coach.ts';
import { newGame } from '../src/sim/game.ts';
import { HOME, ROADS, SLOT_TICKS, ZONES } from '../src/content/town.ts';
import { wrap } from '../src/ui/ui.ts';
import { DIVE, FRAGILE, ITEM_SHAPES, JUNK, JUNK_WEIGHTS, SUNDAY_RULES, WEEKEND_NOTES } from '../src/content/weekend.ts';
import type { Cells } from '../src/content/weekend.ts';
import { rotated } from '../src/sim/dive.ts';
import { BUYER_TACTICS, CATEGORIES, LINE_BUCKETS, SCENE_IDS, SELLER_TACTICS } from '../src/sim/types.ts';
import type { Tactic } from '../src/sim/types.ts';

const errors: string[] = [];
const warns: string[] = [];
const err = (m: string): void => { errors.push(m); };

/** Longest answer that fits one row of the reply list ("> " plus text plus full stop). */
const MAX_ANSWER = 36;
/** Longest tactic name that still fits a reply button with a 3-digit price after it. */
const MAX_LABEL = 9;
const SLOTS = /\{(?!item\}|price\}|offer\}|kin\}|issue\}|rent\}|short\}|relic\}|thing\})/;

const checkText = (where: string, text: string): void => {
  if (text.trim().length === 0) err(`${where}: empty line`);
  if (SLOTS.test(text)) err(`${where}: unknown slot in "${text}"`);
  if (/[^\x20-\x7e]/.test(text)) err(`${where}: character outside the bitmap font in "${text}"`);
};

for (const [id, a] of Object.entries(ARCHETYPES)) {
  const at = `archetype ${id}`;
  if (a.id !== id) err(`${at}: id field says "${a.id}"`);
  const tactics = a.role === 'seller' ? SELLER_TACTICS : BUYER_TACTICS;
  for (const t of tactics) if (!reactionFor(id, t)) err(`${at}: no reaction for ${t}`);
  for (const t of Object.keys(a.reactions)) if (!tactics.includes(t as never)) err(`${at}: reaction for ${t}, which a ${a.role} never sees`);
  for (const bucket of LINE_BUCKETS) {
    const lines = a.lines[bucket] ?? [];
    if (lines.length === 0) err(`${at}: no lines for "${bucket}"`);
    else if (lines.length < 2 && !['block', 'callback', 'hot', 'deal'].includes(bucket)) warns.push(`${at}: only one "${bucket}" line`);
    lines.forEach((l) => checkText(`${at} ${bucket}`, l));
  }
  if (a.styles.length === 0) err(`${at}: no typing styles`);
  if (a.bios.length === 0) err(`${at}: no bios`);
  a.bios.forEach((l) => checkText(`${at} bio`, l));
  for (const kind of ['hot', 'soft'] as const) {
    if (a[kind].length === 0) err(`${at}: no ${kind} quirk`);
    for (const q of a[kind]) {
      if (!tactics.includes(q.tactic)) err(`${at}: ${kind} quirk on ${q.tactic}, which a ${a.role} never sees`);
      checkText(`${at} ${q.id}`, q.hint);
    }
  }
  for (const s of a.scenes) if (!SCENE_IDS.includes(s)) err(`${at}: unknown scene ${s}`);
  if (a.role === 'seller' && !Object.values(ITEMS).some((i) => a.scenes.length === 0 || a.scenes.includes(i.scene))) err(`${at}: nothing to sell`);
  if (a.patience[0] < 1 || a.patience[0] > a.patience[1]) err(`${at}: bad patience range`);
  if (a.role === 'seller' && a.limitPct[1] > 1) err(`${at}: floor above the asking price`);

  for (const q of a.questions) {
    const w = `${at} question ${q.id}`;
    checkText(w, q.ask);
    Object.values(q.replies).forEach((l) => checkText(w, l));
    const has = (r: string): boolean => q.answers.some((x) => x.rarity === r);
    if (!has('common')) err(`${w}: needs a common answer, or a beginner has no right option`);
    if (!has('wrong')) err(`${w}: needs a wrong answer`);
    if (!has('insult')) err(`${w}: needs an insulting answer`);
    if (q.answers.length > 6) err(`${w}: more than 6 answers will not fit`);
    for (const ans of q.answers) {
      checkText(w, ans.text);
      if (ans.text.length > MAX_ANSWER) err(`${w}: answer "${ans.text}" is over ${MAX_ANSWER} characters`);
    }
  }
  if (a.questionChance > 0 && a.questions.length === 0) err(`${at}: questionChance set with no questions`);
  for (const t of a.tangents) {
    [t.line, t.indulge, t.cut].forEach((l) => checkText(`${at} tangent ${t.id}`, l));
    if (t.ticks < 1 || t.ticks > 16) err(`${at} tangent ${t.id}: ${t.ticks} ticks is out of range`);
  }
  for (const m of a.moves) {
    if (m.lines.length === 0) err(`${at} move ${m.id}: no lines`);
    m.lines.forEach((l) => checkText(`${at} move ${m.id}`, l));
    if (m.chance <= 0 || m.chance > 1) err(`${at} move ${m.id}: chance out of range`);
  }
  const used = [...a.questions, ...a.tangents, ...a.moves].map((x) => x.id);
  if (new Set(used).size !== used.length) err(`${at}: duplicate question/tangent/move id`);
}

for (const [id, w] of [...Object.entries(SELLER_WEIGHTS), ...Object.entries(BUYER_WEIGHTS)]) {
  if (!ARCHETYPES[id]) err(`spawn weights name an unknown archetype "${id}"`);
  if (w <= 0) err(`spawn weight for ${id} must be positive`);
}
for (const id of Object.keys(SELLER_WEIGHTS)) if (ARCHETYPES[id]?.role !== 'seller') err(`${id} is in SELLER_WEIGHTS but is not a seller`);
for (const id of Object.keys(BUYER_WEIGHTS)) if (ARCHETYPES[id]?.role !== 'buyer') err(`${id} is in BUYER_WEIGHTS but is not a buyer`);
for (const id of Object.keys(ARCHETYPES)) if (!(id in SELLER_WEIGHTS) && !(id in BUYER_WEIGHTS)) warns.push(`archetype ${id} never spawns`);

for (const [id, item] of Object.entries(ITEMS)) {
  if (item.id !== id) err(`item ${id}: id field says "${item.id}"`);
  if (!ITEM_ART[item.art]) err(`item ${id}: no art "${item.art}"`);
  else {
    const buf = ITEM_ART[item.art]();
    if (buf.w !== 32 || buf.ht !== 32) err(`item ${id}: art is ${buf.w}x${buf.ht}, expected 32x32`);
    if (!buf.idx.some((c) => c >= 0)) err(`item ${id}: art is empty`);
  }
  if (item.value < 5 || item.value > 5000) err(`item ${id}: value $${item.value} is out of range`);
  if (!SCENE_IDS.includes(item.scene)) err(`item ${id}: unknown scene`);
  if (item.blurbs.length === 0) err(`item ${id}: no blurbs`);
  item.blurbs.forEach((l) => checkText(`item ${id}`, l));
  // The feed row shows two lines of 31. Typing styles can add a little; this checks the plain text.
  for (const l of item.blurbs) if (wrap(l, 31).length > 2 || wrap(l, 31).some((line) => line.length > 31)) err(`item ${id}: blurb does not fit the feed row ("${l}")`);
  if (item.name.length > 12) err(`item ${id}: name is over 12 characters and will not fit the item card`);
}
// Run economy step 2: three tiers of stock.
for (const [id, item] of Object.entries(ITEMS)) {
  const band = TIERS.value[item.tier - 1];
  if (!band) { err(`item ${id}: tier ${item.tier} does not exist`); continue; }
  if (item.value < band[0] || item.value >= band[1]) err(`item ${id}: $${item.value} is outside tier ${item.tier} ($${band[0]} to $${band[1]})`);
}
for (let tier = 1; tier <= TIERS.value.length; tier++) {
  for (const cat of CATEGORIES) if (!Object.values(ITEMS).some((i) => i.tier === tier && i.category === cat)) err(`tier ${tier}: nothing in category ${cat}`);
  if (tier > 1 && TIERS.value[tier - 1][0] < TIERS.value[tier - 2][1]) err(`tier ${tier} overlaps the tier below it`);
}
for (const list of [TIERS.interest, TIERS.parts]) if (list.length !== TIERS.value.length) err('a tier list is the wrong length');
for (let i = 1; i < TIERS.interest.length; i++) {
  if (TIERS.interest[i] > TIERS.interest[i - 1] || TIERS.interest[i] <= 0) err('buyer interest must fall with the tier and stay above zero');
  if (TIERS.parts[i] < TIERS.parts[i - 1]) err('parts must not get cheaper with the tier');
}
if (TIERS.feed.length !== RENT.length) err(`the feed table has ${TIERS.feed.length} weeks and the run has ${RENT.length}`);
TIERS.feed.forEach((row, w) => {
  if (row.length !== TIERS.value.length || row.some((v) => v < 0)) err(`feed week ${w + 1}: needs one share per tier, none negative`);
  if (Math.abs(row.reduce((a, b) => a + b, 0) - 1) > 0.001) err(`feed week ${w + 1}: shares do not add up to 1`);
  if (w > 0 && row[0] > TIERS.feed[w - 1][0]) err(`feed week ${w + 1}: more junk than the week before`);
});
if (TIERS.feed[0][0] !== 1) err('week one must be junk only: its numbers were tuned that way');
if (TIERS.repShift < 0 || TIERS.repShiftMax < 0 || TIERS.repShiftMax > 0.5) err('the Rep shift on the feed is out of range');
for (const id of STARTER_STOCK) if (ITEMS[id] && ITEMS[id].tier !== 1) err(`starter stock "${id}" is not junk`);

for (const id of Object.keys(ITEM_ART)) if (!Object.values(ITEMS).some((i) => i.art === id)) warns.push(`art "${id}" is not used by any item`);
for (const id of STARTER_STOCK) if (!ITEMS[id]) err(`starter stock names an unknown item "${id}"`);

// Step 3: categories, defects and the numbers that price things.
for (const cat of CATEGORIES) {
  const n = Object.values(ITEMS).filter((i) => i.category === cat).length;
  if (n < 3) err(`category ${cat}: only ${n} items`);
  const defects = DEFECTS[cat] ?? [];
  if (defects.length < 2) err(`category ${cat}: needs at least two defects`);
  if (!defects.some((d) => d.level === 0)) err(`category ${cat}: needs a defect a beginner can fix`);
  for (const d of defects) {
    const at = `defect ${d.id}`;
    checkText(at, d.label);
    checkText(at, d.short);
    if (d.short.length > 12) err(`${at}: short name is over 12 characters`);
    if (d.hit <= 0 || d.hit >= 0.6) err(`${at}: hit ${d.hit} is out of range`);
    if (d.ticks < 1 || d.ticks > 12) err(`${at}: ${d.ticks} ticks is out of range`);
    if (d.level < 0 || d.level > 3) err(`${at}: level out of range`);
    if (d.parts < 0) err(`${at}: negative parts cost`);
  }
}
const defectIds = Object.values(DEFECTS).flat().map((d) => d.id);
if (new Set(defectIds).size !== defectIds.length) err('duplicate defect id');
for (const scene of SCENE_IDS) if (!Object.values(ITEMS).some((i) => i.scene === scene)) err(`scene ${scene} has no items`);
if (!Object.values(ITEMS).some((i) => i.fakeable)) err('no item can be faked');
for (const [id, a] of Object.entries(ARCHETYPES)) {
  if (a.role !== 'seller') continue;
  if (!a.habits) { err(`archetype ${id}: a seller needs listing habits`); continue; }
  const h = a.habits;
  for (const k of ['over', 'under', 'fake', 'dirty'] as const) if (h[k] < 0 || h[k] > 1) err(`archetype ${id}: habit ${k} is not a chance`);
  if (h.cond.reduce((s, v) => s + v, 0) <= 0) err(`archetype ${id}: condition weights are all zero`);
}
for (let i = 1; i < INTEREST.curve.length; i++) {
  if (INTEREST.curve[i][0] <= INTEREST.curve[i - 1][0]) err('interest curve prices must rise');
  if (INTEREST.curve[i][1] > INTEREST.curve[i - 1][1]) err('interest must not rise with price');
}
if (STARTER_STOCK.reduce((n, id) => n + SIZE_UNITS[ITEMS[id]?.size ?? 'S'], 0) > SHELF_SPACE) err('starter stock does not fit on the shelves');
for (const size of ['S', 'M', 'L'] as const) if (!Object.values(ITEMS).some((i) => i.size === size)) err(`no size ${size} item`);
if (!Object.values(ITEMS).some((i) => i.size === 'S' && i.tier === 1)) err('no junk size S item for freebies');

for (const role of ['seller', 'buyer'] as const) {
  const tactics: Tactic[] = [...(role === 'seller' ? SELLER_TACTICS : BUYER_TACTICS), 'accept', 'walk', 'report'];
  for (const t of tactics) {
    const lines = PLAYER_LINES[role][t] ?? [];
    if (lines.length === 0) err(`player has no line for ${t} against a ${role}`);
    lines.forEach((l) => checkText(`player ${role} ${t}`, l));
    const label = TACTIC_LABELS[role][t];
    const priced = ['lowball', 'fair', 'split', 'firm'].includes(t);
    if (label.length > (priced ? 4 : MAX_LABEL)) err(`label "${label}" is too long for its button`);
  }
}

// Step 4: the town and what people say in person.
if (!ZONES.some((z) => z.id === HOME)) err('no home zone');
if (new Set(ZONES.map((z) => z.id)).size !== ZONES.length) err('duplicate zone id');
for (const z of ZONES) {
  checkText(`zone ${z.id}`, z.name);
  if (z.name.length > 13) err(`zone ${z.id}: name is over 13 characters`);
  // The name is centred under the marker and must stay inside the 238x128 map panel.
  const half = (z.name.length * 6) / 2;
  if (z.x - half < 2 || z.x + half > 236 || z.y < 12 || z.y > 112) err(`zone ${z.id}: marker or label falls off the map`);
}
for (const [a, b] of ROADS) if (!ZONES.some((z) => z.id === a) || !ZONES.some((z) => z.id === b)) err(`road ${a}-${b} names an unknown zone`);
for (const [role, bank] of Object.entries(MEET_LINES)) {
  for (const [key, lines] of Object.entries(bank) as [string, readonly string[]][]) {
    if (lines.length === 0) err(`meetup lines ${role}.${key}: empty`);
    lines.forEach((l) => checkText(`meetup ${role}.${key}`, l));
  }
}
Object.entries(MEET_NOTES).forEach(([k, l]) => checkText(`meetup note ${k}`, l));
for (const [id, a] of Object.entries(ARCHETYPES)) {
  const at = `archetype ${id}`;
  if (a.replyWindow < 2 || a.replyWindow > 56) err(`${at}: replyWindow ${a.replyWindow} is out of range`);
  for (const k of ['noShow', 'doorHaggle'] as const) if (a[k] < 0 || a[k] > 1) err(`${at}: ${k} is not a chance`);
  if (a.stay !== undefined && (a.role !== 'seller' || a.stay < 0 || a.stay > 1)) err(`${at}: stay must be a chance, on a seller`);
  if (a.stay && !(STAY_OFFERS[id]?.length > 0)) err(`${at}: can ask you to stay but has no line for it`);
}
for (const [id, lines] of Object.entries(STAY_OFFERS)) {
  if (!ARCHETYPES[id]?.stay) warns.push(`stay offer for ${id}, who never asks`);
  lines.forEach((l) => checkText(`stay offer ${id}`, l));
}
if (SLOT_TICKS.some((t, i) => t <= (SLOT_TICKS[i - 1] ?? 0) || t >= 56)) err('slot ticks must rise and fall inside the day');

// Step 5: the weekend.
if (!ZONES.some((z) => z.id === DIVE.zone) || DIVE.zone === HOME) err('the bins must be in a zone that is not home');
const fitsGrid = (cells: Cells, cols: number, rows: number): boolean =>
  [0, 1, 2, 3].some((r) => rotated(cells, r).every(([x, y]) => x < cols && y < rows));
for (const [size, shapes] of Object.entries(ITEM_SHAPES) as ['S' | 'M', Cells[]][]) {
  shapes.forEach((cells, i) => {
    const at = `item shape ${size}${i}`;
    // This is what keeps a packed trunk inside its four units.
    if (cells.length !== DIVE.trunkRows * SIZE_UNITS[size]) err(`${at}: must cover ${DIVE.trunkRows * SIZE_UNITS[size]} squares`);
    if (new Set(cells.map((c) => c.join())).size !== cells.length) err(`${at}: repeats a square`);
    if (!fitsGrid(cells, TRUNK_SPACE, DIVE.trunkRows)) err(`${at}: does not fit in the trunk any way up`);
  });
}
for (const [id, j] of Object.entries(JUNK)) {
  const at = `junk ${id}`;
  checkText(at, j.name);
  checkText(at, j.pulled);
  if (j.name.length > 14) err(`${at}: name is over 14 characters`);
  if (j.weight < 1 || j.weight > 3) err(`${at}: weight ${j.weight} is out of range`);
  if (!(JUNK_WEIGHTS[id] > 0)) err(`${at}: never turns up`);
  for (const cells of j.shapes) if (!cells.every(([x, y]) => x < DIVE.cols && y < DIVE.rows)) err(`${at}: a shape is bigger than the bins`);
}
for (const id of Object.keys(JUNK_WEIGHTS)) if (!JUNK[id]) err(`junk weight for unknown junk ${id}`);
if (!JUNK.bag) err('there must be a bag for the raccoon to live in');
for (const c of FRAGILE) if (!CATEGORIES.includes(c)) err(`fragile category ${c} does not exist`);
if (DIVE.guard[0] > DIVE.guard[1] || DIVE.guard[0] < 4) err('guard patience range is wrong');
if (DIVE.stamina < 4 || DIVE.ticks < 1 || DIVE.ticks > 40) err('dive stamina or length is out of range');
for (const k of ['raccoonChance', 'relicChance'] as const) if (DIVE[k] < 0 || DIVE[k] > 1) err(`dive ${k} is not a chance`);
if (Object.values(ITEMS).filter((i) => i.size !== 'L' && i.tier === 1).length < DIVE.items[1]) err('not enough small and medium items to fill the bins');
if (SUNDAY_RULES.workMul <= 0 || SUNDAY_RULES.workMul > 1 || SUNDAY_RULES.feedMul <= 0 || SUNDAY_RULES.feedMul > 1) err('Sunday rules must be shares');
Object.entries(WEEKEND_NOTES).forEach(([k, l]) => checkText(`weekend note ${k}`, l));

// Step 6: rent, relics and the landlord.
if (START_CASH <= 0 || RENT.length === 0 || RENT.some((r, i) => r <= (RENT[i - 1] ?? START_CASH))) err('rent must start above your cash and rise every week');
const relicIds = Object.keys(RELICS);
if (relicIds.length < 10) err(`only ${relicIds.length} relics; the first build needs ten`);
if (relicIds.length < RELIC_OFFER) err('fewer relics than one payday offers');
if (RELIC_SLOTS !== 9) err('the desk draws nine relic slots');
for (const rarity of RELIC_RARITIES) {
  if (!(RARITY_WEIGHTS[rarity] > 0)) err(`relic rarity ${rarity} is never offered`);
  if (!relicIds.some((id) => RELICS[id].rarity === rarity)) err(`no ${rarity} relic`);
}
for (const [id, r] of Object.entries(RELICS)) {
  const at = `relic ${id}`;
  if (r.id !== id) err(`${at}: id field says "${r.id}"`);
  checkText(at, r.name);
  checkText(at, r.text);
  if (!RELIC_RARITIES.includes(r.rarity)) err(`${at}: unknown rarity ${r.rarity}`);
  if (!RELIC_ART[r.art]) err(`${at}: no art "${r.art}"`);
  if (Object.keys(RELIC_VALUES[id] ?? {}).length === 0) err(`${at}: does nothing`);
  // The payday card: a name on two lines of 12, the text on five.
  if (wrap(r.name, 12).length > 2 || wrap(r.name, 12).some((l) => l.length > 12)) err(`${at}: name does not fit the card`);
  if (wrap(r.text, 12).length > 5 || wrap(r.text, 12).some((l) => l.length > 12)) err(`${at}: text does not fit the card ("${r.text}")`);
}
for (const id of Object.keys(RELIC_VALUES)) if (!RELICS[id]) err(`relic values for unknown relic ${id}`);

// Run economy step 3: upgrades you buy.
if (Object.keys(UPGRADES).length === 0 || Object.keys(UPGRADES).length > 6) err('the shop page draws one to six upgrades');
for (const [id, u] of Object.entries(UPGRADES)) {
  const at = `upgrade ${id}`;
  if (u.id !== id) err(`${at}: id field says "${u.id}"`);
  checkText(at, u.name);
  if (u.name.length > 14) err(`${at}: name is over 14 characters`);
  if (u.levels.length === 0 || u.levels.length > 4) err(`${at}: needs one to four levels`);
  u.levels.forEach((l, i) => {
    checkText(at, l.text);
    if (wrap(l.text, 28).length > 2 || wrap(l.text, 28).some((line) => line.length > 28)) err(`${at}: level ${i + 1} text does not fit the row ("${l.text}")`);
    if (!(l.price > 0) || l.price % 5 !== 0) err(`${at}: level ${i + 1} price $${l.price} is not a round positive number`);
    if (i > 0 && l.price <= u.levels[i - 1].price) err(`${at}: level ${i + 1} is not dearer than the one before`);
    if (`BUY $${l.price}`.length > 9) err(`${at}: level ${i + 1} price does not fit the button`);
    const hooks = Object.entries(l.values);
    if (hooks.length === 0) err(`${at}: level ${i + 1} does nothing`);
    for (const [hook, v] of hooks) {
      if (hook.endsWith('Mul') ? !(v > 0 && v < 1) : !(v > 0)) err(`${at}: level ${i + 1} ${hook} ${v} would not help`);
    }
  });
}
// Combos.
for (const [id, c] of Object.entries(COMBOS)) {
  const at = `combo ${id}`;
  if (c.id !== id) err(`${at}: id field says "${c.id}"`);
  checkText(at, c.name); checkText(at, c.text);
  if (c.name.length > 16) err(`${at}: name is over 16 characters`);
  if (c.needs.length < 2) err(`${at}: needs at least two things`);
  for (const n of c.needs) if (!RELICS[n] && !UPGRADES[n]) err(`${at}: needs "${n}", which is neither a relic nor an upgrade`);
  if (Object.keys(c.values).length === 0) err(`${at}: does nothing`);
  for (const [hook, v] of Object.entries(c.values)) if (hook.endsWith('Mul') ? !(v > 0) : !(v > 0)) err(`${at}: ${hook} ${v} would not help`);
}
if (STALL.size < 2 || STALL.mul <= 1) err('a stall must take two or more things and be worth having');

// The cast.
{
  const names = new Set<string>();
  for (const [id, r] of Object.entries(REGULARS)) {
    const at = `regular ${id}`;
    const a = ARCHETYPES[r.archetype];
    if (!a) { err(`${at}: unknown type ${r.archetype}`); continue; }
    checkText(at, r.name); checkText(at, r.bio);
    if (names.has(r.name)) err(`${at}: the name ${r.name} is used twice`);
    names.add(r.name);
    if (r.name.length > 12) err(`${at}: name is over 12 characters`);
    if (r.bio.length > 60) err(`${at}: bio is over 60 characters`);
    if (!ZONES.some((z) => z.id === r.zone)) err(`${at}: unknown zone ${r.zone}`);
    if (!a.styles.includes(r.style) && r.style !== 'plain') err(`${at}: a ${a.label} does not type in ${r.style}`);
    const allowed: string[] = a.role === 'seller' ? SELLER_TACTICS : BUYER_TACTICS;
    if (!allowed.includes(r.hates) || !HATE_HINTS[r.hates]) err(`${at}: cannot hate ${r.hates}`);
    if (!allowed.includes(r.loves) || !LOVE_HINTS[r.loves]) err(`${at}: cannot love ${r.loves}`);
    if (r.hates === r.loves) err(`${at}: hates and loves the same thing`);
    for (const c of r.cats) if (!CATEGORIES.includes(c)) err(`${at}: unknown category ${c}`);
    if (a.role === 'seller' && r.cats.length === 0) err(`${at}: a seller needs something to sell`);
  }
  for (const [id, a] of Object.entries(ARCHETYPES)) {
    const n = Object.values(REGULARS).filter((r) => r.archetype === id).length;
    if (n < 4) err(`type ${a.label}: only ${n} of the cast, and the feed needs four at a time`);
  }
  for (const text of [...Object.values(HATE_HINTS), ...Object.values(LOVE_HINTS)]) checkText('profile hint', text);
}

// The tutorial.
for (const [id, text] of [...TUTORIAL, ['feed', TUTORIAL_RETRY]]) {
  checkText(`tutorial ${id}`, text);
  if (!COACH_STEPS.includes(id)) err(`tutorial ${id}: the coach has no such step`);
  for (const [chars, lines] of [[CARD_CHARS, CARD_LINES], [SIDE_CHARS, SIDE_LINES]]) if (wrap(text, chars).length > lines || wrap(text, chars).some((l) => l.length > chars)) err(`tutorial ${id}: does not fit the coach's card ("${text}")`);
}
if (new Set(TUTORIAL.map(([id]) => id)).size !== TUTORIAL.length) err('tutorial: a step id is used twice');
{
  const practiceRun = newGame(TUTORIAL_SEED);
  const first = practiceRun.listings.slice(0, 4).filter((l) => !l.goods.fake && l.person.ask <= practiceRun.cash * 0.6);
  if (first.length === 0) err(`tutorial: seed ${TUTORIAL_SEED} opens with nothing a beginner can afford on the first page. Pick another seed.`);
}

// Kits: the ways to start a run.
if (!KITS[DEFAULT_KIT] || KITS[DEFAULT_KIT].unlock !== null) err('the default kit must exist and be unlocked from the start');
for (const [id, k] of Object.entries(KITS)) {
  const at = `kit ${id}`;
  if (k.id !== id) err(`${at}: id field says "${k.id}"`);
  checkText(at, k.name); checkText(at, k.text);
  if (k.name.length > 14) err(`${at}: name is over 14 characters`);
  if (wrap(k.text, 30).length > 4 || wrap(k.text, 30).some((l) => l.length > 30)) err(`${at}: text does not fit the card`);
  if (k.unlock && (k.unlockText.trim() === '' || wrap(k.unlockText, 30).length > 2)) err(`${at}: needs unlock text of two lines at most`);
  if (k.unlock?.kind === 'dealt' && !ARCHETYPES[k.unlock.who]) err(`${at}: unlock names an unknown person`);
  if (k.unlock?.kind === 'weeks' && (k.unlock.n < 1 || k.unlock.n > RENT.length)) err(`${at}: unlock asks for weeks the run does not have`);
  if (k.cash < 0 || k.cash >= RENT[0] * 2) err(`${at}: starting cash $${k.cash} is out of range`);
  for (const item of k.stock) if (!ITEMS[item] || ITEMS[item].tier !== 1) err(`${at}: stock "${item}" is not a junk item`);
  if (k.stock.reduce((n, item) => n + SIZE_UNITS[ITEMS[item]?.size ?? 'S'], 0) > SHELF_SPACE) err(`${at}: stock does not fit on the shelves`);
  for (const r of k.relics) if (!RELICS[r]) err(`${at}: unknown relic "${r}"`);
  for (const [scene, level] of Object.entries(k.scenes)) if (!SCENE_IDS.includes(scene as never) || level < 0 || level > 3) err(`${at}: scene ${scene} level is out of range`);
  for (const level of Object.values(k.stats)) if (level < 0 || level > 3) err(`${at}: a stat level is out of range`);
}

// The trunk is drawn as a grid, one column per unit of room. It has to fit the screen with everything bought and found.
const trunkAdd = (rows: Partial<Record<string, number>>[]): number => rows.reduce((n, r) => n + (r.trunkAdd ?? 0), 0);
const widestTrunk = TRUNK_SPACE + trunkAdd(Object.values(RELIC_VALUES)) + trunkAdd(Object.values(UPGRADES).flatMap((u) => u.levels.map((l) => l.values)));
if (widestTrunk > 12) err(`the trunk can reach ${widestTrunk} units, wider than the packing screen draws`);
for (const id of Object.keys(RELIC_ART)) if (!relicIds.some((r) => RELICS[r].art === id)) warns.push(`relic art ${id} is not used`);
if (LANDLORD_TEXTS.length !== 7) err('the landlord needs one text for each day of the week');
LANDLORD_TEXTS.forEach((t, i) => {
  for (const k of ['short', 'ok'] as const) {
    checkText(`landlord day ${i} ${k}`, t[k]);
    // The notice panel shows nine lines of 17, and the text is prefixed with who sent it.
    if (wrap(`LANDLORD: ${t[k].replaceAll('{rent}', '$8000').replaceAll('{short}', '$8000')}`, 17).length > 9) err(`landlord day ${i} ${k}: too long for the notice panel`);
  }
  if (t.ok.includes('{short}')) err(`landlord day ${i}: the "ok" text talks about being short`);
});
Object.entries(LANDLORD_NOTES).forEach(([k, l]) => checkText(`landlord note ${k}`, l));

// Step 7: every sound is data, so it can be checked without a speaker.
for (const [name, sound] of Object.entries(SFX)) {
  const at = `sound ${name}`;
  if (sound.layers.length === 0) err(`${at}: no layers`);
  let end = 0;
  for (const l of sound.layers) {
    if (!(l.freq > 20 && l.freq < 12000) || (l.to !== undefined && !(l.to > 20 && l.to < 12000))) err(`${at}: a pitch is out of hearing`);
    if (!(l.gain > 0 && l.gain <= 0.5)) err(`${at}: a layer's gain ${l.gain} is out of range`);
    if (!(l.dur > 0)) err(`${at}: a layer has no length`);
    end = Math.max(end, (l.at ?? 0) + l.dur);
  }
  if (end > 2) err(`${at}: runs ${end.toFixed(1)}s, longer than a desk sound should`);
}
if (SFX.key.layers.reduce((n, l) => Math.max(n, l.dur), 0) > 0.08) err('the key sound is too long to mash');
for (const row of [MUSIC.kick, MUSIC.snare, MUSIC.hat, MUSIC.bass]) if (row.length !== 16) err('a drum row is not sixteen steps');
if (MUSIC.chords.length === 0 || MUSIC.bpm < 50 || MUSIC.bpm > 120 || MUSIC.gain <= 0 || MUSIC.gain > 1) err('the music loop is out of range');

for (const w of warns) console.log(`WARN  ${w}`);
for (const e of errors) console.log(`ERROR ${e}`);
console.log(`${Object.keys(ARCHETYPES).length} archetypes, ${Object.keys(ITEMS).length} items: ${errors.length} errors, ${warns.length} warnings`);
// Throwing gives a non-zero exit without pulling in Node type definitions.
if (errors.length) throw new Error(`content validation failed with ${errors.length} errors`);
