# handoff

**Read this, then verify it.** Run `node provenance.mjs` first: it prints the
commit you are reading and how old the data on disk is. A stale handoff is
worse than none (tasks/lessons.md).

This file is the current state only. Every dated entry since August lives in
`docs/handoff-archive.md`, newest first: add a new one at its top, and keep
**Current state** and **Open** here true.

## Current state (2026-12-23)

- **Live site:** GitHub Pages from `main`. Data written by bots (refresh,
  props and the game-day clock); never edit `*-data.js`, `*-props.js` or the
  record folders by hand.
- **Tonight (`index.html`, v2 2026-12-27):** a compact list first (one row a
  player, 7 rows on a 390 phone), one pinned control row (league, sort,
  search, Filters), suggested NFL parlays below; tapping a row opens the
  player's details over the page (`tonight-picks.js detailOf`). "Most likely"
  sorts by the shown (calibrated) chance. Tonight, the boards' book band and
  My bets all show `props.js shownChance` (NFL 0.19, NBA 0); the bet log
  still stores the model's own chance.
- **NBA:** chances read at a projection pulled toward the book's line
  (`nba.js marketPull` 0.5, `marketLift` 1.02). Since 2026-12-23T19:00Z every
  NBA prop is the test group (`nba.js TEST_ONLY_SINCE`): the books beat the
  model on all seven props. The gap is minutes. NBA's shown share moves to
  0.58 if the 2026-12-28 pull request is merged (weekly check, below).
- **NBA minutes study:** the clock saves ESPN's pregame view twice a game to
  `nba-pregame/` until 2027-01-07T08:00Z. Then: measure what it explains;
  build a minutes model or keep NBA a test group.
- **Prop record:** new picks keep both books' prices at logging (`books`) and
  at each close (`closeBooks`), to split line shopping from model edge.
- **Clock:** re-runs a failed Pages deploy (up to three tries) and starts the
  NBA capture. Only runs on game days. Keeps a watcher on a second runner
  (`watch-clock.yml`, `clock.mjs --watch`) that starts a new clock if the
  clock's runner is lost while games are due; the clock restarts a dead watcher.
- **Stylesheet cache:** a page whose new markup needs new CSS probes for it
  and shows a reload line (`.stale`) when the browser kept an old `board.css`.

## Open

- NBA minutes study after 2027-01-07 (above).
- Weekly numbers check (2026-12-28, archive): NFL shown share fits 0.12-0.14
  but no better than 0.19 (kept); NBA 0.58 on the pulled model's 1,144
  settled props, 37 games (pull request, not merged). NFL 15+ no TDs:
  +2.5% logged, +1.5% at the close, ±8.7, n 494: not established. Band
  order (legacy since Tonight v2): 70-80% 60% (192), 60-70% 52% (565),
  80%+ 54% (54). Line shopping vs model edge: see the archive entry.
- Six copies of the test list (local gate, pre-commit, CI, three refresh
  workflows; `dom.test.mjs` checks they agree): one list would be simpler.
- Older open items are under each archive entry's "Next" or "Not done".

Product principles: `docs/PRODUCT.md`. Threat model: `docs/SECURITY.md`.
Design: `DESIGN.md`.

## Where things are

The pages (the nav has changed over time; this table is the main set):

| page | what |
|---|---|
| `index.html` | the home: tonight's slate across the boards, game cards with logos, tops |
| `baseball.html` | baseball. 1+ H/R/RBI, total bases, home runs, suggested parlay |
| `live.html` | the live tracker: the props you marked, counted off the feeds |
| `record.html` | the record: the NFL replay table and live record. Added 2026-10-01 |
| `teams.html` | the teams page: every NFL offence and defence from the play-by-play profiles, sortable. Added 2026-10-01 |
| `defence.html` | the defensive cheat sheet: a card a game, what either defence allows most, ranked out of 32. Added 2026-10-02 |
| `offence.html` | the offensive cheat sheet, the twin: what either offence does most. Added 2026-10-02 |
| `consistency.html` | the consistency cards: a prop a card, players ranked by hits in their last ten games. Added 2026-10-02 |
| `nfl.html` | anytime TD; receiving, rushing, rush + rec and passing yards and receptions, each with a ladder of alternate lines; game matchups from play-by-play. Spreads and totals shown with the board saying they do not beat the close |
| `nba.html` | the NBA board: points, rebounds, assists, threes made, pts + reb + ast, and since 2026-12-11 pts + reb and pts + ast, each with a ladder. Added 2026-11-23 |
| `bets.html` | the bet log: history, win rate by bet type |
| `parlays.html` | the prop parlay page: N+ legs on the model's ladder, the consistency count and the cheat-sheet rank beside each, the slip |

Zero dependencies, no build step, no server, no API key. `node --test` with
**named files** — bare discovery pulls in the backtests, which fire live API
calls. The list lives in six places (the local gate, pre-commit, CI and the
three refresh workflows) and `dom.test.mjs` checks all six.



## Recent changes

The archive's first sections are the last week (2026-12-17 to 2026-12-23): the Tonight redesign, the palette, the stale
stylesheet line, the Pages re-run, the NBA pull and test group, the pregame
capture, calibrated chances and both books' prices.

