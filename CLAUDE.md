# STILL AVAILABLE? (working title)

Engine: Vite + TypeScript + three.js (no other runtime libraries) - Repo: `C:\PFS\projects\still-available` - Vault note: TODO(joel): no project code or vault note assigned yet

Marketplace-flipping roguelike. Design and build order: `docs/DESIGN.md`. The run: `docs/run-economy.md`. It was eight weeks; since 2026-11-11 it is four weeks
of 8:00 to 16:00 days in half-hour ticks ("The short run", "Fewer wasted chats" and "The pawn shop" there), about 53 deals and 93 minutes a win by the critic's estimate. First build state: all 7 steps of the first build are done (step 7 added procedural sound, a music loop, screen shake,
flicker, the cash tick-up and portrait reactions). Nothing here has been hand-played or tuned by ear yet.

## Run

- `npm run dev` — http://localhost:5191 (strict port). `?seed=NAME` fixes the run. The picture has three settings, cycled
  with F2 and remembered: PLAIN (`?q=low`), SOFT (`medium`, the default: lit but calm, nothing shimmers or strobes) and
  FULL TUBE (`high`: dither everywhere, bloom, grain, scanlines). They are the `LOOKS` table in `pixel-renderer.ts`.
  F4 turns sound off and on (remembered).
- `npm run test` — sim tests. `npm run validate` — content gate. `npm run typecheck`. `npm run build`.
- `npm run sim` — the balance bot plays 1000 week-ones and prints how often rent is made (99.3% on 2026-11-12, with the pawn shop).
  Rerun it after changing any number in `src/content`; `npm run sim -- 200` is quicker.
- `npm run sim -- full` — 300 whole runs each for two bots, a careful first-timer and one that knows the game,
  with a table week by week. A line starting `STALLED` means a bot found nothing that moved the clock: a bug.
  On 2026-11-12, 500 runs: the knows-the-game bot wins 34.3% and the first-timer 26.2% (600 runs). `try=160,300,780,1575`
  on the end plays any sim mode against another rent curve without writing it.
- `npm run sim -- rent 0.87` — suggests a rent curve: each week set so that share of the knows-the-game runs
  still alive can pay, pawning everything if they must. It prints the line for `src/content/run.ts` and writes nothing.
- With no `?seed=` the game opens on the title: pick one of three save files, then that file's menu (CONTINUE,
  NEW RUN, TUTORIAL, COLLECTION), then for a new run the kit and seed. Each file has its own run in progress and
  its own collection log. A run saves each morning, and when you leave by the X on the browser bar (or Escape),
  unless you are mid-meetup, mid-dive or picking a relic, when the morning's save stands.
- `?seed=NAME` skips all of that and goes straight to the desk; it never reads or writes a save or a log.
  `&kit=ID` picks the kit, `&coach=1` brings the tutorial's coach. `game.sleep()` skips the morning save too.
- `npm run sim -- review` — the critic (`tools/critic.ts`): four bots (first-timer, knows the game, replies at random,
  builds at random) play 200 whole runs each; it estimates minutes per run and marks each measure GOOD, OK or SHITE.
  The seconds-per-action table (`HUMAN`) and the bars (`BAR`) are judgments, at the top of that file. On 2026-11-12:
  THIS IS GOOD, 15 good and 5 ok, but two of the ok marks sit on their bars and a few seeds would flip them:
  skill (knowing the game adds 0.4 weeks paid; the bar is 0.36) and NO WALL (45% of evictions in week four; the
  bar is 45%). Run length is OK at about 93 minutes a win. FAIR END is now a guard: no eviction the pawn shop
  could have paid.
  It also marks flow: time between deals, dud days, days cut short or trailing off, and what kept chats come to.
- `npm run sim -- kits` — the knows-the-game bot plays every starting kit and prints how each fares.

## Hosting

- Live at https://still-available.vercel.app (Vercel project `still-available`). The repo is
  `github.com/phoenixboyjoel/still-available` (private) and Vercel is connected to it: a push to `main` builds
  and replaces the live site. Nothing else deploys it. `window.game` is on the live site too.

## After every change

