/*
 * BetHouse — track.test.mjs
 * The rules that make a forward record worth having.
 *
 * These are shared by baseball and the NFL now, which is the point: the rules
 * are identical across sports and this repo has been bitten four times by one
 * rule living in two files and drifting apart. One copy, tested once.
 *
 * A forward record is the only test a model cannot quietly pass by having
 * been tuned to the data. If these rules leak, it stops being that and
 * becomes another backtest with extra steps.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import * as core from "./track-core.mjs";

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "bethouse-track-"));

/* ---------------------------------------------------------------- *
 * Rule 2: pregame only, by the clock
 * ---------------------------------------------------------------- */

const T0 = Date.parse("2026-09-10T00:20:00.000Z");

test("startedAlready: a game before its kickoff has not started", () => {
  assert.equal(core.startedAlready("2026-09-10T00:20:00.000Z", T0 - 60_000), false);
});

test("startedAlready: kickoff itself counts as started", () => {
  /* At the moment of first pitch the outcome has begun. Recording then is
     recording a result, not a prediction. */
  assert.equal(core.startedAlready("2026-09-10T00:20:00.000Z", T0), true);
  assert.equal(core.startedAlready("2026-09-10T00:20:00.000Z", T0 + 1), true);
});

test("startedAlready: an unreadable time counts as started", () => {
  /* Default-closed, and the asymmetry is the reason. A refused prediction
     costs one row. A post-hoc prediction corrupts the record it is supposed
     to be evidence for, and nothing downstream can tell the difference
     afterwards. */
  for (const bad of [undefined, null, "", "kickoff", "not a date", {}]) {
    assert.equal(core.startedAlready(bad, T0), true, `${JSON.stringify(bad)} must be refused`);
  }
});

test("startedAlready: a status string cannot override the clock", () => {
  /* Baseball's "Completed Early" read as bettable for five hours and put 90
     post-hoc rows into the record. This function takes no status at all, by
     design: there is nothing to misread. */
  assert.equal(core.startedAlready.length <= 2, true, "takes only a time and a now");
});

/* ---------------------------------------------------------------- *
 * The day file
 * ---------------------------------------------------------------- */

test("loadDay: a day never recorded reads as empty, not as an error", () => {
  const dir = tmp();
  const d = core.loadDay(dir, "2026-09-10");
  assert.equal(d.date, "2026-09-10");
  assert.deepEqual(d.predictions, []);
  assert.equal(d.graded, false);
});

test("loadDay: a corrupt file reads as empty rather than taking the run down", () => {
  /* A refresh that dies on one unreadable day stops recording every other
     day too. Losing one file is recoverable; losing the pipeline is not. */
  const dir = tmp();
  fs.writeFileSync(path.join(dir, "2026-09-10.json"), "{ not json");
  assert.deepEqual(core.loadDay(dir, "2026-09-10").predictions, []);
});

test("loadDay: a file missing its predictions array still reads", () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, "2026-09-10.json"), JSON.stringify({ date: "2026-09-10" }));
  assert.deepEqual(core.loadDay(dir, "2026-09-10").predictions, []);
});

test("saveDay then loadDay returns exactly what went in", () => {
  const dir = tmp();
  const day = {
    date: "2026-09-10",
    week: 1,
    predictions: [{ gameId: "1", playerId: "2", prop: "td", prob: 0.42 }],
    graded: false,
  };
  core.saveDay(dir, day);
  assert.deepEqual(core.loadDay(dir, "2026-09-10"), day);
});

test("saveDay writes the format the committed files already have", () => {
  /* Indent 1, no trailing newline. Not taste: writing anything else makes
     every scheduled refresh reformat the whole file, so an 18,000-line diff
     lands on top of whatever actually changed. */
  const dir = tmp();
  core.saveDay(dir, { date: "2026-09-10", predictions: [], graded: false });
  const raw = fs.readFileSync(path.join(dir, "2026-09-10.json"), "utf8");
  assert.equal(raw, JSON.stringify({ date: "2026-09-10", predictions: [], graded: false }, null, 1));
  assert.equal(raw.endsWith("}"), true, "no trailing newline");
});

test("listDays: only dated files, and in order", () => {
  const dir = tmp();
  for (const n of ["2026-09-17.json", "2026-09-10.json", "record.js", "notes.txt", "2026-9-1.json"]) {
    fs.writeFileSync(path.join(dir, n), "{}");
  }
  assert.deepEqual(core.listDays(dir), ["2026-09-10", "2026-09-17"]);
});

test("listDays: a directory that does not exist yet is empty, not a crash", () => {
  assert.deepEqual(core.listDays(path.join(tmp(), "nope")), []);
});

/* ---------------------------------------------------------------- *
 * The arithmetic
 * ---------------------------------------------------------------- */

test("evaluate: bias is what the model said minus what happened", () => {
  const rows = [
    { prob: 0.8, actual: 1 },
    { prob: 0.8, actual: 0 },
    { prob: 0.6, actual: 1 },
    { prob: 0.6, actual: 1 },
  ];
  const e = core.evaluate(rows);
  assert.equal(e.n, 4);
  assert.ok(Math.abs(e.meanP - 0.7) < 1e-12);
  assert.ok(Math.abs(e.meanA - 0.75) < 1e-12);
  /* Positive bias means the model promised more than it delivered. */
  assert.ok(Math.abs(e.bias - -0.05) < 1e-12);
});

