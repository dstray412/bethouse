# BetHouse

Ranks MLB hitters for three props, every game, every day: **1+ hits/runs/RBI**,
**total bases** (2+, 3+, 4+), and **home runs**. And prices three football bets
in the NFL: **anytime touchdown**, four counting props (**receiving yards**,
**rushing yards**, **passing yards**, **receptions**), and **spreads and totals**.
And, since 2026-11-23, NBA props every night: **points**, **rebounds**,
**assists**, **threes made** and **points + rebounds + assists**, and since
2026-12-11 **points + rebounds** and **points + assists**, each with a
ladder of alternate lines.

Open `index.html` for the home (tonight's slate across the boards),
`baseball.html` for baseball, `nfl.html` for the NFL, `nba.html` for the
NBA, `live.html` for the
live tracker and `bets.html` for the bet log. No build step, no server, no
API key. (A college football board and a PGA Tour make-the-cut board shipped
here from 2026-08 and 2026-09 until 2026-10-16, when both were removed to
make room for a reworked layout; their write-ups live in the git history.
The look is graphite and electric blue since 2026-10-17, after a day of
paper and indigo; `DESIGN.md` has the tokens and the decisions.)

---

## What it is

A daily board, one page a sport. The home shows tonight's slate across
them. The NFL board projects anytime touchdown and five counting props
(receiving, rushing, rush + rec and passing yards, receptions), each
with a ladder of alternate lines, and shows the game lines with the
board's own verdict on them. The baseball board covers 1+ hit, run or
RBI, total bases and home runs. For each player it shows the chance and
up to three chips that each carry a measured number. Name, number, why.

Tap a player for the card: the chance, at most
three sentences on what moved the number, the projection against his
own rate, and the receipt (recorded before kickoff, graded once the
game is final). The arithmetic is a tab away, every term as a cell.
The record page carries the replay tables and the live records; the
teams page, what every NFL offence does and every defence allows.

It began as the baseball board, and the sections below are in the
order the work happened; the football model's own section is further
down, and the rule every model change has to clear is under "The rule
for every model change".

## What it isn't

Not a pick service. The model is calibrated, which means when it says 72% it
means 72% — including the part where 72% loses more than a quarter of the time.

## Run it

```sh
node provenance.mjs     # what commit am I reading, and how old is the data?
node fetch-mlb.mjs      # builds mlb-data.js for today
node fetch-nba.mjs      # the NBA box-score cache, then nba-data.js for tonight
bash scripts/local-check.sh                # freshness + the whole suite + secrets, mirrors CI
node backtest.mjs --prop tb2               # validate total bases
node backtest.mjs                          # measures whether the model works
node backtest.mjs --parlay                 # ...and whether parlays multiply
node backtest.mjs --streaks                # ...and whether hot streaks mean anything
```

That's it. `statsapi.mlb.com` is open: no key, no account, no rate tier. A full
slate costs **five requests**:

1. today's schedule, posted lineups, probable pitchers
2. the last 5 days of lineups (fallback batting order before lineups post)
3. every hitter's season line (`playerPool=ALL`, ~680 players)
4. every pitcher's season line
5. team offense, for run and RBI context

Lineups appear in the API as they post, usually 3-4 hours before first pitch.
Before that the board projects the batting order from the team's most recent
game and labels it **PROJECTED** in orange. Once real, it turns green.

---

## Does it work?

`backtest.mjs` replays completed games. For each hitter in each posted lineup
it scores him using **only what was known before that game**, then checks
whether he actually cashed.

The no-lookahead trick: a box score carries both the player's line for that
game and his season line *through* that game. Subtract one from the other and
you get his line **entering** the game. Using end-of-season stats to "predict"
a July game would inflate every number and make a broken model look great.

**Out-of-sample results** (Jul 12-25, 2,466 hitter-games, fitted on a different
week entirely):

| | |
|---|---|
| Calibration bias | **+0.01pp** |
| Brier score | 0.2188 |
| Top 20% cashed | 73.6% |
| Bottom 20% cashed | 60.0% |
| Spread | 13.6pp |

Every probability bucket landed within 1.7 points of reality. The ranking
separates: the players it likes cash 13.6 points more often than the ones it
doesn't.

### The finding that matters most

| slice | actually cashed | break-even price |
|---|---|---|
| top 2% | 75.5% | **-308** |
| top 10% | 74.4% | -290 |
| top 20% | 73.6% | -279 |
| every starter | 67.0% | -203 |

Books price this prop around **-250 to -350**. So the model's very best pick is
profitable at -250, roughly break-even at -300, and a guaranteed loser at -350.

And being pickier barely helps: top 2% and top 10% are within a point of each
other. There is a hard ceiling around 75% on this bet type, and no amount of
model quality moves it.

**The site shows chances, not odds.** Until 2026-10-17 it also showed a fair
price for every chance, took the book's price and printed an edge, and the
baseball board drew DraftKings prices from an ESPN feed. The user found the
prices wrong often enough to mislead, so the odds half (`edge.js`, the feed,
the closing-line value in the bet log) was removed. The model tells you who
and how often; what the book is offering is yours to compare.

### The football models, term by term

The NFL player models were rebuilt between 2026-09-30 and 2026-10-01
under one rule (stated in full under "The rule for every model
change"): a term is fitted on 2023 to 2024 and validated on 2025 to
2026, paired row for row against the model without it, and ships only
if the Brier score improves on both windows, the paired Δ/SE is at or
below −2 on validation, and no calibration band moves worse than 3pp.
Counting props are graded on fixed lines from a reference model so the
candidate cannot change the question it is asked. Every row below is
from that design; the sections further down carry each table in full.

**Shipped.** Two kinds of term cleared: a recent-form weight, a game's
weight in a player's line falling by a fixed share per game of age,
scaled so the shrink toward his prior is untouched; and a vacated
share, the work of a teammate ruled out going to the players still in,
in proportion to theirs, at a strength per prop.

| term | constant | fit 2023–24 Brier | Δ/SE | validation 2025–26 Brier | Δ/SE |
|---|---|---|---|---|---|
| anytime touchdown, recent-form decay | 0.97 | 0.15459 → 0.15432 (n 8,521) | −4.2 | 0.15720 → 0.15683 (n 5,715) | −4.0 |
| receiving yards, recent-form decay | 0.88 | 0.22238 → 0.22024 | −6.6 | 0.21819 → 0.21545 | −6.5 |
| rushing yards, recent-form decay | 0.97 | 0.21889 → 0.21723 | −10.4 | 0.22022 → 0.21889 | −5.5 |
| rush + rec yards, recent-form decay | 0.90 | 0.21701 → 0.21442 | −10.1 | 0.21409 → 0.21142 | −8.3 |
| anytime touchdown, vacated share | 0.75 | 0.15432 → 0.15419 | −2.8 | 0.15683 → 0.15672 | −2.5 |
| receiving yards, vacated share | 0.5 | 0.22024 → 0.21948 | −4.2 | 0.21545 → 0.21444 | −5.1 |
| receptions, vacated share | 0.5 | 0.20605 → 0.20495 | −6.5 | 0.19850 → 0.19783 | −3.3 |
| rush + rec yards, vacated share | 0.75 | 0.21442 → 0.21336 | −3.8 | 0.21142 → 0.21034 | −3.8 |

**Measured and not shipped.** Each stays at 0 in `nfl.js` with its
table in the section named.

| term | what it would do | why it stays off | section |
|---|---|---|---|
| game script | scale expected touchdowns by the projected team total | worse at every power on the fit window (Δ/SE +2.1 to +3.8), worse or noise on validation | A2 |
| red-zone usage | five-term usage fit with carries and targets inside the 20 and carries inside the 5 | worse than the two-term fit on both windows (+4.0 fit, +1.5 validation) | A2 |
| opponent on receiving yards | the defence's allowance applied to the projection | noise on fixed lines (fit +0.4, validation −1.7); the own-line pass that looked like −2.4 was the line moving | A3 |
| opponent on receptions, rush + rec | the same at half strength | noise on both windows; worse on the fit window for rush + rec | A3 |
| levelled pool for passing yards | read the over off the share of the pool nearest the passer's level | the one value that won on validation (0.67, −3.1) moved a band 8.8pp | A3 |
| recent-form decay on receptions, passing yards | as above | noise on validation at every value | A3 |
| wind on the total | points per mph over a floor off an outdoor game's projection | every value clears the fit window by three SE and none reaches validation (floor 15: +0.5 to +0.7; floor 10: −0.6 to −0.9) | A4 |
| vacated share on rushing yards | a back's carries to the backs still in | better on the fit window at 0.25 (−4.8) and worse on validation at every strength (−1.0 to +1.4) | A4 |

The data file records the constants each build ran with and the
tracker stamps them on every row, so the record reads by era.

---

## The model

Three things drive this prop, in order:

1. **Plate appearances.** Leadoff gets ~4.65 trips, ninth gets ~3.81. A .260
   hitter batting first clears this more often than a .290 hitter batting
   eighth. Lineup slot matters more than talent.
2. **On-base skill**, regressed. A call-up who is 5-for-9 is not a .556 hitter,
   he is a small sample. Every rate blends toward league average weighted by
   plate appearances (`K = 180`). Without this the top of the board is always
   whoever went 2-for-3 in his debut.
3. **Context.** The opposing starter's opponent average and the offense around
   the hitter, both clamped so a six-start sample can't dominate.

### The NFL player model

What each football number is made of, as the note above each view now
says it. **Anytime touchdown**: his carries and targets a game (recent
games weighted up, 3% a game of age) give an expected touchdown rate
through two measured constants (0.0335 a carry, 0.0473 a target); his
own scoring rate is pulled toward that by a workload prior (`tdK`);
the workload scales up when a teammate is ruled out (three quarters
of his vacated share of the targets and carries, in proportion); the result
is scaled by his offence against the league and the opponent's
defence, and the whole is pulled 25% toward the league average, which
is what stops the top of the board running hot. The
chance is a Poisson at that rate. **A counting prop**: his yards (or
catches) a game over the window, recent games weighted up where the
decay shipped, pulled part of the way toward an ordinary player at his
position, the opponent's defence applied at half strength on rushing
and passing yards and nowhere else, a teammate's vacated share added
on receiving yards, receptions and rush + rec, and the over read off real games
by comparable players near his own level, not a bell curve. **A game
line**: team ratings from the box scores, home field, a wind hook that
is live and at 0; the replay found no edge against the close, and the
board says so on every game.

### The correlation constant

The prop cashes on a hit **or** a run **or** an RBI. Treating those as
independent is wrong and optimistic: you usually score *because* you got a hit.
`score.js` exposes that as `k`:

- `k = 0` — only hits count
- `k = 1` — full independence

The first version guessed `k = 0.55` and ran **13 percentage points hot**. It
said 82% where reality was 69.5%. Betting that at -300 would have felt like
value on every line and lost steadily.

`backtest.mjs --fit` swept k against real outcomes and found **0.05**. Runs and
RBI add almost nothing beyond hits. That number is fitted, not guessed, and it
should be re-fitted when the run environment shifts.

---

## Files

| File | What it does |
|---|---|
| `index.html` | The home (Direction A, 2026-10-16): the two-board switch, the week line, a scroller of game cards, the top plays beside the parlay of the day, and the research tabs. |
| `home.js` | The home's arithmetic: one slate out of the boards' data, which day it shows, the football card, the tile. Tested in `home.test.mjs`. |
| `parlays.html` / `parlay-page.js` | The prop parlay page: every leg a rung on the model's ladder or an anytime touchdown, never an over/under, the highest rung at a chosen floor for each player and stat, with the consistency count, the cheat-sheet rank and the record's word beside it; the slip from `parlay.js`. Tested in `parlay-page.test.mjs`. |
| `consistency.html` / `consistency-page.js` | The consistency cards: a card a prop at a standard line, players ranked by hits in their last ten games, from the game lines the data file ships; tested in `consistency-page.test.mjs`. |
| `defence.html` / `offence.html` / `sheet-page.js` | The cheat sheets: a card a game, the lines where either defence ranks in the top five of 32 for what it allows, and the twin for what either offence does, from the sheets the fetcher computes (`teamSheet`); tested in `sheet-page.test.mjs`. |
| `teams.html` / `teams-page.js` | The teams page: an offence table and a defence table (since 2026-10-17), one row per NFL team from the tendencies profiles, sortable, with the family chips; tested in `teams-page.test.mjs`. |
| `tendencies-core.js` | The ranks, the two legibility thresholds, the play families, a matchup and its sentence: the arithmetic the board's matchup panel, the teams page and `tendencies.mjs` share, one copy. |
| `teams.js` / `teams-data.js` / `fetch-teams.mjs` | A team's two colours, for the stripe on the home's game cards, the tint behind the drawer's hero and the tray card's edge, and nowhere on text. The table is ESPN's team lists (NFL and MLB by abbreviation, college by ESPN id), fetched by hand and committed. Tested in `teams.test.mjs`. |
| `fetch-stadiums.mjs` / `stadiums.json` | Where each NFL game is played, as a point: ESPN's venues, Open-Meteo's geocoder, and whether there is a roof. Run by hand when a venue changes; committed. |
| `fetch-weather.mjs` | The forecast at kickoff for every open outdoor game, from Open-Meteo, written on the game as `wind`, `temp`, `indoor`; descriptive on the drawer, read by `projectGame` where `windK` (0) decides. Tested in `fetch-weather.test.mjs`. |
| `compare-sweep.mjs` | A whole sweep as one table from the dumps, with the rule as written in the last column; the A4 vacated-share table is its output. |
| `experiment-wind.mjs` | The wind term's measurement over 27 seasons, fit 1999–2021 and validated 2022–2025; the table is under A4. |
| `chips.js` | The chips a football row and its card wear: each a measured number past a threshold that lives here and nowhere else (volume, red zone, snaps, deep, soft or tough defence). Plain data; the board escapes. Tested in `chips.test.mjs`. |
| `record.html` / `record-page.js` | The record page: the replay tables (static) and the live records and parlay records for both football boards, from the files the trackers write. Tested in `record-page.test.mjs`. |
| `faces.js` | A player's photo and a team's mark for every page: the urls by league and size, and the one `<img>` markup (lazy, no referrer, fixed box, hidden on error). Tested in `faces.test.mjs`. |
| `baseball.html` | The baseball board (since 2026-10-16 its controls sit in the same sticky bar as the NFL board's, the method folded under the board). |
| `board.css` | The one stylesheet every board loads: tokens, header, controls, rows, panels, the phone and touch rules. A page's own components sit in a short `<style>` after the link. |
| `score.js` | The model. Loads in both browser and Node so the app, tests and backtest run identical code. |
| `score.test.mjs` | 43 tests on model shape, clamping, regression, handedness and the total-bases distribution. |
| `fetch-mlb.mjs` | Five keyless requests to statsapi → `mlb-data.js`. |
| `backtest.mjs` | Replays real games, measures calibration, fits `k`, and tests parlays (`--parlay`) and hot streaks (`--streaks`). |
| `track.mjs` | Records each day's pregame predictions, grades them once games end, keeps the running record. |
| `track-core.mjs` | The rules a forward record needs, shared by both sports so they cannot drift apart. |
| `track-football.mjs` | The same for any board whose model has a stat table: records each slate before it starts, grades from ESPN box scores. `track-nfl.mjs` and `track-nba.mjs` pick the league (the name is older than the second one). |
| `lineup-context.mjs` | Replays committed board snapshots to test whether on-base ahead of a hitter moves the residual. It does not. |
| `calibrate.mjs` | Rebuilds the model from committed snapshots and measures it against its own shipped predictions. Found and fitted the spread correction. |
| `bets.js` | Your bet log, singles and parlays. What you tracked, how it graded, and how that compares to what the model said. 46 tests. |
| `bets.html` | The history: every bet, won and lost, grouped by day, with win rate by kind of bet. Open it. |
| `provenance.mjs` | Every analysis tool prints where its numbers came from: the commit, the age of the data, whether the checkout is behind origin. Exists because a session once read a 77-commit-stale tree and reported three false things as fact. 22 tests. |
| `nfl.html` | The NFL board. Open it. Renders through `football-board.js`; since 2026-10-16 its controls sit in one bar that sticks while the table scrolls (only the bet type and the search on a phone, the rest behind Filters) and the method paragraph folds under the table. |
| `nfl.js` | The three football models, and `bind()`, the same code with other constants (the backtest's sweeps; the college board, while it existed). 51 tests. |
| `nba.html` | The NBA board (2026-11-23). Open it. The same page script as the NFL's, told what basketball does not have: no touchdown view, no game lines, no parlay slip, no Track button. |
| `nba.js` | The NBA model: seven counting props from one stat table, the line as a per-minute rate times the minutes he is getting now, the opponent's allowance, the nearest-half line rule, the availability words. Takes its pool arithmetic from `nfl.js` by reference. Tested in `nba.test.mjs`. |
| `fetch-nba.mjs` | Keyless ESPN requests → `nba-history.json` (the box-score cache, gitignored) and `nba-data.js`; also the season lines, the day-by-day walk and the pool entries the board and the replay share. |
| `backtest-nba.mjs` | Replays the NBA a night at a time: calibration by prop, by season, by line and by level, every ladder rung (`--ladder`), and the dump `compare-stats.mjs` pairs (`--fixed-lines --dump`). |
| `track-nba.mjs` | The NBA's forward record: three lines that hand the NBA to `track-football.mjs`. |
| `football-leagues.mjs` | The one table of what is league-shaped: endpoints, files, weeks, the model. One entry since the college board went. |
| `fetch-football.mjs` | Keyless ESPN requests → `<league>-history.json` and `<league>-data.js`. `fetch-nfl.mjs` picks the league. |
| `backtest-nfl.mjs` | Replays the NFL, measures the constants (`--measure`), fits the two that are fitted (`--fit`). |
| `enrich-nfl.mjs` | What the box score cannot see, per player per game, from nflverse: snap share, target share, air-yards share, red-zone and goal-line touches, joined to ESPN's ids through nflverse's players table (gsis, pfr and espn ids in one row) and cached as `nfl-enrich.json`. The fetcher puts each player's window and last-three usage on the board (`usage`, `usage3`); the replay attaches the rows to every player-game. 7 tests. |
| `nflverse.mjs` | Reads nflverse-data (27 NFL seasons with lines and weather, injury reports and depth charts since 2009) into the model's game shape. No key; cached under `nflverse/`. 5 tests. |
| `experiment-nflverse.mjs` | The model, the line's biases, the missing-quarterback question and the touchdown model over 27 seasons, by era. Found the wind bias; confirmed the touchdown constants. |
| `statcast.mjs` | Last season's Statcast expected batting average per hitter, as a per-PA prior for the regression centre. No key. Committed under `statcast/`. 3 tests. |
| `experiment-statcast.mjs` | Re-scores every published H/R/RBI prediction with the prior and applies the shrink's own validation bar. It passed. |
| `experiment-lines.mjs` | Tests every reconfiguration of the game model a box score can support against the closing line, per season. Nothing helped. Kept so the negative result stays reproducible. |

## The player card

**2026-10-01.** The user put nhlpropking.com's card beside ours and said
the board carried too much text to tell why one player is a favourite.
He was right about where the noise came from: the card laid the whole
formula flat in nine equal cells, the record's aggregate sat on every
card as if it were the player's story, and six hundred words of replay
tables sat under every table. Prop King is not less data; every surface
answers one question first and keeps the rest a tab away. So:

- **The first screen is three claims.** The chance (or the projection
  with the line and the chance of the over). Then
  **Why**: at most three measured sentences, his line first (`1.20 TD a
  game on 19.6 carries and 3.3 targets over 20 games`), then only the
  terms that moved the number five percent or more, the bigger first
  (`WSH defence +21%: gives up more touchdowns than average`; for a
  counting prop, the opponent's allowance when it is applied, and how
  many of his recent games cleared the line). Then the projection
  against his own rate, as before. Then the receipt, which now says only
  this call's facts (recorded before kickoff, built at HH:MM UTC, graded
  once the game is final) and links to the record page; the record's
  count, predicted and actual for the prop left the card.
- **The arithmetic is a tab.** The nine cells (workload, from workload,
  own rate, offence, opponent, expected touchdowns; or season average,
  opportunities, regression, allowance, pool) are unchanged and live
  under *The arithmetic*. The *Overview* is the price input, the Track
  button and *How he gets there*: the chips below with their notes, and
  one sentence from his game log.
- **Chips** (`chips.js`, thresholds in one place, `chips.test.mjs`).
  Each is a measured number past a threshold, from the fields A1 added
  to the data file: `Volume up +34%` (the last three games' carries and
  targets against the games before them, past twenty percent either
  way, with six games or more), `Red zone 42%` (his share of the
  red-zone touches logged for his team's priced players, from twenty
  percent; the file carries no true team total and the chip's note says
  whose touches they are), `Snaps 84%` (seventy or above, forty or
  below), `Deep 38%` (the air-yards share from thirty percent), `Soft D
  +21%` / `Tough D −11%` (the opponent factor the model applies, which
  for a counting prop is the allowance at the stat's fitted strength,
  half for rushing and passing yards; seven percent either side, the
  badge the stat rows always carried). The why band's opponent sentence
  says the same applied figure and names the strength. Chips need the
  usage feed. A row wears up to three under the name,
  one on a phone; the overview wears them all. Nothing adjectival: Prop
  King's "Major gain" is `Volume up +34%` here.
- **The record page** (`record.html`, `record-page.js`). The replay
  tables and the live records for both football boards moved there,
  one section per league; each board's footer is one line: the graded
  count, the touchdown bias, and the link. Every board links to it.
- **The parlay strip** hides behind one *Suggest a parlay* button in the
  controls row, on every view; the row stays on the game view for it.

Nothing measured was removed. It moved one click from the headline.

**The prop parlay page (2026-10-04).** `parlays.html`, `parlay-page.js`:
the user asked for a parlay generator built on the consistency cards
and the cheat sheets, and never bets a straight over/under, only lines
sold as a number and up (20+ receiving yards, 4+ receptions). So every
leg is a rung on the model's ladder, priced by `ladder()` off the same
pool as the drawer's alternate lines, or an anytime touchdown from
`scoreAnytimeTD`; never the projection's over. For each player on a
game still to kick off and each stat he is in the business of, the leg
is the highest rung the model gives at least a floor the user picks
(60–90%). Beside each leg, three measured facts that are not the
chance: how many of his last ten games on file cleared that rung (the
consistency page's own `recentHits`), whether the opponent ranks in
the top five of the field on the defensive cheat sheet for that stat
at his position (receiving yards to WRs for a receiver, rushing yards
for a back, the better of the two for rush + rec), and what the
record's rung table says the model said and hit at that rung with 15+
graded calls (the touchdown reads the props band for its chance). The
consistency count (any, 6 or 8 of 10) and the soft-defence switch are
filters; the prop families toggle (the five counting props on by
default; the touchdown has one rung at 20–45%, so it is off until
switched on, and is exempt from the floor). The slip takes the best
leg of each family in turn, one leg a game from the slate or one a
player from any games, since a chance is only comparable within a
family: the rungs step by one catch and by ten yards, so a list ranked
by raw chance is a list of whichever ladder's step lands highest (at a
70% floor, "2+ receptions" at 86% for every receiver); the arithmetic
is `parlay.js`'s `combineLegs` with the replay's measured lift for
correlated legs, no price printed (the site shows chances, not odds);
only props the replay has measured in a parlay (`parlayProps`) go in,
so rush + rec is listed but named as kept out; a refused slip says
why. Under the slip, a section a family, each ranked by chance within
it, ten rows and the cut, the record fact framed at its rung. The
filters ride the URL. `parlay.js` gained a `players` scope (one leg a
player, any games) for `suggestParlay`. The home carries the slip at
the page's defaults (`stripHtml`: three legs, then two whenever three
cannot be filled, on the home's slate day only; without the price
input; the heading's rule written by `ruleText` from the defaults;
hidden when none builds). **I bet this parlay** on the page's slip
records it in the bet log (`betOf`: a leg a line with its rung, the
league, the kickoff and the record day; the bet at the number the slip
showed, under the earliest kickoff's local day; retro after a kickoff),
and the log grades each leg off the tracker's box line at that rung
(below). Tests in `parlay-page.test.mjs` (the
rung choice against the model's own ladder, the gates, the sheet
mapping by position, the record lookup, the filters, the state
boundary, the markup, the render and its one listener) and the
`players` scope in `parlay.test.mjs`.

**The consistency cards (2026-10-02).** `consistency.html`, after a
reference the user liked: a card a prop at a line the board prices
(every rung is on the model's ladder: anytime touchdown; 50, 70 and
100 receiving yards; 4 and 6 catches; 50, 70 and 100 rushing yards;
70 and 100 rush + rec; 250 and 300 passing yards), the players ranked
by hits in their last ten games on file, a bar for the share, 80% and
up in green, 70% amber, 60% plain. The count is made in the browser
from the ten game lines the data file already ships for the drawer's
recent-games tab, through the model's own `recentHits` and a new
`recentTdHits` the board's card and log share too, so the surfaces
cannot disagree. A player needs ten games, a game this week and no
Out status; 60% and up, ten a card on the overview, which is organised
a family a section with its rungs side by side in equal columns (two
across on a desktop, since a narrower card cut the names), since
thirteen cards of different lengths in a column flow staggered; a
card that cut anyone says how many under the list and, when the cut
falls inside a tie, how many share the last shown count, since the
tiebreak is alphabetical; a rung nobody clears keeps its card and says so. The ten reach into last season at this point of
the year (at week 4, six or more of them), so each row says how many
of the ten were last season and how many he played for another team
(the game line carries his team from this build on), and a
Questionable listing shows as a chip. The caveat says what the
reference does not: a hit count is not a chance, a game without a
touch leaves no line, and the model's chance at this line is in his
drawer on the board. The reader can pick a prop and any line the
board prices (the model's ladder: 10 to 150 yards, 2 to 10 catches,
150 to 400 passing) and see everyone at that one rung; the pick
rides the URL as `?prop=rushyds&line=40`, and a line the model does
not price falls back to the overview, and the URL follows. Code review
caught a thirty-row cap on a pick that hid most of the field at a low
line and split identical records alphabetically; a pick lists everyone
now. It also caught the first draft citing the record page for a streak finding that lives in the
baseball replay,
printing today's team over hits earned for another, and three rungs
the board does not price. `consistency-page.js`, tested in
`consistency-page.test.mjs`.

**The cheat sheets on the NFL board (2026-10-02).** A game row's
drawer, under the matchup panel, lists every top-five line for both
sides of that game from the two sheets, tagged D or O, through the
sheet pages' own module (`listHtml`, the one list renderer the home's
strip also uses, capped there and uncapped here).

**The offensive cheat sheet (2026-10-02).** `offence.html`, the twin:
the same twenty-four lines attributed to the offence that did them,
ranked from the top (turnovers from the fewest), one renderer for both
pages (`sheet-page.js`, `teamSheet` by side in the fetcher, shipped as
`offence` beside `defence`). Its caveat says what the model takes from
an offence: its team factor on the touchdown chance and its rating on
the game line; a counting prop is the player's own line.

**The defensive cheat sheet (2026-10-02).** `defence.html`, the
user's ask after a reference sheet: for each game this week, what its
two defences have allowed most this season, one card a game, the lines
where a defence ranks in the top five of 32 and both sides in one list
by rank, so the soft spots on either side of a matchup read at a
glance. Twenty-seven lines a defence from the box scores on file
(`defenceSheet` in `fetch-football.mjs`, shipped on the NFL data file
as `defence`): pass, rush and total yards a game with the home and
road splits, first downs, yards a play, an attempt and a carry,
completion share, passing and rushing touchdowns and takeaways over
the season, and from the play-by-play (added the same day) sacks
(a defence's ranked from the fewest), red-zone trips (nflverse's own
flag on the drive, counted once a drive, a two-point try not a trip)
and third-down share (scrimmage rows; a kneel is neither), for the
games it covered, since it can lag the box scores by a week (the count
printed, the rank taken a game, since the teams
have not all played the same number; takeaways ranked from the fewest,
since that is the soft end), and receptions, receiving yards and
touchdowns split by the catcher's position off the roster (a player on
no roster is in no split, never guessed; a game without a team stat
block leaves those stats out of that game, never built from the player
lines). A rank is a place among the defences that have the stat, ties
sharing it, and a line ranked among fewer than the field says of how
many; a line from a single game is marked `1g`. Descriptive, like the
teams page, and the caveat says what the model actually does with a
defence: its own fitted allowances, at full strength on the touchdown
chance and the game line, at half strength on rushing and passing
yards, and not at all on the other counting props. Tested in
`sheet-page.test.mjs` and the sheet's arithmetic in `nfl.test.mjs`,
a three-game fixture computed by hand. Code review caught the first
draft ranking season totals raw (an extra game played read as an extra
touchdown allowed) and a caveat that scoped the model's defence term
too narrowly.

**B6, colour beyond the figure (2026-10-01).** The last of the loosened
taste rules, used. In the drawer's arithmetic a cell is coloured only
where it reports a delta the model computed, by the number's direction:
the offence and opponent factors (green above one, red below, plain
inside two percent), the regression (which way the prior pulled him),
and (until 2026-10-17, when the site stopped showing odds) the edge at a
typed price. The opponent cell on a counting prop prints the factor the model
applied (half the allowance on rushing and passing yards), the one
number the chip and the why band already carry, with the raw allowance
and the strength in its note. The notes above each view lead with the
inputs the number is made of (what is counted, what is weighted, what
it is pulled toward, which real games the over is read off, whether the
opponent is in it) and then the check it passed; every figure in them
is kept, and the touchdown note gains one, the 3% recent-form weight
it was already applying. A test now holds each note's words to its
own model: the receiving word (targets, or receptions for a league
that records none), yards not
touches on rush + rec, each decay, the league pull. Nothing coloured reports
nothing measured.

**B5, the teams page (2026-10-01).** `teams.html`: every NFL offence and
defence from the play-by-play profiles on one sortable table, with the
team's mark and colour edge: plays a game, pass rate, pass rate over
expectation, EPA per play, pass and rush, the offence's family leans,
the defence's EPA allowed and blitz rate, its soft and stout families,
each figure with its league rank. The matchup panel's numbers for all
32, and its caveat: descriptive, nothing here is in a price. The
ranks, thresholds and families the board used to re-type from
`tendencies.mjs` live in `tendencies-core.js` now, one copy loaded by
the board and the page and imported by the builder, which retires the
`TODO(simplify)` that marked the duplication.

**B4, the featured strip (2026-10-01).** Above the table on both
football boards' touchdown view: the five highest chances as cards, each with
one measured sentence from the record, `at 60–70% the record hit 64%
of 120`. The sentence is the tracker's own calibration band for that
prop (10-point bands with at least 15 graded calls), which the record
files now carry (`bands` on each prop); a card whose chance the record
has not reached 15 calls at says so, and without a record there is no
strip. The band is chosen on the rounded chance the card prints.
Touchdowns only: on a counting prop the over at the projection line is
a coin flip for everyone (the five "highest" are ties) and the record
grades no other line, so a strip there would answer a question the
screen is not asking. Today the NFL record's top band is 50–60%, so
the top three cards say the record has under 15 calls there yet; that
sentence retires on its own as the record grows. It is
not a pick: it is the model's top five and the record's word on them,
where Prop King shows "King's Men". A card opens the player's card.

**Later the same day (B1/B2).** The taste rules loosened as the plan
said: a team's colours now appear as a stripe along the top of the
home's game cards (away then home), a faint tint behind the drawer's
hero and a left edge on a tray card, from `teams.js` and ESPN's team
lists (`node fetch-teams.mjs` writes `teams-data.js`; colours change
about once a decade, so it is run by hand). A team colour is only ever
a background or a border, never a text colour, which a test pins. A
team whose primary is black (the Steelers, a third of the FBS) paints
with its secondary, or nothing when that is dark too, and a card with
one team unknown shows the known half beside a transparent one rather
than a confident wrong colour or an invisible black one.
Kickers are allowed; green and red may mark any measured delta; the
column-head test asks that the first two columns are the rank and the
player and that every figure column has a head, not for the exact
words. The note's 56ch measure stays: this repo's own measurement is
that 72ch is 93 characters on this face, past the limit the test cites.

## Faces

**2026-09-29.** Every row on the four boards carries the player's photo
between the rank and the name, and the matchup carries both teams'
marks; so do the football drawer's head, the compare tray, the slip
legs, the live tracker's cards, the bet log's legs and the baseball
board's team headers. `faces.js` is the one place a page asks: ESPN's
image service for football headshots and for every team's
logo (sized by ESPN's combiner, about 8 KB a photo and 3 KB a mark),
MLB's photo service for batters, by the ids the data files already
carry (ESPN athlete ids, MLB person ids). The markup is fixed: `alt=""`
beside the name, `loading="lazy"`, a fixed box so a row never shifts,
`referrerpolicy="no-referrer"`, and `onerror` hides the image so a
missing photo leaves an empty disc rather than a silhouette. A board's
default 20 rows cost about 160 KB of photos, lazily; "show more" adds
the rest as they scroll into view. `dom.test.mjs` pins the attributes
on every `<img>` any page writes and the two hosts.

## Home

**2026-09-29.** `index.html` is a home now; the baseball board moved to
`baseball.html`. The home reads the boards' own data files in the
browser. **2026-10-16**, Direction A of the layout rework (the user
reviewed nhlpropking.com and linemate.io/nfl, picked a research
dashboard over a table-first board, from mockups built on the live
data): the two boards as a switch in the nav with Bets, Live and Record
beside them (a count on Bets for open bets in the log, on Live for
props tracked), a week line, a scroller of game cards, the top plays
beside the parlay of the day, and the research pages as tabs.

- **The slate** is today's games across the NFL and baseball, ordered
  by start time, in the reader's own time zone. A day
  with no games shows the next day that has some, with that day in the
  heading, and never a past day. Games already started or finished stay
  on the list, marked. The week line names the NFL week when football
  is on the slate.
- **A game card** is one compact card in a strip that scrolls sideways:
  the two logos and abbreviations and, for football, the projected
  score in accent with the model's favourite and its win chance under
  it (the same `projectGame` and `winProbability` the board's game view
  calls, so the home says what the board says); for baseball the
  probable pitchers with ERA and whether lineups are posted: there is
  no game model for baseball and the page does not invent one. The
  card links the board. The spread and total picks left the home with
  the tops: the replay found no edge in them and the card is not a bet.
- **The vocabulary** (2026-10-21): three cells under the slate saying what a
  number on this site is: the projection (ours, written down before kickoff),
  the chance (how often a line like his cleared in comparable real games, a
  share and never a quote) and the record (said X%, hit Y% over N calls graded
  at a line, from the record files through `saidHit`, linking the record page).
  Every section head on the home carries a kicker over its heading (`— TOP
  PLAYS`, then the claim), and the board switch in the nav wears a green dot
  while a league is in season by the calendar (`nav.js`).
- **Top plays**: six receipt cards, each a leg from the parlay page's
  own leg builder on the slate day's games, at the page's defaults with
  every family on (six of his last ten, the touchdown included), picked
  by the slip's rule widened to the players scope (`topPlays`: the best
  leg of each family in turn, one a player), so the strip is never six
  "2+ receptions" (a raw ranking by chance ranks ladder steps). A card
  says the chance, the line, and only the facts the
  leg carries: the count of his last ten, the opponent's cheat-sheet
  rank, and what the record said and hit at that line.
- **The parlay of the day** is the parlay page's slip at its defaults,
  beside the plays (under them on a phone); as before, hidden when no
  slip builds.
- **Research**: the consistency cards and the cheat-sheet cards as two
  tabs (one shown at a time; a tab with nothing behind it is disabled;
  the section hides when both are empty), with the four research pages
  linked from the heading. The cards are the same strips as before:
  three consistency cards (anytime touchdown, 50+ receiving yards, 50+
  rushing yards, five rows each) and one compact cheat-sheet card per
  NFL game on the slate day, four lines from both sheets, each tagged D
  or O, with a count of the lines cut.
- **The tile** counts games on the slate, players projected across the
  boards (football players plus batters in posted lineups) and
  predictions graded (the sum of the records).
- **Logos** are the one image the site ships. They load from ESPN's logo
  CDN (`a.espncdn.com/i/teamlogos/{nfl|mlb}/500/`), keyed by the
  NFL and MLB abbreviations (the fetcher also writes `homeId`/`awayId`
  and `venue` into each game), sent without a referrer, and hidden when they do not load. The user
  chose this over committing the files.
- The NFL data file is about 780 KB before gzip; the page carries a
  `TODO(simplify)` to have the fetcher write a small slate file if that
  ever drags.

## The game preview

**2026-10-21.** A football card on the home opens `game.html?id=<ESPN game id>`:
one page with what the boards already know about the two teams, each
section handed to the module that already draws it, so no number is
derived twice (`game-page.js`, tested in `game-page.test.mjs`).

- **The head**: the week line's own pattern. Week, day and kickoff; the
  matchup with the two marks; the venue; one sentence with the model's
  projection (`projectGame`, the favourite's margin and win chance) beside
  the market's spread and total as numbers, never a price, and the
  replay's verdict that neither beats the market.
- **Ratings**: the teams page's two tables (`teams-page.js`) for these
  two teams only, every rank still among the 32 ("4th of 32"); a column
  head re-sorts its own table.
- **Matchup**: each offence against the defence it faces, the families
  either side leans into or gives up past the core's thresholds
  (`tendencies-core.js`'s `matchup`), each in the core's own sentence
  with the board's soft / stout / leans in / avoids tags.
- **Cheat sheet**: every top-five line for both sides from the two sheets,
  tagged D or O (`sheet-page.js`'s `listHtml`), as the board's drawer
  shows it.
- **Consistency**: a card a rung for the game's players only, five a card,
  only the rungs with somebody (`consistency-page.js`'s `rows` and
  `cardHtml`).

The NFL board's game view reaches it too: a game row's drawer opens with
a link to the preview above its table. A section whose module or data
did not load is hidden, not empty; an id the file does not have is a
plain message with a way back. The page
carries the one nav with nothing marked current, since nothing in the nav
leads to it. A baseball card still opens the baseball board: there is no
team profile or consistency log behind baseball.

## Live

**2026-09-29.** `live.html` watches the props you are tracking while
their games are on. A tracked prop is one player, one prop, one target
in one game, set from the drawer on the football boards: **Track 60+**
under the pressed rung on the alternate-lines tab, or **Track anytime
TD** on the touchdown overview. It is kept in your browser
(`bethouse.track.v1`, `watchlist.js`). A bet you log on the baseball
board shows on the same page while its game is on, from the log it is
already in.

There is no server. The page polls two public feeds straight from the
browser (both allow it): ESPN's box-score feed on its cdn host for
football (`cdn.espn.com/core/<league>/boxscore?xhr=1`), whose game
package carries each player's live passing, rushing and receiving line
in the same shape as the summary the fetchers use, and MLB's live game
feed, whose box score carries each batter's hits, runs, RBI, total
bases and home runs. Not the ESPN host the fetchers use: `site.api.espn.com`
answers 403 to any real browser user agent (probed with Chrome, Safari
and Firefox strings on 2026-09-29) while answering a script, so a page
cannot read it. One request a game, every twenty seconds while a game is on,
every five minutes before any has started, and none once all are final
or the tab is hidden. `live.js` holds the arithmetic and is tested on
its own: a player's line out of each feed in the model's own box shape
(so `gameValue` counts a rush + rec prop the same way it does in the
backtest), the target a prop counts toward, and the status.

Each card shows the count against the target as a bar, the status and
the game's clock: **scheduled**, **in play**, **one away** (one more
catch, touchdown, base or hit; within ten yards on a yards prop),
**reached**, and once the game is final **cashed**, **missed**, or
**void** when he never got a line. A strip above counts the cards by
state. Two rules hold it honest: the count is the feed's as it stands
and ESPN's box scores correct themselves, so nothing settles until the
game is final; and there is no "chance to still get there", because
that would be a new model and would need a replay first.

## The look

**2026-09-29.** The five boards were restyled to `DESIGN.md`, written with
`/design-consultation` against the user's reference (nhlpropking.com)
and one outside voice: an industrial ledger on warm black, softened the
same day to rounded panels and pills, and later that evening moved to a
pitch-black ground once the warm black read as faded on the live site,
and then to neon green with solid pills when the gold did not pop. What
changed and why:

- **Every figure is set in one monospace face** (Martian Mono, tabular
  figures): chance, projection, fair, the price you typed, the edge, the
  rungs, the log's win rates. Numbers are machine output and look it.
- **Colour marks what matters.** Green, amber and red mean money (over
  2% edge, at or above zero, below zero), won or lost, and the vs-rate
  pill; gold is the wordmark, the headline figure in a row, the stat
  tile, a pressed control, a pressed star or rung and a tracked bet.
  Prose, labels and chrome stay paper and muted.
- **Soft panels, later the same day.** The first cut was a hairline
  ledger; the user asked for the reference's feel, so the table, the
  slip, the tile and the record sit in 14px rounded panels, controls
  and inputs are 10px, chips are round pills, rows are 60px with names
  at 16px and the chance at 24px in gold, and a pressed control is gold.
  Under each matchup a pill reports the projection against his own
  per-game rate (the boost ratio the sort computes): green past +10%,
  red past −10%, "steady" between, nothing without a rate. The glow
  behind the page is still gone.
- **A real stat tile in the header**, flush right on the header's
  baseline: players projected, the build time and the graded record on the
  football boards; games, lineups posted, candidates and the record on
  baseball; bets tracked, graded and the hit rate on the log. A number a page does not have is a
  cell it does not show.
- **Four self-hosted faces** in `fonts/` (latin woff2, Open Font License,
  64 KB together): Bricolage Grotesque for the wordmark, titles and
  names; Archivo condensed caps for labels and column heads; Martian
  Mono for figures; Source Sans 3 for prose. Space Grotesk retired.
- **The pages stopped carrying copies of the shared rules.** The chip,
  the bet row, the price box and the phone control strip live in
  `board.css` once; `baseball.html` and `bets.html` keep only what is
  theirs, and `nfl.html` carries no `<style>` at all.
  The bet log's day head is `.dayhead`, since `.dhead` is the drawer's.

The football views gained column heads (RK, PLAYER, MATCHUP, CHANCE,
FAIR, PRICE / EDGE; the counting props PROJ, OVER, FAIR), emitted by the
board script per view so head and rows share one grid, named on the
table as a column set (`--cols`); on a phone the matchup and fair
columns drop and the price cell stays.

## Sharing it

There is no secret in this project, so a public repo works: statsapi needs no
key, and `mlb-data.js` is just public baseball stats. That means free GitHub
Pages and unlimited Actions minutes.

`.github/workflows/refresh.yml` re-fetches every 30 minutes through the game
window, sanity-checks the result, runs the tests, and only commits if the board
changed and everything passed. Pages serves it, so anyone with the link always
has a current board.

Keep `.env` and `.odds-quota.json` ignored — those belong to the odds side.

---

## Total bases

Total bases needs a different kind of model. The other two props ask a yes/no
question about a rate; this one asks *how many*, so you need the distribution
of what each plate appearance produces and then the distribution of the sum.

Each trip yields 0, 1, 2, 3 or 4 bases. Convolving that across the trips a
lineup slot buys gives the exact distribution. No normal approximation, no
fudge factor.

**1+ total bases is not offered, because it is the same bet as 1+ hits** —
every hit is worth at least one base. The board starts at 2+.

That identity is also a useful tripwire, and it caught a real inconsistency.
`P(1+ total bases)` computed from the distribution disagreed with
`P(1+ hit)` computed from the rate, by 0.26pp. The cause: a hitter gets 4
trips or 5, never 4.54. The distribution model convolves over whole trips by
construction, while the older code raised to a fractional power. The mixture
is right and the power form was the approximation, so `mixPow` now handles it
everywhere and a test asserts the three models agree.

### Out-of-sample results, 2+ total bases

| | |
|---|---|
| Base rate | 35.4% |
| Calibration bias | **+1.10pp** (runs slightly hot) |
| Brier | 0.2266 |
| Top 20% cashed | 41.2% |
| Bottom 20% cashed | 27.4% |
| Break-even price, top 20% | **+143** |

That last number is the interesting one. The H+R+RBI prop needs -300 and tops
out at 75.5%, so it is unbeatable at standard juice. 2+ total bases prices
around +130 to +180, and the model's top slice needs +143. **This is a market
you can actually reach**, which the other one is not.

The board says it runs a point hot, so shade it down.

## Plate appearances were a guess, and the guess was wrong

`PA_LEADOFF` and `PA_DECAY` started as reasonable-looking numbers I made up:
4.65 trips for the leadoff hitter, losing 0.105 per slot. The total-bases
backtest exposed them, because it predicted 1.575 total bases per game against
an actual 1.432 — a 9% over-prediction.

Measured over 2,465 real starts:

| slot | actual PA | old guess | gap |
|---|---|---|---|
| 1 | 4.486 | 4.650 | −0.164 |
| 5 | 4.000 | 4.230 | −0.230 |
| 9 | 3.419 | 3.810 | **−0.391** |

Fitted: `PA_LEADOFF = 4.536`, `PA_DECAY = 0.1326`. Both guesses were wrong in
the same direction and the error compounded down the order. Real starters get
pinch-hit for, subbed out and caught by short games, so the true curve sits
below a full-game assumption and falls away faster.

Fixing it cut the total-bases bias from +3.11pp to +1.10pp, and moved the
fitted correlation constant for H+R+RBI from 0.05 to 0.10 — k had been quietly
absorbing the plate-appearance error.

---

## Handedness and home/away

Both are applied, and both are **measured from this season, never assumed**.

### The pooled number is a trap

Comparing all batters vs LHP against all batters vs RHP shows a +1.6% effect.
That number is worse than useless, because it points the wrong way for half
the league. Split by batter handedness and the real picture appears:

| batter | vs LHP | vs RHP | platoon |
|---|---|---|---|
| Right-handed | .2309 | .2201 | **+4.9%** |
| Left-handed | .2219 | .2303 | **−3.6%** |
| Switch | .2243 | .2154 | +4.1% |

Righties hit lefties better, lefties hit righties better. Switch hitters follow
the righty pattern against LHP because that is the side they bat from.

### On this prop it barely matters, and the backtest says so

The full platoon swing on 1+ H/R/RBI, facing a lefty versus a righty, is worth
**about 1.0 percentage point**. Lineup slot alone is worth ~5. So:

```
without splits:  Brier 0.21876   bias +0.01pp
with splits:     Brier 0.21884   bias +0.01pp
delta:           no measurable difference
```

They are kept because they are correct and cost nothing, not because they help.
Over a two-week window the platoon signal even **reverses** (righties cashed
68.7% vs RHP against 64.9% vs LHP) — the season-long effect is real, but it is
far smaller than the noise in any window you could validate on.

### On home runs it matters enormously

| batter | HR/PA vs LHP | vs RHP | platoon |
|---|---|---|---|
| Right-handed | .0323 | .0324 | −0.3% |
| **Left-handed** | .0282 | .0398 | **−29.1%** |

Lefty-on-lefty power suppression is roughly six times the size of the hits
effect, and it is the reason home runs get their own platoon table
(`league.platoonHR`). Using the hits ratios there would understate the one
handedness effect that genuinely moves a home run bet by more than fivefold.

### Guards

- Player-specific splits need **60 PA minimum** and are then blended at
  `PA/(PA+600)`. A hot 40-PA line was moving the final probability 0.86pp,
  nearly the size of the entire league effect. Forty plate appearances should
  not get that much say.
- An own-split multiplier outside `[0.4, 2.5]` is **refused, not clamped**. A
  units mismatch (hit counts against a home-run rate) lands near 4.4; clamping
  that produced a confident 1.35 in a matchup whose true value is 0.75, pointing
  the wrong way. Falling back to the league value is the honest failure.

---

## Games already in progress

The board used to show pregame projections all day, including for games that
had already started. On a normal afternoon that is most of the slate: at one
check, ten of fifteen games were underway and every one of them was still
being shown a pregame number.

That is not a cosmetic problem. A 44% chance of 2+ total bases assumes four or
five trips to the plate. A hitter who has had two, with nothing to show for
them, needs the same result from what is left, which is a much worse bet.

So the fetcher pulls a live box score for every game underway (one extra
keyless request each), and the model conditions on it:

- **Already cashed** shows `HIT` rather than a probability. The bet is decided.
- **No trips left and no result** shows `NO`.
- **Otherwise** the number is recomputed on remaining plate appearances only,
  and for total bases the bases already banked are subtracted from the
  threshold. A hitter with a single needs one more base, not two.

Game state appears on each card: the inning for a live game, `DELAYED`, or
`FINAL`. Settled bets are ranked below live ones so they do not consume the
top-N slots, but they stay visible so you can see how a placed bet is doing.

One caveat worth knowing: a delayed game may not resume. The board marks the
delay but cannot tell you whether those remaining plate appearances will ever
happen.

---

## The running record

**Football legs (2026-10-10).** A parlay from the prop parlay page enters
the log as a parlay of rung legs (`20+ receiving yards`): `legKey`
carries the rung, so 20+ and 30+ on one receiver are two legs, and a
leg keeps its `league`, `kickoff` and `recordDay` (the week's record
file, named by `track-football.mjs` for its first kickoff). The grade
is read off that file's row for the player and stat, which carries his
box line (`result`) once the game is final: at or over the rung is a
hit, rush + rec the two yards summed, the touchdown one or more
(`resultsFrom(day, held)`; without the held legs a football day grades
nothing, since the row's own line is not a held leg). A player the
tracker marked scratched (inactive, or never touched the ball) voids
the leg, as a book would: the parlay settles on the legs that stood, a
single is void, and a void bet is tracked but neither graded nor
pending. `recordPaths` says which files to fetch, `history/<date>.json`
for baseball and `nfl-record/<record day>.json` for football, only
while a bet is open; a record day must be a calendar date and a league
one the log grades, checked when stored and again at the path, so an
imported log cannot widen it.
The log's row shows the leg's league's face and mark, and the record's
prop table buckets the football legs by stat.

`backtest.mjs` answers "does the model work on history." `track.mjs` answers a
harder question: does the board you actually look at, with the lineups posted
at the time, keep holding up going forward. That is the one test a model
cannot quietly pass by having been tuned to the data.

```sh
node track.mjs snapshot     # record today's pregame predictions
node track.mjs grade        # grade any recorded day whose games are final
node track.mjs report       # print the running record
```

The scheduled job does all three every run, so it accumulates on its own.

### Two rules that keep it honest

**First prediction wins.** Once a player is recorded for a day he is never
overwritten. Without this the every-30-minutes refresh would keep updating
him, and by the 7th inning the board would be "predicting" a bet it can
already half see the answer to. Graded that way the model would look superb
and prove nothing.

**Pregame only.** Nothing is recorded once a game is underway, and nothing is
recorded off a projected lineup. A projected lineup is a guess about who is
even playing; grading it would measure the guess rather than the model.

**Scratches are dropped, not counted.** A player in the lineup at snapshot
time with no batting line was scratched before first pitch. That is not a
model miss, so it leaves the sample instead of being scored as a loss.

### No backfilling, on purpose

It would be easy to seed months of history by replaying old dates, and it
would be worthless. Season stats today include what happened on the day being
"predicted," so every backfilled number would carry lookahead bias and the
record would look far better than the model is. The record starts empty and
only moves forward.

Each graded day lands in `history/YYYY-MM-DD.json`, and `record.js` carries
the summary the board displays. Expect it to say nothing useful for a while:
bias only means something once the sample is in the thousands.

---

## Your bets

The running record above is the *model's*. This is yours, and it lives on its
own page — **`bets.html`**, linked as **Bets** from every board.

Tap the **circle** on any row before first pitch and that pick goes into a log
in your browser. Nothing is sent anywhere, there is no account, and it works on
all three bet types. Tap again to remove it.

For a parlay, build or suggest one and press **I bet this parlay** on the slip.
The slip is a calculator until you say otherwise; that button is the moment it
becomes a wager, and it is the only way a parlay enters the log.

### Bets you placed on a past day

Pick a date from **Day** and the board is redrawn as it stood then — every
player it showed, the model's number at the time, and the result. Tap circles
and build parlays exactly as you would today. There is nothing to type.

That works because `history/<date>.json` already holds all of it, written by
`track.mjs` on every refresh for as far back as the running record goes. The
day list comes from `record.js`, which is already on the page, so the feature
added no new generated file and no new request on load.

Two things are deliberately absent on a replayed day. There is no reasoning
panel, because history does not store the opposing pitcher or the handedness
split and inventing one would be worse than omitting it. And there is no
**Suggest a parlay**: "the best bet still available" is not something you can
offer for a slate that already finished. Building one by hand still works,
because that is what you did at the time.

Grades arrive on their own. `track.mjs` already writes `history/<date>.json` on
every refresh with the real outcome for every player it snapshotted, on all five
props, so a pick you tapped is already in that file and settles within about
half an hour of the game ending. The board fetches a day only while that day
still has something unsettled, so a finished day is fetched once and never
again.

**A single is a parlay with one leg.** That is the actual data model, not a
turn of phrase: one shape, one grading path, one summary. A parlay is stored
with all its legs and the combined number the slip showed you at the time —
not a recomputation from legs the model has since revised, which would compare
your decision against evidence you never had.

A parlay **dies on the first missed leg** and settles immediately. A 3.05pm leg
that missed has already decided a slip whose other legs are 10pm starts, so
holding it OPEN for another seven hours would be withholding a result the board
already knows. It pays only when every leg is in and every leg hit, and the
panel lists the legs so a MISS says which one killed it.

The panel then says the only thing it is in a position to say:

> Your picks hit 6 of 10. The model expected 6.6 from those same 10. That is
> −0.6 against a spread of 1.5 — inside the noise, which is what almost every
> honest sample this size looks like.

### The history page

`bets.html` is the whole log: every bet grouped by day, newest first, won and
lost, with each parlay's legs underneath so a loss names the leg that killed
it. Filter by result (won / lost / open) or by kind (straight / parlay).

**The record does not move when you filter.** It is summed over every bet in
the log, always. A win rate that climbs when you click "Won" is not a record,
it is a mirror.

The board keeps only what is useful while you are still betting: what is riding
right now, one line on how the record stands, and a link here. Two full copies
of the same list would be two things to keep in step.

### Win rate by kind of bet

The table under the record is the point of keeping one:

```
                          WON      RATE   MODEL SAID
Straight                  2 of 6   33%    73%   −2.4
Parlay                    0 of 1    0%    43%   −0.4
1+ H/R/RBI *              4 of 9   44%    74%   −2.7
Entered after the result  2 of 7   29%    69%   −2.8
```

`MODEL SAID` is what the board expected from those same bets, and the number
beside it is the gap. A good row is one that **beat** its expectation, not
merely one above 50% — a 73% straight book that comes in at 33% is a bad run
however healthy the raw rate might look on some other prop.

Prop rows count **legs**, not wagers, so a three-leg slip contributes three of
them and the prop rows will not add up to the straight and parlay rows above.
The table says so too.

### The spread assumes your bets do not overlap

Adding variances treats the bets as independent of each other. Bet a single on
a hitter *and* a parlay containing him and they are anything but — those two
outcomes move together, so the spread is narrower than the truth. The panel
cannot fix that honestly without modelling the joint distribution, so it counts
the shared players and says so.

### Closing line value (removed 2026-10-17)

The bet log used to record the price the board could see when you tapped,
freeze the closing price before first pitch (`close-odds.mjs`) and report the
difference in no-vig points; `clv.mjs` did the same for the model. Both went
with the odds feed: the prices were wrong often enough that a number built on
them misled more than it measured. A leg is the pick and the chance now, and
the log grades on the box score alone.

### What it deliberately does not do

**There is no stake.** So it cannot tell you whether you made money, and it does
not pretend to. It answers the two narrower questions it can answer honestly:
did your picks land as often as the model said, and did you get better numbers
than the market closed at.

### Three rules that keep it honest

**After-the-fact entry is marked, not forbidden.** The first version refused any
bet on a game that had started, borrowing `track.mjs`'s pregame-only rule. That
rule exists to stop the *model* grading itself on lookahead; applied to your own
log it was simply wrong, because it made writing down a bet you actually placed
impossible. Anything entered once the result was known carries a flag and gets
its own row in the breakdown — a fact about the entry, not a suspicion about
you, and the record needs it to keep meaning anything.

**First grade wins.** Once a pick has settled it is never rewritten, so
rebuilding a history file cannot turn a loss into a win.

**Expectation covers exactly the graded picks.** A pending 90% bet counts toward
neither "hit" nor "model expected". Letting it count toward one and not the
other would make every open slate look like a losing one.

### It is in your browser, so keep a copy

`Export` writes the whole log out as JSON; `Import` merges a file back in,
grades and all, and cannot overwrite an outcome you already hold. Clearing site
data clears the log, which is what Export is for.

## Why this number

Tap a player and the panel decomposes his percentage instead of describing it.

```
Most of this is his own bat. Facing Eury Pérez pulls it down about 5 points.
Right-handed against a righty costs him about 3 more.

  His own bat                                              68.4%
    a .238 hitter getting on base at .297, over about 4.3 trips, batting 3rd
  Facing Eury Pérez                                         −5.2
    3.23 ERA — one of the tougher arms he could draw
  Right-handed against a righty                             −2.5
    the unfavourable side of the platoon
  Playing on the road                                       −1.4
  Washington's lineup                                       +0.6
    5.2 runs a game, above the 4.5 average — runs and RBI need team-mates on base
  ─────────────────────────────────────────────────────────────
  MODEL                                                    59.9%
```

The old panel listed the model's inputs: nine lines of equal weight, three
notations for the same idea (`+2.8% (×1.028)`), the word "regression", and no
way to tell which input did the work.

Worse, it actively misled. It showed the lineup as `+15.0%` — the largest
number on screen — when that factor is worth **six tenths of a point** on the
answer. It only lifts the run and RBI paths, and a hitter who scores a run has
usually already got his hit. The waterfall makes that visible; the old list hid
it behind a multiplier.

### It is exact, not illustrative

Each row is produced by re-running the real model with one factor switched off,
using that factor's own documented "no information" input — an absent opponent
average, an absent team R/G, an unknown pitching hand, an absent league split.
Nothing is reimplemented, so the rows cannot drift from the number they explain.

Ordering is by each factor's effect measured **on its own** from the baseline;
the rows are then applied in that order, so the sequential deltas sum exactly
*and* the top row is genuinely the one that mattered.

Rounding is done before differencing, not after. Differencing first gives rows
that are each individually right and visibly do not add up, which is worse than
either.

`score.test.mjs` pins the two assumptions this rests on: that every factor has
a neutral input turning it off *exactly*, and that the panel knows about **all**
of them. Add a fifth factor to `score.js` without listing it in `WHY_FACTORS`
and the suite fails, naming the file to edit — because rows that silently stop
summing are a wrong explanation, which is worse than no explanation.

## The NFL board keeps a forward record too

From week 1 of the 2026 season, `track-nfl.mjs` records what the NFL board
predicted **before kickoff** and grades it from ESPN box scores afterwards.
It covers the player props the board says are worth reading — anytime touchdown
and the four counting props (receiving, rushing and passing yards, and
receptions; the last three since 2026-09-08) — and the game picks, which are
recorded and settled like a book's even though the board itself says they do
not beat the closing line, so that the record can say so too.

This exists because of what happened to the baseball board. `backtest-nfl.mjs`
replayed two seasons and pronounced the player props calibrated. Baseball said
exactly the same thing, from exactly that kind of evidence, and its forward
record then showed it was over-confident in a way no backtest could see — a
backtest grades a model against history the model was fitted to.

The NFL model has *less* evidence behind it, not more. So it gets measured
from the first week rather than the first doubt.

### The NFL models were checked for the defect baseball had, and do not have it

Before the season starts, both props were put through the same band-by-band
test that caught baseball's over-dispersion. Aggregate bias hides it — baseball
looked fine on aggregate too — so what matters is whether the gaps march in one
direction.

```
anytime TD                       receiving yards over
  0-10%    +0.2pp                  0-20%    +1.0pp
 10-15%    -0.7pp                 20-35%    +2.5pp
 15-20%    -0.1pp                 35-50%    +1.6pp
 20-25%    -3.0pp                 50-65%    -0.4pp
 25-30%    -1.4pp                 65-80%    +0.8pp
 30-40%    -0.3pp
 40-50%    +2.8pp
 50-100%   -0.1pp
```

Touchdowns bounce either side of zero with no pattern. Receiving yards runs
about a point hot fairly evenly, which is a small **level** error rather than
the spread error baseball had, and a point is not worth a correction fitted to
a backtest.

So nothing is being corrected here. That is a decision, not an oversight: this
is backtest evidence, and the whole lesson of the baseball calibration is that
a backtest grades a model against history the model was fitted to. The forward
record is the test that counts, and it starts in week 1.

### It has to be running before kickoff

A week that is not recorded before it starts cannot be recovered. Reconstructing
it afterwards is indistinguishable from choosing it afterwards, so nothing is
backfilled — ever. The refresh runs daily at 12:20 UTC, which is ahead of every
kickoff in an NFL week; if that cron ever moves, check it still lands before
Thursday night.

The three rules live in `track-core.mjs` and are shared with baseball rather
than copied: first prediction wins, pregame only by the wall clock, nothing
backfilled. This repo has been bitten four times by one rule living in two
files, so it lives in one.

## The parlay checker

Tap the **+** on any row to add it to a slip. The slip shows the combined
chance (it showed a fair price and took the book's price for an edge until
2026-10-17; the site shows chances, not odds).

### Suggest a parlay

Or let it build one. **Suggest a parlay** takes 3, 4 or 5 legs and fills the
slip with the best hitter from that many *different* games.

Different games is the whole constraint. Two hitters in one game rise and fall
together, and that correlation has never been measured here, so the suggester
takes at most one hitter per game and **refuses outright** when the board does
not have enough open games to fill the slip. Handing back a two-leg slip when
you asked for three would be answering a question you did not ask.

It is offered on **1+ H/R/RBI only**. That is the prop whose single legs went
through the backtest and the only one whose parlays did.

**It ranks by chance to cash, not by value.** It cannot see a price, so it
returns the slip most likely to win, which is not the slip most likely to be
worth betting. Those come apart whenever the book prices favourites properly,
which is most of the time.

### What multiplying does and does not tell you

The product of the legs is the easy part. Being clear about what it is not is
the whole point, so the slip classifies rather than silently swallows:

| legs | correlation | what the slip says |
|---|---|---|
| Different games | slight, positive | measured: cashes 1.03-1.08x the product |
| Same game, different hitters | moderate | true chance is somewhat higher |
| Same player, different props | **severe** | the number is meaningless |

**Same player** is the trap worth naming. "1+ hit/run/RBI" and "2+ total
bases" on one hitter are close to the same bet. If he goes 0-for-4 they die
together. Independence there is not an approximation, it is wrong.

**Same game** is subtler. A slugfest lifts everyone in it and a shutout buries
them, so the true joint chance is *higher* than the product. That sounds like
free money and is not: books price same-game parlays with a correlation
adjustment that normally takes back more than the correlation is worth. How
much more has not been measured here, so the slip says so rather than guessing
at a correction.

### That used to be unmeasured. It is not any more.

`node backtest.mjs --parlay` replays real days, builds slips from pre-game
information only, and checks whether all the legs actually landed together.

**Does multiplying work?** Sampling cross-game slips from all over the board,
400 a day across 21 days:

| legs | slips | predicted | actual | actual/predicted |
|---|---|---|---|---|
| 3 | 8,400 | 29.3% | 30.3% | **1.031** |
| 4 | 8,400 | 19.5% | 21.1% | **1.084** |
| 5 | 8,400 | 12.9% | 13.8% | **1.069** |

Multiplying is sound across games, and if anything slightly **conservative** —
cross-game slips cash a few percent more often than the product says. That is
what a shared scoring environment looks like: a night when the ball is flying
lifts every game at once, so even hitters in different stadiums are faintly
correlated. Sampled slips share legs, so read the ratio as an estimate, not a
precision.

**Would the suggested slip have cashed?** This is the uncomfortable one:

| legs | slips | expected | cashed | hit rate |
|---|---|---|---|---|
| 3 | 21 | 52.2% | 8 | 38.1% |
| 4 | 21 | 41.0% | 6 | 28.6% |
| 5 | 21 | 32.0% | 5 | 23.8% |

One slip a day is 21 trials, and 8 against an expected 11 is about 1.3 standard
deviations — noise, formally. But all three sizes miss in the same direction,
and the single-leg calibration says why: **the top of the board runs hot.**

| bucket | predicted | actual | gap |
|---|---|---|---|
| 60-65% | 62.7% | 63.3% | -0.6pp |
| 70-75% | 72.3% | 71.5% | +0.8pp |
| 75-80% | 76.9% | 74.0% | **+2.9pp** |
| 80-85% | 81.1% | 78.0% | **+3.1pp** |

The model is well calibrated through the middle and about three points
optimistic at the top — and a suggested slip is made of nothing but the top.
Three legs of that compounds. The top 2% of the board cashed **67.7%**, worse
than the top 10% at 74.3%.

**No correction is applied.** Fitting one to three weeks of overlapping data is
exactly how `k = 0.55` happened. The board reports the honest arithmetic and
tells you to shade it down. Re-measure with `--parlay` when the record grows.

Note what this does *not* justify: picking worse hitters. An 81% leg that truly
cashes 78% still beats a 74% leg. The selection rule is right; it is the
printed number that is generous.

### The arithmetic is unforgiving

Three legs at 63%, 47% and 58% combine to **17.2%**, which needs +481 to break
even. Four decent legs land under 13%. The suggester will build you one of these on request, and the
arithmetic does not care that you asked nicely: the vig compounds faster than
any edge the model can find.

---

## Does a hot streak mean anything?

Every prop-trend site leads with the same thing: a player who has hit this
bet in ten straight games, a "100% cheatsheet", a hit rate against tonight's
opponent. It is the most intuitive idea in betting and it is worth exactly
one afternoon to check.

`node backtest.mjs --streaks` replays real days, and for every hitter tracks
how many games in a row he had already cashed **before** the one being
predicted. 30 days, 405 games, 7,037 player-games.

### The number they sell you

| current streak | n | actually cashed |
|---|---|---|
| 0 — missed last game | 2,570 | 66.1% |
| 5-7 straight | 557 | **72.7%** |
| 10 or more | 110 | 71.8% |

Six and a half points. Looks like free money.

### The number that survives

It is the wrong comparison. Hot players cash more *because they are better
players*, and the model already knows that — it has their season rate, their
lineup slot and their matchup. Asking whether the streak helps means asking
whether a hot player beats **what he was already expected to do**.

```
raw gap between hot and cold      +3.9pp
of which the model predicted      +2.6pp
LEFT OVER FOR THE STREAK          +1.36pp   (se 1.97pp, z = 0.69)
```

**Two thirds of a hot streak is just "good hitters hit."** What is left is
1.36 points with a standard error of 1.97 — indistinguishable from zero.
Resolving an effect that small would take about 9,000 games per group; this
has 797.

The bucket-by-bucket breakdown is the giveaway. Holding the model's
probability fixed, the hot-minus-cold edge runs **+4.7, −3.6, +5.7, −0.1,
+10.7**. No pattern, no direction, no monotonicity. That is what noise looks
like when you slice it five ways.

### Why it was never going to work

A streak is visible to everybody. A hitter on a ten-game run is priced at
−141 *because* of the run. The information is in the number before you get
there, which is the same reason the NFL spread model here cannot beat a
closing line.

There is also a selection problem baked into the cheatsheets. Searching a few
hundred hitters across several prop types and several splits — overall, versus
opponent, home, away — is thousands of combinations. At a true 70% hit rate,
**roughly a hundred of them go 10-for-10 on chance alone.** A list of players
who have hit ten in a row is partly a list of good hitters and partly a list
of coin flips that landed heads ten times.

### What this does not prove

One prop, one 30-day window, and the thing doing the controlling is this
model — a worse model would leave a bigger residual and a better one might
leave none. It says the streak adds nothing *this model has not already
priced*. That is the only version a bettor can spend.

---

## The numbers were spread too wide

The model's probabilities were too confident at the top and too timid at the
bottom. Textbook over-dispersion, and it was invisible to `backtest.mjs`
because that replays history the model is then fitted on. It showed up the
moment the board was measured against **its own shipped predictions**.

```
1+ H/R/RBI, as shipped, on 4,330 graded predictions

  under 65%   +4.79pp cold   z =  4.32
  65-75%      -2.86pp hot    z = -2.77
  75%+        -0.29pp        z = -0.14
```

Both halves of the window agree, independently: under 65% ran +5.16pp then
+4.48pp cold; 65-75% ran hot in both. That replication is what separates this
from the temperature slope, which looked real on one window and reversed on
the other.

### The fix, and why it is timid

`score.js` pulls the log-odds toward a per-prop centre:
`CALIBRATION_SHRINK = 0.8`. Ten independent fits — five props, each fitted on
one half of the window and judged on the other — landed between **0.43 and
0.78**. Every single one said shrink. The data would support going lower, and
lower scores better on this window.

0.80 is deliberately the timid end of that range. Nineteen days in August is
not a season; the one held-out failure among those ten fits was an
*over*-aggressive one (0.44 applied forward made Brier worse); and erring
toward "no correction" costs a little accuracy while erring past the truth
costs money. At 0.80, every prop improves on both halves on both Brier and log
loss — twenty checks, no exceptions.

### The centre has to be solved, not assumed

The first version pulled toward each prop's own *average prediction*. That
corrects the **spread** and leaves any **level** error exactly where it was —
and total bases had one: the model averaged 35.7% against a 33.1% reality, so
shrinking toward 35.7% kept all 2.6 points of it. The board carried "runs ~2.5
points hot" as a known defect for a fortnight because of that one choice.

The centre is now *solved*: the value that makes the corrected average land on
what actually happened. It is neither the base rate nor the model's mean, and
it sits past the base rate on the far side from the model's error — 1+ H/R/RBI
runs cold so its centre is **above** the base rate, total bases runs hot so its
centre is well **below**. Same rule, opposite directions.

```
prop   model said   really was   solved centre
hrr       65.8%        66.5%        69.3%     (correcting upward)
tb2       35.7%        33.1%        23.8%     (correcting downward)
tb3       20.5%        19.9%        17.9%
tb4       14.5%        13.6%        10.7%
hr        12.0%        11.1%         8.4%
```

Fit on either half of the window and applied to the other, every prop now
improves on Brier, on log loss, and on bias — twenty checks, no exceptions —
and the average bias on all five is **zero to within a tenth of a point**,
down from −2.6pp on total bases.

`score.test.mjs` pins the direction, because setting these back to the base
rate is exactly the well-meaning edit that would restore the level error.

### Measuring it against itself is the point

`backtest.mjs` answers "does this work on history". `calibrate.mjs` answers the
harder question: **were the numbers the board actually published true?** It
rebuilds every input from the committed `mlb-data.js` snapshots — reproducing
each recorded prediction to within 0.003pp on average — and grades against what
`track.mjs` recorded at the time. Nothing is fetched and nothing can look
ahead.

That is the only test a model cannot quietly pass by having been tuned to the
data, and it found something two months of backtesting had not.

## The regression now points at the hitter, not the league

**2026-09-08.** Every rate in the hitter model is regressed toward the league
average with a 180 PA prior (`regressedPerPA`). That is the right shape and,
for a hitter with a track record, the wrong centre: he is not a random draw
from the league. Baseball Savant publishes each hitter's **expected batting
average**, his results with the luck taken out given how hard and at what
angle he hit the ball, and last season's is fully known before the first
pitch of this one. `statcast.mjs` joins it to the season line (no key; MLBAM
ids on both sides) and converts it to hits per plate appearance with the
hitter's own AB/PA. The centre becomes `league + w × (prior − league)`.

**It was validated on the board's own published record, not a backtest.**
`experiment-statcast.mjs` rebuilds all 7,608 1+ H/R/RBI predictions the
board published over 36 days from their committed snapshots and re-scores
them with the prior. The bar was the one `CALIBRATION_SHRINK` had to clear:
fitted on one half, better on the other, on Brier and log loss, both ways
round, raw and calibrated.

| held-out half | Brier, as shipped → with prior | log loss |
|---|---|---|
| second, fitted on first (w=1) | 0.21613 → 0.21597 | 0.62330 → 0.62293 |
| first, fitted on second (w=1) | 0.22083 → 0.22047 | 0.63330 → 0.63248 |

Monotone in the weight at every step, on both halves, on the 80% of rows
that have a prior. The gain is small and it never once went the other way.
Fits chose 1.0 and 0.75; the timid end, **`PRIOR_WEIGHT = 0.75`**, ships.

### Three more priors, same bar, later the same day

The same file carries expected slugging, barrels, and every pitcher's
expected average allowed, so three more centres were put through the same
test. Held-out log loss, shipped → with the prior, fitted on the other half:

| prior | what it changes | 1+ H/R/RBI | 2+ TB | 3+ TB | 4+ TB | HR | verdict |
|---|---|---|---|---|---|---|---|
| **pitcher** (`PITCHER_K_IP = 80`, weight 0.5) | the starter's average allowed is regressed by innings toward league + ½(his xBA allowed − league) | 0.6340 → 0.6319, 0.6244 → 0.6236 | 0.6352 → 0.6339, 0.6475 → 0.6471 | 0.4979 → 0.4967, 0.5066 → 0.5063 | — | — | **ships**: every setting from K=40 to 160 improved both halves of all three |
| **total bases** (`PRIOR_WEIGHT_TB = 0.25`) | the TB centre moves toward xSLG per PA; doubles and triples rescaled so hits and bases still add up | — | −4, −4 | −2, −3 | −1, −3 | — | **ships** at the timid end (units: log loss × 10⁴, both halves) |
| home runs (barrels × 0.53 HR per barrel) | the HR centre | — | — | — | — | one half chose the shipped model, the other's choice was worse | does not ship |

**The pitcher term was the missing guard.** Every hitter rate has been
regressed by plate appearances since the first week; the pitcher's average
allowed never was. A .310 over 30 innings was taken at face value where a
.310 over 30 PA is pulled 86% of the way to the league. Adding the guard is
the largest single improvement the model has had, three times the hitter
prior's, and it helped at every strength tried. The prior itself (his own
expected average allowed as the centre) adds a little on top.

Runs and RBI still regress toward the league. Home runs stay on the league
centre; 36 days of a rare event is not enough to see a prior through the
noise, and it is worth re-running next season.

Predictions published before 2026-09-08 were made without the prior. The
record keeps them as recorded; the model that made them changed by a
fraction of a point, not by a recalibration.

## Five things that turned out not to matter

The project keeps a list of ideas that sounded good and did not survive being
measured, because knowing what to ignore is worth as much as knowing what to
use. Each was tested the same way: not "does it correlate", but **does it move
the residual** -- what a group beat its own prediction by. A signal is only
worth what it adds to the number you would otherwise have used.

| idea | test | verdict |
|---|---|---|
| Hot streaks | `--streaks` | +1.36pp, z = 0.69 |
| Wind, direction | `--weather` | z = -0.18, 0.48, -0.63 |
| Wind, strength | `--weather` | z = -1.57, -0.59 |
| Opponent team defence | `--defense` | z = 0.16, -0.28 |
| Who bats ahead of him | `lineup-context.mjs` | z = -0.26; halves disagree |
| Temperature | `--weather` | real, but see below |

**Opponent defence** deserves a note because the raw spread is so tempting.
Team opponent-AVG runs from about .218 to .288 across a season, several times
wider than the handedness effect the board already shows. It adds nothing:
across 7,291 player-games the leakiest defences beat their prediction by
0.23pp more than the stingiest, z = 0.16, with no monotone pattern in between.
The opposing STARTER is already in the model, he faces the hitter for two
thirds of his trips, and team run prevention is mostly the rotation. The
bullpen and the fielders are real, and they are already priced.

**Who bats ahead of him** was the most plausible of the five, because 1+
H/R/RBI has three ways to cash and two of them — the run and the RBI — are
barely about the hitter. The model gets team runs per game and nothing about
the three men who will actually bat in front of him tonight. So it should run
cold on hitters stuck behind three automatic outs.

It does not. Across 3,557 player-games with **confirmed** batting orders, the
quarter with the worst on-base ahead of them (.293) beat their prediction by
+0.92pp and the best quarter (.352) by +0.35pp — the wrong way round, and
z = -0.26. The two halves of the window then disagree in *direction*
(-3.03pp and +0.67pp), which is what noise looks like.

The reason is visible in the table's third column: the model's own number
already climbs from 65.1% to 67.2% across those quarters. It is not blind to
lineup quality, it just gets there through the hitter's own season line and
his team's scoring rather than through the men in front of him. There is no
gap left to fill.

**Temperature** is the one that is real and still not shipped: the residual
gradient replicates across two windows that share no games (+4.63pp, z 2.84 in
April; +3.32pp, z 1.68 in August, on home runs) and is correctly absent from
H/R/RBI, which is a contact prop. But a fitted correction helped one window
and hurt the other, so `TEMP_SLOPE` is zero. See the note in `score.js`.

---

## NFL

`nfl.html`. Six bets, and they did not all survive contact with the data.

```sh
node fetch-nfl.mjs --history   # 2 seasons of box scores + closing lines
node fetch-nfl.mjs             # ...then this week's board
node --test nfl.test.mjs       # 51 tests
node backtest-nfl.mjs          # does any of it work?
node backtest-nfl.mjs --fit    # re-derive the shrinkage constant
```

Two seasons and the start of a third replayed a week at a time: 575 games,
closing lines on 543. Everything predicting week W comes from weeks already
played. The counting-prop rows were re-read on 2026-09-21 with the pools
levelled (below); the touchdown and game-line rows are as first measured.

### The results, including the one that failed

| bet | measured | verdict |
|---|---|---|
| Anytime touchdown | bias **&minus;0.8pp**, Brier 0.1591 vs 0.1718 | calibrated |
| Receiving yards | bias **+1.7pp**, Brier 0.2205 vs 0.2458 (n=23,805) · seasons 0.0 / +3.2 | calibrated; pool read at the player's level (the ladder note below) |
| Rushing yards | bias **+0.9pp**, Brier 0.2186 vs 0.2477 (n=11,150) · seasons +0.4 / +1.0 | calibrated; opponent at half strength; pool at the player's level |
| Rush + rec yards | bias **+0.8pp**, Brier 0.2155 vs 0.2464 (n=30,245) · seasons −0.3 / +1.8 | calibrated; added 2026-09-21 with the ladder; pool at the player's level, floor a quarter of the board's |
| Passing yards | bias **+1.1pp**, Brier 0.1610 vs 0.2488 (n=4,560) · seasons −1.0 / +2.6 | approximate: too timid at both ends, 300+ priced high; opponent at half strength |
| Receptions | bias **−0.1pp**, Brier 0.2046 vs 0.2369 (n=24,015) · seasons −3.8 / +2.4 | approximate: the seasons disagree |
| Spread vs closing line | **48.1%** of 480, needs 52.4% | **no edge** |
| Total vs closing line | **52.5%** of 478, needs 52.4% | **inside the noise** |

The touchdown model separates hard: top 20% scored 39.1%, bottom 20% scored
9.3%.

**The game lines are the honest failure.** The NFL closing number is very good
— across 543 games the home side covered 49.7% and the line's average error was
0.37 points. The spread model lost to it and the total model landed a tenth of
a point over break-even, which is not a result: the 95% interval runs from 48.0%
to 57.0%. Separating a break-even model from a coin flip needs about **1,700**
bets and two seasons is 480. The board says so on the page rather than printing
a projection and letting you assume.

### Three bugs the data caught

**Live odds are lookahead.** ESPN's odds endpoint serves the closing line *and*
an in-play line for finished games. Eagles-Cowboys closed at PHI -7.5 with a
total of 47.5; the live entry says -4.5 and 44.5, because by then the game had
happened. Grading against that is grading against the answer.

**The spread's sign does not follow its own label.** `details` says "KC -3.5"
for a road favourite, but `spread` comes back **+3.5**, because it is always
home-relative. Reading the sign off the label would have flipped every road
favourite — about half the dataset — and produced a backtest that looked like
noise instead of like a bug.

**Averaging the input is not averaging the output.** The touchdown model ran
11.6 points hot at the top of the board. Not the usage model, which is
dead-on linear (a power fit converges to exponent 1.00), and not the Poisson
assumption, which matches within 3 points. It was feeding *season-average*
workload into a curved function: one game's workload divided by that player's
own average has a standard deviation of **0.55**, and `1 - e^-lambda` is
concave, so evaluating at the mean overstates by 4.9 points at lambda = 1 and
nothing at all at the bottom. Averaging over real workload swings fixed most of
it; a fitted 0.75 shrink toward the league average fixed the rest, and the top
bucket went from +11.6pp to -0.1pp.

That is the third time this project has made the same shape of mistake —
`mixPow` on the baseball side, continuous scores on the golf side. It is in
`tasks/lessons.md` now.

### Team codes come from the data

The board resolves each week's matchups from the scoreboard's own
`team.abbreviation`. It used to recover them by searching each abbreviation
inside the full team name, which is wrong in both directions and shipped that
way: **six of sixteen** week-1 games silently vanished because "San Francisco
49ers" contains no "SF", and two more were projected against the wrong
franchise because "Arizona Cardinals" contains "CAR" and "Kansas City Chiefs"
contains "CHI".

Fixing it also wired up the opponent term the touchdown model always accepted
and the backtest always supplied. Defences ranged from **1.32** touchdowns
allowed against league average to **0.76** last season, which moves 283 of the
419 players on the board by more than half a point, and the worst matchup by
almost eight.

### Why the NFL cache is not committed

Two seasons of box scores is 1.2 MB and the repo's own pre-commit hook rejects
anything over 1 MB. `nfl-history.json` is gitignored and rebuildable;
`nfl-data.js` (103 KB) is what the board actually loads.

### The board picks a side, and says what the pick is worth

Since 2026-09-06 the spread-and-total view carries a real line on every game
not yet played (ESPN's pregame odds, one request a game, fetched with the
board) and shows which side the model likes on the spread, the total and the
moneyline, with its probability and its expected value at the quoted price.
One function, `pickGame` in `nfl.js`, decides the side for the page, the
tracker and the backtest, so the three cannot disagree.

**The probabilities are calibrated against the line, and for spreads that
means 50%.** Regressing the outcome on the model's cover probability over 480
closing spreads gives a slope of **−0.25** (0.01 and −0.40 on the two seasons):
when the model said 67% the home side covered 47%. The projection carries no
information about the spread that the closing line does not already carry, so
`spreadShrink = 0` and every spread pick is printed at 50%, which at −110 is an
EV of −4.5%. The lean is still shown, still recorded, still graded. Totals
looked better on two seasons (slope 0.33) and were not: over 27 seasons the
slope is 0.04 (see "Twenty-seven seasons" below), so `totalShrink = 0.04`.

**The moneyline is the worst of the three and the page says so.** Against 468
closing moneylines the market's win probabilities beat the model's (Brier
0.1999 against 0.2220), and betting the side the model liked more than the
market, at the close, lost **11.9%** of stake. A flat model makes every
underdog look like value, so the row never ranks by moneyline EV; the pick is
in the detail with that verdict next to it.

Every pick is recorded before kickoff by `track-football.mjs` and settled the
way a book would: home covers iff margin plus spread is positive, pushes are
void, the moneyline settles on the winner. Two numbers come back: how often
the side won, and closing-line movement in points, whether the line moved
toward the pick by kickoff (a line, not a price: the site shows no odds). Both are on the
page under the live record once games have been graded.

### Reconfiguring the model: what was tried, and what it found

**2026-09-06.** The picks lose, so the model was put through every
reconfiguration a box score can support, as an experiment rather than a
change. `experiment-lines.mjs` walks each season forward a week at a time and
asks one question of every scheme: regress the outcome against the line on
the model's disagreement with the line. The slope is the fraction of the
model's edge that comes true. 1 means the edge is real, 0 means the closing
line already knew, negative means fade the model. A scheme has to help on both
seasons to be believed.

| scheme | NFL spread slope (2024 / 2025) | college spread slope (2024 / 2025) |
|---|---|---|
| points ratings, as shipped | −0.13 / −0.30 | 0.17 / 0.07 |
| blowouts capped (21 / 28 pts) | −0.29 / −0.35 | 0.10 / −0.01 |
| recency-weighted, 90-day half-life | −0.30 / −0.33 | 0.14 / 0.02 |
| recency-weighted, 180-day | −0.22 / −0.42 | 0.15 / 0.04 |
| this season, shrunk to last season's rating | — / −0.43 | — / 0.00 |
| ratings solved from prior closing spreads | −0.66 / −0.31 | 0.08 / 0.02 |
| half points, half market ratings | −0.55 / −0.35 | 0.14 / 0.00 |
| efficiency: yards per play + turnovers, fitted on 2024 | (−0.11) / −0.19 | (0.08) / 0.05 |
| points + efficiency, fitted on 2024 | (0.02) / −0.19 | (0.09) / 0.10 |

Totals fare a little better and no better than shipped: the NFL total's slope
is 0.15 / 0.27 as shipped and no scheme beats it on both seasons; college's is
0.40 / 0.11 as shipped, and 180-day recency lifts it to 0.44 / 0.13 while
making the spread projection worse, which is not a model.

The closing line itself was scanned for a side that simply wins: home,
underdog, underdogs by spread size, overs by total size, each by season.
Nothing clears two standard errors after twenty buckets except one that is
what twenty buckets produce by chance. The one consistent-signed bucket,
unders when a college total is 56 or higher, is 55.6% and 55.4% on the two
seasons and 1.1 standard errors from break-even pooled. Watch it; do not bet
it.

**The finding is that the constraint is the information, not the
configuration.** Everything a box score contains — points, yards per play,
turnovers, recency, last season — is already in the closing line of both
leagues. Beating it needs something the box score does not have: injuries and
quarterback status before the market prices them, weather, line movement, or
the numbers themselves as a signal. The forward record of the picks keeps
running so that claim can be checked against a season the model never saw.
The efficiency lines are now kept in the history cache (`home.stats`,
`away.stats`: yards, plays, turnovers, first downs, possession) so the next
attempt does not start with a ten-minute refetch.

### The game projection starts from the line

**2026-11-24.** A game page led with the model's own score (Washington
by half a point) beside a line that had Cincinnati by six, then said the
model does not beat the market. The cause was the ratings: three seasons
on file, about 43 games a team, every game counted the same. Three
things were measured in `experiment-lines.mjs`, each fitted on 2023 to
2024 and read again on 2025 and 2026 to week 11 (915 games, 907 with a
closing spread).

**Recent games count more: shipped.** A game's weight in the ratings
solve halves every `ratingHalfLife` days. Root-mean-square miss of the
model's own margin | total:

| half-life (days), ridge 6 | fit, 480 games | validation, 435 games |
|---|---|---|
| none (before) | 13.34 \| 13.50 | 13.34 \| 13.60 |
| 60 | 13.04 \| 13.34 | 12.97 \| 13.85 |
| 90 | 13.02 \| 13.32 | 12.87 \| 13.72 |
| 120 | 13.03 \| 13.32 | 12.83 \| 13.63 |
| **150 (ships)** | 13.05 \| 13.33 | 12.82 \| 13.57 |
| 180 | 13.07 \| 13.34 | 12.84 \| 13.54 |
| 240 | 13.11 \| 13.36 | 12.89 \| 13.50 |
| 365 | 13.17 \| 13.40 | 12.99 \| 13.48 |

Paired against no weighting, squared margin error fell 7.5 ± 2.5 on the
fit window (Δ/SE −3.0) and 13.6 ± 4.6 on validation (−3.0). The total
moved 4.5 ± 2.2 and 0.8 ± 3.4: better on the fit window, flat on
validation. Ages run back from the newest game on file, which counts in
full; the ridge is added to the summed weight, so ageing from today
would shrink every rating through an off-season. The ridge was swept at 3, 6 and 9 and stayed at 6.
`marginSD` is re-measured at 12.95 (it was 14.29). The player props
share these ratings and did not move: under `--fixed-lines` the paired
Brier difference is exactly zero for every counting prop on both
windows, and the touchdown model's is inside the noise.

**The line is the projection and the model nudges it: shipped at 90/10.**
The slope of (actual − line) on (model − line), with the shipped
ratings, is the weight the model earns beside the close:

| window | spread | total |
|---|---|---|
| fit | 0.29 ± 0.15 (479) | 0.12 ± 0.21 (312) |
| validation | −0.47 ± 0.19 (428) | −0.04 ± 0.19 (426) |
| all | 0.02 ± 0.12 (907) | 0.03 ± 0.14 (738) |

The better ratings miss by less on their own (12.95 against the line's
12.47) and still add nothing to the line. The measured weight is zero;
a tenth ships because the page was asked to let the model nudge, and at
a tenth the anchored margin misses by 12.47 against the line's 12.47,
which is no cost. (`lineMarginSD` and the weight were read off the same
907 games the moneyline Brier below is scored on, so that comparison is
in-sample.) Nothing above a tenth is defensible. `nfl.js`
`anchorGame` is the one place this happens: the game page's head, the
board's game drawer and the home card show its output when a game has a
line and the model's own projection, labelled as the model's, when it
does not. The moneyline pick is the anchored favourite at the anchored
margin's chance, and in the replay that chance scores level with the
market's own (Brier 0.2083 against 0.2075 over 708 games; the model
alone scored 0.2220 against 0.1999). The spread and total leans are
unchanged: still the side of the line the model is on, still printed at
the measured shrink (the spread's is a coin flip), still recorded.
Moneyline picks recorded before this date are the model's own side and
keep their own row on the record (`ml`); the anchored favourite is
recorded as `mlLine` with the price it was made at. A row of market
favourites wins most of the time and that says nothing, so the record
reports what a unit on each returned (`track-football.mjs pickReturn`)
beside the win rate. In the replay the side named won 68.6% of 708 and
a unit on each at the closing price returned 0.0% ± 2.6 of stake.

**A starting passer out: measured, not shipped.** The starter is the
passer with the most attempts over his team's last three games; out
means he threw no pass. Those teams fell short of the model by
4.05 ± 1.32 points on the fit window (116 team-games) and 1.82 ± 1.47 on
validation (92). Applying the fitted 4.05 improves squared error on the
fit window (−16.4 ± 10.7, in-sample) and not on validation (+1.7 ± 11.9), so it
fails the rule. Against the closing line the same teams were
−2.97 ± 1.22 and +0.65 ± 1.37: the line has it. With a line the
projection is nine parts line, which is how quarterback and injury news
reaches the page. A term for other injuries was not attempted: the
skill-position vacated share already moves the props (A4), and no
box-score measure of a missing lineman or corner exists here.

### The last three games

**2026-11-24.** The first book lines on the board showed the model a
week or three behind a change of role: a back projected for 44 rushing
yards against a line of 5.5 after his snaps fell from 42% to 12%. The
fix asked for was to weight the last three games. `nfl.js` gained a
role weight per prop: a player's last `roleGames` (3) games count
(1 + role) times in his weighted total, on top of the prop's decay.
Swept under the rule above, fixed lines, fit 2023 to 2024 and validated
2025 to 2026 (`node backtest-nfl.mjs --fixed-lines --set rushRole=2 …
--dump`, then `compare-stats.mjs`). Paired Brier Δ/SE against the model
without it, fit | validation:

| role | rushing yards | passing yards | receptions | receiving yards | rush + rec |
|---|---|---|---|---|---|
| 0.5 | −6.2 \| −6.0 | −2.3 \| −5.0 | −12.3 \| −12.8 | +1.3 \| +2.0 | −0.7 \| −0.8 |
| 1 | −6.3 \| −5.4 (a band +7.3) | −1.9 \| −5.1 | −11.4 \| −12.1 | +4.0 \| +3.9 | +1.5 \| +1.3 |
| 2 | **−4.4 \| −4.1** | **−1.4 \| −4.6** | −9.3 \| −10.5 | +7.0 \| +6.2 | +4.7 \| +4.1 |
| 3 | −3.3 \| −3.8 | −0.9 \| −3.9 | **−7.8 \| −8.8** | | |
| 4 | −2.2 \| −2.9 | −0.4 \| −3.1 | −6.7 \| −7.6 | +9.9 \| +9.1 | +7.8 \| +7.5 |
| 6 | −1.1 \| −1.7 | +0.3 \| −2.0 | −4.8 \| −5.5 | | |
| 9 | +0.3 \| +0.0 | +1.0 \| −1.1 | −3.2 \| −3.3 | | |

Δ/SE falls as the weight rises because the standard error grows; the
value shipped is the one with the lowest Brier on the fit window, as
the rule says: **rushing yards 2, passing yards 2, receptions 3**. Each
improves Brier on both windows, clears −2 on validation, and moves no
calibration band worse by 3 points (worst bands, fit | validation:
rushing +0.9 | +0.2, passing +1.9 | +1.4, receptions +2.6 | +2.0).
Rushing at a weight of 1 improved Brier and moved one validation band
by 7.3 points, which is why the bands are read at the value shipped and
not assumed. **Receiving yards and rush + rec yards ship at 0**: worse
at every weight on both windows. They already decay by 12% and 10% a
game of age, which is the same idea with a longer tail.

**What it does not do.** It is an average improvement, not a cure for
the cases that prompted it. The back above moves from 43.6 projected
rushing yards to 35.0, against a line of 5.5: three games at triple
weight are still outvoted by seventeen older ones. A sudden demotion,
an injury, a returning starter is news, and the book has it the day it
happens. The prop record tags every pick with whether the role had
moved so the size of that hole is measured (see below); closing it
needs something that reads the news, such as the depth chart or the
snap share itself, and that is not built.

### Prop picks at a book's price

**2026-11-24.** Until now the site showed chances and never a price (the
2026-10-17 decision). That holds everywhere except here: where a book's
main line for a player prop is on file, the NFL board shows the book's
line and both prices, the chance those prices imply with the book's cut
taken out, **the model's chance at the book's line** (the same
distribution the Low / Projection / High buttons move along, read at the
book's number), and the gap between the two. Nothing appears until a
provider key is set; without one the pages are exactly as they were.

| piece | what it does |
|---|---|
| `props.js` | Pure, shared by page, fetcher and tracker: the feed's three outcome shapes parsed to one main line a player, prop and book; the join to the board (the feed's ESPN id, then name within the game's two teams, then `props-overrides.json`); de-vig; the site's chance at a line, with the push a whole-number line can land on; the gap; closing-line value; settlement; the page's tables. |
| `fetch-props.mjs` | One request to PropLine (`/v1/sports/football_nfl/odds`, six markets, DraftKings and FanDuel, the key in an `X-API-Key` header) → `nfl-props.js`. The Odds API is a backup run by hand: a game at a time, three markets, stops under 40 credits. No key, no request. |
| `track-props.mjs` | `log` records a pick for every prop whose gap is 5 points or more and refreshes the close on open picks; `grade` settles from ESPN box scores; `report --write-record` writes `nfl-props-record.js`. |
| `.github/workflows/props.yml` | Hourly on game days at :40 (20 to 45 minutes before every kickoff window), four times on the others. Secret `PROPLINE_API_KEY`. The Odds API is not on the schedule: a full slate is about 48 of its 500 free credits a month, so an hourly job would spend the month in a day. |

**Setting it up.** Sign up for a free PropLine key (an email, no card)
and add it as the repository secret `PROPLINE_API_KEY` (Settings →
Secrets and variables → Actions). For a cross-check against The Odds
API, run `ODDS_API_KEY=… node fetch-props.mjs` on your own machine
with no PropLine key set. Then run the "Refresh prop
lines" workflow once by hand and read its log: it prints the offers
matched, the balance left and every name the feed had that the board
did not.

**The rules a pick is held to.**

- A pick is the side the gap favours at **10 points or more** (5 until
  2026-12-10; 5 to 10 is still logged, as a test group), **one per
  player and prop**, at whichever book a unit expects most from, logged
  only before kickoff, at the line and price on file. The other book
  never becomes a second pick. (The first live run, before this rule,
  logged both books; those pairs are merged to the better-priced one
  while their game is still to come.) It is graded at that line and price whatever the line
  does later.
- A price is acted on only while it is under 90 minutes old and was
  fetched after the board it is compared with was built. An old price
  beside a projection rebuilt after injury news reads as a gap that is
  not there. The page stops showing a price at 12 hours.
- A player the board hides as ruled out (Out, Doubtful, injured
  reserve) is never priced or logged.
- At a whole-number line the model's own rule decides (N+ is the over
  of N − 0.5): the over is N+1 or more, the push is the band that
  rounds to N, and the gap compares the site's chance given no push
  with the book's, since the book's two chances sum to one.
- The close is this site's own last look at the same book before
  kickoff: its line and both prices, kept on the pick. Each settled
  pick also keeps how many minutes before the start that look was
  (`closeLead`), and the record prints the median, because a look from
  hours out is an early price and not the closing one. The closing
  figures are printed twice: over every close, and over only those
  read within 30 minutes of the start (`props.js NEAR_CLOSE`), which
  are the ones to trust.
- The record also splits by price: picks on the side the book makes
  the underdog (under 50% with its cut out) against picks on its
  favourite side. A ten-point gap on a price the book has at 37% is
  where the market most often knows something the model does not; on
  the NBA's first night 26 of 82 unders were such plus-money unders. At the same line, closing-line value is the picked side's
  closing no-vig chance minus the pick's; when the line moved it is the
  points moved toward the pick (an over gains when the line rises).
- Money: a win returns the decimal price minus one, a loss −1, a push 0
  (a whole-number line the stat lands on), a void 0 and counted
  nowhere. **Void in version 1 is "no line for the player in ESPN's box
  score".** Books draw that line in different places (dressed, took the
  field, played a snap) and DraftKings' and FanDuel's house rules have
  not been checked against it. **This rule leans the record toward
  overs:** a player who dressed and recorded nothing is voided here,
  where a book settles him at zero, so a lost over and a won under both
  vanish. Nothing on file says who was inactive on the day; until
  something does, read an over-heavy market's return as flattered. A
  final game whose box score is missing a side settles nothing until it
  fills in.
- An anytime touchdown usually has a Yes price and no No, so there is
  no opposite side to take the book's cut out with. It is priced against
  an **estimated cut**: the raw implied chance over one plus the cut.
  The cut is the book's own median over its two-sided touchdown prices
  when it posts ten or more (`props.js cutsOf`), and otherwise an
  assumed 10% (`ONE_SIDED_CUT`). **The 10% is an assumption, not a
  measurement**: the first live file had no two-sided touchdown price
  at either book, and its two-sided yardage markets held 4 to 7%. The
  record's touchdown row is what should set it. A touchdown is rushing
  or receiving, as the board counts it; a passing touchdown is not one,
  and neither is a return touchdown, which a book does pay.
- Every pick carries two tags so the record can say where its losses
  come from: the size of the gap (5 to 10, 10 to 20, over 20), and the
  player's role when it was made, his recent share of the work against
  his season's (NFL: snap share over his last three games against the
  season; NBA: the recent-weighted minutes the projection runs on
  against his minutes a game). A role "moved" at under three quarters
  or over four thirds of the season's. The record page prints the
  return by gap size and by role. The cut for a role is a line somebody
  chose for sorting the record, not a model term.

