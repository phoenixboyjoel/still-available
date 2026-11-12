import { ARCHETYPES } from './content/archetypes.ts';
import { ITEMS } from './content/items.ts';
import type { KitDef } from './content/kits.ts';
import { REGULARS } from './content/regulars.ts';
import { RELICS } from './content/relics.ts';
import { UPGRADES } from './content/upgrades.ts';
import type { GameState } from './sim/types.ts';

/**
 * The collection log: what you have ever had your hands on, across every run. It only reads the
 * game; nothing here changes a run. Everything `collect` records is a fact that stays true however
 * many times it looks (a thing was owned, a best price, a furthest week), so looking twice, or
 * again after a reload, never counts anything twice. The three tallies are bumped by the caller,
 * once, when a run starts or ends.
 */
export interface CollectionLog {
  version: 1;
  /** Present once you have owned one. `best` is the most anyone paid you for one. */
  items: Record<string, { sold: boolean; best: number }>;
  /** Present once one of them has messaged you or you them. */
  people: Record<string, { dealt: boolean; blocked: boolean; reported: boolean; scammed: boolean }>;
  /** The cast, by id. Present once you have talked. `hates` and `loves` are true once you have seen it happen. */
  regulars: Record<string, { dealt: boolean; blocked: boolean; hates: boolean; loves: boolean }>;
  relics: string[];
  upgrades: string[];
  runs: number;
  wins: number;
  evictions: number;
  /** Most weeks of rent paid in one run, and the most cash ever held. */
  bestWeeks: number;
  bestCash: number;
}

export function emptyLog(): CollectionLog {
  return { version: 1, items: {}, people: {}, regulars: {}, relics: [], upgrades: [], runs: 0, wins: 0, evictions: 0, bestWeeks: 0, bestCash: 0 };
}

/** Write down anything new in this run. True if the log changed. */
export function collect(log: CollectionLog, state: GameState): boolean {
  let changed = false;
  const own = (itemId: string): { sold: boolean; best: number } => {
    if (!log.items[itemId]) { log.items[itemId] = { sold: false, best: 0 }; changed = true; }
    return log.items[itemId];
  };
  for (const o of state.inventory) own(o.itemId);
  for (const t of state.threads) {
    const id = t.person.archetype;
    if (!log.people[id]) { log.people[id] = { dealt: false, blocked: false, reported: false, scammed: false }; changed = true; }
    const p = log.people[id];
    const flag = t.outcome === 'deal' ? 'dealt' : t.outcome === 'blocked' ? 'blocked' : t.outcome === 'reported' ? 'reported' : t.outcome === 'scammed' ? 'scammed' : null;
    if (flag && !p[flag]) { p[flag] = true; changed = true; }
    const who = t.person.regular;
    if (who) {
      if (!log.regulars[who]) { log.regulars[who] = { dealt: false, blocked: false, hates: false, loves: false }; changed = true; }
      const r = log.regulars[who];
      const learn = (k: 'dealt' | 'blocked' | 'hates' | 'loves', on: boolean): void => { if (on && !r[k]) { r[k] = true; changed = true; } };
      learn('dealt', t.outcome === 'deal'); learn('blocked', t.outcome === 'blocked'); learn('hates', t.sawHot === true); learn('loves', t.sawSoft === true);
    }
    if (t.outcome !== 'deal') continue;
    const item = own(t.itemId);
    if (t.person.role === 'buyer') {
      const price = t.dealPrice ?? 0;
      if (!item.sold || price > item.best) { item.sold = true; item.best = Math.max(item.best, price); changed = true; }
    }
  }
  for (const id of state.relics) if (!log.relics.includes(id)) { log.relics.push(id); changed = true; }
  for (const [id, level] of Object.entries(state.upgrades)) if (level > 0 && !log.upgrades.includes(id)) { log.upgrades.push(id); changed = true; }
  if (state.weeksPaid > log.bestWeeks) { log.bestWeeks = state.weeksPaid; changed = true; }
  if (state.cash > log.bestCash) { log.bestCash = state.cash; changed = true; }
  return changed;
}

/** Whether this save file has earned a kit. */
export function kitUnlocked(log: CollectionLog, kit: KitDef): boolean {
  const u = kit.unlock;
  if (!u) return true;
  if (u.kind === 'weeks') return log.bestWeeks >= u.n;
  if (u.kind === 'items') return Object.keys(log.items).filter((id) => id in ITEMS).length >= u.n;
  return log.people[u.who]?.dealt === true;
}

export interface CollectionCount { have: number; of: number }

/** How much of each shelf of the collection is filled. Ids the game no longer has are not counted. */
export function collectionCounts(log: CollectionLog): Record<'items' | 'people' | 'regulars' | 'relics' | 'upgrades', CollectionCount> {
  const count = (have: string[], all: Record<string, unknown>): CollectionCount => ({ have: have.filter((id) => id in all).length, of: Object.keys(all).length });
  return {
    items: count(Object.keys(log.items), ITEMS),
    people: count(Object.keys(log.people), ARCHETYPES),
    regulars: count(Object.keys(log.regulars), REGULARS),
    relics: count(log.relics, RELICS),
    upgrades: count(log.upgrades, UPGRADES),
  };
}

export function serialiseLog(log: CollectionLog): string {
  return JSON.stringify(log);
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const count = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0);
const names = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

/** A log from text. Anything missing or mangled is dropped piece by piece; the rest is kept. */
export function restoreLog(text: string | null): CollectionLog {
  const log = emptyLog();
  let raw: unknown;
  try { raw = text === null ? null : JSON.parse(text); } catch { return log; }
  if (!isRecord(raw) || raw.version !== 1) return log;
  if (isRecord(raw.items)) {
    for (const [id, v] of Object.entries(raw.items)) if (isRecord(v)) log.items[id] = { sold: v.sold === true, best: count(v.best) };
  }
  if (isRecord(raw.people)) {
    for (const [id, v] of Object.entries(raw.people)) {
      if (isRecord(v)) log.people[id] = { dealt: v.dealt === true, blocked: v.blocked === true, reported: v.reported === true, scammed: v.scammed === true };
    }
  }
  if (isRecord(raw.regulars)) {
    for (const [id, v] of Object.entries(raw.regulars)) {
      if (isRecord(v)) log.regulars[id] = { dealt: v.dealt === true, blocked: v.blocked === true, hates: v.hates === true, loves: v.loves === true };
    }
  }
  log.relics = names(raw.relics);
  log.upgrades = names(raw.upgrades);
  log.runs = count(raw.runs); log.wins = count(raw.wins); log.evictions = count(raw.evictions);
  log.bestWeeks = count(raw.bestWeeks); log.bestCash = count(raw.bestCash);
  return log;
}
