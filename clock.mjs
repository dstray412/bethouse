#!/usr/bin/env node
/*
 * BetHouse — clock.mjs
 * The game-day clock: one long job that keeps time and starts the
 * refresh workflows when they are due.
 *
 *   node clock.mjs            run the loop (in .github/workflows/clock.yml)
 *   node clock.mjs --dry      print what it would start now, and stop
 *
 * WHY THIS EXISTS
 * ---------------
 * The refresh workflows are on cron schedules, and GitHub does not keep
 * them: props.yml asks for a run an hour on game days and got 30 runs in
 * 14 days (2026-11-27 to 12-10), two to five a day at times nobody
 * chose. So the "close" on a pick was a price from two hours out at the
 * median, no NFL close was ever read within 30 minutes of a kickoff, and
 * the NFL board was a day old on a Sunday. A schedule cannot be made
 * reliable from inside a schedule. A job that is already running can
 * keep time itself, and a workflow started by workflow_dispatch starts
 * within seconds. So this is the one thing a schedule has to manage to
 * start, a few times a day; from then on it sleeps, wakes every five
 * minutes, and dispatches.
 *
 * THE RULES (plan, pure and tested)
 *   1. A closing read: with a start 6 to 25 minutes away and no prices
 *      read for that league in the last 15 minutes, read them
 *      (props.yml). The record counts a close as a closing line only
 *      when it was read within 30 minutes of the start (props.js
 *      NEAR_CLOSE).
 *   2. A board on a game day: with a start inside 8 hours, the NFL board
 *      is rebuilt when it is two hours old and the NBA's when it is an
 *      hour old; never with a start inside 40 minutes, so a rebuild is
 *      not in the queue when the closing read is due.
 *   3. Prices on a game day: once an hour, and never inside 12 minutes
 *      of a board dispatch: a pick is only logged from prices read after
 *      the board they are compared with (track-props.mjs). The NBA's
 *      board workflow reads its own prices, so for the NBA rule 2 covers
 *      this one.
 *   4. One dispatch a tick, a close first. The refresh workflows share
 *      one concurrency group, which keeps one waiting run: two started
 *      together would drop one.
 *   5. A board in season that lists no game still to start (last night's
 *      NBA slate) is rebuilt, at most every three hours, so the clock can
 *      see the next slate without waiting on that board's own cron.
 *   6. Nothing starting inside 14 hours: stop, and start no successor.
 *      The next scheduled tick that GitHub does run starts a new clock.
 *
 * A job may run six hours. This one stops after five and a quarter and,
 * if rule 6 says there is still something ahead, dispatches itself.
 * It commits nothing and fetches nothing: it reads the two board files
 * in the checkout (pulled each tick) for the start times.
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import Nav from "./nav.js";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const MIN = 60e3, HOUR = 60 * MIN;
/* Minutes. A choice, each with its reason in the header. */
export const CLOCK = { tick: 5, closeFrom: 25, closeTo: 6, closeGap: 15, gameDay: 8 * 60, nflBoard: 120, nbaBoard: 60, boardQuiet: 40, props: 60, afterBoard: 12, horizon: 14 * 60, life: 315, empty: 180 };

/** The starts still ahead on a board file, as times. */
export function startsOf(D, now) {
  return ((D && D.games) || []).filter((g) => g && !g.completed).map((g) => Date.parse(g.date)).filter((t) => Number.isFinite(t) && t > now).sort((a, b) => a - b);
}

/**
 * What to start now. `starts` is each league's starts still ahead;
 * `last` is when each kind of run was last dispatched (0 for never).
 * Returns at most one dispatch, and whether anything is near enough to
 * keep the clock alive. Pure.
 */
