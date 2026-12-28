# handoff archive

Every dated handoff entry, newest first, moved here unchanged from
`handoff.md` on 2026-12-23 so a session starts by reading a page, not 2,470
lines. Search it (`grep -n`) when a task touches an area; the README has the
reasoning behind each model choice.

## 2026-12-28: Weekly numbers check; NBA's shown share 0 → 0.58 (pull request)

**What.** Re-measured on the settled prop record. (1) Shown share, fitted
by log loss on an earlier window, Brier on the later one. NFL (2,255
settled): 0.14 fitted to 12-09 / 0.10 after; 0.12 to 12-15 / 0.11 after;
validation Brier 0.21392 at 0.12 vs 0.21395 at 0.19 (Δ/SE −0.07); no TDs
0.13, and 0.19 is better there. Kept at 0.19. NBA, pulled model (since
12-23T19:00Z, 1,144 settled, all gap 5+, 37 games): 0.58 fitted to 12-25
(379), 0.79 on 12-26 to 12-28 (765); validation Brier 0.24853 at 0 →
0.24465 at 0.58 (Δ/SE −2.3 by row, −1.4 clustered by player-game). Each
day alone fits 0.56-1.02. Changed in `props.js` with the How-this-works
sentence. (2) NFL gap 10+ by model chance: 70-80% 115/192 (60%), 60-70%
293/565 (52%), 80%+ 29/54 (54%, ±14): 80%+ still below 70-80%; the order
is legacy since v2 (Tonight sorts by shown chance). (3) NFL 15+, no TDs,
n 494: +2.5% ±8.7 logged, +1.5% ±8.5 at the close; since 12-23 −20.5% ±25
(n 55). (4) Both books on file, DK and FD quoting the side at logging and
close: NFL n 101, DK alone −14.3% ±19 logged / −16.6% close, shopping
+3.9% ±5 at both; NBA n 755, DK alone +5.5% ±7 / +2.4% ±7, shopping +1.8%
±1.9 / +3.1% ±1.8. "Best of two" = better line for the side, then better price.

**Why.** Weekly scheduled check of constants fitted on a small record.

**State.** Pull request open, not merged. Local gate 819/819.

**Not done.** NBA's 0.58 is on logged props only (gap 5+); the 12-23
value of 0 was measured on every offered prop, rebuilt from git history,
and that was not redone. Analysis script not committed.

## 2026-12-27: Tonight v2 (Trading's diff, reviewed)

**What.** Trading's diff against `71fc52c` (Slack #sports-betting): picks
list first with one pinned control row, parlays below, a detail panel over
the page, "Most likely" by the shown chance, the shown chance on the league
boards and My bets, Under picks argued as unders on the boards. Review added
back what the diff had dropped from the page: the settled record with its
sample size, why NBA is a test group, each board's and price file's age,
"nothing here is a guarantee" and the parlay independence caveat (PRODUCT.md
1, 3, 5), with a DOM test.

**Why.** The owner found the page clunky (2026-12-27) and approved the
mockup. Sorting by the shown chance was checked on the NFL record (1,009
settled picks at 10+): by fifths of shown chance the hit rate runs 17%, 47%,
55%, 58%, 55%, so higher shown is not worse, though the top fifth is flat.

**State.** Merged. Checked in a browser at 390 and 1280: 7 rows on the first
screen at both, the panel opens in under 0.1 s and closes on Escape, no
stale-CSS line.