test("evaluate: nothing graded yet returns nothing, not a zero record", () => {
  assert.equal(core.evaluate([]), null);
});

test("evaluate: a bucket too thin to mean anything is not reported", () => {
  /* Fifteen is already generous. A calibration row built on three outcomes
     invites reading noise as a finding, which is the failure this whole
     record exists to avoid. */
  const rows = [];
  for (let i = 0; i < 14; i++) rows.push({ prob: 0.75, actual: 1 });
  for (let i = 0; i < 20; i++) rows.push({ prob: 0.35, actual: 0 });
  const e = core.evaluate(rows);
  assert.deepEqual(e.buckets.map((b) => b.lo.toFixed(1)), ["0.3"]);
});

test("evaluate: Brier is the mean square error, so a certainty that lands is 0", () => {
  assert.equal(core.evaluate([{ prob: 1, actual: 1 }]).brier, 0);
  assert.equal(core.evaluate([{ prob: 0, actual: 1 }]).brier, 1);
});

/* ---------------------------------------------------------------- *
 * The report
 * ---------------------------------------------------------------- */

test("report: an empty record says so and returns nothing to publish", () => {
  const dir = tmp();
  const logs = [];
  const real = console.log;
  console.log = (...a) => logs.push(a.join(" "));
  try {
    assert.equal(core.report(dir, [{ id: "td", label: "Anytime touchdown" }]), null);
  } finally {
    console.log = real;
  }
  assert.match(logs.join("\n"), /No graded predictions yet/);
});

test("report: ungraded rows are counted by nobody", () => {
  /* A pending bet is not a 0. Letting it near the arithmetic would drag every
     average toward the floor and make an open week look like a losing one. */
  const dir = tmp();
  core.saveDay(dir, {
    date: "2026-09-10",
    predictions: [
      { prop: "td", prob: 0.5, actual: 1 },
      { prop: "td", prob: 0.5, actual: 0 },
      { prop: "td", prob: 0.9 },            // still pending
    ],
    graded: false,
  });
  const real = console.log;
  console.log = () => {};
  let out;
  try {
    out = core.report(dir, [{ id: "td", label: "Anytime touchdown" }]);
  } finally {
    console.log = real;
  }
  assert.equal(out.total, 2);
  assert.equal(out.props.td.n, 2);
  assert.equal(out.props.td.predicted, 50);
  assert.equal(out.props.td.actual, 50);
});

test("report: each prop carries its calibration bands, one per 10-point band with 15 or more graded calls, for the board's featured strip", () => {
  const dir = tmp();
  // 20 calls at 0.62 of which 13 hit (65%), and 5 at 0.3: the first is a band, the second is too few.
  const preds = Array.from({ length: 20 }, (_, i) => ({ prop: "td", prob: 0.62, actual: i < 13 ? 1 : 0 }))
    .concat(Array.from({ length: 5 }, () => ({ prop: "td", prob: 0.3, actual: 0 })));
  core.saveDay(dir, { date: "2026-09-10", predictions: preds, graded: true });
  const real = console.log; console.log = () => {};
  let out;
  try { out = core.report(dir, [{ id: "td", label: "Anytime touchdown" }]); } finally { console.log = real; }
  assert.deepEqual(out.props.td.bands, [{ lo: 60, n: 20, predicted: 62, actual: 65 }], "the 60-70 band is not the record's own figures");
  // A call at exactly a decile (0.3) belongs to the band it names, and a call at exactly 1 to the top band: no float drift, no eleventh band.
  const edge = tmp();
  core.saveDay(edge, { date: "2026-09-10", predictions: Array.from({ length: 15 }, () => ({ prop: "td", prob: 0.3, actual: 0 })).concat(Array.from({ length: 15 }, () => ({ prop: "td", prob: 1, actual: 1 }))), graded: true });
  console.log = () => {};
  try { out = core.report(edge, [{ id: "td", label: "Anytime touchdown" }]); } finally { console.log = real; }
  assert.deepEqual(out.props.td.bands.map((b) => b.lo), [30, 90], "a decile edge drifted into the band below, or a call at 1 made an eleventh band");
  // Below 15 calls in every band there is no table, and no key.
  const dir2 = tmp();
  core.saveDay(dir2, { date: "2026-09-10", predictions: preds.slice(0, 10), graded: true });
  console.log = () => {};
  try { out = core.report(dir2, [{ id: "td", label: "Anytime touchdown" }]); } finally { console.log = real; }
  assert.equal("bands" in out.props.td, false);
});

/* ------------------------------------------------------------------ *
 * Grading a side against the score and the closing line
 *
 * Oracle: how a book settles the bet. Home covers iff margin + spread > 0
 * and pushes at zero; over wins iff points > total and pushes at equal;
 * the moneyline settles on the winner and a tie is void. Closing line
 * value is measured in points in the pick's favour: a home pick at -3
 * that closes -4.5 gained 1.5, an over at 44.5 that closes 46 gained 1.5.
 * ------------------------------------------------------------------ */
import { gradeGamePick } from "./track-football.mjs";

const score = (home, away) => ({ homeScore: home, awayScore: away });

test("gradeGamePick: a home spread pick covers, pushes, or loses by the grading rule", () => {
  const pick = { prop: "spread", side: "home", line: -3 };
  assert.equal(gradeGamePick(pick, score(24, 20)).actual, 1);   // margin 4 + (-3) > 0
  assert.equal(gradeGamePick(pick, score(23, 20)).push, true);  // exactly 3
  assert.equal(gradeGamePick(pick, score(21, 20)).actual, 0);
});

