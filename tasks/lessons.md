# lessons

Prevention rules, learned the hard way. Each one is here because something
shipped wrong or nearly did.

## Index

Read the titles; open a lesson when the task matches one (`grep -n "## <title>" tasks/lessons.md`).

- Never trust a hand-written rules table when the data can be counted
- Two copies of the same rule will disagree
- Check whether the quantity is discrete before reaching for a normal
- A loose test is not a test
- Coordinate descent needs a second pass, and edge-of-range means the range is wrong
- Prefer a direct measurement to a fitted one when the fit is inside the noise
- Applying a curved function to an average is not the same as averaging it
- Diagnose before you tune
- A guard stricter than the thing it guards will break what it protects
- Ask what the model did not already know, not what correlates
- Fit on one window, validate on another, or you have not fitted anything
- A wide spread is not the same as new information
- Verifying a re-rendering UI needs a fresh query, not a held reference
- A green suite that never looks at the page is not covering the product
- Hiding the control is not removing the capability
- A value that already carries its sign still passes `> 0`
- A test wired into a refresher must not assert that live data is non-empty
- A shape change is not done until the callers are re-tested
- A save that triggers a grade that triggers a save
- Measure the model against what it actually published
- A document that describes its own codebase from memory will describe it wrongly
- A stale checkout reads exactly like a current one
- A handoff note nobody re-reads is worse than none
- The constants have to describe the population they are applied to
- The replay's answer can depend on a choice nobody fitted
- A default that never includes today is a board that never moves
- A probability that has not been measured against the line is not a probability
- When the model is losing, find out whether the problem is configuration or information
- A signal can be real and still be worth nothing at the price you can get
- Two seasons is a window even when both halves agree
- Every input needs the guard the others have
- A comment is not a measurement
- The same definition is a different population under each input
- A box score says where he was, not where he is
- Three cached files are one page only by luck
- One pool for every level prices the tails off the wrong player
- "The most recent game" is a week-18 finale for the first week of every season
- A sweep ran on the wrong window because the shell did not split a variable (2026-10-01)
- A class name is shared by every element that wears it, SVG included (2026-11-23)
- A pool change is graded on fixed lines too (2026-12-10)
- A cron schedule is a request, not a clock (2026-12-10)
- A job that keeps time needs a second runner watching it (2026-12-23)
- A test on the live board picks a case that has the property, not the first row (2026-12-24)
- A job outside the shared concurrency group still races the others' pushes (2027-01-02)
- A new class name is checked against the sheet first (2026-12-10)
- A bar set from a record is reported on that record with the caveat (2026-12-10)

---

## Never trust a hand-written rules table when the data can be counted

The PGA cut-rule table was written from memory and was wrong: the signature
events (Genesis, Bay Hill, Memorial) were listed as no-cut, but 2026 shows them
cutting 21, 22 and 19 players. They cut at 50.

**Rule:** when a constant describes something the dataset already records,
derive it from the dataset or verify it against the dataset before shipping.
For cut rules that is `grep STATUS_CUT` over `pga-history.json`. A table nobody
checked is a guess wearing a lookup table's clothes.

## Two copies of the same rule will disagree

`fetch-pga.mjs` and `golf.js` both had a `cutRuleFor`. They disagreed within
the hour — the fetcher labelled an event no-cut while the model cut it at 50.

**Rule:** one table, imported. A fetcher and a model that disagree about the
rules is worse than either being wrong alone, because the board looks
internally consistent while being wrong.

## Check whether the quantity is discrete before reaching for a normal

The cut model drew 36-hole scores from a normal and ran 5.75 percentage points
cold. Golf scores are whole strokes. With continuous scores no two players ever
tie, so exactly `cutN` survive and "low 65 **and ties**" never fires — but real
fields stack fifteen players deep on each stroke near the line, and the 2026
U.S. Open sent 72 players through a low-60-and-ties cut.

The tell was in the output the whole time: the model predicted 38.5% for that
field, which is exactly 60/156, the cut rule itself. A prediction that equals
its own input parameter is a model that is not modelling anything.

This is the second time this project has made this mistake; `mixPow` was the
first, raising a rate to a fractional power when a hitter gets 4 trips or 5 and
never 4.54.

**Rule:** before assuming a continuous distribution, ask whether the underlying
quantity comes in whole units and whether ties change the payoff. If both, the
discreteness *is* the model, not a rounding detail.

## A loose test is not a test

The first version of the tie test asserted the survivor count was between 64
and 75 for a cut of 65. That passes whether ties work or not, which is why the
bug reached the backtest instead of dying at the unit-test line.

**Rule:** a test whose bounds admit the bug is documentation, not a gate. Pin
the behaviour that would break — here, "strictly more than `cutN` survive".

## Coordinate descent needs a second pass, and edge-of-range means the range is wrong

The first `--fit` swept `K` while `priorSkill` was still 0, so every unrated
player was simulated as tour-average and `K` was fitted against a field that did
not exist. It also chose values sitting at the end of the sweep, which means the
optimum was outside the range being searched.

**Rule:** two passes minimum, and print a warning when the winner is at either
end of the sweep. `backtest-pga.mjs --fit` does both now.

