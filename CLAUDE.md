# CLAUDE.md — BetHouse

BetHouse is Dustin's sports-betting analysis site: static pages on GitHub
Pages (dstray412/bethouse), data refreshed by GitHub Actions bots, no server,
no accounts. Free data and tools only: no paid APIs.

## Start of a session

1. `git pull` and `node provenance.mjs`. A stale checkout reads like a current one.
2. Read `handoff.md` (about 80 lines: current state, what is open, where
   things are). Every older entry is in `docs/handoff-archive.md`; search it
   (`grep -n`) when a task touches that area.
3. Read the **Index** at the top of `tasks/lessons.md`; open a lesson when
   the task matches its title.

## Where things are

- Pages: `index.html` (Tonight), `nfl.html`, `nba.html`, `record.html`,
  `parlays.html`, `bets.html` and others; styles in `board.css`; rules in DESIGN.md.
- Models: `nfl.js`, `nba.js`; prices and picks: `props.js`, `track-props.mjs`;
  the home list: `tonight-picks.js`; the game-day clock: `clock.mjs`.
- Data files (`*-data.js`, `*-props.js`, `*-record/`) are written by bots.
  Never edit them by hand.
- Why each model choice was made: README.md, by section. What the product is
  for: `docs/PRODUCT.md`. What security matters here: `docs/SECURITY.md`.

## How to work

- Tests first, with the oracle named in a comment above each test. A red test
  that documents a real bug is a correct deliverable.
- A model change follows the README rule and is measured at the books' lines
  on every offered prop, not only at the model's own lines.
- Anything visual: read DESIGN.md first; check new class names against
  `board.css`; look at the pages in a browser at 390 and 1280 wide.
- New markup that needs new CSS must survive an old cached `board.css`
  (the page probes and shows the reload line).
- Verify with the **verify** skill (`.claude/skills/verify`) before calling anything done.

## Shipping

- One branch and one pull request per change, never straight to `main`.
- When the full local check and CI pass on a pull request you opened for a
  change I asked for, merge it, confirm the deploy, and tell me. Hold instead
  when a model rule failed, a step was skipped, or I said to wait.
- After a merge, tell me to `git pull` on the Mac before using Claude Code
  there again.
- Update `handoff.md`: the current state and what is open, plus a short
  dated entry (what, why, state, not done) at the top of
  `docs/handoff-archive.md`. Corrections become a lesson in
  `tasks/lessons.md`, with its title added to the Index.
- A new test file goes in all six copies of the test list (local gate,
  pre-commit, CI, three refresh workflows); `dom.test.mjs` checks they agree.

## Work from the Trading bot (Grok, Slack #sports-betting)

Trading cannot push. Ask it for a unified diff against current `origin/main`
(named by commit), with tests and the source of any figure. Review every line
before applying, rerun its numbers from the repo's own data, and ship through
the same pull-request flow.

## Talking to me

Lead with the answer. Plain words, no internal jargon. Say what was not run
and what is not known. Numbers from the record come with their sample size.