export function plan(now, starts, last, inSeason) {
  const mins = (t) => (t - now) / MIN, since = (t) => (now - (t || 0)) / MIN;
  const leagues = [
    { id: "nfl", board: "refresh-nfl.yml", every: CLOCK.nflBoard, ownProps: false },
    { id: "nba", board: "refresh-nba.yml", every: CLOCK.nbaBoard, ownProps: true },
  ];
  const all = leagues.flatMap((l) => starts[l.id] || []);
  const alive = all.some((t) => mins(t) > 0 && mins(t) <= CLOCK.horizon);
  const closing = (l) => (starts[l.id] || []).some((t) => mins(t) >= CLOCK.closeTo && mins(t) <= CLOCK.closeFrom);
  const anyClosing = all.some((t) => mins(t) > 0 && mins(t) <= CLOCK.boardQuiet);
  const gameDay = (l) => (starts[l.id] || []).some((t) => mins(t) > 0 && mins(t) <= CLOCK.gameDay);
  for (const l of leagues) {
    /* The NBA's board run reads prices too, so either counts as its last read. */
    const read = Math.max(last[l.id + "Props"] || 0, l.ownProps ? last[l.id + "Board"] || 0 : 0);
    if (closing(l) && since(read) >= CLOCK.closeGap) return { alive, dispatch: [{ workflow: "props.yml", league: l.id, why: "close" }] };
  }
  for (const l of leagues) {
    if (gameDay(l) && !anyClosing && since(last[l.id + "Board"]) >= l.every) return { alive, dispatch: [{ workflow: l.board, league: l.id, why: "board" }] };
  }
  /* A board with nothing still to start (last night's NBA slate, a football week that is over) tells the clock nothing about tomorrow: in season, rebuild it, at most every CLOCK.empty minutes. `inSeason` is the calendar's word (nav.js), per league; without it nothing is assumed. */
  for (const l of leagues) {
    if (inSeason && inSeason[l.id] && !(starts[l.id] || []).length && since(last[l.id + "Board"]) >= CLOCK.empty) return { alive, dispatch: [{ workflow: l.board, league: l.id, why: "empty" }] };
  }
  for (const l of leagues) {
    if (l.ownProps || !gameDay(l)) continue;
    if (since(last[l.id + "Props"]) >= CLOCK.props && since(last[l.id + "Board"]) >= CLOCK.afterBoard) return { alive, dispatch: [{ workflow: "props.yml", league: l.id, why: "hourly" }] };
  }
  return { alive, dispatch: [] };
}

/**
 * The NBA pregame capture (capture-nba-pregame.mjs, 2026-12-23): for two
 * weeks, each NBA game's pregame view is saved twice, early (35 to 55
 * minutes out) and late (8 to 20 minutes out), so the study can see what
 * was known about minutes before each tip. `captured` holds "id|why" for
 * the ones already started. Returns what is due now. Pure.
 */
export const CAPTURE = { until: "2027-01-07T08:00:00Z", early: [35, 55], late: [8, 20], workflow: "capture-nba.yml" };
export function pregameDue(now, games, captured) {
  if (!(now < Date.parse(CAPTURE.until))) return [];
  const out = [];
  for (const g of games || []) {
    if (!g || g.completed) continue;
    const m = (Date.parse(g.date) - now) / MIN;
    for (const why of ["early", "late"]) {
      const [lo, hi] = CAPTURE[why];
      if (m >= lo && m <= hi && !captured.has(`${g.id}|${why}`)) out.push({ id: String(g.id), why });
    }
  }
  return out;
}

/**
 * Whether this run should stop because another clock is keeping time:
 * the other run, or null. Of two that start together exactly one stops:
 * the one created later, the higher run id on a tie. A run older than a
 * clock's life is finishing its handover and does not count. Pure.
 */
export function standDown(runs, selfId, now) {
  const me = (runs || []).find((r) => String(r.databaseId) === String(selfId));
  const mine = me ? Date.parse(me.createdAt) : now;
  return (runs || []).find((r) => {
    if (String(r.databaseId) === String(selfId)) return false;
    const at = Date.parse(r.createdAt);
    if (!Number.isFinite(at) || now - at >= CLOCK.life * MIN) return false;
    return at < mine || (at === mine && Number(r.databaseId) < Number(selfId));
  }) || null;
}

/**
 * The Pages deploy to re-run, or null (2026-12-18: a deploy failed on a
 * minute's network blip and the site stayed an hour behind). `runs` is
 * `gh run list` newest first. Only the newest deploy counts, since a later
 * one carries everything an earlier one would have; it is re-run while it
 * has failed fewer than three times, and a deploy that keeps failing is
 * left for a person. Pure.
 */
export const PAGES = "pages build and deployment";
export function redeploy(runs) {
  const newest = (runs || []).find((r) => r.name === PAGES);
  if (!newest || newest.status !== "completed" || newest.conclusion !== "failure") return null;
  return Number(newest.attempt) < 3 ? newest.databaseId : null;
}

/**
 * The watcher (clock.mjs --watch, watch-clock.yml). 2026-12-23: a clock's
 * runner was lost ("The hosted runner lost communication with the server")
 * and nothing replaced it for an hour, since GitHub keeps this repository's
 * hourly schedule only a few times a day. The watcher is a second long job
 * on its own runner that restarts a clock which died; the clock restarts a
 * watcher which died. Two runners lost at once is what it takes to stop both.
 */