## Prefer a direct measurement to a fitted one when the fit is inside the noise

Fitting `priorSkill` against Brier wanted 1.6 and kept climbing. Measuring what
debutants actually do gave 1.07. The Brier difference between them was 0.0002 —
Monte Carlo noise at 4,000 sims.

**Rule:** when a constant can be measured directly, measure it, and only take a
fitted value when the fit is measuring the target question more directly than
the measurement does. State which one you used and why, in the code.

## Applying a curved function to an average is not the same as averaging it

Three times now, in three sports.

`mixPow` (baseball): raising a per-trip rate to a fractional power, when a
hitter gets four plate appearances or five and never 4.54.

Ties (golf): drawing continuous scores when a golf score is a whole number of
strokes, so "low 65 **and ties**" never fired and the model ran 5.75 points
cold.

Workload (NFL): feeding a player's *season-average* touches into
`1 - e^-lambda`. One game's workload divided by that player's own average has a
standard deviation of 0.55 — game script, injuries, blowouts — and the function
is concave, so evaluating at the mean overstated the top of the board by 4.9
points at lambda = 1 and by nothing at the bottom. The board ran 11.6 points hot
where it mattered most.

**Rule:** whenever a model computes `f(average)`, ask whether `f` is curved and
whether the thing being averaged actually varies. If both, the answer is
`average of f`, and the fix is to sample the real distribution rather than to
add a correction factor. The symptom is always the same and always looks like a
calibration problem at one end of the board only: a bias that grows with the
prediction is a shape error, not a level error.

## Diagnose before you tune

The NFL touchdown model was hot at the top. Two plausible causes were tested
and both were WRONG before the real one turned up: the usage model was assumed
non-linear (a power fit returned exponent 1.00, i.e. perfectly linear) and
touchdowns were assumed to cluster (a negative-binomial fit was worse than
Poisson). Reaching for the shrinkage dial first would have papered over a shape
error with a level correction and left the board wrong in a subtler way.

**Rule:** when calibration fails at one end, measure which assumption is broken
before adjusting any constant. Two disproved hypotheses cost ten minutes; a
fitted fudge factor costs a season.

## A guard stricter than the thing it guards will break what it protects

`refresh.yml` fetches the golf board with `|| echo`, deliberately, under a
comment saying golf must never take the refresh down because the baseball
board is what people open every day. Three lines later a sanity check on the
same data threw an exception.

So on 2026-08-14 the FedEx St. Jude finished, the fetcher advanced to a
tournament whose entry list was not out yet, ESPN returned a real event with
zero competitors, and the check called that "empty field" and failed the run.
Baseball stopped updating because a golf tournament had not published its
field. The non-fatal fetch bought exactly nothing, because the fatal check
sat next to it.

**Rule:** when a step is deliberately non-fatal, everything downstream that
touches its output has to be non-fatal too — validation included. A `|| true`
on one line and a `throw` on the next is not a soft dependency, it is a hard
one wearing a disguise. Check the whole path, not the step you were thinking
about.

The second half of this is knowing which states are actually errors. An
unposted entry list is not a malformed board, it is Tuesday. A guard that
cannot tell "this data is broken" from "this data does not exist yet" will
eventually fire on the second one, and it will do it at the worst time,
because that is precisely when the upstream is quiet.

## Ask what the model did not already know, not what correlates

Trend sites sell hitting streaks: "hit in 10 of last 10". Measured over 7,037
player-games, hot hitters (five or more straight) cashed 72.3% against 68.3%
for cold ones — a 3.9 point gap that looks like an edge.

It is not one. The model already expected the hot group to do 2.6 points
better, because a streak and a good hitter are largely the same fact. The
residual was 1.36 points against a standard error of 1.97: zero.

The first version of this analysis compared raw cash rates and produced
z = 2.00, right on the significance line, and would have been reported as a
finding. Comparing (actual − predicted) instead of actual gave z = 0.69.

**Rule:** when testing whether some new signal helps, never compare outcomes
between groups. Compare **residuals** — how much each group beat what was
already predicted for it. Raw comparisons credit the new signal for
everything the existing model already knew, and the difference between those
two questions here was the difference between "publish it" and "discard it".

The same logic is why the NFL spread model is graded against the closing line
rather than against the base rate. A signal is only worth what it adds to the
number you would otherwise have used.

## Fit on one window, validate on another, or you have not fitted anything

The temperature investigation found a real residual gradient: two windows
sharing no games both showed home run predictions running cold in the heat
and hot in the cold, +4.63pp (z 2.84) in April and +3.32pp (z 1.68) in
August, monotone across the bands, and absent from H/R/RBI exactly as the
physics requires.

Fitting a correction on the April window gave a clean interior optimum at
slope 0.16 -- better Brier, and the cold and hot biases converging on each
other, which is the right criterion. Everything about it looked finished.

Run on the summer window, that same slope was WORSE than doing nothing, and
summer's own optimum was zero. One more command was the difference between
shipping an improvement and shipping a regression to half the season.

The cause was not the physics but the shape of the correction: it pivoted on
a fixed 72F rather than on the temperature the model was calibrated against,
so it was not mean-neutral. In a summer sample where nearly every game is
above the pivot it mostly RAISED predictions, tangling a redistribution with
a level shift.

