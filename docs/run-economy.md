# Run economy: making weeks 2 to 8 winnable

Status: steps 1 to 4 of 5 built (2026-11-11); see the results sections at the end. Step 5 is Joel's. Written 2026-11-11. Every number below is a starting value for the bot to
tune, the same as the rest of `docs/DESIGN.md`. Names of items and upgrades are drafts for Joel.

## The problem, measured

The first build tuned week one only. A throwaway eight-week version of the balance bot (300 runs,
the careful-first-timer policy, first relic offered) gives:

| Week | Rent | Reached | Paid | Median Sunday cash | Sales that week |
|---|---|---|---|---|---|
| 1 | $400 | 300 | 174 | $428 | 13 |
| 2 | $650 | 175 | 50 | $552 | 15 |
| 3 | $1,000 | 51 | 1 | $611 | 15 |
| 4 | $1,500 | 2 | 0 | $892 | 19 |

Income is flat at roughly $450 to $600 a week while rent rises twentyfold. Week-one tests of each
lever on its own (200 runs each, median Sunday cash, baseline $416):

| Change | Median Sunday cash | Made rent |
|---|---|---|
| Baseline | $416 | 54% |
| Start with $600, not $150 | $897 | 100% |
| Every item worth double | $740 | 83% |
| Every item worth double, start with $300 | $899 | 93% |
| 4 more hours a day | $547 | 81% |
| Twice as many buyers | $513 | 75% |
| All ten relics from Monday | $543 | 75% |

Scaling item values in step with rent, and nothing else, made things worse: sales fell from 12 a
week to 5 by week 4, because rent empties the wallet every Sunday and the player cannot afford the
dearer stock. **The binding constraint is the bankroll on Monday morning, not time, buyers or relics.**

## Decisions (Joel, 2026-11-11)

- Growth comes from **bigger-ticket stock as the backbone, plus a small set of buyable upgrades**
  that the player weighs against rent.
- The rent numbers are **free to retune**. Eight weeks and a steep feel stay.
- A player who knows the game should win a full run **about 1 time in 3**.

## Design

### 1. Rent leaves money over

Rent is set so that a competent week earns clearly more than it owes, and what is left is the
stake for next week. Target: for the skilled bot, rent takes about 55 to 65% of the cash in hand
on Sunday night. The curve stays convex (each step bigger than the last) so the pressure still
climbs. The bot sets the eight numbers in step 4; none are proposed here.

### 2. Three tiers of stock

Every item gets a `tier`. The forty that exist are tier 1 (worth up to about $180).

- **Tier 2**, 8 new items, one per category, worth roughly $250 to $700.
- **Tier 3**, 8 new items, one per category, worth roughly $900 to $2,500.

What the feed offers is a table in `src/content`, by week, shifted up by Rep: week 1 is all tier 1,
tier 2 starts appearing in week 2, tier 3 from about week 4. Sellers of better things favour
accounts with stars, so Rep is worth chasing.

No new gate is needed for knowledge. The rules that exist already make a dear item dangerous to
buy blind: a price guess is off by up to 35% at Scene level 0, and a fake is worth a fifth of the
real thing. At tier 3 those mistakes cost a week's rent, which is the point.

Buyers for dearer things are rarer and slower: interest gets a per-tier multiplier. The same eight
people buy and sell them; a Lowballer on a $1,500 item needs no new code. Time per deal does not
change, so money per hour rises with the tier. That is the growth.

### 3. Buyable upgrades

Five or six permanent upgrades for the run, each with two or three levels of rising price, bought
at home from a new tab in the fake browser. They are the thing to weigh against Sunday's rent.