test("gradeGamePick: an away spread pick is the mirror", () => {
  const pick = { prop: "spread", side: "away", line: -3 };
  assert.equal(gradeGamePick(pick, score(21, 20)).actual, 1);
  assert.equal(gradeGamePick(pick, score(24, 20)).actual, 0);
});

test("gradeGamePick: totals", () => {
  assert.equal(gradeGamePick({ prop: "total", side: "over", line: 44.5 }, score(24, 21)).actual, 1);
  assert.equal(gradeGamePick({ prop: "total", side: "under", line: 44.5 }, score(24, 21)).actual, 0);
  assert.equal(gradeGamePick({ prop: "total", side: "over", line: 45 }, score(24, 21)).push, true);
});

test("gradeGamePick: the moneyline settles on the winner and a tie is void", () => {
  assert.equal(gradeGamePick({ prop: "ml", side: "away" }, score(20, 24)).actual, 1);
  assert.equal(gradeGamePick({ prop: "ml", side: "home" }, score(20, 24)).actual, 0);
  assert.equal(gradeGamePick({ prop: "ml", side: "home" }, score(20, 20)).push, true);
  /* The anchored favourite (2026-11-24) is recorded under its own id and settles as a moneyline does. */
  assert.equal(gradeGamePick({ prop: "mlLine", side: "away" }, score(20, 24)).actual, 1);
  assert.equal(gradeGamePick({ prop: "mlLine", side: "home" }, score(20, 20)).push, true);
});

test("gradeGamePick: closing line value is points in the pick's favour", () => {
  const home = gradeGamePick({ prop: "spread", side: "home", line: -3 }, score(24, 20), { spread: -4.5 });
  assert.equal(home.clv, 1.5);
  const away = gradeGamePick({ prop: "spread", side: "away", line: -3 }, score(24, 20), { spread: -4.5 });
  assert.equal(away.clv, -1.5);
  const over = gradeGamePick({ prop: "total", side: "over", line: 44.5 }, score(24, 21), { total: 46 });
  assert.equal(over.clv, 1.5);
  const under = gradeGamePick({ prop: "total", side: "under", line: 44.5 }, score(24, 21), { total: 46 });
  assert.equal(under.clv, -1.5);
  // No closing line on record: graded, but no CLV to report.
  assert.equal(gradeGamePick({ prop: "spread", side: "home", line: -3 }, score(24, 20), null).clv, null);
});

/* ------------------------------------------------------------------ *
 * Settling the counting props
 *
 * Oracle: the book's rule. Over is strictly more than a half-number line,
 * so there is no push; a prop the tracker does not know is not settled.
 * ------------------------------------------------------------------ */
import { settlePlayer, boxScoreLines, snapshot } from "./track-football.mjs";
import { seasonLines } from "./fetch-football.mjs";
import nflModel from "./nfl.js";

test("seasonLines: what each defence allows of a stat, regressed toward the league over six games", () => {
  // Oracle: the touchdown factors' own formula, (allowed + 6 × league) / ((games + 6) × league).
  const games = [{
    home: { team: "A" }, away: { team: "B" },
    players: [
      { id: "1", name: "QB A", team: "A", pass: { att: 30, yds: 100 } },
      { id: "2", name: "QB B", team: "B", pass: { att: 30, yds: 300 } },
      { id: "3", name: "RB B", team: "B", rush: { att: 20, yds: 90 } },
      // A team code the schedule does not use: attributed to no defence, and out of the league total.
      { id: "4", name: "QB ?", team: "BBB", pass: { att: 30, yds: 999 } },
    ],
  }];
  const { teamFactors } = seasonLines(games, nflModel);
  // League passing per team-game is 400 / 2 = 200. A allowed 300, B allowed 100.
  assert.equal(teamFactors.A.allow.passyds, Number(((300 + 6 * 200) / (7 * 200)).toFixed(4)));
  assert.equal(teamFactors.B.allow.passyds, Number(((100 + 6 * 200) / (7 * 200)).toFixed(4)));
  // League rushing per team-game is 45. A allowed 90, B allowed nothing.
  assert.equal(teamFactors.A.allow.rushyds, Number(((90 + 6 * 45) / (7 * 45)).toFixed(4)));
  assert.equal(teamFactors.B.allow.rushyds, Number(((0 + 6 * 45) / (7 * 45)).toFixed(4)));
  assert.equal(teamFactors.A.allow.recyds, 1, "a stat nobody recorded is league average for everyone");
});

