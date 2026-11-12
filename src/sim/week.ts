import { LANDLORD_NAME, LANDLORD_NOTES } from '../content/lines/landlord.ts';
import { RELICS } from '../content/relics.ts';
import { RENT } from '../content/run.ts';
import { SUNDAY } from '../content/weekend.ts';
import { dayOver, foldLedger, nextDay } from './game.ts';
import { activeCombos, grantRelic, rollRelics } from './relics.ts';
import type { GameState } from './types.ts';
import { comboNews, news } from './world.ts';

/** The end of a day, and the end of a week: rent, the relic the landlord hands over, and how a run ends. */

export function rentDueTonight(state: GameState): boolean {
  return state.day % 7 === SUNDAY;
}

const landlord = (state: GameState, line: string, tone: 'plain' | 'bad' | 'good'): void => {
  news(state, `${LANDLORD_NAME}: ${line.replaceAll('{rent}', `$${state.rent}`)}`, tone);
};

/**
 * Go to bed. Any night but Sunday that is just tomorrow. On Sunday the landlord comes first: short
 * and the run is over; paid and he hands you a choice of relics, unless that was the last rent.
 */
export function endDay(state: GameState): boolean {
  if (state.phase !== 'play' || !dayOver(state) || state.meeting || state.dive) return false;
  if (!rentDueTonight(state)) { nextDay(state); return true; }
  if (state.cash < state.rent) {
    foldLedger(state);
    landlord(state, LANDLORD_NOTES.evicted, 'bad');
    state.phase = 'evicted';
    return true;
  }
  state.cash -= state.rent;
  state.weeksPaid += 1;
  if (state.weeksPaid >= RENT.length) {
    foldLedger(state);
    landlord(state, LANDLORD_NOTES.paidLast, 'good');
    state.phase = 'won';
    return true;
  }
  state.rent = RENT[state.weeksPaid];
  const offer = rollRelics(state);
  if (offer.length === 0) {
    nextDay(state);
    landlord(state, LANDLORD_NOTES.noRelic, 'plain');
    return true;
  }
  state.offer = offer;
  state.phase = 'relic';
  return true;
}

/** Take one of the relics on the table. Then it is Monday. */
export function takeRelic(state: GameState, id: string): boolean {
  const had = activeCombos(state).map((c) => c.id);
  if (state.phase !== 'relic' || !state.offer?.includes(id) || !grantRelic(state, id)) return false;
  state.offer = null;
  state.phase = 'play';
  nextDay(state);
  news(state, `You took the ${RELICS[id].name}. ${RELICS[id].text}`, 'rare');
  comboNews(state, had);
  return true;
}
