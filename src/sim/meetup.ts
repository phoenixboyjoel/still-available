import { ARCHETYPES, reactionFor } from '../content/archetypes.ts';
import { ITEMS } from '../content/items.ts';
import { MEET_LINES, MEET_NOTES, STAY_OFFERS } from '../content/lines/meetup.ts';
import { HOME, MEET, MORNING_TICK, SLOT_TICKS, TRAVEL, ZONES } from '../content/town.ts';
import { REAL_ONE_HIGH, inVoice, roundPrice } from './negotiation.ts';
import { relicMul, relicSum } from './relics.ts';
import { aThing, claimedWorth, feedTiers, fitsIn, inspect, rollGoods, worth } from './stock.ts';
import { TICK_MINUTES, TICKS_PER_DAY } from './types.ts';
import type { GameState, Habits, Meeting, MeetOption, Meetup, OwnedItem, SlotOption, Thread } from './types.ts';
import { acquire, advance, gainScene, gainStat, meetupGrace, news, note, releaseStock, say, settle } from './world.ts';

/** Town commands: fixing a time, driving, and the scene at the door. */

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
const clock = (tick: number): string => {
  const mins = 8 * 60 + tick * TICK_MINUTES;
  return `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
};
/** What a seller who asks you to stay tends to have lying around: decent, dusty, honestly described. */
const BACK_ROOM: Habits = { over: 0, under: 0, fake: 0, dirty: 0.6, cond: [0, 2, 4, 2] };

export function zoneName(id: string): string {
  return ZONES.find((z) => z.id === id)?.name ?? id;
}

/** Driving time between two zones, in ticks. Zero if you are already there. */
export function travelTicks(state: GameState, from: string, to: string): number {
  if (from === to) return 0;
  const a = ZONES.find((z) => z.id === from), b = ZONES.find((z) => z.id === to);
  if (!a || !b) return TRAVEL.maxTicks;
  const raw = clamp(Math.round(Math.hypot(a.x - b.x, a.y - b.y) / TRAVEL.pixelsPerTick), 1, TRAVEL.maxTicks);
  return Math.max(1, raw - (state.stats.hustle.level >= TRAVEL.hustleLevel ? 1 : 0) - relicSum(state, 'driveSave'));
}

export function meetupFor(state: GameState, threadId: number): Meetup | null {
  return state.meetups.find((m) => m.threadId === threadId && m.state === 'set') ?? null;
}

/** Whether the handover happens at your place: buyers come to you unless you offered to deliver. */
function isPickup(thread: Thread): boolean {
  return thread.person.role === 'buyer' && !thread.delivery;
}

function meetZone(thread: Thread): string {
  return isPickup(thread) ? HOME : thread.person.zone;
}

/** Times you can offer for an agreed deal. The first is the soonest either of you can get there. */
export function slotOptions(state: GameState, thread: Thread): SlotOption[] {
  if (thread.outcome !== 'agreed' || meetupFor(state, thread.id)) return [];
  const zone = meetZone(thread);
  // Whoever is travelling needs the drive; give it a tick of slack.
  const lead = (isPickup(thread) ? travelTicks(state, thread.person.zone, HOME) : travelTicks(state, state.zone, zone)) + 1;
  const soonest = state.tick + lead;
  const out: SlotOption[] = [];
  if (soonest <= TICKS_PER_DAY - 2) out.push({ key: 'asap', label: `ASAP ${clock(soonest)}`, day: state.day, tick: soonest });
  for (const tick of SLOT_TICKS) {
    if (tick > soonest && out.length < 3) out.push({ key: `at:${tick}`, label: `TODAY ${clock(tick)}`, day: state.day, tick });
  }
  out.push({ key: 'tomorrow', label: `TOMORROW ${clock(MORNING_TICK)}`, day: state.day + 1, tick: MORNING_TICK });
  return out;
}

export function schedule(state: GameState, threadId: number, key: string): Meetup | null {
  const thread = state.threads.find((t) => t.id === threadId);
  if (!thread) return null;
  const slot = slotOptions(state, thread).find((s) => s.key === key);
  if (!slot) return null;
  const pickup = isPickup(thread);
  const m: Meetup = { id: state.nextId++, threadId, day: slot.day, tick: slot.tick, zone: meetZone(thread), pickup, state: 'set', rang: false };
  state.meetups.push(m);
  const when = `${slot.day === state.day ? 'today' : 'tomorrow'} at ${clock(slot.tick)}`;
  note(state, thread, pickup ? `They will come to you ${when}. Be home.` : `Meet in ${zoneName(m.zone)} ${when}.`, 'good');
  return m;
}

/** Why you cannot drive right now, or '' if you can. */
export function driveBlock(state: GameState, zone: string): string {
  if (state.meeting) return "you're in the middle of a meetup";
  if (state.dive) return "you're up to your elbows in a dumpster";
  if (state.zone === zone) return "you're already here";
  if (state.tick >= TICKS_PER_DAY) return 'day is over';
  return '';
}

/**
 * Drive somewhere. Leaving home, anything you promised to deliver today goes in the trunk if it
 * fits. Getting home, the trunk is unloaded onto the shelves as far as there is room.
 */
export function drive(state: GameState, zone: string): boolean {
  if (driveBlock(state, zone) !== '' || !ZONES.some((z) => z.id === zone)) return false;
  if (state.zone === HOME) {
    for (const m of state.meetups) {
      if (m.state !== 'set' || m.day !== state.day || m.pickup) continue;
      const t = state.threads.find((x) => x.id === m.threadId);
      const o = state.inventory.find((i) => i.uid === t?.stockUid);
      if (o && o.where === 'shelf' && fitsIn(state, o.itemId, 'trunk')) o.where = 'trunk';
    }
  }
  const ticks = travelTicks(state, state.zone, zone);
  state.zone = zone;
  state.ledger.driven += ticks;
  advance(state, ticks);
  if (zone === HOME) unload(state);
  return true;
}

function unload(state: GameState): void {
  const due = new Set(state.meetups.filter((m) => m.state === 'set' && !m.pickup).map((m) => state.threads.find((t) => t.id === m.threadId)?.stockUid));
  for (const o of state.inventory) {
    // While it is still in the trunk it does not count against the shelves, so this asks the right question.
    if (o.where === 'trunk' && !due.has(o.uid) && fitsIn(state, o.itemId, 'shelf')) o.where = 'shelf';
  }
}

/** Why a meetup cannot start right now, or '' if it can. */
export function meetBlock(state: GameState, m: Meetup): string {
  if (m.state !== 'set') return "it's over";
  if (state.meeting) return "you're already with someone";
  if (state.dive) return "you're up to your elbows in a dumpster";
  if (m.day !== state.day) return "that's tomorrow";
  if (state.zone !== m.zone) return m.pickup ? 'you need to be at home' : `you need to be in ${zoneName(m.zone)}`;
  const t = state.threads.find((x) => x.id === m.threadId);
  if (!t) return 'nobody to meet';
  if (t.person.role === 'buyer') {
    const o = state.inventory.find((i) => i.uid === t.stockUid);
    if (!o) return 'you no longer have it';
    if (!m.pickup && o.where !== 'trunk') return MEET_NOTES.leftAtHome.replace('{item}', ITEMS[o.itemId].name).replace(/\.$/, '');
  }
  return '';
}

function meetingThread(state: GameState): Thread | null {
  return state.threads.find((t) => t.id === state.meeting?.threadId) ?? null;
}

function them(state: GameState, t: Thread, lines: readonly string[], offer: number | null = null): void {
  say(state, t, { from: 'them', text: inVoice(t, state.rng.pick([...lines]), offer) });
}

function end(state: GameState, t: Thread, outcome: Thread['outcome']): void {
  const meeting = state.meeting!;
  const m = state.meetups.find((x) => x.id === meeting.meetupId);
  if (m) m.state = 'done';
  t.outcome = outcome;
  meeting.stage = 'over';
}

/** Turn up. If you are early you wait for the time. Then: are they even there? */
export function startMeeting(state: GameState, meetupId: number): boolean {
  const m = state.meetups.find((x) => x.id === meetupId);
  if (!m || meetBlock(state, m) !== '') return false;
  const t = state.threads.find((x) => x.id === m.threadId)!;
  if (state.tick < m.tick) advance(state, m.tick - state.tick);
  if (m.state !== 'set') return false; // something else took the item while you waited
  const p = t.person;
  const a = ARCHETYPES[p.archetype];
  const buying = p.role === 'seller';
  const friend = p.realOne >= REAL_ONE_HIGH;
  const meeting: Meeting = {
    meetupId: m.id, threadId: t.id, stage: 'door', from: t.log.length, price: t.dealPrice ?? p.price,
    doorPrice: null, pointed: false, funny: false, juicer: null, haulHome: false,
  };
  state.meeting = meeting;
  note(state, t, `${zoneName(m.zone)}, ${clock(state.tick)}.`);

  if (!friend && state.rng.bool(a.noShow * (m.pickup ? MEET.pickupNoShowMul : 1))) {
    advance(state, Math.min(MEET.noShowWait, Math.max(0, TICKS_PER_DAY - state.tick)));
    note(state, t, m.pickup ? MEET_NOTES.noShowHome : MEET_NOTES.noShowAway, 'bad');
    state.ledger.noShows += 1;
    end(state, t, 'ghosted');
    return true;
  }

  them(state, t, MEET_LINES[p.role].arrive);
  if (!friend && state.rng.bool(a.doorHaggle)) {
    const range = buying ? MEET.doorRaise : MEET.doorCut;
    meeting.doorPrice = roundPrice(meeting.price * state.rng.range(range[0], range[1]));
    if (meeting.doorPrice !== meeting.price) {
      them(state, t, buying ? MEET_LINES.seller.raise : MEET_LINES.buyer.cut, meeting.doorPrice);
      return true;
    }
    meeting.doorPrice = null;
  }
  proceed(state, t);
  return true;
}

/** Past the door: you look the thing over, or they count out the money. */
function proceed(state: GameState, t: Thread): void {
  const meeting = state.meeting!;
  meeting.doorPrice = null;
  if (t.person.role === 'seller') {
    meeting.stage = 'inspect';
    const seen = inspect(state, t.goods!);
    note(state, t, `On the table: ${seen.lines.join(' ')}`, seen.worse ? 'bad' : 'plain');
    return;
  }
  meeting.stage = 'cash';
  meeting.funny = !ARCHETYPES[t.person.archetype].scam && t.person.realOne < REAL_ONE_HIGH && meeting.price > 0 && state.rng.bool(MEET.funnyMoney);
  them(state, t, meeting.funny ? MEET_LINES.buyer.funny : MEET_LINES.buyer.cash);
  if (meeting.funny && state.stats.eye.level >= MEET.funnyEye) note(state, t, MEET_NOTES.funnyTell, 'bad');
}

const opt = (key: string, label: string, hint: string, why = ''): MeetOption => ({ key, label, enabled: why === '', why, hint });

/** What you can do at this point in the scene. */
export function meetOptions(state: GameState): MeetOption[] {
  const meeting = state.meeting;
  const t = meetingThread(state);
  if (!meeting || !t) return [];
  const buying = t.person.role === 'seller';
  const room = (itemId: string): string => (fitsIn(state, itemId, 'trunk') || fitsIn(state, itemId, 'shelf') ? '' : 'no room for it');
  const afford = (price: number, itemId: string): string => (price > state.cash ? 'not enough cash' : room(itemId));

  switch (meeting.stage) {
    case 'door': {
      const door = meeting.doorPrice ?? meeting.price;
      return [
        buying ? opt('take', `PAY $${door}`, 'Give in and pay the new price. You still get to look it over.', door > state.cash ? 'not enough cash' : '')
          : opt('take', `TAKE $${door}`, 'Give in and take the lower offer.'),
        opt('hold', `HOLD AT $${meeting.price}`, 'We agreed a price. Works more often when they like you.'),
        opt('walk', buying ? 'WALK AWAY' : 'SEND THEM OFF', 'No deal. The drive is wasted.'),
      ];
    }
    case 'inspect': {
      const seen = inspect(state, t.goods!);
      const point = meeting.pointed ? 'you already said it' : seen.worse ? '' : "it's as described";
      return [
        opt('pay', `PAY $${meeting.price}`, 'Hand over the cash and take it.', afford(meeting.price, t.itemId)),
        opt('point', 'POINT IT OUT', "It's not what the listing said. Ask for money off. Some people take that badly.", point),
        opt('walk', 'WALK AWAY', 'Leave without it. Nothing lost but the drive.'),
      ];
    }
    case 'cash':
      return [
        opt('hand', meeting.price > 0 ? `TAKE $${meeting.price}` : 'HAND IT OVER', 'Take the money and hand it over.'),
        opt('refuse', 'REFUSE THE CASH', "Something is off about the money. If you're wrong, it costs you Rep.", meeting.price > 0 ? '' : "there's no cash"),
        opt('walk', 'CALL IT OFF', "Keep the item. They won't be happy."),
      ];
    case 'stay':
      return [
        opt('stay', `STAY ${MEET.stayTicks / 4} HOURS`, 'Sink the afternoon. They might have something much better out back. Or just stories.',
          state.tick + MEET.stayTicks > TICKS_PER_DAY ? 'not enough day left' : ''),
        opt('leave', 'HEAD OFF', 'Thank them and go.'),
      ];
    case 'juicer': {
      const j = meeting.juicer!;
      return [
        opt('buy', `BUY $${j.price}`, `${inspect(state, j.goods).lines.join(' ')}`, afford(j.price, j.goods.itemId)),
        opt('pass', 'PASS', 'Leave it.'),
      ];
    }
    default:
      return [opt('leave', meeting.haulHome ? 'DRIVE IT HOME' : 'LEAVE', meeting.haulHome ? "It's on the roof. Straight home." : 'Back to the car.')];
  }
}

/** Do one thing in the scene. */
export function meetAct(state: GameState, key: string): boolean {
  const meeting = state.meeting;
  const t = meetingThread(state);
  if (!meeting || !t) return false;
  const choice = meetOptions(state).find((o) => o.key === key);
  if (!choice || !choice.enabled) return false;
  const p = t.person;
  const a = ARCHETYPES[p.archetype];
  const lines = MEET_LINES[p.role];
  const buying = p.role === 'seller';

  if (key === 'leave') {
    state.meeting = null;
    if (meeting.haulHome && state.zone !== HOME) drive(state, HOME);
    return true;
  }
  if (key === 'walk') {
    them(state, t, buying ? MEET_LINES.seller.walked : MEET_LINES.buyer.sentAway);
    end(state, t, 'walked');
    return true;
  }

  if (meeting.stage === 'door') {
    if (key === 'take') {
      meeting.price = meeting.doorPrice ?? meeting.price;
      t.dealPrice = meeting.price;
      proceed(state, t);
      return true;
    }
    // hold
    const chance = clamp(MEET.holdBase + MEET.holdPerMood * p.mood + (p.realOne - 50) / 200, 0.1, 0.95);
    if (state.rng.bool(chance)) {
      them(state, t, lines.holdWin, meeting.doorPrice);
      proceed(state, t);
    } else {
      them(state, t, lines.holdLose, meeting.doorPrice);
      end(state, t, 'walked');
    }
    return true;
  }

  if (meeting.stage === 'inspect') {
    if (key === 'point') {
      meeting.pointed = true;
      gainStat(state, t, 'eye', 1);
      const seen = inspect(state, t.goods!);
      const lean = reactionFor(p.archetype, 'flaw')?.concede ?? 0.2;
      if (state.rng.bool(clamp(MEET.pointBase + lean, 0.05, 0.95))) {
        const fair = roundPrice(meeting.price * clamp(seen.worth / claimedWorth(t.goods!) + 0.1, 0.3, 1));
        meeting.price = Math.min(fair, Math.max(0, meeting.price - 5));
        t.dealPrice = meeting.price;
        them(state, t, MEET_LINES.seller.pointWin, meeting.price);
      } else {
        p.mood = clamp(p.mood - 1, -3, 3);
        them(state, t, MEET_LINES.seller.pointLose, meeting.price);
      }
      return true;
    }
    // pay
    t.dealPrice = meeting.price;
    t.outcome = 'deal';
    them(state, t, MEET_LINES.seller.paid);
    settle(state, t);
    const m = state.meetups.find((x) => x.id === meeting.meetupId);
    if (m) m.state = 'done';
    const offers = STAY_OFFERS[p.archetype];
    if (offers && a.stay && state.tick + MEET.stayTicks <= TICKS_PER_DAY && state.rng.bool(a.stay)) {
      them(state, t, offers);
      meeting.stage = 'stay';
    } else meeting.stage = 'over';
    return true;
  }

  if (meeting.stage === 'cash') {
    const o = state.inventory.find((i) => i.uid === t.stockUid) as OwnedItem;
    if (key === 'refuse') {
      if (meeting.funny) {
        them(state, t, MEET_LINES.buyer.refusedFunny);
        note(state, t, MEET_NOTES.funnyDodged, 'good');
        gainStat(state, t, 'eye', 2);
      } else {
        them(state, t, MEET_LINES.buyer.refused);
        state.rep -= 1;
        note(state, t, MEET_NOTES.refusedReal, 'bad');
      }
      end(state, t, 'walked');
      return true;
    }
    // hand
    if (meeting.funny) {
      them(state, t, MEET_LINES.buyer.paid);
      state.inventory.splice(state.inventory.indexOf(o), 1);
      releaseStock(state, t.stockUid, t);
      note(state, t, MEET_NOTES.funnyTaken.replace('{item}', ITEMS[t.itemId].name), 'bad');
      end(state, t, 'scammed');
      return true;
    }
    t.dealPrice = meeting.price;
    them(state, t, MEET_LINES.buyer.paid);
    end(state, t, 'deal');
    settle(state, t);
    return true;
  }

  if (meeting.stage === 'stay') {
    advance(state, MEET.stayTicks);
    note(state, t, `${MEET.stayTicks / 4} hours later...`);
    p.realOne = clamp(p.realOne + MEET.stayRespect, 0, 100);
    gainStat(state, t, 'charm', 1);
    // The back room holds nothing dearer than the feed would show you this week.
    const open = feedTiers(state);
    const pool = Object.values(ITEMS).filter((i) => i.id !== t.itemId && open[i.tier - 1] > 0 && (a.scenes.length === 0 || a.scenes.includes(i.scene)));
    if (pool.length > 0 && state.rng.bool(MEET.juicerChance)) {
      const goods = rollGoods(state.rng, state.rng.pick(pool).id, BACK_ROOM);
      const price = Math.max(1, roundPrice(worth(goods) * state.rng.range(MEET.juicerPct[0], MEET.juicerPct[1]) * relicMul(state, 'buyMul')));
      meeting.juicer = { goods, price };
      // The offer line names the new item, not the one you came for.
      const line = state.rng.pick([...MEET_LINES.seller.juicer]).replaceAll('{item}', ITEMS[goods.itemId].name);
      say(state, t, { from: 'them', text: inVoice(t, line, price) });
      meeting.stage = 'juicer';
    } else {
      them(state, t, MEET_LINES.seller.stayTalk);
      note(state, t, MEET_NOTES.stayNothing, 'plain');
      gainScene(state, t, ITEMS[t.itemId].scene, 2);
      meeting.stage = 'over';
    }
    return true;
  }

  if (meeting.stage === 'juicer') {
    const j = meeting.juicer!;
    if (key === 'buy' && acquire(state, t, j.goods, j.price)) {
      them(state, t, MEET_LINES.seller.juicerPaid);
      news(state, `Picked up ${aThing(j.goods.itemId)} for $${j.price}.`, 'good');
    } else them(state, t, MEET_LINES.seller.juicerPass);
    meeting.stage = 'over';
    return true;
  }
  return false;
}

/** Meetups still to come, soonest first. */
export function agenda(state: GameState): Meetup[] {
  return state.meetups.filter((m) => m.state === 'set').sort((a, b) => a.day - b.day || a.tick - b.tick);
}

/** Whether a meetup can still be reached in time from where you are. */
export function reachable(state: GameState, m: Meetup): boolean {
  if (m.day !== state.day) return true;
  return state.tick + travelTicks(state, state.zone, m.zone) <= m.tick + meetupGrace(m);
}