Run `npm run typecheck`, `npm run test` and `npm run validate`, then play the changed feature in the browser.
`window.game` is the debug hook: `game.state`, `game.click(x, y)`, `game.drag([[x, y], ...])` (press, drag, let go) and `game.key(k)` in 480x270 screen
coordinates, `game.fps`, `game.desk.view`, `game.spawn(archetype, item)`, `game.options(threadId)`, `game.price(uid, n)`,
`game.flip(uid, 'clean')` (a third argument is how well you scrubbed, 0..1), `game.pawn(uid)`, `game.work(uid)`, `game.worth(item)`, `game.slots(threadId)`,
`game.schedule(threadId, 'asap')`, `game.drive(zone)`, `game.meet(meetupId)`, `game.meetOptions()`, `game.meetAct(key)`,
`game.sleep()` (skip to tomorrow), `game.dive()`, `game.pile()`, `game.pull(id)`, `game.shoo()`, `game.leave()`,
`game.place(id, x, y, rot)`, `game.pack()`, `game.endDay()` (bed, with rent on Sunday), `game.take(relicId)`,
`game.relic(relicId)` (just hand me one), `game.buy(upgradeId)`, `game.shop()`. `game.state` and `game.desk` are null on the title screen; `game.title`, `game.log` (the collection), `game.openCollection()`, `game.audio` and `game.feel` are always there
(`game.audio.running` is false until a real click or key press lets the browser start audio).
Drive it with `game.click(x, y); game.advance(seconds)`: a hidden preview tab pauses
requestAnimationFrame, so clicks do not land until you advance, and screenshots lag a frame (wait 1s). Wait a second after an edit before driving the page: Vite
reloads it and wipes the run.

## Rules of this codebase

- `src/sim` is the only code that changes cash, time, mood or prices. It never imports three or
  anything from `src/render`, `src/ui`, `src/screens`. Screens read state and send commands.
- Every random roll goes through `state.rng` (seeded). No `Math.random` in the sim.
- Numbers live in `src/content`, never in UI code. One file per character in `src/content/people/`
  holds that archetype's numbers and its lines; shared tables are in `archetypes.ts`.
- A tick is `TICK_MINUTES` (30) and a day is `TICKS_PER_DAY` (16) of them, both in `src/sim/types.ts`. Never write
  15, 30 or 56 into a screen or a line of copy: multiply by `TICK_MINUTES`.
- The clock only moves through `advance()` in `src/sim/world.ts`; that is also where buyers find your
  listings, people you left waiting lose patience, and meetups get missed. `world.ts` is shared
  plumbing; commands are in `game.ts` (chat, stock) and `meetup.ts` (slots, driving, the door scene).
- At bedtime (`nextDay()`), a chat you have made a move in stays open and loses `OVERNIGHT.patience`; one you
  never answered goes cold. Opening a seller's chat is not a move.
- The reply someone loves, used in your first `SOFT.openerMoves` moves before anything has set them off, brings
  them most of the way at once (`SOFT.opener`, in `step()`). It is how knowing the cast saves time; do not hand it
  out for a loved reply landed late.
- A haggle ends `agreed`, not `deal`: cash and stock only move at the meetup. Tests and the bot use
  `closeNow()` to skip it. Town numbers are in `src/content/town.ts`, in-person lines in
  `src/content/lines/meetup.ts`. Item maths (worth, what you can see, space, interest) is in `src/sim/stock.ts`; its numbers
  are in `src/content/flipping.ts`.
- The weekend is `src/sim/dive.ts` (the pile, pulling, packing) drawn by `src/screens/dive.ts`; its numbers,
  junk and lines are in `src/content/weekend.ts`. An item's footprint covers three squares per unit of
  its size, which is what keeps a packed trunk inside `TRUNK_SPACE`; the validator checks it. A relic dug
  out of the bins only bumps `state.trinkets` until step 6 gives relics something to do.
- A relic is only numbers: `RELIC_VALUES` in `src/content/relics.ts` answers hooks, and the sim asks through
  `relicSum` / `relicMul` (`src/sim/relics.ts`) at the place the thing is decided. A new effect is a new hook
  name plus one call site; never an `if (has relic X)` in a screen. Rent, eviction and the payday pick are in
  `src/sim/week.ts`; `endDay()` is what the player does at night, `nextDay()` is plumbing that takes no rent.
- Sound and feel never touch the sim and the sim never calls them. `Watcher` in `src/screens/feel.ts` compares the
  state with last frame and names what happened; `Feel` maps each name to a sound, shake, flash or flicker. A new
  cue is a new event name there, not a call from `src/sim`. Every sound is data in `src/audio/sounds.ts`;
  `src/audio/audio.ts` is the only synthesis code. `Math.random` is fine in audio and the renderer, never in the sim.
- Every item has a `tier` (1 junk, 2, 3). The dearer ones are the `DEARER` table in `src/content/items.ts`, their art
  is `src/art/items-tiers.ts`, and every tier number (value bands, the feed's mix by week, buyer interest, parts
  cost) is `TIERS` in `src/content/flipping.ts`. Week one is junk only and must deal exactly as it did before tiers:
  do not add a dice roll to a junk-only week. The bins and free gifts are always junk.