test("boxScoreLines: each ESPN block feeds its own fields, summed per athlete across blocks", () => {
  // Oracle: ESPN's summary shape, the keys fetch-football.mjs already reads.
  const summary = { boxscore: { players: [{ statistics: [
    { name: "passing", keys: ["completions/passingAttempts", "passingYards", "passingTouchdowns"],
      athletes: [{ athlete: { id: "1" }, stats: ["20/30", "251", "2"] }] },
    { name: "rushing", keys: ["rushingAttempts", "rushingYards", "rushingTouchdowns"],
      athletes: [{ athlete: { id: "1" }, stats: ["3", "12", "0"] }, { athlete: { id: "2" }, stats: ["18", "84", "1"] }] },
    { name: "receiving", keys: ["receptions", "receivingYards", "receivingTouchdowns"],
      athletes: [{ athlete: { id: "2" }, stats: ["5", "61", "1"] }, { athlete: {}, stats: ["1", "9", "0"] }] },
  ] }] } };
  const s = boxScoreLines(summary);
  assert.deepEqual(s.get("1"), { td: 0, recYds: 0, rushYds: 12, passYds: 251, recs: 0, played: true },
    "a passing touchdown is not the passer's anytime touchdown");
  assert.deepEqual(s.get("2"), { td: 2, recYds: 61, rushYds: 84, passYds: 0, recs: 5, played: true });
  assert.equal(s.size, 2, "an athlete without an id cannot be graded");
  assert.equal(boxScoreLines(null).size, 0);
});

test("settlePlayer: touchdowns, then each counting prop against its own field", () => {
  const line = { td: 1, recYds: 61, rushYds: 84, passYds: 251, recs: 5 };
  assert.equal(settlePlayer({ prop: "td" }, line), 1);
  assert.equal(settlePlayer({ prop: "td" }, { ...line, td: 0 }), 0);
  assert.equal(settlePlayer({ prop: "recyds", line: 60.5 }, line), 1);
  assert.equal(settlePlayer({ prop: "recyds", line: 61.5 }, line), 0);
  assert.equal(settlePlayer({ prop: "rushyds", line: 83.5 }, line), 1);
  assert.equal(settlePlayer({ prop: "passyds", line: 250.5 }, line), 1);
  assert.equal(settlePlayer({ prop: "passyds", line: 251.5 }, line), 0);
  assert.equal(settlePlayer({ prop: "recs", line: 4.5 }, line), 1);
  assert.equal(settlePlayer({ prop: "recs", line: 5.5 }, line), 0);
  assert.equal(settlePlayer({ prop: "spread", line: -3 }, line), null, "a game prop is not a player prop");
});

/* ------------------------------------------------------------------ *
 * The parlay forward record
 *
 * Oracle: the suggester itself (parlay.js) and a book's settlement: a
 * slip dies on the first miss, pays only when every leg hits, and voids
 * when a leg voids. Recorded pregame, first prediction wins, like every
 * other row.
 * ------------------------------------------------------------------ */
import { parlayCandidates, recordSuggestedParlays, gradeParlays, pickReturn } from "./track-football.mjs";

/* Oracle: a book's settlement of a one-unit moneyline bet. A row of favourites wins often and can still lose money, which is why the record reports the return and not only the wins (2026-11-24). */
test("pickReturn: one unit a pick at the price it was recorded at; favourites that win 2 of 3 at -200 break even", () => {
  const rows = [{ price: -200, actual: 1 }, { price: -200, actual: 1 }, { price: -200, actual: 0 }];
  assert.deepEqual(pickReturn(rows), { roi: 0, roiN: 3 });
  assert.deepEqual(pickReturn([{ price: 150, actual: 1 }, { price: -110, actual: 0 }]), { roi: 25, roiN: 2 });
  /* Rows without a price (everything before 2026-11-24, spreads, totals), pushes and ungraded rows are not bets it can settle. */
  assert.equal(pickReturn([{ actual: 1 }, { price: null, actual: 1 }, { price: -150, push: true }, { price: -150 }, { price: 0, actual: 1 }]), null);
  assert.deepEqual(pickReturn([{ actual: 1 }, { price: 100, actual: 1 }]), { roi: 100, roiN: 1 });
});
const close = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol, `${a} ≈ ${b}`);

const FUTURE = "2099-01-01T18:00Z", PAST = "2000-01-01T18:00Z";
const td = (gameId, playerId, team, prob, kickoff = FUTURE) => ({ gameId, playerId, name: "P" + playerId, team, prop: "td", prob, kickoff });

test("parlayCandidates: this day's rows on the eligible props whose game has not started", () => {
  const day = { predictions: [td("g1", "a", "X", 0.6), td("g1", "b", "Y", 0.5), td("g2", "c", "Z", 0.4, PAST),
    { gameId: "g1", playerId: "a", name: "Pa", team: "X", prop: "recyds", prob: 0.54, line: 60.5, kickoff: FUTURE },
    { gameId: "g3", playerId: "game", name: "B at A", team: "A", opp: "B", prop: "spread", side: "away", line: 3, prob: 0.5, kickoff: FUTURE },
    { gameId: "g3", playerId: "game", name: "B at A", team: "A", opp: "B", prop: "total", side: "under", line: 44.5, prob: 0.52, kickoff: FUTURE }] };
  const now = Date.parse("2050-01-01T00:00Z");
  const c = parlayCandidates(day, ["td"], now);
  assert.deepEqual(c.map((x) => x.key), ["g1|a|td", "g1|b|td"], "a started game and the other props are out");
  assert.deepEqual(c[0], { key: "g1|a|td", playerId: "a", gameId: "g1", team: "X", name: "Pa", prob: 0.6, prop: "td", line: null, side: null });
  const all = parlayCandidates(day, ["td", "recyds", "spread", "total"], now);
  assert.deepEqual(all.map((x) => x.key), ["g1|a|td", "g1|b|td", "g1|a|recyds", "g3|game|spread", "g3|game|total"]);
  assert.equal(all[3].team, "B", "a spread leg's team is the side it took");
  assert.equal(all[4].team, null, "a total is nobody's team");
  assert.equal(all[2].line, 60.5);
});