**What the page warns about.** A gap under 5 points is greyed: prices
and the model both move by that much. Rushing-yard and passing-yard
gaps carry a warning, because the live record has those overs off by
6.7 and 5.7 points (`props.js BIASED`, read off `record.html` on
2026-11-24), more than the gap it takes to log a pick. The bias is
flagged, not applied; folding it into the chance is the next step and
needs the rule above. A last-ten count is printed with its n and called
context: 7 of 10 fits a true rate anywhere from 40% to 89%.

**What is not kept, and why.** The repository is public and PropLine's
terms (§2, read 2026-11-24) prohibit publishing "aggregated odds dumps"
or "historical line-movement snapshots" while allowing individual
values inside a product. So `nfl-props.js` holds only the offers the
board shows today for games not yet kicked off, no raw response is
stored, and the record keeps a price only for a pick it logged. The
plan this was built from asked for every fetched line to be stored for
later replays; that was not done. Whether today's offers file is itself
within the terms is the account holder's call to make before adding the
key.

**The first live run (2026-11-24, NFL week 12).** 7 of 16 games had
props posted: 777 offers for 149 players, and 314 picks, 40% of
everything offered. A real edge shows up in a few percent of lines, so
that number says the model is off, not that the books are. The largest
gaps were all roles the model had not caught up with (a back projected
for 44 rushing yards against a line of 5.5 after his snaps fell from
42% to 12%). Nothing was capped: the tags above are there so a cap can
be set from what the record shows.