- An upgrade is bought with cash on the UPGRADES page (reached from STOCK) and kept for the run. Each level is a row
  of numbers in `src/content/upgrades.ts` answering the same hooks relics do; `relicSum` / `relicMul` read both, so a
  new upgrade effect is a hook and a call site, the same as a relic. Buying is `src/sim/upgrades.ts`.
- The pawn shop (`pawn()` in `src/sim/game.ts`, `PAWN` in `src/content/run.ts`) takes anything you own, at home, at
  any hour, for a share of the low end of your own guess. It takes no time and works after the day is over, wherever
  the clock ran out on you, which is why STOCK and the item page stay open at bedtime. The bots only pawn on rent night, and only enough to pay.
- Cleaning is done by hand (`src/sim/scrub.ts`, pure; drawn by `src/screens/scrub.ts`): grime lies on the item's
  picture a cell per pixel, and a rag that wears out rubs it off. The screen plays it and sends
  `flip(state, uid, 'clean', share)` with the share that came off; `SCRUB` in `src/content/flipping.ts` turns that
  into still grimy (time gone, do it again), clean, or spotless (`SPOTLESS_VALUE` more than clean). `flip` with no
  share is a plain wipe that always comes out clean: the QUICK WIPE button, the bots and the tests use it, so the
  bots' numbers do not move. The grime is laid from the item's uid, never `state.rng`: playing it must not change
  what a seed deals. `tests/scrub.test.ts` holds the numbers to "a careless scribble gets it clean, a tidy hand that
  goes back for the stains gets it spotless" for every item; rerun it after touching `SCRUB` or any item's art.
- Anything that takes a listed item out of `state.inventory` must call `releaseStock()` (`src/sim/world.ts`), or chats
  about it stay open with nothing behind them. `settle()` does it for a sale.
- The cast (`src/content/regulars.ts`) is 48 named people who are the same in every run: a personality type plus
  what is theirs alone (one reply they hate, one they love, what they sell or want, a bio, a fixed face). The feed
  and your inbox are drawn from them by `pickRegular()`; a passer-by is only rolled when a whole type is busy.
  Never randomise a regular's tastes: the player learning them is the point. A chat records `sawHot` / `sawSoft`
  when you set one off, the collection log keeps it per save file, and the profile page shows it under YOUR NOTES.
  A new person is a row in that file. The bot that knows the game reads each person's tastes directly.
- A combo (`src/content/combos.ts`) is one more row of hook numbers that switches on while you hold everything it
  needs, relics and upgrades alike; `activeCombos()` in `src/sim/relics.ts` decides. A stall is three or more
  things of one category listed at once, and multiplies buyer interest in each (`inStall`, `STALL`).
- Pop-ups (money in and out, Rep, COMBO!) are `Feel`'s: it sees the change in the state and floats the text. The
  sim does not know they exist.
- A kit (`src/content/kits.ts`) is how a run starts: cash, stock, relics, the levels you begin at, Rep. It is data;
  `newGame(seed, kit)` applies it. The default kit must stay exactly the old start, dice and all. What unlocks a
  kit is checked against the file's collection log by `kitUnlocked()`.
- The tutorial is a real run on `TUTORIAL_SEED`, led by a coach (`src/screens/coach.ts`) the way a card game's
  first hand is: the desk goes dark (`Batch.shade`), the one thing a step is about stays lit, and while a step
  waits on you a click anywhere else is swallowed (`coach.before()` runs ahead of the desk). What the coach says
  is `src/content/tutorial.ts`; what counts as having done a step, and what is lit, is in coach.ts by the same id.
  A step that needs the whole browser lit uses the narrow card over the notice board, which reads out hover notes
  itself. Every step you do can be skipped; lose your seller and it sends you back for another; and it stands
  aside whenever `desk.view.modal` says something else has the screen. Practice is never saved or collected.
  A new step must be completable with only its `box` clickable: play it in the browser.
- The collection log (`src/collection.ts`, pure; drawn by `src/screens/collection.ts`) is what you have ever owned,
  met or held, across runs. `collect()` only records facts that stay true however often it looks, so it is called
  every second and never counts twice; the three tallies (runs, wins, evictions) are bumped once in `main.ts`.
  It reads the run and never changes it. A new kind of thing to collect is a field there, not a call from `src/sim`.
- Saves are `src/sim/save.ts` (pure) and `src/storage.ts` (localStorage). Anything added to `GameState` must
  survive `JSON.stringify`; bump `SAVE_VERSION` when the shape changes so old saves are refused, not misread.
- Adding a character or item: add the file, register it in `archetypes.ts` / `items.ts` (and its
  art in `src/art/items.ts`), then `npm run validate`. Item names are 12 characters at most, answer
  texts 36, and only printable ASCII: the bitmap font has nothing else.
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