export const WATCH = { tick: 5, life: 330, maxFailures: 3, failureWindow: 60 };

/**
 * What the watcher does now: "wait", "restart" or "stop". `runs` is
 * `gh run list --workflow clock.yml` newest first; `alive` is plan()'s word
 * that a game starts inside the clock's horizon. A clock running or queued
 * is waited on. With no game due the watcher's job is done. A clock that a
 * person cancelled stays cancelled, and three failures inside an hour are a
 * bug for a person, not a lost runner. Pure.
 */
export function watchAction(runs, now, alive) {
  const list = runs || [];
  if (list.some((r) => r.status === "in_progress" || r.status === "queued" || r.status === "waiting" || r.status === "pending")) return "wait";
  if (!alive) return "stop";
  const done = list.filter((r) => r.status === "completed");
  if (done[0] && done[0].conclusion === "cancelled") return "stop";
  const recent = done.filter((r) => r.conclusion === "failure" && now - Date.parse(r.createdAt) < WATCH.failureWindow * MIN);
  if (recent.length >= WATCH.maxFailures) return "stop";
  return "restart";
}

/** Whether the clock should start a watcher: none running or queued. Pure. */
export function watcherNeeded(runs) {
  return !(runs || []).some((r) => r.status === "in_progress" || r.status === "queued" || r.status === "waiting" || r.status === "pending");
}

