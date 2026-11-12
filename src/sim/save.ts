import { PRNG } from './prng.ts';
import type { GameState } from './types.ts';

/**
 * A run as text and back. Written each morning, so a run resumes at the start of a day with the
 * same dice it would have had. Where the text is kept is the caller's business.
 */

export const SAVE_VERSION = 4;

export function serialise(state: GameState): string {
  return JSON.stringify({ version: SAVE_VERSION, state: { ...state, rng: state.rng.getState() } });
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Null for anything that is not a run this build wrote: corrupt, from another version, or mid-scene. */
export function restore(text: string): GameState | null {
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return null; }
  if (!isRecord(raw) || raw.version !== SAVE_VERSION || !isRecord(raw.state)) return null;
  const s = raw.state;
  const words = s.rng;
  if (!Array.isArray(words) || words.length !== 4 || words.some((w) => typeof w !== 'number')) return null;
  for (const k of ['day', 'tick', 'cash', 'rent', 'rep', 'nextId', 'weeksPaid']) if (typeof s[k] !== 'number' || !Number.isFinite(s[k])) return null;
  for (const k of ['inventory', 'listings', 'threads', 'contacts', 'meetups', 'news', 'relics']) if (!Array.isArray(s[k])) return null;
  for (const k of ['scenes', 'stats', 'ledger', 'totals', 'upgrades']) if (!isRecord(s[k])) return null;
  if (typeof s.seed !== 'string' || typeof s.zone !== 'string' || typeof s.kit !== 'string' || s.phase !== 'play' || s.meeting !== null || s.dive !== null) return null;
  const rng = new PRNG(s.seed);
  rng.setState(words as number[]);
  // The shape was checked field by field above; the rest is data this build wrote itself.
  return { ...(s as unknown as GameState), rng };
}
