// pfs: ts/Save @ 2026-11-10 (rev a9ac9f9) — the storage rules only; what is stored is this game's own (src/sim/save.ts).

/**
 * Where the run in progress is kept between visits. One slot. Every access is wrapped: with
 * storage blocked or full the game keeps the save in memory and carries on, and a save that will
 * not load is moved aside under `.broken` rather than thrown away.
 */

const KEY = 'still-available.run.v1';
let memory: string | null = null;

export function loadRun(): string | null {
  try { return localStorage.getItem(KEY) ?? memory; } catch { return memory; }
}

export function storeRun(text: string): void {
  memory = text;
  try { localStorage.setItem(KEY, text); } catch { /* private mode or quota: the in-memory copy stands */ }
}

export function clearRun(): void {
  memory = null;
  try { localStorage.removeItem(KEY); } catch { /* nothing to clear */ }
}

const MUTE_KEY = 'still-available.muted';

export function loadMuted(): boolean {
  try { return localStorage.getItem(MUTE_KEY) === '1'; } catch { return false; }
}

export function storeMuted(muted: boolean): void {
  try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch { /* it will just be on again next time */ }
}

/** Move a save that would not load out of the way, keeping it for a look later. */
export function quarantineRun(): void {
  try {
    const bad = localStorage.getItem(KEY);
    if (bad !== null) localStorage.setItem(`${KEY}.broken`, bad);
  } catch { /* best effort */ }
  clearRun();
}