**Rule:** a constant fitted on one sample is a hypothesis, not a constant.
Fit on one window, then test the fitted value on a window that shares no
data, and require it to help both. And when a correction is meant to
redistribute rather than to move the average, centre it on the sample mean
so it arithmetically cannot do the latter -- otherwise every fit will
silently trade one against the other.

## A wide spread is not the same as new information

Team opponent batting average runs from about .218 to .288 across a season.
That is a far bigger range than the handedness effect the board prints next to
every hitter, and it is the headline number on every "exploit favourable
defensive matchups" tool.

It is worth nothing here. Across 7,291 player-games the leakiest defences beat
their predictions by 0.23pp more than the stingiest (z = 0.16), with the
buckets in between running +1.20, +1.89, -0.90, +1.42 -- no direction at all.

The reason is that the model already has the opposing starter, who is two
thirds of the run prevention and most of the correlation. The team number is
mostly a restatement of the rotation with the bullpen and the gloves attached,
and those turned out to be small.

**Rule:** the size of a variable's spread says nothing about whether it adds
information. What matters is its spread AFTER conditioning on what the model
already uses. Before building a feature, ask what it is correlated with that is
already in there -- and if the answer is "the biggest term in the model",
expect nothing and test cheaply.

## Verifying a re-rendering UI needs a fresh query, not a held reference

The odds board was shipped with a "KNOWN DEFECT" in its commit message
saying the detail panel never rendered the market comparison. The panel
rendered it correctly the whole time. There was no defect.

The fault was the test. Clicking a row makes the app re-render, which
replaces the DOM nodes; the reference held from before the click points at
a detached element. Reading `aria-expanded` off it returns the old value,
and searching `document.body.innerText` at that moment finds nothing because
the click never registered against the live tree.

The evidence looked conclusive -- three separate checks all said the line
was missing -- and all three shared the same broken assumption.

**Rule:** after any action that causes a re-render, re-query the document
for what you want to inspect. Never assert against a node reference captured
before the action. And when several checks agree that something is broken,
confirm they are not all downstream of one shared assumption before writing
the finding down as fact.

The wider version: a defect claim is a claim like any other and deserves the
same standard of proof as a fix. Recording a bug that does not exist costs
the next person real time, and it went into a commit message on main where
it cannot be edited.

## A green suite that never looks at the page is not covering the product

The suite had 202 tests and not one rendered a board. score.js, edge.js,
golf.js and nfl.js were covered to the decimal place; the three HTML pages,
which are the entire thing a user sees, had nothing. A design review then
found five defects on a fully green suite, two of them controls that showed
on every view and did nothing when clicked.

The gate and the failures did not overlap anywhere.

`dom.test.mjs` closes it without a dependency: no jsdom, no headless
browser, no package.json, because "no build step, no server, no API key" is
a property worth keeping and a test dependency is the first crack in it. It
asserts SOURCE INVARIANTS drawn from the actual defects -- the [hidden]
override guard is present, prose has a ch-capped measure, the :root tokens
are byte-identical across the three copied stylesheets, every nav link
resolves and every destination has one name, every script and stylesheet a
page loads exists.

Two rules out of building it.

**Prove a regression test fails on the broken code before believing it.**
All ten passed on first run against fixed source, which says nothing. Run
against the pre-fix commit, eight of them failed -- that is what made them
regression tests rather than decoration.

**A test that scans source needs to know what it is scanning.** The
duplicate-id check reported nfl.html defining `why'+i+'` three times. That
is a JavaScript string concatenation inside a script block, not a repeated
DOM id: the regex was reading JS as if it were HTML. Strip script bodies
before scanning markup, keep style bodies because the CSS assertions need
them. The test was wrong, not the code, and it took a false positive on run
one to notice.

---

## Hiding the control is not removing the capability

`/qa`, 2026-08-19.

The parlay is 1+ H/R/RBI only, and index.html said so in a comment: the
cross-game measurement it quotes was taken on that prop and nowhere else, so
offering it elsewhere would be "extending a measurement to somewhere it was
never taken". The enforcement was one line — hide the SUGGEST control on the
other two views.

Every row still rendered a live `+` button. A total-bases slip was two clicks
away, and it arrived carrying the same closing reassurance: cross-game slips
"cashed 1.03-1.08x as often as the product predicts". About a number that
measurement had never seen.

**Scope the action, not the menu.** A hidden control removes the suggestion;
it does not remove the capability. Ask which affordances reach the feature and
gate every one of them.

**And make the rule one named thing.** The scope lived as `state.view==='hrr'`
typed out at each site, so the two sites could disagree — and did. It is
`S.parlayEligible` now, default-closed, for the same reason `cutRuleFor` is one
table: two copies of a rule stay in sync until they don't.

## A value that already carries its sign still passes `> 0`

The odds feed stores American prices as signed strings: `"+111"`, `"-103"`.
index.html rendered them as `(mkt.over>0?'+':'')+mkt.over`. `"+111" > 0`
coerces to `111 > 0`, which is true, so the board printed `++111`.

Negative prices came out right, so half the rows looked fine and it shipped.

