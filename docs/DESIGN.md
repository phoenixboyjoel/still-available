# STILL AVAILABLE? — full game plan (working title)

## Context

Joel's pitch: turn online-marketplace flipping into a roguelike strategy game. Monday to Friday
you buy, sell and haggle with stereotypical marketplace people who each have a real personality;
weekends you dumpster-dive for stock; rent is due every Sunday and climbs every week. Money and
time are both resources. Relics build a run (Balatro), the desk UI is panel-based gritty pixel art
(Mind Scanners / Papers Please / Emily is Away). This plan turns the notes into a buildable design
and a step-by-step build order, each step with a paste-ready prompt.

Decisions Joel made (2026-11-10):
- **Personalities:** authored deterministic system (archetypes + traits + line banks). No LLM.
- **Player input:** pick a reply, then mash keys to "type" it.
- **Art:** in-code pixel pipeline (text grids, fixed palette, modular face generator). No PixelLab.
- **First build:** one full week, thin — Mon–Fri, one dumpster dive, rent on Sunday.
- **Dialogue:** the agent drafts every line bank; each bank file is headed `DRAFT — Joel edits`.
  This is an explicit exception to the studio "never invent player-facing copy" rule, for this
  project's character lines only. Title, store-page copy and prices on any real storefront stay
  `TODO(joel)`.
- **Repo:** a real project with tests, not a `_proto-`.