test("recordSuggestedParlays: slate slips of 3, 4 and 5 and a 3-leg slip per open game, first wins", () => {
  const day = { predictions: [
    td("g1", "a", "X", 0.6), td("g1", "b", "Y", 0.5), td("g1", "c", "X", 0.4),
    td("g2", "d", "Z", 0.55), td("g2", "e", "W", 0.3),
    td("g3", "f", "V", 0.45),
  ] };
  const lift = { game: 1, team: 0.85 };
  const added = recordSuggestedParlays(day, parlayCandidates(day, ["td"], 0), lift, "2026-09-09T00:00:00Z");
  assert.equal(added, 2, "a 3-leg slate slip and g1's slip; 4 and 5 legs need 4 and 5 games; g2 and g3 have too few legs");
  const slate = day.parlays.find((s) => s.scope === "slate");
  assert.deepEqual(slate.legs.map((l) => l.playerId), ["a", "d", "f"]);
  close(slate.prob, 0.6 * 0.55 * 0.45); assert.equal(slate.correlation, "none"); close(slate.adjusted, slate.prob);
  const g1 = day.parlays.find((s) => s.scope === "game");
  assert.equal(g1.gameId, "g1"); assert.deepEqual(g1.legs.map((l) => l.playerId), ["a", "b", "c"]);
  assert.equal(g1.correlation, "mixed", "two of three on one team"); close(g1.adjusted, 0.6 * 0.5 * 0.4, 1e-9);
  assert.equal(g1.tag, "all"); assert.match(g1.key, /\|all$/, "the key names the leg set the slip drew on");
  // Run again with a better leg now on the board: first prediction wins.
  day.predictions.push(td("g1", "z", "Y", 0.9));
  assert.equal(recordSuggestedParlays(day, parlayCandidates(day, ["td"], 0), lift), 0);
  assert.deepEqual(day.parlays.find((s) => s.scope === "game").legs.map((l) => l.playerId), ["a", "b", "c"]);
});

test("gradeParlays: dies on the first miss, cashes when every leg hits, voids with a voided leg", () => {
  const day = { predictions: [td("g1", "a", "X", 0.6), td("g1", "b", "Y", 0.5), td("g2", "c", "Z", 0.4), td("g3", "d", "V", 0.4)],
    parlays: [
      { key: "s1", legs: [{ gameId: "g1", playerId: "a", prop: "td" }, { gameId: "g2", playerId: "c", prop: "td" }] },
      { key: "s2", legs: [{ gameId: "g1", playerId: "a", prop: "td" }, { gameId: "g1", playerId: "b", prop: "td" }] },
      { key: "s3", legs: [{ gameId: "g1", playerId: "a", prop: "td" }, { gameId: "g3", playerId: "d", prop: "td" }] },
    ] };
  day.predictions[0].actual = 1; day.predictions[1].actual = 0; day.predictions[2].scratched = true;
  assert.equal(gradeParlays(day), 2, "s2 lost on b, s1 voided on c; s3 waits for d");
  assert.equal(day.parlays[1].actual, 0);
  assert.equal(day.parlays[0].scratched, true);
  assert.equal(day.parlays[2].actual, undefined, "an open leg keeps the slip open");
  day.predictions[3].actual = 1;
  assert.equal(gradeParlays(day), 1); assert.equal(day.parlays[2].actual, 1, "every leg hit");
  assert.equal(gradeParlays(day), 0, "nothing settles twice");
});

/* ------------------------------------------------------------------ *
 * The ladder
 *
 * A book prices a counting prop at many lines, not one, and since
 * 2026-09-21 the boards show every rung whose chance clears
 * DEFAULTS.ladderEdge. A rung shown on a page is a claim like any other,
 * so it is recorded before kickoff and graded afterwards.
 *
 * It rides on the projection-line row rather than becoming rows of its
 * own. One row per rung put 23,562 rows into a single college week and
 * took the record file to 7.5 MB against a 1 MB pre-commit limit, and
 * nine tenths of that was the same player, team and kickoff written out
 * again for each rung. The ladder is a dozen numbers; it is stored as a
 * dozen numbers.
 *
 * Oracle for the rungs below is arithmetic done by hand off the pool,
 * not the model's own output: a pool of [0.5, 1, 1.5, 2] rescaled to the
 * player's expectation gives four possible outcomes, so every rung's
 * chance is a quarter, a half or three quarters and can be counted.
 * ------------------------------------------------------------------ */
import { playerRows, ladderSummary, propsFor, report as footballReport } from "./track-football.mjs";

/* Four outcomes, evenly spaced around the projection. */
const POOL = [0.5, 1, 1.5, 2];
const LD = {
  teamFactors: { X: { off: 1, def: 1 }, Y: { off: 1, def: 1 } },
  usagePool: [],
  /* Receptions deliberately has no pool: a stat the fetcher could not
     build a pool for must produce no row at all rather than a guess. */
  pools: { recyds: POOL, rushrec: POOL },
};
/* 400 receiving yards in 4 games, shrunk over yardK=5 games toward
   yardPrior=25: (400 + 125) / 9 = 58.33. Rushing and passing are out on
   opportunity; rush+rec is the same 400 over (400 + 155) / 9 = 61.67. */
