// DRAFT — Joel edits. Kit names and card text are agent-drafted (project exception to the studio copy rule).
// What each kit starts with is a starting value: `npm run sim -- kits` shows how each one fares.

import type { SceneId, StatId } from '../sim/types.ts';
import { STARTER_STOCK } from './items.ts';
import { START_CASH } from './run.ts';

/** How a kit is earned. Checked against the save file's collection log, so it only ever needs doing once. */
export type KitUnlock =
  | { kind: 'weeks'; n: number }     // pay this many weeks of rent in one run
  | { kind: 'items'; n: number }     // own this many different things, ever
  | { kind: 'dealt'; who: string };  // close a deal with this kind of person

/** A way to start a run: what is in your pocket, on your shelves and in your head on the first Monday. */
export interface KitDef {
  id: string;
  /** 14 characters at most. */
  name: string;
  /** The card text. Four lines of 30 at most; the validator checks it. */
  text: string;
  cash: number;
  stock: string[];
  relics: string[];
  /** Scene and stat levels you start at, 0 to 3. */
  scenes: Partial<Record<SceneId, number>>;
  stats: Partial<Record<StatId, number>>;
  rep: number;
  unlock: KitUnlock | null;
  /** How to earn it, for the locked card. Two lines of 30. */
  unlockText: string;
}

const kit = (k: Partial<KitDef> & Pick<KitDef, 'id' | 'name' | 'text' | 'cash' | 'stock'>): KitDef =>
  ({ relics: [], scenes: {}, stats: {}, rep: 0, unlock: null, unlockText: '', ...k });

export const DEFAULT_KIT = 'junk';

export const KITS: Record<string, KitDef> = Object.fromEntries([
  kit({ id: 'junk', name: 'Box of Junk', cash: START_CASH, stock: STARTER_STOCK,
    text: 'The classic. A drill, a tube TV and $150. No favours, no excuses.' }),
  kit({ id: 'garage', name: "Dad's Garage", cash: 110, stock: ['toolbox', 'sockets', 'ladder'], relics: ['toolbox'], scenes: { tools: 1 },
    text: 'You got the garage. His tools to sell, his toolbox to fix things with, and not much cash.',
    unlock: { kind: 'weeks', n: 1 }, unlockText: "Pay a week's rent." }),
  kit({ id: 'crate', name: 'Crate Digger', cash: 90, stock: ['records', 'turntable'], scenes: { audioTech: 2 },
    text: 'You know audio cold. A crate of records, a turntable, and a lot of opinions.',
    unlock: { kind: 'dealt', who: 'gearEvangelist' }, unlockText: 'Close a deal with a Gear Evangelist.' }),
  kit({ id: 'talker', name: 'Smooth Talker', cash: 160, stock: [], relics: ['handshake'], stats: { charm: 2 },
    text: 'Nothing to sell. Just a firm handshake, a nice smile and $160.',
    unlock: { kind: 'items', n: 20 }, unlockText: 'Own 20 different things.' }),
  kit({ id: 'pockets', name: 'Deep Pockets', cash: 300, stock: [], rep: -4,
    text: 'A fat envelope, and a brand new account that nobody trusts yet.',
    unlock: { kind: 'weeks', n: 3 }, unlockText: "Pay three weeks' rent in one run." }),
].map((k) => [k.id, k]));