My calls (not yet agreed — reject any of these):
- Title `STILL AVAILABLE?`, slug `still-available`, at `C:\PFS\projects\still-available\` (never the
  OneDrive cwd). In-game site is an original parody, "Palbook Bazaar" — no Facebook name, logo,
  blue, or layout copied. The three reference games set the mood, not the pixels.
- Time is turn-based: actions cost 15-minute ticks. Nothing runs on a real-time clock, so it plays
  as strategy, not as a twitch plate-spinner.
- A run is 8 weeks. The first build ships week 1 only. (Since 2026-11-11 a run is 4 weeks of shorter days:
  see docs/run-economy.md, "The short run".)
- Krillion (per Joel: a web game that ranks answers common → super rare, rarer correct answers
  score more) is the model for knowledge questions — see "Answer rarity" below. I have not played
  it; this is built from Joel's description.

## The game in one page

**Resources.** Cash. Time (a day was 8:00–22:00 = 56 ticks; now 8:00–16:00 = 16 half-hour ticks). Space (apartment shelves + car trunk,
items are S/M/L). Rep (your seller star rating; drives how many and what kind of people message you).

**Stats** (kept small on purpose): three, levelled by doing and boosted by relics — **Charm**
(mood gains, patience costs), **Eye** (reveals true condition, fakes, defects), **Hustle** (travel,
cleaning and repair cost fewer ticks). Plus four **Scenes** you can know, 0–3 each: Audio & Tech,
Home & Furniture, Vintage & Collectibles, Tools & Appliances. Scene level decides which answers you
are offered to knowledge questions. Nothing else is a stat.

**Weekday loop.** Three tabs on a fake browser: *Feed* (listings to buy), *My Listings* (set price,
improve photos/title, watch inbound interest), *Inbox* (chat threads). Every message, every drive,
every cleaning job costs ticks. Threads have reply-by deadlines in game time. Deals close at a
**meetup**: pick a slot, drive across a zone map (travel ticks by distance), then an in-person
booth scene where things can still go sideways.

**The negotiation brain** (deterministic, seeded). Each person has hidden: ask/offer, walk-away
price, Patience (messages left before they ghost), Mood (−3..+3), and **Real One** (0–100).
You pick a tactic each turn: lowball, fair offer, split it, flatter, flex knowledge, point out a
flaw (needs Eye), sob story, bundle, stall, hold firm, cash-now, offer delivery, walk away.
Each archetype has a reaction table (tactic → mood / patience / Real One / concession), bent by
rolled traits.
- Real One ≥ 70: 15–30% better price, plus a perk (freebie thrown in, tip-off to a private listing).
- Real One ≤ 20: "tourist tax", 10–25% worse.
- Real One 0 or Mood −3: **blocked**. That person is gone for the run and Rep drops.

**Answer rarity (the Krillion rule).** Knowledge questions ("what album should we test these on?")
offer answers tagged common / uncommon / rare / super rare, plus wrong and insulting ones. All
correct answers score; the deeper the cut, the more Real One you earn (roughly +5 / +12 / +22 /
+40). The obvious answer is always available; rarer ones appear only at higher Scene level, and
the answer card flashes its rarity when you send it. Wrong costs Real One; insulting costs Mood too.

**Making the brain feel bigger than it is.** The core above is four numbers and a table. These
cheap layers sit on top, each a small data file, none adding a new system:
- *Tells instead of numbers.* Mood and Patience show as behaviour first: typing bubble that
  starts and stops, "seen 2h ago", reply length shrinking, punctuation changing. Gauges on the
  portrait monitor only fill in as Charm rises.
- *Hot buttons and soft spots.* Each person rolls one of each (hates lowballs under 50%, loves
  being asked about the item's history, won't sell to resellers). Hitting one doubles the
  reaction. The listing text and profile hint at them — reading the profile is the skill.
- *Combos.* Tactic order matters through a short list of two-step rules: flatter → fair offer
  lands better; lowball → sob story lands worse; point-out-flaw → cash-now is the classic closer.
- *Profile pages.* Every person has a parody profile (bio line, three other listings, join year,
  star rating) generated from traits. It is flavour and it is the hint sheet.
- *Memory.* People persist for the run. A Real One messages you first next week with a private
  deal; someone you stiffed leaves a review; a blocked Reseller Shark warns their friends
  (small Rep hit with that archetype).
- *Tangents.* Archetypes can go off-topic (Grandma's late husband, the Evangelist's cable
  theory). Indulging costs ticks and pays Real One or Scene XP; cutting them off saves time and
  costs Mood. This is the "three hours about speakers" moment from the pitch.
- *Counter-moves.* Each archetype has two or three signature plays of its own ("someone else is
  coming at 4", "my husband says no lower", the sudden counter-trade) so they act, not just react.
- *Deal flavours.* A deal can end six ways — full price, haggled, bundle, trade, freebie thrown
  in, tip-off — plus ghosted, no-show, blocked, scammed.

**Voice.** Line = template from the archetype's bank → slots filled from traits and the item →
typing-style filter (ALL CAPS, boomer ellipses..., no punctuation, emoji spam, one-word replies).
Three layers is what makes thirty rolls of the same archetype read as thirty people.

**Archetypes, first build (8):** the "is this still available?" Ghoster · the Lowballer · the Gear
Evangelist (talks for 3 hours, quizzes you, huge Real One upside, teaches audio Knowledge) · the
"can you deliver?" Freebie Seeker · the Estate Grandma (no idea what it's worth, long stories) ·
the Reseller Shark (knows the exact value) · Firm-Price Dad ("I know what I got") · the Scammer
(overpay-and-refund, "my cousin will pick it up" — spot the tells, report for Rep).
Later: trade-offer guy, flaky no-show, moving-tomorrow seller, completionist collector, MLM hun.

**Time-sink deals.** Meetup events can offer "stay?" choices: three more hours of garage tour for a
shot at the juicer (bulk lot, underpriced grail), or bail and keep your afternoon.

**Items.** ~40 in the first build. Category, base value, size, listed vs true condition, defects,
fake flag, daily demand trend. Flip actions: clean, repair (needs Knowledge + ticks), re-photograph,
rewrite title.

**Weekend.** Saturday: dumpster dive — a layered grid pile. Limited stamina; each pull shifts what's
above it; fragile items break if pulled from under weight; hazards (glass, raccoon, security guard
countdown). Then pack the haul into your trunk, inventory-tetris style. Sunday: clean/repair, then
rent. More weekend activities (garage-sale circuit, flea stall) come after the first build.

**Rent and the run.** Start: $150 and a box of junk. Rent 300 → 500 → 750 → 1050 → 1450 → 2100 →
3500 → 5200 (set with the bot on 2026-11-11; the first plan's 400 → 8000 could not be paid past week 3).
What makes a player richer week to week is dearer stock in three tiers and six upgrades bought with
cash: see `docs/run-economy.md`. The landlord texts you. Miss rent = evicted = run over. Pay it = the landlord hands
over a relic every payday (pick 1 of 3).

**Relics** (common / uncommon / rare / legendary). Two sources: the guaranteed payday pick, and a
small chance (about 1 dive in 6, bottom layer only) of digging one out of a dumpster. All
implemented as hooks on sim events:
Cool Sunglasses (buy prices −10%) · Firm Handshake (concessions +20%) · Hatchback (+4 space, fits
L items) · Thermos (+4 ticks a day) · Jeweller's Loupe (defects always visible) · Burner Phone
(blocks don't cost Rep) · Dad's Toolbox (repairs half time) · Label Maker (listing quality +1) ·
Raccoon's Blessing (dumpster rarity up). First build: 10 relics.

**Screen** (480×270 internal, integer-scaled, ×4 = 1080p). Left column: day, clock, cash, rent
meter, stats, relic slots. Centre: the working view (browser, chat, map, booth, dumpster). Right:
portrait monitor with Mood / Patience gauges, item card, context text. Bottom: thread tabs.

## Tech approach

- Vite + TypeScript + three.js, no other runtime libraries. Vitest for tests (dev only).
- **three.js is the pixel renderer:** orthographic scene of atlas quads rendered into a 480×270
  nearest-filtered target. Sprites are text grids of palette indices plus an optional height grid;
  a lit-sprite shader shades them from per-scene lights (desk lamp, monitor glow, time of day) and
  quantises back to palette ramps with ordered dither — that is where the "shadows and gradients"
  grit comes from. Then a screen pass: phosphor bloom, scanlines, slight curvature, grain, vignette.
  Low / medium / high presets; low skips lighting and the screen pass.
- **Sim core is pure TypeScript with no three imports** (`src/sim`): seeded RNG, one state object,
  commands in → events out. This is what makes it testable and lets a headless bot play 1,000 weeks
  to tune rent.
- Content is data (`src/content`: archetypes, line banks, items, relics, events) gated by a
  `validate` script: every line bank covers every tactic, every item has art, prices sane.
- Own small UI kit on the sprite batcher: panel, nine-slice, bitmap-font label, button, scroll
  list, chat log, gauge. Mouse first; keyboard for typing.
- Procedural WebAudio: key clacks, message ding, UI bleeps, one lo-fi loop.
- Save to localStorage at day boundaries; run seed shown on screen.

Layout: `src/sim/` · `src/content/` · `src/render/` (renderer, atlas, shaders, post) · `src/art/`
(grids, palette, face generator) · `src/ui/` · `src/screens/` · `src/audio/` · `tools/`
(validate, sim-bot, capture) · `docs/DESIGN.md` · `CLAUDE.md`.

Dev server `--port 5191 --strictPort`, preview 4191 (5173, 5177, 5187, 4173, 4177 are taken).

### Reuse (copy in, stamp `pfs: <runtime>/<file-stem> @ <date> (rev <sha>)` per the library rule)

| Need | Take from | Note |
|---|---|---|
| Low-res target + integer scale | `cinder-circuit/src/render/PixelPipeline.ts` | Change cover-scale to fit-scale: a panel UI can't be cropped. Add the lit-sprite and screen passes on top. |
| Bitmap font | `cinder-circuit/src/art/sprites/font.ts`, `uifont.ts` | 5×7 glyph rows; extend the glyph set for chat (emoji-ish faces, `$`, `?!`). |
| Text-grid sprites | `pixelmon/src/engine/pixelart.ts` (`paintGrid`), `scripts/grid.ts`, `docs/SPRITE_GUIDE.md` | Extend the grid format with a height layer; rewrite the guide for the 24-colour palette. |
| Software rasteriser for generated faces | `cinder-circuit/src/art/PixelCanvas.ts`, `Atlas.ts` | `shadeDirectional` + `outline` for the face generator. |
| Seeded RNG | `cinder-circuit/src/core/PRNG.ts` | sfc32 + string-hash seeds; one sub-stream per person so content edits don't reshuffle a run. |
| Relic data shape | `cinder-circuit/src/content/upgradeData.ts` | `*_VALUES` is the numeric truth; `describe()` only renders the card. |
| Save | `cinder-circuit/src/core/Save.ts` | Versioned, keeps a `.broken` copy, in-memory fallback. |
| Audio | `cinder-circuit/src/core/Audio.ts` | SFX as data specs + music scheduler. |
| Content gate | `pixelmon/scripts/validate.ts` | errors / warns / manifest / exit code. |
| Capture + bot | `sun-bell/tools/bots/` (puppeteer-core, `window.game`, `?speed=N`) | Same hooks here. |
| Project docs | `library/templates/_shared/CLAUDE.md.tmpl`, `sun-bell/CLAUDE.md`, `moonroot/AGENTS.md` | Sim is the only thing that changes cash or time; UI holds no formulas. |

Nothing in the studio already covers this concept, and `vault/30-Knowledge` is empty, so there is
no prior negotiation or dialogue system to build on.

## Build order

Each step ends playable on the dev server and is committed. Prompts are paste-ready.

**Step 0 — Repo and design doc.** `git init` at `C:\PFS\projects\still-available`; shared
`.gitignore` / `.editorconfig` / `.gitattributes` from `library/templates/_shared`; `CLAUDE.md` from
the template (stack, port 5191, "run test + validate + bot after every change", the dialogue
exception); `docs/DESIGN.md` = the "game in one page" and tech sections of this plan. Rent and
price numbers in this plan are starting values for the bot to tune, not final.

**Step 1 — Kickoff: the desk and one deal.**
> Let's build a roguelike about flipping junk on an online marketplace, playable in the browser.
> Use Vite, TypeScript and three.js, with no other runtime libraries. Premise: you're broke, rent is
> due Sunday, and the only way to make it is buying low and selling high on Palbook Bazaar, a parody
> marketplace full of people with big personalities. Start with a playable core: a 480×270
> pixel-art desk UI rendered through three.js with integer scaling — left column for clock, cash
> and rent, a centre fake-browser window, a right-hand portrait monitor, thread tabs along the
> bottom. Author all art in code as palette-indexed text grids with a fixed gritty 24-colour
> palette and a bitmap font. Give sprites a height grid and light them in a shader, quantised back
> to the palette with ordered dither, then finish with your own screen pass: phosphor bloom,
> scanlines, grain and vignette, with low, medium and high presets. Make one complete deal work:
> a listing in the feed, a chat with one seller where I pick a reply and mash keys to type it, a
> haggle that can end in a deal, a ghosting or a block, and cash and clock that update. Keep the
> game rules in a pure sim module with a seeded RNG and no rendering imports, with tests. Run it
> on a local dev server so I can play every change.

**Step 2 — The negotiation brain and eight people.**
> Build the full negotiation system in the sim. Every person rolls from an archetype plus traits
> and has hidden walk-away price, Patience, Mood and a Real One meter. I choose tactics — lowball,
> fair offer, split it, flatter, flex knowledge, point out a flaw, sob story, stall, hold firm,
> cash-now, walk away — and each archetype reacts through its own table. Real One 70+ earns a
> 15–30% better price and a perk; 20 or less costs a tourist tax; zero gets me blocked. Add
> knowledge questions where every correct answer is ranked common, uncommon, rare or super rare
> and the deeper cut earns more Real One. Then make the brain feel bigger than it is with data,
> not new systems: behavioural tells (typing bubble, seen-times, shrinking replies) instead of
> bare numbers; one hot button and one soft spot per person, hinted on a generated profile page;
> two-step tactic combos; off-topic tangents that trade time for respect; two or three signature
> counter-moves per archetype; and memory, so people I impressed or burned come back later in the
> run. Write eight archetypes: Ghoster, Lowballer, Gear
> Evangelist, Freebie Seeker, Estate Grandma, Reseller Shark, Firm-Price Dad, Scammer. Voice is
> three layers: line templates per archetype and tactic, slots filled from traits and the item,
> then a typing-style filter. Add a modular face generator so every portrait is different, and
> show Mood and Patience as gauges on the portrait monitor. Add a validator that fails the build
> if any archetype is missing a line for any tactic.

**Step 3 — Items, the feed and selling.**
> Add about forty items across eight categories with size, base value, listed versus true
> condition, defects and fakes. The Feed generates listings each morning from the seed. My
> Listings lets me price an item, and buyers message me at a rate driven by price, listing quality
> and my Rep. Add flip actions that cost time: clean, repair, re-photograph, rewrite the title.
> Add three stats — Charm, Eye, Hustle — and four Scenes I can know (Audio & Tech, Home &
> Furniture, Vintage & Collectibles, Tools & Appliances) that level by use and change what answers
> I'm offered and what I can see about an item. Space is limited: shelves and a car trunk.

**Step 4 — Time, the map and meetups.**
> Make time the second currency. A day is 8:00 to 22:00 in 15-minute ticks and every action spends
> them. Threads have reply-by deadlines. Deals close at meetups: I pick a slot, drive across a
> zone map where distance costs time, and play an in-person booth scene with the person's portrait
> and the item on the table for inspection. Add meetup events: no-shows, re-haggling at the door,
> scam tells, and "stay?" offers where sinking three more hours can turn up a much better deal.
> End-of-day summary screen, then the next morning.

**Step 5 — Weekend dumpster dive.**
> Add Saturday. The dumpster is a layered grid pile seen from above. I have limited stamina; each
> pull shifts what's stacked on it, fragile things break if dragged out from under weight, and
> there are hazards — broken glass, a raccoon, a security guard on a countdown. Whatever I rescue
> has to be packed into my trunk as shaped pieces. Rarely, the bottom layer hides a relic. Sunday
> is for cleaning and repairs.

**Step 6 — Rent, relics, the full week.**
> Close the loop. Rent is due Sunday night; the landlord texts reminders through the week. Miss it
> and the run ends with an eviction screen and stats; pay it and choose one of three relics. Build
> the relic system as hooks on sim events, with four rarities and ten relics to start. Add save
> and resume at day boundaries, a title screen and a run seed. Write a headless bot that plays a
> thousand week-ones and report the win rate; tune prices and rent until a careful first-timer
> makes rent roughly half the time.

**Step 7 — Sound and feel.** Procedural WebAudio (key clacks tied to the typing mash, message
dings, block sting, cash register, lo-fi loop), screen shake on blocks, number tick-ups, portrait
reactions, CRT flicker on new messages.

**After the first build (not in scope now):** weeks 2–8 with rising rent and new archetypes per
week; relic shop and rerolls; more weekend activities; rival flippers; meta-unlocks; itch.io page.

## Verification

- `npm run test` — sim unit tests: same seed + same commands = same outcome; every tactic against
  every archetype; block / ghost / deal end states; relic hooks.
- `npm run validate` — content gate (line coverage, art coverage, price sanity).
- `npm run sim` — bot plays 1,000 week-ones; prints win rate, median cash by day, most-blocked
  archetype. Target 40–60% for a cautious policy.
- In the browser pane on the dev server after every step: play the step's feature end to end, check
  console for errors, screenshot at ×2 and ×4 scale, confirm the low preset holds 60 fps.
- First-build acceptance: a fresh seed can be played Monday 8:00 through Sunday rent with no dead
  ends, in 20–30 minutes, and at least one deal goes memorably wrong.

Not verified in this plan: frame cost of the lit-sprite shader on integrated GPUs; whether 480×270
gives enough room for readable chat text (fallback: 640×360, ×3).