| Draft name | Effect | Hook |
|---|---|---|
| Storage unit | more shelf space | new `shelfAdd` |
| Roof rack | more trunk space, then large items fit | `trunkAdd`, `trunkFitsL` |
| Second phone | more buyers per listing, more chats open per item | `qualityAdd`, new `openAdd` |
| Workbench | repairs faster, then cheaper parts | `repairMul`, new `partsMul` |
| Coffee machine | a longer day | `dayTicks` |
| Price guide | tighter price guesses on what you do not own | new `guessMul` |

Upgrades answer the same hooks relics do. `relicSum` / `relicMul` become one lookup over what the
player holds from either source, so an upgrade is a row of numbers and adds no `if` to the sim.
Relics stay what they are: free, random, one a week. Upgrades are chosen and paid for.

Risk I see: several upgrades overlap a relic (Roof rack and Hatchback, Coffee machine and Thermos).
They stack. If that reads as dull in play, the fix is to change the relics, not the upgrades.

### 4. Two things to fix on the way

- **The scammer-report Rep farm.** Reporting gives +1 Rep every time and the bot ends a week at
  +7. Once Rep steers the feed this would decide runs. Cap it (first report each day counts).
- **A possible stuck state.** One bot run in 300 stopped selling for four weeks at $80. Not yet
  traced; it may be the throwaway script. The full-run bot in step 1 will show which.

## Build order

Each step ends committed, with typecheck, tests, validator and a browser play of what changed.

1. **Full-run bot.** `npm run sim -- full` plays whole runs with two policies: the careful
   first-timer that exists, and a new one that knows the game (reinvests, buys upgrades, moves up
   tiers, picks relics on purpose). Prints a per-week table. Trace the stuck state. Cap the report
   farm. No other game change.
2. **Tiers.** `tier` on items, 16 new items with art and draft blurbs, the feed table, the per-tier
   buyer multiplier, validator checks (every tier has every category, values sit in their band).
3. **Upgrades.** The shared hook lookup, the upgrade table, the browser tab, tests. `GameState`
   gains what the player owns, so `SAVE_VERSION` goes to 2 and old saves are refused.
4. **Tune.** Set the rent curve, tier values and upgrade prices with both bots until:
   the knows-the-game bot wins a full run 30 to 35% of the time and passes each single week at
   about 85%; the first-timer bot still makes week one about half the time and wins about 1 run in
   10. Record the result in `CLAUDE.md` and fold this file into `docs/DESIGN.md`.
5. **Joel plays two or three weeks by hand** and the numbers move to what that shows.

## Not in this plan

New characters, a relic shop or rerolls, more weekend activities, rivals, meta-unlocks, the store
page. Weeks 2 to 8 get new stock and upgrades here, not new people.

## What this plan does not know

- Whether a bot that "knows the game" plays like a person who does. The 1-in-3 target is only as
  true as that bot; step 5 is the check.
- How long a full run takes. Week one was planned at 20 to 30 minutes, which makes eight weeks
  three hours or more across saves. Nobody has timed a week by hand yet.
- Whether three tiers are enough to carry eight weeks, or the last two weeks play the same as the
  sixth. The per-week table from step 4 will show it.
- Whether the 480x270 browser has room for a fourth tab; not checked against the layout.

## Step 1 results (2026-11-11)

`npm run sim -- full`, 300 runs each, with the rent and stock of the first build:

| Bot | Week 1 ($400) | Week 2 ($650) | Week 3 ($1,000) | Week 4 ($1,500) | Won |
|---|---|---|---|---|---|
| Careful first-timer | 54% paid | 34% of those left | 2% | 0% | 0 |
| Knows the game | 84% | 73% | 33% | 0% | 0 |

The knows-the-game bot's median Sunday cash is $554, $801, $887, $807 over the four weeks, and it
has $120 to $240 left each Monday. It differs from the first-timer only in what a person learns by
playing: reply combinations, who folds when you offer to deliver, the deepest answer on offer, and
which relics to take. It does not yet reinvest or buy anything, because there is nothing to buy.

- **The stuck run was a real bug.** Counterfeit cash at a meetup took the item but left every
  other chat about it open, with nothing to sell behind them. Fixed (`releaseStock`), with a test.