**The NBA (2026-11-24).** The same module with the NBA's five markets
(`props-leagues.mjs`: points, rebounds, assists, threes,
points + rebounds + assists). `--league nba` on either script;
`nba-props.js`, `nba-props-record/` (a file a night) and
`nba-props-record.js`. The fetch runs inside `refresh-nba.yml`, after
the board is built, because that board is rebuilt every hour and a pick
is only logged from prices fetched after the board they are compared
with. PropLine's NBA player ids are the league's own and not ESPN's, so
the join is by name within the game's two teams. The NBA role tag's
"season" figure is his minutes a game over every season on file, not
this season alone, so a player whose minutes changed between seasons
reads as moved.

**Not built:** prices on the board's top plays and parlay
legs (they sit at projection lines and milestones, which need the
alternate markets); more books; a historical backfill (every
provider keeps history on a paid tier). **Not verified:** any live
response. The parser is tested against PropLine's documented shapes and
its published NFL sample, and against The Odds API's documented shape.
The first real run is the check: compare 20 of its lines against the
books' own sites.

### The NBA's unders, measured at the books' lines: a pull toward the line, and NBA to the test group

**2026-12-23.** A month on, 82% of NBA picks were still unders (2,066 of
2,529 settled at a 10-point gap). The 2026-11-24 study above replayed the
model at its own lines, where it is calibrated, and could not see the
books' lines. This one can: every NBA prop the books offered on 27 slates
(2026-11-24 to 12-22, 8,843 props, not only the logged ones), the board
and prices on file at the time (git history of `nba-data.js` and
`nba-props.js`), graded off `nba-history.json`.