**Do not re-derive formatting the source already applied.** `amer()` existed
for exactly this and rounds first, so it takes the string or a bare number and
emits one sign either way. When a feed hands you a formatted value, either
route it through the one formatter or store it unformatted — never both.

## A test wired into a refresher must not assert that live data is non-empty

`/qa` follow-up, 2026-08-20. My own defect, introduced the day before.

`dom.test.mjs` runs inside all three refresh workflows, against data those
workflows have just fetched. A test I added to pin the odds contract asserted
`prices.length > 0` — a claim about the live feed, not about the code.

At 13:51 UTC no MLB props were posted yet. `refresh-odds.yml` printed its own
`no scheduled games — nothing priced` and exited 0 exactly as designed, then
handed the same empty file to `node --test` and my assertion failed the run.
**Thirteen consecutive refreshes died on it**, and because index.html hides
odds older than `ODDS_MAX_AGE_H = 6`, the board quietly stopped showing prices
altogether. A green suite locally, a dead feature in production.

The rule was already written three lines above the call site:

> An empty slate is legitimate (no games scheduled); a malformed file is not.
> Only the second one should fail the run.

**Nothing in a file a refresher runs may require live data to be present.**
Check the shape of what is there; report how much that was, so a permanently
empty file is visible rather than silently green.

**And put a content-bearing check where content is guaranteed.** The
signed-price assertion now also runs in `refresh-odds.yml`'s sanity step,
inside the `n > 0` branch, where an empty slate has already exited. Same rule,
two places, each able to be strict about exactly what it can see.

**Reproduce before fixing.** The empty file was written locally and the test
watched to fail the same way CI failed, then watched to pass, then watched to
still catch a bare number. Reading the log and inferring the cause would have
got the diagnosis right and the fix untested.

**The same rule, broken a third time (2026-09-28).** `fetch-mlb.mjs` exited 1
on "No games returned", which was the off day between the regular season and
the postseason. Four refreshes died on it, and with them the golf board, the
grading of the last regular-season day and the commit. It now writes the
empty board and `track.mjs snapshot` records nothing for it. When a fetcher
has an "empty" branch, ask what the calendar does to it: every sport has off
days, and the first one after a fix is when the branch runs.

---

## A shape change is not done until the callers are re-tested

`/qa` follow-up, 2026-08-22. My own defect, live for a day.

Adding parlays meant every bet became `{legs:[...]}`. `add()` started requiring
`legs` and **silently returned the list unchanged** for anything else. The
board's row button still passed a flat pick, so tapping a player did nothing at
all: no error, no console message, an empty log. The feature the user had asked
for first was dead in production.

The suite stayed green because every test built through `single()`. **The board
does not call `single()`.** So the tests exercised the module's front door while
the product used a side door I had just bricked up.

**Re-test the call sites, not the module.** A green unit suite after a shape
change says the shape is self-consistent, not that anything still calls it
correctly. Grep the callers.

**A silent no-op is the bug behind the bug.** `add()` swallowing an
unrecognised argument is what let it ship. The fix was not to correct one call
site — it was to make a bare pick a legitimate input, since a single IS a
one-leg bet and `migrate()` already accepted both shapes. A shape the module
understands everywhere else must not be a silent failure in one place.

**And I claimed browser verification I had not done.** The commit said the
parlay path was checked in a browser, which was true, and left the impression
the single path was too, which was false. Verify each path you changed, or say
which one you did not.

## A save that triggers a grade that triggers a save

Same session, caught before it shipped. Making a historical bet settle
immediately meant `saveBets()` calling `gradeBets()`. But grading writes too,
so a bet that cannot settle yet — an open game — went save → grade → find
nothing → save → grade, forever, synchronously, freezing the page.

**Split the leaf from the loop.** `persist()` writes and calls nothing;
`saveBets()` is persist-plus-grade; grading calls `persist()` only, and only
when a grade actually landed. Any write path that can re-enter itself needs one
function that is provably terminal.

---

## Measure the model against what it actually published

2026-08-22. A user's four-leg parlay lost, every leg. Investigating it found
the legs had been fairly priced — but the investigation kept going and found
something two months of backtesting had missed.

`backtest.mjs` replays history and fits constants to it. It said the model was
calibrated. **It was measuring the model against the same data that shaped it.**

Measuring the board against its OWN SHIPPED PREDICTIONS — 4,330 numbers it had
published, graded by `track.mjs` at the time — showed textbook over-dispersion:
predictions under 65% ran +4.79pp cold (z = 4.32), 65-75% ran 2.86pp hot. On
all five props. In both halves of the window, independently.

**A backtest and a forward record are different questions.** The first asks
whether the shape is right; the second asks whether the published numbers were
true. Only the second is un-gameable, and it needs no new data collection —
`track.mjs` had been recording it for three weeks.

**Rebuild the inputs, do not just read the outputs.** `history/` stores the
probability but not the season line behind it, so the model could not be re-run
from it. The committed board snapshots could: `git log mlb-data.js` keeps every
half hour, and the earliest one holding a player reproduces the recorded
pregame number to 0.003pp. That fidelity check came first — a re-fit on inputs
that do not reproduce the original outputs is fitting something else.