const LP = { id: 9, name: "R Ceiver", team: "X", opp: "Y", games: 4, tds: 3, carries: 0, targets: 40, recYds: 400, rushYds: 0, recs: 28, passAtt: 0, passYds: 0 };
const LG = { id: "g1", date: FUTURE, home: "X", away: "Y" };

test("playerRows: a counting prop's row carries the whole ladder, and stays one row", () => {
  const rows = playerRows(nflModel, LD, LP, LG);
  const rec = rows.filter((r) => r.prop === "recyds");
  assert.equal(rec.length, 1, "one row per stat, however many lines the book offers on it");
  assert.equal(rec[0].line, 58.5, "round(58.33) + 0.5");
  assert.equal(rec[0].prob, 0.5, "two of the four outcomes clear 58.5");

  /* Outcomes are 29.17, 58.33, 87.5, 116.67. Rungs at 10, 20 and 25 are
     certainties (4/4) and 125 and 150 are impossibilities (0/4); at
     ladderEdge = 0.02 neither is a price anyone can take, so neither is
     shown and neither is recorded. */
  assert.deepEqual(rec[0].ladder, { 30: 0.75, 40: 0.75, 50: 0.75, 60: 0.5, 70: 0.5, 80: 0.5, 90: 0.25, 100: 0.25 });
  assert.ok(rows.every((r) => r.rung === undefined), "a rung is never a row of its own");
});

test("playerRows: one player is at most one row per stat plus his touchdown", () => {
  /* The size rule, pinned. A row per rung was 23,562 rows for one college
     week; the ceiling here is six. */
  const rows = playerRows(nflModel, LD, LP, LG);
  assert.ok(rows.length <= Object.keys(nflModel.STATS).length + 1, `${rows.length} rows is too many`);
  const perProp = {};
  for (const r of rows) perProp[r.prop] = (perProp[r.prop] || 0) + 1;
  assert.deepEqual(Object.entries(perProp).filter(([, n]) => n > 1), [], "nothing is recorded twice");
});

test("playerRows: no ladder at all when the pool cannot price one", () => {
  /* A pool of a single ratio answers every rung with 0 or 1, and neither
     is a price anyone can take. The row then carries no ladder field
     rather than an empty one: nothing was offered, which is a different
     fact from a ladder of nothing. */
  const one = { ...LD, pools: { recyds: [1] } };
  const rec = playerRows(nflModel, one, LP, LG).filter((r) => r.prop === "recyds");
  assert.equal(rec.length, 1);
  assert.equal("ladder" in rec[0], false);
  assert.equal(playerRows(nflModel, LD, LP, LG).filter((r) => r.prop === "recs").length, 0, "no pool, no row");
});

test("playerRows: nothing here knows how many stats there are", () => {
  /* rushrec was added to the stat table without touching this file. If the
     tracker held its own list of props, these rows would not exist. */
  const rows = playerRows(nflModel, LD, LP, LG);
  const rr = rows.filter((r) => r.prop === "rushrec");
  assert.equal(rr.length, 1);
  // Outcomes 30.83, 61.67, 92.5, 123.33 against a projection of 61.67.
  assert.deepEqual(rr[0].ladder, { 40: 0.75, 50: 0.75, 60: 0.75, 70: 0.5, 80: 0.5, 90: 0.5, 100: 0.25 });
  assert.equal(rows.filter((r) => r.prop === "rushyds").length, 0, "no carries, no row");
  const ids = propsFor(nflModel).map((p) => p.id);
  for (const stat of Object.keys(nflModel.STATS)) assert.ok(ids.includes(stat), `${stat} is reported`);
});

test("playerRows: the key stays the three-part one, and a second snapshot adds nothing", () => {
  const rows = playerRows(nflModel, LD, LP, LG);
  const keys = rows.map((r) => r.key);
  assert.equal(new Set(keys).size, keys.length, "rule 1 needs one key per claim");
  assert.deepEqual(keys.filter((k) => k.startsWith("g1|9|recyds")), ["g1|9|recyds"]);
  // Rule 1: a second snapshot of the same week adds nothing.
  const seen = new Set(keys);
  assert.equal(playerRows(nflModel, LD, LP, LG).filter((r) => !seen.has(r.key)).length, 0);
});

test("playerRows: a levelled pool is a pool, not an empty one", () => {
  /* The fetcher keeps each pool game's expectation beside its ratio
     ({exp, ratio}) so a projection is priced off games near its own
     level. The shape has no `.length`, so a truthiness check on one reads
     a full pool as empty and silently drops every row the board shows --
     an empty board looks like a quiet week rather than like a bug.
     `M.poolSize` is the one question to ask of either shape. */
  const levelled = nflModel.sortedPool([50, 55, 60, 65], POOL);
  assert.equal(nflModel.poolSize(levelled), 4);
  assert.equal(levelled.length, undefined, "nothing here may ask a pool for its length");

  const LL = { ...LD, pools: { recyds: levelled, rushrec: levelled } };
  /* poolWindow (1500) exceeds four games, so every game is in the window
     and the two shapes must price identically. */
  assert.deepEqual(playerRows(nflModel, LL, LP, LG), playerRows(nflModel, LD, LP, LG));

  // A levelled pool with nothing in it is still empty.
  const empty = { ...LD, pools: { recyds: nflModel.sortedPool([], []) } };
  assert.equal(playerRows(nflModel, empty, LP, LG).filter((r) => r.prop === "recyds").length, 0);
});