- **At the books' lines the model is low on overs:** 46.3% said, 48.7%
  hit, the books 49.7%. The projections match the replay's (0.99 of it),
  so this is not a pipeline fault.
- **Where it disagrees most, the book is right.** Projection under 90%
  of the line: the model said 32%, 47.2% went over, the book said 45.7%.
  The line carries what the box scores do not (minutes, roles, returns,
  news), and those disagreements come out as unders.
- **The books beat the model on all seven props** (Brier 0.2474 to
  0.2547), and a 10-point gap was not an edge: unders hit 52.8% where
  the model said 63.8%, overs 48.8% where it said 63.6%.

**Shipped, under the rule below:** the chance at a book's line is read
at `marketLift × line^(1−marketPull) × projection^marketPull`, 0.5 and
1.02 (`nba.js`, `props.js siteChance`; the projection shown is the
model's own). Fit to 12-09, validated from 12-10: Brier 0.2530 to 0.2502
and 0.2558 to 0.2518, paired Δ/SE −6.0 on validation, no band worse by
3pp. A pull of 0.4 with lift 1.04 removed the lean entirely and fitted
better, and failed a band (60-70%, 26pp off on 28 rows); not shipped.

**And NBA props are the test group from 2026-12-23T19:00Z**
(`nba.js TEST_ONLY_SINCE`, `props.js tierOf`): even pulled, the books
beat the model on every prop (validation Δ/SE −5.8) and the gaps left
lost (41% hit where it said 57%). They are still logged and graded;
picks logged before the day stay picks. What would lift it: a record
that beats the books' prices, most likely from feeding the model what
the lines know (expected minutes, confirmed starters, returns).

### The NBA's unders: shrink, a deflator and a narrower pool, none shipped

**2026-11-24.** The first night of NBA book lines logged 82 unders in
93 picks. `experiment-nba-bias.mjs` asks whether the projection runs
high and whether shrinking or deflating it would change that: one walk
forward, every variant on the same 166,604 player-games, fit 2024-25,
validated on 2025-26 and 2026-27 to date.

**The projection does not run high.** Mean actual over mean projection
on the players the board would show, by thirds of projection size, on
validation: points 0.99 / 0.99 / 1.00, rebounds 0.99 / 0.99 / 0.98,
assists 1.00 / 0.99 / 1.00, threes 1.03 / 1.00 / 0.99, the sum 0.99 /
1.00 / 0.99. (A first reading said 93 to 98%. That was the mean of each
game's own ratio across the pool, which includes players below the
board's gates and counts a three-point projection as much as a thirty.
It was the wrong number to read a bias off.)

| variant | paired Brier Δ/SE, validation (pts, reb, ast, tpm, pra) | projection, high third | verdict |
|---|---|---|---|
| K 4 (shipped is 2; threes 4) | +5.7, +4.8, +4.2, 0.0, +6.5 | 1.00 to 1.02 | worse |
| K 8 | +8.7, +7.2, +7.2, +7.7, +9.6 | 1.02 to 1.04 | worse |
| K 16 | +12.2, +10.2, +11.7, +10.0, +12.6 | 1.07 to 1.10 | worse, and now it runs LOW for the best players |
| pool share 0.10 (shipped 0.25) | +1.8, +3.1, −0.5, +0.6, −0.1 | unchanged | noise to worse, bands off by 3pp |
| deflator, actual = c + s × projection | 0.0, −1.0, +0.7, +2.1, −0.5 | unchanged | nothing to fix: s is 0.97 to 0.99 (threes 0.91) |

None clears the rule; nothing ships. More shrink is worse on both
windows at every size, as the K table in `nba.js` already said. The
deflator's fitted line is all but the identity. The pool already
depends on the size of the projection (a quarter of it, nearest his);
a tenth is no better.

**Why the picks are unders anyway.** A stat that cannot go below zero
and sometimes doubles has its middle outcome under its average. A line
at the books' usual place (about 96% of the projection; 92% for threes)
went over 49.9% of the time for points on validation, 48.1% rebounds,
47.8% assists, 46.2% threes, 47.9% the sum. So the books' lines sit at
or a little above the middle, the model's chances scatter around 48%
and not 50%, and a bar of five points from 50% catches mostly the low
side. Tonight's unders do not cluster on high projections: 94% of the
picks in the lowest third of projections were unders, 91% in the
middle, 79% in the highest.

**Hit rate and return, held out, with the caveat that matters.** There
are no historical book lines here. The experiment places a stand-in
line at that fraction of the shipped projection, −110 both ways, and
takes a pick at five points from 50%:

| validation | picks (of 91,310 lines) | unders | hit rate | return on stake |
|---|---|---|---|---|
| shipped | 30,308 | 82% | 57.8% | +10.3% ± 1.1 |
| K 4 | 31,274 | 82% | 57.5% | +9.8% ± 1.0 |
| K 8 | 33,076 | 83% | 57.0% | +8.8% ± 1.0 |
| K 16 | 36,951 | 84% | 56.5% | +7.8% ± 1.0 |
| pool share 0.10 | 34,217 | 76% | 57.1% | +9.0% ± 1.0 |
| deflator | 30,520 | 83% | 57.7% | +10.1% ± 1.1 |

**Do not read +10% as an edge.** The stand-in line is a fixed fraction
of the model's own projection, so it can never know something about a
player that the model does not, and the model's pool has seen exactly
how outcomes fall around its projection at every size. Any line drawn
that way is beatable by construction. A real line is set on tonight's
rotation and news. The table says two honest things only: the model's
chances are right about its own distribution on games it had not seen,
and none of the three changes makes its picks better. On the one night
of real lines, 55% of offers cleared the bar against 33% of stand-in
lines; the difference is what the books knew and the model did not,
and those are the picks most likely to lose. The record is the test.

### Twenty-seven seasons: what two could not settle

**2026-09-30.** The box score is the record of what happened; nflverse
also carries how much of the offence ran through a player while it
happened, and that is what a projection wants. `enrich-nfl.mjs` reads
three more files (weekly stats for `target_share`, `air_yards_share` and
air yards; `snap_counts` for the offensive snap share; play-by-play for
carries and targets inside the 20 and carries inside the 5) and joins
all three id systems to ESPN's athlete id through nflverse's `players`
table (gsis, pfr and espn ids in one row). Joined on the first build:
weekly rows 13,133 of 13,134, snap rows 15,238 of 15,276, red-zone
touches 10,385 of 10,385 across 2024 to 2026. The board carries each
player's usage over the window and over his last three games
(`usage`, `usage3`: `snap`, `tsh`, `ays`, `rzc`, `rzt`, `glc`, with the
count of games each was known for); a player nflverse has no row for
carries no field, and a consumer treats that as unknown, never as
zero. The model's terms that read them (red-zone usage, recent-form
decay, game script) are wired and sit at zero until the replay clears
one on a window it was not fitted on; the section below carries each
table as it is measured.