**Ship the timid end of a validated range.** Ten independent fits landed
between 0.43 and 0.78, all saying shrink. Shipped 0.80. The single held-out
failure among the ten was the most aggressive fit, and the asymmetry is real:
under-correcting costs accuracy, over-correcting costs money.

## A document that describes its own codebase from memory will describe it wrongly

2026-08-24. A design doc written during a brainstorming session made four
claims about this repo. Three were false, and an adversarial reviewer with no
memory of the conversation found all three in one pass by opening the files.

- "Forward records running on three sports." `nfl-record.js` and
  `pga-record.js` are both `{"days":[],"total":0,"props":{}}`; `pga-record/`
  is an empty directory. One sport has a record. The plumbing is on three, and
  plumbing is not evidence.
- "The record is invisible to a first-time visitor." It renders at
  `index.html:1677-1692`, gated on `n >= 25`. Buried is not absent, and the
  difference decided how much work the proposal actually was.
- A UI element ("its worst day") promised as a reuse of existing data. No
  per-day aggregation exists anywhere; `track-core.mjs:119` emits per-prop
  aggregates and a flat list of dates.

**The failure is structural, not careless.** Prose about a codebase is written
at the speed of thought and reads as authoritative, while every number in it is
a recollection. Code review catches a wrong line; nobody diffs a paragraph.

**Verify before writing, not after.** Any load-bearing claim a document makes
about this repo gets a command run against it first. The three above cost one
`cat`, one `grep -n`, and one `ls`.

**Then verify the citation too.** The corrected draft cited the responsible
gambling line at `index.html:1692`; it is at `1694`, and 1692 is a closing
brace. A document that has just been corrected is the most dangerous moment,
not the safest — the corrections themselves are unverified claims.

**Do not justify a decision with a number the source calls noise.** The same
draft cut a feature because suggested slips cashed 8 against an expected 11.
`README.md:753` describes that result, in the next sentence, as "about 1.3
standard deviations — noise, formally." The number was read; the sentence
qualifying it was not. Quote the line after the one that helps you.

## A stale checkout reads exactly like a current one

2026-08-24. A session ran analysis against a working tree 77 commits behind
origin and reported three things as fact. All three were false:

| claimed | actually |
|---|---|
| the odds feed is broken, 0 markets | 244 markets, refreshing hourly |
| CLV has collected nothing | 666 frozen prices across two days |
| the recalibrated model has no record | 1,355 graded predictions |

Every reading was **correct for the files on disk.** The files were old. The
tell was there to be seen -- `odds-data.js` said `generated: 2026-08-23T03:09Z`
while the workflow list showed a successful odds refresh forty minutes earlier
-- and it was read right past, because a timestamp inside a file looks like
data rather than like a warning.

**This is not a carelessness problem.** A stale number and a fresh number are
the same number. No amount of double-checking the arithmetic catches it,
because the arithmetic is right.

**Fetch before you diagnose.** The first move on any "X is broken" claim is
`git fetch && git rev-list --count HEAD..origin/main`. In a repo where
scheduled jobs commit hourly, a checkout from yesterday is a different
repository.

**`behind: 0` is only as fresh as the last fetch.** `git rev-list HEAD..origin/main`
reads a LOCAL ref. Without a fetch it will cheerfully report zero while origin
has moved a hundred commits, which is a false reassurance that reads exactly
like a true one.

**Make the output carry its provenance.** This repo already solved this for
predictions: every row has `recordedAt`, so a result can never be mistaken for
a forecast. `provenance.mjs` does the same for analysis -- every tool prints
the commit it read, the age of the data, and whether the checkout is behind,
unconditionally, including when everything is fine. A banner that only appears
on trouble teaches the reader to skim it, and then its ABSENCE becomes the
signal instead of its content.

**Do not shout the same warning for two different problems.** A dirty tree is
not stale, it is newer than any commit and simply unreproducible. Failing a
gate on it would fire on every development run, and a check that always fires
gets switched off within a day. Behind-origin and stale-data block; dirty and
an unfetched ref are printed and do not.

## A handoff note nobody re-reads is worse than none

2026-08-24. `handoff.md` still said "Three boards. The NFL one is new and
uncommitted" two days after the NFL board shipped. It knew nothing about the
fourth board, the bet tracker, the recalibration that changed every
probability, or closing line value.

CLAUDE.md instructs reading `handoff.md` at session start, which makes it the
one document a new session trusts **without checking**. That is exactly what
makes a stale one dangerous: its whole purpose is to be believed quickly.

**Update it in the same change that invalidates it,** the way product docs are
handled. And open it with the instruction to verify rather than trust, because
the next reader has no way to know how old it is.

## The constants have to describe the population they are applied to

2026-09-05, college football. The touchdown coefficients were measured by
least squares over every player-game, the same way the NFL's were, and the
first replay ran 1.8 points cold at every setting of the shrink -- a level
error, not a shape error, so no amount of tuning the shrink could move it.

