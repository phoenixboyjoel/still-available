import { ARCHETYPES, COMBOS, HOT, KIN, OPENER_NOTE, RARITY_LABEL, RARITY_LEVEL, RARITY_REAL, SOFT, reactionFor } from '../content/archetypes.ts';
import { CHARM_RESPECT, FLAW_FLOOR_CUT } from '../content/flipping.ts';
import { ITEMS } from '../content/items.ts';
import { PLAYER_LINES, TACTIC_LABELS, TANGENT_REPLIES } from '../content/lines/player.ts';
import type { PRNG } from './prng.ts';
import { BUYER_TACTICS, SELLER_TACTICS } from './types.ts';
import { TICK_MINUTES } from './types.ts';
import type { HaggleContext, LineBucket, Person, Question, ReactTactic, SceneId, Tactic, TacticOption, Tangent, Thread, Tone, TypingStyle } from './types.ts';

export const REAL_ONE_HIGH = 70;
export const REAL_ONE_LOW = 20;

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

/** Prices move in $5 steps once they are big enough for that to read as haggling. */
export function roundPrice(v: number): number {
  return v >= 40 ? Math.round(v / 5) * 5 : Math.max(0, Math.round(v));
}

/**
 * Where they will actually stop. Real Ones get past the normal limit; tourists fall short of it.
 * Never on the wrong side of the standing price, so a mood swing cannot reverse a concession.
 */
export function effectiveLimit(p: Person): number {
  if (p.role === 'seller') {
    const mult = p.realOne >= REAL_ONE_HIGH ? 0.8 : p.realOne <= REAL_ONE_LOW ? 1.15 : 1;
    return Math.min(p.price, p.limit * mult);
  }
  const mult = p.realOne >= REAL_ONE_HIGH ? 1.2 : p.realOne <= REAL_ONE_LOW ? 0.85 : 1;
  return Math.max(p.price, p.limit * mult);
}