### The rule for every model change

Stated once, here; the model's comments and the comparison tools point
at it. A term is fitted on 2023 to 2024 and validated on 2025 to 2026,
paired against the model without it row for row (`compare-td.mjs`: the
mean paired difference in squared error and its standard error). It
ships only if all three hold: **Brier improves on both windows**; **the
paired Δ/SE is at or below −2 on the validation window** (the fit
window may be inside the noise, since that is the window the value was
chosen on); **no calibration band moves worse by more than 3pp** on
either window, a band being a 10-point slice of predicted probability
with at least 15 rows in both runs; a band only one run reaches cannot
have moved and is printed beside the verdict instead. A comparison
that pairs less than 98% of its rows gets no verdict at all. For a
counting prop the two runs must grade the same
propositions: `--fixed-lines` takes the graded line and the eligibility
from a reference model (the plain season line, no recent-form weight,
no opponent) and the candidate supplies only the probability. Without
it a model whose expectation moves also moves the line it is graded on,
and a noisier expectation earns easier questions; the first A3 pass
was measured that way and re-measured under the flag (the table says
which).

**2026-09-30, A2: the touchdown model, three terms measured.** Each was
fitted on 2023 to 2024 and validated on 2025 to 2026 under the rule
above (touchdown rows have no line, so the pairing is exact as it is).