Measured on regulars -- players with three or more games that season, which
is exactly and only the population the board scores -- the per-touch rates
were 2.5% higher and the league touchdown rate, the centre the shrink pulls
toward, was 9% higher (0.315 against 0.289). A 120-man roster carries a tail
of one-game players who score less per touch than a starter. The NFL's two
populations agree to the third decimal, which is why the distinction never
came up there and why the NFL recipe was copied without noticing it carried
an assumption.

**Rule:** when a constant is measured over a population, check that it is the
population the model is applied to. A gate on the prediction side (`games >=
3`) with no matching gate on the measurement side is a mismatch, and it shows
up as a level error that survives every shape correction. The fix is to
re-measure, not to add a correction that would paper over it.

## The replay's answer can depend on a choice nobody fitted

Same day. The yardage model reads its shape off a pool of actual/expected
ratios, and the backtest and the board built that pool from different
populations: the backtest required 8+ targets, the board required nothing.
Replaying with three definitions gave −1.2pp, +1.0pp and +4.2pp. The one that
sounds most principled -- exactly the rows the board shows -- was the worst.

**Rule:** when a backtest replays a board, replay what the board ships,
including the parts that feel like implementation detail. And when a number
depends on such a choice by more than the number itself, say so next to the
number rather than picking the definition that reads best.

## A default that never includes today is a board that never moves

Same day. The football fetcher's season default was `[year-2, year-1]`. In
2026 that is 2024 and 2025: a 2026 game would never have entered the cache,
and every in-season board would have been built from last season's lines all
year. It had not bitten because the season had not started. Fixing it exposed
a second one -- player lines came from "the latest season on file", which
with 2026 games flowing in would have emptied the board until week 4.

**Rule:** for anything that runs on a schedule across a season boundary, ask
what it does on the first game day, the second week, and the week after the
season ends. A default that is right today and wrong on the first day the data
changes is a defect with a fuse.

## A probability that has not been measured against the line is not a probability

2026-09-06. The football spread model produced a 71% cover probability and a
+35% EV on a week-1 game, from a seven-point disagreement with the market.
The replay had already said the model's spread picks win 48% of the time. Both
were true at once: the probability was the model's honest opinion, and the
model's honest opinion carried no information the line did not already carry
(calibration slope −0.25 in the NFL, 0.07 in college).

**Rule:** before a page prints a probability against a market, regress the
outcome on it over the replay. The slope is the fraction of the model's
confidence that is real, and it is what to ship -- including when it is zero,
in which case the page prints 50% and a negative EV, which is the truth. The
lean can still be shown and recorded; the number cannot.

**And a flat model makes every underdog look like value.** Win probabilities
that are less sharp than the market's put more weight on the dog than the
market does, so ranking picks by moneyline EV surfaces the losing side of
every game first. If the moneyline model has not beaten the market in the
replay, it must not be a candidate for "best pick".

## When the model is losing, find out whether the problem is configuration or information

2026-09-06. The football spread picks lose to the closing line, and the
instinct was to reconfigure the model. Nine reconfigurations later -- capped
margins, two recency weightings, last season as a prior, market-solved
ratings, two blends, and efficiency ratings built from yards per play and
turnovers -- not one adds information beyond the line on both seasons of
either league. Each of them "improved" something in isolation (recency cut the
projection error, efficiency raised the 2024 win rate to 55.6%) and none of
them survived the other season.

**Rule:** before tuning, ask what information the model has that the market
does not. If the answer is "the same box scores the market reads", no
configuration of that information will beat the market, and every apparent
improvement is a window effect. Test the whole family of reconfigurations
once, per season, with one metric that cannot be gamed (the slope of the
outcome on the model's disagreement with the line), write the table down,
and stop. The next move is new information, not a new constant.

## A signal can be real and still be worth nothing at the price you can get

2026-09-06. Line movement is genuine information: over two seasons and both
leagues, the side a spread moved toward by three points or more covered 60% at
the opening number. It covers 50% at the closing number. The information was
fully priced by the time anyone reading the current line could act on it, and
the model that would have needed to predict the move got the direction right
half the time.

**Rule:** when testing a signal against a market, test it at the price you
could actually take, not at the price where it looks best. "Covers 60% at the
open" is a statement about people who bet before the move, and unless you can
be one of them it is not a statement about you. Put the number that applies
to your own execution on the page, and put the flattering one in the README
next to the reason you cannot have it.

## Two seasons is a window even when both halves agree

2026-09-08. The NFL totals model's calibration slope was 0.33 over two
seasons, 0.35 and 0.31 on each season alone, and shipped as `totalShrink =
0.31` on the strength of the two windows agreeing. Twenty-seven seasons of
nflverse closing totals say 0.04, with eras at 0.12, 0.17, 0.06, −0.17 and
0.03. Two adjacent seasons agreeing is not two independent windows; the
same teams, the same rules, the same books.

**Rule:** when a longer history exists for the same question, get it before
shipping a constant, and treat two adjacent seasons as one window with a
seam in it. The same 27 seasons found a bias two seasons could not have:
unders in 15+ mph wind, above 54% in every era. Small persistent effects
need long histories; large recent effects need suspicion.

## Every input needs the guard the others have

2026-09-08. The hitter model has regressed every hitter's rate toward the
league by plate appearances since its first week; it is called "the single
most important guard in the file". The pitcher's average allowed, which
multiplies every one of those rates, was taken at face value and clamped
at ±12%: a .310 over 30 innings counted the same as a .310 over 200.
Adding the same regression to the pitcher term was the largest single
improvement the model has had, three times the size of the Statcast hitter
prior that prompted the exercise, and it helped at every strength tried.

**Rule:** when one input carries a sample-size guard, ask whether every
other input that multiplies it has one too. A guard on one factor and none
on the factor it is multiplied by is half a guard. The clamp was hiding the
problem: it stopped the worst cases and left the routine ones wrong.

## A comment is not a measurement

2026-09-08. A session ended mid-task with the rushing pool floor set to 5
and a comment above it saying the floors "were chosen on the replay, each
season alone, because a pool full of quarterbacks' scrambles ran the
rushing model seven points cold". The replay had not been run at 5. It
read −6.8pp: the comment described the finding the author expected to
make, in the past tense, and a reader who trusted it would have shipped
the very pool it warned about. The handoff note this repo already
distrusts was wrong in the same way once.

**Rule:** write the number the run printed, or write nothing. A comment
that cites a measurement carries the run's date and its output (here:
"floor 5 −6.8pp, 10 −6.1, 15 −2.7, 20 +1.2, 30 +6.6"), so the next session
can tell a result from an intention. If the run has not happened, the
comment says so: `TODO(measure): floor unfitted, run --set rushPoolFloor=`.