test("settlePlayer: rush + rec is both fields, and a rung settles at its own line", () => {
  // Oracle: the book's rule, against a box-score line of 84 rushing and 61 receiving.
  const line = { td: 1, recYds: 61, rushYds: 84, passYds: 251, recs: 5 };
  assert.equal(settlePlayer({ prop: "rushrec", line: 144.5 }, line), 1, "145 yards");
  assert.equal(settlePlayer({ prop: "rushrec", line: 145.5 }, line), 0);
  // A rung is settled by the same rule at the rung's own half-number.
  assert.equal(settlePlayer({ prop: "recyds", line: 60 - 0.5 }, line), 1);
  assert.equal(settlePlayer({ prop: "recyds", line: 70 - 0.5 }, line), 0);
  assert.equal(settlePlayer({ prop: "recs", line: 5 - 0.5 }, line), 1);
});

test("parlayCandidates: a rung is never a parlay leg", () => {
  /* The lift factors were measured on slips built from the boards'
     projection lines. A 90%-rung leg dropped into one would be priced by
     a number that measurement never saw. The ladder is a field on the
     row, so a candidate takes the line and leaves the rungs behind. */
  const day = { predictions: [
    { gameId: "g1", playerId: "a", name: "Pa", team: "X", prop: "recyds", line: 60.5, prob: 0.54, ladder: { 30: 0.9, 100: 0.1 }, kickoff: FUTURE },
  ] };
  const c = parlayCandidates(day, ["recyds"], Date.parse("2050-01-01T00:00Z"));
  assert.equal(c.length, 1);
  assert.deepEqual(c[0], { key: "g1|a|recyds", playerId: "a", gameId: "g1", team: "X", name: "Pa", prob: 0.54, prop: "recyds", line: 60.5, side: null });
  assert.equal("ladder" in c[0], false, "a leg is the line, never a rung");
});

test("ladderSummary: every rung is graded off the row's own box line", () => {
  /* Nothing new is stored to grade a rung: the row already carries the
     box-score line it was settled against, and a rung is that line
     against a different number. */
  const dir = tmp();
  const row = (playerId, recYds, extra = {}) => ({
    gameId: "g1", playerId, name: "P" + playerId, team: "X", prop: "recyds",
    line: 58.5, prob: 0.5, ladder: { 30: 0.8, 100: 0.2 }, kickoff: PAST,
    actual: recYds > 58.5 ? 1 : 0, result: { td: 0, recYds, rushYds: 0, passYds: 0, recs: 4 },
    ...extra,
  });
  core.saveDay(dir, { date: "2026-09-10", predictions: [
    /* 30 and 100 yards exactly. "30+" settles at 29.5, so 30 yards CASHES
       it -- the half number is the whole point of the rung, and settling
       at 30 instead would turn a winner into a loser. */
    row("9", 100),
    row("10", 30),
    // Recorded, not yet graded: counted by nobody, like every pending row.
    { gameId: "g1", playerId: "11", prop: "recyds", line: 58.5, prob: 0.5, ladder: { 30: 0.8 }, kickoff: PAST },
    // Half-written: a box line but no settlement. A rung is only ever as
    // graded as the row it rides on.
    { gameId: "g1", playerId: "12", prop: "recyds", line: 58.5, prob: 0.5, ladder: { 30: 0.8 }, kickoff: PAST,
      result: { td: 0, recYds: 90, rushYds: 0, passYds: 0, recs: 4 } },
  ], graded: false });

  const L = ladderSummary(dir, nflModel);
  // 100 clears both rungs; 30 clears 29.5 and misses 99.5.
  assert.deepEqual(L.stats.recyds.rungs.map((r) => [r.rung, r.n, r.predicted, r.actual, r.bias]), [
    [30, 2, 80, 100, -20],
    [100, 2, 20, 50, -30],
  ]);
  assert.equal(L.all.n, 4, "two graded rows, two rungs each; the other two are in nothing");
  // 0.8 against 1, 0.8 against 1, 0.2 against 1, 0.2 against 0.
  assert.equal(L.all.brier, 0.19);
  assert.equal(ladderSummary(tmp(), nflModel), null, "no rungs is nothing, not an empty table");
});

test("report: a row is one prediction however many rungs it carries", () => {
  const dir = tmp();
  const row = (playerId, recYds) => ({
    gameId: "g1", playerId, prop: "recyds", line: 58.5, prob: 0.5,
    ladder: { 30: 0.8, 100: 0.2 }, kickoff: PAST,
    actual: recYds > 58.5 ? 1 : 0, result: { td: 0, recYds, rushYds: 0, passYds: 0, recs: 4 },
  });
  core.saveDay(dir, { date: "2026-09-10", predictions: [row("9", 70), row("10", 20)], graded: true });

  const real = console.log;
  console.log = () => {};
  let out;
  try {
    out = footballReport({ recordDir: dir, label: "Test", fetcher: "f.mjs", tracker: "t.mjs", model: nflModel }, false);
  } finally {
    console.log = real;
  }
  assert.equal(out.total, 2, "two projection lines, not two lines and four rungs");
  assert.equal(out.props.recyds.n, 2);
  assert.equal(out.props.recyds.predicted, 50);
  assert.equal(out.ladder.all.n, 4);
  assert.equal(out.ladder.stats.recyds.label, "Receiving yards");
});