- **The report farm is capped** at one point of Rep a day (`REPORT_REP_PER_DAY`). The first-timer's
  week-one Rep fell from +6.8 to +2.4 and its week-one win rate from 56.3% to 52.5%.
- Saves are version 2: the daily ledger now counts reports. Saves from before are refused.

## Step 2 results (2026-11-11)

Sixteen dearer items are in, one per category in tier 2 ($300 to $550) and tier 3 ($950 to $2,400),
with art and draft blurbs. `TIERS` in `src/content/flipping.ts` holds the feed's mix by week, the
Rep shift, buyer interest by tier (1, 0.7, 0.45) and the parts multiplier (1, 3, 8). Rent is
unchanged, so this table shows tiers alone:

| Bot | Wk 1 | Wk 2 | Wk 3 | Wk 4 | Wk 5 | Wk 6 | Wk 7 | Wk 8 | Won |
|---|---|---|---|---|---|---|---|---|---|
| Careful first-timer | 54% | 37% | 23% | 36% | 20% | 0% | | | 0 |
| Knows the game | 84% | 77% | 70% | 65% | 63% | 48% | 15% | 0% | 0 |

Each figure is the share of runs reaching that week that paid it. The knows-the-game bot's median
Sunday cash now climbs every week: $554, $921, $1,308, $1,806, $2,616, $3,459, $3,876, $4,658.
It has $400 to $1,100 left on a Monday. Four runs in 300 reached week 8.

- Week one is untouched: 52.5%, the same dice as before tiers.
- Things decided while building, beyond the plan: parts for a repair cost more on dear items, or a
  $25 fix on a $2,000 thing would be free money; the bins, free gifts and the junk on a profile
  page are always tier 1; a seller's back room at a meetup holds nothing dearer than that week's feed.
- The item card does not show the tier. The price does that job; a mark can be added if it is missed.
- Not looked at: whether the bots are right to buy dear things as eagerly as they do, and whether
  eight people who haggle over a $60 lamp feel right haggling over a $2,400 guitar.

## Step 3 results (2026-11-11)

Six upgrades with two levels each are in `src/content/upgrades.ts`, bought on an UPGRADES page:

| Upgrade | Level 1 | Level 2 |
|---|---|---|
| Coffee Machine | $150: day starts 30 min earlier | $450: another 30 min |
| Second Phone | $100: listings read a notch better | $300: one more buyer per item |
| Storage Unit | $150: 6 more shelf units | $400: 8 more |
| Price Guide | $90: guesses 40% tighter | $260: half as wide again |
| Roof Rack | $120: 2 more trunk units | $350: large things fit |
| Workbench | $130: repairs a third quicker | $320: parts cost half |

**At these prices, with this rent, upgrades do not pay for themselves.** The knows-the-game bot was
tried with five buying rules. Any rule that buys freely loses runs, because the money it spends is
the Monday stake that step 1 found to be the binding constraint:

| Buying rule | Wk 1 | Wk 2 | Wk 3 | Wk 4 |
|---|---|---|---|---|
| No upgrades (step 2) | 84% | 77% | 70% | 65% |
| Mon to Thu, keep 35% of rent | 59% | 36% | 25% | 25% |
| Any day, keep the whole rent | 63% | 44% | 36% | 25% |
| Any day, keep 1.5x rent | 84% | 76% | 67% | 56% |
| Mon and Tue, keep 70% of rent | 84% | 75% | 69% | 60% |

The last rule is the one the bot now uses. It buys 1.2 upgrades a run and comes out about level
with not buying. So the shop works as a mechanism and is not yet a good decision for the player.
Step 4 has to fix that from both ends: rent that leaves a real surplus, and prices or effects that
earn their cost back inside a week or two.