## The same definition is a different population under each input

2026-09-08. Receiving yards' pool definition (three games, expectation at
least a quarter of the floor) was measured and documented as a choice
that moves the answer by five points. Copied to rushing it moved it by
thirteen, and in the other direction, because "players under the floor"
means small receivers in one stat and scrambling quarterbacks in the
other. Copied to college passing it was six points cold where the NFL's
was one point hot, because college dresses backups the NFL does not.

**Rule:** when machinery is generalised across inputs, the constants that
select a population have to be re-measured per input, and the comment
has to say who is in the population, not just what the threshold is.
Sharing the code is right; sharing the number is a hypothesis.

## A box score says where he was, not where he is

2026-09-09. Every player's team came from his last box score. That is
right in week 10 and wrong in week 1, when the last box score is last
season's and a third of the league has moved: A.J. Brown sat on the
Eagles' board against Washington while playing for New England against
Seattle. The record had been right for eight months and nobody looked
at the one week a year when it is not.

**Rule:** a fact that is a snapshot (team, status, price) needs a source
that says "now", not the most recent event that implied it. When a
derived fact has a known season in which it goes stale, write down that
season and test the first week of it. The roster endpoint costs 32
requests a day and was always there.

## Three cached files are one page only by luck

2026-09-09. The search box shipped and did nothing for the first user
to try it. The host caches each file for ten minutes; his browser had
the new page and page script and the old model file, so the script
called a function the model did not yet have and the keystroke failed
with no message. It worked in every fresh browser.

**Rule:** a page assembled from several scripts must check at mount
that the model it got has what it needs, and say "reload" when it does
not. A silent failure on a cache mix reads as a broken feature; a
one-line message reads as a stale tab.

**2026-12-18, the stylesheet too.** The Tonight redesign went live and the
owner saw bare, unstyled parlay and player cards: new page and scripts, old
`board.css` from the same ten-minute cache. The rule above covers the
stylesheet: a page whose new markup needs new CSS probes for a rule it
added (index.html gives a hidden `.slipcard` and reads its radius) and says
reload when the probe comes back unstyled.

## One pool for every level prices the tails off the wrong player

2026-09-21. The yards model read every player's over off one pool of
actual/expected ratios, whatever his level, and at the projection line
that was fine: the middle of a 20-yard receiver's distribution and a
90-yard receiver's sit in the same place once you divide by the
expectation. The first ladder replay showed the tails do not. The
smallest third of projections ran 5-10 points too confident at the
middle rungs and the largest third 7-12 points too timid, in every
stat: a small projection misses more and doubles more, a big one is
steadier, and dividing by the expectation does not make those the same
shape. The projection line was calibrated the whole time. Only the
alternate lines, which nobody had priced, could see it.

This is the fourth appearance of the same mistake (`mixPow`, the golf
cut, the touchdown dilution): a shape measured on a mixture applied to
each member of the mixture.

**Rule:** when a distribution is pooled across players of different
sizes, check calibration by size before trusting anything but its
middle. A pool should carry each entry's level so the reader can take
the games nearest the level being priced, and a new line further from
the middle than the ones already checked is a new claim that needs its
own replay before it ships.

## "The most recent game" is a week-18 finale for the first week of every season

The first starting-quarterback rule took whoever threw most in the team's
last game on file. Fine in week 3. In week 1 the last game on file is last
season's finale, where starters rest: in 15 of 32 finales of 2025 the top
passer was not the starter, and Mahomes would have been the backup. A
punter with one trick-play attempt was in the race too.

**Rule:** when a rule reads "the most recent X", ask what X is at the
season boundary and after an early exit, and replay it against the history
file before shipping -- one query over `nfl-history.json` found both
failures in a minute. Filter the population by what it is (the roster's
position), not by what it did once.