**Not done.** Parlays page and its dead-end slip, the NFL "Highest chances"
strip listing started games (both from Trading's list) are untouched.

## 2026-12-24: The NBA refresh's sanity check no longer depends on the board's first player

**What.** `props.test.mjs`, "the NBA model prices a book's line...": takes
the first player whose line 30% under his projection clears the pick bar.

**Why.** Run 51528537253 (06:39Z) fetched the Christmas board, whose first
player is Isaiah Hartenstein (9.9 points). With the market pull his 6.5
line clears the book by 3.9 points, under the bar, so nothing logged, the
test failed and the NBA board was not committed.

**State.** Merged; NBA refresh re-run.

**Not done.** Other tests that read the live boards were not audited.

## 2026-12-23: A watcher restarts a clock whose runner was lost

**What.** `clock.mjs --watch` and `.github/workflows/watch-clock.yml`: a
second long job that every five minutes starts a new clock when none is
running or queued and a game starts inside the clock's horizon. The clock
starts a watcher whenever none is running. `watchAction`, `watcherNeeded`,
tested in `props.test.mjs`.

**Why.** Clock run 51445297643 lost its runner (GitHub: "The hosted runner
lost communication with the server") and ended at 23:28Z. The hourly
schedule had fired twice that day, so no clock ran until one was dispatched
by hand at 23:41Z. The three 00:00Z tips lost their early pregame capture
(their late one was taken at 18 minutes).

**State.** Merged. The first watcher starts on the clock's next tick.

**Not done.** A runner that is lost still counts as running until GitHub
marks it failed (unknown how long; this one ran 1h44m and was last seen
dispatching at 22:30Z). Both runners lost at once still stops both; the
hourly schedule is the fallback.

## 2026-12-23: The prop record keeps both books' prices

**What.** `track-props.mjs logPicks`: a new pick carries `books` (every
book's line, over and under for that prop when it was logged) and, at each
close, `closeBooks` (the same at the close, with `at`). Picks logged before
this have neither. **Why:** the early-vs-close check showed NBA's record
edge was the early price; with both books on file the record can split
line shopping between DraftKings and FanDuel from the model's own edge.
Give it a few weeks of picks before reading it.

## 2026-12-23: Tonight shows calibrated chances

**What.** The model's chance ran well over what hit, more at bigger gaps
(NFL no-TD 15+: said 71%, hit 51-55%). `props.js shownChance`: the book's
no-vig chance + SHOWN_SHRINK share of the model's difference (NFL 0.19,
fitted on the record by log loss, 0.21 / 0.17 on the two windows; NBA 0,
since the pulled NBA model adds nothing over the book on offered props).
Display only: the gap that makes a pick, the sort and the parlay picker
still use the model's chance, and the bet log keeps the model's chance
(legOf, slip.all) so My bets grades the model. Boards' "Site says" unchanged.

**Also measured (not shipped).** Logged price vs the same book's close, no
TDs: NFL 15+ +6.2% logged vs +5.3% at the close (±10), within 30 min of
the start +3.5% vs -0.5% (±14): not distinguishable from zero. NBA loses
2-6 points of return between the logged price and the close at every gap:
its record's small edge was the early price, not the model.

## 2026-12-23: NBA pregame capture, two weeks (minutes study)

**Why.** Phase 1 of the NBA work: on the 8,843 offered props, nothing free
on file (game total, spread, injury report, returns) explained the minutes
miss (under 1%), and the true minutes would have beaten the books. To learn
whether free pregame sources can, the clock now starts `capture-nba.yml`
twice a game (`clock.mjs pregameDue`: 35-55 and 8-20 minutes out) until
2027-01-07T08:00Z, saving ESPN's depth chart, injury report and the game's
total and spread to `nba-pregame/<day>/<game>.json` (~2 KB a snapshot).
ESPN has no starters before the tip; the depth chart's first per position
is its projected lineup.

**Next.** After 2027-01-07: measure how much of the minutes miss the
captures explain (depth-chart start vs recent starts, injury report at the
late snapshot vs board time). Meaningful: build a minutes model. Not: NBA
stays a test group. Then remove the capture (CAPTURE.until already stops it).

## 2026-12-23: NBA chances pulled toward the books' lines; NBA props to the test group

**What.** Owner saw NBA picks overloaded with unders (82%). Measured on all
8,843 NBA props the books offered 11-24 to 12-22 (rebuilt from git history
of the data files; analysis scripts not committed): the model gives overs
46% at the books' lines against 49% actual, and its biggest disagreements
are the book being right. Shipped `marketPull` 0.5 / `marketLift` 1.02
(nba.js) read in `props.js siteChance`, passing the README rule, and
`TEST_ONLY_SINCE` (nba.js) so `tierOf` logs NBA props as the test group
from 2026-12-23T19:00Z. Record page and Tonight explain it. README section
"The NBA's unders, measured at the books' lines".

**Not done.** The model has no NBA edge yet; the way in is minutes,
starters and returns. To lift the test-only rule, the record has to beat
the books' prices.

## 2026-12-18: A failed Pages deploy is re-run by the clock

**What happened.** At 20:02 UTC GitHub's runners could not reach github.com
for about a minute. The scheduled NBA refresh failed at checkout (harmless:
the clock's dispatched refresh a minute earlier had already pushed), and the
Pages deploy of that push failed at checkout too, so the live site stayed on
the 19:02 data. Re-ran the deploy by hand; it went out.

**Fix.** `clock.mjs redeploy`: each tick, the clock looks at the newest
"pages build and deployment" run and re-runs it if it failed, up to three
attempts (a deploy that keeps failing is a person's). Test in
`props.test.mjs`. Limits: the clock only runs on game days, and a refresh
that fails at checkout is not retried; the next hourly run covers it.
The re-run path is untested live until GitHub next drops a deploy.

## 2026-12-18: Emerald and gold palette

**What.** The owner picked the Trading bot's palette #2 (emerald and gold,
white logo) in Slack. Applied by hand from its diff, which was against the
pre-review redesign: tokens in `board.css` (accent #22C55E, ink #061C10,
cooler ground and panels, hairlines 11%/20%), the logo in text white, the
stat tile, Tonight's hit chances and the home's links in `success`, and
`warning` gold only on the "Most likely" slip's border and badge (no glow,
per DESIGN.md). DESIGN.md's tokens, prose and decisions log updated.
Site-wide, since the accent is one token: every page's pressed controls
and headline figures are now green.

## 2026-12-18: Tonight says reload when the browser kept an old board.css

**What.** Right after the redesign deployed, the owner's browser showed the
new page with the old stylesheet (host cache, ten minutes), so the cards
were bare text. `index.html` now probes a hidden `.slipcard` at mount and,
if it has no radius, puts a `.stale` line above the list asking for a hard
reload. Test in `dom.test.mjs`; lesson added under "Three cached files".
Checked in a browser with the real old `board.css` served: the line shows;
with the current one it does not.

## 2026-12-18: Tonight's picks redesigned around hit chance, with suggested parlays

**What.** Built by the Trading bot (Grok) from its mockup, which the owner
approved in Slack; reviewed and adjusted here. `index.html` now leads with
up to three suggested NFL parlays (legs at 70–80%, no touchdowns, one leg a
player and a game, ranked by recent form plus a defence-sheet bonus), then
one card a player with hit chance as the big number, search, game and prop
filters, a "Most likely to hit" sort (default; "Biggest gap" kept) and Show
more. Logic in `tonight-picks.js`, tests in `tonight-picks.test.mjs`,
styles in `board.css` (`.slipcard`, `.pc`, `.tools`).

**Review changes.** The band order (70–80%, then 60–70%, then 80%+) is
measured on the NFL record only (checked: 72/108, 180/339, 17/33 at gap
10+); the NBA record shows no drop above 80%, so NBA rows sort by chance.
Styles moved out of an inline `<style>` onto the design tokens (no
gradient, no glow), and `.scard` renamed `.slipcard` (it clashed with the
cheat-sheet card). The slip's chance is labelled as the model's, legs
treated as independent.

**Not known yet.** The 80%+ demotion rests on 33 settled NFL picks; re-check
once the record has more. The gap and book price are off the cards (still
in How this works and on the boards).

## 2026-12-17: Tonight's picks says why a league is missing; a tighter phone layout

**What.** From the Trading bot's review in Slack (#sports-betting). (1) A
league with a board but no rows now gets a muted line above the list
(`.picks .quiet`), e.g. "NBA: the books had no NBA player lines up when
prices were read 3 hours ago". The reasons moved into `props.js quietWhy`
(one copy; the empty-list message uses it too), and an empty price file
(`count: 0`, `offers: {}`) is no longer reported as "nothing clears 10
points". (2) On a phone, `.tonight` rules compact the tile, the intro
prose and the control bar, and unpin the bar: the first pick's top moved
from 681px to 619px of an 844px screen, and the whole first pick now shows.

**State.** Tests first: `props.test.mjs` (quietWhy) and `dom.test.mjs`
(the page asks props.js, keeps no copy). Full suite green.

**Not done.** Trading's half: search, filters by game or prop, and EV on
each row. The "1 league" tile is unchanged; the note explains it.

## 2026-12-11: points + rebounds and points + assists on the NBA board

**What.** Two more NBA props, `pr` and `pa` (`nba.js` STATS), asked for by
the owner. They flow through everything keyed on STATS: the board, the
card, Tonight, the record, My bets, live counts, parlays. Prices: markets
`player_points_rebounds` and `player_points_assists` added to
`props-leagues.mjs` (PropLine's one request; The Odds API backup still
asks for three markets only, to keep its credits).

**State.** Shipped. Decay 0.94 for both, chosen on the fit window and
validated; opponent and teammate-out terms checked for both; table in
`nba.js`, summary in the README ("Points + rebounds and points +
assists"). Tests written first for the stat table, the settle, the market
map and the packed pools.

**Decisions.**
- The pools in `nba-data.js` are packed (`packPool`, `runs` in place of
  `exp`): seven unpacked pools would have failed the fetcher's 1 MB check
  on a full night. `nba.js` poolSize and poolReads unpack on first read;
  the NFL file is untouched.
- The terms stamp on a record row is longer (seven columns); the test's
  length limit went from 180 to 240.
- `experiment-nba-bias.mjs` is pinned to the five props it was run on.

**Not known yet.**
- (Settled 2026-12-11T23:15Z.) PropLine returns both markets: the first
  prices run after the push carried pts + reb for 13 players and
  pts + ast for 10, beside the other five.
- No live record on either prop. The page notes say "checked 2026-12-11";
  the older five props' notes still quote 2026-11-23 figures, and all
  seven run about a point warm on validation today.
- The pool terms were not re-measured for these two.
- The money record now logs up to four bets on one player's scoring a
  night (points, pts + reb, pts + ast, pts + reb + ast) when all clear
  the gap. They win and lose together, so the record's pick count
  overstates how many separate opinions it holds. Raised by the review,
  not changed: whether to cap picks a player is the owner's call.
- A browser holding the `nba.js` from before the packed pools is told to
  reload (`football-board.js` packedPools); the Tonight page has no such
  guard and shows NBA projections without chances until it reloads.

## 2026-12-10, night: the site reorganised around the book's line

**Asked:** the owner's ranked list of twelve fixes (free sources only).
README, "Tonight, the book's line, My bets".

**Shipped, by the list's numbers:**
1. `index.html` is Tonight's picks (`props.js slate`, `tonightHtml`); the
   old home is `slate.html`.
2. Board rows at the book's line, gap sort, game filter, start times,
   started games last (`football-board.js bookOf`, `bookCells`).
3. The card leads with the book; its line is a rung; Log bet and Track
   on both boards.
4. `props.js PICK_GAP` 10; 5 to 10 is `tier: "test"` in the report.
5. `refresh-nfl.yml` game-day crons; the tile says the board's age; a
   team with no game is off every view.
6. `bets.html` is My bets with the live tracker in it (`bets.js`
   `outcomeOf`, `money`, `setStake`; `live.js basketballLine`,
   `lineOf`, `stateOf`). `live.html` is a stub.
7. `nav.js` writes the one nav row.
8. `record.html` money first (`props.js moneyHtml`,
   `track-football.mjs summarisePicks` for the sides' weeks);
   `clock.mjs` + `clock.yml` for closes near the start.
9. `fetch-football.mjs firstSeen`; the game view is a schedule.
10. `props.js legPrice`, `parlay-page.js` price tags,
    `track-football.mjs parlayReturn`.
11. `teams.html` By game / All teams; two stubs.
12. Short notes, "How this works" folds, plain labels.

**Read before trusting it:**
- The clock has not run a weekend yet. Check the Actions tab and the
  record page's closing-line sentence after Sunday.
- The 10-point bar was set from the record it is now reported on. The
  NBA's gap table does not support it.
- `nfl-data.js` on disk still carries the feed's undated opens until the
  next NFL build writes `open.seen`.
- The board and card tests in `dom.test.mjs` for item 2 and 3, the clock
  tests and the first-seen test were written in the same step as the
  code, not before it. Items 4, 6 (`bets.js`, `live.js`), 8, 10 were
  test-first.

**Next:** alternate-line prices for parlay legs (terms first); make the
5-to-10 test group visible on the boards as such; phone layout of the
board row is tight at 390px.

## 2026-12-10, later: a teammate out is in the NBA projection

**Asked:** build the teammate-out term. README, "A teammate out".

**Shipped:** `nba.js` `absences()` (the rotation and what each player's
own games have seen missing), `statVacFactor`, `ptsVac` to `praVac` 0.25,
`vacMinutes` 20, `vacRecent` 6, `vacDecay` 0.85. `fetch-nba.mjs`: the
walk feeds it and yields it as `d.absent`; `sat()` is the replay's
hindsight; `boardPayload` reads the injury report and writes
`vac: { r, o }` on a row (the football boards' field, so the page, the
tracker and the book comparison already read it). The pools carry no
term, as measured. Terms string ends `vac 0.25/… 20/6`.

**Read this before trusting a replay number for it:** the replay knows
who sat; the board knows the report. `node experiment-nba-absent.mjs`
prices both from the committed builds. Today: about half the gain at the
last build before a tip, none at the first build, so none in the record.

**Dead:** the NFL's plain vacated share (94% of team-nights have
somebody missing); a symmetric term that also lowers (worse with the
report); strength 0.5.

**Next:** rerun the experiment in a month; measure how often a
questionable player sits and whether counting him half out holds up;
October still runs warm.

## 2026-12-10: the NBA pool reads by band and keeps most of a season

**Asked:** "prove to me the model is wrong", then "fix the model". The
proof and the fix are in the README, "The pool: how near, how long".

**Shipped:** `nba.js` `poolBand` 0.15, `poolMin` 300, `poolKeep` 12000
(was the nearest quarter of 6,000). `poolReads` is the only function
that changed; every consumer (board, tracker, props, replay) goes
through it. The terms string now ends `pool 0.15/300/12000`, so the
record's rows split by era at this commit and a board file built under
the old reading is flagged stale until the next refresh.
`fetch-nba.mjs POOL_GAMES` 900; the replay's walk starts a season before
its window. Clears the rule on all five props, both windows, fixed
lines.

**Not fixed, and said so in the README:** the picks overstate against a
book by about six points whichever way the pool is read; October runs
warm. **Dead:** a pool of board players only (fails on fixed lines).

**Next:** the teammate-out term (built the same day, entry above);
then, once the props record has a second window, the shrink of a
pick's chance toward the book's.

**Also 2026-12-08:** `props.test.mjs` took the first eligible player on
the live board for its pricing test and failed the NBA refresh four
times when that player was listed Out. It now takes the first one not
ruled out.

## 2026-11-24, later: props are live, the NBA is in, picks are tagged

**Live:** the owner added `PROPLINE_API_KEY`; the first NFL run fetched
777 offers and logged 314 picks (40% of offers). The owner's reading,
which the data supports: the model is off, mostly on role; do not cap,
tag and learn.

**Changed after that run, at the owner's direction:**

- One pick a player and prop, at the better-priced book (`pickKey` has
  no book in it). Existing two-book pairs merge on the next `log` run
  while their game is still ahead.
- Every pick carries `role` (`props-leagues.mjs roleOf`: NFL snap share
  season against last three, NBA minutes a game against the
  recent-weighted figure) and the record reports by gap bucket and by
  role (`reportOf` `gaps`, `roles`).
- A yes-only touchdown is priced against an estimated cut:
  `props.js ONE_SIDED_CUT` 10%, **an assumption**, replaced per book by
  `cutsOf` when the book posts ten or more two-sided touchdown prices.
- NBA props: `props-leagues.mjs`, `--league nba`, wired into
  `nba.html`, `record.html` and `refresh-nba.yml` (after the board
  build, on purpose).

**Mixed rules in week 12's record:** touchdown picks logged on the
first run measured the gap against the raw price (no `cut` on the
row); those logged after measure it against the cut-adjusted one. The
touchdown row and the gap buckets for that week hold both.

**The role weight shipped** (README, "The last three games"): `nfl.js`
`rushRole` 2, `passRole` 2, `recsRole` 3 (`roleGames` 3); receiving
yards and rush + rec stay 0, worse on both windows. Stamped in
`D.model` and in the board's stale-totals check. `record.html`'s static
replay rows were re-read from a full replay of 2023 to 2026 to date.
**It does not fix the cases that prompted it** (Dobbins 43.6 → 35.0
against a line of 5.5). The next idea, not built: project volume from
the last-three snap share directly.

**The NBA's unders (2026-11-24): measured, nothing shipped.** README,
"The NBA's unders"; `node experiment-nba-bias.mjs` reprints it (four
minutes). Two earlier notes here were wrong and are replaced: the model
does not project below the lines (its projection is about 4% above
them), and its projection does not run high either (mean actual over
mean projection is 0.99 to 1.00 on board players in every third; the
"93 to 98%" was a mean of per-game ratios over the pool, the wrong
statistic). The unders are skew: a line at 96% of projection goes over
about 48% of the time, so chances scatter around 48 and a five-point
bar catches the low side. More shrink (K 4, 8, 16), a deflator fitted
on 2024-25 and a narrower pool share all fail the rule. Tonight's
unders do not cluster on high projections (94 / 91 / 79% by third).
The stand-in-line returns in the README (+10%) are beatable by
construction and are not an edge. Untried: a pool restricted to
players who pass the board's own gates (it takes anyone with three
games and half the floor).

## 2026-11-24: prop picks at a book's price (version 1, waiting on a key)

**Asked:** a written plan for showing DraftKings and FanDuel prop lines
and prices beside the board's numbers, logging picks and settling them
for money. Built as planned except where noted. README, "Prop picks at
a book's price", is the reference.

**State:** everything is in and tested; **nothing is live** because no
provider key exists. `nfl-props.js` and `nfl-props-record.js` are
committed as `null`, and with them null every page is unchanged.

**The owner's steps:** sign up for a free PropLine key; add it as the
repository secret `PROPLINE_API_KEY`; run "Refresh prop lines" by hand
and read the log; check 20 lines against the books' sites.

**Files:** `props.js` (pure; parse, match, de-vig, chance at a line,
gap, CLV, settlement, the page's tables), `fetch-props.mjs`,
`track-props.mjs`, `props.test.mjs` (in all six gates),
`.github/workflows/props.yml`, `props-overrides.json` (normalised feed
name → ESPN id, empty). Wired into `football-board.js` (`cfg.props`:
the row's `.bk` tag, `bookFor` at the end of both drawers),
`game-page.js` (`book` section), `record.html` (`#nfl-book`).

**Decisions**

- **This reverses "chances, never a price" (2026-10-17) for NFL props
  only**, on the plan's say-so. Parlays, top plays, game lines and the
  other boards still show no price, and their copy still says so.
- **PropLine's real format is not The Odds API's.** Three outcome
  shapes, several markets under one key with a `line_type`, the player
  in `name` for most touchdown markets, sport key `football_nfl`, no
  `regions` parameter, key in a header. Read from its docs; the plan
  assumed otherwise.
- **No archive of fetched lines** (the plan asked for one): PropLine's
  terms prohibit publishing odds dumps and line-movement history, and
  the repository is public. Picks only.
- **The two biased markets are flagged, not corrected.**
- **Void is "no box-score line"**, pending the books' house rules.

**From the reviews, fixed before the first commit:** a whole-number
line read the over half a unit too generously (now the model's N − 0.5
rule, with the gap taken given no push); picks could be logged from an
hours-old prices file (now 90 minutes, and never against a board built
after the fetch); ruled-out players were priced; a one-sided box score
voided picks for good; closes with nothing to compare counted as moved
away. **Known and left:** the void rule flatters overs (README); a
return touchdown is not a touchdown here; The Odds API backup is by
hand only, since a scheduled run would spend its month in a day.

**Not done:** prices on top plays and parlay legs, line shopping,
alternate lines, NBA, backfill. **Not verified:** any live response;
the picks' `price` for a one-sided touchdown is the Yes price.

**Watch for on the first live runs:** the unmatched-names list in the
workflow log (add to `props-overrides.json`); two books doubling the
pick count; hourly `props:` commits (about 130 a week).

## 2026-11-24: the game projection starts from the line

**Asked:** a review of the WSH–CIN game page found the model's score
(WSH by 0.5) leading a page whose line had CIN by 6, then a sentence
saying the model does not beat the market. Diagnosis: `buildTeamRatings`
counted three seasons of games equally. Four fixes were asked for.

**Shipped** (README, "The game projection starts from the line", has
the tables; `node experiment-lines.mjs` reprints them):

- `nfl.js` `ratingHalfLife: 150`: a game's weight in the ratings halves
  every 150 days back from the newest game. Margin
  error better by 3 SE on validation. `marginSD` 14.29 → 12.95.
- `nfl.js` `anchorGame(projection, line)`, `marketWeight: 0.9`,
  `lineMarginSD`, `lineTotalSD`: the shown projection is the line moved
  10% toward the model. Used by `game-page.js` head, the board's game
  drawer (`market` → `projection` → `model alone` rows) and
  `home.js footballCard`. `pickGame`'s moneyline is the anchored
  favourite; spread and total leans are unchanged.
- Copy: `nfl.html` banner, moneyline verdict and games note; the home
  caveat. Numbers are the full replay's (901 spreads, 736 totals, 708
  moneylines).
- `backtest-nfl.mjs`'s moneyline test grades the anchored chance.

**Decisions and what the data said**

- The model's measured weight beside the close is 0.02 ± 0.12, and
  negative on validation. 10% ships because it was asked for and costs
  nothing measurable; do not raise it without a measurement.
- A quarterback-out term fails validation and did not ship. No other
  injury term was attempted. The line carries both.
- Props share the ratings and did not move (paired Δ exactly 0 under
  `--fixed-lines`), so the prop constants were not re-measured.

**Left as it is**

- The moneyline record reports return on stake, not only wins
  (`pickReturn`; `mlLine` rows carry `price`, the picked side's
  American odds when recorded, stored and never shown as a quote).
  Rows before 2026-11-24 have no price and no return.
- The record was scanned for spread or total picks against a null
  line (the `pickGame` bug): none in 489 game picks or the slips.
- The record keeps two moneyline rows: `ml` (the model's own side, to
  2026-11-23) and `mlLine` (the anchored favourite, from 2026-11-24).
- `lineMarginSD` and `marketWeight` were read off the same 907 games
  the moneyline Brier is scored on: that comparison is in-sample.
- Ratings age from the newest game on file, not from today (the ridge
  is added to the summed weight; see the comment in `nfl.js`).
- The prop script factor (`football-board.js`, `parlay-page.js`) still
  reads the model's own projected points, not the anchored ones. Not
  measured.
- The total's calibration slope prints well above 1 against
  `totalShrink` 0.04 in the full replay (it did before this change
  too). Nobody has looked at whether the shrink is now too hard.
- README rows dated before today (the 48.1% of 480, the 0.2220 Brier)
  are the old model's and are left as history.
- The local `nfl-history.json` was refreshed to week 11 (979 games) for
  this; the measurements above are on that file.

## The NBA board (2026-11-23, latest)

The user: "Let's add the NBA." Shipped a third board,
`nba.html`, with its model, fetcher, replay, forward record and hourly
refresh. Scope was chosen without asking (the standing instruction is to
run to completion): the five standard props with ladders, and nothing
that needed a measurement nobody has (game lines, parlays).

**The stack, and what is shared.**
- `nba.js` (UMD `BetHouseNBA`, loads after `nfl.js`): `STATS` (pts, reb,
  ast, tpm, pra), `LADDERS`, `statEligible` (the one gate: 5 games, 15
  recent-weighted minutes, a floor per prop), `projectedStat`,
  `weightedStatTotal` (per-minute rate × minutes now), `lineFor` (the
  NEAREST half; football's rounds first), `terms()` / `TERMS` (one short
  string, the record's era stamp), `availability`, `parseRoster`. The
  pool arithmetic, the shrink and the roster/search helpers are `nfl.js`'s
  functions by reference; `nba.test.mjs` pins that with `assert.equal`.
- `fetch-nba.mjs`: `NBA` (the league object, shaped like
  `football-leagues.mjs`'s), `parseGame`, `parseScheduleEvent`, `wanted`,
  `calendarDates`, `slateDay` (Eastern, turning at 6am), `refreshHistory`
  (`history.done[season]` = closed dates, `history.missing` = finals ESPN
  has no box for), `seasonLines`, `walk`, `poolEntries`, `contextFor`,
  `pickSlate`, `boardPayload` (pure, tested), `buildBoard`. It reuses
  `parseInjuries`, `notActive`, `fetchRosters` from `fetch-football.mjs`.
- `backtest-nba.mjs`: the replay; `--fixed-lines --dump` writes what
  `compare-stats.mjs` already reads.
- `track-nba.mjs` is `run(NBA)` on `track-football.mjs`, which gained
  small league hooks: no touchdown row and no game picks without the
  model functions, no slips without `parlayProps`, `league.boxScoreLines`
  / `league.resultOf`, `settlePlayer(pred, line, M)`, the day file named
  `D.date` when the board has one, and `M.lineFor` for the recorded line.
- `football-board.js` is the page script for both boards. A page says
  `td: false, games: false, track: false` and gets the stat views alone;
  units, decimals, the pool's "who", the opportunity word and the game
  log's columns come from the model's stat table (`unit`, `decimals`,
  `who`, `opportunityWord`, `RECENT_COLUMNS`) with football's words as
  the fallback; `copy.before`, `qLabel`, `qTitle`, `statusNote`,
  `footNote`, `cfg.slate`, `cfg.positions`, `cfg.sport`. `nfl.js` gained
  `lineFor` (its existing rule, now named) and the board, tracker and
  slip call it. The NFL board's output is unchanged; its tests did not
  move.
- `home.js` `basketballGames`; `index.html` loads `nba-data.js` and
  `nba-record.js` (not `nba.js`), shows a card a game ("N projected"),
  counts NBA players in the tile and names the NBA in the record cell.
  `record.html` has `#nba` with the replay table and `#nba-live`;
  `record-page.js` `liveRecord(R, words)` (night / tip-off). `faces.js`,
  `fetch-teams.mjs` + `teams-data.js` (30 NBA teams), `nav.js` (Oct 20 to
  Jun 25). The nav on all thirteen files; `BOARDS` is 12.

**The measurements** are in `nba.js` beside each constant and in the
README under "NBA": fit 2024-25, validated 2025-26 + 2026-27 to date,
fixed lines, paired. Shipped: decay 0.92/0.92/0.92/0.95/0.90, minDecay
0.85, K 2 (threes 4), opponent 0.75, pool share 0.25. Dead: home floor.
Validation on own lines: every prop within 0.72pp, every rung within
2.4pp, 1,028,801 rungs.

**Decisions a new session should know.**
- The record's row stamp is `{terms: "<one string>"}` for the NBA. A
  first attempt dropped the stamp from rows that matched the day's; an
  existing test (`snapshot stamps each prediction with the model era…`)
  pins that a row made before stamps existed stays unlabelled, so the
  tracker's rule was left alone and the stamp was made short instead.
- The NBA pools are walked forward (as-of projections), unlike the NFL
  board's, which divide by today's line. Deliberate; README says why.
- The board leaves off a player absent from his team's last six games.
  Not measured; a judgment about stale lines. The replay does not apply
  it (it grades who played).
- `board.css`: `.bar{height:8px}` (the live tracker's) had been
  flattening the recent-games chart's SVG rects on the NFL board too. It
  is `.bar:not(rect)` now and `dom.test.mjs` pins it.
- Tonight's first snapshot is in `nba-record/2026-11-23.json` (183 rows,
  three games; the other seven had tipped before the board existed).

**Verified:** the named suite, 0 skipped (count in the commit); the pages
at 1440 and 390 in the headless browser (`nba.html` rows, drawer, ladder,
recent games, phone; `index.html`; `record.html`), no console errors, no
sideways scroll; a live `node fetch-nba.mjs` and `node track-nba.mjs
snapshot`. `/code-review` and `/security-review` outcomes are in the
commit message.

**The reviews** (independent agents, 2026-11-23). Security: nothing high
or medium; an event id must now be digits before it reaches a request
url; actions pinned by tag, not SHA, is the repo's existing pattern and
was left. Code: one medium, fixed (a request that failed all its retries
was treated as "ESPN has no box score" and the game given up on for
good; only a reply with no lines in it is now), and fixed lows: the game
log's dates were UTC's, a day late for every night game; `terms()` left
out the priors and the home strength; the page and the tracker did not
pass the home side the replay passes. Left standing, each small: the
board's two filters (ten minutes a game, absent six games) have no twin
in the replay; a slate's earlier finals are inside the lines the later
games are priced off; a postponed game keeps its date open and is asked
about every run; the shared `refresh` concurrency group can drop a
queued run behind a long one, as it already could.

**Not done, on purpose:** NBA game lines; an NBA parlay slip (needs a
lift measured on NBA slips); the live tracker and the bet log for NBA
props (`track: false` hides the button; `bets.js` `RECORD_DIR` is still
NFL only); the research pages and the game preview for the NBA; top
plays on the home; a vacated-minutes term (needs dated injury history;
the replay could only use who actually sat, which is hindsight); rest
and back-to-backs; a minutes chip. `local-check.sh`'s freshness step had failed
every day since the World Series because `provenance.mjs` read the newest
file in `history/` (baseball's) alone; it reads the newest record of any
board now (`RECORD_DIRS`).

## The game preview (2026-10-21, latest)

The user: a home game card should open a preview with the offence and
defence ratings and the consistency for that game. Shipped `game.html`
(`?id=<ESPN game id>`) and `game-page.js` (UMD, `BetHouseGamePage`:
`find`, `players`, `headHtml`, `ratingsHtml`, `matchupHtml`, `cheatHtml`,
`consistencyHtml`, `render`; `game-page.test.mjs`, in all five gates).
Every section is the module that already draws it, handed the game:
`teams-page.js` `rows`/`tableHtml` filtered to the two teams (ranks stay
among the 32; a column head re-sorts its table through one listener on
`#ratings`), `tendencies-core.js` `matchup`/`describe` for the families
past `SOFT_EPA`/`LEAN_SHARE` (the board's `.mfam` grid is NOT reused: it
lives inside football-board.js; the preview prints sentences instead),
`sheet-page.js` `listHtml`, `consistency-page.js` `rows`/`cardHtml` over
`players(data, game)`. `home.js` football entries carry `preview`;
`index.html` cards use `g.preview||g.board` with a "Preview X at Y"
label. `game.html` is not in `BOARDS` (nothing in the nav links it); it
carries the nav with nothing current and `dom.test.mjs` pins the shell.
Baseball cards still open the board. The NFL board's game rows link
it too: a game row's drawer opens with a `.dact` link to the preview
(`app.__detail` in the game view; a game without an id gets none).

## Four takeaways from xep.ai (2026-10-21)

The user asked for a review of xep.ai, then said "do this" to four of its
moves. Shipped: a **season dot** on the board switch on every page
(`<i class="dot" hidden>` after each `.prim` label; `nav.js`'s `inSeason(page,
now)` shows it by the calendar: NFL Sep 1 to Feb 15, MLB Mar 20 to Nov 5;
the words go in the link's title); the **vocabulary strip** on the home
(`#vocab`, three cells: Projection, Chance, Record; `#vrec` is filled from
`H.saidHit(data.records)`, the n-weighted said and hit across every
record's props); a **kicker over every section heading** on the home
(`.shead .sh > .kick + h2`, the dash drawn by `.kick::before`; the headings
became claims, the section names moved to the kickers, the meta lines
trimmed of what the heading now says); and **outlined pills** (`.pill.up/
.down/.warn/.good/.bad`: coloured text, a 55% border, a 10% tint; no solid
fill). Not taken: xep's grade of the gap between projection and line (that
is the price surface removed on 2026-10-17) and its paywall. Tests:
`saidHit` in home.test.mjs; the dots, the strip, the kickers and the pills
in dom.test.mjs (the nav test's `NAV_LINKS` reads a label up to the first
`<`, which is why the dot follows the label).

## No odds, no fair price (2026-10-17; shipped 2026-10-20)

The user: "We need to do away with the odds and the 'fair price' stuff. They
are not accurate and gives the user incorrect information." Scope chosen
(AskUserQuestion): **prices and the feed go, game lines stay.**

Removed: `fairPrice` from `nfl.js` and `score.js`; the fair price beside
every chance (rows, drawer headline band, arithmetic cell, ladder rungs,
tray cards, play cards, the slip); the typed price and its edge on the
football board (`priceEdge`, `pxCell`, `pxInput`, `edgeCell`, the Edge
sort, `onPriceInput`/`onPriceCommit`, the `nopx`/`priced` column
variants; `watchlist.js` lost `PRICE_KEY`/`priceKey`/`forSlate`/
`validPrice`/`parsePrices`); the slip's fair price, price box and edge on
both boards; the baseball board's DraftKings feed (`odds-data.js`,
`fetch-odds-espn.mjs`, `refresh-odds.yml`, the `.chip.mkt` tags, the
"whymkt" box, the stale-prices warning, `normName`/`marketFor`/`evAt`,
`amer`); closing-line value in the bet log (`close-odds.mjs`, `odds-close/`,
`clv.mjs`, `bets.js`'s `legClv`/`clvOf`/`summarise().clv`, the leg's
`marketKey`/`priceAtBet`/`noVigAtBet`/`noVigAtClose`/`priceAtClose`,
`bets.html`'s CLV block and `fetchCloses`); `edge.js`/`edge.test.mjs`,
`fetch-odds.mjs`, `make-sample.mjs`, `sample-odds.js`; EV labels on the
home (`home.js`'s `footballCard(model, D, g)` returns the projection
only); "needs 52.4%" on the record page; the game pick's `price` in
`track-football.mjs`.

Kept: the game lines. The NFL game view ranks games by the model's chance
to cover its likelier side (spread or total), shows the spread and total
as the market's numbers with the model's chance and point gap, no odds in
the market row, and the moneyline row with the replay's verdict.
`track-football.mjs` still records closing-line *movement* in points
(`clv` there is a line, not a price) and the record page still prints it.
`fetch-football.mjs` still writes `homeML`/`homeSpreadOdds` into the data
file (the ML pick in `pickGame` is gated on them); nothing displays them.
`backtest-nfl.mjs` keeps the moneyline Brier comparison with a two-line
`devig` of its own and lost the paid-at-the-close return.

Old bet logs that carry price fields lose them on read (`normLeg`). The
test list in the six gates dropped `edge.test.mjs` and `clv.test.mjs`;
`dom.test.mjs` lost the odds-feed, name-matcher, age and typed-price tests
and gained one that pins "no price surface" across the board and the
pages. README ("Closing line value", "Filters and sort"), DESIGN.md
(decisions log, Martian Mono list) updated. `chips.js` says "projected
players" where it said "priced".

## Graphite and electric blue (2026-10-17)

**What.** The user lived with paper and indigo for a day and preferred
a darker ground. Two dark previews of the live home (graphite with
electric blue, graphite with indigo) were screenshotted; the blue
shipped (the first of the three palettes offered on 2026-10-16). One
token line in `board.css` (`--bg:#0A0B0F`, panels #13151B/#1B1E26,
hairlines at 8% and 18% white, text #F4F5F7, accent #5B8CFF, success
#34D399, warning #F5B942, error #FB6B7E, `--ink` the ground),
`color-scheme: dark`, the three shadows back to black; `teams.js`
guards against a near-black primary again (`DARK` 0.02; the Steelers
paint gold) with its tests and the colours-file assertion restored;
`DESIGN.md` tokens, prose and a decisions-log row. The indigo variant
differs by the accent alone: `--accent:#7C8CFF` if he changes his
mind. Every page screenshotted dark through the no-cache server.

## Table stakes and the Teams page (2026-10-17)

**What.** Two user complaints. (1) "10+ rushing yards is table
stakes": `parlay-page.js` gained `MIN_RUNG = { recyds: 30, rushyds:
30, rushrec: 30, recs: 4, passyds: 200 }`, applied in `legs()` so a
rung under it is never a leg (the highest rung at the floor is taken
among rungs at or above the minimum; a player whose clearing rungs all
sit under it has no leg on that stat). The home's plays, the slip and
the parlay page all go through `legs()`, so all three follow it; the
parlay caveat (`footHtml(data, model)`) names the values; the drawer's
ladder still prices every rung. The numbers are a judgment call from
the user's own examples (he bets 20+ receiving, 4+ receptions, 50+
rushing); change the table if he wants them higher. Two fixtures in
`parlay-page.test.mjs` sat under the new floor (a 4.6-catch receiver
has no 4+ leg at 70%) and the tests now say so. (2) The Teams page:
`teams-page.js` has `VIEWS` (offence: team, plays/g, pass, PROE, the
three EPA figures, leans; defence: team, the three allowances, blitz,
soft spots), `DEFAULT_SORT`, `controlsHtml(view)` (a `Side` seg) and
`tableHtml(list, key, helpers, view)`; `render` writes `#tcontrols`
(new host on `teams.html`) and swaps the table on a view click,
opening on that view's own sort. CSS: ranks inline after the figure,
chips on one row, the table's min-width 720px. Rows went from ~120px
to 41px. After review: a sort key from the other view (a caller's
opts) falls back to the view's own default; the parlay caveat escapes
the stat label. Verified in the browser at three widths; 691 tests, 0
skipped.

## The baseball board's sticky control bar (2026-10-16)

**What.** The same bar on `baseball.html`: the bet-type strip and the
controls row (now `id="controls"`: bases, lineups, per team, day,
suggest a parlay) in `.cbar#bar` between the header and the bet log,
stuck while the board scrolls; the view's note folded under `#board`
in `details.method#how`; the phone's Filters button wired by the same
few lines at the end of the page's script. The page script is
untouched (it writes `#note`, hides `#tbwrap` and `#sugwrap` by id).
`dom.test.mjs` pins it like the NFL's. After `/code-review`: the
baseball note also carried live warnings (a replay day's "marked as
entered after the result", games under way, prices withheld), which
the fold hid; they now go to `#warn`, a visible `.note` between the
bar and the board, hidden when there are none, and only the method
folds; and on a phone the page's own `.ctl{flex:0 0 100%}` rule gave
the bet-type group its own row, so `.cbar>.ctl` shares the row with
Filters as on the NFL board. Verified on a replay day in the browser.
684 tests, 0 skipped.

## The NFL board's sticky control bar (2026-10-16)

**What.** Direction B's two edits on `nfl.html`. The bet-type strip,
the search and the view's controls row (`#controls`) now sit in one
`.cbar` (`#bar`) between the header and the parlay strip, stuck to the
top while the table scrolls; the method paragraph the board writes
into `#note` sits under the table inside `<details class="method"
id="how">`. On a phone only the bet type and the search pin; the
controls row is `display:none` until the `Filters` button (`#filters`,
`aria-expanded`) toggles `.cbar.open`, wired by a few lines at the end
of the page's inline script. The board script is untouched (it finds
`#controls`, `#find`, `#note` by id wherever they are). Two class
names had to be avoided: `.bar` is the live tracker's progress bar
(8px, overflow hidden; the bar collapsed to 23px until renamed) and
`.how` is the drawer's list (a test forbids a bare `.how` rule).
`dom.test.mjs` pins the bar's order, the Filters toggle, the folded
note and the phone rules. Verified at three widths; a full-page
screenshot draws the pinned bar mid-image, which is a capture
artifact, and the probe shows `position:sticky` at top 0 while
scrolled. The handoff's earlier "Next" for B is done; baseball keeps
its header controls (not asked). After `/code-review`: the fold's
summary rule is `.method>summary`, so the note's nested "How it was
checked" disclosure keeps `.note summary`; and on a phone the Filters
button hides when the game view has hidden every control, so it cannot
open an empty row (`:has()` in CSS, no script). `/security-review`
clean. 683 tests, 0 skipped.

## One nav on every page (2026-10-16)

**What.** The user asked for the other pages' nav to match the home.
Every page now carries the same `.mnav` markup: the two boards as a
switch (`.prim`), then Home, Bets, Live, Record (`.sec`), then
`Research ▾`, a native `<details class="research">` whose panel lists
Teams, Defences, Offences, Consistency and Parlays; the one link
marked `aria-current="page"` is the page itself (accent fill on the
switch, an accent underline in `.sec`, `surface-2` in the panel). The
count badges (`#betsn`, `#liven`) exist on the home only, which is the
one page that loads `bets.js` and fills them; the test forbids the ids
elsewhere. The old `.navlink` row and its `.boards` rules are gone
(`mock-b.html`, gitignored, still has one). `dom.test.mjs`: the two
navlink tests became one nav contract (every page links every page
exactly once, marks itself and only itself current, in the one order)
and the ONE-name test reads the nav on every page. Two traps on the
way: the dropdown's first class name `.more` collided with the board's
"show more" button rule and painted a full-width bar (renamed
`.research`); and deleting `.navlink` by line prefix left the rule's
second line orphaned, which the parser swallowed together with the
`.tile` rule, so the stat tile stacked on every page until the
fragment went. Checked by comparing every selector in the source with
the browser's parsed sheet (491 of 491). Verified at three widths on
the teams page and the bet log, the dropdown open on the NFL board and
the home; 682 tests, 0 skipped.

## The home as Direction A (2026-10-16)

**What.** The layout rework's first page. `index.html` is the research
dashboard the user chose from the mockups: `.mnav` (NFL | Baseball as a
switch; Bets, Live, Record with a count badge each when the log has
open bets or the tracker has props; the research pages linked from
their sections), the `.week` line (the NFL week when football is on
the slate, the long date, the slate heading and sentence), `#gscroll`
(one compact `.gcard.mini` a game, the stripe, logos, projected score
and favourite or pitchers and lineups, the whole card a link), the
`#caveat` note under it on a football day, then `.two`: `#playsec`
(six `.play` receipt cards) beside `#parsec` (the parlay strip as
before), then `#research` with `#tabs` over the existing `#conssec`
and `#cheatsec` strips (one shown at a time; a tab with nothing behind
it disabled; the section hidden when both are empty). `parlay-page.js`
gained `topPlays(list, {parlay, n, lift})` (buildSlip with every family
on and the players scope, n down to 2 until a slip builds; [] without
parlay.js) and `playCardHtml(leg, {fair, faces, league})`; the home
builds the legs on the slate day's games at the page's defaults with
every family on (`filter` with `fams` = all), so the touchdown is in.
`home.js` lost `topTD` and `topEdge` with the tops. `board.css` lost
`.hero`, `.bstrip`, `.btn`, `.tops`, the old `.gcards`/`.gteams`/
`.team`/`.gfoot` card rules and gained `.mnav`, `.week`, `.gscroll`,
the mini card internals, `.two`, `.plays`/`.play`, `.tabs` (the first
cut of the sed that removed `.team` also took the teams page's
`.teams` rules; the file was rebuilt from HEAD dropping only the
intended lines). `dom.test.mjs`: the home test rewritten for the new
structure (the tops-stripe test gone; the home exempt from the
navlink-row and tagline checks since it has its own nav; the strip
tests unchanged because the section ids and the module calls are).
`mock-a.html` (gitignored) is the visual spec and is now itself light.
Verified: 679 tests, 0 skipped; the home at three widths and the cheat
tab through the no-cache server (one MLB game today, six plays, the
slip, three consistency cards, twelve sheet cards). After
`/code-review` (10 findings) and `/security-review` (none): the home
builds the leg list once (`rawLegs`, on the slate day's games as a
string id set) and `stripHtml` takes it through `helpers.legs`;
`buildSlip` has a `partial` option so `topPlays` is one call; a play
card lowers only the first letter of a sheet label (`rec yards to WR`);
the tile says `games on Sunday`, not `games sunday`; the ONE-name nav
test scans the home's `.mnav` too; the tab-disabling statement is
pinned, not the word; `.two` hides when both its sections are; the
stale home comment and an empty media block left the stylesheet; the
card's league and state are escaped like everything else. **Next**: Direction
B's two edits on the NFL board (one sticky control bar; the method
paragraph folded under the table; on a phone pin only the bet-type
strip and put the other controls behind a Filters button), then the
other pages' nav to match the home's.

## Paper and indigo (2026-10-16)

**What.** The user wants the layout reworked and a modern, sleek feel.
He reviewed nhlpropking.com and linemate.io/nfl, picked Direction A
(a research dashboard home: a game scroller, receipt cards for the
top plays, the parlay of the day beside them, a tabbed Research
section) over B (a table-first board with one sticky control bar),
then chose the paper-and-indigo palette over graphite-and-blue and
charcoal-and-mint, all three applied to the A mockup on the live data
(`mock-a.html` and `mock-b.html` sit untracked in the repo root; the
throwaway palette variants were deleted once chosen). This commit is
the palette only: `board.css` `:root` tokens (ground #F5F6F8, panels
white, ink #0F172A, accent #3B5BDB, success #15803D, warning #B45309,
error #BE123C, `--ink` white), `color-scheme: light`, and the eleven
hard-coded tints (white-alpha hover and bar fills, the green, red and
amber chip outlines, the banner, the live cards, the slip warning)
rewritten as `color-mix(in srgb, var(--token) N%, transparent)` so
no colour is written twice. No page carries a colour literal, so
nothing else changed; `DESIGN.md` carries the new tokens, prose and a
decisions-log row. Verified by screenshotting all eleven pages, the
drawer and the NFL board at three widths through a no-cache server
(the headless browser had cached the old stylesheet on the first
pass). After `/code-review`: the bar label inside a recent-games bar
is ink only on a hit bar (it was white on a near-white bar); `teams.js`
guards against a near-white primary now (`LIGHT` 0.8), not a black one,
so the Steelers paint black on paper and the White Sox no longer paint
their silver; the slip's error box uses `.slip.warn` instead of the
old inline amber; `--muted-dim` is #67708A (4.5:1 on paper); and
`mock-*.html` is gitignored so the mockups can never publish. **Next**: build Direction A as the home (`mock-a.html` is the
visual spec; the top-plays ranking should use the record's hit rate
or edge, not raw chance, which favours the shortest rungs; the slip
needs the full width or shorter leg sentences).

## College football and the PGA Tour removed (2026-10-16)

**What.** The user is reworking the layout and asked to start by
trimming the fat: the college football board and the PGA Tour
make-the-cut board are gone. Deleted: `cfb.html`, `cfb.js`,
`cfb.test.mjs`, `cfb-data.js`, `cfb-record.js`, `cfb-record/`,
`cfb-td.png`, `fetch-cfb.mjs`, `track-cfb.mjs`, `cfbfastr.mjs` (+ test,
+ `experiment-cfbfastr.mjs`), `.github/workflows/refresh-cfb.yml`;
`golf.html`, `golf.js`, `golf.test.mjs`, `pga-data.js`,
`pga-history.json`, `pga-record.js`, `pga-record/`, `fetch-pga.mjs`,
`track-pga.mjs`, `backtest-pga.mjs`. The local caches
`cfb-history.json` and `cfbfastr/` were removed with their .gitignore
lines. Pruned in shared code: `football-leagues.mjs` is one entry
(`LEAGUES = { nfl }`; `membersUrl`, `outsiderCode`, `scoreboardQuery`
gone from the NFL entry since they existed to be null); the FCS
membership machinery in `fetch-football.mjs` (`membersFor`,
`parseMembers`, the `members` threading, `teamCode` is now just the
abbreviation, `parseGame`/`parseScheduleEvent` take no opts,
`fetchRosters(league)` reads the teams list only); `home.js` lost the
college branch and `golfLine`; `faces.js` lost the college-football and
golf headshot paths, the ncaa logo path and the id-keyed `teamKey`
(now the abbreviation for every league); `live.js` lost the
college-football feed; `bets.js` `RECORD_DIR` is NFL only, and after review: a
logged football leg whose league the log no longer grades is `void` at
`normLeg` (the book voids a market it cannot settle), `build` settles a
bet void when every leg is, and a mixed slip just loses the leg, so an
old log with a college parlay settles instead of sitting open forever;
`live.js` gained `orphan(t)` (a track from a league with no feed is
final and void with the reason) and `live.html`'s `measure` returns it
first, so a tracked college player no longer sits at "scheduled";
`football-board.js` `RECORD_ANCHOR` is NFL only (and `teamKeyOf` passes
two arguments); `teams-data.js` was regenerated by `fetch-teams.mjs`
without the 690-row college table; `make-sample.mjs` lost the PGA outright market and `sample-odds.js`
was regenerated (18 markets, 3 sports); `fetch-odds.mjs` lost the pga
entry. `refresh.yml` lost the golf fetch, sanity check, tracker steps
and `git add`s. `index.html`: no CFB/PGA nav or strip buttons, no
`#hgolf`, loads neither model nor data nor record for them; `board.css`
lost the `.hero .golf` rules. Nav on all eleven pages; `BOARDS` is 11;
the six gate lists dropped `golf.test.mjs`, `cfb.test.mjs`,
`cfbfastr.test.mjs`. The shared-parser tests that lived in
`cfb.test.mjs` (neutral site, a receiving block with no targets,
`parseOdds` ×2, team-level stats, `parseScheduleEvent`) moved into
`nfl.test.mjs` with NFL fixtures, plus a `football-leagues` test that
pins one league. `nfl.js` keeps `bind()` and `receivingStat`: the
backtest's sweeps and a dozen tests use them. The README lost its three
college/golf sections, the file-table rows and the college/golf known
gaps; the measurement notes inside the NFL section that compare against
college (slopes, decay tables, the opponent at half strength) stay as
findings. **Not touched**: `edge.js` / `edge.test.mjs` still describe
the de-vig power method with a golf outright field as the worked
example, which is the right example whether or not the site shows
golf; `tasks/lessons.md` keeps the PGA lessons. Verified: 680 tests,
0 skipped, across the six gates; `/code-review` (8 findings, the two
behavioural ones fixed as above, the rest plumbing and comments, all
resolved except `edge.js`'s Shin de-vig, now reachable only from its
tests, left in) and `/security-review` (no findings); a live `node fetch-nfl.mjs` built
the board through the trimmed fetcher. **Next**: the layout rework the
user asked for; `fetch-odds.mjs` / `make-sample.mjs` / `sample-odds.js`
are the old Odds-API path nothing loads and are fat too.

## The prop parlay in the bet log (2026-10-10)

**What.** "I bet this parlay" on parlays.html's slip records it in
the bet log. bets.js: `legKey` appends `|rung` when a leg has one;
`normLeg` keeps `rung`, `league`, `kickoff`, `recordDay`;
`resultsFrom(day, held)` grades a football row off its `result` box
line at each held rung (`boxHit`: td ≥ 1, recyds/rushyds/passyds/recs
at or over, rushrec the sum), the baseball path unchanged;
`recordPaths(list)` → `nfl-record/<recordDay>.json` for football legs,
`history/<date>.json` for baseball, open bets only. parlay-page.js:
`betOf(slip, data, bets, {now})` (recordDay = the data file's earliest
game date, which is how track-football.mjs names the week's file;
`localDay` for the bet's date; retro when a kickoff has passed at the
press), `render` takes `bets` and `store` (localStorage by default,
guarded), the slip's `data-betslip` button with held/stale states,
one click listener on `#pslip` with the latest render's closure on the
host. bets.html: `gradeBets` iterates `recordPaths` and passes BETS to
`resultsFrom`; a leg's face and mark by `l.league || 'MLB'`;
PROP_LABELS gains the six football stats. The home strip carries no
button. After review: a scratched row (`p.scratched`, the tracker's
"not a loss") yields `"void"` from `resultsFrom`; `applyResults` sets
`void: true` on the leg (actual stays unset), `settle` drops void legs
and returns `"void"` when none stood, a void bet gets `void: true` +
`gradedAt`, `summarise` counts `void` apart from graded and pending,
`recordPaths` skips it, bets.html shows VOID (struck, muted); the
press re-reads the log (another tab) and says under the button when
the store refuses (`.beterr`); the page migrates a v1 log before it
writes v2; `recordDay` must match `YYYY-MM-DD` and `league` the record
directories, checked in `normLeg` and again in `recordPaths`; the bet
log's copy says football grades arrive the morning after (the NFL cron
at 12:20 UTC), not within half an hour. Known and accepted: a parlay
reduced by a void leg keeps the probability it was shown (the log's
rule 3 reads "the number you were shown", never a recomputation), so
its expectation is understated by the voided leg's share; a
TODO(simplify) if voids turn out common. Verified end to end locally: the button stored a three-leg slip
with recordDay 2026-10-09 (the week's file), and a crafted two-leg bet
on Dak Prescott for that file graded off his box line, 250+ passing
yards WON on 316 and Anytime TD LOST on 0, the parlay LOST.

## The prop parlay page (2026-10-04)

**What.** The user asked for a parlay generator built on the
consistency cards and the cheat sheets, lines sold as a number and up
only ("20+ receiving yards, 4+ receptions"; he never bets a straight
over/under). `parlays.html` + `parlay-page.js` (UMD
`BetHouseParlayPage`): `legs(model, data, record, {now, floor})`
builds every leg (player on an open game, not Out, with an opponent;
for each stat `statEligible` then `ladder()` and the HIGHEST rung with
prob ≥ floor; the touchdown from `scoreAnytimeTD` when it clears the
floor), each with `hits` (recentHits/recentTdHits over the last ten,
null without ten), `sheet` (`sheetLine`: the defence sheet's line for
the stat by position, top five only; rush + rec takes the better of
rushing yards and the receiving line), `rec` (`recordFor`: the
record's `ladder.stats[stat].rungs` row with 15+ calls; the touchdown
reads `props.td.bands`). `filter(legs, state)` applies the families,
the hits floor (0/6/8) and the soft switch; `cleanState` is the URL
boundary; the slip is `parlay.suggestParlay(list, {legs, scope, lift})`
with a new `players` scope in parlay.js (one leg a player, any games;
combineLegs classes the correlation) — kept and tested, though the
page's own slip is `buildSlip(list, state, {parlay, lift, eligible})`:
the best leg of each family in turn (families in the order of their
best leg; a second pass takes each family's next), one a game or one a
player, only `parlayProps` families (rush + rec is listed, named as
kept out), the arithmetic `combineLegs`. The review's HIGH: a raw
chance ranking ranks ladder coarseness (89 of 526 legs were "2+
receptions" and the top ten rows all were), so the list is a section a
family (ten rows and the cut, ranked within), the record fact is framed
at its rung ("at 2+ said 78% · hit 79%"), the touchdown is exempt from
the floor and off by default (`DEFAULT_FAMS`), the last family on
cannot be switched off, and the sheet's `of` prints only when ranked
among fewer than the field. `render(doc, {data, model,
record, parlay, edge, faces, league, state, onState, now})` writes
`#pcontrols`, `#pslip`, `#plegs`, `#pfoot`; one click listener on the
controls and one change listener on the slip (the price input).
`HOSTS` names the four host ids and the test forbids a control
carrying one (the Legs control first shipped as `id="plegs"`, and a
second render wrote the list into it). CSS: `.plegs` rows, `.slip.warn`.
Nav on all thirteen pages; BOARDS is 13; the seven gate lists carry
`parlay-page.test.mjs`. On the real slate at a noon clock
(the 2026-10-02 file): 526 legs at a 70% floor, 413 after the default
six-of-ten (the review's count; an earlier build read 576 and 454); a five-leg slip is
one leg from each of the five counting families (2+ receptions, 10+
rushing yards, 10+ receiving yards, 150+ passing yards, then the second
receptions leg; rush + rec kept out); raising the floor drops the rung,
and the floor is how the user steers to "20+ receiving yards". Not wired to the bet log (the football slip is not either). The home
carries the slip (`stripHtml(model, data, record, parlay, {faces,
league, now, gameIds})`: the defaults, three legs then two whenever
three cannot be filled, on the cheat strip's slate day only (the
review caught a Sunday-night leg beside a Monday-night one), `home:
true` drops the price input; the heading's rule is `ruleText(cleanState
(null))`; `#parsec` hidden when ""). A leg's `rec` is undefined without
a record file ("no record on file") and null under fifteen calls.

## The consistency overview organised by family (2026-10-02)

**What.** The user found the overview sloppy (thirteen cards of
different lengths in a column flow). `GROUPS` in consistency-page.js
(a family a section, its rung ids in order) drives the overview:
`<section class="cgroup">` with the family as a `.gtitle` and a
`.cgrid` of its cards; `SHOWN` is 10 on the overview; a pick is
still one card on its own. CSS columns are gone from `.cons`.

**After review.** The first cut was three fixed columns stretched to
one height; the review measured 371px cards at the page's 1180px cap
cutting a third of the names and every note running under the
figures, and a 562px panel holding "Nobody at six hits or better".
Now: `.cgrid` is `repeat(auto-fill,minmax(min(480px,100%),1fr))`
with `align-items:start` (two across on a desktop, no breakpoint);
`.who small` ellipsises; a picked card is capped at 700px; `GROUPS`
is derived from `PROP_ORDER`/`PROP_LABEL`/`RUNGS` (a rung cannot be
in no family or two, and the test compares the sets); and `cardHtml`
takes a cap and writes a `.cmore` line under a card that cut anyone
(`+10 more · 10 tied at 6/10`, linking the uncapped pick), since the
tiebreak is alphabetical and the Anytime TD card was dropping ten
players tied with its tenth. The home strip takes the same tracks (the
review measured three fixed columns clipping 7 of 15 names on the
home), five a card, no cut line.

## Picking a prop and a line on the consistency page (2026-10-02)

**What.** The user asked to choose which props to see consistency
for (20+, 30+, 40+ rushing yards and so on). consistency-page.js
gains `props(model)` (Overview plus the model's stats), `lines(model,
prop)` (the model's `LADDERS`, so every pick is a line the board
prices; the touchdown's one rung), `rungFor`, `controlsHtml` (two
`.seg` controls into `#ccontrols`), and `render` takes `state` and
`onState`: the overview is the thirteen cards, a pick is one card with everyone
at six hits or better (review: a thirty-row cap hid 179 of 209 at
10+ rush + rec and cut alphabetically through 10/10 records); the pick
lives on the controls host with the latest draw and callback, one
click listener per host, a bad pick falls back to the overview and the
URL is normalised; `cleanState` is exported and table-tested.
consistency.html reads `?prop=&line=` on load and writes it with
`history.replaceState` on change. Tests in consistency-page.test.mjs
(props, lines, labels, controls, render with state, the click path,
the fallback) and dom.test.mjs (the host, the URL read and write).

## The consistency cards on the home (2026-10-02)

**What.** `stripHtml(model, data, helpers)` in consistency-page.js:
one card a scoring family at its lowest rung (`HOME_RUNGS`: td, recyds50, rushyds50; not the broadest, which would be 4+ receptions and 70+ rush + rec, and would count the same yards twice), five
rows a card through the same `cardHtml`, "" with nobody; `rows` took
a `limit`. The home (`#conssec`/`#consstrip`) builds it in its own
guard and hides the section when empty; `.cons.strip` is three
columns. Tests in consistency-page.test.mjs and dom.test.mjs.

## The consistency cards (2026-10-02)

**What.** The user showed a reference (1+ point / 2+ SOG / 3+ SOG
cards, players ranked by hits in their last ten with a bar) and asked
for the same on player props, then left for twenty minutes with "handle
all the work, review, and commit". `consistency-page.js` (UMD
`BetHouseConsistency`: RUNGS, hits, rows, tier, cardHtml, footHtml,
render) counts hits over `p.recent` (the ten game lines the data file
already ships) through `model.recentHits` and the new
`model.recentTdHits` (the board's card and log use it too); thirteen
rungs, every one on `LADDERS`; a player needs ten games, an opponent
this week and no Out status; six hits and up, fifteen a card, most
hits first then by name; a row says how many of the ten were last
season and how many for another team (`recentRows` now writes the
team in column 7) and chips a Questionable listing. Tiers: 80%+ good,
70% warn, 60% plain. Code review caught the first draft: a streak
claim pinned on the record page (the finding is the baseball
replay's), today's team over another team's hits, 75-yard rungs the
board does not price.
`consistency.html` is a twelfth page; every board links it; gate lists
and BOARDS grew. Tests: consistency-page.test.mjs (hits, rows, tiers,
escaping, render) and dom.test.mjs.

**Not in it.** A per-player "streak" on the board's rows (the why band
already says "Cleared 50+ in 8 of his last 10" at the line in force);
college (its file ships recent rows too, so a college page would be
the same module with cfb-data.js, not built).

## The cheat sheets on the NFL board (2026-10-02)

**What.** `cheatHtml(r)` in football-board.js, appended to a game
row's drawer after `matchupHtml`: `BetHouseSheetPage.listHtml(D.defence,
D.offence, r.g)` uncapped (every top-five line of both sides, D/O
tags), with a `.mufoot` naming the field, the fewest-ranked lines and
the two pages. nfl.html loads sheet-page.js before the board; cfb.html
does not and its data has no sheets, so college shows nothing. The
home's `miniHtml` now wraps the same `listHtml` with a cap. Tests in
dom.test.mjs (the panel, its absence, the script order) and
sheet-page.test.mjs (`listHtml`).

## The cheat sheets on the home (2026-10-02)

**What.** `miniHtml(def, off, game, helpers, limit)` in sheet-page.js:
both sheets' lines for a game, each side's single best line and then
the rest by rank (defence first on a tie), each tagged D or O, capped
at four, with a count of the lines cut; `lineHtml`/`headHtml` are
shared with `cardHtml`, so a line prints identically on the home and
the pages (a test holds that byte for byte). The home (index.html,
`#cheatsec`/`#cheat`) builds one per NFL game on the NFL slate
(`H.slate` over the NFL games: today's, or the next day that has any,
named in `#cheatwhen`), writes the field from the sheet into
`#cheatfield`, carries the two page links once in the heading, and
hides the section when there is nothing, inside its own try/catch so
a fault cannot take the slate down. Code review caught the first cut
(a fixed two-a-side quota let a fifth place displace a first; the
heading said "most prolific" over FEWEST lines and hardcoded 32).
CSS `.scard.mini`, `.slines .side`, `.scard .smore`. Tests in
sheet-page.test.mjs and dom.test.mjs.

## The offensive cheat sheet (2026-10-02)

**What.** The twin of the defensive sheet, asked for next. `teamSheet`
in fetch-football.mjs takes a `side`: "def" attributes a game's output
to the defence that allowed it, "off" to the offence that did it, home
being that side's home; the turnover line is `takeaways` on one and
`turnovers` on the other (both from the fewest). `defenceSheet` is the
"def" wrapper. One renderer, `sheet-page.js` (UMD `BetHouseSheetPage`,
was defence-page.js), reads `sheet.side` for the caveat and the empty
states; `offence.html` loads `D.offence`. Tests: the offence side on
the same hand-computed fixture in nfl.test.mjs, the caveat in
sheet-page.test.mjs, both pages in dom.test.mjs. Eleven pages.

## The defensive cheat sheet (2026-10-02)

**What.** The user showed a reference sheet (one card a game, each
defence's most-allowed lines with MOST/2ND/… badges, ranks out of 32,
`1g` for a single-game split) and asked for one. `defenceSheet` in
fetch-football.mjs computes it at build time from this season's box
scores and the roster (24 lines a defence: yardage means with home and
road splits, rates, season totals of touchdowns and takeaways, the
receiving work by the catcher's position; ranks from the soft end,
ties shared, a season total ranked a game, each cell saying how many it was ranked among) and ships it as `defence` on nfl-data.js (about 30 KB).
`sheet-page.js` (UMD `BetHouseSheetPage`, written as defence-page.js: lines, gameLines,
cardHtml, footHtml, render) lists the top five places for both
defences of each open game, merged by rank. `defence.html` is a tenth
page; every board links it; BOARDS and the gate lists grew. Tests:
`sheet-page.test.mjs`, the sheet's arithmetic in nfl.test.mjs (a
three-game fixture computed by hand), dom.test.mjs for the page's
scripts and styles.

**Added the same day.** Sacks, red-zone trips and third-down share,
from the play-by-play: `teamPlayEntries` in enrich-nfl.mjs aggregates
them per offence per game into the enrichment cache's `teams` map
(sacks taken; trips by nflverse's `drive_inside20`, once a `drive`, a
two-point try not a trip; third downs as scrimmage rows graded
converted or failed, so a kneel or spike is neither), and `teamSheet`
reads them through `opts.plays` for the games covered; a defence's are
its opponent's. The offence's sacks rank from the most taken, the
defence's from the fewest made. Code review measured the first draft
against the cached play-by-play: two-point tries double-counted trips
(24 of 32 teams inflated), and loading every row for "penalty third
downs" bought only kneels and spikes, since the flags never sit on a
penalty row; both fixed, and the build logs the team-game join.

**Not in it.** Nicknames: the sheet says `IND`, not Colts, as the
rest of the site does. College: the page is NFL's.

## A4b: the vacated share, four of five ship (2026-10-01)

**What.** `vacatedShares(group, outIds)` in nfl.js: per-game rates
(targets, carries) of a team's group, V the rate of those ruled out,
S of those still in, two ratios V/S. `scoreAnytimeTD` takes
`ctx.vacRec`/`ctx.vacRush` and scales the workload behind the rate by
`1 + tdVac × ratio` (his own count untouched); `projectedStat` scales
`exp` (never `base`) by the prop's own key (`yardVac`, `rushVac`,
`recsVac`, `rushrecVac`; rush + rec blends by his own yardage; passing
none). The replay loads nflverse's injury reports (2023–2026 on disk,
4,026 of 4,028 ruled-out players joined through the crosswalk), builds
each side's group (appeared in the team's last `vacRecent` games, or
on the report) and hands the ratios to the candidate calls only; REF
zeroes the five keys. The fetcher does the same from ESPN's report
(`vacatedByTeam`) and writes `vac: {r, c, o}` on the row; the board's
four model calls and the tracker's two pass the ratios; the card gets
a why sentence and an arithmetic cell only where the factor moved.

**Shipped.** tdVac 0.75, yardVac 0.5, recsVac 0.5, rushrecVac 0.75;
rushVac 0 (worse on validation at every strength). The first sweep
said rushing 0.25 and the other two 0; code review found three
defects that changed the measurement (long-absent names readmitted
to the group, passers inheriting carries, the replay's pool carrying
the term) and the corrected sweep is in the README's A4 entry, printed
by `compare-sweep.mjs` (committed). Era stamp names the five
strengths. The why band is capped at three sentences; the touchdown
cell sits under the workload rate it multiplies; names are two and a
count.

**Open.** Questionable as a partial vacancy (six in ten play);
Doubtful counts as out, as everywhere on the board; the three
board-replay edges in Known gaps (trades, cuts, roster listings); the
college board has no report, so no term; `--set` now refuses a key the
model does not have.

## A5: the plan is published (2026-10-01)

**What.** The README's opening now describes the site as it is (one
board a sport, the card, the record and teams pages); "Does it work?"
gained "The football models, term by term", one row per shipped term
with its fit and validation Brier and Δ/SE and one row per term
measured and left at 0, each pointing at its full table; "The model"
gained "The NFL player model", what each football number is made of
in the words the boards' notes use. The board's notes name their
inputs (B6). The record keeps grading, stamped by era.

**The plan is complete.** Track A: A1 usage feed, A2 touchdown decay
0.97, A3 per-prop decays (0.88 / 0.97 / 0.90), A4 wind measured and
dead with the forecast on the panel, A5 this. Track B: B0 the card
says why, B1/B2 team colours, B3 chips, B4 the featured strip, B5 the
teams page, B6 colour on the measured deltas.

**Open, not started.** Wind as an input to passing yards; share-based
opportunity and an air-yards prior for receiving yards; a college
replay of the decays (every college decay pinned at 1).

## B6: colour beyond the figure (2026-10-01)

**What.** The drawer's arithmetic cells take a class only where the
value is a delta the model computed: `up`/`down` (two-percent cut) on
the offence and opponent factors and on "Regressed to"; the edge rule's
class on a new Edge cell, present only once a price is typed, with the
price and the fair price in its note (`edgeCell`, `dirOf`, `cells` in
football-board.js; `.dcell b.up/.down` in board.css); the cell reads
`r.pe` when the tab is drawn, and the only price input is on the
overview tab, so no redraw path was needed. The counting
props' Opponent cell prints the applied factor (`r.oppFactor`) rather
than the raw allowance, the chip's and the why band's number, with the
allowance and strength in the note. The home's football tops take
`T.stripe(...)` of their game (`top()` gained a `stripe` argument;
`.tops .card` clips). The notes on nfl.html and cfb.html lead with the
inputs, every figure kept and one added (the touchdown note's 3%
weight). Code review caught two false inputs in the first draft
(college "targets" where its model reads receptions; rush + rec
"touches" where the number is yards), so a third test holds each
note's words to its own model's constants. Tests: three in
dom.test.mjs (the cells, the tops, the notes). README B6 entry, DESIGN.md (arithmetic, Top card, decisions row).

**Next.** A5: the README's "Does it work?" and "The model" rewritten
with the A2–A4 tables, the record keeps grading, the notes already
name the inputs.

## A4: wind measured and dead; the forecast on the panel (2026-10-01)

**What.** `experiment-wind.mjs` walks the game model forward over 27
nflverse seasons and grades a wind term on the total (`windK` points
per mph over `windFloor` off an outdoor game's projection), fit
1999–2021 and validated 2022–2025, paired against `windK` 0. The raw
effect is real (points −2.9 ± 0.7 against the projection at 15–20 mph)
but the term never clears validation: floor 15 is worse on 2022–25 at
every strength (Δ/SE +0.5 to +0.7), floor 10 is noise (−0.6 to −0.9),
while every fit window clears by three SE. Table in the README under
"A4". `nfl.js` keeps `windK: 0, windFloor: 15` with the hook live in
`projectGame` (opts `wind`, `indoor`; returns `windPts`), so a future
measurement is a constant change.

**What shipped.** `fetch-stadiums.mjs` → `stadiums.json` (38 venues:
ESPN's franchise venues plus the season's scoreboard venues, city
geocoded through Open-Meteo's keyless geocoder, ESPN's `indoor` flag;
10 under a roof). `fetch-weather.mjs` at build time (NFL only, the
league's `weather: true` in `football-leagues.mjs`) asks Open-Meteo's
forecast for the kickoff hour of every open outdoor game and writes
`wind`, `temp`, `indoor` on the game row in `nfl-data.js`; the drawer's
game subtitle prints `forecast wind 18 mph · 61°F` or `roof`. Code
review's findings folded in: country-matched geocoding with a
geography oracle in the test, `--regeocode` for a sticky bad point, a
10 s fetch timeout, a loud parse failure, the experiment calling
`projectGame` instead of re-typing the term, and its docblock saying
which of the rule's conditions it runs. Every failure
leaves the game without a reading. The three `projectGame` calls on the
board pass `wind` and `indoor`; `dom.test.mjs` pins that at `windK` 0
the total is byte-identical to the bare projection.

**Lessons.** `var` at the bottom of a module is hoisted as undefined;
the first stadium run geocoded 7 of 38 because the state table was
declared after its use. Open-Meteo's geocoder knows cities, not
stadium names.

**Not done.** The vacated-share term (a teammate at the same position
out, his share redistributed) was not measured; it stays in Known gaps.
`wind` is not yet a candidate input for passing yards. Next: B6
(colour beyond the figure, richer copy), then A5 (publish).

## B5: the teams page (2026-10-01, night)

`tendencies-core.js` (UMD `BetHouseTendencyCore`): `rank`, `LEAN_SHARE`,
`SOFT_EPA`, `FAMILIES`, `matchup`, `describe`, carved out of
`tendencies.mjs`, which imports and re-exports them (`export const
{…} = core`), so `tendencies.test.mjs` is unchanged. `football-board.js`
reads the core (`TCORE`; `TC` was already the team-colour module, and a
clash cost one test run) for the matchup panel's ranks and family rows;
the re-typed constants and the `TODO(simplify)` are gone; nfl.html
loads `tendencies-core.js` after `tendencies-data.js`; without the
core the panel does not render, like without the data. The dom "drift"
test became a "no copy" test.

`teams.html` + `teams-page.js` (UMD `BetHouseTeamsPage`,
`teams-page.test.mjs`, in the seven gates): `rows(data, core)` one
per team with ranks and the offence's leans / the defence's soft spots
(the core's `matchup` against the league profile), `sorted(rows, key)`
(best first by the column's direction, nulls last), `tableHtml`,
`footHtml`, `render(doc, {data, core, faces, teams, league})` with a
click-to-sort on the heads. CSS `.teams` in a `.game.tscroll` panel
(min-width 1040px, the panel scrolls on a phone). Every board links
Teams; the home's strip has a Teams button; BOARDS is nine.

## B4: the featured strip (2026-10-01, evening)

`track-core.report` writes `bands` on each prop of the record
(`[{lo, n, predicted, actual}]`, 10-point bands with 15+ graded calls;
both record files regenerated locally, every other field unchanged).
`football-board.js featuredHtml(rows, prop, chanceOf, word)` builds the
strip from the view's rows before the twenty-row cut, top five by the
chance to score (the TOUCHDOWN view only, after the review: a stat's
over at the projection line is a coin flip for all and the tracker
grades no other line),
each card the record's band for its chance (chosen on the rounded
chance the card prints), or "under 15 graded calls at X–Y% yet" when
no band covers it; nothing without a record for the prop; not on the
game view. A card carries `data-fid` and opens the player through
`openById`, which now pins a player under the cut before it falls back
to clearing the filters. Measured today: the NFL record's top band is
50–60% (n 18) and the top three cards (65, 65, 61%) say "under 15 calls
yet"; college's top band is 60–70%. The review also fixed `evaluate`'s
band loop (float drift put a call at exactly 0.3 in the 20–30 band and
ran an eleventh time); both record files regenerated.
TODO(simplify): the strip's top cards carry no record sentence until
the touchdown record has 15 graded calls at 60–70%; revisit the copy
once nfl-record.js carries that band. CSS
`.featured` / `.fcards` / `.fcard`; the narrow-width rules sit at the
bottom of the sheet because the face-track test requires every base
rule to precede the first phone block.

## The college refresh failed (2026-10-01, 18:26 UTC)

`cfb-data.js would be 1093 KB, over the 1 MB ceiling`: A1's per-game
`log` (six numbers a game) reached the college build for the first
time on the day's refresh, and 1,362 players of it crossed the ceiling
the fetcher enforces. Two things were wrong: the log serves only the
touchdown decay, and college had never pinned `tdDecay` back to 1, so
it was about to run an NFL-measured term unmeasured (it had run at
equal weights only because its file carried no log). Fixed by pinning
`tdDecay: 1` in cfb.js and writing `log` only when the model's decay
reads it (`boardPlayer`, like `w`). The NFL file is unchanged. One
missed daily refresh; the board was a day stale, before week 5 kicked
off.

## A3: the counting props (2026-10-01, latest)

Shipped (nfl.js DEFAULTS, the fixed-line table beside them):
`yardDecay 0.88`, `rushDecay 0.97`, `rushrecDecay 0.9` (`passDecay`,
`recsDecay` stay 1); `yardOppShrink` stays 0 (the own-line pass had it
at 0.5; fixed lines say noise); `passPoolShare` stays 0 (dead). College
(`cfb.js`) pins the decays to 1 until its own replay.

The measurement design changed mid-step after the code review:
`backtest-nfl.mjs --fixed-lines` takes the graded line and the
eligibility from a reference model (no decay, no opponent) so base and
candidate grade the same propositions; the line is in the dump key;
`compare-td.mjs paired()` refuses dumps from different windows or line
designs and reports rows with the same key and a different outcome
(always 0 under fixed lines); `verdict()` charges only bands both runs
have and notes a band only the candidate reaches. `compare-td.test.mjs`
pins all of it and is in the seven gates. The README's "The rule for
every model change" is now the one statement of the rule; nfl.js and
compare-stats.mjs point at it.

Verifier pass after the commit (6df2abb), fixed in the follow-up: the
"outcome differs" detector could never fire (the line is in the key),
so `sameExam` now REFUSES a counting-prop comparison unless both dumps
are `--fixed-lines`; `paired()` counts rows missing on either side
(`notInBase`, `notInCand`) and past 2% unpaired `verdict()` gives NO
VERDICT; `verdict()` also reports a band the base had and the candidate
left. The README rule carries the band qualifier. The board drops a
data file's `w` when its `model` stamp's decays differ from the
script's (never a weight it did not apply). The swipe-to-close is gated
to the 760px breakpoint and to downward drags.

Plumbing: `seasonLines` keeps `record.slog` (one value per stat in
STATS order, oldest first) in memory; `boardPlayer` writes `w` (only
the stats whose decay is under 1, via `model.weightedStatTotals`), so
the data file carries three numbers a player, not the log.
`weightedStatTotal(stat, record)` reads slog, then w, then the plain
total; `expectedStat` goes through it. The arithmetic tab's "Regressed
to" cell says when the weight is on. Two shell slips this step, both
zsh not splitting a variable (`$w`, `$OFF`): one sweep ran without a
window and one base ran with the shipped defaults; both were caught by
the dump's `overrides` field and re-run with explicit flags. Always
pass `--set` flags literally.

## B1/B2: team colours and the loosened taste rules (2026-10-01, later)

- `teams.js` (UMD `BetHouseTeams`, `teams.test.mjs`, in all seven
  gates): `use(table)`, `colour(league,key)` → `{primary, secondary}`
  as `#hex` or null, `stripe(league,away,home)` → two solid halves (or
  one colour, or ''), `tint(league,key,alpha=0.16)` → `rgba()`. Keys
  as faces.js: NFL/MLB abbreviation, college ESPN id. Table:
  `teams-data.js` from `node fetch-teams.mjs` (ESPN's keyless team
  lists; 32 NFL, 690 college, 30 MLB; run by hand, committed, not in
  any workflow).
- Where it goes: `index.html` game card `<span class="gstripe">` (4px,
  top); the drawer's `#dhead` gets `style="background:<tint>"` (set to
  '' for a team with no colour, so the stub and a browser agree); the
  tray card's `border-left-color`. `dhead` is in the stale-page list.
  A dom test scans both files for any text-colour sink fed by a team
  value. `paint()` picks the secondary when the primary's luminance is
  under `DARK` (0.02), and null when the secondary is dark too: black
  primaries are real (PIT, LV, 330 FBS rows, 313 of them with no
  usable secondary on ESPN's list, which therefore paint nothing).
  Navies (CHI, DEN, HOU, NYY) switch to their secondary as well. A
  one-sided stripe is the known half beside `transparent`.
  MLB rows are also written under statsapi's abbreviation (`cws`, `az`)
  because home.js keys by it; the shape test checks every abbreviation
  in mlb-data.js resolves. `fetch-teams.mjs` refuses to write below a
  per-league floor. `teams-data.js`'s `generated` stamp is deliberately
  outside provenance.mjs's one-day freshness gate: the table is
  decade-scale.
- B1: DESIGN.md colours/typography/don'ts rewritten (team colours,
  kickers, measured colour); the head-label test pins the first two
  columns and that every figure column has a head. The 56ch note cap
  is KEPT on purpose (the plan said 72ch; the test's own measurement
  says that is 93 characters).

## B0: the card says why (2026-10-01)

The user compared nhlpropking.com's card with ours: too much text to
tell why one player is a favourite. Shipped, all on `football-board.js`
with `board.css`:

- The drawer's bands: head, **why** (at most three sentences: his
  line; the opponent and offence factors only when ≥5%, bigger first;
  for a stat the allowance and the recent-games hit count), rate,
  receipt. The receipt is this call's facts plus a link to
  `record.html#nfl`; the record's n/predicted/actual left the card.
- Tabs: Overview (price, Track, "How he gets there" = chips with notes
  + one game-log sentence) · Alternate lines · Recent games · **The
  arithmetic** (the old nine cells, unchanged). `app.__over` is the
  overview builder, `app.__detail` the arithmetic (and a game's table).
- `chips.js` (UMD, `BetHouseChips`, `chips.test.mjs`): thresholds in
  one place. Volume ±20%: the last three games of `p.log` against the
  games before them (≥6 games). Red zone ≥20%: his `rz` touches over
  the touches summed for every player on his team in the DATA FILE
  (not the team's true total, which the file lacks; the note says
  "logged for KC's priced players"). Snaps ≥70%/≤40%, deep ≥30%
  (`usage.ays`), defence ±7% on the factor the model APPLIES (`y.oppFactor`
  for a stat, i.e. the allowance at the fitted strength, half for
  rushing/passing yards; none when `oppShrinkKey` is 0). The stat row's
  hand-typed soft/tough badge is gone. Rows wear `CH.row()` (three; one
  on a phone via CSS), the overview all of them; a stat overview with
  no chips still carries the recent-games hit sentence, so college
  (no `log`/`rz`/`usage` yet) never opens on a bare price box.
- Review fixes folded in before the commit: the controls row was never
  un-hidden once the game-view toggle moved to per-child hiding (the
  DOM stub now seeds `hidden` from nfl.html's markup so that class of
  bug fails in the suite); the TD why line uses plain per-game counts
  beside the plain rate (the decay-weighted workload stays labelled in
  the arithmetic tab); closing the parlay strip also clears the typed
  slip price; `receivingOpportunity` is in NEEDS; the record page's
  minus signs are U+2212 like the boards'.
- `record.html` + `record-page.js` (UMD, `record-page.test.mjs`): the
  replay tables are static markup there (moved out of the two HTML
  pages' `copy.footer`, which no longer exists); `liveRecord` and
  `parlayRecord` moved there from the board. Every board has a
  `Record →` nav link; `BOARDS` in `dom.test.mjs` is eight.
- The parlay strip sits under the controls row and hides behind one
  `Suggest a parlay` button (`#parlaywrap`/`#parlayseg`); the controls
  row shows on the game view with only that button. `#sortwrap` and
  `#teamwrap` ids added; `parlayseg` is in the stale-page list.
- `dom.test.mjs`: the stub's `innerHTML` setter now drops children on
  `""`, so a re-rendered segment's `children[0]` is the live button.

Not done, by design: baseball and PGA keep their own footers; the
record page says so. Next in the plan: B1/B2 (DESIGN.md loosening, team
colours), then A3.

## A2: the touchdown model (2026-09-30)

Three terms measured on the fit window (2023 to 2024) and validated
on 2025 to 2026, paired row for row against the equal-weight replay
(`node backtest-nfl.mjs --from … --dump`, then `node compare-td.mjs`).
Shipped: `tdDecay` 0.97 (Brier 0.15459 → 0.15432 fit, 0.15720 →
0.15683 validation, Δ/SE −4.2 and −4.0, no band worse than 3pp; the
comment beside the constant in nfl.js carries the full table and the
commands). The A2 review caught two measurement faults in the first
pass that had made 0.95 look clean: the replay handed every game all
four cached seasons where the board caps at two, and the decay
shrank the evidence as well as reweighting it; `backtest-nfl.mjs`
now applies the board's window to the lines (the team ratings still
take every prior game, as the board's do), `weightedLine` scales its
weights to the game count, `--fit` re-scores from the weighted count
the shrink used, and the grid was re-run. Also from that
review: the per-game log stores the league's receiving opportunity
(college records receptions, never targets, and the first cut would
have zeroed every college receiver's usage on the next build);
`seasonLines` sorts the games itself; the panel's workload cell shows
the weighted figures and says so; the era stamp is on each record row
beside `recordedAt`, and a day file's first era is never overwritten. Dead:
`tdScript` (worse at every power on both windows) and `tdRz` (worse on
both windows whether fitted on box scores or on prediction-time
inputs; `fit-usage.mjs` is the second fit). The data file carries
`model` and the tracker stamps it into each day file, so the record
reads by era. A first red-zone pass looked wrong for a data reason
before the term was measured: the play-by-play only made a row for a
player who had a red-zone touch, so 66% of player-games read as
unknown and every rate was inflated; the review caught it and the
zero fill is coverage-aware now. Also caught there: scrambles were
dropped (168 of 168 red-zone scrambles in 2025), two-point tries were
counted. Next: A3, the counting props (target and carry shares, the
same decay, air yards, the passing 300+ shape).

## A1: the usage feed (2026-09-30)

Start of the program the user approved: a stronger NFL player-prop
model and a board that says more, with the honesty rules kept and the
taste rules loosened (the plan is in the session's plan file and in the
README's model section as it ships). A1 is data only. `enrich-nfl.mjs`
joins nflverse's weekly stats, snap counts and play-by-play to ESPN ids
through nflverse's `players` crosswalk and writes `nfl-enrich.json`
(gitignored; `node enrich-nfl.mjs --seasons 2023,2024,2025,2026` wrote
22,383 player-games, 982 KB, join rates above 99.7% on every file per
the report it carries). `fetch-football.mjs` builds it for the NFL
(`league.enrich`), attaches the rows to the window's games and puts
`usage` / `usage3` on each board player (`usageOf` in enrich-nfl.mjs:
mean snap, target and air-yards shares with the count of games behind
each, summed red-zone carries, targets and goal-line carries); a feed
failure logs and the board builds without them. `backtest-nfl.mjs`
attaches the cache when present so A2's terms can read `p.x` on every
prior game. The NFL workflow restores the whole `nflverse/` cache
before the fetch (it used to restore only the play-by-play, after).
The three A2 terms are wired in nfl.js at their off values (tdRz 0,
tdDecay 1, tdScript 0), tested to change nothing at those values, with
the replay plumbing to measure them: `--dump` writes every touchdown
row with the model's inputs, `compare-td.mjs` compares two dumps row
for row (paired Δ/SE), `fit-usage.mjs` fits the usage regression on
prediction-time inputs. Review fixes from the A1 pass: scrambles count
as carries; two-point tries are skipped; a played game in a week the
play-by-play covered has zero red-zone touches rather than unknown
(`fillZeroTouches`, coverage-aware); the join count no longer goes
negative on an unmatched goal-line carry; the cache merges seasons
instead of shrinking to the board's two; the CLI default reads the
history's seasons; the replay prints the cache's seasons and warns on
a partial overlap. A2's results and the shipped constant are in the
next section.

## The player card (2026-09-29, later)

The user showed nhlpropking.com's player card and chose: keep the
slide-in panel, football boards first. `renderDrawer` fills a hero
(`#dkick` matchup label, `#dtitle` the name only, tests pin it; `#dsub`
`pos · Model rank #n of N · prop`; `#dface` the large headshot at 150px
as a cutout, the mark under it) and `#dbands` from `app.__bands(r)`,
set per view beside `app.__detail`: the headline band (`band('head',…)`),
`receiptBand(prop)` from `cfg.record.props[prop]` (n, bias; absent
without a record) and `rateBand(ratio, own, delta, unit)` from the same
ratio the pill and the boost sort use. The overviews are `cells([...])`:
TD keeps every number of the old table (the word "carries" is pinned);
the stat view's verdict became the headline band and its prose became
cells. The game view sets `app.__bands=null`. The panel is 640px;
`.dcells` three columns, two on a phone; the phone rules live in the
drawer's own 760px block (the `[^@]*` test). Not done: a per-player
receipt (recordedAt is in the `nfl-record/` day files the page does not
load; a roll-up into nfl-record.js would allow "we said X% on <date>");
the baseball and golf inline panels as the same card.

Review fixes before the push: the Opportunities cell printed a season
total labelled "a game" (now per game); "Model rank #n of N" used the
rows on screen as N (now stamped on every row before the cut, so it is
his place in the whole field and does not move with a filter); the rate
band and the row's pill classified "above his rate" on different
thresholds (one `rateClass`, on the rounded percent, for both); the
receipt is claimed only when the build precedes the game's kickoff,
quotes the record the way the footer does (predicted, actual, off by),
drops the label's ", over" suffix, and labels the build time UTC only
when the stamp ends in Z; the cells are a `<dl>` so a label reads with
its value; `statusRow` (dead) is gone; the tests pin the numbers
(chance, fair, the rate band's delta and direction against the row's
pill, the rank against the field, the stat receipt's own prop, the
venue subtitle, the 150px cutout).

## Tablet clipping on the stat view (2026-09-29, last)

Pre-existing, noticed by the faces review: between 761 and about 812px
the stat view's eight desktop columns did not fit and `.game`'s
`overflow:hidden` clipped the caret and part of the price cell, with no
scrollbar (measured 44px at 768). A tablet block in board.css, up to
959px, drops the fair column on the TD and stat views (the phone drops
it too) and narrows the matchup, figure and price cells. The block sits
before the phone block so the phone's sets win at 760 and below: the
first cut used `min-width:761px`, and a fractional viewport (browser
zoom, Windows scaling) between 760 and 761 matched neither block and
clipped again; the review also measured the name cell collapsing on the
desktop set up to ~956px, hence 959. `dom.test.mjs` pins the invariant
rather than the text: for each view and variant, the tablet set has
exactly as many fewer tracks as cells the block hides, and the block
precedes the phone block. Measured with fresh loads at 760, 761, 768,
800, 850, 900, 940, 959, 960 and 1000: zero clip, zero name overflow,
heads aligned to rows; the name cell on the stat view is 127px at 761
and 134px at 768 (TD view 191 and 198). Those assume overlay
scrollbars (macOS); a classic 15px scrollbar takes 15px off each.

## Faces (2026-09-29, late)

The user showed nhlpropking.com's board (a headshot between the star
and the name) and asked for photos and logos throughout. `faces.js`
(UMD `BetHouseFaces`, `faces.test.mjs`, in all seven gates) builds the
urls (`headshotUrl`, `logoUrl`, `teamKey`) and the one `img` markup;
`home.js` now delegates its `logoUrl` to it. Every `--cols` in
board.css gained a 44px face track after the rank (28px on a phone, where the rank is hidden, and
the golf default got a phone rule it never had); baseball.html's eight
per-page grids likewise. Rows: football (TD, stat, and both marks in a
game row's face cell), baseball (DOM-built, MLB ids, marks in the team
header from `abbrev`), golf (ESPN golfer id). Elsewhere: the drawer head
(`#dface`, a new sibling of `#dtitle`, whose textContent tests pin),
tray cards, slip legs, live cards (tracks now carry `teamKey` so a
college team has a mark), bet-log legs (MLB ids; a mark only when the
team is an abbreviation). `dom.test.mjs` pins the attributes on every
`<img>` any page writes, the two hosts, the face track in every column
set, and a face per football row. Checked in the browser: every image
on nfl, baseball, golf and live loaded (golf lazily below the fold),
no sideways scroll at 390, rows still 60px. The phone column sets
changed to make room: the rank number is hidden under 760px
(`span.slot` and the head's `.rk`; the order shows it), the face is
28px, and the stat view drops the figures' sublabels (the heads say
Proj and Over). Measured on nfl.html at 390: the name cell went from
66px to 106px on the TD view and from 20px (clipped, pre-existing) to
76px on the stat view.

Review fixes before the push: the face rules had been appended after
the phone media block, so the 28px phone size never applied (equal
specificity, later source wins) and the 44px photo sat 10px over the
name on every board at 390; the block moved above the first `@media`
and `dom.test.mjs` pins that order. The home's logo img goes through
`faces.js` too (it had already drifted: no `decoding="async"`), so the
test now asserts faces.js is the only file that writes an `<img>`, with
every attribute, and that no page names an image host but the two
leagues'. `home.js` uses faces.js's key validator instead of its own
copy; the baseball replay row's phone grid dropped a dead track.

## The home (2026-09-29, night)

The user liked nhlpropking.com's home: a hero for the day's slate, game
cards with logos and the model's favourite, a row of tops. `index.html`
is that now and the baseball board is `baseball.html` (every board
gained a Home link; `dom.test.mjs` BOARDS has seven entries and the
tests that read the baseball page read it by its new name).
`home.js` (UMD `BetHouseHome`, `home.test.mjs`, in all seven gates)
holds the arithmetic: `normalise` (one list from the three data files),
`slate` (today, else the next day with games, in the reader's zone),
`footballCard` (projection, favourite, better of spread/total by EV via
nfl.js, so the card agrees with the board's game view), `topTD`,
`topEdge`, `counts`, `golfLine`, `logoUrl`. Logos are ESPN's CDN, keyed
by abbreviation (NFL, MLB) or numeric id (college): `fetch-football.mjs`
now writes `homeId`, `awayId` and `venue` per game (a few KB; both
files were regenerated locally, 16/16 and 59/59 games carry ids). The
`<img>` is built in the page from the module's sanitised url,
`referrerpolicy="no-referrer"`, hidden on error. Deferred: a baseball
top card (`ctxFor`/`scoreSide` live inline in baseball.html, not in
score.js); a small `slate-data.js` from the fetchers if the ~1.2 MB of
football data drags on a phone (`TODO(simplify)` in index.html).

Review fixes after the first push: the boards' verdict now travels with
the numbers (a `#caveat` note above the slate says the replay found the
favourite and the lines do not beat the market; `dom.test.mjs` pins
it); "Top game edge" became "Top model EV on a line", only from 1% up
and only for games not yet started (`topEdge` filters on state); a
started or finished game's card keeps its projection and shows "Line ·
closed" instead of a pick; a missing `cfb.js` no longer falls back to
the NFL model (college cards show no numbers instead); a favourite
under 50.5% prints "pick 'em"; an EV that rounds to 0.0 prints nothing;
`pitcherLabel` skips Jr./Sr.; the slate meta names only the sports on
it and carries the lines' fetch time; Open links have aria-labels; the
render is wrapped so one bad file leaves an honest empty state. Left:
moving the rest of the card's display helpers into home.js, a
`<ul>` for the cards and a `<main>` landmark.

## Larger type (2026-09-29, later still)

The user asked for text that is easier to read. Every `font-size`
under 18px in `board.css` went up one step (10 to 12, 11 and 12 to 13,
13 to 14, 14 to 15, 15 to 16, 16 to 17; 97 rules, one regex pass), the
body to 16px, the caps labels lost their 87.5% condensing and loosened
to 0.1em tracking, and the muted greys lightened. The figures, panel
titles and wordmark did not move. Checked: rows still 60px, no column
head wraps at 1440, and no sideways scroll at 390px on the NFL, live,
baseball and bets boards. DESIGN.md's typography follows.

## Neon green (2026-09-29, later)

The gold on black did not pop for the user. Three palettes were mocked
on the real NFL board by injecting a `<style>` in the headless browser
(amber, lime, cyan + gold); they chose the lime and asked for a truer
green. `--accent` and `--good` are now one neon green (#3DFF5C),
`--warn` #FFD23F, `--bad` #FF3366, text pure white, muted lighter,
hairlines up to 16%; the vs-rate and edge pills are solid fills with
ink (or white, on red) text instead of tints. DESIGN.md's front matter,
colour strategy, pill component and decisions log follow.

## Pitch black, and the strips no longer clip (2026-09-29, evening)

The user saw the warm black on the live site as faded and asked for
pitch black and a brighter yellow. `:root` in `board.css` now has
`--bg:#000000`, neutral surfaces (`#111111`, `#1A1A1A`), hairlines at
12% and the rule at 28% so panels still read on true black, and
`--accent:#FFC53D`; DESIGN.md's front matter, prose and decisions log
follow. Same screenshot showed the last button of every segmented
strip losing its right edge: `.seg` has `padding:3px;margin:-3px` for
the focus ring, but `max-width:100%` capped it at the column's width,
so the 3px of padding came out of the last button. It is
`max-width:calc(100% + 6px)` now; measured on nfl.html, no strip
overflows its box and the body has no sideways scroll at 390px.

## Live, phase 5, 2026-09-29

`live.html` + `live.js` (UMD; `feedUrl footballLine footballState
mlbLine mlbState target current progress summarise pollInterval`,
`live.test.mjs`, in all seven gates) + `watchlist.js` tracked props
(`TRACK_KEY`, `trackKey`, `parseTracks`, `toggleTrack`, `hasTrack`).
The board's drawer renders `trackBtn(r, prop, rung)` on the touchdown
overview and under the pressed rung; the delegated drawer click handles
`[data-track]` (`"td"` or `"stat|rung"`) before `[data-rung]`, and
`toggleTrack` reads the store fresh, toggles, writes the whole list.
The page reads tracks plus open bets from the log (last 36 hours),
groups them by feed URL, fetches each game once, measures every item,
renders cards and the strip, and schedules the next poll by
`pollInterval`. dom.test.mjs lists `live.html` in `BOARDS`, so every
board links to it and it links to every board; the drawer test presses
a Track button through the stub. Football reads `cdn.espn.com/core/<league>/boxscore?xhr=1&gameId=`
(CORS `*`, same box-score shape under `gamepackageJSON`); the site API
host the fetchers use returns 403 to browser user agents, which cost an
hour to find. Verified in the browser against the finished game
401872945: rush + rec 132 of 100 cashed, rushing 92 of 100 missed, a
receiver's anytime TD 0 of 1 missed; a college game's feed parses the
same way (401856704).

Not done: a play-by-play panel (the user chose cards first); college
tracks work the same way through `college-football`; baseball tracks
come only from the bet log, since the baseball drawer has no Track
button yet.

Review fixes before the push: ESPN says `post` for a postponed or
cancelled game too, so only `type.completed` settles (MLB likewise says
Final for a postponed game; `detailedState` is checked); a rung of 0 or
a prop the model does not know counts nothing rather than reading
0 >= 0 as cashed; a request is given ten seconds and the next poll is
armed whatever happened; a feed that fails keeps its last good answer,
says so on the card, and is retried on a short backoff instead of
blanking the game and dropping to the five-minute cadence; polling
stops while the tab is hidden. Left for later, from the same review:
`aria-live` and a progressbar role on the cards, focus kept through a
refresh, real recorded feed payloads as fixtures.

## The restyle, 2026-09-29

**Softened the same day.** The user saw the ledger cut and asked for
the reference's feel; DESIGN.md was revised (decisions log) and
`board.css` with it: `--r-btn 10px`, `--r-panel 14px`, `.pill` (up /
down / good / warn / bad), gold on `.prob`, `.tile b`, `.tcard .tnum`
and pressed `.seg button`; the header's thick-thin rule and the
`.thead` double rule are gone (the table is a rounded panel with a
tinted head row). `football-board.js ratePill(ratio)` renders the
vs-rate pill under the matchup from the same ratio the boost sort uses;
`pxInner` renders the edge as a `small.edge` pill (the `.px small` rule
stays first in the file for `:433`). The head labels read
"Matchup · vs rate"; dom.test.mjs pins the pill's thresholds.

`DESIGN.md` is the source of truth for anything visual (CLAUDE.md points
at it); README, "The look", says what changed. `board.css` was rewritten
to it: one-line `:root` (dom.test.mjs pins exactly one), `--surface` /
`--surface2` replace `--panel` / `--panel2`, new `--rule --muted-dim
--ink --label --mono --body`, `--accent2` gone with the glow and the logo
gradient. Fonts: `fonts/fonts.css` with four self-hosted faces from
Google Fonts' latin woff2 (URLs in the plan file; re-fetch the same way
if a face ever needs another subset); Space Grotesk's files deleted.

The football board script emits a `.thead` per view and names the
column set on the table (`.game.v-td / v-stat / v-game`, `nopx` when
`watchlist.js` is absent, `nostar` on the game view); rows gained a
`.mtch` cell and the counting props a `.fair` cell; `.pos` now holds the
position. `renderTile()` fills `#tile`. Pages: `nfl.html` / `cfb.html`
carry no `<style>`; `index.html` keeps its own `.row` grids (its rows
have their own cells) and its page-only components; `golf.html` keeps
`.ev` and its banner list; `bets.html` keeps the record, breakdown and
CLV blocks and renamed its day head to `.dayhead`. dom.test.mjs:738 now
reads the control-strip pair off `board.css` and forbids a `<style>` on
the football pages; three tests pin the heads, the tile and the column
sets.

Watch: `:433` still reads the first `small{…display:block}` rule, so
`.be small,.prob small,.px small` stays the first in the file; `:1138`
needs the drawer's 760px block free of any `@`; `:153` needs `:root{` on
one line.

## The interactive football board, phase 3 of 3, 2026-09-29

Stars and the compare tray; the three-phase plan is complete. README,
"Stars, and the compare tray". `watchlist.js` gains `WATCH_KEY`,
`watchKey({league, playerId})` (player-level, not per prop -- a change
from the plan, so a starred man shows on every view), `parseWatch`,
`toggle`, `has`. `football-board.js`: `state.watch / starOnly / compare`;
`starBtn(p)` renders a `button.star[data-star]` **beside** the row inside
`div.rowline` (a button inside a button is invalid), handled before
`.row` in the delegated click; `keep()` honours `starOnly`; `#starseg`
is a one-button toggle; `SCOPES` gains `stars` and `suggest()` filters
`buildCandidates()` (the one builder; dom.test.mjs pins it) to starred
players then runs the slate rule; `tdRow(p)` / `statRow(stat,p,pool)`
are the row functions the board and the tray share; `renderTray()` runs
at the end of every `render()` and `renderDrawer()`; `#dcompare` in the
drawer head adds or drops the open player (disabled with a title when
three are in); `[data-untray]` and `#tclear` are delegated on `#tray`.
`board.css`: `.rowline/.star`, `.dbtns/.dcompare`, `.tray/.tcards/.tcard/
.tclear`, `.tray:not([hidden])~footer` clears the footer, phone cards
scroll sideways.

## The interactive football board, phase 2 of 3, 2026-09-29

The drawer. README, "The player drawer: a row is a link". `football-
board.js`: `state.drawer = {id, kind, tab, rung, opener}`; `openDrawer(i,
opener, quiet)` / `closeDrawer(quiet)` / `openById(id, quiet)` (lifts the
twenty-row cut) / `renderDrawer()` (called at the end of every `render()`,
so a filter that removes the row closes it); `pushUrl` writes
`?player=<id>&prop=<view>` (or `?game=`) through `window.history` when it
exists, `syncFromUrl` reads it on mount and on `popstate`; Escape and a
Tab wrap sit on the document `keydown`; the scrim, `#dclose` and
`[data-rung]` presses are delegated on the drawer. The price handlers
listen on both `#app` and `#drawer`. The inline `.why` panel and its
click toggle are gone; rows carry `aria-haspopup="dialog"`. `renderStat`
exposes `app.__ladder(r)` for the ladder tab; the other views set it
null so the tab does not show.

**Data.** `fetch-football.mjs recentRows(games, n, model)` → Map id →
rows dated `YYMMDD`; `boardPlayer` writes `recent` when there are any;
`football-leagues.mjs recentGames` 10 / 5; the fetcher throws over
1000 KB. `nfl.js recentLine / recentValues / recentHits / recentDate` (in
`NEEDS`). Sizes after the rebuild are in the phase-2 commit message.

**After review.** `setUrl(id, kind, replace)`: a gesture pushes, the
board's tidying (row gone under a filter, link to nobody) replaces;
`syncFromUrl` closes quietly before switching views, so a popstate never
pushes; re-clicking the open row does not push; `openById` clears filters
and pins the row (`state.pin`, honoured by `trim`) and restores the board
when the player is on no view; focus returns to the live row
(`liveOpener`); the "/" shortcut is off while the drawer is open; the
mount guard also asks for the drawer markup (an old cached page reads
"Reload this page").

**Tests.** `dom.test.mjs`: the stub window now has `location`, `history`
(records pushes), `addEventListener` (records `popstate`), elements
record `focus()`, the document records listeners; `clickRow()` drives
the delegated row click. Six drawer tests: open/URL/Escape/back/focus,
deep link under the cut, recent-games bars and counts, ladder buttons and
the pressed rung reaching the recent tab, page and stylesheet contracts,
feature detection of `window.history`.

## The interactive football board, phase 1 of 3, 2026-09-29

The user wants the football boards to feel like nhlpropking.com's
projections page (screenshots in `.gstack/browse-reports/2026-09-29-1410/`).
Approved plan in three phases: (1) a typed price with the edge on every
row, team and position filters, sort by projection / edge / boost;
(2) a player drawer with tabs (overview, the ladder as threshold buttons,
recent games as a bar chart from a new compact `recent` array the
fetcher writes) and `?player=<id>` in the URL; (3) a starred watchlist
that feeds the parlay slip and a compare tray. Phase 1 shipped here.

**Why typed, not a feed.** ESPN's keyless core API has NFL game lines but
`propBets` returns 404 for NFL events (probed against TB @ DAL
2026-10-09); `fetch-odds.mjs` (The Odds API) needs a key that is not
configured and cannot afford props for sixteen games on the free tier.
The user chose typing. README, "Typing a price, and what the edge means".

**What landed.** `watchlist.js` (UMD like `bets.js`): `PRICE_KEY`,
`priceKey` (league|player|prop|line; td has no line), `validPrice`,
`parsePrices`, `serialise`; `watchlist.test.mjs`, listed in all seven
gates. `fetch-football.mjs boardPlayer` builds the player row and adds
`pos` off the roster (tested). `football-board.js`: `keep()` is the one
row gate (available, search, team, position); `sortRows()`; `priceEdge()`
through `E.evPct`; the `.px` row cell (`#px<i>`) and the panel's
`.pxin` input (`data-pk`, `data-i`), updated in place by the delegated
`input` handler so the box keeps the cursor; `renderFilters()`. Pages:
`#sortseg`, `#teamsel`, `#poswrap/#posseg`, `#linewrap` inside
`#controls`, which now hides only on the game view. `board.css`:
`.row.priced` six-column grid, `.px`, `.pxrow/.pxin/.pxedge`, phone
rules hide the cell.

**After review.** The price key carries the slate (`league|season-week|
player|prop|line`) and `W.forSlate` keeps only the board's slate, so a
week-4 price is never a week-5 edge; the store getter is inside
try/catch (a browser that refuses storage still renders); teams come
from the players (a bye team is still a choice) and positions are
restricted to `POS_ORDER`; a page without `watchlist.js` renders plain
rows with no price cell; a price committed (`change`) re-sorts when the
order is by edge, a keystroke never does; `edgeClass` is the one colour
rule (`.edge.good/.warn/.bad`), used by the slip too.

**Constraints met.** `.px small` joined the block list; the price map is
only ever indexed by a `W.priceKey` result (dom.test.mjs pins both); the
live tests mount the real script with edge.js and watchlist.js and a
Map-backed `localStorage` on the stub window (`mountPlayers`).

**Phase 2 notes.** The row is a `<button>`, which is why the input lives
in the panel rather than the row (interactive content inside a button is
invalid and would fight the row's click). The drawer inherits that: the
input moves into the drawer. Game-view rows keep the five-column grid.

## The baseball refresh on an off day, 2026-09-29

`Refresh board` failed four times running from 2026-09-28: `fetch-mlb.mjs`
exited 1 on an empty slate, the off day before the Wild Card round, and
the job died before golf, grading and the commit. The fetcher now writes
the empty board (the page reads `D.games || []` and the workflow's sanity
check accepts zero games) and `track.mjs snapshot` records nothing for a
day with no games rather than saving an empty day file. The postseason
has more off days (2026-10-02, between rounds); each would have done the
same. `history/2026-09-27.json` was left `graded: false` by the failures
and the next successful run grades it.

## Availability off the roster, and one passer per team, 2026-09-24

Two things the suggested parlay got wrong on the Thursday board, both
fixed at the source (the fetcher and the one gate) rather than in the
slip. README, "Injuries" and "One quarterback throws for a team".

**Josh Jacobs, suspended, was on the board.** The league injury report
does not list suspensions; the roster's own athlete entry did
(`injuries: [{status: "Out"}]`, status "News"). `parseRoster` now carries
`listed` and `listedAt` -- the athlete's injury entry (not one that says
Active), else his roster group (`suspended`, `injuredReserveOrOut`) --
and `notActive` in `fetch-football.mjs` merges it under the report,
dropping a dated listing he has played through. 76 of 403 week-3 board
players carry a status, 42 ruled out.

**Two quarterbacks on one team, both over their passing yards.** Every
passer with 40 attempts on file had a line. `backupPassers`
(fetch-football.mjs, tested) takes each team's quarterbacks by roster
position and `startingPasser` (nfl.js) names one: not ruled out, most
attempts over the team's last three games this season, then most on
file. The first cut used the last game alone; the review found that in
week 1 that is a week-18 finale where the backup threw (15 of 32 teams
in 2025), and that punters with a trick-play attempt were in the race.
The fetcher marks the rest `backupQB` and `statEligible` gives a backup
no passing line. Board and tracker share the gate. Limits: a mid-week
change of starter is not seen until the next daily build; a quarterback
with no game on file for his new team (Tua at Atlanta) reads as the
backup until he throws one; a Doubtful starter reads as out, as he does
everywhere on the board.

The day's record (`nfl-record/`) already carried the old rows before
kickoff and is left alone: Jacobs settles void on `played`, and the
backups' passing rows grade as the board offered them. First prediction
wins.

## Alternate lines, levelled pools and tendencies, 2026-09-21

Three things landed together; the second was found by the first.

**The ladder.** Every counting prop now carries the book's alternate
lines: `LADDERS` in `nfl.js` names the rungs (10+, 20+, 25+ … 150+ for
the yardage stats, 150+ … 400+ passing, 2+ … 10+ catches),
`ladder(stat, exp, pool)` prices them off the same pool as the projection
line, and "N+" settles as the over of N − 0.5. Rungs outside 2%–98%
(`ladderEdge`) are neither shown nor recorded. The board shows the ladder
in every counting-prop panel (`football-board.js`, `.ladder` in
`board.css`); the tracker records every shown rung on the projection-line
row as `ladder` (rung → chance) — a row per rung was tried first and one
college week came to 7.5 MB, over the 1 MB file limit — settles a rung
off the row's graded `result` with `statTotal`, and prints a per-rung
table (`ladderSummary`, `out.ladder` in the record) apart from the
projection lines; rungs are never parlay legs. `backtest-nfl.mjs --ladder` grades every rung walk-forward and
prints calibration by predicted, by rung and by projection third.

**Rush + receiving yards** is a fifth `STATS` row (`rushrec`): totals
summed (`total` is now a list on every row, `box` a list of pairs;
`statTotal` sums), touches for opportunity, prior 31 NFL / 29 college
(under the measured 35.9 / 34.3 like the others), floor 25, pool floor
**a quarter of the floor** (6.25) in the NFL — NOT rushing's rule: at the
board's floor it ran 3.1pp hot and the walk is monotone (README, "The
rush + rec pool floor") — and **25** in college, which reads the other
way (−0.1pp at 25, −1.6 at a quarter; `cfb.js`). Opponent strength 0
(0.5 read worse). Replay: NFL +0.8pp, Brier 0.2155, seasons −0.3 / +1.8;
college −0.1pp, 0.2280. College inherits the pool shares and they hold
there (receiving 0.2304 → 0.2288, rushing 0.2323 → 0.2297).

**Pools by level — the finding.** The first ladder replay, on one pool
per stat, was calibrated on average and wrong by size: the smallest
third of projections 5–10pp too confident at the middle rungs, the
largest third 7–12pp too timid, every stat. Pools now carry each game's
expectation beside its ratio (`sortedPool` → `{stat, exp, ratio}`,
sorted; `poolKeep` 6,000 most recent; the data files' `pools[stat]` are
this shape now, `stat` included) and `empiricalOver` reads the over off
the share of the pool nearest the player's projection (`poolReads`,
`poolNear`; `poolSize` is the one way to ask a pool how big it is —
`.length` on the new shape is undefined and reads as an empty board).
The share is per stat: **0.5** for receiving, rushing and rush + rec
(better in both seasons on both the line and the ladder), **0** for
passing and receptions (the seasons disagree). Sweep table in
`DEFAULTS` and README "Alternate lines". A flat pool still reads whole,
so an older data file keeps working. The projection-line numbers moved
with it (receiving −0.8 → +1.7pp, Brier 0.2224 → 0.2205; rushing
0.2215 → 0.2186); the README results table is re-read.

The parlay slip's 300-game floor on a counting-prop leg now counts the
games the over was read off (`poolReads`), not the games held; the lift
factors were measured before that and stand (the replay's pools clear 600
within weeks). Rebuild the boards after pulling: the notes above each
prop quote the re-read replay.

**Tendencies.** `nflverse.mjs` gained play-by-play (`loadPlayByPlay`,
gzipped, column-filtered `parseCSV(text, keep)`) and FTN charting
(`loadFtnCharting`, 2022–2026: play action, RPO, screens, motion,
blitzers), team codes translated to ESPN's (LA → LAR, WAS → WSH).
`tendencies.mjs` is the pure module: `profile`, `teamProfiles`, `rank`,
`matchup`, `describe`, `profilesThrough` (walk-forward, regressed toward
last season by K = 6 games, weighted in plays per metric). `node
tendencies.mjs` writes `tendencies-nfl.json` (3.9 MB walk-forward table,
gitignored) and `tendencies-data.js` (105 KB, committed, the current
profiles for the page; the NFL refresh workflow rebuilds it daily and
caches `nflverse/`). Three definitions to know: a dropback is `pass ===
1` (sacks and scrambles included); inside/outside run shares are of the
classifiable runs; any rate under 20 plays is null. College has no
tendencies (cfbfastr has play-by-play; not built).
**Does any of it predict the props?** `experiment-tendencies.mjs`
replays the counting props walk-forward (it reproduces the backtest to
four decimals) with each candidate as a multiplier on the projection at
strength 0 / 0.5 / 1: the defence's yards-per-carry and yards-per-dropback
allowed, pass success rate allowed, explosive-pass rate allowed, pass and
run share faced, plays per game (theirs and the offence's own), the
closing spread as game script, the closing total. **Nothing shipped.**
Full strength is worse than half in 105 of 105 stat–candidate pairs, and
the strength sweep's winners sit at its low edge, which is a signal
drowned in the variance it adds. The one interior optimum is
`defSuccPass` at 0.5 on receiving yards (Brier −0.0004, both seasons,
Δ/SE −2.9) and receptions (−0.0005, −3.6) — the two props that carry no
opponent factor today. That is a quarter of the opponent factor's gain
and would make the board's numbers depend on a daily play-by-play
download, so it is recorded here, not wired in. Re-run it when 2026 is
a full season; if it clears on three, put it in `allow` beside the yards.
Explosive-pass rate allowed at full strength is emphatically wrong
(+0.005 / +0.007, Δ/SE +10 / +14): a defence that has given up big plays
is not one that will. The matchup panel on the game view is descriptive
and says so on its footer.

## College football, 2026-09-05

The NFL stack was split into shared machinery plus a league table, and
college is a second entry in the table:

- `football-leagues.mjs` — the one table: endpoints, files, weeks, model,
  what to call a team that is not in the league.
- `fetch-football.mjs`, `track-football.mjs`, `backtest-nfl.mjs --league cfb`
  — shared. `fetch-nfl.mjs`, `fetch-cfb.mjs`, `track-nfl.mjs`, `track-cfb.mjs`
  are three-line entry points.
- `cfb.js` = `nfl.js` bound to college constants (`bind()`), every one
  measured. Receptions instead of targets (college box scores have no targets).
- `football-board.js` — the page script, shared by `nfl.html` and `cfb.html`.
- `.github/workflows/refresh-cfb.yml` — daily at 12:20 UTC, like the NFL.

Verified before commit: the refactored fetcher reproduces the committed NFL
board byte for byte (bar one real fact it now records: Rams-49ers week 1 is a
neutral site), and the refactored tracker reproduces the NFL week-1 snapshot
exactly. NFL backtest numbers are unchanged for touchdowns; the yards replay
now uses the board's own pool definition and reads −1.2pp where it read +1.0pp
(README, "the yards replay depends on a choice nobody fitted").

**Two defects found in the shared path, both fixed:**
- The season default was `[year-2, year-1]`, so neither board would ever have
  ingested a 2026 game. Now `[year-2, year-1, year]`.
- Player lines were "the latest season on file". With 2026 games flowing in
  that would have emptied the board until week 4 (three-game gate). Now this
  season plus last, so week 1 is last season and the current year takes over
  as it accumulates. Unchanged for week 1.

**Game picks, 2026-09-06.** Both football boards now carry a live line on
every unplayed game and show the side the model likes on spread, total and
moneyline, with EV at the price. `pickGame` in `nfl.js` is the one function
that decides the side. The replay's calibration slope of the cover
probability is ~0 in both leagues (−0.25 NFL, 0.07 college), so
`spreadShrink = 0`: spread picks print at 50% and −4.5% EV. Totals keep
0.31 (NFL) and 0.10 (college, timid end of a 0.44/0.10 split). The
moneyline loses money at the close in both leagues and the page says not to
bet it; the row never ranks by moneyline EV. Picks are recorded pregame and
settled like a book, with closing line value in points; first rows are in
`nfl-record/2026-09-10.json` (48) and `cfb-record/2026-08-29.json` (12).
The pick rows were re-recorded once, within the hour, after the shrink was
measured and before anything was published or graded.

**Reconfiguring the game model, 2026-09-06.** "If the model is losing,
reconfigure it." Nine rating schemes and a bias scan of the closing line,
each season separately (`experiment-lines.mjs`, README "Reconfiguring the
model"). No spread scheme clears a slope of 0.1 on both seasons in either
league; efficiency ratings (yards per play, turnovers) are worse than points
in the NFL and inside the noise in college. The constraint is information,
not configuration: the close already contains everything a box score does.
Nothing shipped from it except the experiment, the team-efficiency lines in
both history caches (`side.stats`), and this paragraph. Next attempts need
data the box score lacks: injuries and QB status before the market moves,
weather, line movement.

**Line movement, 2026-09-06.** ESPN carries open/current/close on every
odds object; both caches now hold the opening line (`game.open`, backfilled
with `--lines`), every pick row records `open`, and the board prints open →
current. Measured over two seasons: the side a line moved toward covers ~50%
at the close in both leagues and 60% at the open for moves of 3+ points; the
model does not predict the move (50%). Real information, spent before it can
be bet. README "Line movement". Nothing in the model changed.

**Injuries, 2026-09-06.** The NFL board reads ESPN's injury report
(`injuriesUrl` in the league table; college's endpoint is empty). Out /
IR / doubtful / suspended players are hidden from the props views and
skipped by the tracker; Questionable is flagged `Q` (59% play); each game's
detail lists hurt skill players. `availability` in `nfl.js` is the one
rule. No game-line change: injury news moves lines within minutes and
there is no report history to test against. The week-1 NFL snapshot,
taken before this, carries rows for players now out; they void at grading.

**nflverse, 2026-09-08.** `nflverse.mjs` + `experiment-nflverse.mjs`: 27
NFL seasons with closing lines and weather, injuries and depth charts since
2009, cached under `nflverse/` (gitignored, 116 MB, `node nflverse.mjs`
fills it). Three findings: the spread model has no information beyond the
line in any era (slope 0.02 over 6,895 games); the totals slope is 0.04
over 27 seasons, so the two-season 0.33 was a window and NFL `totalShrink`
went 0.31 → 0.04 (total picks recorded before 2026-09-08 carry the old
probability; first prediction wins, so they stand as recorded); and
**unders at 15+ mph wind hit 56% in every era since 1999**, points − total
−1.4 at 15–20 mph against +1.3 in calm games. The one bettable bias found
all week. It needs a wind forecast per game, which nothing fetches yet
(Open-Meteo is keyless; stadium coordinates are the missing table). A
missing starting QB moves the line about a point too little (opponent
covers 53.3%, n=345): watch, not bet.

**Touchdown model over 25 seasons, 2026-09-08.** nflverse weekly stats
(`loadWeeklyStats`): constants within a few percent of the shipped ones in
every era, model calibrated within a point everywhere, top decile within
a point. Confirmed, nothing changed. The players file maps nflverse ids
to ESPN ids (418 of 419 board players match), so a last-season
opportunity prior is possible but the two-season line window already
carries last season, so it was not built.

**College over twenty seasons, 2026-09-08.** `cfbfastr.mjs` +
`experiment-cfbfastr.mjs` (cache under `cfbfastr/`, gitignored, 143 MB):
spread slope −0.04 with no era above 0.01, total slope 0.08 (0.11–0.17
recent, matching the shipped 0.1), under at 56+ 52.1% on 5,917 games.
Nothing bettable, nothing changed; cfb.html's copy updated to say so.

**College results** (README has the full section): touchdowns −1.4pp, Brier
0.1743; yards −3.0pp and approximate; spread 51.7% and total 53.4% against the
close on ~1,485 games, inside the noise. The forward record started
2026-09-05 with 1,183 pregame predictions (`cfb-record/2026-08-29.json`).

**Three more counting props, 2026-09-08.** Rushing yards, passing yards
and receptions join receiving yards as one table, `STATS` in `nfl.js`:
total, opportunity, prior, gate, pool floor. `statEligible(stat, rec)` is
the one gate; `yardsEligible` is its receiving row. `fetch-football.mjs`
writes `pools` (one per stat; `yardPool` is gone), `football-board.js`
grows a view per stat from the table, `track-football.mjs` records and
settles all four (`settlePlayer`), `backtest-nfl.mjs` replays all four and
prints each season alone. Passers now enter the players file at the passing gate's own
attempts (`passMinOpportunity`, 40), which also lets them into the
touchdown view; the replay's touchdown population never had a touches
gate, so nothing new is being claimed there. Every threshold a stat's
gate reads is a `DEFAULTS` key named on its `STATS` row, so a league can
bind its own; college inherits the NFL's for the three new props, which
is what was measured.

The pool floor was the finding. Each pool began as receiving's (three
games, expectation at least a quarter of the floor). Rushing ran 6.8pp
cold in the NFL and 8.6 in college on that: under 20 expected rushing
yards the pool is quarterbacks' scrambles and end-arounds. The rushing
pool floor is now **20, the board's own floor**, in both leagues (NFL
+1.2pp, college +0.9). The same rule on passing and receptions made both
worse, so it is not a rule. College passing needed its own floor, **75,
half the board's** (a quarter read −6.1pp; college has a mop-up backup
pool). README "Three more counting props". Passing yards is the prop to
hold loosely in both leagues: too timid at both ends, and the NFL seasons
sit 4pp apart. First rows for the new props are in the record files
dated 2026-09-10 (NFL) and 2026-09-11 (college).

The session before this one was cut off with the code written, the
comment claiming the floors were "chosen on the replay", and the replay
not yet run at those floors (`tasks/lessons.md`, "A comment is not a
measurement").

**The opponent's defence, 2026-09-08, later.** Every counting-prop
projection now carries the opponent: `teamFactors[team].allow[stat]`
from `seasonLines`, applied by `statOppFactor` at a per-stat strength
(`rushOppShrink`, `passOppShrink` 0.5; `yardOppShrink`, `recsOppShrink`
0) inside `statEligible`, which takes a `ctx.oppFactor` and returns
`{exp, base, oppFactor}`. The gate is `base`, the player's own season.
Replay table in `nfl.js` and README "The opponent's defence": rushing and
passing gain a thousandth of Brier at half strength in both leagues,
receiving and receptions nothing or worse. The rows recorded earlier
today for this week carry the pre-opponent projection; first prediction
wins.

**Review fixes on the opponent factor, 2026-09-08, late.** One
`opponentIn(game, player)` (null for a team code on neither side; the
old two-way lookup handed such a player the home defence), one
`allowOf(teamFactors, team, stat)`, and one `projectedStat` that
`statEligible` returns and both pools divide by. Pool membership is the
player's own level again; college's 0.5 column moved to 0.2321 / 0.1779.
`yardsEligible` forwards `ctx`. `dom.test.mjs` now asserts every
`statEligible` caller passes the opponent and both pools divide by
`projectedStat`. The board's own `allowFor` still exists; swap it for
`N.allowOf` when next in that file.

**Design review of the NFL board, 2026-09-08, late.** `/design-review`
(gstack) on nfl.html: fourteen findings, twelve fixed in one commit each
(`style(design): FINDING-NNN`), all CSS or board-script only, shared by
cfb.html. Twenty rows then "Show N more"; board links under the brand,
bet types scroll on phones; caret kept on phones; 44px controls on
touch; the honesty numbers behind a "How it was checked" disclosure; the
odds column dims at the Projection line where every player prices the
same; game rows lead with the side; Q is a tag; badge colours on tokens;
`color-scheme: dark`; prose sizes up a step. Deferred: the five pages'
stylesheets have drifted (golf/baseball/bets forked the boilerplate) and
want one shared board.css, and system-ui as the body face is a taste
call. Report and before/after shots:
`~/.gstack/projects/BetHouse/designs/design-audit-20260908/`. Baseline
design score B−, AI-slop A.

**Parlays on every leg, 2026-09-09, later.** The slip draws on every
kind of leg (touchdowns, the counting props at the line setting, spread
and total), with a "Legs" toggle per kind. `--parlay` replays every leg
the boards offer; the first two measurements were wrong (a "same team"
population that mixed all-one-team with some-share; early-week pools of
a dozen entries reading as 91% overs) and the README table is the third.
Classes in `parlay.js`: none / game / mixed / team / player. Shipped
lifts: NFL `{game:1, mixed:1, team:0.85, player:1.3}`, college
`{1,1,1,1.3}`; `parlayProps` is all seven. Recorded slips carry a `tag`
("td" for the first week's touchdown-only slips, "all" after) in their
key, so both are rows. The slate's top picks cashed 0.55-0.72x on 32
weeks: the top of the board runs hot; no correction fitted.

**Suggested parlays, 2026-09-09.** `parlay.js` (shared, tested:
`combineLegs`, `suggestParlay` with a slate or one-game scope and a
measured lift) and controls on the football boards' touchdown view: 3/4/5
legs, "All games" (one leg per game) or "One game" (a game picker). The
replay (`backtest-nfl.mjs --parlay`, README "Suggested parlays") found
same-TEAM touchdown slips cash ~0.80× the product in the NFL, the
opposite of baseball's same-game intuition; cross-game and mixed-team
about 1. Shipped `parlayLift: {game:1, team:0.85}` in nfl.js, `{1,1}` in
cfb.js; only `td` is parlay-eligible (`parlayProps`). The tracker records
the slips the board would suggest (`day.parlays`, first wins), settles
them from their legs (`gradeParlays`), and the footer shows the parlay
record when there is one. First rows: NFL 2026-09-10, college 2026-09-11.
Not done: manual add-to-slip on football rows, "I bet this parlay" into
the bet log (bets.js legs are keyed for baseball's record), baseball
switching to the shared module.

**Search, 2026-09-09.** A "Find" box on the football boards (`#q` in
nfl.html / cfb.html) filters the touchdown and counting-prop views by
player, team or opponent — `playerMatches` in `nfl.js`, tested: words in
any order, case, dots and accents ignored. A search shows every match,
not the first twenty; the game view hides the box; "/" focuses it. The
baseball board has its own page script and no search yet.

**Rosters, 2026-09-09.** A.J. Brown was on the Eagles' board in week 1
after joining the Patriots: a player's team was the team of his last box
score, which is last season's team until he plays a game. Now every
board build fetches every team's roster (`teamsUrl` / `rosterUrl` in the
league table; college uses its membership ids), `parseRoster` /
`applyRosters` in `nfl.js` put each player where the roster says and
drop anyone on no roster (retired, released, unsigned, graduated).
First build: NFL 137 moved, 93 dropped (430 → 386 board players);
college 344 moved, 2,824 dropped (1,836 → 1,026). A partial roster fetch
moves nobody rather than dropping a failed team's players. The panel
says "now NE — every number here is from his PHI games". The week-1
rows recorded before this under the old teams stay as recorded and will
void at grading (the player is not in that game's box score); the moved
players were re-recorded in their real games the same day.

**One stylesheet, 2026-09-08, late (FINDING-014).** `board.css` holds
what the five pages used to copy; each page keeps only its own rules in
a short `<style>` after the link (baseball 173 lines, bets 84, golf 15,
football 8). Drift reconciled to the football values: title 16px, big
figure 22px, meta 13, note 15, name 15, panel prose 14, segments 14,
golf's row grid 30/74. Proved by diffing computed styles on every page
before and after: only those properties moved. `dom.test.mjs` now reads
the sheet, asserts every page links it and none re-declares its core
rules or `:root`. To change a shared rule, edit `board.css`; to override
one on a page, repeat the selector in that page's block.

**Design review, second pass (baseball, golf, bets), 2026-09-08, late.**
Four cross-page fixes, one commit each (FINDING-015..018): board links
under the brand on every page, 44px touch targets everywhere (the
baseball row's ○ and + were 28px), `color-scheme: dark`, and the caret
kept on phones (baseball's three mobile row grids gained a fifth
column). Baseball's expanded panel is the model the football panels now
follow. Still deferred: one shared board.css.

**Readability pass on the counting props, 2026-09-08, late.** The prop
rows lead with the projection (yards or catches), then the over chance
and fair price; the line sits beside the matchup. A `soft D` / `tough D`
badge shows only where the opponent is applied and the allowance is 7%+
either side of average. The panel is two paragraphs: the decision (over
X hits Y%, fair Z, bet only if the book beats it) and the arithmetic in
plain words (averages, regressed to, opponent adds/takes off, projects
to). No constants on the page; nfl.js and the README carry them. Shot
at 1200 and 390 wide, `.playwright-mcp/` (gitignored). The touchdown and
game views are untouched; the same treatment is owed to them.

## Statcast prior, 2026-09-08

The hitter model's regression centre is now `league + 0.75 × (last season's
Statcast xBA per PA − league)` for the hit rate (`PRIOR_WEIGHT` in score.js;
`statcast/2025.json`, committed; `node statcast.mjs 2025` rebuilds it, and
in 2027 run it for 2026 and the fetcher picks it up by season). Validated
on the forward record via `experiment-statcast.mjs`: better on both halves,
both ways, raw and calibrated, monotone; fits chose 1.0 and 0.75, timid end
ships. Later the same day, same bar: the **pitcher's average allowed is now
regressed by innings** (`PITCHER_K_IP = 80`) toward league + 0.5 × (his xBA
allowed − league), the biggest single gain the model has had (held-out log
loss on hrr 0.6340 → 0.6319); the **TB centre** moves 0.25 of the way to
xSLG per PA; the barrels HR prior did not validate and stays at 0. Runs and
RBI still regress to the league. `statcast/2025.json` holds all of it;
`node statcast.mjs 2026` next winter. Predictions before 2026-09-08 stand
as recorded; the calibration centres were solved on the old raw
distribution and should be re-checked with `node calibrate.mjs` once a few
weeks of the new model's record exist.

## The model was wrong, and was fixed

**2026-08-22.** The MLB probabilities were over-dispersed. Found by the forward
record, not by any backtest — a backtest fits constants to the same history it
then grades, so it could not see this. Predictions under 65% ran +4.79pp cold
(z = 4.32); 65–75% ran 2.86pp hot. A second-order level error on total bases
came from centring the shrink on the model's own mean.

Fixed in `31af014` and `8de1cfb`: `CALIBRATION_SHRINK = 0.8` toward solved
per-prop centres, cross-validated on non-overlapping halves.

**The consequence nobody expected.** Everything in `history/` before
2026-08-22 19:37 PT is the OLD model's record. `track.mjs:173` snapshots the
probability at prediction time and never recomputes, so 23,040 of those graded
predictions belong to a model that no longer exists. It cannot be regenerated:
`score.js:229` records that the centres were solved on 2026-08-02..08-21, the
same window, so re-grading would be in-sample.

**The current model's forward record starts 2026-08-23.**

## What is being measured, and where

| tool | question |
|---|---|
| `track.mjs`, `track-football.mjs`, `track-pga.mjs` | were the published probabilities true? (calibration) |
| `clv.mjs` | does the model predict better than the closing line? (edge) |
| `close-odds.mjs` | freezes the last price before each game starts |
| `backtest*.mjs` | replays history. Fits constants to it, so it cannot grade itself |

`clv.mjs` is the one that decides whether there is a business here.
`track.mjs` says whether the numbers are true; a perfectly true number still
loses money at these prices.

## The arithmetic that constrains everything

Measured hold on 1+ H/R/RBI: **6.96%** (n=180). A correct 66.6% leg into that
gives a per-leg multiplier of 0.9304, so:

- a 3-leg slip of perfectly calibrated legs returns **−15.4%**
- **a hit rate can therefore never be the product.** Anyone can produce one

But parlay EV is `m^n`, and that exponent is leverage. At a 5% per-leg edge the
same 3-leg slip returns **+22%**. Parlays are right if and only if the legs
carry real edge.

**Break-even needs `m >= 0.9839` against today's `0.9304` — a 5.7% relative
improvement over the book's price, per leg.** That is the number the whole
thing rests on, and `clv.mjs` measures it.

**First reading, 2026-08-23, n=170:** model Brier 0.2441, close 0.2399. Paired
t = 0.76, which is noise. The feed prices ~170 comparable legs a day, so an
answer is roughly twelve days out. Do not act before then.

## Watch, do not touch

The recalibrated model ran **cold** on its first day: hrr predicted 66.6%
against 70.8% actual (−4.30pp, n=271), and `clv.mjs` independently showed
44.2% predicted against 47.6% actual. Both are inside noise at this n. Cold is
what over-correction looks like, and the shrink was deliberately shipped at the
timid end. Let n reach the thousands before changing a constant.

The same applies to college: cold on the replay, deliberately left alone.

## Traps this repo has already paid for

All in `tasks/lessons.md`, which is the real list. The ones that bite hardest:

- **A stale checkout reads exactly like a current one.** A session ran 77
  commits behind and reported the odds feed broken, CLV empty, and the new
  model unrecorded. All three were false. `provenance.mjs` exists because of
  this; every analysis tool prints its provenance first.
- **A test wired into a refresher must not assert live data is non-empty.**
  Went red 13 times on quiet days.
- **Every test file must run in all seven gates.** `dom.test.mjs` enforces
  it: `local-check.sh`, `.pre-commit-config.yaml`, `ci.yml`, and the four
  refresh workflows.
- **ESPN serves in-play odds beside closing odds for finished games.** Grading
  against those grades against the answer. College does it too.
- **NFL `spread` is always home-relative** even though `details` names the
  favourite. Trusting the label flips every road favourite.
- **The constants have to describe the population they are applied to.**
  College ran 1.8pp cold until the touchdown coefficients were measured on
  regulars rather than every player-game.

## Housekeeping

- `nfl-history.json`, `cfb-history.json` and `.espn-athletes.json` are
  gitignored (size). Rebuild with `node fetch-nfl.mjs --history` (~1,100
  requests) and `node fetch-cfb.mjs --history` (~3,500).
- `.env` and `.odds-quota.json` stay gitignored.
- Git identity is repo-local: `Dustin Strayer <dstray@dstray.local>`.
- `bash scripts/local-check.sh` mirrors CI exactly. It now runs a freshness
  check first.
- CI does **not** gate main via branch protection; the refresh workflows commit
  straight to it and Pages serves the branch.
- The four workflows that push (`refresh`, `refresh-nfl`, `refresh-nba`,
  `props`) check out `ref: main`, since 2026-12-17. Without it a run that
  waited in the `refresh` group built on the commit it was queued on, and its
  rebase conflicted on the files the run ahead of it had just pushed
  (`nba-props.js`, `nba-props-record/`): 2026-12-12, -13 and -17. Re-running a
  failed run from the Actions tab still reuses the old commit; start a new one.
  `dom.test.mjs` checks every workflow that pushes.
- One college game per fetch fails with a warning (`WARNING: 1 games failed to
  fetch`). It has not been identified; it is one game in 1,790.

## What is not done

- **No parlay forward record on the baseball board.** The football trackers
  record the suggested slips since 2026-09-09; `track.mjs` still records
  single legs only.
- `backtest.mjs --fit` still fits `k` against the uncalibrated probability; the
  two layers now interact.
- The parlay suggester cannot say whether it picked 3 from 14 games or 3 from 3.
- No stake is recorded anywhere, so there is no profit and loss.
- Football game lines now have CLV via the tracker. Player props in football and golf still have no odds feed, so no CLV there.
- The college yards replay is three points cold and sensitive to the pool
  definition. Not fitted, on purpose; the forward record decides.
- A receiver with no catches is voided rather than graded under in both
  football records; the hole is bigger in college, where he has no box-score
  line at all.
- The design doc at `docs/designs/bethouse-play-plus-receipt.md` carries one
  open decision: what the page says about the record spanning a model change.