- The shop is a page reached by a button on STOCK, not a fifth tab: the tab row is full.
- The first-timer bot buys only on a Monday when it holds a whole week's rent, which in practice is
  never, so week one still reads 52.5%.
- The trunk can now reach 10 units (base 4, Hatchback 4, Roof Rack 2). The packing screen draws
  smaller squares past 8, and the validator fails anything that would push it past 12.
- Saves are version 3.

## Step 4 results (2026-11-11)

**Rent is now 400, 500, 750, 1050, 1450, 2050, 3450, 4900.** `npm run sim -- rent 0.87` set each
week after the first so that 87% of the knows-the-game runs still alive could pay it, on its own
seeds. Checked on 500 different seeds with `npm run sim -- full 500`:

| Bot | Wk 1 | Wk 2 | Wk 3 | Wk 4 | Wk 5 | Wk 6 | Wk 7 | Wk 8 | Won |
|---|---|---|---|---|---|---|---|---|---|
| Knows the game | 82% | 88% | 91% | 82% | 86% | 91% | 87% | 87% | 31.8% |
| Careful first-timer | 54% | 61% | 61% | 49% | 41% | 65% | 54% | 43% | 0.6% |

Rent takes 49 to 60% of the knows-the-game bot's median Sunday cash, which runs $556, $879, $1,336,
$1,831, $2,803, $4,472, $6,487, $8,923. Week one alone is unchanged for the first-timer: 52.5%.

**The upgrade list changed, because the first one was a trap.** On a workable rent curve the bot won
47% of runs when it never bought an upgrade and 29% when it did. Granting each upgrade free showed
why: only the coffee machine and second phone moved the win rate at all. Measuring stronger effects
one at a time (300 runs each, no-upgrade baseline 47%):

| Effect, held from day one | Runs won |
|---|---|
| Day 2 hours longer | 70% |
| Listings 3 notches better | 67% |
| 8 more listings in the feed | 65% |
| 4 more listings in the feed | 61% |
| Day 1 hour longer | 60% |
| Sellers ask 15% less | 58% |
| People give 40% more ground | 56% |
| 2 more buyers per item at once | 38% |

More buyers at once made things worse: more lowballers and scammers to answer. So the list is now:

| Upgrade | Level 1 | Level 2 |
|---|---|---|
| Coffee Machine | $200: an hour earlier | $550: another hour |
| Photo Kit | $150: listings two notches better | $450: two more |
| Early Alerts | $200: 4 more listings each morning | $550: another 4 |
| Storage Unit | $150: 6 more shelf units | $400: 8 more |
| Price Guide | $80: guesses 40% tighter | $240: half as wide again |
| Workbench | $120: repairs a third quicker | $320: parts cost half |

The Second Phone and the Roof Rack are gone, and so is their `openAdd` hook. The first three are the
ones that pay; the bot buys only those, on Monday to Wednesday, when a week's rent is still in hand
afterwards. With that rule it wins about 6 points more often than a bot that never buys, pays week
4 slightly less often and week 8 far more often (98% against 86%). The last three do nothing
measurable for the bot. They are priced as conveniences on the guess that a person gets more from
tighter price guesses and shelf space than the bot does.

**What did not land.**

- **The first-timer wins 0.6% of runs, not the 1 in 10 the plan asked for.** The two targets fight:
  a bot that pays week one half the time would need about 80% in every later week to win 1 in 10,
  and a policy that does not learn does not get there. Changing this means easing week one or
  accepting that a first run ends early. That is a design call, left open.
- The curve is less steep than the first plan's: 12 times from first week to last, not 20.
- Tier values, the feed mix, buyer interest and parts multipliers were not moved. The rent was fitted
  to them as they stood.
- The curve fits these two bots. Step 5, a person playing, is the real check.

## Week one eased (2026-11-11, Joel's call)

Week one's rent is $300, down from $400. The first-timer bot pays it 76% of the time, up from
52.5%. At $350 it was 66% and at $250 it was 84%.