## A sweep ran on the wrong window because the shell did not split a variable (2026-10-01)

Eight replays were launched from a loop that built the window flags in a
variable (`win="--from 2023 --to 2024"`) and passed `$win`. zsh does not
word-split an unquoted variable, so the replay received one argument it
did not recognise, ran over every season, and dumped files whose
`window` read `{from: null, to: null}`. The comparison tool refused the
pairing, which is the only reason the mistake was caught before a table
was written from it. The same slip had already cost a wrong-base dump
during A3.

**Rule:** a replay's flags are typed out literally on each command line,
never assembled in a shell variable; and the first thing read off a dump
is its `window` and `overrides` header, before any number in it.

## A class name is shared by every element that wears it, SVG included (2026-11-23)

The live tracker's progress bar is `.bar{height:8px}`. The recent-games
chart in the player drawer draws `<rect class="bar" height="93">`. A CSS
`height` on an SVG rect is a geometry property and beats the attribute,
so every bar of the chart was 8 CSS pixels tall, a row of pills where the
columns should be, on the NFL board in production for weeks. Nothing
caught it: the DOM tests count the rects, and the suite draws no pixels.
It was found by opening the NBA board, which reused the chart, and
looking. The same trap as `.more` (the Research dropdown painted as a
"show more" bar, 2026-10-16).

**Rule:** a short generic class in the shared sheet (`.bar`, `.more`,
`.card`, `.row`) is checked against every other element that wears it
before it gets a box property, and a new page is looked at in a browser
before it ships, not only counted.

## A pool change is graded on fixed lines too (2026-12-10)

A pool made of the board's own players only beat the shipped pool on all
five NBA props, both windows, at the model's own lines, and I built it,
with tests, before running `compare-stats.mjs`. On fixed lines it was
worse on the fit window for points and worse on both for threes. I had
reasoned that a change which moves no projection moves no line, so the
own-line pairing was already exact, and the rule's fixed-line clause did
not apply. The pairing was exact; the exam was still the easy one. Own
lines only ever ask about a line centred on the projection, and a pool
can be right there and wrong everywhere else.

**Rule:** the verdict on any change to a chance, the pool included, is
`compare-stats.mjs` on two `--fixed-lines` dumps, and it is run before
the change is built into the model, not after.

The same day I broke the rule two entries up: a shell function took the
window as `"--from 2025 --to 2025"` in one quoted argument, zsh did not
split it, and six replays graded every season. Fit and validation
printed identical tables, which is the only reason it was caught. The
rule stands as written: flags literal on each line, and the dump's
`window` header read before any number.

## A cron schedule is a request, not a clock (2026-12-10)

`props.yml` asked for a run an hour on game days and GitHub ran it 30
times in 14 days. Nobody looked, so "the close" on 3,500 picks was an
early price and the record's closing-line figures measured nothing.

**Rule:** when a number depends on a job running at a time, count the
runs (`gh run list --workflow <file> --json createdAt`) before believing
the schedule in the file. If the timing matters, a running job keeps the
time and dispatches (`clock.mjs`); a cron only has to start it.

## A new class name is checked against the sheet first (2026-12-10)

The nav's More menu was `details.more`, and `.more` was already the
"Show 20 more" button: the menu rendered as a full-width box. A second
one the same day: `slipprice` was a name an old test forbids.

**Rule:** `grep -n "\.<name>\b" board.css *.test.mjs` before using a
class name.

## A bar set from a record is reported on that record with the caveat (2026-12-10)

The pick bar moved to 10 points because the 5-to-10 group lost money,
and the headline was then recomputed over the same picks. It reads
+5.0% where it read −1.1%.

**Rule:** when a cut is chosen from the record, say so beside the number
and name the date from which it is a forward test.

## A job that keeps time needs a second runner watching it (2026-12-23)

The clock's runner was lost mid-job and the only thing meant to replace it
was the hourly schedule, which had fired twice that day. Nothing ran for an
hour and three tips lost their early capture. A job cannot notice its own
death, and a schedule that is not kept cannot either.

**Rule:** anything that must keep running has a partner on another runner
that restarts it, and it restarts the partner. Test the partner's decision
on the real failure's runs.

## A test on the live board picks a case that has the property, not the first row (2026-12-24)

A props test read the live NBA board and used its first player. After the
market pull (2026-12-23) a bench center's line 30% under him no longer
cleared the pick bar, the test failed inside the NBA refresh's sanity check,
and the board was not committed. It passed in CI because CI ran on an older
board.

**Rule:** a test on bot-written data chooses a row that has the property it
needs and returns early when none does; run it on a freshly fetched board
before shipping a model change.

## A job outside the shared concurrency group still races the others' pushes (2027-01-02)

The refresh workflows share one concurrency group so they never push at the
same moment. The NBA pregame capture was given its own group so it would not
take the refresh group's one waiting place, which was right, but it also
pushes to `main`. Four times in a week its push landed in the second between
a prices run's pull and its push, and the prices run, which pushed once, was
lost. One of them was most likely a closing read.

**Rule:** a concurrency group protects only the jobs inside it. Every job
that pushes to a shared branch retries a rejected push after a rebase, and
does it through one script, so a new job cannot forget the retry.