function readGlobal(file, name) {
  const f = path.join(DIR, file);
  if (!fs.existsSync(f)) return null;
  /* Parsed, never run: this job holds a token that can start workflows, and a data file is data. The fetchers write `window.X = <JSON>;`. */
  try {
    const m = new RegExp("window\\." + name + "\\s*=\\s*(\\{[\\s\\S]*\\})\\s*;?\\s*$").exec(fs.readFileSync(f, "utf8"));
    return m ? JSON.parse(m[1]) : null;
  } catch { return null; }
}
const boards = (now) => ({ nfl: startsOf(readGlobal("nfl-data.js", "BetHouseNFLData"), now), nba: startsOf(readGlobal("nba-data.js", "BetHouseNBAData"), now) });
const sh = (cmd, args) => execFileSync(cmd, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const dry = process.argv.includes("--dry");
  const began = Date.now();
  /* Never dispatched by this run: a board the file says is fresh needs no rebuild, so the files' own stamps seed the state. */
  const stamp = (file, name) => { const D = readGlobal(file, name); const t = D ? Date.parse(D.generated || D.fetched) : NaN; return Number.isFinite(t) ? t : 0; };
  const last = { nflBoard: stamp("nfl-data.js", "BetHouseNFLData"), nbaBoard: stamp("nba-data.js", "BetHouseNBAData"), nflProps: stamp("nfl-props.js", "BetHouseNFLProps"), nbaProps: stamp("nba-props.js", "BetHouseNBAProps") };
  /* The calendar's word on which leagues are playing (nav.js, the one the nav's season dot reads). */
  const season = (now) => ({ nfl: Nav.inSeason("nfl.html", new Date(now)) === true, nba: Nav.inSeason("nba.html", new Date(now)) === true });
  if (dry) { console.log(JSON.stringify(plan(began, boards(began), last, season(began)))); return; }
  if (process.argv.includes("--watch")) return watch(began, last, season);
  /* One clock at a time. Another run of this workflow that began inside a clock's lifetime is that clock; this one is not needed. */
  try {
    const runs = JSON.parse(sh("gh", ["run", "list", "--workflow", "clock.yml", "--status", "in_progress", "--json", "databaseId,createdAt"]));
    const other = standDown(runs, process.env.GITHUB_RUN_ID, began);
    if (other) { console.log(`another clock is running (run ${other.databaseId}); stopping.`); return; }
  } catch (e) { console.log(`could not list runs (${String(e.message).split("\n")[0]}); carrying on.`); }
  const captured = new Set();
  for (;;) {
    const now = Date.now();
    try { sh("git", ["pull", "--quiet", "--ff-only", "origin", "main"]); } catch { /* a missed pull is a tick on slightly old start times */ }
    const p = plan(now, boards(now), last, season(now));
    for (const d of p.dispatch) {
      const args = ["workflow", "run", d.workflow].concat(d.workflow === "props.yml" ? ["-f", `league=${d.league}`] : []);
      let started = false;
      try { sh("gh", args); started = true; console.log(`${new Date(now).toISOString()} started ${d.workflow} (${d.league}, ${d.why})`); }
      catch (e) { console.log(`${new Date(now).toISOString()} could not start ${d.workflow}: ${String(e.message).split("\n")[0]}`); }
      /* A failed dispatch is marked too, so a workflow that will not start is not retried every five minutes; except a closing read, whose window is twenty minutes long and is tried again on the next tick. */
      if (started || d.why !== "close") last[d.league + (d.workflow === "props.yml" ? "Props" : "Board")] = now;
    }
    /* A Pages deploy that failed (a runner that could not reach github.com) leaves the site behind its data; re-run it. */
    try {
      const id = redeploy(JSON.parse(sh("gh", ["run", "list", "--limit", "20", "--json", "databaseId,name,status,conclusion,attempt"])));
      if (id) { sh("gh", ["run", "rerun", String(id), "--failed"]); console.log(`${new Date(now).toISOString()} re-ran the failed Pages deploy (run ${id}).`); }
    } catch (e) { console.log(`could not check the Pages deploy: ${String(e.message).split("\n")[0]}`); }
    /* The NBA pregame capture runs in its own concurrency group, so it never takes the refresh group's one waiting place. */
    const due = pregameDue(now, (readGlobal("nba-data.js", "BetHouseNBAData") || {}).games, captured);
    for (const why of ["early", "late"]) {
      const ids = due.filter((d) => d.why === why).map((d) => d.id);
      if (!ids.length) continue;
      try { sh("gh", ["workflow", "run", CAPTURE.workflow, "-f", `games=${ids.join(",")}`, "-f", `why=${why}`]); console.log(`${new Date(now).toISOString()} started ${CAPTURE.workflow} (${why}: ${ids.join(",")})`); }
      catch (e) { console.log(`${new Date(now).toISOString()} could not start ${CAPTURE.workflow}: ${String(e.message).split("\n")[0]}`); }
      for (const id of ids) captured.add(`${id}|${why}`);
    }
    if (!p.alive) { console.log("nothing starts inside the horizon; stopping."); return; }
    /* A clock that keeps time keeps a watcher, so a lost runner is replaced inside a tick or two (WATCH). */
    try {
      if (watcherNeeded(JSON.parse(sh("gh", ["run", "list", "--workflow", "watch-clock.yml", "--limit", "5", "--json", "status"])))) {
        sh("gh", ["workflow", "run", "watch-clock.yml"]); console.log(`${new Date(now).toISOString()} started the watcher.`);
      }
    } catch (e) { console.log(`could not check the watcher: ${String(e.message).split("\n")[0]}`); }
    if (now - began >= CLOCK.life * MIN) {
      try { sh("gh", ["workflow", "run", "clock.yml"]); console.log("handing over to a new clock."); } catch (e) { console.log(`could not hand over: ${String(e.message).split("\n")[0]}`); }
      return;
    }
    await sleep(CLOCK.tick * MIN);
  }
}

async function watch(began, last, season) {
  for (;;) {
    const now = Date.now();
    try { sh("git", ["pull", "--quiet", "--ff-only", "origin", "main"]); } catch { /* slightly old start times */ }
    let act = "wait";
    try {
      const runs = JSON.parse(sh("gh", ["run", "list", "--workflow", "clock.yml", "--limit", "10", "--json", "databaseId,createdAt,status,conclusion"]));
      act = watchAction(runs, now, plan(now, boards(now), last, season(now)).alive);
    } catch (e) { console.log(`${new Date(now).toISOString()} could not list clock runs: ${String(e.message).split("\n")[0]}`); }
    if (act === "stop") { console.log(`${new Date(now).toISOString()} no clock is needed now (or one is left for a person); stopping.`); return; }
    if (act === "restart") {
      try { sh("gh", ["workflow", "run", "clock.yml"]); console.log(`${new Date(now).toISOString()} no clock running while games are due: started one.`); }
      catch (e) { console.log(`${new Date(now).toISOString()} could not start a clock: ${String(e.message).split("\n")[0]}`); }
    }
    /* A watcher's own life is shorter than a job's six hours; the clock starts the next one. */
    if (now - began >= WATCH.life * MIN) { console.log("watcher's time is up; the clock starts the next."); return; }
    await sleep(WATCH.tick * MIN);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => { console.error(e.message); process.exit(1); });
}