export function applyStyle(text: string, style: TypingStyle): string {
  switch (style) {
    case 'caps': return text.toUpperCase();
    case 'lower': return text.toLowerCase().replace(/[.,']/g, '');
    case 'ellipses': return text.replace(/\. /g, '... ').replace(/\.$/, '...');
    case 'excited': return text.replace(/\./g, '!').replace(/!+/g, '!!');
    default: return text;
  }
}

/** Running out of patience shows before it happens: replies shrink to their first sentence. */
function curt(text: string): string {
  const m = text.match(/^.*?[.?!]+(?=\s|$)/);
  return m ? m[0] : text;
}

export function fill(template: string, thread: Thread, offer: number | null, issue = ''): string {
  return template
    .replaceAll('{issue}', issue)
    .replaceAll('{item}', ITEMS[thread.itemId].name)
    .replaceAll('{price}', `$${thread.person.price}`)
    .replaceAll('{offer}', offer === null ? '' : `$${offer}`)
    .replaceAll('{kin}', KIN[thread.person.face % KIN.length]);
}

function styled(thread: Thread, template: string, offer: number | null): string {
  const text = fill(template, thread, offer);
  return applyStyle(thread.person.patience <= 2 ? curt(text) : text, thread.person.style);
}

function theirLine(thread: Thread, bucket: LineBucket, rng: PRNG, offer: number | null): string {
  return styled(thread, rng.pick(ARCHETYPES[thread.person.archetype].lines[bucket]), offer);
}

export function offerFor(thread: Thread, tactic: Tactic): number | null {
  const { price, ask, role } = thread.person;
  if (tactic === 'accept') return price;
  if (tactic === 'firm') return thread.lastOffer;
  if (tactic === 'split') return thread.lastOffer === null ? null : roundPrice((thread.lastOffer + price) / 2);
  if (role === 'seller') {
    if (tactic === 'lowball') return roundPrice(price * 0.55);
    if (tactic === 'fair') return roundPrice(price * 0.85);
  } else {
    if (tactic === 'lowball') return Math.max(ask, price);
    if (tactic === 'fair') return roundPrice(price + Math.max(0, ask - price) * 0.6);
  }
  return null;
}

const TICKS: Partial<Record<Tactic, number>> = { stall: 2 };

function pendingQuestion(thread: Thread): Question | null {
  if (thread.pending?.kind !== 'question') return null;
  const id = thread.pending.id;
  return ARCHETYPES[thread.person.archetype].questions.find((q) => q.id === id) ?? null;
}

function pendingTangent(thread: Thread): Tangent | null {
  if (thread.pending?.kind !== 'tangent') return null;
  const id = thread.pending.id;
  return ARCHETYPES[thread.person.archetype].tangents.find((t) => t.id === id) ?? null;
}

/** The reply menu. Deterministic: the line shown is the line that gets sent. */
export function tacticOptions(thread: Thread, ctx: HaggleContext): TacticOption[] {
  const p = thread.person;
  const { cash, scenes } = ctx;
  const closed = thread.outcome !== 'open' ? 'thread closed' : '';
  const base = { offer: null, enabled: closed === '', why: closed, ticks: 1, wide: true };

  const q = pendingQuestion(thread);
  if (q) {
    const level = scenes[q.scene].level;
    const offered = q.answers.map((a, i) => ({ a, i })).filter(({ a }) => RARITY_LEVEL[a.rarity] <= level);
    // Rotate so the right answer is not always in the same slot.
    const shift = p.face % offered.length;
    return [...offered.slice(shift), ...offered.slice(0, shift)].map(({ a, i }) => ({
      ...base, key: `ans:${i}`, label: a.text.toUpperCase(), line: `${a.text}.`,
    }));
  }
  const tan = pendingTangent(thread);
  if (tan) {
    return [
      { ...base, key: 'indulge', label: `LISTEN (${tan.ticks * TICK_MINUTES} MIN)`, line: TANGENT_REPLIES.indulge[p.face % 2], ticks: tan.ticks },
      { ...base, key: 'cut', label: 'CUT IT SHORT', line: TANGENT_REPLIES.cut[p.face % 2] },
    ];
  }

  const react: Tactic[] = p.role === 'seller' ? SELLER_TACTICS : BUYER_TACTICS;
  return [...react, 'accept' as const, 'walk' as const, 'report' as const].map((tactic, i) => {
    const offer = offerFor(thread, tactic);
    let why = closed;
    if (!why && (tactic === 'split' || tactic === 'firm') && thread.lastOffer === null) why = 'name a number first';
    else if (!why && tactic === 'split' && offer !== null && (p.role === 'seller' ? offer >= p.price : offer <= p.price)) why = 'nothing left to split';
    else if (!why && p.role === 'seller' && offer !== null && offer > cash) why = 'not enough cash';
    else if (!why && p.role === 'seller' && offer !== null && !ctx.room) why = 'no room for it';
    else if (!why && tactic === 'flaw' && ctx.issue === null) why = "you can't see anything wrong with it";
    const bank = PLAYER_LINES[p.role][tactic] ?? ['...'];
    const line = fill(bank[(thread.log.length + i) % bank.length], thread, offer, ctx.issue ?? '');
    const ticks = TICKS[tactic] ?? 1;
    const name = TACTIC_LABELS[p.role][tactic];
    const label = offer !== null && tactic !== 'accept' ? `${name} $${offer}` : name;
    return { key: tactic, label, offer, enabled: why === '', why, line, ticks, wide: false };
  });
}

export function openingLine(thread: Thread, rng: PRNG): string {
  return theirLine(thread, 'open', rng, null);
}

/** What they send when you leave them waiting. */
export function nudgeLine(thread: Thread, rng: PRNG): string {
  return theirLine(thread, 'nudge', rng, null);
}

/** A line that is not from an archetype's bank, said in their typing style. */
export function inVoice(thread: Thread, template: string, offer: number | null): string {
  return applyStyle(fill(template, thread, offer), thread.person.style);
}

export interface Said { from: 'you' | 'them' | 'system'; text: string; tone?: Tone }

export interface StepResult {
  /** Ticks this exchange cost the player. */
  ticks: number;
  /** Lines to append, in order. The caller stamps them with the clock. */
  said: Said[];
  /** Change to the player's seller rating. */
  rep: number;
  /** Scene experience earned. */
  xp: { scene: SceneId; amount: number } | null;
}

/** They may follow a reply with a question or a ramble of their own. */
export function maybeDigress(thread: Thread, rng: PRNG, said: Said[], scale = 1): void {
  if (thread.outcome !== 'open' || thread.pending) return;
  const a = ARCHETYPES[thread.person.archetype];
  const q = a.questions.find((x) => !thread.used.includes(x.id));
  if (q && rng.bool(a.questionChance * scale)) {
    thread.used.push(q.id);
    thread.pending = { kind: 'question', id: q.id };
    said.push({ from: 'them', text: styled(thread, q.ask, null) });
    return;
  }
  const t = a.tangents.find((x) => !thread.used.includes(x.id));
  if (t && rng.bool(a.tangentChance * scale)) {
    thread.used.push(t.id);
    thread.pending = { kind: 'tangent', id: t.id };
    said.push({ from: 'them', text: styled(thread, t.line, null) });
  }
}

/**
 * One exchange: the player's reply, then the other side's reaction.
 * Mutates the thread and its person; cash, stock and rep are the caller's job.
 */
export function step(thread: Thread, opt: TacticOption, rng: PRNG, ctx: HaggleContext): StepResult {
  const p = thread.person;
  /** Charm: respect you earn comes faster. Respect you lose is unchanged. */
  const earned = (v: number): number => (v > 0 ? Math.round(v * (1 + CHARM_RESPECT * ctx.charm)) : v);
  const arch = ARCHETYPES[p.archetype];
  const said: Said[] = [{ from: 'you', text: opt.line }];
  const out: StepResult = { ticks: opt.ticks, said, rep: 0, xp: null };
  if (thread.outcome !== 'open' || !opt.enabled) return { ticks: 0, said: [], rep: 0, xp: null };
  const realBefore = p.realOne;

  const close = (outcome: Thread['outcome'], bucket: LineBucket | null, note: string, tone: Tone = 'plain'): StepResult => {
    if (bucket) said.push({ from: 'them', text: theirLine(thread, bucket, rng, opt.offer) });
    thread.outcome = outcome;
    thread.pending = null;
    said.push({ from: 'system', text: note, tone });
    return out;
  };
  /** Ends the thread if they have had enough. */
  const fedUp = (): StepResult | null => {
    if (p.mood <= -3 || p.realOne <= 0) return close('blocked', 'block', `${p.name} blocked you.`, 'bad');
    if (p.patience <= 0) return close('ghosted', null, 'Seen. No reply.', 'bad');
    return null;
  };
  const noteRealOne = (): void => {
    if (realBefore < REAL_ONE_HIGH && p.realOne >= REAL_ONE_HIGH) said.push({ from: 'system', text: `${p.name} thinks you're a real one.`, tone: 'rare' });
    if (realBefore > REAL_ONE_LOW && p.realOne <= REAL_ONE_LOW && thread.outcome === 'open') said.push({ from: 'system', text: `${p.name} has you pegged as a tourist.`, tone: 'bad' });
  };

  // --- Answering their question -------------------------------------------------------------
  const q = pendingQuestion(thread);
  if (q) {
    const a = q.answers[Number(opt.key.slice(4))];
    const gain = earned(RARITY_REAL[a.rarity]);
    p.realOne = clamp(p.realOne + gain, 0, 100);
    if (a.rarity === 'insult') p.mood = clamp(p.mood - 2, -3, 3);
    if (gain > 0) p.mood = clamp(p.mood + 1, -3, 3);
    thread.pending = null;
    const deep = a.rarity === 'rare' || a.rarity === 'superRare';
    const tone: Tone = gain < 0 ? 'bad' : deep ? 'rare' : 'good';
    said.push({ from: 'system', text: `${RARITY_LABEL[a.rarity]} ANSWER  ${gain > 0 ? '+' : ''}${gain} RESPECT`, tone });
    const reply = a.rarity === 'insult' ? q.replies.insult : a.rarity === 'wrong' ? q.replies.wrong : deep ? q.replies.great : q.replies.good;
    const end = fedUp();
    if (end) return end;
    said.push({ from: 'them', text: styled(thread, reply, null) });
    if (gain > 0) out.xp = { scene: q.scene, amount: a.rarity === 'superRare' ? 3 : deep ? 2 : 1 };
    noteRealOne();
    return out;
  }

  // --- Their tangent ------------------------------------------------------------------------
  const tan = pendingTangent(thread);
  if (tan) {
    thread.pending = null;
    if (opt.key === 'indulge') {
      p.mood = clamp(p.mood + 1, -3, 3);
      p.realOne = clamp(p.realOne + earned(12), 0, 100);
      said.push({ from: 'system', text: `${tan.ticks * TICK_MINUTES} minutes later...` });
      said.push({ from: 'them', text: styled(thread, tan.indulge, null) });
      if (tan.scene) out.xp = { scene: tan.scene, amount: 2 };
    } else {
      p.mood = clamp(p.mood - 1, -3, 3);
      p.realOne = clamp(p.realOne - 4, 0, 100);
      const end = fedUp();
      if (end) return end;
      said.push({ from: 'them', text: styled(thread, tan.cut, null) });
    }
    noteRealOne();
    return out;
  }

  const tactic = opt.key as Tactic;

  if (tactic === 'report') {
    if (arch.scam && ctx.reportPays) { out.rep = 1; return close('reported', null, 'Palbook removed the account. Rep +1.', 'good'); }
    if (arch.scam) return close('reported', null, 'Palbook removed the account.', 'good');
    out.rep = -1;
    return close('blocked', 'block', 'False report. Rep -1.', 'bad');
  }

  if (tactic === 'accept') {
    thread.dealPrice = p.price;
    if (arch.scam) return close('scammed', 'deal', 'The payment never clears. Scammed.', 'bad');
    return close('agreed', 'deal', `Agreed at $${p.price}. Set up the meetup.`, 'good');
  }

  if (tactic === 'walk') {
    const limit = effectiveLimit(p);
    const comeBack = !arch.scam && !thread.calledBack && p.mood >= 0 && p.price !== limit && rng.bool(0.35 + 0.15 * p.mood);
    if (!comeBack) return close('walked', null, 'You walked away.');
    thread.calledBack = true;
    p.price = roundPrice(p.price + (limit - p.price) * 0.45);
    said.push({ from: 'them', text: theirLine(thread, 'callback', rng, null) });
    thread.lastTactic = 'walk';
    return out;
  }

  // --- Scammers do not negotiate; they push the script ---------------------------------------
  if (arch.scam) {
    p.patience -= 1;
    thread.lastTactic = tactic;
    if (p.patience <= 0) return close('ghosted', null, 'This account no longer exists.', 'bad');
    const sweeten = tactic === 'lowball' || tactic === 'fair' || tactic === 'split';
    if (sweeten) p.price = roundPrice(p.price * 1.1);
    said.push({ from: 'them', text: theirLine(thread, sweeten ? 'counter' : tactic === 'firm' ? 'bad' : 'neutral', rng, opt.offer) });
    return out;
  }

  // --- A normal haggle turn ------------------------------------------------------------------
  const react = tactic as ReactTactic;
  const r = reactionFor(p.archetype, react);
  if (!r) return { ticks: 0, said: [], rep: 0, xp: null };
  const hot = p.hot.tactic === react;
  const soft = !hot && p.soft.tactic === react;
  if (hot) thread.sawHot = true;
  if (soft) thread.sawSoft = true;
  const combo = COMBOS.find((c) => c.prev === thread.lastTactic && c.next === react) ?? null;
  // Saying the same thing twice in a row wears thin: it costs more and moves them less.
  const repeat = thread.lastTactic === react;
  // Reaching for the reply they love straight away, with no misstep first: you know this person.
  const opener = soft && !thread.sawHot && (thread.moves ?? 0) < SOFT.openerMoves && !thread.used.includes('opener');
  if (opener) thread.used.push('opener');
  thread.moves = (thread.moves ?? 0) + 1;

  p.mood = clamp(p.mood + r.mood + (hot ? HOT.mood : 0) + (soft ? SOFT.mood : 0) + (combo?.mood ?? 0), -3, 3);
  p.patience += r.patience - (repeat ? 1 : 0) + (hot ? HOT.patience : 0) + (soft ? SOFT.patience : 0);
  p.realOne = clamp(p.realOne + earned(r.real) + rng.int(-2, 2) + (hot ? HOT.real : 0) + (soft ? earned(SOFT.real) : 0), 0, 100);
  // The first real flaw you name moves their floor: they know you know.
  if (react === 'flaw' && !thread.used.includes('flaw-cut')) {
    thread.used.push('flaw-cut');
    p.limit = roundPrice(p.limit * (1 - FLAW_FLOOR_CUT));
  }
  thread.lastTactic = react;
  if (opt.offer !== null) thread.lastOffer = opt.offer;

  const end = fedUp();
  if (end) return end;

  const limit = effectiveLimit(p);
  let concede = r.concede * (repeat ? 0.5 : 1) * (combo?.concedeMul ?? 1) * (1 + 0.15 * p.mood) * rng.range(0.85, 1.15);
  if (soft) concede += SOFT.concedeAdd + (opener ? SOFT.opener : 0);
  if (hot) concede *= HOT.concedeMul;
  concede *= ctx.concede;
  const before = p.price;
  p.price = roundPrice(p.price + (limit - p.price) * clamp(concede, 0, 1));
  const moved = p.price !== before;

  if (opt.offer !== null && (p.role === 'seller' ? opt.offer >= p.price : opt.offer <= p.price)) {
    thread.dealPrice = opt.offer;
    p.price = opt.offer;
    noteRealOne();
    return close('agreed', 'deal', `Agreed at $${opt.offer}. Set up the meetup.`, 'good');
  }

  const bucket: LineBucket = hot ? 'hot' : soft ? 'soft' : r.mood < 0 ? 'bad' : moved ? 'counter' : r.mood > 0 ? 'warm' : 'neutral';
  said.push({ from: 'them', text: theirLine(thread, bucket, rng, opt.offer) });
  if (combo) said.push({ from: 'system', text: combo.note, tone: combo.concedeMul >= 1 ? 'good' : 'bad' });
  if (opener && moved) said.push({ from: 'system', text: OPENER_NOTE, tone: 'good' });

  // Their own play, if they have one for this moment.
  const pushed = react === 'lowball' || react === 'firm' || react === 'flaw';
  const move = arch.moves.find((m) => !thread.used.includes(m.id)
    && (m.when === 'any' || (m.when === 'concede' && moved) || (m.when === 'pushed' && pushed)) && rng.bool(m.chance));
  if (move) {
    thread.used.push(move.id);
    p.mood = clamp(p.mood + (move.mood ?? 0), -3, 3);
    p.patience += move.patience ?? 0;
    p.realOne = clamp(p.realOne + (move.real ?? 0), 0, 100);
    if (move.priceBack && moved) p.price = roundPrice(p.price + (before - p.price) * move.priceBack);
    said.push({ from: 'them', text: styled(thread, rng.pick(move.lines), opt.offer) });
    const end2 = fedUp();
    if (end2) return end2;
  } else {
    maybeDigress(thread, rng, said);
  }
  noteRealOne();
  return out;
}