- **Recent-form decay, shipped at 0.97.** A game's weight in a
  player's line falls by 3% per game of age, the weights scaled to sum
  to his game count so the shrink toward workload is untouched. The
  replay holds the board's own window (this season and last) for every
  game it grades. Brier on the fit window 0.15459 → 0.15432 (Δ/SE −4.2,
  n 8,521); on the validation window 0.15720 → 0.15683 (Δ/SE −4.0,
  n 5,715). Stronger decay (0.95, 0.92, 0.90) scored better on Brier
  but moved a fit-window calibration band worse than 3pp, and 0.85 was
  noise, so 0.97 is the strongest clean value. A first pass measured
  0.95 as clean; its replay gave each game all four cached seasons
  (lines up to 54 deep against the board's 21) and let the decay shrink
  the evidence as well as reweight it. The review caught both; the
  table above is the corrected one.
- **Game script, dead.** Scaling expected touchdowns by the projected
  team total was worse at every power on the fit window (Δ/SE +2.1 at
  0.25 to +3.8 at 1) and worse or noise on validation. The constant
  stays at 0.
- **Red-zone usage, dead.** A five-term usage fit (carries, targets,
  carries inside the 20, targets inside the 20, carries inside the 5)
  was worse than the two-term fit on both windows whether fitted on box
  scores (Δ/SE +4.0 fit, +1.5 validation) or on what the model sees at
  prediction time (+4.5, +2.3). Red-zone touches to date carry nothing
  about the next game's touchdown beyond carries and targets. The
  constant stays at 0; the usage rows stay on the board for the chips
  that will read them.

**2026-10-01, A3: the counting props.** The same rule, per prop, with
the replay's counting-prop rows dumped beside the touchdown rows and
compared row for row (`node backtest-nfl.mjs --fixed-lines --set
<key>=<v> --dump`, then `node compare-stats.mjs base cand`, one line
per prop). Five props, four terms. Every number below is from the
fixed-line design; the first pass was graded on each model's own lines,
which the review showed favours the candidate (rows whose outcome
flipped with the line were silently dropped from the pairing, and a
noisier expectation earns easier questions), and it put a receiving
opponent term and a stronger rushing decay on the board that the
fixed-line replay takes off.

- **Recent-form decay, per prop.** A game's weight in a player's
  season line falls by a fixed share per game of age, weights scaled to
  sum to his game count so the shrink toward the prior is untouched
  (the touchdown model's rule, on a per-game stat log the record
  builder keeps for the replay and the fetcher distils into weighted
  totals for the board). It ships where it cleared both windows:
  **receiving yards at 0.88** (fit 0.22238 → 0.22024, Δ/SE −6.6;
  validation 0.21819 → 0.21545, Δ/SE −6.5; every value from 0.97 to
  0.85 cleared, the validation gain peaks at 0.88 and falls away on
  both sides; the candidate reaches a 70–80% band the base never did,
  4.8pp cold on 136 rows, inside that band's own noise), **rushing
  yards at 0.97** (fit 0.21889 → 0.21723, Δ/SE −10.4; validation
  0.22022 → 0.21889, Δ/SE −5.5; stronger values gain more on Brier
  but move the 70–80% validation band worse by 3.1 to 3.8pp, so 0.97
  is the one clean value), **rush + rec yards at 0.90** (fit 0.21701 → 0.21442, Δ/SE −10.1;
  validation 0.21409 → 0.21142, Δ/SE −8.3; every value from 0.95 to
  0.85 cleared, the validation gain plateaus at 0.90 and 0.88 and falls
  at 0.85, and 0.90 has the cleaner fit window).
  Receptions and passing yards were noise on validation at every value
  on the first pass and were not re-measured; both keep equal weights.
- **The opponent for receiving yards, dead.** On the model's own lines
  it looked like a narrow pass (validation Δ/SE −2.4); on fixed lines
  it is noise on both windows (fit +0.4, validation −1.7). It stays
  off, as the two-season replay said. Receptions at half strength is
  noise on both windows and rush + rec is worse on the fit window;
  both stay off.
- **A levelled pool for passing yards, dead.** The 300+ rung runs about
  5pp hot and the 150+ rung 5pp cold on both windows (the pool is too
  wide), but reading the over off the share of the pool nearest the
  passer's level (0.33, 0.5, 0.67 of it) was worse or noise on the fit
  window and the one value that won on validation (0.67, Δ/SE −3.1)
  moved a band 8.8pp. The pool stays flat; the defect stays recorded.
- **All three shipped terms together**, replayed as the board now runs
  (fixed lines, every row paired, no row dropped): receiving yards fit
  0.22238 → 0.22024 (Δ/SE −6.6) and validation 0.21819 → 0.21545
  (−6.5); rushing yards 0.21889 → 0.21723 (−10.4) and 0.22022 →
  0.21889 (−5.5); rush + rec 0.21701 → 0.21442 (−10.1) and 0.21409 →
  0.21142 (−8.3); passing yards and receptions byte-identical to the
  base; the touchdown rows untouched (validation Brier 0.1568). The
  worst move of a band both runs have is +2.9pp (rushing yards, the
  70–80% validation band).
- Not measured this pass: share-based opportunity and an air-yards
  prior. The decay carries the recent-form signal the share term was
  meant to; the air-yards prior waits for a window in which receiving
  yards is not already moving.
- A reader should know two things about the design. The decay also
  reshapes the ratio pool, since the pool divides by the weighted
  expectation; the band checks held, so it held empirically. And the
  fixed-line comparison grades a reference line, not the line the
  board offers; the board's own-line calibration is the live record's
  question.

The data file records the terms each build ran with (`model`), and the
tracker stamps it on each row it records, so the record can be read by
era: rows recorded before 2026-09-30 were scored with equal weights,
and counting-prop rows before 2026-10-01 with equal weights.
The row's pill still shows his season rate, the plain count; the
weighted figure behind the probability is in the panel's workload
cell, labelled as weighted.

**2026-09-08.** nflverse-data (github.com/nflverse/nflverse-data, CC-BY-4.0,
plain CSV, no key) holds every NFL game since 1999 with its closing spread,
total, moneylines and weather, plus weekly injury reports and depth charts
since 2009. `nflverse.mjs` reads it into the model's own game shape (the one
trap: nflverse's spread is positive when the home side is favoured, ours is
negative, and `nflverse.test.mjs` pins the sign against a game both sources
hold). `experiment-nflverse.mjs` asks three questions of 6,895 games.

**1. The model against the close, by era.** Slope of the outcome against the
line on the model's disagreement with it; 1 means the edge is real, 0 means
the line knew.

| era | spread slope | total slope |
|---|---|---|
| 1999–2004 | 0.05 | 0.12 |
| 2005–2010 | 0.04 | 0.17 |
| 2011–2016 | 0.05 | 0.06 |
| 2017–2021 | 0.07 | −0.17 |
| 2022–2025 | −0.15 | 0.03 |
| **all** | **0.02** | **0.04** |

The spread answer is what two seasons said, now with the weight of 27. The
total answer is not: two seasons said 0.33 and that was a window. The NFL
board's `totalShrink` moved from 0.31 to **0.04** on this, so its total picks
now print within a point or two of 50%, which is what they are worth.

**2. The line itself, by era.** Twenty buckets over five eras of ~1,300 games
each. Home teams cover 49.0%, underdogs 51.1%, overs hit 49.5%; nothing by
spread size or total size holds up across eras. One bucket does:

| under when the wind is 15 mph or more | 1999–04 | 2005–10 | 2011–16 | 2017–21 | 2022–25 | all |
|---|---|---|---|---|---|---|
| under rate | 58.9% (185) | 54.5% (154) | 54.1% (133) | 57.1% (112) | 55.2% (58) | **56.2%** (642) |

Above 54% in every era for 27 years, and the reason is physics rather than
a bucket: points minus the closing total run +1.3 in calm games and −1.4 at
15–20 mph. The market under-adjusts totals for wind, and has for as long as
there are records. It is about 25 games a season. This is the first thing in
the whole football project that looks like a bettable bias, and it needs a
wind forecast to act on, which the board does not yet have.

**4. The touchdown model, by era.** nflverse's weekly player stats carry
carries, targets and touchdowns per player per game since 2000, so the
anytime-touchdown model's constants were re-measured on 109,099 regular
player-games and the model walked forward with the constants it ships:

| era | TD per carry | TD per target | league rate | predicted | actual | bias | top decile pred / actual |
|---|---|---|---|---|---|---|---|
| 1999–2004 | 0.030 | 0.039 | 0.244 | 17.9% | 17.6% | +0.4pp | 43.5 / 43.2 |
| 2005–2010 | 0.032 | 0.043 | 0.256 | 17.3% | 18.1% | −0.8pp | 41.9 / 42.4 |
| 2011–2016 | 0.026 | 0.045 | 0.244 | 19.4% | 18.9% | +0.5pp | 42.5 / 41.5 |
| 2017–2021 | 0.031 | 0.047 | 0.257 | 19.8% | 19.7% | +0.1pp | 42.5 / 42.9 |
| 2022–2025 | 0.032 | 0.046 | 0.245 | 19.4% | 18.7% | +0.7pp | 43.2 / 43.2 |
| shipped (2024–25) | 0.0335 | 0.0473 | 0.251 | | | | |

Calibrated within a point in every era, top decile included, on 132,627
predictions. The constants two seasons produced sit within a few percent of
the 25-season values. Nothing changes; this is the confirmation the
touchdown board did not have.

**3. The starting quarterback.** Last week's depth chart names the starter;
this week's report says whether he was Out. His team covers **46.4%** of the
time (n=278) and its opponent 53.3% (n=345); the margin against the line runs
−1.1 ± 0.8 points. The market under-reacts by about a point, which is 1.4
standard errors from nothing and short of break-even. Since 2011 the opponent
has covered 53–56% in each era. Worth watching, not betting.

**2026-10-01, A4: wind, measured and not shipped.** The 27-season
finding above (the under at 15+ mph hits 56%) is a fact about the line.
The model's question is different: walked forward the way the board
builds it, does taking `windK` points per mph over `windFloor` off the
projected total of an outdoor game make the total pick better on a
window it was not fitted on? `experiment-wind.mjs` asks it under the
rule, fit 1999–2021 and validated 2022–2025, on the 4,924 outdoor games
with a wind reading (4,846 once the 78 pushes against the total are
dropped, since a push grades neither side), paired on the game against
`windK` 0. The raw
effect is real: against the model's projection, points run −2.9 ± 0.7
at 15–20 mph and −0.9 ± 0.4 at 10–15, +0.5 ± 0.5 in calm air. The term
built on it is not.

| windK | floor | fit 99–21 Δ/SE (n=4,257) | val 22–25 Δ/SE (n=589) |
|---|---|---|---|
| 0.2 | 15 mph | −3.36 | +0.74 |
| 0.5 | 15 mph | −3.37 | +0.67 |
| 1.0 | 15 mph | −3.22 | +0.49 |
| 0.2 | 10 mph | −3.91 | −0.58 |
| 0.5 | 10 mph | −3.82 | −0.69 |
| 1.0 | 10 mph | −3.58 | −0.93 |

Every value clears the fit window by three standard errors and none
comes near the validation bar of −2: the 15 mph floor is worse on
2022–25 at every strength, the 10 mph floor is noise. The Brier deltas
are in the fifth decimal, on a total pick that `totalShrink` already
holds at a point or two from 50%. `windK` stays at 0 in `nfl.js`, with
the hook left in `projectGame` so the next measurement needs no code.

What did ship is the reading. `fetch-stadiums.mjs` writes
`stadiums.json`: every venue ESPN names for the league (30 home
grounds, two of them shared, and the season's 8 neutral sites), its
city geocoded once through Open-Meteo's keyless geocoder, matched on
the venue's country (the first run put Stade de France on Réunion;
the test now holds every point inside its country's box), and ESPN's
roof flag. At build time `fetch-weather.mjs` asks Open-Meteo's forecast for
the wind and temperature at the kickoff hour of every open outdoor
game and writes `wind`, `temp` and `indoor` on the game; the drawer's
subtitle prints them beside the venue and the kickoff, labelled a
forecast, since the build is up to a day old. A venue with a roof is
marked "roof" and not asked for; the flag does not say whether a
retractable one was open, so the panel does not either. A venue not on
file, a forecast that fails or stalls, or one that does not reach the
hour leaves the game without a reading, never with a wrong one. The projection reads `wind` through the hook, and at 0 it
moves nothing.

**2026-10-01, A4: the vacated share, four of five ship.** When a
teammate is ruled out, where does his work go? The term says: to the
players still in, in proportion to theirs. For a team's group (every
player with a record who appeared in one of the team's last three
games; a name on the report who did not is long gone, and the
survivors' rates already carry his absence) each member's per-game
rate is his targets, or carries, over his games; V is the rate of
those ruled out, S of those still in, and every remaining player's
volume scales by `1 + strength × V/S`, capped at 1.6, on the workload
behind the touchdown rate and on a counting prop's projection, never
its gate. A passer is in no group and takes no share. One arithmetic
(`vacatedShares` in `nfl.js`), read by the fetcher from ESPN's report
and by the replay from nflverse's weekly reports, filed before
kickoff; 4,026 of the 4,028 players those reports ruled out joined to
an ESPN id. Fitted on 2023–24 and validated on 2025–26, fixed lines,
the pool the board ships (no term in it), strengths 0.25, 0.5, 0.75
and 1, a constant per prop as the decays are. The table is printed by
the comparison tools from the dumps, and the last column is the rule
as written: Brier improves on both windows, validation Δ/SE at or
below −2, no band both runs have moves worse than 3pp on either.

| prop | strength | fit Brier | fit Δ/SE | fit band | val Brier | val Δ/SE | val band | rule |
| td | 0.25 | 0.15432 → 0.15425 | -3.33 | +0.27pp | 0.15683 → 0.15678 | -2.48 | +0.37pp | clears |
| td | 0.5 | 0.15432 → 0.15421 | -3.13 | +0.23pp | 0.15683 → 0.15675 | -2.58 | +0.48pp | clears |
| td | 0.75 | 0.15432 → 0.15419 | -2.79 | +0.56pp | 0.15683 → 0.15672 | -2.50 | +0.55pp | clears |
| td | 1 | 0.15432 → 0.15419 | -2.47 | +0.18pp | 0.15683 → 0.15670 | -2.41 | +0.38pp | clears |
| recyds | 0.25 | 0.22024 → 0.21966 | -5.86 | +0.10pp | 0.21545 → 0.21476 | -6.72 | +1.27pp | clears |
| recyds | 0.5 | 0.22024 → 0.21948 | -4.19 | +1.57pp | 0.21545 → 0.21444 | -5.13 | +1.21pp | clears |
| recyds | 0.75 | 0.22024 → 0.21960 | -2.54 | +2.10pp | 0.21545 → 0.21442 | -3.60 | +0.00pp | clears |
| recyds | 1 | 0.22024 → 0.21995 | -0.92 | +0.86pp | 0.21545 → 0.21462 | -2.27 | +0.00pp | clears |
| rushyds | 0.25 | 0.21723 → 0.21580 | -4.80 | +1.41pp | 0.21889 → 0.21866 | -1.03 | +0.35pp | validation inside the noise |
| rushyds | 0.5 | 0.21723 → 0.21624 | -2.18 | +1.43pp | 0.21889 → 0.21894 | +0.13 | +0.93pp | Brier worse on a window |
| rushyds | 0.75 | 0.21723 → 0.21709 | -0.27 | +2.17pp | 0.21889 → 0.21931 | +0.92 | +1.01pp | Brier worse on a window |
| rushyds | 1 | 0.21723 → 0.21764 | +0.69 | +2.53pp | 0.21889 → 0.21959 | +1.42 | +1.13pp | Brier worse on a window |
| recs | 0.25 | 0.20605 → 0.20529 | -8.21 | +1.79pp | 0.19850 → 0.19799 | -4.81 | +1.34pp | clears |
| recs | 0.5 | 0.20605 → 0.20495 | -6.51 | +1.29pp | 0.19850 → 0.19783 | -3.34 | +1.62pp | clears |
| recs | 0.75 | 0.20605 → 0.20490 | -4.81 | +1.53pp | 0.19850 → 0.19795 | -1.91 | +2.29pp | validation inside the noise |
| recs | 1 | 0.20605 → 0.20508 | -3.21 | +1.55pp | 0.19850 → 0.19834 | -0.44 | +2.62pp | validation inside the noise |
| rushrec | 0.25 | 0.21442 → 0.21332 | -8.68 | +4.10pp | 0.21142 → 0.21063 | -6.93 | +0.00pp | a band moved past 3pp |
| rushrec | 0.5 | 0.21442 → 0.21312 | -6.00 | +4.55pp | 0.21142 → 0.21034 | -5.25 | +0.00pp | a band moved past 3pp |
| rushrec | 0.75 | 0.21442 → 0.21336 | -3.75 | +1.93pp | 0.21142 → 0.21034 | -3.82 | +0.00pp | clears |
| rushrec | 1 | 0.21442 → 0.21389 | -1.58 | +2.38pp | 0.21142 → 0.21058 | -2.44 | +0.93pp | clears |

Shipped, each the largest validation gain among the values clean on
both windows: touchdowns **0.75** (the gain is still rising at 1, but
1 is the sweep's edge and an edge is not a peak), receiving yards
**0.5** (a plateau with 0.75, and the cleaner fit window), receptions
**0.5**, rush + rec **0.75** (0.25 and 0.5 move the smallest fit-window
band past 3pp; 0.75 clears). Rushing yards is dead: worse on
validation at every strength. The first pass of this sweep said the
opposite on three props (rushing at 0.25, receptions and rush + rec
off) and the review found why: the group readmitted names on injured
reserve since last season, whose stale rate the survivors' rates
already carried; a quarterback could inherit a back's carries; and the
replay's pool carried the term while the board's cannot. Each was a
real defect, and the corrected term is stronger on every prop that
ships and dead on the one that does not.

What the card says: a why sentence naming who vacated and the factor
("K. Allen out +18%: his share of the targets goes to those still
in"), and an arithmetic cell, only on a row the strength moved;
nothing on a prop whose strength is 0. The row carries `vac` ({r, c,
o}: the two ratios and the names) only where the fetcher computed one;
a player ruled out carries none and is not shown. The era stamp names
the five strengths, so rows recorded before 2026-10-01 read as 0.

### Suggested parlays, and what the replay said about one game

The football boards build a slip on request: 3, 4 or 5 legs from the whole
slate, one per game, or from one game, drawn from whichever kinds of leg you
leave switched on: anytime touchdown, the counting props at the line setting
in force, and the model's side on the spread and the total. Baseball refused
same-game slips because nobody had measured the correlation. Football could
measure it, so `node backtest-nfl.mjs --parlay` replays every leg the boards
offer over two seasons (`--parlay td` for touchdowns alone) and reports
actual over predicted by what the legs share. Random slips test the
arithmetic; the top slips are what the board would offer. NFL, random:

```
                       2 legs   3 legs   4 legs   5 legs
other games             1.06     1.13     1.15     1.31
one game, no shared team 1.01    1.08
one game, some share    --       1.04     1.01     1.03    seasons 1.24 / 0.88
every leg one team      1.01     0.89     1.27     --      touchdowns only: 0.66-0.86
the same player         1.58     1.51     1.76     2.27    every season >= 1.30
```

Three things the table says. Slips across games cash at or above the product,
because the single legs in the 20-35% band run a little cold and it compounds.
A slip of touchdown legs all on **one team cashes well under the product**,
0.66-0.86, because a team's touchdowns are shared: one scoring makes the next
less likely. The baseball intuition, that a slugfest lifts everyone, does not
carry over; but add yards legs on that team and they rise together, so the
all-one-team class lands near 1 once every kind of leg is in. And **the same
player on several props cashes 1.3-2.4x the product**, in every season and at
every size, in both leagues: his touchdown, his yards and his catches are one
bet wearing three prices.

So the slip prints the product and, where the legs share an NFL team, the
adjusted number at **0.85**, the timid end of what was measured; where the
same player appears twice, at **1.3**, the smallest ratio measured. Nothing
else is lifted. College measured about 1 in every class but the same player.
The slip ranks by chance to cash, not by price, and says so; type the price
you are offered and it prints the edge. One more thing it says: the slate's
top picks cashed 0.55-0.72x the product on 32 replayed weeks, the top of the
board running hot as it did in baseball, so shade what it likes most.

A counting-prop leg counts only with 300 or more games in its pool, on the
replay and on the board: in the replay's first weeks the pool held a dozen
entries and 10 of 11 read as a 91% over, which is how the first measurement
went wrong.

Every suggested slip the board would offer, the slate at 3, 4 and 5 legs and
each game at 3, is recorded before kickoff by the tracker and settled like a
book would, so the number a parlay product sells is measured on the forward
record and not only multiplied. The first week's slips were touchdowns only
and are tagged so; the all-kinds slips are a second row, not a revision.

### Rosters: where a player is, not where he was

A player's team used to be the team of his last box score. That is right
in week 10 and wrong in week 1, when the last box score is last season's and
a third of the league has moved. Every board build now fetches every team's
roster from ESPN (32 requests) and
puts each player where the roster says, dropping anyone on no roster at all
(retired, released, unsigned, graduated). The first build moved 137 NFL
players and dropped 93 (the college board, then alive, moved 344 and dropped 2,824). A partial roster
fetch moves nobody, because dropping a whole team by accident is worse than
a stale board. The panel says when a player moved and that his numbers are
from the old team, since a new offence can change his role. Nothing in the
model uses the roster: the record still says what he did, where.

### Injuries: where they help, and where they were always priced

**2026-09-06.** The NFL board reads ESPN's injury report when it is built
(`football-leagues.mjs`, `injuriesUrl`; one request, every player on every
roster with a dated status). What it does with it follows what a book does:

- **Out, injured reserve, doubtful, suspended: not shown, not recorded.** A
  book voids the prop, so a row for him is a row nobody can bet and a record
  entry that can only be scratched. On the week-1 board that removed 18
  players, Isiah Pacheco and James Conner among them.
- **Questionable: shown, flagged `Q`, recorded.** Measured over 120 games of
  2025, 59% of skill players listed Questionable at game time played. A bet
  on one who does not is void, not lost.
- **The game view lists each side's hurt skill players**, with the note that
  the line already reflects them. Injury news is what moves a line, within
  minutes; a daily board cannot get ahead of it, and no history of injury
  reports exists to backtest the claim that it could.

One rule, `availability` in `nfl.js`, decides all three, so the page and the
tracker cannot disagree about who is playing. The athlete id is not a field on
an injury entry; it is in the player-card link, which is the only place ESPN
puts it, and an entry with no link is dropped rather than matched by name.

**The report is not complete, so the roster is read too (2026-09-24).** A
suspension is not an injury: Josh Jacobs, suspended, was on no injury
report and the board offered him, and the suggested parlay took him, the
night of a game he could not play. The roster (`parseRoster`, `listed`)
carries each athlete's own injury entry -- his was status "News",
injuries `[{status: "Out"}]` -- and the group he sits in (`suspended`,
`injuredReserveOrOut`). `notActive` in `fetch-football.mjs` merges the two:
the report's dated, detailed entry wins, and the roster fills in anyone it
missed. An entry that says Active is a return, not a listing, and a dated
listing the player has played through is stale and ignored, so an entry
ESPN never cleared cannot void him on every board after his return. On the
week-3 board 76 of 403 players carry a status and 42 are ruled out; a
check against the box scores found no roster entry a board player had
played through.

### One quarterback throws for a team

**2026-09-24.** Every passer with 40 attempts on file got a passing-yards
line: last season's starter, the backup who filled in for six games, the
veteran just signed. The Falcons had three. The one-game slip, which takes
the best legs one per player, paired them with each other -- two
quarterbacks on one team over their passing yards, a parlay that cannot
cash. A book posts passing yards for the starter alone.

The starter is read off the box scores, since nobody publishes a depth
chart worth trusting. `backupPassers` in `fetch-football.mjs` takes each
team's quarterbacks by roster position -- a punter with a trick-play
attempt is not in the race -- and `startingPasser` in `nfl.js` names the
one not ruled out with the most attempts over the team's last three games
this season, then the most on file. The record decides in week 1, when
nobody has thrown this season: the last game on file is then a week-18
finale, and in 15 of 32 finales of 2025 the top passer was not the
starter. Every other quarterback is marked `backupQB` in the data and
`statEligible` gives him no passing line; his touchdown and rushing props
gate on touches as before. The board and the tracker share the gate, so
the slip cannot see a leg the board does not show. Twenty-eight
quarterbacks lost a line on the week-3 board and every team has at most
one. What this does not know: a starter benched or hurt after the daily
build, and a newly signed quarterback starting his first game. The box
scores are wrong for one week in both cases; they were wrong every week
before. A starter listed Doubtful reads as out, the same as everywhere
else on the board, so his backup carries the line; if he plays, the
backup's line voids.

### Line movement: real information, already spent by the time you can bet it

ESPN keeps the opening line on every game, finished or not, so the move from
open to close was measured over two seasons rather than waited for
(`experiment-lines.mjs`, "line movement"; `node fetch-<league>.mjs --lines`
backfills the open into a cache built without it).

| the side the line moved toward, by | NFL covers at close | NFL at open | college at close | college at open |
|---|---|---|---|---|
| 0.5–1 point | 40.0% | 44.4% | 52.0% | 53.0% |
| 1–2 points | 46.5% | 51.6% | 49.9% | 52.6% |
| 2–3 points | 55.6% | 59.7% | 48.8% | 53.8% |
| 3 or more | 50.0% | 60.5% | 50.8% | 60.0% |

The move is genuine information: when a line moved three points, the side it
moved toward covered **60%** of the time in both leagues *at the opening
number*. At the closing number the same side covers about half. The market
absorbs its own move completely; on totals it slightly over-corrects (the side
a total moved toward hit 47.1% in the NFL and 48.2% in college at the close).
Following a move at today's line is worth nothing.

What would be worth something is being on the side *before* it moves, and that
needs a prediction of the move. The model does not have one: when its pick
disagreed with the opening line by a point or more, the line then moved the
model's way 50.2% (NFL) and 50.1% (college) of the times it moved, and the
pick covered at the open 46.6% and 50.4%. Sharp money knows something the box
score does not.

So movement ships as visibility, not as a signal: the board prints where each
line opened and where it is, every recorded pick carries the opening line, and
the record will show whether the market moves toward or away from the picks
over a season the model never saw.

### The yards replay depends on a choice nobody fitted

The yardage model reads its shape off a pool of real actual/expected ratios.
Which games go into that pool is a choice, and replaying two NFL seasons with
three definitions moved the calibration bias from **−1.2pp** (the board's own:
three games and an expectation of at least 5) through **+1.0pp** (add a target
floor) to **+4.2pp** (exactly the rows the board shows). The strictest sounds
right and calibrates worst, because early-season expectations are shrunk toward
the prior and a good receiver's early ratios all come out high. None of the
three is fitted to anything. The backtest replays what the board ships, and the
forward record decides.

### Three more counting props, and the one where the pool choice was forced

2026-09-08. Rushing yards, passing yards and receptions are the receiving-yards
model with their own numbers: a season total, an opportunity count that says
whether the player is in that business (carries, pass attempts, targets), a
replacement-level prior a little under the league's per-game mean, a gate, and
a pool of real actual/expected ratios the over probability is read off. `STATS`
in `nfl.js` is the table; `statEligible` is the one gate the page and the
tracker share, and `yardsEligible` is now its receiving-yards row. The board
grew three views, the tracker three props, and the fetcher three pools, none
of them with code of their own.

Each pool started as receiving's definition: three games and an expectation of
at least a quarter of the floor. Passing and receptions calibrate on that
(above). **Rushing ran 6.8 points cold**, and the reason is who sits under
20 expected rushing yards: not small backs, but quarterbacks' scrambles and
receivers' end-arounds, a different population whose ratios are mostly noise
around a small number. Raising the pool floor walks the bias through zero —

```
rushPoolFloor      5       10       15       20       30
NFL bias        −6.8    −6.1     −2.7     +1.2     +6.6
college bias    −8.6                        +0.9
```

— and the floor that ships is **20, the board's own**: the rushing pool is the
population the board would offer a line on, which is a rule rather than a
fitted value, and the best Brier in the scan. The same rule tried on passing
and receptions made both worse (+3.5pp and +3.6pp), so it stays a fact about
rushing. Both seasons agree within a point at 20 in both leagues.

Passing yards is the prop to hold most loosely. Its bias is a point, but the
bands run 4 points hot below 50% and 4 cold above 80%, which is a number that
is too timid at both ends, and the two seasons sit 4 points apart. Receptions'
seasons sit 6 apart with the aggregate near zero. Neither is corrected here:
the pool definition is the lever and the receiving-yards note above says what
happens when it is fitted to the replay. The forward record decides.

### The opponent's defence, and how much of it the projection takes

2026-09-08. A projection that ignores who the player is facing is missing
something the touchdown model already has, so the four counting props now
carry it the same way: for each stat, what each defence has allowed per game
against the league's per-team-game figure, regressed toward 1 by six games of
league average (`allow` on every team in `teamFactors`, built by `seasonLines`
beside the touchdown factors). It moves the projection, never the gate: a
player is on the board for his own season, and the opponent moves his line.
The strength is a constant per stat, `1 + shrink × (allow − 1)`, and the
replay set it, both leagues, both seasons, Brier at strength 0 / 0.5 / 1:

```
                  NFL                          college
rushing yards     0.2229 / 0.2220 / 0.2229     0.2326 / 0.2321 / 0.2325
passing yards     0.1619 / 0.1611 / 0.1621     0.1787 / 0.1779 / 0.1779
receiving yards   0.2224 / 0.2223 / 0.2224     0.2300 / 0.2300 / 0.2303
receptions        0.2047 / 0.2045 / 0.2047     0.2131 / 0.2135 / 0.2139
```

Rushing and passing improve at half strength in both leagues and give it
back at full, so they ship at **0.5**. Receiving yards and receptions move
nothing in the NFL and get worse in college, so the opponent stays out of
them (strength 0); the page shows the allowance on those rows and says it is
not applied. The effect is small everywhere — a thousandth of Brier — which
is what the game-line work found about the box score too: the pool of real
games already averages over defences, and a team's yards allowed is mostly
its schedule. Half strength is the timid end of what helped. The ratio pools
divide by the opponent-adjusted projection, so the shape is of what the
opponent does not explain, but a game joins a pool on the player's own
level — his unadjusted expectation against the floor — so who is in the
pool does not depend on who he happened to face (the scan above had
membership adjusted too; re-run on the shipped rule the 0.5 column reads
0.2321 and 0.1779 in college, the NFL unchanged). A player whose box-score
team code matches neither side of the schedule gets no opponent rather than
the home team, in every loop, through one `opponentIn`.

### Filters and sort, and the typed price that was removed

**2026-09-29, removed 2026-10-17.** For three weeks every football row
took the price the book was offering and showed an edge at it (edge.js's
expected value of the model's chance at that American price, keyed and
remembered through `watchlist.js`), the slip took a price and printed a
fair one, and the baseball board drew DraftKings prices from an ESPN
feed. The user found the prices wrong often enough to mislead, so all of
it went: no fair price anywhere, no price input, no edge, no Edge sort,
no odds feed, no closing-line value in the bet log. The board shows the
chance; what the book offers is yours to compare. Old bet logs that carry
price fields lose them on read.

**Filters and sort.** Team (every team on the board, a bye week included)
and position (from the roster, written into the data file as `pos`; only
the positions the board files under are buttons, so a safety with a
trick-play record is under All and is not navigation; an older file
without positions hides the strip) narrow the rows the same way the
search box does. Sort
by **projection** is the board's own order; by **boost** re-orders by projection over his own per-game rate -- for a
touchdown, expected touchdowns over his scoring rate; for a counting
prop, the projection over his season average -- two numbers the panel
already prints. Boost is a re-ordering and nothing else: it never
reaches a price or a parlay probability, and a player with no rate yet
(no touchdowns) sorts last.

### The player drawer: a row is a link

**2026-09-29, phase 2.** A row no longer expands in place; it opens a
drawer (a sheet on the right at desktop width, from the bottom on a
phone) with the player's id in the URL -- `nfl.html?player=<id>&prop=recyds`
-- so a row is a link you can send, the back button closes it, and so do
Escape, the scrim and the close button. Focus moves to the close button
on open and back to the row on close, and Tab stays inside it. A deep
link to a player under the twenty-row cut lifts the cut, one to a player
behind a filter clears the filter, one to a player under the eighty-row
cap pins his row, and one to nobody on the view closes quietly. Only a
gesture adds a history entry: the board's own tidying replaces the entry
it is on, so Back and Forward keep meaning what they did.

Three tabs. **Overview** is the row's reasoning, the same table as
before (its price box went on 2026-10-17). **Alternate lines** is the
ladder as buttons: every rung the book might offer, priced off the same
games as the row (`N.ladder`, nothing new), the rung nearest the row's
line pressed first; pressing one moves the headline (the chance)
and the threshold on the next tab. **Recent games** is a bar a game,
newest on the right, the dashed line the threshold, the bars that clear
it in the accent, and the count: "reached 60+ in 4 of the last 10". For
a touchdown the threshold is one and the count is games he scored in.

The game log is not on the page by accident: the history files are not
published (1.4 MB and 5.5 MB), so `fetch-football.mjs recentRows` writes
each player's last few lines into the data file as compact rows
`[YYMMDD, opp, recYds, recs, rushYds, passYds, tds]` (the year is in the
date because the log spans two seasons and a September comes round
again), touchdowns the ones he scored, the opponent by the model's own
`opponentIn`, capped by `league.recentGames` (ten for the NFL; the college
board ran five to stay under the 1 MB pre-commit ceiling); the fetcher refuses to write a file over it, so it fails before the hook
would. The page reads a row back
through `nfl.js recentLine`, so every stat gets the number the full box
line gives (`recentValues`), and a rung is cleared at N − 0.5
(`recentHits`), the way the ladder settles it. Nothing here is a
prediction: it is what he did, beside what the board says he will do.

### Stars, and the compare tray

**2026-09-29, phase 3.** A star beside every player row keeps him on a
watchlist in your browser (`bethouse.watch.v1`, per league; the star is
on the player, not on a prop -- you watch a man, then look at his props).
**Starred only**, in the control strip, narrows the board to them on any
view. The parlay suggester gains a third source, **Starred**: the same
candidates the slate builds, through the same gates (a counting prop
needs 300 games read, a rung is never a leg), narrowed to the starred
players, then one leg per game as the slate does; when the stars cannot
fill the legs the board says how many starred players had a leg on
offer and in how many games. The button is outside the row, because a
button inside a button is not a thing in HTML.

The drawer gains **Compare**: up to three players in a tray at the foot
of the page, each with the number the current view ranks by -- the
chance to score, or the projection with the over. The tray follows the view: switch
from touchdowns to receiving yards and the cards re-price; a player not
on the view says so. Three at a time, drop one to add another; the tray
lasts the visit and is not stored.

### Alternate lines: the ladder, and the flaw it exposed

2026-09-21. A book does not offer one line on a receiver; it offers 10+, 20+,
25+, 30+ … 150+ yards, each at its own price. The model's over probability
was always read off a pool of real actual/expected ratios, so a rung costs
nothing the projection line did not: `LADDERS` in `nfl.js` names the rungs
per stat, `ladder(stat, exp, pool)` prices them, and "N+" settles as the over
of N − 0.5 because yards and catches come in whole numbers. The board shows
the ladder in every counting-prop panel, the tracker records every rung the
board shows (`ladder`, rung → chance, on the projection-line row; a rung
settles off the row's own box-score `result`, and the rungs are summarised
apart from the projection lines), and `backtest-nfl.mjs --ladder` grades
every rung of every eligible player-game walk-forward. A fifth stat came with it: **rushing
+ receiving yards** (`rushrec`), the two totals summed, touches for
opportunity, its own prior (31 in the NFL, 29 in college, under the measured
means of 35.9 and 34.3 like the others) and its own pool.

**The ladder found what the projection line could not.** Priced off one pool
for every level, the rungs were fine on average and wrong by size: cut the
player-games into thirds by projection, and the smallest third ran 5–10
points too confident at the middle rungs while the largest third ran 7–12
points too timid, in every stat. A 20-yard projection misses more often and
doubles more often than a 90-yard one; dividing by the expectation does not
make those the same shape. The line at the projection sits where the two
shapes cross, which is why two seasons of calibrated replays never saw it
(`tasks/lessons.md`, "One pool for every level").

So the pool now carries each game's expectation beside its ratio, sorted
(`sortedPool`), and a player's over is read off the games whose expectation
was nearest his — a **share** of the pool, per stat, because a fixed count
(1,500 games) helped receiving and did nothing for rushing, whose pool is a
third the size. Whole pool / nearest fifth / third / half, both seasons, on
the projection line and on the ladder:

```
                      whole pool           nearest half
                      line     ladder      line     ladder     seasons
  receiving yards     0.2224   0.1308      0.2205   0.1290     both better, both tables
  rushing yards       0.2215   0.1298      0.2186   0.1279     both better, both tables
  rush + rec yards    0.2194   0.1208      0.2163   0.1190     both better, both tables
  passing yards       0.1610   0.1513      0.1598   0.1499     2024 worse, 2025 better
  receptions          0.2046   0.1193      0.2041   0.1188     2024 better, 2025 worse
```

The three yardage stats ship at **half** (`yardPoolShare`, `rushPoolShare`,
`rushrecPoolShare` = 0.5); passing and receptions, where the seasons
disagree, read the whole pool (share 0). At a half the by-thirds gaps are
inside 3 points for receiving and rushing. Passing's largest third still
prices 300+ about 7 points too high whatever the window: that is the
"too timid at both ends" already on record for the prop, now with a
direction. The main-line biases moved with the pool (receiving −0.8 → +1.7,
rushing +1.5 → +0.9); the table above is the shipped model.

**The rush + rec pool floor.** The pool began on rushing's rule, the
board's own floor, on the theory that the bottom of a rush + rec pool would
be scrambles and end-arounds again. It is not — the sum of two stats has no
population of pure noise at the bottom — and at 25 the prop ran 3.1 points
hot (seasons +1.6 / +4.1). The walk is monotone the other way:

```
rushrecPoolFloor     5       10       20       25       35
bias              +0.8     +0.9     +1.7     +3.1     +6.3
Brier           0.2155   0.2155   0.2157   0.2163   0.2200
```

So it takes receiving's rule, **a quarter of the floor** (6.25), which the
scan cannot tell from 5 or 10. Both seasons agree at every step. College
is the other way, as it was for passing: at the board's floor it reads
−0.1pp (Brier 0.2280, seasons +0.8 / −0.5) and at a quarter −1.6pp
(0.2282), so the college model kept 25.

**College inherits the shares** and they hold there too, both seasons:
receiving 0.2304 → 0.2288, rushing 0.2323 → 0.2297, rush + rec 0.2297 →
0.2280 (whole pool → nearest half), passing and receptions untouched.

Rungs whose chance sits outside 2%–98% (`ladderEdge`) are not shown and not
recorded: a 4,000-game pool resolves them, but a rung at −20000 is not a
line anyone is offered. The ladder is not parlay-eligible; the lifts were
measured on projection lines.

### What an offence does and what a defence allows

2026-09-21. The NFL game view carries a **Matchup** panel: each offence's
profile (plays a game, pass rate with the rate over expected, deep-throw
share, inside-run share, play action, motion), the defence it faces (EPA
allowed per play, per pass, per rush, blitz rate, pass rate faced), each
with its rank among 32, and "what works against this defence": the play
families — deep pass, short pass, inside run, outside run, play action, vs
blitz — sorted by the EPA the defence has allowed on them against the
league, with the offence's own share of each beside it, tagged soft/stout
when the defence is 0.05 EPA off the league and leans in/avoids when the
offence is 3 points of share off it.

It is built from nflverse play-by-play (every snap since 2024, gzipped
under `nflverse/`) and FTN charting (play action, RPOs, screens, motion,
pass rushers; 2022 on), by `tendencies.mjs`: `node tendencies.mjs` writes
`tendencies-data.js` for the page (what is true now) and
`tendencies-nfl.json` (the walk-forward table, one entry per week, what was
known before that week, gitignored at 4 MB). Each rate is regressed toward
the same team's last season by six games, weighted in plays per metric so a
deep-throw rate on four throws a game is not regressed like a pass rate on
sixty. A rate under twenty plays is null, not a number. A dropback is
`pass === 1` (sacks and scrambles included); run shares are of the runs
the charting can place.

**It is descriptive, and the panel's footer says so.** `experiment-
tendencies.mjs` replayed the counting props with each of ten play-by-play
candidates as a factor on the projection (the defence's yards per carry and
per dropback allowed, success rate allowed, explosive-pass rate allowed,
pass and run share faced, pace, the offence's own pace, the closing spread
as game script, the closing total), at strength 0, 0.5 and 1, walk-forward,
with the pools re-divided by the adjusted projection. The baseline
reproduces `backtest-nfl.mjs` to four decimals. Full strength is worse than
half strength in 105 of 105 pairs; the winners of a finer sweep sit at its
low edge. One candidate has an interior optimum: the opponent's **pass
success rate allowed**, at half strength, on receiving yards (Brier
−0.0004, both seasons) and receptions (−0.0005, both seasons) — the two
props that carry no opponent factor. That is a quarter of what the yards
allowed factor gave rushing and passing, and it would put a daily
play-by-play download under the board's numbers, so it is not in them;
re-run when 2026 is a whole season. Explosive-pass rate allowed at full
strength is the emphatic loser (+0.005 / +0.007 Brier): a defence that has
given up big plays is not one that will. The play-by-play sees the game
the box score cannot; on these props, the pool of real outcomes had
already priced most of what it sees.

---

## Points + rebounds and points + assists (2026-12-11)

Two more NBA props, on the board, the Tonight page, the record and My
bets like the other five: `pr` and `pa` in `nba.js` STATS, each the two
box-score fields added and priced as one number with its own pool. The
book's prices come from the markets `player_points_rebounds` and
`player_points_assists` (`props-leagues.mjs`), asked for in the same one
request a slate as the rest.

**How the constants were set.** Priors and floors are the parts' added.
The recent-form weight was swept for each under the rule (fixed lines,
fit 2024-25, validation 2025-26 and 2026-27 to 2026-12-09) and is 0.94
for both; the opponent (0.75) and teammate-out (0.25) terms were each
checked against the term off and clear on both windows for both props;
K = 2 against 4 is noise. The table is in `nba.js` beside the constants.
The pool terms (band, floor share, keep) are the other props' and were
not measured again for these two.

| prop | unseen player-games | skill against the base rate | bias | worst ten-point band |
|---|---|---|---|---|
| pts + reb | 21,939 | 29.8% | +1.4pp (says more than happens) | 3.9pp |
| pts + ast | 20,639 | 28.9% | +1.4pp | 2.4pp |

Every NBA prop runs warm on that window today (points +1.2pp, the
three-way sum +1.3pp), nearly all of it from the 2026-27 games (+3pp).

**No record yet.** The first picks on these two are logged from the next
prices read; nothing here says they beat a book.

**The pools are packed in `nba-data.js`.** Seven pools of 12,000 games
put the file past its 1 MB ceiling on a full night, so a pool's sorted
projections are stored as runs (`runs: [value, count, ...]`, `nba.js`
packPool) and laid out again on first read. The file was 480 KB on a
one-game night. A browser holding the older `nba.js` cannot read the new
file's pools; it shows projections without chances until it reloads.

## Tonight, the book's line, My bets (2026-12-10)

The owner's review of the site, twelve items, built in one pass. What a
reader sees changed more than what the model does: the only number that
moved is the bar for a pick.

| page | what it is now |
|---|---|
| `index.html` | **Tonight's picks.** One list of every prop the site logs, NFL and NBA, for games not yet started: the bet in a book's words, book and price, our chance against the book's, the gap. Sorted by gap. Log bet and Track on every row. |
| `nfl.html`, `nba.html` | A row sits **at the book's line** by default (Low, Projection and High are still there), sorted by gap, with who he plays and when, a game filter, and started games marked and last. The card leads with the book's line, price, our chance there and the gap, and has Log bet and Track. |
| `bets.html` | **My bets**: the bet log and the live tracker in one page. A bet keeps its side, line, price, book and stake, shows a live count (the NBA included) and what it made. |
| `record.html` | Money first: a short table a sport, week by week. The replay and calibration tables are under "How it's checked". |
| `teams.html` | One Teams page: a card a game (both cheat sheets, the matchup) or the two tables. `defence.html`, `offence.html` and `live.html` are redirect stubs. |
| `slate.html` | The old home: the slate cards, the glossary, the top plays and the research tabs. |

**The nav is one row and one copy.** Tonight, NFL, NBA, My bets, Record
and More (Parlays, Teams, Consistency, Slate; Baseball too while it is
out of season, by `nav.js`'s calendar). `nav.js` writes it into an empty
`<nav class="mnav">`; it was static markup on thirteen pages.

**The pick bar is 10 points** (`props.js PICK_GAP`). The live record set
it: 445 NFL picks at a gap of 5 to 10 returned −6.5%, 301 at 10 to 20
+1.8%, 102 over 20 +14.4%. A gap of 5 to 10 is still logged, as a test
group the headline leaves out (`tierOf`; `reportOf` reports it as
`test`). The record is re-read under the new bar, not restarted: every
pick already carried its gap. That makes the headline's +5.0% over 403
NFL picks a number chosen after seeing it; the test is the weeks from
here. The NBA's own table does not support the same cut (5 to 10: −2.0%
over 1,712; 10 to 20: +1.0% over 882; over 20: −0.7% over 111), and the
bar is applied there because the owner asked for one rule.

**One list, three readers.** `props.js bestQuote` picks the book for a
player and prop (of the books that clear 5 points, the one a unit expects
most from) and `slate()` lists them. The tracker logs from it, Tonight
shows it, and a board row and its card read the same quote, so the pick
on screen is the pick on the record.

**A bet at a book's line** (`bets.js`): a leg with `side`, `line`,
`price`, `book`; a bet with `stake`. `outcomeOf` settles it the way a
book does (over wins above the line, landing on a whole-number line is a
push, no line in the final box score is a void); `money` pays the price
on a win and costs the stake on a loss; a parlay pays the product of its
standing legs' prices. Settlement happens on `bets.html`, off ESPN's
final box score, while the page is open: nothing is stored anywhere but
the browser, which is why the page asks for an Export. A bet with no
stake or an unpriced leg counts in the win rate and in no money figure.

**Live NBA.** ESPN's cdn box score serves the NBA to a browser with
`access-control-allow-origin: *` (checked 2026-12-10), so `live.js` has
`basketballLine` and the NBA card offers Track. A track or a bet at a
line counts toward the line: an over is reached past it, an under is
lost the moment the count passes it.

**One chance a line on the card.** The card used to print "over 25.5
hits 45%" in its head and "25+ hits 50%" in the ladder: two lines that
read as one. Over 25.5 is 26 or more, so the book's line is now a rung
(`o25.5`, tagged book) read off the same games, the ladder says "N+
means N or more", and the projection band no longer repeats a chance the
book's band already gives.

**A team with no game this week is on no view** (week 14: DAL, ARI),
as `consistency.html` already had it. The tile counts the players who
have a game and says how old the board and the prices are.

**The game-day clock** (`clock.mjs`, `.github/workflows/clock.yml`).
GitHub does not keep the cron schedules on this repository: `props.yml`
asks for a run an hour on game days and got 30 runs in 14 days
(2026-11-27 to 12-10). So a pick's "close" was a price from two hours
out at the median, **no NFL close was ever read within 30 minutes of a
kickoff** (the NBA: 80 of 2,705), and the NFL board was a day old on a
Sunday. A workflow started by `workflow_dispatch` does start at once, so
one long job keeps time and dispatches the others: a prices read 6 to 25
minutes before every start (either league; `props.yml` takes a
`league`), the NFL board every two hours on a game day, the NBA's
hourly. It runs only while a game starts inside 14 hours, hands over to
a new run of itself after five and a quarter hours, and writes nothing.
To stop it, disable the workflow. **Not verified:** how reliably the
hourly cron starts a clock on a day none is running; read the Actions
tab after the first full weekend, and `record.html`'s closing line
sentence, which counts the closes read inside 30 minutes.

**The opener on a game line is this site's own.** ESPN's `open` is
undated and in 2026 is no longer the week's opener (a spread sat more
than 6 points from it in 17 of 163 games, against 5 of 536 in 2024-25),
which is where MIA +5.5 → +15.5, NE −4.5 → +4.5 and LV +5.5 → −3 came
from: the week's first build already had +16.5, +4.5 and −3. The board's
line now carries the first line this site's own build saw for the game,
with the time of that build, carried from one data file to the next
(`fetch-football.mjs firstSeen`); the history cache keeps the feed's
number, so `experiment-lines.mjs` still measures what it measured. The
"Line movement" table further up was measured on seasons when the feed's
open behaved like a week-of number and has not been re-run. The Spread &
total view is a schedule now, in kickoff order with no rank: every side
on it is 50 to 52% by construction, and one at 52% or under says "coin
flip".

**Parlays.** A leg is "N or more", the over of N − 0.5, so it has a
price on file only when that is the book's main line, or it is a
touchdown (`props.js legPrice`); every other leg says **unpriced**, and a
slip is priced only when every leg is. The tracker records a leg's price
on a suggested slip where one is on file, and the record reports a
unit's return over the slips priced on every leg (`track-football.mjs
parlayReturn`). No slip before 2026-12-10 carried a price, so that
figure starts empty. A same-game slip's product of single prices is more
than a book pays.

**Not done.** Prices for the alternate lines a parlay leg sits at (the
feed marks them `milestone`; the parser skips them, and keeping them is
a question for the provider's terms). A week-by-week table for baseball.
The slate page still calls itself the home in places.

## Known gaps

- **The NFL game lines have no edge and the board says so.** They are shown
  because the projections are interesting, not because they are bettable.
- **Spread picks are printed at 50%** because the replay found
  no information in the projection beyond the closing line. The lean is shown
  and recorded; the record is the only thing that can change that number.
- **The wind bias is found, and the model cannot use it.** Unders at 15+ mph
  have hit 56% in every era since 1999, and the board now carries the
  forecast on every open outdoor game; but a wind term on the projected
  total fails validation at every strength and floor tried (the A4 table),
  so `windK` is 0 and the reading is a fact on the panel, not a price.
- **A teammate's absence is redistributed on four props and not on rushing yards, with four known edges.**
  The vacated share treats Out, Doubtful and the reserve lists as a
  vacancy, the one availability rule the whole board uses (a Doubtful
  player is hidden too); Questionable is not a vacancy, since about six
  in ten play. The board's group can differ from the replay's at the
  margin: a traded player vacates from his roster team on the board and
  his last box score's team in the replay; a player cut from the roster
  leaves the board's group and stays in the replay's; the roster's own
  listing rules out players the report never named. Each pushes the
  board's ratio a little above the replay's; none is measured.
- **Line movement is not a signal.** Following the move at the current line
  covers about 50%; the 60% lived at the opening number and
  the model cannot predict the move. Shown, recorded, not bet.
- **Lines are as old as the last daily refresh**, up to a day. Closing-line
  movement is measured against ESPN's own closing entry after the game, so the
  record is honest regardless.
- **A receiver with no catches is voided, not graded under** where the box
  score carries no line for him; in the NFL a target with no catch is still
  a line, so the hole is small.
- **Home run rankings are not calibrated.** Only the H+R+RBI model has been
  through the backtest. The HR ordering is a starting point; its percentages
  are unproven.
- **No park factors.** The HR model accepts a `parkFactor` but nothing supplies
  one yet.
- **The HR platoon table is measured but the HR model is still uncalibrated.**
  Knowing lefty-on-lefty costs 29% of home run rate does not tell you whether
  the resulting percentages are right. Only a backtest can.
- **Bullpen ignored.** Only the starting pitcher enters the model, though a
  hitter faces relievers for a third of his trips.
- **Projected lineups are a guess.** Before lineups post, the board uses the
  team's last batting order. Rest days, especially catchers on getaway
  Sundays, will break it.

---

Positive expected value is a long-run statement, and the long run is longer
than it sounds. Bet only what you can afford to lose.

## NBA

`nba.html`, since 2026-11-23. Five props, a slate a night.

```sh
node fetch-nba.mjs --history --seasons 2024,2025,2026,2027   # the box-score cache, once (~4,500 requests)
node fetch-nba.mjs                 # ...then tonight's board
node --test nba.test.mjs           # the parsers, the model, the board file, the record
node backtest-nba.mjs --from 2026 --ladder   # does it work, on games no constant was chosen on?
node track-nba.mjs snapshot        # record tonight before it tips; grade and report as for the NFL
```

A season is named the way ESPN names it, by the year it ends in: 2026-27 is
`2027`. No key, no account.

### What the number is

Points, rebounds, assists, threes made, and the three added. Each is the
football counting prop's machinery over a basketball stat table (`STATS` in
`nba.js`): a projection, and an over read off real games by players
projected near his level instead of off a bell curve. Made threes are small
whole numbers, and a normal curve would be wrong about them in the way
`tasks/lessons.md` describes; the pool does not care.

The projection is four terms, each measured (next section):

1. **Recent form.** A game's weight in his line falls 8% per game of age
   (5% for threes, 10% for the sum). An NBA season is 82 games and the
   window is this season and last, so an equal-weight line is mostly a year
   old.
2. **Minutes now.** The line is his per-minute rate times his minutes a
   game, the minutes weighted to forget faster (15% a game). A role changes
   in a night; a shot does not.
3. **A little shrink** toward an ordinary rotation player (two games of
   one; four for threes).
4. **The opponent**: what tonight's defence allows of that stat against the
   league, at three quarters strength.

5. **A teammate out** (since 2026-12-10): when the injury report rules
   out a rotation player, the players still in are raised by a quarter of
   the change in rotation minutes missing. Never lowered. See "A teammate
   out" below for what that is and is not worth.

Not in the number: home floor (measured, dead), rest and back-to-backs (not
measured).

### Does it work?

Fitted on 2024-25, validated on 2025-26 and the 2026-27 games played by
2026-11-23, under the rule for every model change: fixed lines, paired row
for row against the model without the term. The first cached season
(2023-24) is only ever a window for the next. On the validation window, on
the model's own lines, five lines a player:

| prop | player-games | bias | Brier | against the base rate | worst 10-point band |
|---|---|---|---|---|---|
| points | 19,620 | −0.06pp | 0.1881 | 0.2479 | 2.1pp |
| rebounds | 19,378 | −0.20pp | 0.1939 | 0.2468 | 2.3pp |
| assists | 15,305 | −0.58pp | 0.2027 | 0.2469 | 2.8pp |
| threes made | 17,949 | −0.72pp | 0.2171 | 0.2455 | 2.1pp |
| pts + reb + ast | 19,058 | −0.05pp | 0.1657 | 0.2486 | 3.5pp |

Every rung of every ladder, 1,028,801 of them: bias between −0.23pp and
+0.05pp by prop, no rung off by more than 2.4pp (2+ assists, said 78.3%,
hit 80.7%). The shape of the miss is the same everywhere and small: the
board is a little timid at both ends (a chance it calls 83% hit 85%, one it
calls 8% hit 6%).

What each term bought, paired Brier Δ/SE, fit / validation (the full sweeps
are in `nba.js` beside each constant):

| term | points | rebounds | assists | threes | pts+reb+ast |
|---|---|---|---|---|---|
| recent-form decay (0.92, 0.92, 0.92, 0.95, 0.90) | −21.9 / −37.7 | −16.3 / −22.4 | −21.1 / −29.3 | −14.0 / −22.5 | −24.9 / −37.5 |
| minutes decay 0.85, on top | −5.5 / −14.5 | −10.8 / −12.2 | −10.0 / −14.9 | −6.5 / −11.7 | −4.7 / −12.2 |
| shrink K 2 against 4, on top | −3.6 / −7.0 | −4.6 / −6.3 | −4.5 / −4.7 | kept at 4 | −1.6 / −6.7 |
| opponent at 0.75, on top | −7.8 / −8.9 | −2.9 / −9.3 | −9.3 / −9.3 | −3.5 / −6.8 | −6.1 / −10.2 |
| home floor at 1% | +0.1 / −0.9 | +0.2 / +3.3 | −1.4 / −2.0 | −1.7 / −1.1 | +0.2 / +0.1 |

Recent form is the model: points Brier 0.19292 → 0.18596 on the fit window
and 0.19402 → 0.18225 on validation from that one term. Home floor is dead
and stays wired at 0. One more finding is structural: reading every over
off the **whole** pool instead of the quarter nearest his projection is
worse by Δ/SE +10 to +27 on every prop, with bands 5 to 10 points off. A
ten-point scorer and a thirty-point one do not share a shape, which is what
the NFL ladder replay found about yards.

### What the replay cannot tell you

- **Calibrated is not profitable.** Nothing here is compared with a book's
  line; the site shows chances, not odds. The NFL lesson stands: a number
  can be true and already in the price.
- **It grades who played.** A player the board lists who is then scratched
  is a void bet and a scratched row, not a miss, in the replay and in the
  record. The board's own guard is the injury report (Out is hidden,
  day-to-day is flagged `DTD`) and one rule of its own: a player absent
  from his team's last six games is left off until the night after he is
  back.
- **A teammate's absence is in the replay with hindsight.** The replay
  reads who sat off the box score; the board has the injury report, which
  names about half of it. "A teammate out" has both numbers.
- **2026-27 is a month.** It reads a point hot on points and a point and a
  half cold on threes on about 3,000 player-games; both are inside what a
  month does.

### The line, and why it is not football's

Football offers a counting prop at the half over the projection *rounded*
(`nfl.js lineFor`): nothing in yards. A projection of 2.6 threes would be
offered at 3.5, most of a made three away. The NBA takes the half *nearest*
the projection (`nba.js lineFor`), so every prop's own line is within half
a count of it. The page, the tracker and the replay all ask the model for
the line; none computes one.

### The pools are filled the way the replay fills them

The NFL board builds a pool from each player's line as it stands today. The
NBA board walks the cache forward a night at a time and takes each ratio
against the projection made *before* that game (`fetch-nba.mjs walk`,
`poolEntries`), which is exactly what `backtest-nba.mjs` prices off: one
function, called by both. A ratio against a line that already holds the
game is narrower than anything the board will face.

### The pool: how near, how long

**2026-12-10.** The first fifteen days of the record (2026-11-23 to
2026-12-08, 87 games) said the board was wrong, and where. Read with
whole games resampled, so one player's five props do not count as five
witnesses:

- **At its own line it ran cold:** said 43.0%, hit 44.8%, a miss of
  1.9 points (95% interval 0.2 to 3.7).
- **On the ladder it underrated what was likely:** rungs it called 50 to
  65% hit 62.1%, 65 to 80% hit 77.4%, 80 to 90% hit 90.1%. Each of those
  is four to five points low and none of the intervals reaches zero.
  Rungs under 35% were right to within a point.
- **Against a book it overstated every pick:** 2,705 settled picks said
  59.2%, the book's price said 49.4%, and 52.4% won. See the last
  paragraph; this section does not fix that one.

The replay reproduces the first two on the same games to a tenth of a
point (5,079 rows in both, the same line on 4,906 of them), so it was
never the pipeline. It is the calendar. The pool was the last 6,000
games of a prop, about six weeks, so every November the overs were read
off October, when the league plays under lines that are mostly last
season's and lands under them. Said minus hit at the board's own line,
all five props, by month:

| before → after | October | November | December | January |
|---|---|---|---|---|
| 2024-25 | +3.5 → +4.5 | −2.2 → −1.2 | −0.4 → −0.7 | +0.1 → −0.3 |
| 2025-26 | +1.4 → +2.3 | −3.7 → −2.8 | +1.1 → +0.1 | −0.8 → −0.7 |
| 2026-27 | +4.6 → +5.2 | −3.0 → −1.6 | | |

(After is the reading shipped below. November gives back a point to a
point and a half of its two to four, not all of it.)

Two things about how a pool is read changed, together (`nba.js`, "THE
POOL"): an over is read off the games by players projected **within 15%
of his projection** (the nearest 300 when the band holds fewer), where
it had been the quarter of the pool nearest him, which reaches a long
way down from a thirty-point scorer; and a pool keeps **12,000 games**,
most of a season. Under the rule, on fixed lines, fit 2024-25,
validation 2025-26 and 2026-27 to 2026-12-09, paired Brier Δ/SE:

| | points | rebounds | assists | threes | pts+reb+ast |
|---|---|---|---|---|---|
| both (shipped), fit / validation | −3.4 / −6.2 | −3.4 / −2.0 | −2.3 / −6.8 | −1.8 / −5.7 | −4.9 / −5.6 |
| the band alone | −0.9 / −2.5 | −2.1 / −0.1 | −1.1 / −1.1 | +2.1 / −2.9 | −4.6 / −4.4 |
| 12,000 alone | −1.7 / −4.9 | −2.5 / −0.4 | +0.8 / −6.8 | −2.2 / −3.8 | −1.5 / −4.0 |
| 20,000 alone | −0.6 / −6.7 | −2.6 / −2.0 | +0.7 / −7.1 | −2.8 / −4.9 | −0.7 / −5.1 |

No band moves worse by more than 1.4pp on either window (threes reach a
90 to 100% band the old reading never did: 34 rows, 6.1pp off). Neither
half clears on all five alone. 12,000 is what the data file carries
under its 1 MB ceiling: the board file is about 760 KB on a
thirteen-game night, from 490.

```sh
node backtest-nba.mjs --fixed-lines --from 2026 --set poolBand=0 --set poolKeep=6000 --dump base.json
node backtest-nba.mjs --fixed-lines --from 2026 --dump cand.json
node compare-stats.mjs base.json cand.json      # and again with --from 2025 --to 2025
```

On the validation window at the model's own lines the worst ladder rung
is now 1.1pp off (3+ assists, said 63.6%, hit 64.7%) where it was 2.6
(2+ assists). On the fifteen live days, replayed under both readings (the replay's
old figure is 1.8 where the record's is 1.9, four rows apart): the miss
at the line goes from 1.8 points to 0.8 (interval −1.0 to 2.4, so no longer told
from zero), and the rungs called 50 to 90% from 4.3 to 5.0 points low to
2.5 to 2.8 low. **Halved, not gone**: those intervals still exclude
zero, and a pool of 20,000 would take more of it if the file could
carry one.

**Dead, measured the same day.** A pool of the board's own players only
(`statEligible` as the pool's gate; the handoff note of 2026-11-24
called it untried). At the model's own lines it is the best thing
measured. On fixed lines it is worse on the fit window for points
(Δ/SE +2.6) and for threes on both (+5.6 / +4.0). A narrower pool is
surer of itself at a line that sits away from the projection, and that
is where a book's line is when the book knows something. **The own-line
exam passed it on all five props and would have shipped it**; that is
what fixed lines are for, on a pool change as much as on a projection
change. Thinning a longer pool to fit the file (every second to fourth
game of 24,000 to 36,000) failed the fit window on points or assists.

**What this does not fix.**

- **The picks against a book.** Re-priced under the new reading, the
  2,705 logged picks say 58.5% where the same replay under the old
  reading says 59.1% (the record logged 59.2%), against 52.4% won:
  an overstatement of 6.1 points (interval 3.3 to 8.9) from 6.8. Those
  picks were chosen by the old reading, which flatters the new one, so
  call it unchanged. Regressing results on the gap, about a quarter of
  the model's disagreement with the book shows up in what happened
  (0.27, interval 0.03 to 0.52), and at a gap of 18 points or more the
  model said 71.2% and 47.9% won. That is not a pool error. It is what
  the book knows about tonight and the board does not, first of all who
  is out and whose minutes that makes. A chance shrunk toward the
  book's by that quarter would be honest about it, and is not built:
  fifteen days is one window, and the rule wants two.
- **October.** The first weeks of a season run 1.4 to 4.6 points warm
  on the old reading and half a point to a point warmer on the new. That is the
  projection carrying last season's line into a new one, not the pool.

### A teammate out

**2026-12-10.** The largest thing the projection did not know. Three
designs, one shipped.

**The NFL's vacated share, dead.** The share of the work belonging to
teammates who are out, over the share of those still in. In the NBA
somebody from a team's last three box scores is missing on 94% of
team-nights, so the ratio is nearly always positive and raises
everybody. On validation it was no better for any prop at a quarter
strength and worse for all five from a half up (points Δ/SE +0.6 at a
quarter to +34 at full).

**The change, shipped at a quarter.** What matters is not who is out but
who is out that his line has not already seen. `nba.js absences()` keeps
each team's rotation (20 minutes a game or more, in one of its last six
games) and, for each player, the share of rotation minutes that was
missing on the nights he himself played, newest heaviest. The term is
tonight's ratio against that: `(1 + tonight) / (1 + seen) − 1`, and the
projection is multiplied by 1 plus a quarter of it, capped at 1.5, the
gate untouched. A star out for his sixth straight game moves nobody; the
others' lines hold it. With hindsight (the replay reads who sat off the
box score), fixed lines, paired Brier Δ/SE fit / validation:

| strength | points | rebounds | assists | threes | pts+reb+ast |
|---|---|---|---|---|---|
| 0.25 | −11.9 / −7.5 | −7.7 / −5.1 | −7.6 / −4.5 | −10.4 / −3.2 | −8.6 / −6.1 |
| 0.5 | −7.9 / −3.7 | −3.3 / −0.1 | −4.4 / −1.4 | −8.4 / −0.9 | −3.6 / −1.1 |

0.25 clears the rule on all five with no band past 1.7pp. 0.5 is noise
on validation for four and moves an assists band 3.4pp there. A team's
rotation starts again each season, so a player who left over the summer
is not counted as sitting out opening night (the review caught that; the
table is from after the fix).

```sh
node backtest-nba.mjs --fixed-lines --from 2026 --set ptsVac=0 --set rebVac=0 --set astVac=0 --set tpmVac=0 --set praVac=0 --dump base.json
node backtest-nba.mjs --fixed-lines --from 2026 --dump cand.json
node compare-stats.mjs base.json cand.json      # and again with --from 2025 --to 2025
```

**Hindsight is not what the board has.** ESPN serves no dated injury
history, but every board build is committed and each row carries the
status the report gave that player at that hour, so git is the archive.
`experiment-nba-absent.mjs` reads every committed build and prices the
same games three ways. On the 84 games from 2026-11-24 with a build
before the tip:

- The report is reliable where it speaks and silent half the time. Of
  the rotation minutes it had ruled out, 2% played. Of the rotation
  minutes that sat, it had named 47% at the first build with the game
  and 72% at the last build before the tip (2.4 hours ahead at the
  median).
- So the term **only ever raises**. A symmetric version, which also
  lowers a player when fewer are out than his line has seen, is better
  with hindsight and no good with the report (Brier −2.7
  ten-thousandths at the last build with an interval through zero, +3.0
  at the first, where raising only costs nothing): the report naming
  nobody is not a full bench.
- Brier against the term off, in ten-thousandths, 95% by whole games:
  hindsight −7.7 (−12.0 to −3.7); the last build before the tip −3.6
  (−7.7 to −0.6); the first build −0.1 (−1.1 to +1.3).

**What that means.** About half of the replay's gain reaches the board
in the hours before a game. None of it reaches the record, which keeps a
player's first prediction, usually the night before, so do not look for
this term in the record's calibration. And it is one window of reports,
84 games: the strength is the replay's, and the live figure is a check
on it, not a fit. Rerun the experiment as the builds accumulate. Counting
a questionable player as half out looked better again in the same
one-off measurement (−6.7 at the last build) and is not shipped: how often such a player
sits has not been measured here.

### The pipeline

`.github/workflows/refresh-nba.yml` runs hourly from late morning through
the last tip, Eastern, and once in the small hours to grade the west coast.
Each run refreshes the cache (the calendar says which dates have games; a
date is closed once every final on it is cached), rebuilds the board for
the league's day (the Eastern date, turning over at 6am), snapshots what
has not tipped, grades what is final. `nba-history.json` is 15 MB and
gitignored; the workflow carries it between runs. Eight 2026 playoff games
have no box score at ESPN and are skipped by name (`history.missing`).

### What the board does not have yet

No game lines, no parlay slip (no lift has been measured for basketball),
no Track button (the live page has no NBA feed), and the research pages
(teams, cheat sheets, consistency, parlays, the game preview) are still
the NFL's alone. The home shows the NBA slate as game cards that open the
board.
