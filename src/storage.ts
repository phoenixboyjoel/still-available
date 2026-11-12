// pfs: ts/Save @ 2026-11-10 (rev a9ac9f9) — the storage rules only; what is stored is this game's own (src/sim/save.ts).

/**
 * Where things are kept between visits: three save files, each with its own run in progress and
 * its own collection log, plus the sound switch. Every access is wrapped: with storage blocked or
 * full the game keeps a copy in memory and carries on, and a run that will not load is moved aside
 * under `.broken` rather than thrown away.
 */

export const FILES = 3;
const runKey = (file: number): string => `still-available.file${file}.run`;
const logKey = (file: number): string => `still-available.file${file}.log`;
const memory = new Map<string, string>();

function read(key: string): string | null {
  try { return localStorage.getItem(key) ?? memory.get(key) ?? null; } catch { return memory.get(key) ?? null; }
}
function write(key: string, text: string): void {
  memory.set(key, text);
  try { localStorage.setItem(key, text); } catch { /* private mode or quota: the in-memory copy stands */ }
}
function remove(key: string): void {
  memory.delete(key);
  try { localStorage.removeItem(key); } catch { /* nothing to clear */ }
}

let adopted = false;
/** Saves from before there were files: one run, then three slots sharing one log. They move into the files once. */
function adoptOldSaves(): void {
  if (adopted) return;
  adopted = true;
  try {
    const move = (from: string, to: string): void => {
      const old = localStorage.getItem(from);
      if (old === null) return;
      if (localStorage.getItem(to) === null) localStorage.setItem(to, old);
      localStorage.removeItem(from);
    };
    move('still-available.run.v1', runKey(0));
    for (let i = 0; i < FILES; i++) move(`still-available.run.v1.slot${i}`, runKey(i));
    move('still-available.log.v1', logKey(0));
  } catch { /* nothing to adopt */ }
}

export function loadRun(file: number): string | null { adoptOldSaves(); return read(runKey(file)); }
export function storeRun(file: number, text: string): void { write(runKey(file), text); }
export function clearRun(file: number): void { remove(runKey(file)); }

/** Move a run that would not load out of the way, keeping it for a look later. */
export function quarantineRun(file: number): void {
  const bad = read(runKey(file));
  if (bad !== null) write(`${runKey(file)}.broken`, bad);
  clearRun(file);
}

/** A file's collection log as text. What is in it is `src/collection.ts`'s business. */
export function loadLogText(file: number): string | null { adoptOldSaves(); return read(logKey(file)); }
export function storeLogText(file: number, text: string): void { write(logKey(file), text); }

/** Wipe a save file: its run and everything it ever collected. */
export function eraseFile(file: number): void { remove(runKey(file)); remove(logKey(file)); }

const PICTURE_KEY = 'still-available.picture';

/** The picture setting you last chose with F2, or null if you never have. */
export function loadPicture(): string | null {
  try { return localStorage.getItem(PICTURE_KEY); } catch { return null; }
}

export function storePicture(quality: string): void {
  try { localStorage.setItem(PICTURE_KEY, quality); } catch { /* it will just be the default next time */ }
}

const MUTE_KEY = 'still-available.muted';

export function loadMuted(): boolean {
  try { return localStorage.getItem(MUTE_KEY) === '1'; } catch { return false; }
}

export function storeMuted(muted: boolean): void {
  try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch { /* it will just be on again next time */ }
}
