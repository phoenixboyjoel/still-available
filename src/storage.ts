// pfs: ts/Save @ 2026-11-10 (rev a9ac9f9) — the storage rules only; what is stored is this game's own (src/sim/save.ts).

/**
 * Where things are kept between visits: three save slots, the collection log, and the sound
 * switch. Every access is wrapped: with storage blocked or full the game keeps a copy in memory
 * and carries on, and a save that will not load is moved aside under `.broken` rather than thrown away.
 */

const KEY = 'still-available.run.v1';
export const SLOTS = 3;
const memory: (string | null)[] = Array.from({ length: SLOTS }, () => null);
const slotKey = (slot: number): string => `${KEY}.slot${slot}`;

/** Before there were slots there was one save. It becomes slot 1 the first time anyone looks. */
function adoptOldSave(): void {
  try {
    const old = localStorage.getItem(KEY);
    if (old === null) return;
    if (localStorage.getItem(slotKey(0)) === null) localStorage.setItem(slotKey(0), old);
    localStorage.removeItem(KEY);
  } catch { /* nothing to adopt */ }
}

export function loadRun(slot: number): string | null {
  adoptOldSave();
  try { return localStorage.getItem(slotKey(slot)) ?? memory[slot]; } catch { return memory[slot]; }
}

export function storeRun(slot: number, text: string): void {
  memory[slot] = text;
  try { localStorage.setItem(slotKey(slot), text); } catch { /* private mode or quota: the in-memory copy stands */ }
}

export function clearRun(slot: number): void {
  memory[slot] = null;
  try { localStorage.removeItem(slotKey(slot)); } catch { /* nothing to clear */ }
}

/** Move a save that would not load out of the way, keeping it for a look later. */
export function quarantineRun(slot: number): void {
  try {
    const bad = localStorage.getItem(slotKey(slot));
    if (bad !== null) localStorage.setItem(`${slotKey(slot)}.broken`, bad);
  } catch { /* best effort */ }
  clearRun(slot);
}

const LOG_KEY = 'still-available.log.v1';
let logMemory: string | null = null;

/** The collection log as text. What is in it is `src/collection.ts`'s business. */
export function loadLogText(): string | null {
  try { return localStorage.getItem(LOG_KEY) ?? logMemory; } catch { return logMemory; }
}

export function storeLogText(text: string): void {
  logMemory = text;
  try { localStorage.setItem(LOG_KEY, text); } catch { /* the in-memory copy stands */ }
}

const MUTE_KEY = 'still-available.muted';

export function loadMuted(): boolean {
  try { return localStorage.getItem(MUTE_KEY) === '1'; } catch { return false; }
}

export function storeMuted(muted: boolean): void {
  try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch { /* it will just be on again next time */ }
}