Refitting every later week with the rent tool put week 2 at $650, which only moved the wall from
the first Sunday to the second. So weeks 2 to 5 keep the step 4 numbers, and the last three were
raised by hand to hold the full run near one win in three. **Rent is now 300, 500, 750, 1050,
1450, 2100, 3500, 5200.** On 500 seeds:

| Bot | Wk 1 | Wk 2 | Wk 3 | Wk 4 | Wk 5 | Wk 6 | Wk 7 | Wk 8 | Won |
|---|---|---|---|---|---|---|---|---|---|
| Knows the game | 93% | 92% | 91% | 88% | 84% | 88% | 86% | 84% | 36.8% |
| Careful first-timer | 76% | 69% | 65% | 56% | 54% | 57% | 59% | 24% | 0.8% |

- The first-timer's median run now pays two weeks, not one, and 34% of its runs reach week 4, up
  from 20%.
- **It still wins under 1 run in 100.** Week one was never what stopped it winning: it loses about
  four runs in ten at every later rent too. Getting a first-timer to 1 in 10 would take a gentler
  curve all the way along, which would put the knows-the-game bot well above 1 in 3.
- The knows-the-game bot is at 36.8%, a little over the 30 to 35% target. I left it: these 500
  seeds are the checking set, and tuning against them would make the check worthless.
- The last three rents were set by hand on those same seeds, so they have had one look, not none.

## The short run (2026-11-11)

The critic (`npm run sim -- review`) timed the eight-week run: about 527 minutes for a win, which
closed about 300 deals at 1.8 minutes of play each. The time is an estimate from assumed seconds per
action; the deal count is counted. Joel chose to rebuild around fewer, bigger deals.

What changed:

- A run is 4 weeks. A day is 8:00 to 20:00 in 24 half-hour ticks (it was 56 quarter-hours). A message
  still costs one tick, so a day holds under half the chat it did.
- Drives, repairs, cleaning, the bins, staying at a meetup and rambles cost about half the ticks, so
  they take the same time on the clock as before. People wait a little less long for a reply.
- Rent is 160, 330, 720, 1700. The feed reaches dear stock faster: tier 2 from week two, tier 3 from
  week three, half the feed by week four.
