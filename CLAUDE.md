# STILL AVAILABLE? (working title)

Engine: Vite + TypeScript + three.js (no other runtime libraries) - Repo: `C:\PFS\projects\still-available` - Vault note: TODO(joel): no project code or vault note assigned yet

Marketplace-flipping roguelike. Design and build order: `docs/DESIGN.md`. Build state: step 1 of 7 done
(the desk and one deal).

## Run

- `npm run dev` — http://localhost:5191 (strict port). `?seed=NAME` fixes the run, `?q=low|medium|high`
  picks the render preset, F2 cycles it.
- `npm run test` — sim tests. `npm run typecheck`. `npm run build`.

## After every change

Run `npm run typecheck` and `npm run test`, then play the changed feature in the browser.
`window.game` is the debug hook: `game.state`, `game.click(x, y)` and `game.key(k)` in 480x270 screen
coordinates, `game.fps`, `game.desk.view`. Wait a second after an edit before driving the page: Vite
reloads it and wipes the run.

## Rules of this codebase

- `src/sim` is the only code that changes cash, time, mood or prices. It never imports three or
  anything from `src/render`, `src/ui`, `src/screens`. Screens read state and send commands.
- Every random roll goes through `state.rng` (seeded). No `Math.random` in the sim.
- Numbers live in `src/content/*.ts`, never in line banks or UI code.
- All art is made in code (`src/art`): `PixelBuf` holds a palette index and a height per pixel. Use
  only the 24 colours in `palette.ts`; the renderer snaps to them anyway. Text is drawn FLAT so it
  never dithers.
- The screen is 480x270. Font is 6px advance, 10px line. Check that text fits before adding it.
- Character lines are agent-drafted by Joel's explicit exception to the studio copy rule (2026-11-10).
  Every bank file starts with `DRAFT — Joel edits`. Keep that header until he removes it. Title,
  store-page copy and real prices are still `TODO(joel)`.
- Copied code is stamped `pfs: ts/<file-stem> @ <date> (rev <sha>)` on its first line.
- Do not create modules named Utils, Helpers, Common, Shared or Misc.
- The in-game site is "Palbook Bazaar", an original parody. No Facebook name, logo or layout.
