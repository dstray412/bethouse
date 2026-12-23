---
name: verify
description: Prove a BetHouse change works before it is pushed, merged or called done — tests, the pages in a real browser, the model rule, and the live site after deploy. Use after any change to code, pages, styles or the model, and before saying "done".
---

# Verify a BetHouse change

A claim without output is not a result. Run each step that applies, show its
output, and end with the report at the bottom. If a step cannot run here, say
which and why; never report it as passed.

## 1. Start from the live code

```bash
git fetch -q origin && git status -sb          # behind origin/main? rebase first
node provenance.mjs                             # commit, newest record, uncommitted files
```

A stale checkout reads exactly like a current one (tasks/lessons.md). If the
branch is behind `origin/main`, rebase before testing anything.

## 2. The full gate

```bash
bash scripts/local-check.sh
```

Read the counts, not just the last line: `tests N, pass N, fail 0, skipped 0`.
Any skip is explained or it is a failure. The fast path is never the push gate.

A new test file goes in the one test list every runner reads. Until there is a
single list, it has to be added in all six: `scripts/local-check.sh`,
`.pre-commit-config.yaml`, `ci.yml`, `refresh.yml`, `refresh-nfl.yml`,
`refresh-nba.yml`.

## 3. The pages, in a real browser

Whenever a change touches a page, a style or a script that a page loads.

1. Serve the repo: `python3 -m http.server 8765`.
2. Open each page the change touches, at **390×844** (phone) and **1280×900**
   (desktop), with Playwright, Claude Preview or the Claude in Chrome extension.
3. For each, record:
   - page errors and console errors (must be none);
   - `document.documentElement.scrollWidth` at or under the window width (no
     sideways scroll on a phone);
   - the thing the change was for, counted from the page (rows, cards,
     slips, a line of text), with a fresh query after each re-render;
   - a screenshot, looked at, not just saved.
4. Exercise what a user clicks: search, Show more, Log bet, Log parlay, Track,
   the sort and league controls. Confirm a logged bet reaches localStorage.
5. **New CSS rules that new markup depends on:** load the page once with the
   previous `board.css` (`git show origin/main~1:board.css`) served in its place.
   The `.stale` reload line must appear. Browsers keep these files for ten
   minutes, and a new page with an old stylesheet renders as bare text.
6. Check each new class name against `board.css` first: a name already in use
   (`.scard` was the cheat-sheet card) styles both.

Read DESIGN.md before judging a screenshot: tokens, no glows, no zero-offset
shadows, no gradients.

## 4. Model changes

Anything that changes a chance, a projection or a pick (nba.js, nfl.js,
props.js siteChance or tierOf, pools, constants):

- the README rule for every model change: fit on one window, validate on
  another; Brier better on both; paired Δ/SE ≤ −2 on the validation window;
  no calibration band (15+ rows) worse by more than 3 points on either;
- and measure it at the **books' lines on every offered prop**, not only at
  the model's own lines: rebuild the offers from the git history of the data
  files and grade them off the history. The replay at its own lines can look
  calibrated while the model is wrong at the lines people bet (2026-12-23);
- report the pick split (overs/unders) and hit rate against what the model
  said, by gap band.

A candidate that fails a rule is not shipped quietly: say which rule and by
how much, and ask.

## 5. After the merge

```bash
gh api "repos/dstray412/bethouse/actions/runs?branch=main&per_page=4" \
  --jq '.workflow_runs[]|[.name,.status,.conclusion,.head_sha[0:7]]|@tsv'
curl -s https://dstray412.github.io/bethouse/<changed file> | grep -c '<string from the change>'
```

CI and "pages build and deployment" both green on the merge commit, and the
live file carries the change. If the deploy failed on a GitHub outage, re-run
it (`gh run rerun <id> --failed`); the clock does this too on game days.

## 6. The report

End with, in this order:

- **Gate:** tests N / pass N / fail 0 / skipped 0, secret scan ran or why not.
- **Pages:** which pages, which widths, errors (none), what was counted, the
  screenshots.
- **Model:** windows, Brier, Δ/SE, worst band, pick split. Or "no model change".
- **Live:** CI and deploy on `<sha>`, live file checked. Or "not merged yet".
- **Not run:** anything skipped, and why.