test("snapshot stamps each prediction with the model era it was made in; a day file's first era is never overwritten", () => {
  /* The snapshot's rule is "first prediction wins", so a day file spans builds. The stamp
     therefore lives on the row, beside recordedAt, and the day-level copy is the first seen.
     Driven through snapshot() itself against a two-player board on disk. */
  const dir = tmp();
  const dataFile = path.join(dir, "board.js");
  const game = { id: "g1", date: "2099-10-04T17:00:00Z", home: "KC", away: "LV" };
  const player = (id, team) => ({ id, name: "P" + id, team, opp: team === "KC" ? "LV" : "KC", pos: "RB", games: 4, tds: 2, carries: 60, targets: 8, rushYds: 300, recYds: 60 });
  const write = (model, players) => fs.writeFileSync(dataFile, `window.T = ${JSON.stringify({ season: 2026, week: 5, games: [game], players, model })};`);
  const league = { model: nflModel, recordDir: dir, dataFile: path.relative(path.dirname(new URL(import.meta.url).pathname), dataFile), dataGlobal: "T", fetcher: "f.mjs", tracker: "t.mjs" };
  write(undefined, [player(1, "KC")]);
  snapshot(league); // a build before the stamp existed
  write({ tdDecay: 1, tdRz: 0, tdScript: 0 }, [player(1, "KC"), player(2, "LV")]);
  snapshot(league);
  write({ tdDecay: 0.97, tdRz: 0, tdScript: 0 }, [player(1, "KC"), player(2, "LV"), player(3, "KC")]);
  snapshot(league);
  const day = core.loadDay(dir, "2099-10-04");
  const td = (id) => day.predictions.find((p) => p.playerId === String(id) && p.prop === "td");
  assert.deepEqual(day.model, { tdDecay: 1, tdRz: 0, tdScript: 0 }, "the first era on the file stays");
  assert.equal(td(1).model, undefined, "a row made before the stamp existed carries none, so it is not mislabelled");
  assert.deepEqual(td(2).model, { tdDecay: 1, tdRz: 0, tdScript: 0 }, "a row keeps the era that made it when a later build re-runs");
  assert.deepEqual(td(3).model, { tdDecay: 0.97, tdRz: 0, tdScript: 0 }, "a new row carries the era that made it");
});

/* Week by week (2026-12-10): the record page puts money first, a row a week. Oracle: pickReturn's own arithmetic on each week's rows. */
import { summarisePicks } from "./track-football.mjs";
test("summarisePicks: each kind of side with its weeks, a week the day its record file is named for, the return over the priced picks only", () => {
  const rows = [
    { prop: "spread", actual: 1, price: -110, day: "2026-11-26" }, { prop: "spread", actual: 0, price: -110, day: "2026-11-26" },
    { prop: "spread", actual: 1, price: 100, day: "2026-12-04" }, { prop: "spread", actual: 1, day: "2026-12-04" },
    { prop: "total", actual: 0, price: -110, day: "2026-12-04" },
  ];
  const out = summarisePicks(rows);
  assert.equal(out.spread.n, 4); assert.equal(out.spread.won, 3);
  assert.deepEqual(out.spread.weeks, [
    { week: "2026-11-26", n: 2, won: 1, rate: 50, roi: -4.5, roiN: 2 },
    { week: "2026-12-04", n: 2, won: 2, rate: 100, roi: 100, roiN: 1 }]);
  assert.deepEqual(out.total.weeks, [{ week: "2026-12-04", n: 1, won: 0, rate: 0, roi: -100, roiN: 1 }]);
  assert.equal(summarisePicks([]), null);
});

/* A slip's return (2026-12-10, the owner's ask): what a unit on it paid at the single-bet prices on file, multiplied.
   Oracle: a book's parlay arithmetic for legs in different games (the product of the decimal prices). */
import { parlayReturn } from "./track-football.mjs";
test("a suggested slip keeps each leg's price where one is on file, and its return is over the slips with every leg priced", () => {
  const day = { predictions: [
    { ...td("g1", "a", "X", 0.6), price: 150 }, { ...td("g2", "d", "Z", 0.55), price: -110 }, td("g3", "f", "V", 0.45),
  ] };
  const prices = { "g3|f|td": 200 };
  const cands = parlayCandidates(day, ["td"], 0, prices);
  assert.deepEqual(cands.map((c) => c.price), [150, -110, 200], "a prediction's own price, or the price file's");
  recordSuggestedParlays(day, cands, { game: 1, team: 1 }, "2026-09-09T00:00:00Z");
  assert.deepEqual(day.parlays[0].legs.map((l) => l.price), [150, -110, 200]);
  /* 2.5 x (1 + 100/110) x 3 = 14.318...: a unit returns 13.32 when it cashes and -1 when it does not; a slip with an unpriced leg is in neither. */
  const won = { ...day.parlays[0], actual: 1 }, lost = { ...day.parlays[0], actual: 0 };
  const bare = { legs: [{ price: 150 }, {}], actual: 1 };
  const r = parlayReturn([won, lost, bare, { ...won, actual: null }]);
  assert.equal(r.priced, 2);
  assert.ok(Math.abs(r.units - (2.5 * (1 + 100 / 110) * 3 - 1 - 1)) < 1e-9);
  assert.equal(parlayReturn([bare]), null);
  assert.deepEqual(parlayCandidates(day, ["td"], 0).map((c) => c.price), [150, -110, undefined], "no price file: only what the prediction carried");
});