- A fairly priced listing draws 2.5 messages a day, up from 1.5, and buyers for dear things are less
  rare (0.85 and 0.7 of junk's interest, from 0.7 and 0.45). With five sales a week, stock that sat
  unsold decided runs.
- The reply someone loves moves them twice as far (0.4, from 0.2). Scammers are half as common.
- Upgrade prices are two fifths of what they were. Deep Pockets starts with $300, not $400.

What the bots do with it (500 runs each): the one that knows the game wins 33.6%, the careful
first-timer 20.6%, one that picks replies at random 1%. A win is about 128 minutes and 70 deals.

What did not work, measured before this:

- Cutting the calendar alone. Income went flat and the two bots paid the same number of weeks.
- Making a message cost two ticks. A week only fell from 53 minutes to 40 and nobody won.

Still wrong by the critic's bars:

- A win is 128 minutes against a bar of 75. Nearly half of it is reading.
- 18% of rent nights are close. A third have double the rent in hand: whoever keeps a stake after
  paying pulls away from whoever does not.
- Knowing the game adds only 0.1 weeks paid over playing carefully, though it wins half again as often.
- Upgrades do not pay for themselves in four weeks. The bot wins as often buying none.
- The bot's old relic order was tuned for eight weeks and has not been redone.

## Fewer wasted chats (2026-11-12)

Counting why chats ended (a temporary counter, 100 runs of the bot that knows the game) showed where
the play time went. Per run: about 17 agreed deals ended in a no-show, and about 19 open chats were
wiped at bedtime, 10 of them ones the player had already answered. A run closed about 43 deals, so
nearly as many haggles were thrown away as finished.

What changed:

- A chat you have made a move in is still there in the morning, one point of patience shorter
  (`OVERNIGHT` in `src/content/archetypes.ts`). One you never answered still goes cold.
- No-shows are rarer: the Ghoster 0.3 (from 0.45), the Freebie Seeker 0.15 (0.25), the Lowballer 0.08
  (0.12), and a pickup at your door multiplies that by 1.25, not 1.5.
- Those two alone took the bot that knows the game from 33% of runs won to 77%. That slack was spent on
  the clock, not on rent: a day is now 8:00 to 17:00, 18 ticks, not 24.
- Rent is 160, 320, 680, 1600.

What the bots do with it: over 500 runs the one that knows the game wins 31.6% and the careful
first-timer 20.6%; week one is paid 88.7% of the time (1000 runs). The critic (300 runs) puts a win at
about 105 minutes and 63 deals, 1.8 minutes a deal; 40% of chats now end in a deal (it was 30%) and 17%
ghosted (32%). Kits (300 runs): Box of Junk 31%, Dad's Garage 17%, Crate Digger 28%, Smooth Talker 35%,
Deep Pockets 20%. Dad's Garage and Deep Pockets have fallen behind and were not retuned.

What did not work, measured:

- A bot that sells cheap at the weekend when short of the rent. Both bots lost more runs: the stock it
  dumped would mostly have sold at a fair price, and the stake for next week went with it.
- Raising the early rents to make week one closer (200 or 220). Wins fell to 15 to 22%: whoever starts
  week two with a thin stake does not recover.
- Fewer buyers (2.5 messages a day down to 1.8). It barely cut the number of deals and narrowed the gap
  between the two bots.
- A 16-tick day. The bot that knows the game won 12%.
- Changing the knowing bot's habits (no upgrades, shorter listening, fewer open buys). All within noise.
- A stronger loved reply (0.6, and 20 Real One). The first-timer gained as much as the bot that knows
  the people, because it lands on loved replies by chance.

Still wrong by the critic's bars:

- Close rent nights are 17%. The middle half of Sunday purses runs from about 0.9 to 2.1 times the rent
  in every week after the first, and no rent curve tried narrows that. It probably needs a rule, not a
  number: a way to scrape through when short (pay late with a fee, or a pawn shop).
- Knowing the people adds 0.1 weeks paid. The two bots share the same idea of what things are worth,
  which a real first-timer would not, so this measure likely understates what a person learns.
- A win is 105 minutes against a bar of 75. One exchange in chat is about one tick and about ten seconds,
  so the only lever left is fewer ticks.
- Upgrades still do not pay back, and the knowing bot's relic order is still the eight-week one.

## Flow, by the critic (2026-11-12)

Six more marks in `npm run sim -- review`, 300 runs each. The bars are judgments (`BAR` in `tools/critic.ts`).

- PAYOFFS, good: a deal closes every 1.5 minutes of play; the longest wait in a run is about 4.5.
- DUD DAYS, good: 6% of weekdays close nothing; a weekday closes 2.1 deals, Saturday 1.9, Sunday 1.8.
- TRAILS OFF, good: no day ends on two hours of nothing. The bot waits through 2% of the clock, all of it
  in the last third of the day.
- CUT SHORT, ok: 49% of days end with someone still waiting on a reply (0.8 chats a night). The day is full
  to the bell; it does not sag, and it may feel rushed.
- OVERNIGHT, good: 0.4 chats are kept a night and 52% of them end in a deal, better than chats as a whole
  (39%). The rule earns its place but is rare: about one night in three has a chat to carry.
- FAIR END, shite: 90% of evictions come with unsold stock worth more than the shortfall, at the middle 4.4
  times the shortfall. 35% of evictions are short by a quarter of the rent or less. The stock is counted at
  what it is truly worth, not what could be had for it by Sunday night.

With three marks SHITE the headline reads THIS IS SHITE again. Nothing got worse: the third is new.

## The pawn shop (2026-11-12)

FAIR END said nine evictions in ten came with stock on the shelves worth more than the shortfall. So: at
home, at any hour, the pawn shop takes anything you own for 40% of the low end of your own guess
(`PAWN.rate`). It takes no time and the thing is gone. Paying on your guess, not on what it is truly
worth, means the offer tells you nothing you did not know. On a short Sunday the bedtime screen says to
pawn something if pawning could cover it, and STOCK stays open after hours.

The bots pawn only on rent night and only enough to pay. With nothing else changed that took the bot that
knows the game from 32% of runs won to 53%, and the first-timer from 21% to 35%. That slack went on the
clock again: a day is 8:00 to 16:00, 16 ticks (a 16-tick day without the pawn shop won 12%). Rent is
160, 300, 720, 1400; 160, 300, 640, 1500 put 49% of evictions in week four.

After (500 runs; critic 300): knows the game 31.4%, first-timer 21.6%, week one paid 97.5%. A win is about
90 minutes and 53 deals. The pawn shop pays 17% of rent nights and 48% of wins use it at least once.
Evictions with stock worth more than the shortfall: 56%, from 90%; at the middle the stock is now worth
1.2 times the shortfall, from 4.4. Evictions short by a quarter of the rent or less: 14%, from 35%. A
middling eviction is now 68% short: when a run ends, it is not close.
Kits (300 runs): Box of Junk 31%, Dad's Garage 21%, Crate Digger 36%, Smooth Talker 44%, Deep Pockets 29%.

Still wrong: FAIR END keeps its SHITE mark because it counts stock at true worth and the pawn shop pays
40% of a low guess; the bar may be the thing that is wrong now. Close calls are 20% before pawning.
Skill by weeks paid is +0.2. Dud weekdays rose to 11% and 48% of days still end mid-chat. Nobody has
tried pawning midweek to free a shelf, and the bots never do.

## After the pawn shop: what moved and what did not (2026-11-12)

- Kits: Dad's Garage starts with 110 (from 70) and Smooth Talker with 160 (from 200). Over 400 runs each:
  Box of Junk 32%, Dad's Garage 26%, Crate Digger 38%, Smooth Talker 37%, Deep Pockets 29%.
- CLOSE CALLS now counts a rent night only paid by pawning as close: 30%, OK. Before pawning it is 20%.
- Skill did not move. Tried, 200 runs each: a hated reply that costs twice as much (weeks paid 2.6 against
  2.8, as before); that plus a loved reply that also buys patience (both bots gain, 39% and 53% wins); a
  knowing bot that distrusts the Shark's listings and trusts Gran's (no change at any setting). Knowing the
  people is worth about ten points of win rate and 0.2 weeks, whatever is done to the replies. What limits
  a run is the clock, and nothing a veteran knows saves time.

## Knowing someone saves time (2026-11-12)

The reply a person loves, used as one of your first two moves in a chat and before you have set them
off, adds 0.5 to the ground they give (`SOFT.opener`, on top of the usual 0.4): one reply does the work of
three. The first version only counted the very first move, and it did nothing for the gap: FIRM and SPLIT
cannot be a first move, and 13 of the 48 love one of those.

The critic now prints how often each bot manages it: the careful first-timer in 7% of chats it haggles in,
the one that knows the game in 25%; the first-timer sets someone off in 10% of chats, the other in 1%.

With both bots winning more, rent went to 160, 300, 800, 1500. Over 600 runs the bot that knows the game
wins 34.0% and the first-timer 23.2% (it was 31.4% and 21.6%). The critic's 300: 39% against 25%, and 2.9
weeks paid against 2.6. That is 0.3 weeks; the bar for OK is 0.36, so SKILL SHOWS is still SHITE, by less.
The gain is small and partly inside the noise of these run counts. Week one is paid 97.5% of the time.
Kits (300 runs): Box of Junk 33%, Dad's Garage 28%, Crate Digger 28%, Smooth Talker 36%, Deep Pockets 31%.

The knowing bot only lands the opener in a quarter of its chats. The rest are scammers, passers-by, deals
taken at the first price, and loved replies it cannot afford to make (an offer above what it will pay).

## A guard that found a bug, and the rent that followed (2026-11-12)

FAIR END used to count stock at what it was truly worth. With a pawn shop the fair question is whether
pawning would have paid the shortfall, so that is what it marks now; the old figure is still printed (51%).
A bot always pawns, so the answer should be none. It was 7%: pawning was refused when the day ended away
from home, though the night always ends at home. Fixed in `pawnBlock()`; it is 0% now.

Two bot experiments, neither kept: a first-timer that does not happen to play the two-step combos does
no worse (2.6 weeks either way), and no rent curve gets evictions under 45% in one week, because week one
is paid 99% of the time and the losses fall in weeks three and four whichever way the curve leans.

Rent is 160, 300, 780, 1575, the curve that splits those two weeks most evenly. Over 600 runs the bot that
knows the game wins 34.3% and the first-timer 26.2%. The critic's 300 runs: THIS IS GOOD, 15 good, 5 ok,
none shite. Two of the ok marks are on their bars: knowing the game adds 0.4 weeks paid (bar 0.36), and 45%
of evictions fall in week four (bar 45%). Another set of seeds could put either back under.
Kits (300 runs): Box of Junk 34%, Dad's Garage 29%, Crate Digger 29%, Smooth Talker 39%, Deep Pockets 29%.

Week one is no longer a test: 99% pay it. It was meant to be about nine in ten.

## Three rent shapes, none kept (2026-11-13)

Rent stays 160, 300, 780, 1575. Three other shapes were played; each buys one thing and pays with another.
The choice between them is about feel, so it is Joel's, not a bot's.

| Rent | Knows wins | First-timer wins | Worst week for evictions | What it costs |
|---|---|---|---|---|
| 160, 300, 780, 1575 (kept) | 34.3% | 26.2% | 45% in week four | week one is no test (99.3% pay it) |
| 240, 290, 620, 1350 | 36% | 27% | 34% in week three | skill: knowing adds 0.2 weeks, under the bar (SHITE) |
| 160, 430, 640, 1250 | 30.3% | 24.0% | 36% in week four | three first-timers in ten are out in week two; combos 36% (OK) |

The first row's wins are 600 runs; the second row is the critic's 300 (its seeds run about five points kinder
to the knowing bot); the third row's wins are 600 runs and its evictions the critic's 300.

A harder week one. $260 is the rent 89.6% of first-timers pay, the old nine-in-ten target. Put on top of the
present curve it drops wins to 18%: the cash left on Monday morning falls from about $120 to $45, and that is
the stake for week two. With the later weeks eased (the second row) evictions spread out and close rent nights
reach 40%, but luck decides week one and knowing the cast does not help yet, so the skill gap halves.

A dear week two. The critic liked it (38% against 21%, knowing worth 0.5 weeks), but over 600 other seeds the
gap was 30.3% against 24.0%, no wider than now. The skill gain was the seeds.

Bot habits tried on the knowing bot, none kept: sitting through shorter rambles (36.0% against 34.0% over
300 runs, inside the noise), two buying chats at once instead of three (no change at all), and shopping first
from sellers it can open well with (33.3%, and 30.7% when it leaned on it harder). Knowing who to buy from is
worth nothing because cash, not time, is what a run is short of early on.

`npm run sim -- rent` was wrong since the pawn shop: it set each week's rent by cash alone and suggested
160, 100, 200, 650. It now counts what pawning everything would add. At 0.75 it gives 160, 450, 550, 950,
which the knowing bot wins 48% of the time in the critic's 300: too easy, and a run that pawns everything to pay is bare next week.
