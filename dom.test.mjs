/*
 * BetHouse — dom.test.mjs
 * The gate that would have caught this session's design bugs.
 *
 * WHY THIS FILE EXISTS
 * --------------------
 * The suite had 202 tests and not one of them looked at a page. score.js,
 * edge.js and nfl.js were covered to the decimal place while the
 * three HTML boards -- the entire thing a user actually sees -- had no
 * coverage at all. A design review then found five defects on a fully green
 * suite, including two controls that rendered on every view and did nothing.
 * The gate and the failures did not overlap anywhere.
 *
 * WHAT THIS DOES NOT DO
 * ---------------------
 * It does not render anything. There is no jsdom, no headless browser, no
 * package.json, because "no build step, no server, no API key" is a real
 * property of this project and a test dependency would be the first crack
 * in it. Nor does it skip when a browser is missing: a gate that reports
 * success while quietly running nothing is worse than no gate.
 *
 * So it asserts SOURCE INVARIANTS instead -- the things that were actually
 * broken, in the form they were actually broken in. Every assertion below
 * is a regression test for a real defect, and each was checked against the
 * pre-fix source to confirm it fails there.
 *
 * Runtime behaviour (horizontal scroll, console errors, computed contrast)
 * stays in `/design-review`, which drives a real browser on demand.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync, readdirSync, mkdtempSync, writeFileSync, chmodSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const DIR = dirname(fileURLToPath(import.meta.url));
const BOARDS = ["index.html", "baseball.html", "nfl.html", "nba.html", "bets.html", "record.html", "teams.html", "consistency.html", "parlays.html", "slate.html"];
/* Every page: the nav's twelve plus the pages reached from a card (the game preview), which the site-wide rules cover and the nav rules do not. */
/* The two cheat-sheet pages are redirect stubs to teams.html since 2026-12-10: still a nav destination while the nav links them, but no page of their own (no nav, no stylesheet, no script). */
const STUBS = ["defence.html", "offence.html", "live.html"];
const PAGES = BOARDS.filter((f) => !STUBS.includes(f)).concat(["game.html"]);
const src = (f) => readFileSync(resolve(DIR, f), "utf8");

/*
 * Markup only, with <script> bodies removed.
 *
 * The first version of the duplicate-id check scanned raw source and
 * reported nfl.html as defining the id `why'+i+'` three times. That is a
 * JavaScript string concatenation appearing once per view renderer, not a
 * duplicated DOM id -- the regex was reading JS as if it were HTML. Style
 * blocks are deliberately KEPT, because the CSS assertions above need them.
 */
const markup = (f) => src(f).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");

/* ------------------------------------------------------------------ *
 * FINDING-001 — the hidden attribute must actually hide
 *
 * .ctl and .controls declare display:flex. An author style beats the UA
 * stylesheet's [hidden]{display:none} regardless of specificity, so
 * `el.hidden = true` silently did nothing: the Bases control sat on every
 * bet type and the NFL yardage control on two views of three, both inert.
 * ------------------------------------------------------------------ */

const SHEET = "board.css";

test("every board loads the one shared stylesheet, and none carries its own copy", () => {
  for (const f of PAGES) {
    const s = src(f);
    assert.match(s, /<link rel="stylesheet" href="board\.css">/, `${f} does not load ${SHEET}`);
    assert.doesNotMatch(s, /:root\s*\{/, `${f} defines its own :root tokens; they live in ${SHEET}`);
    const own = (s.match(/<style>[\s\S]*?<\/style>/g) || []).join("\n");
    // A page may override a shared rule by repeating its selector (bets pads
    // its segments, baseball's rows have more columns); what it may not do
    // is carry a copy of the sheet. These are the rules that mark a copy.
    for (const shared of [".who{", ".prob{", ".note{", ".gtitle{", "header{", ".logo{", ".why{"]) {
      assert.ok(!own.includes("\n" + shared), `${f} re-declares ${shared} in its own <style>; edit ${SHEET} instead`);
    }
  }
});

test("every board neutralises the hidden-attribute override", () => {
  {
    const f = SHEET;
    const css = src(f);
    assert.match(
      css,
      /\[hidden\]\s*\{\s*display\s*:\s*none\s*!important\s*\}/,
      `${f} is missing [hidden]{display:none!important} — any class that sets ` +
        `display will beat the attribute and leave dead controls on screen`,
    );
  }
});

test("nothing re-introduces a display rule that could outrank it", () => {
  // The !important above wins, but only while nothing else is !important.
  for (const f of PAGES) {
    const bad = src(f).match(/\.(ctl|controls)[^{]*\{[^}]*display\s*:[^;}]*!important/g);
    assert.equal(
      bad, null,
      `${f} declares display !important on .ctl/.controls, which would tie with ` +
        `the [hidden] rule and reopen FINDING-001`,
    );
  }
});

/* ------------------------------------------------------------------ *
 * FINDING-002 — prose needs a measure
 *
 * The paragraph carrying the calibration caveats ran 166 characters per
 * line against a 45-75 target. Long measure is the readability defect that
 * matters: past ~75 the eye loses the next line on the return sweep.
 * ------------------------------------------------------------------ */

test("the explanatory paragraph has a capped measure", () => {
  {
    const f = SHEET;
    const rule = src(f).match(/\.note\{[^}]*\}/);
    assert.ok(rule, `${f} has no .note rule`);
    assert.match(
      rule[0], /max-width\s*:\s*\d+ch/,
      `${f}: .note has no ch-based max-width, so it will run the full column ` +
        `width — this is how it reached 166 characters per line`,
    );
  }
});

test("the measure cap is set in ch, and low enough to mean it", () => {
  /*
   * 1ch is the advance width of "0", which is wider than average prose:
   * max-width:72ch measured 93 real characters here. Anything above ~60ch
   * is over the 75-character limit in practice regardless of what the
   * number looks like.
   */
  {
    const f = SHEET;
    const m = src(f).match(/\.note\{[^}]*max-width\s*:\s*(\d+)ch/);
    assert.ok(m, `${f}: .note max-width is not in ch`);
    const ch = Number(m[1]);
    assert.ok(
      ch <= 60,
      `${f}: .note is capped at ${ch}ch. 1ch is the width of "0" and wider than ` +
        `average prose, so ${ch}ch renders roughly ${Math.round(ch * 1.3)} characters ` +
        `— over the 75-character limit. 56ch is the measured value for 72 characters.`,
    );
  }
});

/* ------------------------------------------------------------------ *
 * Copy-paste drift — the root cause behind FINDING-001 and FINDING-004
 *
 * The boards do not share a stylesheet, they share a copy of one.
 * Two separate findings this session were the copies diverging. Pin the
 * design tokens so a change to one board that should apply to all cannot
 * silently apply to one.
 * ------------------------------------------------------------------ */

test("the design tokens exist once, in the shared stylesheet", () => {
  const blocks = src(SHEET).match(/:root\{[^}]*\}/g) || [];
  assert.equal(blocks.length, 1, `${SHEET} should define :root exactly once`);
  assert.match(blocks[0], /--accent:/);
});

/* ------------------------------------------------------------------ *
 * FINDING-004 — wayfinding
 *
 * The same destination had two names depending on where you stood, and the
 * baseball board never said which board it was: the only signal of location
 * was which nav link happened to be absent.
 * ------------------------------------------------------------------ */



/* One nav on every page, and since 2026-12-10 one copy of it: nav.js writes the row into an empty <nav class="mnav">
   (Tonight, the boards, My bets, Record, and More), so the row is read here from the module, on a December day
   (football and basketball in season, baseball out). */
import Nav from "./nav.js";
const NAV_DAY = new Date(2026, 11, 10);
const NAV = (f) => Nav.html(f, NAV_DAY);
const NAV_LINKS = (f) => [...NAV(f).matchAll(/<a href="([^"]+)"([^>]*)>([^<]+)</g)].map((m) => ({ href: m[1], current: /aria-current="page"/.test(m[2]), label: m[3].trim() }));

test("every page carries the one nav: a link to every page, itself marked current, nowhere broken", () => {
  for (const f of BOARDS) {
    assert.match(markup(f), /<nav class="mnav" aria-label="Site"><\/nav>/, f + " does not carry the empty nav nav.js fills");
    assert.match(src(f), /<script src="nav\.js"><\/script>/, f + " does not load nav.js, so it has no nav at all");
    const links = NAV_LINKS(f), hrefs = links.map((l) => l.href);
    assert.deepEqual([...hrefs].sort(), [...BOARDS].sort(), f + " does not link every page exactly once");
    assert.deepEqual(links.filter((l) => l.current).map((l) => l.href), [f], f + " does not mark itself, and only itself, current");
    for (const h of hrefs) assert.ok(existsSync(resolve(DIR, h)), f + " links to " + h + ", which does not exist");
    assert.doesNotMatch(src(f), /class="navlink"|class="boards"|class="prim"|class="research"/, f + " still carries a nav of its own");
  }
  /* The row the owner asked for, in order, and the rest under More; the redirect stubs are in neither. */
  assert.deepEqual(Nav.links(NAV_DAY).main.map((x) => x[1]), ["Tonight", "NFL", "NBA", "My bets", "Record"]);
  assert.deepEqual(Nav.links(NAV_DAY).more.map((x) => x[1]), ["Parlays", "Teams", "Consistency", "Slate", "Baseball"]);
  assert.match(NAV("nfl.html"), /^(<a [^>]*>[^<]*(<i [^>]*><\/i>)?<\/a>){5}<details class="navmore"><summary>More<\/summary><div>/, "the nav is not one row then More");
  assert.match(NAV("teams.html"), /<summary class="cur">More/, "a page under More does not mark the menu");
  /* In season baseball is in the row and out of the menu, never both. */
  const july = Nav.links(new Date(2026, 6, 10));
  assert.ok(july.main.some((x) => x[0] === "baseball.html") && !july.more.some((x) => x[0] === "baseball.html"));
  for (const stub of STUBS) assert.doesNotMatch(NAV("nfl.html"), new RegExp(stub.replace(".", "\\.")), "the nav links the redirect stub " + stub);
  const js = src("nav.js");
  assert.match(js, /closest\("\.mnav details\.navmore"\)/, "the More menu never closes on a click outside it");
  assert.match(src(SHEET), /\.mnav a\[aria-current\]/, "the current page has no style");
});

test("a destination has ONE name everywhere it is linked", () => {
  const names = new Map(); // href -> Set of link texts
  for (const f of BOARDS) for (const l of NAV_LINKS(f)) { if (!names.has(l.href)) names.set(l.href, new Set()); names.get(l.href).add(l.label); }
  for (const [href, set] of names) {
    assert.equal(
      set.size, 1,
      `${href} is called ${[...set].map((s) => `"${s}"`).join(" and ")} depending on which ` +
        `board you are standing on. A section that renames itself stops users building a ` +
        `map of the site.`,
    );
  }
});

test("every board states which board it is", () => {
  /* The home is the one page with no tagline: the root is the home, and no "Home" link is missing from its nav. */
  for (const f of PAGES.filter((b) => b !== "slate.html")) {
    const s = src(f);
    const hasStatic = /class="tagline"[^>]*>[^<]*\S[^<]*</.test(s);
    const hasDynamic = /tagline'\)\.textContent\s*=\s*'[A-Z]/.test(s);
    assert.ok(
      hasStatic || hasDynamic,
      `${f} has an empty tagline — the page never names itself, so the only clue to ` +
        `where you are is which nav link is missing (the trunk test failing)`,
    );
  }
});

/* ------------------------------------------------------------------ *
 * Assets — a board that cannot load its own model is a blank page
 * ------------------------------------------------------------------ */

test("every script and stylesheet a board loads actually exists", () => {
  for (const f of PAGES) {
    const s = src(f);
    const refs = [
      ...[...s.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]),
      ...[...s.matchAll(/<link[^>]+href="([^"]+)"/g)].map((m) => m[1]),
    ].filter((r) => !/^https?:/.test(r));
    assert.ok(refs.length, `${f} loads no local assets, which cannot be right`);
    for (const r of refs) {
      assert.ok(existsSync(resolve(DIR, r)), `${f} loads ${r}, which does not exist in the repo`);
    }
  }
});

test("no board defines the same id twice", () => {
  for (const f of PAGES) {
    const ids = [...markup(f).matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
    const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
    assert.deepEqual(
      [...new Set(dupes)], [],
      `${f} defines duplicate ids, so getElementById silently returns whichever came first`,
    );
  }
});

/* ------------------------------------------------------------------ *
 * The parlay may only be built on the prop it was measured on
 *
 * slate.html hid the SUGGEST control on total bases and home runs, which
 * looked like the scope rule was enforced. It was not: every row still
 * rendered a live + button, so a total-bases slip was two clicks away and
 * arrived carrying "cross-game slips cashed 1.03-1.08x as often as the
 * product predicts" — a measurement taken on 1+ H/R/RBI and nowhere else.
 *
 * A gate on the control alone cannot catch that, so this checks the thing
 * that was actually wrong: the button itself must sit INSIDE the guard.
 * ------------------------------------------------------------------ */

/* The body of the first `if (<needle>) { ... }` in `js`, brace-matched.
   Braces inside strings, template literals, regex literals and comments
   would break a naive counter; the render code has none inside this block,
   and the assertion below fails loudly rather than silently passing if
   that ever stops being true. */
function guardedRanges(js, needle) {
  const out = [];
  let from = 0;
  for (;;) {
    const at = js.indexOf(needle, from);
    if (at < 0) return out;
    /* The needle ends with its own `{`; scanning from `at` finds that brace
       and not the next one down. Getting this wrong once already cost a
       confusing failure, which is the good outcome — the assertions below
       are written so a broken scan reports "outside the guard" rather than
       quietly passing. */
    const open = js.indexOf("{", at);
    if (open < 0) return out;
    let depth = 0;
    let close = -1;
    for (let i = open; i < js.length; i++) {
      if (js[i] === "{") depth++;
      else if (js[i] === "}" && --depth === 0) {
        close = i;
        break;
      }
    }
    if (close < 0) return out;
    out.push([open, close]);
    from = close;
  }
}

test("every add-to-parlay button is built inside the eligibility guard", () => {
  const js = src("baseball.html");
  assert.ok(
    js.includes("S.parlayEligible("),
    "baseball.html must ask score.js which views may build a parlay, not re-derive it",
  );

  const guards = guardedRanges(js, "if(S.parlayEligible(state.view)){");
  assert.ok(guards.length, "no `if(S.parlayEligible(state.view)){` block found in baseball.html");

  /* There is one row renderer for today and one for a replayed day, and both
     build a + button. Counting call sites would have to be edited every time
     a renderer is added; what actually matters is that NONE of them sits
     outside a guard. */
  const sites = [];
  for (let i = js.indexOf("'addleg'"); i >= 0; i = js.indexOf("'addleg'", i + 1)) sites.push(i);
  assert.ok(sites.length, "baseball.html no longer builds an addleg button");

  for (const at of sites) {
    const inside = guards.some(([open, close]) => at > open && at < close);
    assert.ok(
      inside,
      `an addleg button at index ${at} is built OUTSIDE the eligibility guard — ` +
        "that is how it became reachable on total bases and home runs",
    );
  }

  /* And the suggestion candidates, which only the live board collects. */
  const push = js.indexOf("state.candidates.push");
  assert.ok(push > 0, "the live board no longer collects suggestion candidates");
  assert.ok(
    guards.some(([open, close]) => push > open && push < close),
    "suggestion candidates are collected outside the eligibility guard",
  );
});

/* ------------------------------------------------------------------ *
 * A fixed-width cell must not let its content decide the row height
 *
 * nfl.html's spread board put "SEA -7.2" inside .prob, a 74px grid column
 * styled for one 21px number. Fifteen of sixteen rows wrapped to two lines
 * and "TB -0.7" did not, so row heights alternated 63px and 32px on
 * nothing but the length of a team abbreviation. The board read as ragged
 * for a reason carrying no information.
 *
 * The file already had the answer in .be: number, then a <small> block
 * label under it ("43.3 / total"). The invariant is that a sublabel inside
 * one of these cells is a block, never inline text that can wrap.
 * ------------------------------------------------------------------ */

test("a sublabel inside a fixed-width row cell is a block, not wrappable text", () => {
  const css = src(SHEET);
  const rule = css.match(/^([^\n{]*\bsmall\b[^\n{]*)\{([^}]*display:\s*block[^}]*)\}/m);
  assert.ok(rule, `${SHEET} has no display:block rule for row sublabels`);

  const selectors = rule[1].split(",").map((s) => s.trim());
  for (const cell of [".be", ".prob"]) {
    assert.ok(
      selectors.includes(`${cell} small`),
      `${cell} small is not blocked — content can wrap and set the row height`,
    );
  }
});

/* ------------------------------------------------------------------ *
 * Every test file is actually wired into every gate
 *
 * `node --test` is invoked with an explicit file list, not bare discovery,
 * because discovery would fire the backtest scripts and their live API
 * calls. The cost of that is the list existing in SEVEN places, and adding a
 * seventh test file means remembering all seven. Miss one and the gap is
 * silent: the suite still passes, just without the new file.
 *
 * This is the same duplication that put the parlay scope rule in two places
 * and let them disagree. Here it cannot be deduplicated away — the CI files
 * are YAML and the hook config is its own format — so it gets checked
 * instead.
 * ------------------------------------------------------------------ */

test("every test file runs in every gate that runs tests", () => {
  const GATES = [
    "scripts/local-check.sh",
    ".pre-commit-config.yaml",
    ".github/workflows/ci.yml",
    ".github/workflows/refresh.yml",
    ".github/workflows/refresh-nfl.yml",
    ".github/workflows/refresh-nba.yml",
  ];

  const files = readdirSync(DIR)
    .filter((f) => f.endsWith(".test.mjs"))
    .sort();
  assert.ok(files.length >= 6, `expected the suite's test files, found ${files.join(", ")}`);

  for (const gate of GATES) {
    const path = resolve(DIR, gate);
    assert.ok(existsSync(path), `${gate} is missing`);
    const text = readFileSync(path, "utf8");
    assert.ok(/node --test/.test(text), `${gate} no longer runs the suite`);
    for (const f of files) {
      assert.ok(text.includes(f), `${gate} does not run ${f}`);
    }
  }
});

/* ------------------------------------------------------------------ *
 * The opponent reaches every projection, or none
 *
 * The board, the tracker, the board's pools and the replay must all
 * compute the same opponent-adjusted expectation, or the record grades a
 * bet the board never offered. The functions are tested in nfl.test.mjs;
 * this is the wiring, which no unit test can see.
 * ------------------------------------------------------------------ */
test("every statEligible call outside the model passes the opponent, and every pool divides by projectedStat", () => {
  const callers = ["football-board.js", "track-football.mjs", "backtest-nfl.mjs"];
  for (const f of callers) {
    const js = src(f);
    const calls = js.match(/statEligible\([^;\n]*/g) || [];
    assert.ok(calls.length, `${f} no longer calls statEligible`);
    for (const c of calls) assert.match(c, /oppFactor/, `${f}: ${c} does not pass the opponent`);
  }
  for (const f of ["fetch-football.mjs", "backtest-nfl.mjs"]) {
    const js = src(f);
    assert.match(js, /projectedStat\(stat, (r|rec), null, \{ oppFactor: [^}]*\}\)/, `${f}: the pool divisor is not the model's projectedStat`);
    assert.doesNotMatch(js, /expectedStat\([^)]*\)\s*\*\s*[A-Za-z.]*statOppFactor/, `${f}: the pool divisor is re-derived by hand`);
    assert.doesNotMatch(js, /p\.team === g\.home\.team \? g\.away\.team : g\.home\.team/, `${f}: a two-way opponent lookup gives the home team to a player on neither side; use opponentIn`);
  }
});

/* ------------------------------------------------------------------ *
 * A stat the model gains is a view the page gains — copy included
 *
 * The board builds one view per row of the model's stat table, so adding
 * "Rush + rec yards" to nfl.js put a fifth view on both football boards
 * without either page being touched. What does NOT arrive on its own is
 * the sentence above the rows: `copy.noteStat` is keyed by stat, and a
 * missing key renders the word `undefined` across the top of the board.
 * ------------------------------------------------------------------ */

test("the views are built from the model's stat table, not a list typed on the page", () => {
  const js = src("football-board.js");
  assert.match(
    js, /Object\.keys\(N\.STATS\)/,
    "football-board.js no longer builds its views from the model's stat table; a " +
      "second copy of the list is how a stat the model has stops being a view the page has",
  );
});

test("every counting prop the model has has a note on the football board", async () => {
  const nfl = (await import("./nfl.js")).default;
  const stats = Object.keys(nfl.STATS);
  assert.ok(stats.length >= 5, `expected the model's counting props, found ${stats.join(", ")}`);
  for (const f of ["nfl.html"]) {
    const js = src(f);
    const at = js.indexOf("noteStat:");
    assert.ok(at > 0, `${f} defines no noteStat table`);
    const end = js.indexOf("noteGames:", at);
    assert.ok(end > at, `${f}: noteStat is no longer followed by noteGames; this slice is wrong`);
    const block = js.slice(at, end);
    for (const s of stats) {
      assert.match(
        block, new RegExp("\\b" + s + ":"),
        `${f}: noteStat has no entry for "${s}", so that view renders "undefined" above its rows`,
      );
    }
  }
});

/* B6: the notes lead with the inputs, so the words must be the model's.
   Oracles in code: `receivingStat` says whether a league counts targets
   or receptions, `STATS[stat].total` says a yards prop is made of yards
   and not of the touches that only gate it, and the shrink constants
   say how far the touchdown number is pulled toward the league. */
test("the board's notes name the inputs its own model reads: the receiving word, yards not touches, the league pull", async () => {
  const nfl = (await import("./nfl.js")).default;
  for (const [f, M] of [["nfl.html", nfl]]) {
    const js = src(f);
    const notes = js.slice(js.indexOf("noteTD:"), js.indexOf("noteGames:"));
    const td = notes.slice(0, notes.indexOf("noteStat:"));
    const word = M.DEFAULTS.receivingStat === "recs" ? "receptions" : "targets", other = word === "targets" ? "receptions" : "targets";
    assert.match(td, new RegExp("carries and " + word + " a game"), `${f}: the touchdown note does not name ${word}, which is what its model counts`);
    assert.doesNotMatch(td, new RegExp("\\b" + other + "\\b"), `${f}: the touchdown note names ${other}, which its model never reads`);
    assert.match(td, new RegExp("pulled " + Math.round((1 - M.DEFAULTS.tdShrink) * 100) + "% toward the league average"), `${f}: the touchdown note's league pull is not the model's`);
    const rr = notes.slice(notes.indexOf("rushrec:"));
    assert.deepEqual(nfl.STATS.rushrec.total, ["rushYds", "recYds"], "the fixture assumes rush + rec is made of the two yardages");
    assert.match(rr, /rushing and receiving yards a game/, `${f}: the rush + rec note does not say the number is yards`);
    assert.doesNotMatch(rr, /touches a game/, `${f}: the rush + rec note claims touches, which only gate the prop`);
    /* The role weight is claimed where the model applies one, at the model's own size, and nowhere else (2026-11-24). */
    for (const stat of Object.keys(nfl.STATS)) {
      const start = notes.indexOf(stat + ":"), ends = Object.keys(nfl.STATS).map((k) => notes.indexOf("\n      " + k + ":", start + 1)).filter((i) => i > start);
      const entry = notes.slice(start, ends.length ? Math.min(...ends) : notes.length), role = M.DEFAULTS[nfl.STATS[stat].roleKey];
      if (role > 0) assert.match(entry, new RegExp("his last " + M.DEFAULTS.roleGames + " games counted " + (1 + role) + " times over"), `${f}: the ${stat} note does not state the model's role weight`);
      else assert.doesNotMatch(entry, /games counted \d+ times over/, `${f}: the ${stat} note claims a role weight the model does not apply`);
    }
    /* A weight is claimed only where the league's decay is under one. */
    for (const [key, pct] of [["recyds", "yardDecay"], ["rushyds", "rushDecay"], ["rushrec", "rushrecDecay"]]) {
      /* The entry runs from its key to the next stat's key, or the end of the table; a colon inside the prose is not a boundary. */
      const start = notes.indexOf(key + ":"), ends = Object.keys(nfl.STATS).map((k) => notes.indexOf("\n      " + k + ":", start + 1)).filter((i) => i > start);
      const entry = notes.slice(start, ends.length ? Math.min(...ends) : notes.length);
      const dec = M.DEFAULTS[pct];
      if (dec < 1) assert.match(entry, new RegExp("weighted up, " + Math.round((1 - dec) * 100) + "% a game of age"), `${f}: ${key} does not state its own decay`);
      else assert.doesNotMatch(entry, /weighted up/, `${f}: ${key} claims a weight the league does not apply`);
    }
    if (M.DEFAULTS.tdDecay < 1) assert.match(td, new RegExp("weighted up, " + Math.round((1 - M.DEFAULTS.tdDecay) * 100) + "% a game of age"), `${f}: the touchdown note does not state its decay`);
    else assert.doesNotMatch(td, /weighted up/, `${f}: the touchdown note claims a weight the league does not apply`);
  }
});

/* ------------------------------------------------------------------ *
 * The panel reads the model, it does not re-derive it
 *
 * A stat's season total is a LIST of record fields now (rush + rec sums
 * two), so `r.p[ST.total]` — which worked while every row named one
 * field — silently became `undefined`, and the panel said the player
 * averages NaN a game.
 * ------------------------------------------------------------------ */

test("the panel reads a season total through the model, never off the record by key", () => {
  const js = src("football-board.js");
  assert.match(js, /N\.statTotal\(/, "football-board.js no longer asks the model for a season total");
  assert.doesNotMatch(
    js, /\[ST\.total\]/,
    "football-board.js indexes a record by ST.total, which is a LIST of fields — " +
      "that is undefined for every stat and NaN in the panel",
  );
});

/* ------------------------------------------------------------------ *
 * The ladder: the alternate lines, priced, inside the panel
 *
 * Every rung comes from the model (`ladder`) so the page and
 * the tracker offer the same rungs, and the strip wraps or scrolls in its
 * own box — thirteen rungs must not make the body scroll sideways on a
 * 390px phone.
 * ------------------------------------------------------------------ */

test("the expanded counting-prop panel prices every rung off the model's ladder", () => {
  const js = src("football-board.js");
  assert.match(js, /N\.ladder\(/, "the panel does not ask the model for the alternate lines");
  assert.match(js, /class="rungs"/, "the panel renders no ladder strip");
  assert.doesNotMatch(
    js, /LADDERS\s*[=:]/,
    "football-board.js carries its own copy of the rungs; they live in nfl.js",
  );
});

test("the ladder wraps inside its own box, so the page never scrolls sideways", () => {
  const css = src(SHEET);
  const rule = css.match(/\.rungs\{[^}]*\}/);
  assert.ok(rule, `${SHEET} has no .rungs rule — the ladder strip is unstyled`);
  assert.match(
    rule[0], /repeat\(auto-fill|repeat\(auto-fit|overflow-x:\s*auto/,
    `${SHEET}: .rungs neither wraps into columns nor scrolls in its own container, ` +
      `so thirteen rungs push the body sideways on a phone`,
  );
});

/* ------------------------------------------------------------------ *
 * A leg is only parlayed on a prop the replay measured
 *
 * The candidate loop runs over every stat the model has, so a stat the
 * model gains would become a parlay leg the replay never graded unless
 * the eligibility gate is inside the loop.
 * ------------------------------------------------------------------ */

test("every counting-prop parlay leg is built inside the parlay-eligibility gate", () => {
  const js = src("football-board.js");
  assert.match(js, /eligible\s*=\s*N\.DEFAULTS\.parlayProps/, "the board no longer reads parlayProps from the model");
  const loops = guardedRanges(js, "STAT_IDS.forEach(function(stat){");
  assert.ok(loops.length, "no per-stat candidate loop found in football-board.js");
  for (const [open, close] of loops) {
    const body = js.slice(open, close);
    if (!body.includes("out.push(")) continue;
    const gate = body.indexOf("on(stat)");
    assert.ok(gate >= 0, "the per-stat candidate loop does not ask whether the prop is parlay-eligible");
    assert.ok(
      gate < body.indexOf("out.push("),
      "a counting-prop leg is pushed before the eligibility gate runs — that is how a " +
        "prop the replay never measured becomes a leg",
    );
  }
});

/* ------------------------------------------------------------------ *
 * The stale-model guard has to know every function it is guarding
 *
 * The page, the board script and the model are three separately cached
 * files, so a browser can hold a new page and an old model. The board
 * checks the model has what it needs and says "reload" instead of failing
 * silently — which only works while the list is the whole list.
 * ------------------------------------------------------------------ */

test("every model function the board calls is named in its stale-model check", () => {
  const js = src("football-board.js");
  const m = js.match(/var NEEDS\s*=\s*\[([^\]]*)\]/);
  assert.ok(m, "football-board.js no longer declares NEEDS");
  const needs = new Set(m[1].split(",").map((s) => s.trim().replace(/^['"]|['"]$/g, "")));
  const called = new Set([...js.matchAll(/\bN\.([A-Za-z_$][\w$]*)\s*\(/g)].map((x) => x[1]));
  for (const fn of called) {
    assert.ok(
      needs.has(fn),
      `football-board.js calls N.${fn}() but NEEDS does not list it — against a cached ` +
        `older model that is a silent failure, which is exactly what NEEDS exists to prevent`,
    );
  }
});

/* ------------------------------------------------------------------ *
 * A strip that scrolls sideways must be the thing that scrolls
 *
 * The football boards let the bet types scroll rather than stack, with
 * `overflow-x:auto` on the segment strip. It never engaged: a flex item's
 * default minimum size is its content, so the .ctl around it simply grew
 * to the full width of the buttons and the BODY scrolled sideways instead.
 * Measured on nfl.html at 390px: 322px of body overflow with four counting
 * props, 458 with five, 0 once the item is allowed to shrink.
 * ------------------------------------------------------------------ */

test("a scrolling control strip sits in a box that is allowed to shrink", () => {
  // The pair used to live in the football pages' own <style>; it is shared now.
  const css = src(SHEET);
  assert.match(css, /\.seg\{[^}]*overflow-x:\s*auto/, "board.css: .seg does not scroll inside itself");
  assert.match(css, /\.ctl\{[^}]*min-width:\s*0/, "board.css: .ctl can widen the page (no min-width:0)");
  for (const page of ["nfl.html"]) {
    assert.doesNotMatch(src(page), /<style>/, `${page} carries its own <style> again`);
  }
});

/* ------------------------------------------------------------------ *
 * How big a pool is, is the model's question
 *
 * A pool is a flat list of ratios in an older data file and {exp, ratio}
 * sorted by expectation in a newer one — the levelling that stopped a
 * 20-yard projection being priced off a 90-yard one's shape. `pool.length`
 * is `undefined` on the second shape, which silently drops every row (the
 * gate reads `< 300`) and prints "read off undefined real games".
 * ------------------------------------------------------------------ */

test("the board asks the model how many games a pool holds, never .length", () => {
  const js = src("football-board.js");
  assert.match(js, /N\.poolSize\(/, "football-board.js no longer asks the model for a pool's size");
  assert.doesNotMatch(
    js, /\bpool\s*\.\s*length/,
    "football-board.js takes .length of a pool, which is undefined once the pool " +
      "is {exp, ratio} — use N.poolSize(pool)",
  );
  assert.doesNotMatch(
    js, /pool\s*\.\s*(ratio|exp)\b/,
    "football-board.js reaches inside a pool's shape; nfl.js owns that (poolSize, poolNear)",
  );
});

/* ------------------------------------------------------------------ *
 * The matchup panel — the first test in this file that RENDERS
 *
 * Everything above asserts source invariants, for the reason at the top:
 * no jsdom, no browser, no package.json. This one still honours that —
 * the stub below is thirty lines of plain objects, not a dependency — but
 * it runs the real board script and calls the real detail builder, because
 * "the section is there for a game in the file and absent for a game that
 * is not" is a claim about output, and a regex over the source would pass
 * on markup that never renders.
 * ------------------------------------------------------------------ */

/* Enough of an element for football-board.js: it sets innerHTML, appends
   created children, registers listeners, and reads back textContent. */
function stubEl(tag) {
  return {
    tag, children: [], handlers: {}, attrs: {}, _html: "",
    /* seg() empties a host with innerHTML = "" before rebuilding its
       buttons; the stub drops the old children too, so a test that reads
       children[0] after a re-render sees the live button, not a stale one. */
    get innerHTML() { return this._html; },
    set innerHTML(v) { this._html = v; if (v === "") this.children = []; },
    textContent: "", value: "", className: "", hidden: false,
    appendChild(c) { this.children.push(c); return c; },
    addEventListener(type, fn) { (this.handlers[type] = this.handlers[type] || []).push(fn); },
    setAttribute(k, v) { this.attrs[k] = String(v); },
    getAttribute(k) { return this.attrs[k]; },
    focus() { this.focused = true; },
  };
}

/* The two football pages ship some elements `hidden` (the controls row,
   the parlay strip, the drawer); an element the stub mints takes that
   from nfl.html's markup, so a script that forgets to show one fails
   here the way it would in a browser (the controls row did, B0 review). */
const SHIPPED_HIDDEN = new Set([...markup("nfl.html").matchAll(/<[^>]*\sid="([^"]+)"[^>]*\shidden[\s>]/g)].map((m) => m[1]));
function stubDoc() {
  const byId = new Map();
  return {
    getElementById(id) {
      if (!byId.has(id)) { const e = stubEl(id); e.hidden = SHIPPED_HIDDEN.has(id); byId.set(id, e); }
      return byId.get(id);
    },
    createElement(tag) { return stubEl(tag); },
    listeners: {},
    addEventListener(type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); },
    activeElement: { tagName: "BODY" },
  };
}

/** Mount the real board against the stub and return its game-view panel builder. */
async function mountBoard({ tendencies, games, ratings, sheets, sheetModule, model }) {
  const nfl = model || (await import("./nfl.js")).default;
  const doc = stubDoc();
  const win = { BetHouseTendencyCore: (await import("./tendencies-core.js")).default };
  if (tendencies !== undefined) win.BetHouseTendencies = tendencies;
  /* The cheat sheets ride the data file (`sheets`: {defence, offence}); the page module renders them. Two knobs, so each guard is tested alone: `sheetModule` false withholds the module with the sheets present, "stale" supplies one without listHtml. */
  if (sheetModule === "stale") win.BetHouseSheetPage = { miniHtml() { return ""; } };
  else if ((sheets || sheetModule === true) && sheetModule !== false) win.BetHouseSheetPage = (await import("./sheet-page.js")).default;
  // eslint-disable-next-line no-new-func
  new Function("window", "document", src("football-board.js"))(win, doc);

  win.BetHouseFootballBoard.mount({
    model: nfl,
    data: {
      season: 2026, week: 2, statsSeasons: [2025, 2026], generated: "2026-09-21T00:00", gamesCached: 2,
      games, ratings, teamFactors: {}, players: [], pools: {}, usagePool: [],
      ...(sheets || {}),
    },
    record: null,
    league: "NFL",
    fetcher: "fetch-nfl.mjs",
    copy: {
      noteTD: "n", noteStat: Object.fromEntries(Object.keys(nfl.STATS).map((k) => [k, "n"])),
      noteGames: "n", gameBanner: "<p>n</p>", mlVerdict: "n", gameHonestly: "n", footer: "<p>n</p>",
    },
  });

  // The game view is a segment button; click it the way a user would.
  const seg = doc.getElementById("view");
  const button = seg.children.find((b) => b.textContent === "Spread & total");
  assert.ok(button, "the board no longer offers a Spread & total view");
  button.handlers.click[0]();

  const app = doc.getElementById("app");
  assert.ok(app.__rows && app.__rows.length, "the game view rendered no rows");
  return { app, panelFor: (i) => app.__detail(app.__rows[i]) };
}

/* Two teams in the tendencies file, two that are not. Every field the
   panel reads is here; the values are invented and the shape is the one
   tendencies.mjs writes. */
const PROFILE = {
  plays: 140, games: 2, playsPerGame: 70, passRate: 0.64, rushRate: 0.36, proe: 3.75,
  deepRate: 0.12, shortRate: 0.88, insideRunShare: 0.81, outsideRunShare: 0.19,
  epaPerPlay: 0.08, epaPerPass: 0.1, epaPerRush: 0.04,
  deepEpa: 0.31, shortEpa: 0.15, insideRunEpa: -0.03, outsideRunEpa: 0.34,
  playActionRate: 0.17, motionRate: 0.5, blitzRate: 0.27, paEpa: -0.07, blitzEpa: 0.0,
};
const tweak = (over) => Object.assign({}, PROFILE, over);
const TENDENCIES = {
  generated: "2026-09-21T00:00:00.000Z", seasons: [2025, 2026], K: 6,
  through: { season: 2026, week: 2 },
  current: {
    off: { KC: tweak({ deepRate: 0.19 }), LAC: tweak({ deepRate: 0.05 }) },
    def: { KC: tweak({ deepEpa: 0.9 }), LAC: tweak({ deepEpa: -0.4, insideRunEpa: 0.2 }) },
    league: tweak({}),
  },
};
const GAMES = [
  { id: "g1", home: "LAC", away: "KC", date: "2030-01-01T00:00Z", completed: false, venue: "SoFi Stadium", wind: 18.4, temp: 61 },
  { id: "g2", home: "BBB", away: "AAA", date: "2030-01-02T00:00Z", completed: false, indoor: true },
];
const RATINGS = { off: { KC: 2, LAC: 1, AAA: 0, BBB: 0 }, def: { KC: -1, LAC: 0, AAA: 0, BBB: 0 } };

/* The game view is a schedule, not a ranking (2026-12-10, the owner's request). The projection
   is the line moved 10% toward the model, so every side's chance sits within a couple of points
   of 50% and an order by chance is an order by noise. Oracle for the order: the kickoff times on
   the games. For the coin flip: the owner's "within about 2 points of 50%", on the printed figure. */
const gameRows = (app) => [...app.innerHTML.matchAll(/<button class="row" aria-haspopup="dialog" data-i="\d+">[\s\S]*?<\/button>/g)].map((m) => m[0]);
const linedGames = async (lineFor) => {
  const nfl = (await import("./nfl.js")).default;
  return GAMES.map((g) => {
    const pr = nfl.projectGame(RATINGS, g.home, g.away, { neutral: false, wind: g.wind, indoor: !!g.indoor });
    return { ...g, line: lineFor(g, pr) };
  });
};

test("the game view lists games in kickoff order, unnumbered, whatever their chances", async () => {
  // g1 kicks off first and sits on its total; g2 is eight points off it. By chance g2 would lead.
  const games = await linedGames((g, pr) => ({ spread: null, total: pr.total - (g.id === "g2" ? 8 : 0.3) }));
  const { app } = await mountBoard({ tendencies: TENDENCIES, games: games.slice().reverse(), ratings: RATINGS });
  const prob = (id) => app.__rows.find((r) => r.g.id === id).best.k.prob;
  assert.ok(prob("g2") > prob("g1"), "the fixture no longer makes the later game the likelier side");
  assert.deepEqual(app.__rows.map((r) => r.g.id), ["g1", "g2"], "the rows are not in kickoff order");
  const rows = gameRows(app);
  assert.equal(rows.length, 2);
  for (const r of rows) assert.match(r, /<span class="slot"><\/span>/, "a game row still carries a rank number: " + r.slice(0, 120));
  const head = (app.innerHTML.match(/<div class="thead">([\s\S]*?)<\/div>/) || [])[1] || "";
  assert.doesNotMatch(head, />Rk</, "the game view's head still names a rank");
  const meta = (app.innerHTML.match(/<div class="gmeta">([\s\S]*?)<\/div>/) || [])[1] || "";
  assert.doesNotMatch(meta, /likeliest/, "the game view still claims an order by chance");
  assert.match(meta, /kickoff/, "the game view does not say what order it is in");
});

test("a side within two points of 50% is called a coin flip and dimmed; a side that is not keeps the headline", async () => {
  /* The shipped constants shrink a total's chance to within two points of 50% and a spread's to
     exactly 50%, so on the real board every side is a coin flip. The other branch is reached with
     the shrink off, which is a constant a refit may move. */
  const nfl = (await import("./nfl.js")).default;
  const games = await linedGames((g, pr) => ({ spread: null, total: pr.total - (g.id === "g2" ? 8 : 0.3) }));
  const { app, panelFor } = await mountBoard({ tendencies: TENDENCIES, games, ratings: RATINGS, model: Object.assign({}, nfl, nfl.bind({ totalShrink: 1 })) });
  const [flip, lean] = gameRows(app);
  const pct = (id) => Math.round(app.__rows.find((r) => r.g.id === id).best.k.prob * 100);
  assert.ok(pct("g1") <= 52 && pct("g2") > 52, "the fixture's chances moved: " + pct("g1") + " / " + pct("g2"));
  assert.match(flip, /coin flip/, "a 50-52% side is not called a coin flip");
  assert.match(flip, /<span class="prob pick dim">/, "a coin flip still takes the headline colour");
  assert.match(flip, new RegExp('<span class="be dim">' + pct("g1") + "%"), "the coin flip's side or chance is gone, or not dimmed");
  assert.doesNotMatch(lean, /coin flip/, "a side well off 50% is called a coin flip");
  assert.match(lean, /<span class="prob pick">/);
  assert.match(lean, new RegExp('<span class="be">' + pct("g2") + "%"));
  assert.match(panelFor(0), /<td>total<\/td><td>[^\n]*?a coin flip<\/td>/, "the drawer's total row does not say it is a coin flip");
  assert.doesNotMatch(panelFor(1), /coin flip/, "the drawer calls a side well off 50% a coin flip");
  const shipped = await mountBoard({ tendencies: TENDENCIES, games, ratings: RATINGS });
  for (const r of gameRows(shipped.app)) assert.match(r, /coin flip/, "with the shipped shrink a row headlines a side: " + r.slice(0, 120));
  assert.match(src(SHEET), /\.prob\.dim\{[^}]*color:var\(--muted\)/, "no rule dims a coin flip's side");
});

/* The board prints the open the data file carries and nothing else decides it: the fetcher writes
   as the opener the first line its own build saw (nfl.test.mjs, firstSeen). characterization:
   the arrow and the drawer's wording are the page's own and may change. */
test("a game row prints open → now when the data file carries an open, and the line once when it does not", async () => {
  const lines = { g1: { spread: 15.5, total: 40.5 }, g2: { open: { spread: -3, total: 47.5 }, spread: -3.5, total: 47.5 } };
  const { app, panelFor } = await mountBoard({ tendencies: TENDENCIES, games: await linedGames((g) => lines[g.id]), ratings: RATINGS });
  const [bare, moved] = gameRows(app).map((r) => (r.match(/<span class="pos">([\s\S]*?)<\/span>/) || [])[1] || "");
  assert.equal(bare, "LAC +15.5 · o/u 40.5");
  assert.equal(moved, "BBB -3 → -3.5 · o/u 47.5");
  assert.doesNotMatch(panelFor(0), /<td>movement<\/td>/, "a line with no open claims a move");
  assert.match(panelFor(1), /spread moved <b>0\.5<\/b> toward <b>BBB<\/b>/);
});

/* The cheat sheets on the board: a game row's drawer carries every
   top-five line for both sides of that game, from the sheets on the data
   file, through the sheet pages' own module. Nothing without the sheets
   or without the module. */
test("a game's drawer carries the cheat sheet for its two sides, every top-five line tagged D or O, and nothing without the sheets", async () => {
  const sheets = {
    defence: { side: "def", through: { season: 2026, week: 3 }, field: 32, stats: { passYds: { label: "Pass yards", soft: "most", kind: "mean" }, sacks: { label: "Sacks", soft: "fewest", kind: "total" } },
      teams: { LAC: { passYds: { v: 290.5, n: 3, rank: 1, of: 32 }, sacks: { v: 9, n: 3, rank: 30, of: 32 } }, KC: { passYds: { v: 200, n: 3, rank: 20, of: 32 }, sacks: { v: 2, n: 3, rank: 3, of: 32 } } } },
    offence: { side: "off", through: { season: 2026, week: 3 }, field: 32, stats: { rushYds: { label: "Rush yards", soft: "most", kind: "mean" } }, teams: { KC: { rushYds: { v: 160.3, n: 3, rank: 2, of: 32 } } } },
  };
  const { app, panelFor } = await mountBoard({ tendencies: TENDENCIES, games: GAMES, ratings: RATINGS, sheets });
  const i = app.__rows.findIndex((r) => r.g.id === "g1");
  const html = panelFor(i);
  assert.match(html, /<div class="mu cheat"><h4 class="muhead">Cheat sheet<\/h4>/, "no cheat-sheet section on the game's drawer");
  const lines = [...html.matchAll(/<li><span class="side ([do])">[DO]<\/span><span class="rk[^"]*">([A-Z0-9]+)<\/span><b class="tm">([A-Z]+)<\/b> <span class="st">([^<]+)</g)].map((m) => m[1] + " " + m[2] + " " + m[3] + " " + m[4].trim());
  assert.deepEqual(lines, ["d MOST LAC Pass yards", "o 2ND KC Rush yards", "d 3RD KC Sacks"], "not every top-five line of both sides, by rank, defence first on a tie");
  assert.doesNotMatch(html, /smore/, "the drawer cut lines; it shows them all");
  assert.match(html, /<a href="teams\.html#games">[^<]+<\/a>/, "the drawer's sheet does not link the Teams page's games"); assert.doesNotMatch(html, /href="(defence|offence)\.html"/, "the drawer links a redirect stub");
  assert.match(html, /top five of 32/, "the section does not say what a place is out of");
  assert.match(html, /<b>1g<\/b> marks a line from a single game/, "the foot does not explain the one-game mark");
  assert.match(html, /not a price on its own: the model already prices a defence through its fitted allowances/, "the foot borrows the matchup panel's 'not in a price', which is false for the sheets");
  assert.match(html, /through week 3/, "the foot does not name the window");
  /* The drawer's lines take the five-column grid the home card's do, and the panel is boxed. */
  const css = src(SHEET);
  assert.match(css, /\.scard\.mini \.slines li,\.mu\.cheat \.slines li\{grid-template-columns:auto auto auto 1fr auto\}/, "the drawer's five-child lines do not get the five-column grid");
  assert.match(css, /\.mu\.cheat\{[^}]*border:1px solid var\(--line\)/, "the cheat panel has no panel chrome");
  assert.ok(html.indexOf('class="mu"') < html.indexOf('class="mu cheat"'), "the cheat sheet does not follow the matchup panel");
  /* A game with nothing in the top five on either side: no section at all. */
  const j = app.__rows.findIndex((r) => r.g.id === "g2");
  assert.doesNotMatch(panelFor(j), /Cheat sheet/, "a section with nothing to say");
  /* Without the sheets on the file, without the module, or with a stale module that lacks listHtml: nothing, and no error, each on its own. */
  const bare = await mountBoard({ tendencies: TENDENCIES, games: GAMES, ratings: RATINGS });
  assert.doesNotMatch(bare.panelFor(bare.app.__rows.findIndex((r) => r.g.id === "g1")), /Cheat sheet|slines/, "a cheat-sheet section with no sheets and no module");
  const noModule = await mountBoard({ tendencies: TENDENCIES, games: GAMES, ratings: RATINGS, sheets, sheetModule: false });
  assert.doesNotMatch(noModule.panelFor(noModule.app.__rows.findIndex((r) => r.g.id === "g1")), /Cheat sheet|slines/, "sheets on the file but no module: a section anyway");
  const stale = await mountBoard({ tendencies: TENDENCIES, games: GAMES, ratings: RATINGS, sheets, sheetModule: "stale" });
  assert.doesNotMatch(stale.panelFor(stale.app.__rows.findIndex((r) => r.g.id === "g1")), /Cheat sheet|slines/, "a cached module without listHtml took the drawer down or rendered");
  const noSheets = await mountBoard({ tendencies: TENDENCIES, games: GAMES, ratings: RATINGS, sheets: {}, sheetModule: true });
  assert.doesNotMatch(noSheets.panelFor(noSheets.app.__rows.findIndex((r) => r.g.id === "g1")), /Cheat sheet|slines/, "the module but no sheets: a section anyway");
  /* The page loads the module before the board. */
  const nflHtml = src("nfl.html");
  assert.ok(nflHtml.indexOf('<script src="sheet-page.js"></script>') > 0 && nflHtml.indexOf('<script src="sheet-page.js"></script>') < nflHtml.indexOf('<script src="football-board.js"></script>'), "nfl.html does not load sheet-page.js before the board");
});

test("the matchup section renders for a game whose teams are in the tendencies file", async () => {
  const { app, panelFor } = await mountBoard({ tendencies: TENDENCIES, games: GAMES, ratings: RATINGS });
  const i = app.__rows.findIndex((r) => r.g.id === "g1");
  const html = panelFor(i);
  assert.match(html, /class="mu"/, "no matchup section on a game both of whose teams are profiled");
  // Both directions, not just the home one.
  assert.match(html, /KC offence vs LAC defence/);
  assert.match(html, /LAC offence vs KC defence/);
  // Every family the panel promises.
  for (const f of ["deep pass", "short pass", "inside run", "outside run", "play action", "vs blitz"]) {
    assert.ok(html.includes(f), `the matchup table has no "${f}" row`);
  }
  // The tags, on the fixture built to trigger them.
  assert.match(html, /class="tag soft"/, "a defence 0.39 EPA worse than league is not tagged soft");
  assert.match(html, /class="tag tough"/, "a defence 0.71 EPA better than league is not tagged stout");
  assert.match(html, /leans in|avoids/, "an offence 7 points off the league share is not tagged");
  // The caveat that keeps this descriptive.
  assert.match(html, /nothing here is in a price yet/i);
  assert.match(html, /week 2/, "the footer does not say which week the play-by-play runs through");
});

test("a game whose teams are not in the tendencies file shows no matchup section", async () => {
  const { app, panelFor } = await mountBoard({ tendencies: TENDENCIES, games: GAMES, ratings: RATINGS });
  const i = app.__rows.findIndex((r) => r.g.id === "g2");
  const html = panelFor(i);
  assert.doesNotMatch(html, /class="mu"/, "a game of two unprofiled teams still rendered a matchup section");
  assert.ok(html.includes("projection"), "the rest of the panel disappeared with it");
});

test("a game's drawer leads with the market's line, shows the projection as that line nudged, and names the model alone as such", async () => {
  const nfl = (await import("./nfl.js")).default;
  const lined = GAMES.map((g) => (g.id === "g1" ? Object.assign({}, g, { line: { spread: 6, total: 54.5, homeML: 237, awayML: -290, book: "DraftKings" } }) : g));
  const { app, panelFor } = await mountBoard({ tendencies: TENDENCIES, games: lined, ratings: RATINGS });
  const i = app.__rows.findIndex((r) => r.g.id === "g1");
  const html = panelFor(i);
  const pr = nfl.projectGame(RATINGS, "LAC", "KC", {}), a = nfl.anchorGame(pr, lined[0].line);
  assert.ok(html.indexOf("<td>market</td>") < html.indexOf("<td>projection</td>"), "the line does not lead");
  assert.ok(html.includes("<b>LAC " + a.homePts.toFixed(1) + "</b> — <b>KC " + a.awayPts.toFixed(1) + "</b>"), "the projection row is not the anchored one");
  assert.match(html, /<td>projection<\/td><td>[^]*?the line moved 10% of the way to the model/);
  assert.ok(html.includes("<td>model alone</td>") && html.includes("LAC " + pr.homePts.toFixed(1)), "the model's own numbers are not on their own row");
  assert.match(html, /<td>moneyline<\/td><td><b>KC ML<\/b>/, "the moneyline side is not the anchored favourite");
  /* The fetcher writes null for a number the book did not post: it must not print. */
  const half = await mountBoard({ tendencies: TENDENCIES, games: GAMES.map((g) => (g.id === "g1" ? Object.assign({}, g, { line: { spread: 6, total: null } }) : g)), ratings: RATINGS });
  assert.doesNotMatch(half.panelFor(half.app.__rows.findIndex((r) => r.g.id === "g1")), /null|NaN/, "a missing total printed");
  /* No line: one projection row, the model's, and no row pretending to be a second opinion. */
  const g2 = panelFor(app.__rows.findIndex((r) => r.g.id === "g2"));
  assert.doesNotMatch(g2, /model alone/);
  /* A total alone anchors no margin: no second row with the same margin under another name. */
  const tot = await mountBoard({ tendencies: TENDENCIES, games: GAMES.map((g) => (g.id === "g1" ? Object.assign({}, g, { line: { spread: null, total: 44 } }) : g)), ratings: RATINGS });
  assert.doesNotMatch(tot.panelFor(tot.app.__rows.findIndex((r) => r.g.id === "g1")), /model alone|null/);
  assert.match(g2, /<td>projection<\/td>/);
});

test("a board with no tendencies file loaded renders every game without one", async () => {
  const { app, panelFor } = await mountBoard({ tendencies: undefined, games: GAMES, ratings: RATINGS });
  for (let i = 0; i < app.__rows.length; i++) {
    assert.doesNotMatch(
      panelFor(i), /class="mu"/,
      "the matchup section rendered with no tendencies file loaded",
    );
  }
});

test("the board re-types none of tendencies.mjs: the thresholds, the families and the ranks come from tendencies-core.js, which the page loads", async () => {
  /* The two tag thresholds and the family table used to be copied into
     the board because tendencies.mjs is an ES module, with a test for
     drift. The copy is gone: tendencies-core.js is the one copy, loaded by
     nfl.html, imported by tendencies.mjs, and read by the board. */
  const t = await import("./tendencies.mjs");
  const core = (await import("./tendencies-core.js")).default;
  assert.equal(t.LEAN_SHARE, core.LEAN_SHARE); assert.equal(t.SOFT_EPA, core.SOFT_EPA);
  assert.equal(t.matchup, core.matchup, "tendencies.mjs does not re-export the core's matchup");
  assert.equal(t.rank, core.rank);
  const js = src("football-board.js");
  assert.doesNotMatch(js, /LEAN_SHARE\s*=\s*[\d.]|SOFT_EPA\s*=\s*[\d.]|\{family:'/, "football-board.js re-types a threshold or the family table");
  assert.doesNotMatch(js, /TODO\(simplify\): tendencies/, "the TODO this retires is still there");
  assert.match(js, /BetHouseTendencyCore/, "the board does not read the core");
  assert.match(js, /TCORE\.matchup\(off,def,lg\)/, "the matchup rows are not the core's");
  assert.match(js, /TCORE\.rank\(/, "the ranks are not the core's");
  assert.match(src("nfl.html"), /<script src="tendencies-data\.js"><\/script>\s*<script src="tendencies-core\.js"><\/script>/, "nfl.html does not load the core after the data");
  for (const f of core.FAMILIES) { assert.ok(t.METRICS.includes(f.share), f.share + " is not a metric"); assert.ok(t.METRICS.includes(f.epa), f.epa + " is not a metric"); }
});

test("the matchup table fits a 390px phone without widening the page", () => {
  const css = src(SHEET);
  const rule = css.match(/\.mfam\{[^}]*\}/);
  assert.ok(rule, `${SHEET} has no .mfam rule — the matchup table is unstyled`);
  const cols = rule[0].match(/grid-template-columns\s*:\s*([^;}]+)/);
  assert.ok(cols, `${SHEET}: .mfam declares no columns`);
  assert.match(cols[1], /^\s*1fr\b/, ".mfam's first column is not flexible, so long family names widen the page");
  const fixed = [...cols[1].matchAll(/(\d+)px/g)].reduce((a, m) => a + Number(m[1]), 0);
  assert.ok(
    fixed <= 220,
    `.mfam reserves ${fixed}px of fixed columns; a 390px phone leaves about 338px inside the panel, ` +
      `so anything over ~220 squeezes the family name to nothing`,
  );
});

/* ------------------------------------------------------------------ *
 * Direction B (2026-10-16): the board's controls sit in one sticky bar,
 * the method paragraph folds under the table, and on a phone only the
 * bet-type strip pins with the rest behind a Filters button.
 * ------------------------------------------------------------------ */

test("nfl.html: one sticky control bar (bet type, find, the controls row, a Filters button), the parlay strip under it, the method folded under the table", () => {
  const html = src("nfl.html"), m = markup("nfl.html"), css = src(SHEET);
  const bar = (m.match(/<div class="cbar" id="bar">[\s\S]*?<\/div>\s*<div class="controls" id="parlayctl"/) || [])[0];
  assert.ok(bar, "no #bar before the parlay strip");
  for (const id of ["lab-view", "view", "find", "controls", "filters"]) assert.match(bar, new RegExp('id="' + id + '"'), "#bar has no #" + id);
  assert.ok(bar.indexOf('id="view"') < bar.indexOf('id="find"') && bar.indexOf('id="find"') < bar.indexOf('id="controls"') && bar.indexOf('id="controls"') < bar.indexOf('id="filters"'), "the bar's order is not bet type, find, controls, Filters");
  assert.doesNotMatch(m.match(/<header>[\s\S]*?<\/header>/)[0], /class="ctl"/, "a control is still in the header");
  assert.match(bar, /<button type="button" class="filters" id="filters" aria-expanded="false" aria-controls="controls">Filters<\/button>/, "the Filters button is not a toggle for the controls row");
  // The method under the table, folded, still written into #note by the board.
  const after = m.slice(m.indexOf('id="app"'));
  assert.match(after, /<details class="method" id="how"><summary>How this works<\/summary><div class="note" id="note"><\/div><\/details>/, "the method paragraph is not folded under the table (a .method details, since .how is the drawer's list)");
  assert.ok(m.indexOf('id="note"') > m.indexOf('id="app"'), "#note is still above the table");
  // The bar sticks; on a phone the controls row hides until Filters opens it, and Filters shows only there.
  assert.match(css, /\.cbar\{[^}]*position:sticky[^}]*top:0/, "the bar does not stick");
  assert.match(css, /\.cbar \.filters\{[^}]*display:none/, "the Filters button shows on a desktop");
  assert.match(css, /@media \(max-width:760px\)\{[^@]*\.cbar \.controls\{display:none\}[^@]*\.cbar\.open \.controls\{display:flex[^@]*\.cbar \.filters\{display:inline-flex/, "on a phone the controls row is not behind the Filters button");
  assert.doesNotMatch(css, /\.cbar \.controls\{[^}]*!important/, "display !important on .controls would tie with [hidden]");
  // The fold's summary style stops at the fold: the note's own "How it was checked" disclosure keeps .note summary.
  assert.doesNotMatch(css, /\.method summary\{/, "the fold's summary rule reaches the note's nested disclosure");
  assert.match(css, /\.method>summary\{/, "no rule for the fold's summary");
  // No Filters button over an empty row: the game view hides every control.
  assert.match(css, /\.cbar:not\(:has\(#controls>\.ctl:not\(\[hidden\]\)\)\) \.filters\{display:none\}/, "Filters can open an empty row on the game view");
  // The toggle: a class on the bar and the button's state, nothing else.
  assert.match(html, /bar\.classList\.toggle\('open'\)/, "Filters does not toggle the bar");
  assert.match(html, /setAttribute\('aria-expanded'/, "Filters does not report its state");
});

test("baseball.html: the same sticky control bar (bet type, the controls row, Filters), the method folded under the board", () => {
  const html = src("baseball.html"), m = markup("baseball.html");
  const bar = (m.match(/<div class="cbar" id="bar">[\s\S]*?<\/div>\s*<div id="betlog">/) || [])[0];
  assert.ok(bar, "no #bar before the bet log");
  for (const id of ["lab-view", "view", "controls", "tbwrap", "lu", "top", "daywrap", "sugwrap", "filters"]) assert.match(bar, new RegExp('id="' + id + '"'), "#bar has no #" + id);
  assert.ok(bar.indexOf('id="view"') < bar.indexOf('id="controls"') && bar.indexOf('id="controls"') < bar.indexOf('id="filters"'), "the bar's order is not bet type, controls, Filters");
  assert.doesNotMatch(m.match(/<header>[\s\S]*?<\/header>/)[0], /class="ctl"/, "a control is still in the header");
  assert.match(bar, /<button type="button" class="filters" id="filters" aria-expanded="false" aria-controls="controls">Filters<\/button>/, "the Filters button is not a toggle for the controls row");
  const after = m.slice(m.indexOf('id="board"'));
  assert.match(after, /<details class="method" id="how"><summary>How this works<\/summary><div class="note" id="note"><\/div><\/details>/, "the method paragraph is not folded under the board");
  assert.match(html, /bar\.classList\.toggle\('open'\)/, "Filters does not toggle the bar");
  assert.match(html, /setAttribute\('aria-expanded'/, "Filters does not report its state");
  // The live warnings (a replay day, games under way) stay in view above the board; only the method folds.
  assert.ok(m.indexOf('id="warn"') > m.indexOf('id="bar"') && m.indexOf('id="warn"') < m.indexOf('id="board"'), "#warn is not between the bar and the board");
  assert.match(html, /warnings\.push\('This day is over\./, "the replay warning is not a warning");
  assert.match(html, /warnings\.push\('<b>'\+liveN\+' game'/, "the games-under-way line is not a warning");
  assert.doesNotMatch(html, /Prices are |odds-data|BetHouseOdds|BetHouseEdge|fair price/, "the baseball page still carries a price surface (removed 2026-10-17)");
  assert.match(html, /warn\.innerHTML = warnings\.join\(' '\);\s*warn\.hidden = !warnings\.length;/, "the warnings are not written to #warn, hidden when there are none");
  assert.doesNotMatch(html, /note\.innerHTML \+=/, "something still appends to the folded note");
});

test("the tendencies file is loaded by the board that has play-by-play", () => {
  assert.match(src("nfl.html"), /<script src="tendencies-data\.js"><\/script>/, "nfl.html does not load tendencies-data.js");
});

/* ------------------------------------------------------------------ *
 * Filters and sorts on the football boards (2026-09-29)
 *
 * The rows are narrowed by team and position and re-ordered by
 * projection or boost. (A typed price with its edge lived here until
 * 2026-10-17, when the site stopped showing odds: nothing on the board
 * is a price now, and the test below pins that.) Source contracts first,
 * then the real script mounted against the stub.
 * ------------------------------------------------------------------ */

test("the football board loads watchlist.js before the board script", () => {
  for (const page of ["nfl.html"]) {
    const html = src(page);
    const w = html.indexOf('src="watchlist.js"'), b = html.indexOf('src="football-board.js"');
    assert.ok(w >= 0, `${page} does not load watchlist.js`);
    assert.ok(w < b, `${page} loads watchlist.js after the board`);
  }
});

/* Enough players for every filter and sort to have something to do. */
const PLAYERS = [
  { id: "a", name: "Alpha Wide", team: "KC", pos: "WR", games: 10, tds: 8, carries: 0, targets: 80, recYds: 900, rushYds: 0, recs: 60, passAtt: 0, passYds: 0, opp: "LAC",
    recent: [["260928", "DEN", 110, 8, 0, 0, 1], ["260921", "NYG", 40, 3, 0, 0, 0], ["250914", "LV", 75, 6, 0, 0, 2]] },
  { id: "b", name: "Bravo Back", team: "LAC", pos: "RB", games: 10, tds: 2, carries: 150, targets: 20, recYds: 100, rushYds: 700, recs: 15, passAtt: 0, passYds: 0, opp: "KC" },
  { id: "c", name: "Charlie End", team: "KC", pos: "TE", games: 10, tds: 0, carries: 0, targets: 60, recYds: 500, rushYds: 0, recs: 45, passAtt: 0, passYds: 0, opp: "LAC" },
  // On a bye this week: no game, no opponent, so not on the board (2026-12-10).
  { id: "d", name: "Delta Bye", team: "ZZZ", pos: "RB", games: 10, tds: 3, carries: 120, targets: 10, recYds: 60, rushYds: 500, recs: 8, passAtt: 0, passYds: 0, opp: null },
  // A defensive listing with a trick-play record: not a position the board files under.
  { id: "e", name: "Echo Safety", team: "LAC", pos: "S", games: 10, tds: 1, carries: 12, targets: 0, recYds: 0, rushYds: 40, recs: 0, passAtt: 0, passYds: 0, opp: "KC" },
  // In the other game, so a slip from stars can carry two legs.
  { id: "f", name: "Foxtrot Back", team: "AAA", pos: "RB", games: 10, tds: 4, carries: 140, targets: 20, recYds: 120, rushYds: 600, recs: 15, passAtt: 0, passYds: 0, opp: "BBB" },
];

/** Mount the real board on the TD view with players and watchlist.js present. */
async function mountPlayers({ players, storage, storageThrows, noWatchlist, search, pools, games, record, teamFactors, noChips, model, bound, props, generated, bets }) {
  /* `bound`: a model with other constants (nfl.bind(...)), for a term the shipped constants hold at 0. */
  const nfl = bound || (await import("./nfl.js")).default;
  const doc = stubDoc();
  const store = new Map(Object.entries(storage || {}));
  const win = { BetHouseParlay: (await import("./parlay.js")).default, BetHouseFaces: (await import("./faces.js")).default, pushed: [], listeners: {} };
  win.location = { search: search || "", pathname: "/nfl.html" };
  win.history = { pushState(_s, _t, url) { win.pushed.push(url); }, replaceState(_s, _t, url) { win.pushed.push(url); } };
  win.addEventListener = (type, fn) => { (win.listeners[type] = win.listeners[type] || []).push(fn); };
  if (!noWatchlist) win.BetHouseWatchlist = (await import("./watchlist.js")).default;
  if (!noChips) win.BetHouseChips = (await import("./chips.js")).default;
  /* `props`: the file fetch-props.mjs writes, with the module that prices it, as nfl.html loads them. */
  if (props) win.BetHouseProps = (await import("./props.js")).default;
  if (bets) win.BetHouseBets = (await import("./bets.js")).default;
  if (storageThrows) Object.defineProperty(win, "localStorage", { get() { throw new Error("SecurityError: storage is disabled"); } });
  else win.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
  // eslint-disable-next-line no-new-func
  new Function("window", "document", src("football-board.js"))(win, doc);
  win.BetHouseFootballBoard.mount({
    model: nfl,
    data: {
      season: 2026, week: 2, statsSeasons: [2025, 2026], generated: generated || "2026-09-21T00:00", gamesCached: 2,
      games: games || GAMES, ratings: RATINGS, teamFactors: teamFactors || {}, players, pools: pools || {}, usagePool: [],
      ...(model ? { model } : {}),
    },
    record: record || null, props: props || null, league: "NFL", fetcher: "fetch-nfl.mjs",
    copy: {
      noteTD: "n", noteStat: Object.fromEntries(Object.keys(nfl.STATS).map((k) => [k, "n"])),
      noteGames: "n", gameBanner: "<p>n</p>", mlVerdict: "n", gameHonestly: "n", footer: "<p>n</p>",
    },
  });
  const app = doc.getElementById("app");
  assert.ok(app.__rows && app.__rows.length, "the touchdown view rendered no rows");
  const press = (id, label) => {
    const b = doc.getElementById(id).children.find((x) => x.textContent === label);
    assert.ok(b, `no "${label}" button in #${id}`);
    b.handlers.click[0]();
  };
  return { app, doc, win, store, press };
}

test("team, game and position filters narrow the rows, a team with no game this week is off the board, roster noise is not a position", async () => {
  const { app, doc, press } = await mountPlayers({ players: PLAYERS });
  assert.equal(app.__rows.length, 5);
  press("posseg", "WR");
  assert.deepEqual(app.__rows.map((r) => r.p.id), ["a"]);
  press("posseg", "All");
  // The stub's innerHTML setter keeps old children, so read the distinct labels.
  const labels = [...new Set(doc.getElementById("posseg").children.map((b) => b.textContent))];
  assert.deepEqual(labels, ["All", "QB", "RB", "WR", "TE"].filter((l) => l === "All" || PLAYERS.some((p) => p.pos === l)), "only the positions the board files under, in depth-chart order");
  assert.ok(!labels.includes("S"), "a safety with a trick-play record is not a filter button");
  const sel = doc.getElementById("teamsel");
  const teams = sel.children.map((o) => o.value);
  /* 2026-12-10, the owner's rule: a team with no game this week (week 14: DAL, ARI) is on no view, as consistency.html already had it. */
  assert.ok(!teams.includes("ZZZ"), "a team with no game this week is still a choice");
  assert.ok(!app.__rows.some((r) => r.p.team === "ZZZ"), "a player whose team has no game is on the board");
  sel.value = "KC"; sel.onchange();
  assert.deepEqual(app.__rows.map((r) => r.p.id).sort(), ["a", "c"]);
  sel.value = ""; sel.onchange();
  assert.equal(app.__rows.length, 5);
});

test("a browser that refuses storage still gets a board, and so does a page without watchlist.js", async () => {
  const { app } = await mountPlayers({ players: PLAYERS, storageThrows: true });
  assert.equal(app.__rows.length, 5, "the board did not render");
  const bare = await mountPlayers({ players: PLAYERS, noWatchlist: true });
  assert.equal(bare.app.__rows.length, 5, "the board did not render without watchlist.js");
  assert.doesNotMatch(bare.app.innerHTML, /data-star/, "a star with nothing behind it");
});

/* The site shows chances, not odds (2026-10-17): no price is typed, stored, shown or sorted on, and the
   price module is not loaded. Oracle: the user's instruction that the odds and the fair price were wrong. */
test("the football board carries no price: no input, no fair price, no edge, no Edge sort, no price module", async () => {
  const js = src("football-board.js");
  assert.doesNotMatch(js, /BetHouseEdge|fairPrice|evPct|americanToDecimal|slipprice|slipPrice|pxin|data-pk|PRICE_KEY|priceKey\(|parsePrices|validPrice/, "a price surface survives in football-board.js");
  const { app, doc, press } = await mountPlayers({ players: PLAYERS });
  assert.doesNotMatch(doc.getElementById("sortseg").innerHTML, /Edge/, "an Edge sort with no price behind it");
  assert.doesNotMatch(app.innerHTML, /class="px"|class="fair"|class="be fair"|fair |<input/, "a price cell, a fair price or an input on the rows");
  const i = app.__rows.findIndex((r) => r.p.id === "a");
  clickRow(app, i);
  const drawer = doc.getElementById("dbands").innerHTML + doc.getElementById("dbody").innerHTML;
  assert.doesNotMatch(drawer, /fair|<input|edge at|Price you are offered/i, "the drawer still offers a price");
  press("dtabs", "The arithmetic");
  assert.doesNotMatch(doc.getElementById("dbody").innerHTML, /<dt>Edge<\/dt>|fair/, "the arithmetic prices the row");
  for (const page of ["nfl.html", "slate.html", "parlays.html", "live.html", "baseball.html"]) assert.doesNotMatch(src(page), /edge\.js|BetHouseEdge/, page + " still loads the price module");
});


test("sort by boost orders rows by projection over his own rate, with no rate last", async () => {
  const { app, press } = await mountPlayers({ players: PLAYERS });
  press("sortseg", "vs his average");
  const ratio = (r) => r.s.observedRate > 0 ? r.s.lambda / r.s.observedRate : -Infinity;
  const got = app.__rows.map(ratio);
  for (let i = 1; i < got.length; i++) assert.ok(got[i - 1] >= got[i], `boost not descending at ${i}: ${got}`);
  assert.equal(app.__rows[app.__rows.length - 1].p.id, "c", "no touchdowns yet: no baseline, so last");
});



/* ------------------------------------------------------------------ *
 * The player drawer (phase 2, 2026-09-29)
 *
 * A row opens a drawer instead of an inline panel: the player's id goes
 * in the URL so a row is a link, Escape and the back button close it,
 * and its tabs are the overview, the ladder as threshold buttons, and
 * the recent games the fetcher wrote. Page and stylesheet contracts
 * first, then the real script against the stub window.
 * ------------------------------------------------------------------ */

test("the football board carries the drawer and its scrim, and the stylesheet fixes them to the viewport", () => {
  for (const page of ["nfl.html"]) {
    const html = src(page);
    assert.match(html, /<div[^>]*id="drawer"[^>]*role="dialog"[^>]*aria-modal="true"[^>]*hidden/, `${page}: no dialog drawer`);
    assert.match(html, /id="scrim"[^>]*hidden/, `${page}: no scrim`);
    assert.match(html, /id="dclose"/, `${page}: no close button`);
  }
  const css = src(SHEET);
  assert.match(css, /\.drawer\{[^}]*position:fixed/, "the drawer is not fixed to the viewport");
  assert.match(css, /\.scrim\{[^}]*position:fixed/, "the scrim is not fixed to the viewport");
  assert.match(css, /@media \(max-width:760px\)\{[^@]*\.drawer\{[^}]*(bottom:0|max-height)/, "no phone sheet rule for the drawer");
});

test("the board feature-detects the history API before touching it, and names its recent-games model calls", () => {
  const js = src("football-board.js");
  assert.match(js, /typeof window\.history/, "history is used without a feature check");
  assert.match(js, /N\.recentValues\(/); assert.match(js, /N\.recentHits\(/);
  assert.doesNotMatch(js, /id="why/, "the inline panel is still rendered");
});

const clickRow = (app, i) => {
  const btn = stubEl("button"); btn.setAttribute("data-i", String(i)); btn.setAttribute("aria-expanded", "false");
  app.handlers.click[0]({ target: { closest: (sel) => (sel === ".row" ? btn : null) } });
  return btn;
};

test("a row opens the drawer with the player in the URL; Escape and the back button close it and give focus back", async () => {
  const { app, doc, win, press } = await mountPlayers({ players: PLAYERS });
  const i = app.__rows.findIndex((r) => r.p.id === "a");
  const btn = clickRow(app, i);
  const drawer = doc.getElementById("drawer");
  assert.equal(drawer.hidden, false, "the drawer did not open");
  assert.equal(doc.getElementById("scrim").hidden, false);
  assert.ok(doc.getElementById("dbody").innerHTML.includes('class="dact"'), "the overview does not lead with the price row");
  press("dtabs", "The arithmetic");
  assert.ok(doc.getElementById("dbody").innerHTML.includes("carries"), "the arithmetic tab is not the reasoning cells");
  press("dtabs", "Overview");
  assert.ok(doc.getElementById("dtitle").textContent.includes("Alpha Wide"));
  assert.deepEqual(win.pushed.slice(-1), ["?player=a&prop=td"], "the URL does not name the player");
  const closeBtn = doc.getElementById("dclose");
  assert.ok(closeBtn.focused, "focus did not move to the close button");
  // Escape closes, the URL goes back to the bare board, focus returns to the row.
  const keys = doc.listeners.keydown; assert.ok(keys && keys.length, "no document keydown handler");
  keys[keys.length - 1]({ key: "Escape", preventDefault() {} });
  assert.equal(drawer.hidden, true);
  assert.equal(win.pushed.slice(-1)[0], "/nfl.html");
  assert.ok(btn.focused, "focus did not return to the row");
  // Open again, then the back button: a popstate to the bare path closes it without pushing.
  clickRow(app, i);
  const n = win.pushed.length;
  win.location.search = "";
  win.listeners.popstate[0]({});
  assert.equal(drawer.hidden, true);
  assert.equal(win.pushed.length, n, "a popstate must not push");
});

test("a deep link opens the drawer on that player, even one beyond the twenty-row cut", async () => {
  const many = [];
  for (let k = 0; k < 30; k++) many.push({ ...PLAYERS[0], id: "p" + k, name: "Player " + k, tds: 8 - (k % 7), recent: undefined });
  // p27 has the fewest touchdowns of the thirty, so he ranks under the cut.
  const { app, doc } = await mountPlayers({ players: many, search: "?player=p27&prop=td" });
  assert.equal(doc.getElementById("drawer").hidden, false, "the deep link did not open the drawer");
  assert.ok(doc.getElementById("dtitle").textContent.includes("Player 27"));
  assert.ok(app.__rows.length > 20, "the cut was not lifted to reach the player");
});

test("the recent-games tab draws one bar per row and the hit rate at the threshold, and nothing for a player with none", async () => {
  const { app, doc, press } = await mountPlayers({ players: PLAYERS });
  clickRow(app, app.__rows.findIndex((r) => r.p.id === "a"));
  press("dtabs", "Recent games");
  const body = doc.getElementById("dbody").innerHTML;
  assert.equal((body.match(/<rect class="bar/g) || []).length, 3, "one bar per recent row");
  assert.match(body, /scored in <b>2<\/b> of the last <b>3<\/b>/, "touchdowns: how many of the last games he scored in");
  clickRow(app, app.__rows.findIndex((r) => r.p.id === "b"));
  press("dtabs", "Recent games");
  assert.doesNotMatch(doc.getElementById("dbody").innerHTML, /<rect class="bar/, "a player with no rows has no chart");
  assert.match(doc.getElementById("dbody").innerHTML, /no game log/i);
});

/* A levelled receiving-yards pool: 400 games around a 60-yard projection. */
function recPool(nfl) {
  const exp = [], ratio = [];
  for (let k = 0; k < 400; k++) { exp.push(40 + (k % 40)); ratio.push(0.2 + ((k * 37) % 100) / 60); }
  return { recyds: nfl.sortedPool(exp, ratio, "recyds") };
}

/* ------------------------------------------------------------------ *
 * A book's line beside the board's numbers (props.js, 2026-11-24)
 *
 * Oracle: the request. A row shows the book's line beside the
 * projection's; the drawer prices the model at the BOOK's line. With no
 * file, or a file from another week, the board is exactly what it was.
 * ------------------------------------------------------------------ */
test("with a book's lines on file a stat row carries the book's line and its drawer prices the model at that line; without, nothing changes", async () => {
  const nfl = (await import("./nfl.js")).default;
  const P = (await import("./props.js")).default;
  /* Fetched now: the board shows a price only while it is under half a day old. */
  const props = { season: 2026, week: 2, fetched: new Date().toISOString(), source: "propline",
    offers: { a: { recyds: { draftkings: { line: 60.5, over: -110, under: -110, g: "g1" } }, td: { fanduel: { line: 0.5, over: 120, under: null, g: "g1" } } } } };
  const { app, press } = await mountPlayers({ players: PLAYERS, pools: recPool(nfl), props });
  const tdRow = app.__rows.find((r) => r.p.id === "a");
  assert.match(app.__detail(tdRow), /At the book[^]*<b>FanDuel<\/b>[^]*to score[^]*One-sided/, "the touchdown drawer has no book block");
  press("view", "Receiving yards");
  const r = app.__rows.find((x) => x.p.id === "a");
  assert.match(app.innerHTML, /<span class="bkc"><b>[ou] 60\.5<\/b><small>DK −110<\/small><\/span>/, "the row does not show the book's line and price");
  /* The row sits AT the book's line by default (2026-12-10): its line, our chance there beside the book's, and the gap. */
  assert.equal(r.line, 60.5); assert.equal(r.atBook, true);
  assert.ok(Math.abs(r.q.gap - 100 * (r.q.site - 0.5)) < 1e-9, "the gap is not ours minus the book's");
  assert.match(app.innerHTML, /<span class="be">\d+%<small>book 50%<\/small><\/span><span class="gapc[^"]*">[+−]\d+\.\d<\/span>/, "no chance-against-the-book and gap cells");
  const html = app.__detail(r);
  assert.match(html, /At the book[^]*<b>DraftKings<\/b><\/td><td>[^<]*<\/td><td>(over|under) <b>60\.5<\/b>/);
  const site = P.siteChance(nfl, { teamFactors: {}, pools: recPool(nfl) }, PLAYERS[0], "recyds", 60.5);
  assert.ok(html.includes("<b>" + (100 * Math.max(site.over, site.under)).toFixed(1) + "%</b>"), "the site's chance is not read at the book's line");
  assert.doesNotMatch(app.__detail(app.__rows.find((x) => x.p.id === "c")), /At the book/, "a player with no offer has a book block");
  /* No file, last week's, or one half a day old: the board as it was. */
  for (const other of [undefined, { ...props, week: 1 }, { ...props, fetched: new Date(Date.now() - 13 * 3600e3).toISOString() }]) {
    const plain = await mountPlayers({ players: PLAYERS, pools: recPool(nfl), props: other });
    plain.press("view", "Receiving yards");
    assert.doesNotMatch(plain.app.innerHTML, /<span class="bkc">/);
    assert.doesNotMatch(plain.app.__detail(plain.app.__rows.find((x) => x.p.id === "a")), /At the book/);
  }
});

test("the ladder tab is the model's rungs as buttons: the near rung pressed first, a press moves the headline and the recent-games threshold", async () => {
  const nfl = (await import("./nfl.js")).default;
  const { app, doc, press } = await mountPlayers({ players: PLAYERS, pools: recPool(nfl) });
  press("view", "Receiving yards");
  const i = app.__rows.findIndex((r) => r.p.id === "a");
  assert.ok(i >= 0, "no receiving row for a");
  clickRow(app, i);
  press("dtabs", "Alternate lines");
  let body = doc.getElementById("dbody").innerHTML;
  assert.match(body, /class="rungs"/);
  const rungs = nfl.ladder("recyds", app.__rows[i].exp, recPool(nfl).recyds);
  assert.equal((body.match(/<button class="rung/g) || []).length, rungs.length, "one button per rung");
  assert.match(body, /aria-pressed="true"/, "no rung pressed");
  const far = rungs[rungs.length - 1];
  const drawer = doc.getElementById("drawer");
  drawer.handlers.click[0]({ target: { closest: (sel) => (sel === "[data-rung]" ? { getAttribute: () => String(far.at) } : null) } });
  body = doc.getElementById("dbody").innerHTML;
  assert.ok(body.includes("<b>" + far.at + "+</b>"), "the headline did not move to the pressed rung");
  press("dtabs", "Recent games");
  body = doc.getElementById("dbody").innerHTML;
  const hits = nfl.recentHits("recyds", PLAYERS[0].recent, far.at);
  assert.match(body, new RegExp("reached <b>" + far.at + "\\+</b> in <b>" + hits + "</b> of the last <b>3</b>"), "the recent tab does not use the pressed rung");
});

test("the back button never pushes: a popstate to another player's URL switches the view and opens him without a new entry", async () => {
  const nfl = (await import("./nfl.js")).default;
  const { app, doc, win } = await mountPlayers({ players: PLAYERS, pools: recPool(nfl) });
  // The back on the touchdown view, then Back lands on the wide receiver's receiving-yards link:
  // the view switches, the back is not on it, and nothing may be pushed while doing so.
  clickRow(app, app.__rows.findIndex((r) => r.p.id === "b"));
  const n = win.pushed.length;
  win.location.search = "?player=a&prop=recyds";
  win.listeners.popstate[0]({});
  assert.equal(doc.getElementById("dtitle").textContent, "Alpha Wide");
  assert.equal(win.pushed.length, n, "a popstate pushed");
  assert.equal(doc.getElementById("drawer").hidden, false);
});

test("re-clicking the open row does not stack a duplicate URL", async () => {
  const { app, win } = await mountPlayers({ players: PLAYERS });
  const i = app.__rows.findIndex((r) => r.p.id === "a");
  clickRow(app, i); clickRow(app, i);
  assert.deepEqual(win.pushed, ["?player=a&prop=td"]);
});

test("a deep link to a player hidden by a filter clears the filter; one to nobody on the view closes quietly and leaves the cut alone", async () => {
  const { app, doc, win } = await mountPlayers({ players: PLAYERS, storage: {}, search: "?player=a&prop=td" });
  assert.equal(doc.getElementById("drawer").hidden, false);
  // Filter him out, then follow a link to him: the filter goes, he opens.
  const sel = doc.getElementById("teamsel"); sel.value = "LAC"; sel.onchange();
  assert.equal(doc.getElementById("drawer").hidden, true, "the drawer stayed open on a row the filter removed");
  win.location.search = "?player=a&prop=td"; win.listeners.popstate[0]({});
  assert.equal(doc.getElementById("drawer").hidden, false, "the deep link did not clear the filter");
  assert.equal(sel.value, "", "the team filter was not cleared");
  // A link to nobody: closed, quiet, and the twenty-row cut untouched.
  const before = win.pushed.length;
  win.location.search = "?player=nobody&prop=td"; win.listeners.popstate[0]({});
  assert.equal(doc.getElementById("drawer").hidden, true);
  assert.equal(win.pushed.length, before);
  assert.ok(app.__rows.length <= 20);
});

test("the slash shortcut stays out of an open drawer", async () => {
  const { app, doc } = await mountPlayers({ players: PLAYERS });
  clickRow(app, 0);
  const q = doc.getElementById("q"); q.focused = false;
  doc.activeElement = { tagName: "BUTTON" };
  for (const h of doc.listeners.keydown) h({ key: "/", preventDefault() {} });
  assert.ok(!q.focused, "the search box took focus from behind the dialog");
});

test("a page without the drawer markup is told to reload, like a stale model", async () => {
  const nfl = (await import("./nfl.js")).default;
  const doc = stubDoc(); const missing = new Set(["starseg", "tray"]);
  const real = doc.getElementById.bind(doc);
  doc.getElementById = (id) => (missing.has(id) ? null : real(id));
  const win = {};
  new Function("window", "document", src("football-board.js"))(win, doc);
  win.BetHouseFootballBoard.mount({ model: nfl, data: { season: 2026, week: 2, games: [], ratings: {}, teamFactors: {}, players: [], pools: {} }, record: null, league: "NFL", fetcher: "x", copy: { noteTD: "", noteStat: {}, noteGames: "", footer: "" } });
  assert.match(doc.getElementById("app").innerHTML, /Reload this page/);
});

/* ------------------------------------------------------------------ *
 * Stars and the compare tray (phase 3, 2026-09-29)
 *
 * A star beside a row keeps the player in the browser; "Starred only"
 * narrows the board to them; the slip can be built from them, through
 * the same candidate builder and gates as the slate; the drawer adds a
 * player to a tray that holds up to three side by side.
 * ------------------------------------------------------------------ */

test("the football board carries the star strip, the compare button and the tray", () => {
  for (const page of ["nfl.html"]) {
    const html = src(page);
    for (const id of ["starseg", "dcompare", "tray", "tcards", "tclear"]) assert.match(html, new RegExp(`id="${id}"`), `${page}: no #${id}`);
  }
  const css = src(SHEET);
  assert.match(css, /\.tray\{[^}]*position:fixed/, "the tray is not fixed to the viewport");
});

/* A star click, with the button it landed on: the row around it must not open. */
const clickStar = (app, key) => {
  const btn = stubEl("button"); btn.setAttribute("data-star", key);
  app.handlers.click[0]({ target: { closest: (sel) => (sel === "[data-star]" ? btn : sel === ".row" ? stubEl("button") : null) } });
  return btn;
};

test("a star is kept in the browser and lit in place without opening the row; Starred only narrows the board; another tab's stars survive a save", async () => {
  const { app, doc, win, store, press } = await mountPlayers({ players: PLAYERS, storage: { "bethouse.watch.v1": JSON.stringify(["XFL|zz"]) } });
  const W = win.BetHouseWatchlist;
  const ka = W.watchKey({ league: "NFL", playerId: "a" }), kf = W.watchKey({ league: "NFL", playerId: "f" });
  const btn = clickStar(app, ka);
  assert.equal(btn.getAttribute("aria-pressed"), "true", "the star did not light in place");
  assert.equal(doc.getElementById("dtitle").textContent, "", "a star click opened the drawer");
  clickStar(app, kf);
  assert.deepEqual(W.parseWatch(store.get(W.WATCH_KEY)).sort(), ["XFL|zz", ka, kf].sort(), "the stars were not remembered, or the other board's were lost");
  press("starseg", "Starred only");
  assert.deepEqual(app.__rows.map((r) => r.p.id).sort(), ["a", "f"]);
  assert.ok(app.innerHTML.includes('data-star="' + ka + '" aria-pressed="true"'), "a re-render does not light the star");
  press("starseg", "Starred only");
  assert.equal(app.__rows.length, 5, "the toggle did not come back off");
});

test("the slip from stars is the starred players' legs and nothing else, one per game, through the same gates", async () => {
  // A third game, so three stars can fill three legs.
  const games = GAMES.concat([{ id: "g3", home: "DDD", away: "CCC", date: "2030-01-03T00:00Z", completed: false }]);
  const players = PLAYERS.concat([{ id: "g", name: "Golf End", team: "CCC", pos: "TE", games: 10, tds: 5, carries: 0, targets: 70, recYds: 600, rushYds: 0, recs: 50, passAtt: 0, passYds: 0, opp: "DDD" }]);
  const { app, win, press } = await mountPlayers({ players, games });
  const W = win.BetHouseWatchlist, key = (id) => W.watchKey({ league: "NFL", playerId: id });
  clickStar(app, key("a")); clickStar(app, key("f"));
  press("parlayseg", "Suggest a parlay");
  press("pscope", "Starred");
  press("plegs", "3 legs");
  assert.ok(app.innerHTML.includes("Cannot build that slip"), "two stars cannot fill three legs");
  clickStar(app, key("g"));
  press("plegs", "3 legs");
  const why = (app.innerHTML.match(/Cannot build that slip<\/h3><div>([^<]*)/) || [])[1];
  assert.ok(!app.innerHTML.includes("Cannot build that slip"), "three stars in three games did not build: " + why + " | candidates " + JSON.stringify((app.__candidates || []).map((c) => c.playerId + "@" + c.gameId)));
  assert.ok(app.__candidates.length, "no candidates");
  for (const c of app.__candidates) assert.ok(["a", "f", "g"].includes(String(c.playerId)), "a candidate nobody starred: " + c.playerId);
  assert.match(app.innerHTML, /Alpha Wide[\s\S]*Foxtrot Back|Foxtrot Back[\s\S]*Alpha Wide/, "the starred legs are not on the slip");
  // Unstar g and star b, who shares a game with a: one leg per game leaves two games, so three legs refuse.
  clickStar(app, key("g")); clickStar(app, key("b"));
  press("plegs", "3 legs");
  assert.ok(app.innerHTML.includes("Cannot build that slip"), "two games filled three legs");
});

test("the compare tray takes a player from the drawer, holds three at most, drops one on demand, and clears", async () => {
  const { app, doc } = await mountPlayers({ players: PLAYERS });
  const compare = doc.getElementById("dcompare"), tray = doc.getElementById("tray");
  const add = (id) => { clickRow(app, app.__rows.findIndex((r) => r.p.id === id)); compare.handlers.click[0](); };
  add("a");
  assert.equal(tray.hidden, false, "the tray did not appear");
  assert.equal((doc.getElementById("tcards").innerHTML.match(/class="tcard"/g) || []).length, 1);
  add("b"); add("c");
  assert.equal((doc.getElementById("tcards").innerHTML.match(/class="tcard"/g) || []).length, 3);
  add("f");
  assert.equal((doc.getElementById("tcards").innerHTML.match(/class="tcard"/g) || []).length, 3, "a fourth was taken");
  assert.equal(compare.disabled, true, "the full tray does not disable the button");
  tray.handlers.click[0]({ target: { closest: (sel) => (sel === "[data-untray]" ? { getAttribute: () => "b" } : null) } });
  assert.equal((doc.getElementById("tcards").innerHTML.match(/class="tcard"/g) || []).length, 2);
  assert.ok(!doc.getElementById("tcards").innerHTML.includes("Bravo Back"));
  assert.equal(compare.disabled, false, "the button did not come back once a card was dropped");
  doc.getElementById("tclear").handlers.click[0]();
  assert.equal(tray.hidden, true);
});

/* ------------------------------------------------------------------ *
 * The ledger (the restyle, 2026-09-29)
 *
 * Each football view is a headed table: caps column heads over the
 * thick-thin rule, one head per column the rows carry, and the view's
 * column set named on the .game so head and rows share a grid. The
 * header carries a stat tile of numbers the page has, and none it
 * does not.
 * ------------------------------------------------------------------ */

test("every football view renders one column-head row that names its columns, on a .game that names its column set", async () => {
  const nfl = (await import("./nfl.js")).default;
  const { app, press } = await mountPlayers({ players: PLAYERS, pools: recPool(nfl) });
  const heads = (html) => (html.match(/<div class="thead">([\s\S]*?)<\/div>/) || [])[1] || "";
  const labels = (html) => [...heads(html).matchAll(/<span[^>]*>([^<]*)<\/span>/g)].map((m) => m[1]).filter(Boolean);
  assert.equal((app.innerHTML.match(/class="thead"/g) || []).length, 1, "the touchdown view has no head row, or two");
  /* B1: the rule is that the row's first two columns are the rank and the player and every
     figure column has a head; the exact words are taste, and taste is allowed to move. */
  const headed = (html) => {
    const hs = [...heads(html).matchAll(/<span([^>]*)>([^<]*)<\/span>/g)];
    const cells = (html.match(/<button class="row[^"]*"[^>]*>([\s\S]*?)<\/button>/) || ["", ""])[1];
    const figures = (cells.match(/class="(prob|be|bkc|gapc)[ "]/g) || []).length;
    // A figure head is a right-aligned span (thead's r:1) with words in it; one per figure cell, exactly.
    const figureHeads = hs.filter((m) => /class="r[ "]/.test(m[1]) && m[2].trim()).length;
    return { labels: hs.map((m) => m[2]).filter(Boolean), figures, figureHeads };
  };
  let h = headed(app.innerHTML);
  assert.deepEqual(h.labels.slice(0, 2), ["Rk", "Player"]);
  assert.equal(h.figureHeads, h.figures, "a figure column has no head: " + h.labels.join(" | "));
  assert.match(app.innerHTML, /<div class="game v-td">/);
  press("view", "Receiving yards");
  h = headed(app.innerHTML);
  assert.deepEqual(h.labels.slice(0, 2), ["Rk", "Player"]);
  assert.equal(h.figureHeads, h.figures, "a figure column has no head: " + h.labels.join(" | "));
  assert.match(app.innerHTML, /<div class="game v-stat">/);
  press("view", "Spread & total");
  /* The game view is a schedule, not a ranking (2026-12-10): no rank head, the matchup leads. */
  assert.equal(labels(app.innerHTML)[0], "Matchup");
  assert.match(app.innerHTML, /<div class="game v-game nostar">/);
});

test("the stat tile carries the players projected and the build time, and a graded count only when there is a record", async () => {
  const { doc } = await mountPlayers({ players: PLAYERS });
  const tile = doc.getElementById("tile").innerHTML;
  assert.match(tile, /<b>5<\/b><span>players projected<\/span>/, "the count is not the players with a game this week");
  /* The board's age, not a clock time a reader has to subtract from (2026-12-10); a build over a day old is flagged. */
  assert.match(tile, /<div class="old"><b>\d+d<\/b><span>since the board was built<\/span><\/div>/);
  const fresh = await mountPlayers({ players: PLAYERS, generated: new Date(Date.now() - 3 * 3600e3).toISOString() });
  assert.match(fresh.doc.getElementById("tile").innerHTML, /<div><b>3h<\/b><span>since the board was built<\/span><\/div>/);
  assert.doesNotMatch(tile, /graded/, "a graded cell with no record behind it");
});

test("the stylesheet's column sets exist for every football view, and the tile sits flush right", () => {
  const css = src(SHEET);
  for (const v of ["v-td", "v-stat", "v-game"]) assert.match(css, new RegExp(`\\.game\\.${v}\\{--cols:`), `no column set for ${v}`);
  assert.match(css, /\.tile\{[^}]*margin-left:auto/);
  // The head's star track is the star's 40px minus the 10px grid gap, so its 1fr equals the row's.
  assert.match(css, /\.thead\{[^}]*grid-template-columns:var\(--cols\) 30px/);
});

test("the vs-rate pill says what the boost sort computes: up past +10%, down past -10%, steady between, nothing without a rate", async () => {
  const { app } = await mountPlayers({ players: PLAYERS });
  const rowHtml = (id) => { const i = app.__rows.findIndex((r) => r.p.id === id); const m = app.innerHTML.split('data-i="' + i + '"')[1] || ""; return m.split("</button>")[0]; };
  for (const r of app.__rows) {
    const html = rowHtml(r.p.id);
    if (!(r.s.observedRate > 0)) { assert.doesNotMatch(html, /class="pill/, r.p.name + ": a pill with no rate behind it"); continue; }
    const d = Math.round((r.s.lambda / r.s.observedRate - 1) * 100);
    const want = d >= 10 ? "pill up" : d <= -10 ? "pill down" : 'pill">steady';
    assert.ok(html.includes(want), r.p.name + ": " + d + "% should show " + want);
  }
});

/* ------------------------------------------------------------------ *
 * The live page (phase 5, 2026-09-29)
 *
 * A tracked prop is set from the drawer: a rung's "Track" button, or
 * "Track anytime TD" on the touchdown view. The page live.html reads
 * them back and polls the public feeds in the browser; live.js holds
 * the arithmetic and is tested on its own.
 * ------------------------------------------------------------------ */

test("the drawer offers a Track button on the pressed rung and on the touchdown view, keyed the way live.html reads", async () => {
  const nfl = (await import("./nfl.js")).default;
  const { app, doc, press, win } = await mountPlayers({ players: PLAYERS, pools: recPool(nfl) });
  const W = win.BetHouseWatchlist;
  clickRow(app, app.__rows.findIndex((r) => r.p.id === "a"));
  let body = doc.getElementById("dbody").innerHTML;
  assert.match(body, /data-track="[^"]*"[^>]*>Track anytime TD</, "no Track button on the touchdown overview");
  press("view", "Receiving yards");
  const i = app.__rows.findIndex((r) => r.p.id === "a");
  clickRow(app, i);
  press("dtabs", "Alternate lines");
  body = doc.getElementById("dbody").innerHTML;
  const m = body.match(/data-track="([^"]+)"[^>]*>Track (\d+)\+</);
  assert.ok(m, "no Track button for the pressed rung");
  // Pressing it stores a tracked prop for this player, this prop, that rung, in this game.
  const drawer = doc.getElementById("drawer");
  drawer.handlers.click[0]({ target: { closest: (sel) => (sel === "[data-track]" ? { getAttribute: (k) => (k === "data-track" ? m[1] : null) } : null) } });
  const tracks = W.parseTracks(win.localStorage.getItem(W.TRACK_KEY));
  assert.equal(tracks.length, 1);
  assert.equal(tracks[0].playerId, "a"); assert.equal(tracks[0].prop, "recyds"); assert.equal(tracks[0].rung, Number(m[2])); assert.equal(tracks[0].gameId, "g1"); assert.equal(tracks[0].sport, "football");
  assert.match(doc.getElementById("dbody").innerHTML, /Tracking \d+\+ ✓/, "the button does not say it is tracking");
});

test("the live tracker is part of My bets: the scripts it needs, the card list, the feed line, and live.html only sends a reader there", () => {
  const html = src("bets.html");
  for (const s of ["watchlist.js", "bets.js", "nfl.js", "nba.js", "live.js"]) assert.match(html, new RegExp(`src="${s}"`), `bets.html does not load ${s}`);
  for (const id of ["livesec", "cards", "tile", "updated", "keep"]) assert.match(html, new RegExp(`id="${id}"`), `bets.html has no #${id}`);
  assert.doesNotMatch(html, /fonts\.googleapis|https?:\/\/[^"]*\.(js|css)"/, "an off-origin script or sheet");
  assert.match(html, /L\.stateOf\(t, feed\)[\s\S]*L\.lineOf\(t, feed\)/, "the page reads a feed by sport itself instead of asking live.js");
  assert.match(html, /T\.outcomeOf\(t\.leg, t\.progress\.value\)/, "a final game settles nothing");
  assert.match(html, /t\.progress\.state !== 'post' \|\| !t\.progress\.fetched \|\| t\.progress\.stale/, "a bet can settle off a game that is not final, or a feed that is not answering");
  /* The two things the owner saw broken: a link typed into a text node, and an empty tile box. */
  assert.doesNotMatch(html, /createTextNode\([^)]*<a /, "a link is written into a text node and prints as markup");
  assert.match(markup("bets.html"), /<div class="tile" id="tile" hidden><\/div>/, "the tile shows as an empty box before there is a bet");
  assert.match(html, /Export a copy/, "no reminder to export");
  const stub = src("live.html");
  assert.match(stub, /<meta http-equiv="refresh" content="0; ?url=bets\.html">/);
  assert.match(stub, /<body>[\s\S]*<a href="bets\.html">/);
  assert.doesNotMatch(stub, /<script|<nav/);
});

test("slate.html is the home: the two-board switch, the week line, the game scroller, the top plays by the slip's rule, the research tabs, logos only from ESPN's CDN", () => {
  const html = src("slate.html"), m = markup("slate.html");
  for (const s of ["faces.js", "teams-data.js", "teams.js", "nfl.js", "watchlist.js", "bets.js", "home.js", "sheet-page.js", "consistency-page.js", "parlay.js", "parlay-page.js", "mlb-data.js", "nfl-data.js", "record.js", "nfl-record.js"]) {
    assert.match(html, new RegExp('<script src="' + s.replace(".", "\\.") + '"'), "slate.html loads " + s);
  }
  for (const id of ["tile", "week", "caveat", "gscroll", "vocab", "vrec", "playsec", "plays", "parsec", "research", "tabs", "conssec", "cheatsec", "foot"]) assert.match(m, new RegExp('id="' + id + '"'), "slate.html has #" + id);
  for (const gone of ["hero", "bstrip", "tops", "topsec", "gcards", "slate"]) assert.doesNotMatch(m, new RegExp('id="' + gone + '"'), "the old home's #" + gone + " is still on the page");
  for (const page of PAGES) assert.doesNotMatch(src(page), /id="(betsn|liven)"|getElementById\('(betsn|liven)'\)|el\('(betsn|liven)'\)/, page + " carries the old home's count badges, which no nav has any more");
  assert.doesNotMatch(m, /class="navlink"/, "the home still carries the boards' link row");
  for (const f of ["teams.html", "consistency.html", "parlays.html"]) assert.match(m, new RegExp('href="' + f.replace(".", "\\.") + '"'), "the home no longer links " + f);
  assert.doesNotMatch(html, /fonts\.googleapis|https?:\/\/[^"]*\.(js|css)"/, "an off-origin script or sheet");
  assert.doesNotMatch(html, /<img/, "the home hand-rolls an <img> instead of asking faces.js");
  assert.match(html, /F\.img\(u,'tlogo',36\)/, "the logo is not built by faces.js");
  assert.match(html, /H\.logoUrl\(/, "the src comes from home.js");
  // The boards' verdict travels with the numbers: the replay found the favourite and the lines do not beat the market.
  assert.match(html, /id="caveat"[^>]*>[^<]*market's line[^<]*replay found the model adds nothing to the closing line/, "the home shows the football numbers without saying whose they are");
  for (const gone of ["cfb", "pga", "golf", "CFB", "PGA"]) assert.doesNotMatch(html, new RegExp(gone), "the home still carries the removed " + gone + " board");
  // The top plays are the parlay page's rule and markup (one a family in turn, one a player), on the slate day's games, with their own guard; never a raw chance ranking.
  assert.match(html, /PP\.topPlays\(/, "the top plays are not the module's rule");
  assert.match(html, /PP\.playCardHtml\(/, "the play cards are not the module's markup");
  assert.match(html, /catch\(e\)\{ el\('playsec'\)\.hidden=true; \}/, "a fault in the plays is not contained to the section");
  assert.doesNotMatch(html, /sort\(function\([a-z],[a-z]\)\{ return [a-z]\.prob-[a-z]\.prob/, "the home ranks plays by raw chance");
  // The research tabs show one section at a time and a tab with nothing behind it cannot be pressed.
  assert.match(m, /<div class="tabs" id="tabs"[\s\S]*data-tab="cons"[\s\S]*data-tab="cheat"/, "the tabs do not name the two sections");
  assert.match(html, /b\.disabled=live\.indexOf\(b\.getAttribute\('data-tab'\)\)<0/, "a tab with nothing behind it is not disabled");
  // The legs are built once, on the slate day's games, and both the plays and the slip read that list.
  assert.equal((html.match(/PP\.legs\(/g) || []).length, 1, "the home builds the leg list more than once");
  assert.match(html, /gameIds:pids, legs:rawLegs\}/, "the slip does not take the prebuilt leg list");
});

test("the baseball board kept its page under its new name, and every board calls the home Home", () => {
  const b = src("baseball.html");
  assert.match(b, /<title>BetHouse — Baseball<\/title>/);
  assert.match(b, /BETHOUSE_MLB|mlb-data\.js/);
  for (const page of PAGES) assert.ok(NAV_LINKS(page).some((l) => l.href === "index.html" && l.label === "Tonight"), page + " links Tonight");
});

/* ------------------------------------------------------------------ *
 * Every image on the site follows one rule, and every page can draw one
 *
 * Headshots and team marks come from the leagues' own image services
 * through faces.js. Wherever a page writes an <img>, in markup or in a
 * script string, it carries no referrer, loads lazily and hides itself
 * when it does not load; and the only image hosts named anywhere are
 * ESPN's and MLB's. Every board loads faces.js so it can ask.
 * ------------------------------------------------------------------ */

test("faces.js is the only file that writes an <img>, its markup carries the house attributes, and only the leagues' image hosts are named", () => {
  const faces = src("faces.js");
  const imgs = faces.match(/<img[^>]*>/g) || [];
  assert.equal(imgs.length, 1, "faces.js builds the img once");
  for (const attr of [/referrerpolicy="no-referrer"/, /onerror="this\.hidden=true"/, /loading="lazy"/, /decoding="async"/, /alt="/, /width="/, /height="/]) {
    assert.match(imgs[0], attr, "the img markup lacks " + attr);
  }
  for (const page of PAGES.concat(["football-board.js", "home.js", "live.js", "bets.js", "watchlist.js"])) {
    assert.doesNotMatch(src(page), /<img/, page + " hand-rolls an <img> instead of asking faces.js");
    // Any url in the page that names an image host must be one of the two leagues' services.
    for (const url of src(page).match(/https?:\/\/[^"'\s)]+/g) || []) {
      if (!/(headshot|teamlogos|\.(png|jpe?g|gif|webp|svg)(\b|$))/i.test(url)) continue;
      assert.match(url, /^https:\/\/(a\.espncdn\.com|img\.mlbstatic\.com)\//, page + ": an image host that is not a league's: " + url);
    }
  }
  // The record page prints no player and no team, so it has no faces to load.
  for (const page of PAGES.filter((p) => p !== "record.html")) assert.match(src(page), /<script src="faces\.js"><\/script>/, page + " does not load faces.js");
  const hosts = faces.match(/https:\/\/[a-z0-9.-]+/g) || [];
  assert.deepEqual([...new Set(hosts)].sort(), ["https://a.espncdn.com", "https://img.mlbstatic.com"], "faces.js names a host that is not a league's");
});

test("every football row carries a face cell, the matchup its marks, and the drawer head the large photo for a player and marks for a game", async () => {
  const nfl = (await import("./nfl.js")).default;
  // The fixture's ids are letters (no photo, an empty disc); one player with a real-looking id gets the photo.
  const players = PLAYERS.concat([Object.assign({}, PLAYERS[0], { id: "2577417", name: "Numeric Guy" })]);
  const { app, doc, press } = await mountPlayers({ players, pools: recPool(nfl) });
  const rows = app.innerHTML.match(/<button class="row[^"]*" aria-haspopup="dialog" data-i="\d+">[\s\S]*?<\/button>/g) || [];
  assert.ok(rows.length, "no rows");
  for (const r of rows) {
    assert.match(r, /<span class="slot">\d+<\/span><span class="face">(<img [^>]*>)?<\/span><span class="who">/, "a row without its face cell between the rank and the name: " + r.slice(0, 160));
    assert.match(r, /<span class="mtch"><img class="tmark" [^>]*teamlogos\/nfl\/500\/[a-z0-9]+\.png&amp;w=80&amp;h=80/, "a matchup without the team's mark");
  }
  const numeric = rows.find((r) => r.includes("Numeric Guy"));
  assert.match(numeric, /<span class="face"><img [^>]*headshots\/nfl\/players\/full\/2577417\.png&amp;w=96&amp;h=70[^>]*><\/span>/, "a player with an id has no photo");
  assert.match(rows.find((r) => r.includes("Alpha Wide")), /<span class="face"><\/span>/, "a player without an id should keep an empty disc");
  clickRow(app, app.__rows.findIndex((r) => r.p.id === "2577417"));
  const df = doc.getElementById("dface").innerHTML;
  assert.match(df, /<span class="face"><img [^>]*&amp;w=200&amp;h=145/, "the drawer head has no large photo");
  assert.match(df, /<img class="tmark"/, "the drawer head has no team mark");
  press("view", "Spread & total");
  const game = (app.innerHTML.match(/<button class="row" aria-haspopup="dialog" data-i="0">[\s\S]*?<\/button>/) || [])[0] || "";
  assert.match(game, /<span class="face pair">(<img class="tmark" [^>]*>){2}<\/span>/, "a game row without both marks");
});

test("the stylesheet gives every column set a face track after the rank", () => {
  const css = src(SHEET);
  for (const m of css.matchAll(/\.game(?:\.v-[a-z]+)?\{--cols:([^;}]+)/g)) {
    // Desktop: rank, face, name. Phone: the rank is hidden (span.slot), the face leads.
    assert.match(m[1], /^(34px 44px 1fr|28px 1fr) /, "a column set without the face track: " + m[0]);
  }
  assert.match(css, /span\.slot,\.thead \.rk\{display:none\}/, "the phone rule that hides the rank with its head cell");
  assert.match(css, /\.face\{[^}]*border-radius:50%/);
  assert.match(css, /\.face img\{[^}]*object-fit:cover/);
  // The phone block overrides the disc's size with equal specificity, so the base rule must come first in the sheet.
  assert.ok(css.indexOf(".face{") < css.indexOf("@media (max-width:760px){"), "the .face base rule sits after the phone block and defeats its override");
  assert.ok(css.indexOf(".dface .face{") < css.indexOf("@media (max-width:760px){"), "the drawer face's base rule sits after the phone block");
  /* Tablets: a block under 960px hides some cells on the football views and gives each view a
     column set with exactly that many fewer tracks, so the grid still names every visible cell
     (the emitter at football-board.js writes the same cells on every view). It must precede the
     phone block so the phone's sets win below it and no fractional width falls in a gap. */
  const tracks = (v) => v.trim().split(/\s+/).length;
  const tab = css.match(/@media \(max-width:959px\)\{([\s\S]*?)\n\}/);
  assert.ok(tab, "no tablet block");
  assert.ok(css.indexOf("@media (max-width:959px){") < css.indexOf("@media (max-width:760px){"), "the tablet block must precede the phone block");
  for (const view of ["v-td", "v-stat"]) {
    // The cells the block hides on this view: every selector of every display:none rule in the block.
    const hidden = [];
    for (const rule of tab[1].matchAll(/([^{}]+)\{display:none\}/g)) {
      for (const sel of rule[1].split(",")) {
        const m = sel.trim().match(new RegExp("^\\.game\\." + view + " \\.row \\.([a-z]+)$"));
        if (m) hidden.push(m[1]);
      }
    }
    // Since the price cell went (2026-10-17) the block hides nothing on these views and only narrows the tracks.
    const re = new RegExp("\\.game\\." + view.replace(".", "\\.") + "\\{--cols:([^};]+)");
    const desk = css.slice(0, css.indexOf("@media")).match(re), tb = tab[1].match(re);
    assert.ok(desk && tb, view + ": a desktop and a tablet column set");
    assert.equal(tracks(tb[1]), tracks(desk[1]) - hidden.length, view + ": the tablet set's track count does not match the cells the block leaves visible");
  }
});

/* ------------------------------------------------------------------ *
 * The player card: what the drawer says about a player, and where
 *
 * The drawer's head is a hero (matchup label, name, position and model
 * rank, the large photo), then bands: the headline figure; why, at most three sentences naming the terms that moved him;
 * the projection against his own rate; and a receipt (only when a
 * record is mounted) saying this call was recorded before kickoff and
 * linking to the record page. The record's aggregate for the prop is
 * NOT on the card: it is the model's honesty, not his story. The
 * overview is the Track row and "how he gets there"; the arithmetic
 * (the labelled cells, "carries" included) is its own tab.
 * ------------------------------------------------------------------ */

test("the drawer's hero names the matchup, the position and the model rank in the whole field, and the bands say what the row says", async () => {
  const nfl = (await import("./nfl.js")).default;
  const record = { total: 900, days: [], props: { td: { label: "Anytime touchdown", n: 816, predicted: 21.9, actual: 20.7, bias: 1.2, brier: 0.15 } } };
  const { app, doc, press } = await mountPlayers({ players: PLAYERS, pools: recPool(nfl), record });
  const field = app.__rows.length;
  const i = app.__rows.findIndex((r) => r.p.id === "a");
  const r = app.__rows[i];
  clickRow(app, i);
  assert.equal(doc.getElementById("dtitle").textContent, "Alpha Wide", "the title is the name and nothing else");
  assert.equal(doc.getElementById("dkick").textContent, "KC vs LAC");
  assert.equal(doc.getElementById("dsub").textContent, "WR · Model rank #" + (i + 1) + " of " + field + " · Anytime TD");
  const bands = doc.getElementById("dbands").innerHTML;
  // The headline is the row's chance, to the digit, and nothing priced beside it.
  assert.match(bands, new RegExp('class="dband head"[\\s\\S]*Chance to score[\\s\\S]*<b class="fig">' + (100 * r.s.prob).toFixed(1) + '%</b>'), "the headline band is not the row's chance");
  assert.doesNotMatch(bands, /fair/, "a fair price on the headline band");
  // Why: his line first, with the numbers the arithmetic uses, then only the terms that moved him five percent or more.
  // Plain per-game counts beside the plain rate: the decay-weighted workload is labelled in the arithmetic tab.
  assert.match(bands, new RegExp('class="dband why"[\\s\\S]*<ul class="dwhy"><li><b>' + r.s.observedRate.toFixed(2) + '</b> TD a game on <b>' + (r.p.carries / r.p.games).toFixed(1) + '</b> carries and <b>' + (r.p.targets / r.p.games).toFixed(1) + '</b> targets over <b>' + r.p.games + '</b> games</li>'), "the why band does not lead with his plain line");
  assert.ok((bands.match(/<li>/g) || []).length <= 3, "the why band runs past three sentences");
  assert.doesNotMatch(bands, /offence <b>|defence <b>/, "the fixture's factors are 1, so no factor sentence should print");
  // The receipt: this call's own facts and the way to the record; the record's aggregate stays off the card.
  const receipt = (bands.match(/class="dband receipt"[\s\S]*?<\/div><\/div>/) || [""])[0];
  assert.match(receipt, /Recorded before kickoff/, "no receipt band");
  assert.match(receipt, /graded once the game is final/, "the receipt does not say when it is graded");
  assert.match(receipt, /<a href="record\.html#nfl">how this prop has graded →<\/a>/, "the receipt does not link to the record page");
  assert.doesNotMatch(bands, /calls graded|predicted 21\.9|816/, "the record's aggregate is on the card");
  assert.doesNotMatch(bands, /UTC/, "the fixture's build stamp carries no Z, so it must not be labelled UTC");
  // The rate band: the same direction as the row's pill, and the delta to the hundredth with the rounded percent.
  const ratio = r.s.lambda / r.s.observedRate, delta = r.s.lambda - r.s.observedRate, d = Math.round((ratio - 1) * 100);
  const cls = d >= 10 ? "up" : d <= -10 ? "down" : "steady";
  const rowHtml = app.innerHTML.match(new RegExp('data-i="' + i + '">[\\s\\S]*?</button>'))[0];
  assert.equal(cls !== "steady" ? rowHtml.includes('class="pill ' + cls + '"') : rowHtml.includes(">steady<"), true, "the fixture's pill does not match the computed direction");
  assert.match(bands, new RegExp('class="dband rate ' + cls + '"[\\s\\S]*vs his own rate[\\s\\S]*own rate ' + r.s.observedRate.toFixed(3) + ' a game[\\s\\S]*' + (delta >= 0 ? "\\+" : "\\u2212") + Math.abs(delta).toFixed(2) + ' TD \\(' + (d >= 0 ? "\\+" : "\\u2212") + Math.abs(d) + '%\\)'), "the rate band does not say the row's ratio");
  const over = doc.getElementById("dbody").innerHTML;
  assert.match(over, /class="dact"[\s\S]*Track anytime TD/, "the price and Track row is missing from the overview");
  assert.match(over, /Scored in <b>2<\/b> of his last <b>3<\/b> games/, "the overview does not say what his game log says");
  assert.doesNotMatch(over, /class="dcell"/, "the arithmetic is still on the overview");
  press("dtabs", "The arithmetic");
  const body = doc.getElementById("dbody").innerHTML;
  assert.ok((body.match(/class="dcell"/g) || []).length >= 8, "the arithmetic tab is not a grid of cells");
  assert.match(body, /<dl class="dcells">/, "the cells are not a definition list");
  assert.ok(body.includes("carries"), "the workload cell lost the word carries");
  assert.doesNotMatch(body, /<table>/, "the old definition table is still there");
  for (const label of ["Matchup", "Position", "Model rank", "Workload", "His own rate", "Offence", "Opponent", "Expected TDs", "Games"]) {
    assert.match(body, new RegExp('<dt>' + label + '</dt>'), "no cell labelled " + label);
  }
  assert.match(body, new RegExp('<dt>Model rank</dt><dd><b>#' + (i + 1) + ' of ' + field + '</b>'), "the rank cell disagrees with the hero");
  assert.match(body, new RegExp('<dt>Workload</dt><dd><b>' + r.s.perGameCarries.toFixed(1) + ' · ' + r.s.perGameReceiving.toFixed(1) + '</b>'), "the workload cell is not the row's per-game workload");
});

test("the model rank is the rank in the whole field, not on the page: the cut and the filter do not move it", async () => {
  const nfl = (await import("./nfl.js")).default;
  const many = Array.from({ length: 30 }, (_, k) => Object.assign({}, PLAYERS[0], { id: "m" + k, name: "Player " + k, tds: 1 + (k % 7), games: 10 }));
  const { app, doc, press } = await mountPlayers({ players: many, pools: recPool(nfl), search: "" });
  const shown = app.__rows.length;
  assert.ok(shown < 30, "the board did not cut the list");
  clickRow(app, shown - 1);
  const sub = doc.getElementById("dsub").textContent;
  assert.match(sub, /Model rank #\d+ of 30 ·/, "the denominator is the rows on screen, not the field: " + sub);
});

test("without a record the receipt band is absent; a stat view's card leads with the projection; a game row has no photo and no bands", async () => {
  const nfl = (await import("./nfl.js")).default;
  const record = { total: 900, days: [], props: { td: { label: "Anytime touchdown", n: 816, predicted: 21.9, actual: 20.7, bias: 1.2 }, recyds: { label: "Receiving yards, over", n: 457, predicted: 41, actual: 42.9, bias: -1.9 } } };
  const bare = await mountPlayers({ players: PLAYERS, pools: recPool(nfl) });
  clickRow(bare.app, bare.app.__rows.findIndex((r) => r.p.id === "a"));
  assert.doesNotMatch(bare.doc.getElementById("dbands").innerHTML, /receipt/, "a receipt band with no record behind it");
  const { app, doc, press } = await mountPlayers({ players: PLAYERS, pools: recPool(nfl), record });
  press("view", "Receiving yards");
  const i = app.__rows.findIndex((r) => r.p.id === "a");
  const r = app.__rows[i];
  clickRow(app, i);
  const bands = doc.getElementById("dbands").innerHTML;
  assert.match(bands, new RegExp('class="dband head"[\\s\\S]*Projected receiving yards[\\s\\S]*<b class="fig">' + Math.round(r.exp) + '</b>[\\s\\S]*over ' + r.line + ' hits ' + Math.round(100 * r.over) + '%'), "the stat card's headline is not the projection with the line and its chance");
  assert.match(bands, /class="dband receipt"[\s\S]*how this prop has graded →/, "the stat card has no receipt");
  assert.doesNotMatch(bands, /457|calls graded/, "the record's aggregate is on the stat card");
  assert.match(bands, new RegExp('class="dband why"[\\s\\S]*<li>Averages <b>' + (nfl.statTotal("recyds", r.p) / r.p.games).toFixed(0) + '</b> yards a game on <b>' + (nfl.statOpportunity("recyds", r.p) / r.p.games).toFixed(1) + '</b> targets over <b>' + r.p.games + '</b> games</li>'), "the stat why band does not lead with his average");
  assert.match(bands, new RegExp('<li>Cleared <b>' + Math.ceil(r.line) + '\\+</b> in <b>' + nfl.recentHits("recyds", r.p.recent, Math.ceil(r.line)) + '</b> of his last <b>3</b> games</li>'), "the stat why band does not count his recent games against the line");
  const avg = nfl.statTotal("recyds", r.p) / r.p.games, delta = r.exp - avg, d = Math.round((r.exp / avg - 1) * 100);
  assert.match(bands, new RegExp('own rate ' + avg.toFixed(0) + ' yards a game[\\s\\S]*' + (delta >= 0 ? "\\+" : "\\u2212") + Math.abs(delta).toFixed(0) + ' yards \\(' + (d >= 0 ? "\\+" : "\\u2212") + Math.abs(d) + '%\\)'), "the stat rate band does not say the row's ratio");
  assert.doesNotMatch(doc.getElementById("dbody").innerHTML, /class="dact"/, "the stat overview has an action row with nothing to act on: Track lives on the ladder tab");
  assert.match(doc.getElementById("dbody").innerHTML, /How he gets there[\s\S]*Cleared <b>\d+\+<\/b> in <b>\d<\/b> of his last <b>3<\/b> games\./, "a stat overview with no chips is an empty tab");
  press("dtabs", "The arithmetic");
  const body = doc.getElementById("dbody").innerHTML;
  for (const label of ["Projection", "Over the line", "Model rank", "Season average", "Opportunities", "Opponent", "Read off", "Games"]) assert.match(body, new RegExp('<dt>' + label + '</dt>'), "no cell labelled " + label);
  assert.match(body, new RegExp('<dt>Opportunities</dt><dd><b>' + (nfl.statOpportunity("recyds", r.p) / r.p.games).toFixed(1) + '</b><span>targets a game over ' + r.p.games + ' games'), "opportunities are not per game");
  assert.doesNotMatch(body, /<p class="verdict">/, "the stat prose verdict is still there");
  press("view", "Spread & total");
  clickRow(app, 0);
  assert.doesNotMatch(doc.getElementById("dface").innerHTML, /class="face"/, "a game row shows a player photo");
  assert.equal(doc.getElementById("dbands").innerHTML, "", "a game row shows player bands");
  assert.match(doc.getElementById("dkick").textContent, /^Week \d+$/);
  assert.match(doc.getElementById("dsub").textContent, /^SoFi Stadium · /, "a game row's subtitle does not name the venue");
  /* A4: the forecast the fetcher wrote on the game is a fact on the panel, rounded; a roof says so and carries no reading. */
  assert.match(doc.getElementById("dsub").textContent, / · forecast wind 18 mph · 61°F$/, "the game's forecast is not on its panel, or is not called one");
  clickRow(app, app.__rows.findIndex((r) => r.g && r.g.id === "g2"));
  assert.match(doc.getElementById("dsub").textContent, /roof$/, "a game under a roof does not say so");
  assert.doesNotMatch(doc.getElementById("dsub").textContent, /indoors|dome/, "the feed's roof flag does not say the roof was closed");
  assert.doesNotMatch(doc.getElementById("dsub").textContent, /wind|°F/);
});

test("the game projection sees the forecast, and at windK 0 it moves nothing", async () => {
  const nfl = (await import("./nfl.js")).default;
  const { app } = await mountBoard({ tendencies: TENDENCIES, games: GAMES, ratings: RATINGS });
  const r = app.__rows.find((x) => x.g && x.g.id === "g1");
  const bare = nfl.projectGame(RATINGS, "LAC", "KC", {});
  assert.equal(r.pr.total, bare.total, "the shipped windK is 0, so the forecast must not move the total");
  assert.equal(r.pr.windPts, 0);
});

test("the receipt is only claimed for a game that had not kicked off at the build", async () => {
  const nfl = (await import("./nfl.js")).default;
  const record = { total: 900, days: [], props: { td: { label: "Anytime touchdown", n: 816, predicted: 21.9, actual: 20.7, bias: 1.2 } } };
  const games = GAMES.map((g) => Object.assign({}, g, { date: "2020-01-01T00:00Z" }));
  const { app, doc } = await mountPlayers({ players: PLAYERS, pools: recPool(nfl), record, games });
  clickRow(app, app.__rows.findIndex((r) => r.p.id === "a"));
  assert.doesNotMatch(doc.getElementById("dbands").innerHTML, /receipt/, "a build after kickoff claims it was recorded before");
});

test("the stylesheet lays the card out: a wider panel, the photo as a 150px cutout before the phone block, cells in a grid with a phone rule", () => {
  const css = src(SHEET);
  assert.match(css, /\.drawer\{[^}]*width:min\(640px,100%\)/);
  assert.match(css, /\.dface \.face\{[^}]*width:150px[^}]*border-radius:0/, "the drawer photo is not the 150px cutout");
  assert.match(css, /\.dcells\{[^}]*grid-template-columns:repeat\(3,/, "the cells are not a three-column grid");
  assert.match(css, /@media \(max-width:760px\)\{[^@]*\.dcells\{[^}]*repeat\(2,/, "no two-column phone rule for the cells");
  for (const c of [".dkick{", ".dband{", ".dband.head", ".dband.receipt", ".dband.rate", ".dcell{", ".dcell dt{", ".dcell dd{"]) assert.ok(css.includes(c), "no rule for " + c);
});

/* ------------------------------------------------------------------ *
 * B0 — the card says why; the audit moves one click away
 *
 * The user put nhlpropking.com's card beside ours and said the board
 * carries too much text to tell why one player is a favourite. So: a
 * row wears up to three chips (chips.js, thresholds in one place), the
 * card's overview carries them with their notes, the parlay strip hides
 * behind one button, each board's footer is one line, and the record
 * tables live on record.html.
 * ------------------------------------------------------------------ */

/* A player whose data-file fields earn every chip: eight games, the last
   three heavier; a fifth of his team's red-zone touches; on the field
   for most snaps; a third of the air yards. */
const CHIPPED = Object.assign({}, PLAYERS[0], {
  id: "h", name: "Hotel Wide", games: 8, tds: 4, targets: 64, carries: 0,
  log: [[0, 0, 6, 0, 1, 0], [1, 0, 6, 0, 1, 0], [0, 0, 6, 0, 0, 0], [1, 0, 6, 0, 1, 0], [0, 0, 6, 0, 1, 0], [1, 0, 12, 0, 2, 0], [0, 0, 11, 0, 1, 0], [1, 0, 11, 0, 2, 0]],
  rz: { c: 0, t: 9, g: 0, n: 8 }, usage: { snap: 0.86, snapN: 8, tsh: 0.28, ays: 0.34, aysN: 8 },
});
/* The same team's other red-zone touches, so the share has a denominator. */
const TEAMMATE = Object.assign({}, PLAYERS[1], { id: "i", name: "India Back", team: "KC", opp: "LAC", rz: { c: 27, t: 0, g: 9, n: 8 } });

test("a row wears up to three chips under the name, each a chips.js chip, and none without chips.js", async () => {
  const chips = (await import("./chips.js")).default;
  const teamFactors = { LAC: { def: 1.21, allow: { recyds: 1.12 } }, KC: { def: 1, allow: {} } };
  const { app } = await mountPlayers({ players: PLAYERS.concat([CHIPPED, TEAMMATE]), teamFactors });
  const r = app.__rows.find((x) => x.p.id === "h");
  assert.ok(r, "the chipped player is not on the board");
  const expected = chips.forPlayer(CHIPPED, { teamRz: 36, oppFactor: 1.21, opp: "LAC", what: "touchdowns" });
  assert.deepEqual(r.chips.map((c) => c.id), expected.map((c) => c.id), "the row's chips are not what chips.js computes from the data file and the model's opponent factor");
  assert.deepEqual(r.chips.map((c) => c.id), ["volume", "redzone", "defence", "snaps", "deep"]);
  const row = app.innerHTML.match(new RegExp('data-i="' + r.i + '">[\\s\\S]*?</button>'))[0];
  const who = (row.match(/<span class="who">[\s\S]*?<span class="chips">([\s\S]*?)<\/span><\/span>/) || [])[1];
  assert.ok(who, "the row has no chips line under the name");
  const worn = [...who.matchAll(/<span class="chip( [a-z]+)?">([^<]*)/g)].map((m) => m[2]);
  // Five games at 6 targets, then 12, 11, 11: 11.3 against 6.0 over the five before, +89%.
  assert.deepEqual(worn, ["Volume up +89%", "Red zone 25%", "Soft D +21%"], "a row wears the first three chips, label and value");
  assert.match(who, /class="chip up">Volume up/, "volume up is not coloured up");
  // A player with none of the fields wears only what the model knows (the soft defence); one facing an average
  // defence wears none, and the line is absent, not empty.
  assert.deepEqual(app.__rows.find((x) => x.p.id === "a").chips.map((c) => c.id), ["defence"]);
  const plain = app.__rows.find((x) => x.p.id === "b");
  assert.deepEqual(plain.chips, []);
  assert.doesNotMatch(app.innerHTML.match(new RegExp('data-i="' + plain.i + '">[\\s\\S]*?</button>'))[0], /class="chips"/);
  // Without chips.js the board mounts and no row wears a chip.
  const bare = await mountPlayers({ players: PLAYERS.concat([CHIPPED, TEAMMATE]), teamFactors, noChips: true });
  assert.doesNotMatch(bare.app.innerHTML, /class="chip/);
});

/* ------------------------------------------------------------------ *
 * B6: colour beyond the headline figure. A cell in the arithmetic is
 * coloured only where it reports a delta the model computed (the offence
 * and opponent factors, the regression, the edge at a typed price), by
 * the direction of the number; a factor of one stays plain, and the edge
 * is a cell only when a price was typed. The home's tops wear the game's
 * stripe as the game cards do.
 * ------------------------------------------------------------------ */

test("the arithmetic colours a cell only where the model moved the number", async () => {
  const nfl = (await import("./nfl.js")).default;
  const rp = recPool(nfl).recyds;
  const pools = { recyds: rp, rushyds: rp };
  const teamFactors = { KC: { off: 1.15, def: 1, allow: { rushyds: 1.3 } }, LAC: { off: 1, def: 0.85, allow: {} } };
  const { app, doc, press } = await mountPlayers({ players: PLAYERS, pools, teamFactors });
  const arith = (id) => { const i = app.__rows.findIndex((r) => r.p.id === id); clickRow(app, i); press("dtabs", "The arithmetic"); return { r: app.__rows[i], body: doc.getElementById("dbody").innerHTML }; };
  /* Alpha (KC vs LAC): offence 15% over the league, opponent 15% under. */
  let { r, body } = arith("a");
  assert.match(body, /<dt>Offence<\/dt><dd><b class="up">×1\.15<\/b>/, "the offence's factor above one is not coloured up");
  assert.match(body, /<dt>Opponent<\/dt><dd><b class="down">LAC ×0\.85<\/b>/, "the opponent's factor below one is not coloured down");
  /* Bravo (LAC vs KC): both factors at one: nothing coloured. */
  ({ r, body } = arith("b"));
  assert.match(body, /<dt>Offence<\/dt><dd><b>×1\.00<\/b>/, "a factor of one is coloured");
  assert.match(body, /<dt>Opponent<\/dt><dd><b>KC ×1\.00<\/b>/, "a factor of one is coloured");
  assert.doesNotMatch(body, /<dt>Edge<\/dt>/, "an edge cell: nothing is priced");
  /* Rushing yards: KC gives up 30% more, applied at half strength, +15%, coloured up; the regression by its own direction. */
  press("view", "Rushing yards");
  ({ r, body } = arith("b"));
  assert.match(body, /<dt>Opponent<\/dt><dd><b class="up">KC \+15%<\/b>/, "the applied allowance is not coloured by its sign");
  const avg = nfl.statTotal("rushyds", r.p) / r.p.games;
  if (Math.abs(r.base - avg) >= 0.5) assert.match(body, new RegExp('<dt>Regressed to</dt><dd><b class="' + (r.base > avg ? "up" : "down") + '">'), "the regression is not coloured by its direction");
  const css = src(SHEET);
  assert.match(css, /\.dcell b\.up\{color:var\(--good\)\}/, "no rule for an up cell");
  assert.match(css, /\.dcell b\.down\{color:var\(--bad\)\}/, "no rule for a down cell");
});


/* ------------------------------------------------------------------ *
 * The vacated share on the page. The fetcher writes `vac` {r, c, o} on a
 * row whose teammates are ruled out; the board hands the ratios to the
 * model on every call (rows, slips), and the card says so only where the
 * model's strength moved the number: a why sentence and an arithmetic
 * cell naming who vacated. At the shipped strengths of 0 nothing is
 * printed, since nothing moved.
 * ------------------------------------------------------------------ */
test("the vacated ratios reach the model from the row, and the card names who vacated only where the number moved", async () => {
  const nfl = (await import("./nfl.js")).default;
  const players = PLAYERS.map((p) => (p.id === "a" ? { ...p, vac: { r: 0.4, c: 0, o: ["Xavier Out"] } } : p));
  const bound = nfl.bind({ tdVac: 1, yardVac: 1, recsVac: 1, rushVac: 1, rushrecVac: 1 });
  const { app, doc, press } = await mountPlayers({ players, pools: recPool(nfl), bound });
  let i = app.__rows.findIndex((r) => r.p.id === "a");
  let r = app.__rows[i];
  assert.equal(r.s.vacRec, 1.4, "the row's receiving ratio did not reach the touchdown score");
  assert.equal(r.s.vacRush, 1);
  assert.ok(Math.abs(r.s.vacFactor - 1.4) < 1e-9, "a receiver's whole workload is targets, so the factor on the rate is the receiving one");
  clickRow(app, i);
  assert.match(doc.getElementById("dbands").innerHTML, /<li>Xavier Out out <b>\+40%<\/b>: his share of the targets goes to those still in<\/li>/, "the why band does not name who vacated");
  press("dtabs", "The arithmetic");
  const body = doc.getElementById("dbody").innerHTML;
  assert.match(body, /<dt>Teammates out<\/dt><dd><b class="up">×1\.40<\/b><span>Xavier Out; his share of the targets and carries to those still in[^<]*it multiplies the workload rate above/, "no arithmetic cell for the vacated share, or it does not say what it multiplies");
  assert.ok(body.indexOf("<dt>From workload</dt>") < body.indexOf("<dt>Teammates out</dt>") && body.indexOf("<dt>Teammates out</dt>") < body.indexOf("<dt>His own rate</dt>"), "the vacated cell does not sit under the workload rate it multiplies");
  const j = app.__rows.findIndex((x) => x.p.id === "b");
  assert.equal(app.__rows[j].s.vacRec, 1, "a row with no teammate out took a ratio");
  clickRow(app, j);
  assert.doesNotMatch(doc.getElementById("dbody").innerHTML, /Teammates out/, "a cell for a factor of one");
  /* A hair over one is not a mover: a passer whose carries take a sliver of a vacated share gets no cell and no sentence. */
  const sliver = await mountPlayers({ players: PLAYERS.map((p) => (p.id === "b" ? { ...p, vac: { r: 0, c: 0.01, o: ["Zed Out"] } } : p)), pools: recPool(nfl), bound });
  const sb = sliver.app.__rows.find((x) => x.p.id === "b");
  assert.ok(sb.s.vacFactor > 1 && sb.s.vacFactor < 1.02, "the fixture should move the rate by under two percent, got " + sb.s.vacFactor);
  clickRow(sliver.app, sliver.app.__rows.indexOf(sb));
  assert.doesNotMatch(sliver.doc.getElementById("dbands").innerHTML, /Zed Out/, "a sentence for a factor inside two percent");
  sliver.press("dtabs", "The arithmetic");
  assert.doesNotMatch(sliver.doc.getElementById("dbody").innerHTML, /Teammates out/, "a cell for a factor inside two percent");
  /* A name is a third-party string: it reaches the card escaped, in the sentence and in the cell. */
  const hostile = await mountPlayers({ players: PLAYERS.map((p) => (p.id === "a" ? { ...p, vac: { r: 0.4, c: 0, o: ["<img src=x onerror=alert(1)>"] } } : p)), pools: recPool(nfl), bound });
  clickRow(hostile.app, hostile.app.__rows.findIndex((x) => x.p.id === "a"));
  assert.doesNotMatch(hostile.doc.getElementById("dbands").innerHTML, /<img/, "a vacated name reached the why band unescaped");
  assert.match(hostile.doc.getElementById("dbands").innerHTML, /&lt;img src=x onerror=alert\(1\)&gt; out/);
  hostile.press("dtabs", "The arithmetic");
  assert.doesNotMatch(hostile.doc.getElementById("dbody").innerHTML, /<img/, "a vacated name reached the cell unescaped");
  /* Several names ruled out: the sentence says "their". */
  const many = await mountPlayers({ players: PLAYERS.map((p) => (p.id === "a" ? { ...p, vac: { r: 0.4, c: 0, o: ["Xavier Out", "Yves Out"] } } : p)), pools: recPool(nfl), bound });
  clickRow(many.app, many.app.__rows.findIndex((x) => x.p.id === "a"));
  assert.match(many.doc.getElementById("dbands").innerHTML, /Xavier Out, Yves Out out <b>\+40%<\/b>: their share of the targets/, "two names ruled out still read as one man");
  /* Four names: two and a count, so a phone card is not a roster. And never more than three sentences. */
  const four = await mountPlayers({ players: PLAYERS.map((p) => (p.id === "a" ? { ...p, vac: { r: 0.4, c: 0, o: ["W Out", "X Out", "Y Out", "Z Out"] } } : p)), pools: recPool(nfl), bound, teamFactors: { KC: { off: 1.2, def: 1, allow: {} }, LAC: { off: 1, def: 1.2, allow: {} } } });
  clickRow(four.app, four.app.__rows.findIndex((x) => x.p.id === "a"));
  const bands4 = four.doc.getElementById("dbands").innerHTML;
  assert.match(bands4, /W Out, X Out and 2 more out/, "four names are listed in full");
  assert.equal((bands4.match(/<li>/g) || []).length, 3, "the why band carries more than three sentences");
  press("view", "Receiving yards");
  i = app.__rows.findIndex((x) => x.p.id === "a"); r = app.__rows[i];
  assert.equal(r.vacFactor, 1.4, "the ratio did not reach the counting prop");
  assert.ok(Math.abs(r.exp - r.base * r.oppFactor * 1.4) < 1e-9, "exp is not base times the factor");
  clickRow(app, i);
  assert.match(doc.getElementById("dbands").innerHTML, new RegExp("<li>Xavier Out out <b>\\+40%</b>: his share of the targets goes to those still in, which adds <b>" + Math.abs(r.exp - r.base * r.oppFactor).toFixed(0) + "</b></li>"), "the stat why band does not say what the vacated share added");
  press("dtabs", "The arithmetic");
  assert.match(doc.getElementById("dbody").innerHTML, /<dt>Teammates out<\/dt><dd><b class="up">×1\.40<\/b>/);
  /* The shipped strengths: the ratio rides the row, the model holds it at 0, the card says nothing. */
  const plain = await mountPlayers({ players, pools: recPool(nfl) });
  const k = plain.app.__rows.findIndex((x) => x.p.id === "a");
  assert.equal(plain.app.__rows[k].s.vacRec, 1 + nfl.DEFAULTS.tdVac * 0.4);
  clickRow(plain.app, k);
  if (nfl.DEFAULTS.tdVac === 0) assert.doesNotMatch(plain.doc.getElementById("dbands").innerHTML, /Xavier Out/, "a sentence about a share the model did not apply");
  /* Every model call on the page hands the ratios over: the rows, and the slip's candidates. */
  const js = src("football-board.js");
  assert.equal((js.match(/vacRec:vacR\(p\), vacRush:vacC\(p\)/g) || []).length, 4, "the four model calls do not all pass the vacated ratios");
  assert.equal((src("track-football.mjs").match(/vacRec: vacR\(p\), vacRush: vacC\(p\)/g) || []).length, 2, "the tracker's two model calls do not both pass the vacated ratios");
});

test("the defence chip replaces the stat row's soft/tough badge: only where the opponent is in the number, and then at the strength the model applies", async () => {
  const nfl = (await import("./nfl.js")).default;
  // Receptions are not shrunk toward the opponent (recsOppShrink 0); rushing yards are, at half strength.
  assert.equal(nfl.DEFAULTS[nfl.STATS.recs.oppShrinkKey], 0, "the fixture assumes receptions ignore the opponent");
  assert.equal(nfl.DEFAULTS[nfl.STATS.rushyds.oppShrinkKey], 0.5, "the fixture assumes rushing yards applies the opponent at half strength");
  const rp = recPool(nfl).recyds;
  const pools = { recyds: rp, rushyds: rp, recs: nfl.sortedPool(rp.exp.map((e) => e / 10), rp.ratio, "recs") };
  // Alpha (KC) faces LAC on the receptions view; Bravo (LAC) faces KC on the rushing view.
  const teamFactors = { LAC: { def: 1, allow: { recs: 1.3, recyds: 1.3 } }, KC: { def: 1, allow: { rushyds: 1.3 } } };
  const { app, doc, press } = await mountPlayers({ players: PLAYERS, pools, teamFactors });
  press("view", "Receptions");
  const a = app.__rows.find((x) => x.p.id === "a");
  assert.ok(a, "the receiver is not on the receptions view");
  assert.deepEqual(a.chips.filter((c) => c.id === "defence"), [], "a defence chip on a prop the opponent is not in");
  press("view", "Rushing yards");
  const b = app.__rows.find((x) => x.p.id === "b");
  assert.ok(b, "the back is not on the rushing view");
  const d = b.chips.find((c) => c.id === "defence");
  assert.ok(d, "no defence chip on a rushing row against a soft run defence");
  // The allowance is +30%; applied at half strength the model's factor is +15%, and that is what the chip says.
  assert.equal(d.label, "Soft D");
  assert.equal(d.value, "+15%");
  assert.equal(Math.round((b.oppFactor - 1) * 100), 15, "the row's applied factor is not +15%");
  clickRow(app, app.__rows.indexOf(b));
  assert.match(doc.getElementById("dbands").innerHTML, /<li>KC defence <b>\+15%<\/b>: gives up more rushing yards than average at half strength, which adds <b>\d+<\/b><\/li>/, "the why band does not say the applied factor and its strength");
  assert.doesNotMatch(src("football-board.js"), /soft D<|tough D<|>=1\.07|<=0\.93/, "the old hand-typed badge, or its threshold, is still in the board");
});

test("the card's overview is the Track row and how he gets there: every chip with its note, and one sentence from the game log", async () => {
  const teamFactors = { LAC: { def: 1.21, allow: {} }, KC: { def: 1, allow: {} } };
  const { app, doc } = await mountPlayers({ players: PLAYERS.concat([CHIPPED, TEAMMATE]), teamFactors });
  const i = app.__rows.findIndex((x) => x.p.id === "h");
  clickRow(app, i);
  const over = doc.getElementById("dbody").innerHTML;
  assert.match(over, /<h4 class="muhead">How he gets there<\/h4>/);
  assert.equal((over.match(/<li>/g) || []).length, 5, "the overview does not carry every chip");
  assert.match(over, /Red zone 25%<\/span><span>9 of the 36 red-zone touches logged for KC&#39;s projected players \(carries and targets inside the 20\); his over 8 games/, "a chip's note is missing or unescaped");
  assert.match(over, /LAC gives up 21% more touchdowns than average/);
  assert.match(over, /Scored in <b>2<\/b> of his last <b>3<\/b> games/);
  // The why band names the opponent as the mover, with its figure.
  assert.match(doc.getElementById("dbands").innerHTML, /<li>LAC defence <b>\+21%<\/b>: gives up more touchdowns than average<\/li>/);
});

test("the parlay strip hides behind one button in the controls row, on every view; pressing it again clears the slip", async () => {
  const { doc, press, app } = await mountPlayers({ players: PLAYERS });
  const strip = doc.getElementById("parlayctl"), seg = doc.getElementById("parlayseg");
  assert.equal(strip.hidden, true, "the parlay strip is open before anyone asked");
  assert.equal(doc.getElementById("parlaywrap").hidden, false);
  assert.equal(seg.children.length, 1);
  assert.equal(seg.children[0].textContent, "Suggest a parlay");
  assert.equal(seg.children[0].attrs["aria-pressed"], "false");
  press("parlayseg", "Suggest a parlay");
  assert.equal(doc.getElementById("parlayctl").hidden, false, "the button did not open the strip");
  assert.equal(doc.getElementById("parlayseg").children[0].attrs["aria-pressed"], "true");
  press("plegs", "3 legs");
  assert.ok(app.innerHTML.includes("Suggested parlay") || app.innerHTML.includes("Cannot build that slip"), "no slip after a press");
  press("parlayseg", "Suggest a parlay");
  assert.equal(doc.getElementById("parlayctl").hidden, true, "the strip did not close");
  assert.ok(!app.innerHTML.includes("Suggested parlay") && !app.innerHTML.includes("Cannot build that slip"), "closing the strip left the slip on the board");
  // No price box on the slip (2026-10-17): nothing to type against it.
  press("parlayseg", "Suggest a parlay"); press("plegs", "3 legs");
  assert.doesNotMatch(app.innerHTML, /slipprice|fair price|<input/, "the slip still offers a price box");
  press("parlayseg", "Suggest a parlay");
  // The game view keeps the button and hides the rest of the row.
  assert.ok(SHIPPED_HIDDEN.has("controls"), "nfl.html no longer ships the controls row hidden; this test's guard assumes it does");
  assert.equal(doc.getElementById("controls").hidden, false, "the script never shows the controls row the page ships hidden");
  press("view", "Spread & total");
  assert.equal(doc.getElementById("controls").hidden, false, "the controls row is gone from the game view, and the parlay button with it");
  assert.equal(doc.getElementById("parlaywrap").hidden, false);
  for (const id of ["linewrap", "sortwrap", "teamwrap", "poswrap", "starwrap"]) assert.equal(doc.getElementById(id).hidden, true, id + " shows on the game view");
  press("view", "Anytime TD");
  for (const id of ["sortwrap", "teamwrap", "poswrap", "starwrap"]) assert.equal(doc.getElementById(id).hidden, false, id + " did not come back");
  for (const f of ["nfl.html"]) {
    const m = markup(f);
    for (const id of ["sortwrap", "teamwrap", "parlaywrap", "parlayseg", "parlayctl"]) assert.match(m, new RegExp('id="' + id + '"'), f + " has no #" + id);
    assert.ok(m.indexOf('id="controls"') < m.indexOf('id="parlayctl"'), f + ": the parlay strip must sit under the controls row, not above the note");
  }
});

test("the football board's footer is one line with the graded count, the touchdown bias and a link to the record page; the tables are gone", async () => {
  const record = { total: 2360, days: ["a", "b", "c"], props: { td: { label: "Anytime touchdown", n: 816, predicted: 21.9, actual: 20.7, bias: 1.2, brier: 0.15 } }, parlays: { x: { scope: "slate", legs: 3, n: 1, adjusted: 0.1, cashed: 0 } } };
  const { doc } = await mountPlayers({ players: PLAYERS, record });
  const foot = doc.getElementById("foot").innerHTML;
  assert.match(foot, /<b>2,360<\/b> predictions graded against what this board published · anytime touchdown off by <b>\+1\.2pp<\/b> · <a href="record\.html#nfl">/);
  assert.doesNotMatch(foot, /<table>|Live record|Suggested parlays|Does it work/, "the record tables are still under the board");
  assert.match(foot, /Data: ESPN/);
  const bare = await mountPlayers({ players: PLAYERS });
  assert.match(bare.doc.getElementById("foot").innerHTML, /Nothing graded yet[\s\S]*<a href="record\.html#nfl">/);
  const js = src("football-board.js");
  assert.doesNotMatch(js, /function liveRecord|parlayRecord=|C\.footer/, "football-board.js still renders the record, or reads a footer copy");
  for (const f of ["nfl.html"]) assert.doesNotMatch(src(f), /footer:/, f + " still carries the replay table as copy; it lives on record.html");
});

test("record.html: a section for the football league with its replay table and a live-record slot, the record file and the page script, no faces", () => {
  const m = markup("record.html"), s = src("record.html");
  for (const id of ["nfl", "nfl-live"]) assert.match(m, new RegExp('id="' + id + '"'), "no #" + id);
  /* Money first, the checking behind a fold (2026-12-10): each league's money slot comes before its fold, and the replay table, the live calibration and the full book record sit inside it. */
  for (const lg of ["nfl", "nba"]) assert.match(m, new RegExp('id="' + lg + '"[\\s\\S]*?id="' + lg + '-money"[\\s\\S]*?<details class="method"><summary>How it\'s checked</summary>[\\s\\S]*?Does it work\\?[\\s\\S]*?id="' + lg + '-live"[\\s\\S]*?id="' + lg + '-book"[\\s\\S]*?</details>'), lg + ": money is not first, or the checking is not folded");
  assert.match(s, /BetHouseProps\.moneyHtml\(x\[1\] \|\| null, \{ sides:/, "the money table is not props.js's, or has no sides");
  /* A Brier figure on the touchdown row, whatever the last replay made it: the number moves with every re-run and is not this test's to pin. */
  assert.match(m, /Does it work\?[\s\S]*anytime touchdown<\/td><td>[^<]*<b>[^<]*<\/b>, accuracy score <b>0\.\d{4}<\/b>/, "the NFL replay table is not on the record page");
  assert.doesNotMatch(m, /College football|FBS|cfb/, "the college section is still on the record page");
  for (const f of ["nfl-record.js", "record-page.js"]) assert.match(s, new RegExp('<script src="' + f.replace(".", "\\.") + '"></script>'), "record.html does not load " + f);
  assert.match(s, /BetHouseRecordPage\.render\(document/);
  assert.doesNotMatch(s, /faces\.js|<img/);
  // The board's link lands on its section.
  const js = src("football-board.js");
  const anchors = js.match(/RECORD_ANCHOR=\{([^}]*)\}/);
  assert.ok(anchors, "football-board.js has no RECORD_ANCHOR map");
  for (const [league, id] of [["NFL", "nfl"]]) {
    assert.match(anchors[1], new RegExp("'" + league + "':'" + id + "'"), "no anchor for " + league);
    assert.match(m, new RegExp('id="' + id + '"'), "record.html has no #" + id + " for " + league);
  }
  for (const f of ["nfl.html"]) assert.match(src(f), new RegExp("league: '(" + ["NFL"].join("|") + ")'"), f + " names a league the anchor map does not know");
  // Every other board offers the Record link (the nav test above checks the record page links every board).
  for (const f of PAGES) assert.ok(NAV_LINKS(f).some((l) => l.href === "record.html" && l.label === "Record"), f + " has no Record link");
});

test("the stylesheet carries the chips line, the why list, the how list and the record panels", () => {
  const css = src(SHEET);
  for (const c of [".who .chips{", ".chip.up{", ".chip.down{", ".dband.why{", ".dwhy{", ".dwhy li{", ".dbody .how{", ".hows li{", ".rec{", ".dband.receipt a{"]) assert.ok(css.includes(c), "no rule for " + c);
  assert.doesNotMatch(css, /\n\.how\{/, "a bare .how rule would also style the note's disclosure, which shares the class");
  assert.match(css, /\.who \.chips\{[^}]*white-space:nowrap[^}]*overflow:hidden/, "the chips line can wrap and grow the row");
});

/* ------------------------------------------------------------------ *
 * B2 — team colours, where DESIGN.md lets them go and nowhere else
 *
 * teams.js hands back bare colour values from teams-data.js (ESPN's team
 * lists, by fetch-teams.mjs). They go on a stripe along the top of the
 * home's game cards, a faint tint behind the drawer's hero and the tray
 * card's left edge: backgrounds and borders, never a text colour, so
 * white text on near-black keeps its contrast whatever the team.
 * ------------------------------------------------------------------ */

test("the home's game card wears the two teams' stripe from teams.js, as a background, and nothing without the module", () => {
  const html = src("slate.html");
  assert.match(html, /T=window\.BetHouseTeams\|\|null/, "the home does not feature-detect teams.js");
  assert.match(html, /T\?T\.stripe\(g\.league,g\.awayKey,g\.homeKey\):''/, "the stripe is not teams.js's, away then home");
  assert.match(html, /<span class="gstripe" style="background:'\+esc\(stripe\)\+'"><\/span>/, "the stripe is not an escaped background on its own element");
  const css = src(SHEET);
  assert.match(css, /\.gstripe\{[^}]*position:absolute[^}]*height:4px/, "no stripe rule");
  assert.match(css, /\.gcard\{[^}]*position:relative[^}]*overflow:hidden/, "the card does not clip its stripe to its corners");
});

test("the drawer's hero takes the team's tint and the tray card its edge, both from teams.js, both as background or border", async () => {
  const teams = (await import("./teams.js")).default;
  const data = { NFL: { kc: { p: "e31837", s: "ffb81c" }, lac: { p: "0080c6", s: "ffc20e" } } };
  // The module reads the page's global at load; the board reads the module. Mount with the table in place.
  const nfl = (await import("./nfl.js")).default;
  const doc = stubDoc();
  const win = { BetHouseParlay: (await import("./parlay.js")).default, BetHouseFaces: (await import("./faces.js")).default, BetHouseWatchlist: (await import("./watchlist.js")).default, BetHouseChips: (await import("./chips.js")).default, BetHouseTeams: teams.use(data), pushed: [], listeners: {} };
  win.location = { search: "", pathname: "/nfl.html" }; win.history = { pushState() {}, replaceState() {} }; win.addEventListener = () => {};
  win.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
  // eslint-disable-next-line no-new-func
  new Function("window", "document", src("football-board.js"))(win, doc);
  win.BetHouseFootballBoard.mount({ model: nfl, data: { season: 2026, week: 2, statsSeasons: [2025, 2026], generated: "2026-09-21T00:00", gamesCached: 2, games: GAMES, ratings: RATINGS, teamFactors: {}, players: PLAYERS, pools: {}, usagePool: [] },
    record: null, league: "NFL", fetcher: "x", copy: { noteTD: "n", noteStat: Object.fromEntries(Object.keys(nfl.STATS).map((k) => [k, "n"])), noteGames: "n", gameBanner: "<p>n</p>", mlVerdict: "n", gameHonestly: "n" } });
  const app = doc.getElementById("app");
  const i = app.__rows.findIndex((r) => r.p.id === "a"); // KC
  clickRow(app, i);
  assert.equal(doc.getElementById("dhead").attrs.style, "background:rgba(227,24,55,0.16)", "the hero is not tinted with KC's primary at the faint alpha");
  const j = app.__rows.findIndex((r) => r.p.id === "f"); // AAA: no colour on file
  clickRow(app, j);
  assert.equal(doc.getElementById("dhead").attrs.style, "", "the previous team's tint survived onto a team with none");
  // The tray card: a left edge in the team's primary.
  clickRow(app, i);
  doc.getElementById("dcompare").handlers.click[0]();
  assert.match(doc.getElementById("tcards").innerHTML, /<div class="tcard" style="border-left-color:#e31837">/, "the tray card has no team edge");
  // Where the colours may go: background and border properties only. A team colour on text is the one
  // thing DESIGN.md forbids, so the whole file is scanned for a text-colour sink, not just the call line:
  // a `.style.color` write anywhere, or a `color:` CSS string concatenated with a team value.
  for (const page of ["football-board.js", "slate.html"]) {
    const s = src(page);
    assert.doesNotMatch(s, /\.style\.color\b/, page + " writes a text colour from script");
    assert.doesNotMatch(s, /[^-]color:\s*['"]?\s*\+\s*(esc\()?(tint|edge|stripe)\b/, page + ": a team colour is concatenated into a color: declaration");
    assert.doesNotMatch(s, /(tint|edge|stripe)\s*\+\s*['"][^'"]*;?\s*color:/, page + ": a team colour precedes a color: declaration");
    // Every place a team value is used as a style must be a background or border property.
    for (const m of s.matchAll(/(background|border-left-color|[a-z-]+):\s*['"]?\s*\+\s*(esc\()?(tint|edge|stripe)\b/g)) {
      assert.ok(["background", "border-left-color"].includes(m[1]), page + ": a team colour on the " + m[1] + " property");
    }
  }
  for (const f of ["nfl.html"]) {
    assert.match(src(f), /<script src="teams-data\.js"><\/script>\s*<script src="teams\.js"><\/script>/, f + " does not load the colours before teams.js");
    assert.match(markup(f), /id="dhead"/, f + " has no #dhead for the tint");
  }
  assert.match(src("football-board.js"), /'dhead'/, "dhead is not in the stale-page list");
  assert.match(src(SHEET), /\.tcard\{[^}]*border-left:4px solid/, "the tray card has no left edge to colour");
  teams.use(null);
});

test("teams-data.js is committed, generated by fetch-teams.mjs, and carries a six-hex primary for every NFL team", () => {
  const s = src("teams-data.js");
  assert.match(s, /^\/\* generated by fetch-teams\.mjs/);
  const data = JSON.parse(s.slice(s.indexOf("{"), s.lastIndexOf("}") + 1));
  assert.equal(Object.keys(data.NFL).length, 32);
  for (const [k, v] of Object.entries(data.NFL)) { assert.match(k, /^[a-z0-9]{2,5}$/); assert.match(v.p, /^[0-9a-f]{6}$/, k + " has no primary"); }
  assert.equal("College football" in data, false, "the colours file still carries the college table (690 rows the site no longer shows)");
  assert.ok(Object.keys(data.MLB).length >= 30);
  assert.ok(s.length < 60000, "the colours file is bigger than its job");
  // A black primary is real (the Steelers), and teams.js paints with the secondary on graphite: so every black NFL primary must have one.
  for (const [k, v] of Object.entries(data.NFL)) if (v.p === "000000") assert.match(v.s || "", /^[0-9a-f]{6}$/, k + " is black with no secondary to paint");
  // The home keys baseball by statsapi's abbreviation (home.js): every one in the data file must resolve, aliases included.
  const mlb = src("mlb-data.js");
  const abbrs = new Set([...mlb.matchAll(/"abbrev":"([A-Z]{2,3})"/g)].map((m) => m[1].toLowerCase()));
  for (const a of abbrs) assert.ok(data.MLB[a], "mlb-data.js names " + a.toUpperCase() + " and teams-data.js has no row for it");
});

/* ------------------------------------------------------------------ *
 * The drawer's close controls on a phone
 *
 * The user reported it: on a phone, once the card is scrolled, the ×
 * has scrolled away with the hero (measured: 270px above the viewport
 * after a 390px scroll) and the scrim is a 100px strip at the top, so
 * the only way out is the back button. The buttons now live in a bar
 * that sticks to the top of the sheet while it scrolls, and a downward
 * swipe from the top of the sheet closes it.
 * ------------------------------------------------------------------ */

test("the football page keeps the drawer's Compare and close buttons in a bar that sticks while the card scrolls, and the bar is in the stale-page list", () => {
  for (const f of ["nfl.html"]) {
    const m = markup(f);
    const bar = (m.match(/<div class="dbar" id="dbar">([\s\S]*?)<\/div>\s*<div class="dhead"/) || [])[1];
    assert.ok(bar, f + ": no #dbar before the hero");
    assert.match(bar, /id="dcompare"/, f + ": Compare is not in the bar");
    assert.match(bar, /id="dclose"/, f + ": the close button is not in the bar");
    assert.doesNotMatch(m.match(/<div class="dhead"[\s\S]*?<div class="dbands"/)[0], /dbtns|dclose/, f + ": the hero still carries the buttons");
  }
  assert.match(src("football-board.js"), /'dbar'\]/, "dbar is not in the stale-page list");
  const css = src(SHEET);
  assert.match(css, /\.dbar\{[^}]*position:sticky[^}]*top:0/, "the bar does not stick to the top of the scrolling drawer");
  assert.match(css, /\.dbar\{[^}]*pointer-events:none/, "the bar blocks taps on what is under it");
  assert.match(css, /\.dbar button\{[^}]*pointer-events:auto/, "the bar's buttons do not take taps");
  assert.doesNotMatch(css, /\.dbtns\{/, "the old absolute button block is still styled");
});

test("on a phone a downward swipe from the top of the sheet closes the drawer; a short one, one mid-scroll, a sideways one, or one on a wide screen does not", async () => {
  const { app, doc, win } = await mountPlayers({ players: PLAYERS });
  const drawer = doc.getElementById("drawer");
  const i = app.__rows.findIndex((r) => r.p.id === "a");
  let narrow = true;
  win.matchMedia = (q) => ({ matches: q === "(max-width:760px)" && narrow });
  const swipe = (startY, endY, scrollTop, dx = 0) => {
    drawer.scrollTop = scrollTop;
    const h = (t) => (drawer.handlers[t] || [])[0];
    assert.ok(h("touchstart") && h("touchend"), "the drawer has no swipe handlers");
    assert.equal(drawer.handlers.touchmove, undefined, "a touchmove listener with nothing to do");
    h("touchstart")({ touches: [{ clientX: 100, clientY: startY }] });
    h("touchend")({ changedTouches: [{ clientX: 100 + dx, clientY: endY }] });
  };
  clickRow(app, i);
  assert.equal(drawer.hidden, false);
  swipe(100, 140, 0);
  assert.equal(drawer.hidden, false, "a 40px drag closed the sheet");
  swipe(100, 260, 200);
  assert.equal(drawer.hidden, false, "a swipe while the card is scrolled down closed it (that drag is the scroll)");
  swipe(100, 235, 0, 310);
  assert.equal(drawer.hidden, false, "a mostly sideways drag closed the sheet");
  narrow = false;
  swipe(100, 260, 0);
  assert.equal(drawer.hidden, false, "the side panel on a wide screen dismissed on a drag");
  narrow = true;
  swipe(100, 260, 0);
  assert.equal(drawer.hidden, true, "a 160px downward swipe from the top did not close the sheet");
  assert.equal(win.pushed.slice(-1)[0], "/nfl.html", "closing by swipe did not clear the player from the URL");
});

test("a data file whose weighted totals were built under other decays than the model's loses them, so the board never labels a weight it did not apply", async () => {
  const nfl = (await import("./nfl.js")).default;
  const withW = PLAYERS.map((p) => Object.assign({}, p, { w: { recyds: p.recYds * 1.2 } }));
  const stamp = (model) => ({ players: withW.map((p) => Object.assign({}, p)), pools: recPool(nfl), model });
  const ROLES = { rushRole: nfl.DEFAULTS.rushRole, passRole: nfl.DEFAULTS.passRole, recsRole: nfl.DEFAULTS.recsRole, yardRole: nfl.DEFAULTS.yardRole, rushrecRole: nfl.DEFAULTS.rushrecRole };
  const same = await mountPlayers(stamp({ tdDecay: nfl.DEFAULTS.tdDecay, yardDecay: nfl.DEFAULTS.yardDecay, rushDecay: nfl.DEFAULTS.rushDecay, rushrecDecay: nfl.DEFAULTS.rushrecDecay, ...ROLES }));
  assert.ok(same.app.__rows.every((r) => r.p.w), "the same decays and role weights: the totals stay");
  /* The role weights (2026-11-24) ride the same totals: another value, or a stamp from before they existed (a role of 0), is another model's file. */
  const otherRole = await mountPlayers(stamp({ tdDecay: nfl.DEFAULTS.tdDecay, yardDecay: nfl.DEFAULTS.yardDecay, rushDecay: nfl.DEFAULTS.rushDecay, rushrecDecay: nfl.DEFAULTS.rushrecDecay, ...ROLES, rushRole: nfl.DEFAULTS.rushRole + 1 }));
  assert.ok(otherRole.app.__rows.every((r) => !r.p.w), "a data file built under another role weight kept its totals");
  const before = await mountPlayers(stamp({ tdDecay: nfl.DEFAULTS.tdDecay, yardDecay: nfl.DEFAULTS.yardDecay, rushDecay: nfl.DEFAULTS.rushDecay, rushrecDecay: nfl.DEFAULTS.rushrecDecay }));
  assert.equal(before.app.__rows.every((r) => !r.p.w), Object.values(ROLES).some((v) => v > 0), "a stamp with no role weight is a file built with none");
  const other = await mountPlayers(stamp({ tdDecay: nfl.DEFAULTS.tdDecay, yardDecay: 0.5, rushDecay: nfl.DEFAULTS.rushDecay, rushrecDecay: nfl.DEFAULTS.rushrecDecay, ...ROLES }));
  assert.ok(other.app.__rows.every((r) => !r.p.w), "a data file built under another decay kept its totals");
  const none = await mountPlayers(stamp(undefined));
  assert.ok(none.app.__rows.every((r) => r.p.w), "a data file with no stamp (before the era stamp) is left alone");
});

/* ------------------------------------------------------------------ *
 * B4 — the featured strip
 *
 * The view's five highest chances, each with what the record hit at that
 * chance: the tracker's 10-point band (15+ graded calls) for the prop.
 * Nothing without a record, nothing for a chance in no band, nothing on
 * the game view; a card opens the player.
 * ------------------------------------------------------------------ */

test("the featured strip is the view's five highest chances, each with the record's own figure for its band or the word that there is none yet, in descending order; a card opens the player", async () => {
  const nfl = (await import("./nfl.js")).default;
  // The real record's shape: bands only where 15 calls have been graded (today 0 to 50), not every decile; the fixture stops at 30 so its top rows sit above the record's reach, as the board's do.
  const bands = Array.from({ length: 4 }, (_, k) => ({ lo: 10 * k, n: 100 + k, predicted: 10 * k + 5, actual: 10 * k + 3 }));
  const record = { total: 1000, days: ["a"], props: { td: { label: "Anytime touchdown", n: 816, predicted: 21.9, actual: 20.7, bias: 1.2, brier: 0.15, bands } } };
  const { app, doc } = await mountPlayers({ players: PLAYERS, pools: recPool(nfl), record });
  const strip = (app.innerHTML.match(/<div class="featured">[\s\S]*?<\/div><\/div>/) || [""])[0];
  assert.ok(strip, "no featured strip with a record that has bands");
  assert.ok(app.innerHTML.indexOf('class="featured"') < app.innerHTML.indexOf('class="game v-td"'), "the strip is not above the table");
  assert.doesNotMatch(strip, /five highest/, "the header counts cards it may not show (a tablet shows three)");
  const cards = [...strip.matchAll(/<button type="button" class="fcard" data-fid="([^"]+)" aria-haspopup="dialog">[\s\S]*?<span class="fnum">(\d+)%[\s\S]*?<span class="frec">([^<]*(?:<b>[^<]*<\/b>[^<]*)?)<\/span>/g)];
  const byChance = app.__rows.slice().sort((a, b) => b.s.prob - a.s.prob);
  assert.equal(cards.length, Math.min(5, app.__rows.length), "not five cards (or all the rows when fewer)");
  assert.ok(byChance.some((r) => r.s.prob >= 0.4) && byChance.some((r) => r.s.prob < 0.4), "the fixture should have rows above and below the record's top band");
  cards.forEach((m, k) => {
    const r = byChance[k];
    assert.equal(m[1], String(r.p.id), "card " + k + " is not the " + (k + 1) + "th highest chance");
    assert.equal(Number(m[2]), Math.round(100 * r.s.prob));
    // The band is the one the PRINTED chance falls in, so the card never says "60%" beside "at 50–60%".
    const lo = Math.floor(Math.round(100 * r.s.prob) / 10) * 10, b = bands.find((x) => x.lo === lo);
    if (b) assert.equal(m[3], "at " + lo + "–" + (lo + 10) + "% the record hit <b>" + Math.round(b.actual) + "%</b> of " + b.n);
    else assert.equal(m[3], "the record has under 15 graded calls at " + lo + "–" + (lo + 10) + "% yet", "a row above the record's top band is not told so");
  });
  // A card opens the drawer on that player; the handler must take the card before any row under it.
  const fid = cards[1][1];
  app.handlers.click[0]({ target: { closest: (sel) => (sel === "[data-fid]" ? { getAttribute: () => fid } : sel === ".row" ? { getAttribute: () => "0" } : null) } });
  assert.equal(doc.getElementById("drawer").hidden, false);
  assert.equal(doc.getElementById("dtitle").textContent, PLAYERS.find((p) => p.id === fid).name);
});

test("a featured card for a player under the twenty-row cut lifts the cut and keeps the filters; the strip is touchdowns only; no record, no strip", async () => {
  const nfl = (await import("./nfl.js")).default;
  const bands = Array.from({ length: 10 }, (_, k) => ({ lo: 10 * k, n: 50, predicted: 10 * k + 5, actual: 10 * k + 4 }));
  const record = { total: 1000, days: ["a"], props: { td: { label: "Anytime touchdown", n: 816, predicted: 21.9, actual: 20.7, bias: 1.2, brier: 0.15, bands }, recyds: { label: "Receiving yards, over", n: 457, predicted: 41, actual: 42.9, bias: -1.9, brier: 0.24, bands } } };
  // Thirty backs on one team, so the cut bites and a team filter is in force.
  const many = Array.from({ length: 30 }, (_, k) => Object.assign({}, PLAYERS[1], { id: "m" + k, name: "Back " + k, team: "LAC", opp: "KC", tds: 1 + (k % 7), games: 10 }));
  const { app, doc, press } = await mountPlayers({ players: many, pools: recPool(nfl), record });
  press("posseg", "RB");
  press("sortseg", "vs his average");
  const strip = (app.innerHTML.match(/<div class="featured">[\s\S]*?<\/div><\/div>/) || [""])[0];
  const fid = strip.match(/data-fid="([^"]+)"/)[1];
  const shown = app.__rows.map((r) => r.p.id);
  assert.ok(shown.length < 30, "the board did not cut the list");
  const target = shown.includes(fid) ? null : fid;
  if (target) {
    app.handlers.click[0]({ target: { closest: (sel) => (sel === "[data-fid]" ? { getAttribute: () => target } : null) } });
    assert.equal(doc.getElementById("drawer").hidden, false, "the card did not open the player under the cut");
    assert.equal(doc.getElementById("dtitle").textContent, many.find((p) => p.id === target).name);
    const posPressed = doc.getElementById("posseg").children.find((b) => b.attrs["aria-pressed"] === "true");
    assert.equal(posPressed && posPressed.textContent, "RB", "opening a card under the cut cleared the position filter");
  }
  press("view", "Receiving yards");
  assert.doesNotMatch(app.innerHTML, /class="featured"/, "a strip on a counting prop: the over at the projection line is a coin flip for everyone, and the record has no band at any other line");
  press("view", "Spread & total");
  assert.doesNotMatch(app.innerHTML, /class="featured"/, "a strip on the game view");
  const none = await mountPlayers({ players: PLAYERS, pools: recPool(nfl) });
  assert.doesNotMatch(none.app.innerHTML, /class="featured"/, "a strip without a record");
  const css = src(SHEET);
  for (const c of [".featured{", ".fcards{", ".fcard{", ".fnum{", ".frec{"]) assert.ok(css.includes(c), "no rule for " + c);
  assert.match(css, /@media \(max-width:760px\)\{[^@]*\.fcards\{[^}]*overflow-x:auto/, "the strip does not scroll inside itself on a phone");
});

test("the teams page's panel scrolls sideways inside itself, the team cell sticks, and the board's matchup tags come from the core's thresholds", async () => {
  const css = src(SHEET);
  assert.match(css, /\.tscroll\{[^}]*overflow-x:auto/, "the teams panel does not scroll inside itself");
  assert.match(css, /\.teams td\.tm,\.teams th:first-child\{[^}]*position:sticky[^}]*left:0/, "the team cell does not stick while the panel scrolls");
  assert.doesNotMatch(css, /\.teams th\{[^}]*position:sticky/, "a sticky column head in a panel that never scrolls vertically");
  for (const f of ["faces.js", "teams-data.js", "teams.js", "tendencies-data.js", "tendencies-core.js", "teams-page.js"]) assert.match(src("teams.html"), new RegExp('<script src="' + f.replace(".", "\\.") + '"></script>'), "teams.html does not load " + f);
  assert.match(markup("teams.html"), /id="teams"[\s\S]*id="tfoot"/);
  /* One Teams page (2026-12-10): the cheat sheets are its By game view, so it reads the NFL data file (the sheets ride it) and the sheet module too, each before the page module. */
  const teamsSrc = src("teams.html"), teamsM = markup("teams.html");
  for (const f of ["nfl-data.js", "sheet-page.js"]) {
    const tag = '<script src="' + f + '"></script>';
    assert.ok(teamsSrc.indexOf(tag) > 0 && teamsSrc.indexOf(tag) < teamsSrc.indexOf('<script src="teams-page.js"></script>'), "teams.html does not load " + f + " before its page module");
  }
  assert.match(teamsM, /id="pcontrols"[\s\S]*id="bygame"[\s\S]*id="sheet"[\s\S]*id="allteams"[\s\S]*id="teams"/, "the switch, the game cards and the tables are not on the page in that order");
  assert.match(teamsM, /<div[^>]*id="allteams"[^>]*\shidden[ >]/, "the tables show before the script runs, though By game is the default");
  assert.doesNotMatch(teamsM, /<div[^>]*id="bygame"[^>]*\shidden[ >]/, "the default view is hidden");
  assert.match(teamsSrc, /BetHouseTeamsPage\.renderPage\(document,/, "the page does not draw both views");
  assert.match(teamsSrc, /nfl: window\.BetHouseNFLData \|\| null/, "the page does not hand over the NFL data file"); assert.match(teamsSrc, /sheetPage: window\.BetHouseSheetPage \|\| null/, "the page does not hand over the sheet module");
  /* The view rides the hash (teams.html#games, teams.html#all): read on load, followed on a change, written on a press, so a view can be linked. */
  assert.match(teamsSrc, /hash: location\.hash/, "the page does not read the view off the hash");
  assert.match(teamsSrc, /addEventListener\('hashchange'/, "a link to the other view on the open page does nothing");
  assert.match(teamsSrc, /history\.replaceState\(/, "the page does not write the view to the URL");
  /* At most two plain sentences above the switch; the method behind a fold, as on the NFL board. */
  const lede = (teamsM.match(/<div class="note">([\s\S]*?)<\/div>/) || [])[1] || "";
  assert.ok(lede.trim() && teamsM.indexOf('<div class="note">') < teamsM.indexOf('id="pcontrols"'), "no explanation above the switch");
  assert.ok((lede.replace(/<[^>]+>/g, "").match(/[.!?](\s|$)/g) || []).length <= 2, "more than two sentences above the switch; the rest belongs in the fold");
  assert.match(teamsM, /<details class="method"[^>]*><summary>How this works<\/summary>[\s\S]*id="tfoot"[\s\S]*<\/details>/, "the method is not folded under How this works");
  assert.doesNotMatch(teamsM.replace(/<[^>]+>/g, " "), /\bEPA\b|\bPROE\b/, "jargon in the page's own words");
  /* The old pages are stubs that send a reader on: a refresh, a plain link for a browser that will not follow it, and nothing else to keep in step. */
  for (const page of ["defence.html", "offence.html"]) {
    assert.match(src(page), /<meta http-equiv="refresh" content="0; ?url=teams\.html(#games)?">/, page + " does not redirect to the Teams page");
    assert.match(src(page), /<body>[\s\S]*<a href="teams\.html(#games)?">/, page + " has no plain link for a browser that does not follow the refresh");
    assert.doesNotMatch(src(page), /<script|<nav/, page + " is still a page of its own");
  }
  /* Nothing of the site's own links a stub; the nav's two entries are the nav's to change, so it is set aside here. */
  for (const f of ["slate.html", "game.html", "teams.html", "game-page.js", "football-board.js", "sheet-page.js", "teams-page.js"]) {
    assert.doesNotMatch(src(f).replace(/<nav class="mnav"[\s\S]*?<\/nav>/, ""), /href="(defence|offence)\.html/, f + " links a redirect stub outside the nav");
  }
  /* The consistency page: the model (for recentHits and availability), the marks, the NFL data file, the page module; the data global. */
  for (const f of ["faces.js", "nfl.js", "nfl-data.js", "consistency-page.js"]) assert.match(src("consistency.html"), new RegExp('<script src="' + f.replace(".", "\\.") + '"></script>'), "consistency.html does not load " + f);
  assert.match(markup("consistency.html"), /id="cons"[\s\S]*id="cfoot"/);
  assert.match(src("consistency.html"), /model: window\.BetHouseNFL \|\| null/, "the page does not hand the model to the renderer");
  /* The choice of prop and line rides the URL (?prop=&line=), read on load and written on change, so a view can be shared. */
  assert.match(markup("consistency.html"), /id="ccontrols"[\s\S]*id="cons"/, "no controls host above the cards");
  assert.match(src("consistency.html"), /new URLSearchParams\(location\.search\)/, "the page does not read the pick off the URL");
  assert.match(src("consistency.html"), /history\.replaceState\(/, "the page does not write the pick to the URL");
  assert.match(src("consistency.html"), /onState:/, "the page does not listen for a change of pick");
  assert.match(src("consistency.html"), /<div class="controls" id="ccontrols" hidden>/, "the empty controls host paints a rule before the controls exist");
  assert.match(src("consistency.html"), /\} catch \(e\) \{/, "a fault in the renderer leaves the page on Loading… forever");
  assert.doesNotMatch(src(SHEET), /#ccontrols\{/, "the controls carry an id override instead of the board's .controls rule");
  for (const k of [".cons{", ".ccard{", ".ccard li{", ".ccard .bar{", ".ccard .hits.good", ".cgroup{", ".cgrid,.cons.strip{"]) assert.ok(src(SHEET).includes(k), "no rule for " + k);
  /* Width-driven columns: a card never narrower than the width a name and its note fit (measured 2026-10-02: three fixed columns at the
     page's 1180px cap cut a third of the names and spilled every note), and a short card keeps its own height rather than a stretched blank. */
  assert.match(src(SHEET), /\.cgrid,\.cons\.strip\{[^}]*repeat\(auto-fill,minmax\(min\(480px,100%\),1fr\)\)/, "the overview grid and the home strip are not the one width-driven grid");
  assert.doesNotMatch(src(SHEET), /\.cgrid[^{]*\{[^}]*align-items:stretch/, "a short card is stretched to the tallest's height");
  assert.match(src(SHEET), /\.ccard \.who small\{[^}]*overflow:hidden;text-overflow:ellipsis/, "a long note paints over the figures");
  assert.match(src(SHEET), /#cons>\.ccard\{max-width:/, "a picked card runs the full page width, the name a page away from its count");
  assert.ok(src(SHEET).includes(".ccard .cmore"), "no rule for the cut line");
  /* The parlay page: the faces, parlay.js (the slip), the model, the data file, the record (optional, so the page stands without it), the page module. */
  for (const f of ["faces.js", "parlay.js", "bets.js", "nfl.js", "nfl-data.js", "parlay-page.js"]) assert.match(src("parlays.html"), new RegExp('<script src="' + f.replace(".", "\\.") + '"></script>'), "parlays.html does not load " + f);
  assert.ok(src("parlays.html").includes("bets: window.BetHouseBets || null"), "the page does not hand the bet log module to the renderer");
  /* The bet log grades a football leg off the tracker's record file at the leg's rung, and shows the leg's own league's face and mark. */
  assert.match(src("bets.html"), /T\.recordPaths\(BETS\)/, "the bet log fetches by date, not by the file each open bet needs");
  assert.match(src("bets.html"), /T\.resultsFrom\(day, BETS\)/, "the bet log grades a football day without the held rungs");
  assert.doesNotMatch(src("bets.html"), /fetch\('history\/' \+ d/, "the bet log still fetches the baseball file by date");
  assert.match(src("bets.html"), /var lg = l\.league \|\| 'MLB';/, "a football leg's face is fetched as a baseball id");
  assert.match(src("bets.html"), /recyds:'Receiving yards'/, "the record's prop table has no label for a football leg");
  assert.match(src("bets.html"), /Baseball grades arrive within about half an hour of a game ending; football grades the morning after/, "the bet log promises football grades it cannot deliver");
  assert.doesNotMatch(src("bets.html"), /'Nothing has settled yet\. Grades arrive within about half an hour/, "the settled-nothing sentence still claims half an hour for every sport");
  assert.match(src("bets.html"), /b\.void \? 'void'/, "a void bet is not shown as void");
  assert.match(src("bets.html"), /state\.out === 'open' && \(b\.actual != null \|\| b\.void\)/, "a void bet shows under Open");
  assert.match(src("parlays.html"), /<script src="nfl-record\.js" onerror="void 0"><\/script>/, "the record is not optional on the parlay page");
  assert.ok(src("parlays.html").indexOf('src="parlay.js"') < src("parlays.html").indexOf('src="parlay-page.js"'), "parlay.js loads after the page that needs it");
  assert.match(markup("parlays.html"), /id="pcontrols"[\s\S]*id="pslip"[\s\S]*id="plegs"[\s\S]*id="pfoot"/, "the hosts are not in order: controls, slip, legs, caveat");
  assert.match(src("parlays.html"), /<div class="controls" id="pcontrols" hidden>/, "the empty controls host paints a rule before the controls exist");
  for (const k of ["model: window.BetHouseNFL || null", "parlay: window.BetHouseParlay || null", "record: window.BETHOUSE_NFL_RECORD || null"]) assert.ok(src("parlays.html").includes(k), "the page does not hand over " + k);
  assert.match(src("parlays.html"), /new URLSearchParams\(location\.search\)/, "the filters are not read off the URL");
  assert.match(src("parlays.html"), /history\.replaceState\(/, "the filters are not written to the URL");
  assert.match(src("parlays.html"), /\} catch \(e\) \{/, "a fault in the renderer leaves the page on Loading… forever");
  /* The note says the one thing the page is for: lines sold as a number and up, never an over/under. */
  assert.match(markup("parlays.html"), /never an over\/under/, "the page does not say it sells no over/under");
  assert.doesNotMatch(markup("parlays.html"), /\bo\d+\.5\b/, "an over line in the page's own copy");
  for (const k of [".plegs{", ".plegs li{", ".plegs .pe .up{", ".slip.warn{"]) assert.ok(src(SHEET).includes(k), "no rule for " + k);
  assert.match(src(SHEET), /\.ccard \.cmore,#plegs \.cmore,\.scard \.smore\{/, "the parlay list's cut line does not share the cheat strip's style");
  /* The home carries the parlay page's slip: parlay.js and the page module loaded, a section to write, the call with the NFL data, model, record, parlay module, the slate day's game ids and the clock; the heading's rule written from the module's defaults; hidden when none builds. */
  for (const f of ["parlay.js", "parlay-page.js"]) assert.ok(src("slate.html").indexOf('<script src="' + f + '"></script>') > 0, "the home does not load " + f);
  assert.match(src("slate.html"), /<section id="parsec" hidden>[\s\S]*id="parrule"[\s\S]*id="parstrip"/, "the home has no parlay section with a rule and a strip");
  assert.match(src("slate.html"), /PP\.stripHtml\(N, pnfl, window\.BETHOUSE_NFL_RECORD\|\|null, window\.BetHouseParlay\|\|null, \{faces:F, league:'NFL', now:now, gameIds:pids, legs:rawLegs\}\)/, "the home does not build the strip from the module, on the slate day's games, at the home's clock");
  assert.match(src("slate.html"), /var pids=nfs\.games\.map\(function\(g\)\{ return g\.raw&&g\.raw\.id; \}\)/, "the strip's games are not the cheat strip's slate day");
  assert.match(src("slate.html"), /el\('parrule'\)\.textContent=PP\.ruleText\(PP\.cleanState\(null\)\)/, "the heading's rule is prose, not the module's defaults");
  assert.match(src("slate.html"), /el\('parwhen'\)\.textContent=/, "the heading does not name the day when it is not today");
  assert.match(src("slate.html"), /el\('parsec'\)\.hidden=/, "the section is not hidden when there is nothing to show");
  assert.match(src("slate.html"), /catch\(e\)\{ el\('parsec'\)\.hidden=true; \}/, "a fault in the strip is not contained to the strip");
  assert.doesNotMatch(src("slate.html"), /at least 70%|six of his last ten/, "the heading hardcodes the defaults the module owns");
  assert.doesNotMatch(markup("slate.html"), /over\/under|\bo\d+\.5\b/i, "the home's parlay copy mentions an over");
  /* The home carries a strip of the consistency cards: the module loaded, a section to write, the call with the NFL data and model, hidden when there is nothing. */
  assert.ok(src("slate.html").indexOf('<script src="consistency-page.js"></script>') > 0, "the home does not load consistency-page.js");
  assert.match(src("slate.html"), /<section id="conssec"[\s\S]*id="consstrip"/, "the home has no consistency section");
  assert.match(src("slate.html"), /CP\.stripHtml\(N, cnfl, \{faces:F, league:'NFL'\}\)/, "the home does not build the strip from the module, with its own data variable");
  assert.match(src("slate.html"), /el\('conssec'\)\.hidden=/, "the section is not hidden when there is nothing to show");
  assert.match(src("slate.html"), /catch\(e\)\{ el\('conssec'\)\.hidden=true; \}/, "a fault in the strip is not contained to the strip");
  assert.match(src("slate.html"), /six hits or better, five a card · <b>Q<\/b> questionable/, "the home's heading does not state the floor and the chip");
  /* The home carries a strip of both sheets: the module loaded after the data it reads, a section to write, and the call with both sheets off the NFL data file. */
  const home = src("slate.html");
  assert.ok(home.indexOf('<script src="sheet-page.js"></script>') > 0, "the home does not load sheet-page.js");
  assert.match(home, /<section id="cheatsec"[\s\S]*id="cheat"/, "the home has no cheat-sheet section");
  assert.match(home, /SP\.miniHtml\(nflData\.defence\|\|null, nflData\.offence\|\|null, g\.raw,/, "the home does not build the strip from both sheets");
  assert.match(home, /el\('cheatsec'\)\.hidden=/, "the section is not hidden when there is nothing to show");
  assert.match(home, /id="cheatfield"/, "the heading hardcodes the field"); assert.match(home, /el\('cheatfield'\)\.textContent=String\(field\)/, "the field is not written from the sheet");
  assert.match(home, /rank from the fewest/, "the heading does not say which lines rank from the fewest");
  assert.match(home, /catch\(e\)\{ el\('cheatsec'\)\.hidden=true; \}/, "a fault in the strip is not contained to the strip");
  const sheetCss = src(SHEET);
  for (const c of [".sheet{", ".scard{", ".slines li{", ".slines .rk.r1{", ".slines .v{", ".scard.mini{", ".scard.mini .slines li,.mu.cheat .slines li{", ".scard.duo .slines li{", ".slines .side{", ".ccard .cmore,#plegs .cmore,.scard .smore{"]) assert.ok(sheetCss.includes(c), "no rule for " + c);
  assert.match(sheetCss, /\.sheet\{columns:2;/, "the sheet is not a two-column flow (a grid leaves a gap beside a tall card)");
  assert.match(sheetCss, /\.scard\{[^}]*break-inside:avoid/, "a card can split across columns");
  assert.match(sheetCss, /@media \(max-width:760px\)\{\.sheet\{columns:1\}/, "the sheet does not stack on a phone");
  // A synthetic defence a hair over the soft threshold earns the tag; one a hair under does not: the board reads the numbers against the core's thresholds, not a note string.
  const core = (await import("./tendencies-core.js")).default;
  const lg = TENDENCIES.current.league;
  const soft = Object.assign({}, TENDENCIES, { current: { off: TENDENCIES.current.off, def: { KC: TENDENCIES.current.def.KC, LAC: Object.assign({}, TENDENCIES.current.def.LAC, { deepEpa: lg.deepEpa + core.SOFT_EPA + 0.001, insideRunEpa: lg.insideRunEpa + core.SOFT_EPA - 0.001 }) }, league: lg } });
  const { app, panelFor } = await mountBoard({ tendencies: soft, games: GAMES, ratings: RATINGS });
  const html = panelFor(app.__rows.findIndex((r) => r.g.id === "g1"));
  const kcOff = html.slice(html.indexOf("KC offence vs LAC defence"), html.indexOf("LAC offence vs KC defence"));
  assert.match(kcOff, /deep pass<span class="tag soft">soft<\/span>/, "a defence exactly SOFT_EPA over the league is not tagged soft");
  assert.doesNotMatch(kcOff, /inside run<span class="tag (soft|tough)"/, "a defence at the league's inside-run EPA is tagged");
});

/* ------------------------------------------------------------------ *
 * Four takeaways from xep.ai (2026-10-21): a season dot on the board
 * switch, a vocabulary strip on the home, a kicker over every section
 * heading, and outlined pills. Oracles: the leagues' calendars, the
 * record files' shape, the week line's own kicker-then-heading pattern,
 * and DESIGN.md's one-accent rule.
 * ------------------------------------------------------------------ */
test("a board in season carries a dot in the nav, with words for a hover and a reader", async () => {
  assert.match(NAV("index.html"), /<a href="nfl\.html" title="NFL · in season">NFL<i class="dot" role="img" aria-label="in season"><\/i><\/a><a href="nba\.html" title="NBA · in season">NBA<i class="dot"/, "no season dot after the labels");
  assert.match(NAV("index.html"), /<a href="baseball\.html" title="Baseball · off season">Baseball<\/a>/, "baseball out of season wears a dot, or no words");
  const js = src("nav.js");
  // The module exports the rule like every other module (UMD, window.BetHouseNav), so no global leaks and the test imports it.
  const { inSeason } = (await import("./nav.js")).default;
  assert.doesNotMatch(js, /^function inSeason/m, "inSeason is a bare global");
  // The NFL plays from September through the Super Bowl in February; MLB from late March through the World Series in early November.
  assert.equal(inSeason("nfl.html", new Date(2026, 9, 20)), true);
  assert.equal(inSeason("nfl.html", new Date(2027, 0, 20)), true, "January is the playoffs");
  assert.equal(inSeason("nfl.html", new Date(2026, 5, 20)), false);
  assert.equal(inSeason("nfl.html", new Date(2026, 8, 2)), false, "no NFL game before the Thursday after Labor Day");
  assert.equal(inSeason("baseball.html", new Date(2026, 9, 20)), true, "October is the postseason");
  assert.equal(inSeason("baseball.html", new Date(2026, 3, 2)), true);
  assert.equal(inSeason("baseball.html", new Date(2026, 10, 8)), true, "a World Series can run into the second week of November");
  assert.equal(inSeason("baseball.html", new Date(2026, 11, 20)), false);
  // The NBA tips off in the third week of October and the Finals have run to June 22.
  assert.equal(inSeason("nba.html", new Date(2026, 10, 23)), true);
  assert.equal(inSeason("nba.html", new Date(2027, 5, 20)), true, "June is the Finals");
  assert.equal(inSeason("nba.html", new Date(2026, 9, 10)), false, "the preseason is not the season");
  assert.equal(inSeason("nba.html", new Date(2026, 7, 1)), false);
  assert.equal(inSeason("teams.html", new Date(2026, 9, 20)), null, "a page that is not a board has no season");
  assert.match(src(SHEET), /\.mnav a \.dot\{[^}]*border-radius:50%[^}]*background:var\(--good\)/, "no dot style, or not the measured green");
});

test("the home's vocabulary strip: projection, chance, record, the record cell from home.js's said and hit, a kicker over every section heading", () => {
  const m = markup("slate.html"), html = src("slate.html");
  const strip = m.slice(m.indexOf('<div class="vocab" id="vocab">'), m.indexOf('<div class="two">'));
  assert.ok(strip.length > 0 && m.indexOf('id="vocab"') > m.indexOf('id="gscroll"'), "the strip is not between the slate and the plays");
  assert.match(strip, /<small>[^<]*<\/small><b>Projection<\/b>[\s\S]*<small>[^<]*<\/small><b>Chance<\/b>[\s\S]*<small>[^<]*<\/small><b>Record<\/b><p id="vrec">/, "the three cells are not projection, chance, record with the record cell a host");
  assert.doesNotMatch(strip, /price|odds|fair/i, "the vocabulary names a price");
  assert.match(html, /\[\['NFL',window\.BETHOUSE_NFL_RECORD\],\['NBA',window\.BETHOUSE_NBA_RECORD\],\['Baseball',window\.BETHOUSE_RECORD\]\][\s\S]*H\.saidHit\(\[x\[1\]\]\)/, "the record cell is not home.js's arithmetic, one record at a time with its league named");
  assert.match(html, /el\('vrec'\)/, "the record cell is never filled");
  // Kicker then heading on every section head on the home, the week line's own pattern; the stylesheet draws the accent dash.
  const heads = [...m.matchAll(/<div class="shead">(<h2[\s\S]*?<\/h2>)<div class="gmeta">/g)];
  assert.ok(heads.length >= 5, "fewer section heads than sections: " + heads.length);
  // The kicker is inside the heading, so a reader navigating by headings hears the section's name with its claim.
  for (const h of heads) assert.match(h[1], /^<h2 class="gtitle"><span class="kick">[^<]+<\/span> [^<]+<\/h2>$/, "a section head without a kicker inside its heading, a space between for a reader: " + h[1].slice(0, 80));
  assert.match(src(SHEET), /\.week \.kick,\.shead \.kick\{/, "the section kicker and the week line's kicker are two rules, not one");
  assert.match(src(SHEET), /\.shead \.kick::before\{[^}]*background:var\(--accent\)/, "the kicker has no accent dash");
  assert.match(src(SHEET), /\.vocab\{[^}]*grid-template-columns:repeat\(3/, "the strip is not three cells across");
});

test("pills are outlined: a tint and a coloured border in the measured colour, never a solid fill with ink text", () => {
  const css = src(SHEET);
  for (const c of ["up", "down", "warn"]) {
    const rule = css.match(new RegExp("\\.pill\\." + c + "[^{]*\\{([^}]*)\\}"));
    assert.ok(rule, "no .pill." + c);
    assert.doesNotMatch(rule[1], /color:var\(--ink\)/, ".pill." + c + " is a solid fill with ink text");
    assert.match(rule[1], /color-mix\(in srgb,var\(--(good|bad|warn)\)/, ".pill." + c + " has no tint of its colour");
  }
});

/* ------------------------------------------------------------------ *
 * The game preview (2026-10-21): a home card opens game.html?id=…,
 * which draws what the boards already know about the two teams through
 * the modules that already draw it. Oracles: game-page.test.mjs for the
 * arithmetic; here the page's shell and the home's link.
 * ------------------------------------------------------------------ */
test("game.html is the preview: the one nav with nothing current, the hosts in order, every module it reads loaded before it, the home's football cards linking it", () => {
  const html = src("game.html"), m = markup("game.html");
  const links = NAV_LINKS("game.html");
  assert.deepEqual([...new Set(links.map((l) => l.href))].sort(), [...BOARDS].sort(), "the preview's nav does not link every nav page");
  assert.ok(PAGES.includes("game.html") && !BOARDS.includes("game.html"), "the preview is a page the site-wide rules cover and the nav does not link");
  assert.deepEqual(links.filter((l) => l.current), [], "the preview marks a nav page current, and it is none of them");
  assert.match(m, /<nav class="mnav" aria-label="Site"><\/nav>/, "the preview has no nav for nav.js to fill");
  assert.match(html, /<script src="nav\.js"><\/script>/);
  assert.match(m, /id="ghead"[\s\S]*id="ratingssec"[\s\S]*id="ratings"[\s\S]*id="matchupsec"[\s\S]*id="matchup"[\s\S]*id="cheatsec"[\s\S]*id="cheat"[\s\S]*id="conssec"[\s\S]*id="cons"[\s\S]*id="gfoot"/, "the hosts are not in order");
  for (const s of ["ratingssec", "matchupsec", "cheatsec", "conssec"]) assert.match(m, new RegExp('<section id="' + s + '" hidden>'), s + " is not shipped hidden, so an empty section paints a heading");
  const order = ["faces.js", "teams-data.js", "teams.js", "nfl.js", "nfl-data.js", "tendencies-data.js", "tendencies-core.js", "teams-page.js", "sheet-page.js", "consistency-page.js", "game-page.js"];
  let at = -1;
  for (const s of order) { const i = html.indexOf('<script src="' + s + '"></script>'); assert.ok(i > at, "game.html does not load " + s + " after what precedes it"); at = i; }
  for (const k of ["id: new URLSearchParams(location.search).get('id')", "teamsPage: window.BetHouseTeamsPage || null", "sheetPage: window.BetHouseSheetPage || null", "consistencyPage: window.BetHouseConsistency || null", "core: window.BetHouseTendencyCore || null"]) assert.ok(html.includes(k), "the page does not hand over " + k);
  assert.match(html, /\} catch \(e\) \{/, "a fault leaves the page on Loading… forever");
  assert.doesNotMatch(html, /fonts\.googleapis|https?:\/\/[^"]*\.(js|css)"/, "an off-origin script or sheet");
  // Every section head wears the home's kicker-then-heading; the shell's copy names no price.
  for (const h of [...m.matchAll(/<div class="shead">(<h2[\s\S]*?<\/h2>)<div class="gmeta">/g)]) assert.match(h[1], /^<h2 class="gtitle"><span class="kick">[^<]+<\/span> [^<]+<\/h2>$/, "a section head without a kicker: " + h[1].slice(0, 60));
  assert.doesNotMatch(m, /fair price|odds/i, "the preview's shell names a price");
  // The home: a football card opens the preview, a baseball card its board; the preview's URL is home.js's.
  assert.match(src("slate.html"), /href="'\+esc\(g\.preview\|\|g\.board\)\+'"/, "the card does not open the preview when the game has one");
  assert.match(src("home.js"), /preview: g\.id != null && g\.id !== "" \? "game\.html\?id=" \+ encodeURIComponent\(String\(g\.id\)\) : undefined/, "the preview URL is not built from the game's id, or a game without one still gets a link");
  assert.match(src(SHEET), /\.mulist li\{/, "no rule for the matchup sentences");
});

test("a game row's drawer opens with a link to the game's preview, built from the game's id; a game without one has no link", async () => {
  const { app, panelFor } = await mountBoard({ tendencies: TENDENCIES, games: GAMES.concat([{ home: "DEN", away: "LV", date: "2030-01-03T00:00Z", completed: false }]), ratings: RATINGS });
  const i = app.__rows.findIndex((r) => r.g && r.g.id === "g1");
  assert.match(panelFor(i), /^<div class="dact"><a class="open" href="game\.html\?id=g1">Game preview[^<]*→<\/a><\/div><table>/, "the game drawer does not open with the preview link");
  const hostile = app.__rows.find((r) => r.g && !r.g.id);
  assert.ok(hostile, "the fixture's id-less game is not on the board");
  assert.doesNotMatch(panelFor(app.__rows.indexOf(hostile)), /game\.html/, "a game without an id links a preview that cannot find it");
  assert.match(src("football-board.js"), /encodeURIComponent\(String\(r\.g\.id\)\)/, "the id is not URL-encoded on its way into the href");
});

/* ------------------------------------------------------------------ *
 * The NBA board (2026-11-23)
 *
 * nba.html is football-board.js told what basketball does not have. The
 * script is run for real against the stub, like the football mounts
 * above, with nba.js and a small slate: a claim about what a page shows
 * is a claim about output.
 * ------------------------------------------------------------------ */

const NBA_GAMES = [{ id: "n1", date: "2099-11-24T00:30Z", home: "ATL", away: "NY", completed: false }];
const nbaPool = (stat, level) => ({ stat, exp: Array.from({ length: 400 }, () => level), ratio: Array.from({ length: 400 }, (_, i) => i / 200) });
/* Unpacked, as a file before 2026-12-11 carried them; the mount packs them as the fetcher does unless a test asks for these. */
const NBA_POOLS = { pts: nbaPool("pts", 22), reb: nbaPool("reb", 6), ast: nbaPool("ast", 5), tpm: nbaPool("tpm", 2), pra: nbaPool("pra", 33), pr: nbaPool("pr", 28), pa: nbaPool("pa", 27) };
const nbaPlayer = (id, name, team, more) => Object.assign({ id, name, team, opp: team === "ATL" ? "NY" : "ATL", home: team === "ATL", pos: "G", games: 20, min: 680, pts: 440, reb: 120, ast: 100, tpm: 48,
  recent: [["261122", "BOS", 34, 28, 9, 6, 4, team], ["261120", "MIA", 30, 12, 4, 2, 0, team]] }, more || {});
const NBA_PLAYERS = [
  nbaPlayer("1", "Alpha Guard", "ATL"),
  nbaPlayer("2", "Bravo Wing", "NY", { pos: "F", pts: 300, tpm: 30 }),
  nbaPlayer("3", "Charlie Out", "NY", { status: "Out", injury: "Knee" }),
  nbaPlayer("4", "Delta Dtd", "ATL", { pos: "C", pts: 360, status: "Day-To-Day", injury: "Ankle" }),
];

async function mountNba({ players, model, record, search, games, noData, plainPools, oldModel } = {}) {
  const shipped = (await import("./nba.js")).default;
  /* oldModel: the script a browser cached before the pools were packed. */
  const nba = oldModel ? Object.assign({}, shipped, { packPool: undefined }) : shipped;
  const pools = plainPools ? NBA_POOLS : JSON.parse(JSON.stringify(Object.fromEntries(Object.entries(NBA_POOLS).map(([k, v]) => [k, shipped.packPool(v)]))));
  const doc = stubDoc();
  const win = { BetHouseFaces: (await import("./faces.js")).default, BetHouseWatchlist: (await import("./watchlist.js")).default, BetHouseChips: (await import("./chips.js")).default, pushed: [], listeners: {} };
  win.location = { search: search || "", pathname: "/nba.html" };
  win.history = { pushState(_s, _t, url) { win.pushed.push(url); }, replaceState(_s, _t, url) { win.pushed.push(url); } };
  win.addEventListener = (type, fn) => { (win.listeners[type] = win.listeners[type] || []).push(fn); };
  const store = new Map();
  win.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
  // eslint-disable-next-line no-new-func
  new Function("window", "document", src("football-board.js"))(win, doc);
  /* The page's own mount call, lifted out of nba.html, so the test runs the configuration the page ships. */
  const call = src("nba.html").match(/BetHouseFootballBoard\.mount\((\{[\s\S]*?\n\})\);/);
  assert.ok(call, "nba.html no longer mounts the board");
  // eslint-disable-next-line no-new-func
  const cfg = new Function("window", "Intl", "return " + call[1])({ BetHouseNBA: nba, BetHouseNBAData: noData ? undefined : {
    season: 2027, date: "2026-11-23", generated: "2026-11-23T17:00:00.000Z", gamesCached: 10, statsSeasons: [2026, 2027],
    games: games || NBA_GAMES, teamFactors: { ATL: { allow: { pts: 1.2, reb: 1, ast: 1, tpm: 1, pra: 1, pr: 1, pa: 1 } }, NY: { allow: { pts: 1, reb: 1, ast: 1, tpm: 1, pra: 1, pr: 1, pa: 1 } } },
    players: players || NBA_PLAYERS, pools, model: model === undefined ? { terms: nba.TERMS } : model,
  }, BETHOUSE_NBA_RECORD: record || null }, Intl);
  win.BetHouseFootballBoard.mount(cfg);
  const press = (id, label) => { const b = doc.getElementById(id).children.find((x) => x.textContent === label); assert.ok(b, `no "${label}" button in #${id}`); b.handlers.click[0](); };
  return { app: doc.getElementById("app"), doc, win, press, nba, cfg };
}

test("nba.html: the football page's shell, basketball's scripts in order, and the mount says what it does not have", () => {
  const s = src("nba.html"), m = markup("nba.html");
  for (const id of ["bar", "view", "q", "controls", "lineseg", "sortseg", "teamsel", "posseg", "starseg", "app", "note", "drawer", "dbar", "dhead", "dbands", "dtabs", "dbody", "tray", "tcards", "foot", "tile", "tagline"]) {
    assert.match(m, new RegExp('id="' + id + '"'), "nba.html has no #" + id);
  }
  const order = ["faces.js", "teams-data.js", "teams.js", "nfl.js", "nba.js", "nba-data.js", "nba-record.js", "watchlist.js", "chips.js", "football-board.js", "nav.js"];
  const at = order.map((f) => s.indexOf('<script src="' + f + '">'));
  assert.ok(at.every((i) => i >= 0), "nba.html is missing one of " + order.join(", "));
  assert.deepEqual(at, [...at].sort((a, b) => a - b), "nba.html loads its scripts out of order: nba.js needs nfl.js, the board needs both");
  assert.match(s, /td: false, games: false,/, "the NBA page does not say it has no touchdown view or game lines");
  /* 2026-12-10: ESPN's cdn box score serves the NBA to a browser (live.js basketballLine), so the card offers Track and Log bet. */
  assert.doesNotMatch(s, /track: false/, "the NBA page still switches tracking off");
  assert.match(s, /<script src="bets\.js"><\/script>/, "the NBA page cannot log a bet");
  assert.doesNotMatch(s, /parlay\.js|tendencies|sheet-page\.js/, "the NBA page loads a football-only module");
  assert.doesNotMatch(s, /fair price|odds\b/i, "the site shows chances, not odds");
});

test("the NBA board: a view per prop and nothing football-shaped, a slate date for a tagline, projections to one decimal at the nearest half line", async () => {
  const { app, doc, nba, press } = await mountNba();
  assert.deepEqual(doc.getElementById("view").children.map((b) => b.textContent), Object.values(nba.STATS).map((st) => st.label));
  assert.equal(doc.getElementById("tagline").textContent, "NBA — Mon, Nov 23");
  assert.equal(doc.getElementById("parlaywrap").hidden, true, "no lift was measured, so no slip is offered");
  assert.deepEqual(doc.getElementById("posseg").children.map((b) => b.textContent), ["All", "G", "F", "C"]);
  const names = app.__rows.map((r) => r.p.name);
  assert.deepEqual(names, ["Alpha Guard", "Delta Dtd", "Bravo Wing"], "ranked by projection, the player ruled out not shown");
  for (const r of app.__rows) {
    const y = nba.statEligible("pts", r.p, null, { oppFactor: nba.allowOf({ ATL: { allow: { pts: 1.2 } }, NY: { allow: { pts: 1 } } }, r.p.opp, "pts") });
    assert.equal(r.exp, y.exp, "the row is the model's own projection, opponent included");
    assert.equal(r.line, nba.lineFor(r.exp), "at the model's own line");
    assert.ok(Math.abs(r.line - r.exp) <= 0.5);
  }
  assert.match(app.innerHTML, /<span class="be pj">\d+\.\d<small>points<\/small><\/span>/, "a projection prints to one decimal with its unit");
  assert.match(app.innerHTML, /<span class="tag q" title="Listed day-to-day">DTD<\/span>/, "day-to-day is flagged in basketball's word");
  assert.doesNotMatch(app.innerHTML, /yards|catches|touchdown|Questionable/i, "a football word on the NBA board");
  // Bravo faces ATL, which gives up 20% more points: the opponent is in his number at the model's strength.
  const bravo = app.__rows.find((r) => r.p.name === "Bravo Wing");
  assert.ok(Math.abs(bravo.oppFactor - (1 + nba.DEFAULTS.ptsOppShrink * 0.2)) < 1e-9);
  press("view", "Threes made");
  assert.match(app.innerHTML, /<small>threes<\/small>/);
  assert.ok(app.__rows.every((r) => r.line === nba.lineFor(r.exp)));
});

test("the NBA card: basketball's words, the game log's own columns, the ladder, and a Track button on a rung", async () => {
  const { app, doc, nba } = await mountNba({ search: "?player=1&prop=pts" });
  const r = app.__rows.find((x) => x.p.id === "1");
  assert.equal(doc.getElementById("dtitle").textContent, "Alpha Guard");
  const bands = app.__bands(r);
  assert.match(bands, /Projected points/);
  assert.match(bands, /Averages <b>22\.0<\/b> points a game on <b>34\.0<\/b> minutes over <b>20<\/b> games/);
  assert.doesNotMatch(bands, /kickoff/, "a tip-off is not a kickoff");
  const detail = app.__detail(r);
  assert.match(detail, /minutes a game over 20 games/);
  assert.match(detail, /real games by rotation players/);
  assert.doesNotMatch(detail + bands, /yards|catches|receivers|quarterbacks/);
  const rungs = app.__ladder(r);
  assert.deepEqual(rungs.map((x) => x.at), nba.ladder("pts", r.exp, NBA_POOLS.pts).map((x) => x.at));
  const tabs = doc.getElementById("dtabs").children;
  tabs.find((b) => b.textContent === "Recent games").handlers.click[0]();
  const body = doc.getElementById("dbody").innerHTML;
  assert.match(body, /<tr><td>game<\/td><td>min<\/td><td>pts<\/td><td>reb<\/td><td>ast<\/td><td>3pm<\/td><\/tr>/, "the log is not the model's own columns");
  assert.match(body, /<td>2026-11-22 BOS<\/td><td>34<\/td><td>28<\/td><td>9<\/td><td>6<\/td><td>4<\/td>/);
  assert.equal((body.match(/<rect class="bar/g) || []).length, 2, "a bar a game");
  tabs.find((b) => b.textContent === "Alternate lines").handlers.click[0]();
  assert.match(doc.getElementById("dbody").innerHTML, /data-track="pts\|\d+"/, "the NBA has a live feed since 2026-12-10, and no rung is offered to track");
  tabs.find((b) => b.textContent === "Overview").handlers.click[0]();
  assert.doesNotMatch(doc.getElementById("dbody").innerHTML, /data-track/);
});

test("the NBA board says so when its data was built under other terms, when there is no slate, and when there is no data", async () => {
  const stale = await mountNba({ model: { terms: "decay 1/1/1/1/1 opp 0/0/0/0/0 k 4/4/4/4/4 min -" }, players: [nbaPlayer("1", "Alpha Guard", "ATL", { w: { pts: 9999, min: { pts: 34 } } })] });
  assert.ok(stale.app.__rows[0].exp < 40, "weighted totals built under other terms are dropped, not projected off");
  const same = await mountNba({ players: [nbaPlayer("1", "Alpha Guard", "ATL", { w: { pts: 600, min: { pts: 34 } } })] });
  assert.ok(same.app.__rows[0].exp > 25, "under the model's own terms the weighted totals are the line");
  const empty = await mountNba({ players: [], games: [] });
  assert.match(empty.app.innerHTML, /No games on this slate/);
  const none = await mountNba({ noData: true });
  assert.match(none.app.innerHTML, /No board yet[\s\S]*rebuilt automatically/);
  assert.doesNotMatch(none.app.innerHTML, /fetch-nba\.mjs|<code>/, "a reader is told to run a script");
  // The footer is the league's: tip-off, not kickoff, and no touchdown figure.
  assert.match(same.doc.getElementById("foot").innerHTML, /recorded before tip-off/);
});

test("the football board is still asked for everything: a page that does not say what it lacks is football", async () => {
  const js = src("football-board.js");
  assert.match(js, /var HAS_TD = cfg\.td !== false, HAS_GAMES = cfg\.games !== false;/, "the capability flags no longer default to football");
  assert.doesNotMatch(src("nfl.html"), /td: false|games: false|track: false/, "the NFL page switched a view off");
  assert.match(js, /N\.lineFor\(y\.exp,multOf\(\)\)/, "the board computes a line itself instead of asking the model");
  assert.doesNotMatch(js, /Math\.round\(y\.exp\*state\.lineMult\)/, "a second copy of the line rule");
  assert.match(src("track-football.mjs"), /M\.lineFor\(y\.exp, LINE_MULT\)/, "the tracker records a line the board does not compute");
});

test("the chart's bars are not the live page's progress bar: no unscoped .bar rule reaches an SVG rect", () => {
  /* A CSS height beats an SVG rect's height attribute, and `.bar{height:8px}` (the live tracker's) flattened every bar
     of the recent-games chart on both boards until 2026-11-23. */
  const css = src(SHEET);
  assert.doesNotMatch(css, /(^|\}|,)\s*\.bar\{/m, "an unscoped .bar rule: it will set a CSS height on the recent-games chart's rects");
  assert.match(css, /\.bar:not\(rect\)\{[^}]*height:8px/, "the live page's bar lost its rule");
});

test("the NBA reaches the home, the record page and the pipeline through the shared code, not a copy", () => {
  const home = src("slate.html");
  assert.match(home, /<script src="nba-data\.js" onerror="void 0"><\/script>/);
  assert.match(home, /nba:window\.BetHouseNBAData\|\|null/);
  const rec = src("record.html");
  assert.match(rec, /<section class="rec" id="nba">[\s\S]*<div id="nba-live"><\/div>/, "record.html has no NBA section with a live-record slot");
  assert.match(rec, /nba: window\.BETHOUSE_NBA_RECORD \|\| null/);
  assert.match(rec, /nba: \{ unit: 'night', before: 'tip-off' \}/);
  // The replay and the board fill their pools and read the opponent through the same two functions.
  for (const f of ["backtest-nba.mjs", "fetch-nba.mjs"]) {
    const js = src(f);
    assert.match(js, /poolEntries\(stat, g, d\.lines, (M|model)\)/, `${f} fills a pool its own way`);
    assert.match(js, /= contextFor\(M, d\.lines\.teamFactors|projectedStat\(stat, rec, null, contextFor\(model, lines\.teamFactors/, `${f} does not hand a projection the opponent through contextFor`);
  }
  assert.match(src("track-nba.mjs"), /import \{ run \} from "\.\/track-football\.mjs";/, "the NBA tracker is not the shared tracker");
  assert.match(src("nba.js"), /sortedPool: core\.sortedPool/, "nba.js carries its own pool arithmetic");
  /* poolNear and poolSize lay a packed pool out (packPool) and hand it to football's: still no second copy. */
  assert.match(src("nba.js"), /const poolNear = \(pool, expected, k\) => core\.poolNear\(unpacked\(pool\), expected, k\);/);
  assert.match(src("nba.js"), /const poolSize = \(pool\) => core\.poolSize\(unpacked\(pool\)\);/);
  // The cache is not committed; the board, the record and the workflow are.
  assert.match(src(".gitignore"), /^nba-history\.json$/m);
  const wf = src(".github/workflows/refresh-nba.yml");
  assert.match(wf, /group: refresh\n/, "the NBA refresh can race the other two to push");
  assert.match(wf, /node fetch-nba\.mjs[\s\S]*node track-nba\.mjs snapshot[\s\S]*node track-nba\.mjs grade[\s\S]*bash scripts\/push-main\.sh/);
  assert.doesNotMatch(wf, /if \(!d\.players\.length\)|empty player list/, "the sanity check refuses an empty slate, which is a real answer in July");
});

/* ------------------------------------------------------------------ *
 * Tonight's picks (2026-12-10): the home is one list of the props the
 * site logs, both leagues, read through props.js slate() so the list on
 * screen is the list the tracker logs. Oracle: the owner's spec.
 * ------------------------------------------------------------------ */
test("index.html is Tonight's picks: both models and both price files before the script, rows from props.js, bets and tracks through their modules", () => {
  const html = src("index.html"), m = markup("index.html");
  assert.match(html, /<title>BetHouse — Tonight's picks<\/title>/);
  const order = ["nfl.js", "nba.js", "props.js", "bets.js", "watchlist.js", "nfl-data.js", "nba-data.js", "nfl-props.js", "nba-props.js"].map((f) => html.indexOf('src="' + f + '"'));
  assert.ok(order.every((i) => i > 0), "a script the list needs is not loaded");
  assert.deepEqual(order.slice().sort((a, b) => a - b), order, "the models and props.js do not load before the data they price");
  for (const id of ["app", "lgseg", "tierseg", "stake", "how", "foot", "tile"]) assert.match(m, new RegExp('id="' + id + '"'), "index.html has no #" + id);
  assert.match(html, /P\.slate\(L\.model,L\.data,L\.props,now\)/, "the list is not the tracker's own list");
  assert.match(html, /T\.groupByPlayer\(rows,state\.sort\)/, "the cards are not grouped by tonight-picks.js");
  assert.match(html, /T\.suggestSlips\(/, "the suggested parlays are not picked by tonight-picks.js");
  assert.match(html, /B\.single\(P\.legOf\(/, "a logged bet is not built by bets.js from the row");
  assert.match(html, /W\.toggleTrack\(tracks\(\),P\.trackOf\(/, "a track is not watchlist.js's");
  assert.match(html, /r\.tier==='pick'/, "the test group is in the default list");
  /* Off the home, as asked: the slate cards, the glossary and the consistency block live on slate.html now. */
  for (const gone of ["gscroll", "vocab", "conssec"]) { assert.doesNotMatch(m, new RegExp('id="' + gone + '"'), "#" + gone + " is still on the home"); assert.match(markup("slate.html"), new RegExp('id="' + gone + '"'), "#" + gone + " was dropped, not moved"); }
  assert.match(m, /href="parlays\.html"/, "Parlays is not reachable from Tonight");
  assert.match(src(SHEET), /\.picks \.pkhead,\.picks \.pk\{[^}]*grid-template-columns/, "no row grid for the list");
});

/* ------------------------------------------------------------------ *
 * The board at the book's line (2026-12-10). Oracle: the owner's spec
 * (default each row to the book's line, sort by gap, a filter by game,
 * started games marked and last; the card leads with the book's line,
 * carries it as a rung, shows one chance a line, and offers Log bet and
 * Track), with props.js for what a quote is and bets.js / watchlist.js
 * for what the two buttons keep.
 * ------------------------------------------------------------------ */
test("a board with a book's prices: rows by gap, a started game last and marked, one game at a time; the card leads with the book, its line is a rung, and Log bet and Track keep it", async () => {
  const nfl = (await import("./nfl.js")).default;
  const P = (await import("./props.js")).default, B = (await import("./bets.js")).default, W = (await import("./watchlist.js")).default;
  const soon = new Date(Date.now() + 6 * 3600e3).toISOString(), past = new Date(Date.now() - 3600e3).toISOString();
  const games = [{ ...GAMES[0], date: soon }, ...GAMES.slice(1).map((g) => ({ ...g, date: g.home === "BBB" || g.away === "BBB" ? past : soon }))];
  const g1 = games.find((g) => g.home === "KC" || g.away === "KC"), gid = String(g1.id);
  const props = { season: 2026, week: 2, fetched: new Date().toISOString(), source: "propline",
    offers: { a: { recyds: { draftkings: { line: 60.5, over: -110, under: -110, g: gid } } }, c: { recyds: { fanduel: { line: 20.5, over: -110, under: -110, g: gid } } } } };
  const { app, doc, press, store } = await mountPlayers({ players: PLAYERS, pools: recPool(nfl), props, games, bets: true });
  assert.deepEqual(doc.getElementById("lineseg").children.map((b) => b.textContent).slice(0, 4), ["Book's line", "Low", "Projection", "High"]);
  assert.equal(doc.getElementById("sortseg").children[0].textContent, "Gap");
  press("view", "Receiving yards");
  /* Priced rows first by gap, then the unpriced; a row whose game has started is last whatever its number. */
  const priced = app.__rows.filter((r) => r.q);
  assert.deepEqual(priced.map((r) => r.p.id).sort(), ["a", "c"]);
  assert.ok(app.__rows.indexOf(priced[0]) === 0 && app.__rows.indexOf(priced[1]) === 1 && priced[0].q.gap >= priced[1].q.gap, "not sorted by gap");
  const f = app.__rows.find((r) => r.p.id === "f");
  if (f) { assert.equal(app.__rows.indexOf(f), app.__rows.length - 1, "a started game is not last"); assert.match(app.innerHTML, /<div class="rowline gone">[\s\S]*<b class="started">Started<\/b>/, "a started game is not marked"); }
  assert.match(app.innerHTML, /<span class="mtch">[^]*?KC[^]*?vs[^]*?LAC · [A-Z][a-z]{2} /, "a row does not say who he plays and when");
  /* The game filter. */
  const sel = doc.getElementById("gamesel");
  assert.ok(sel.children.length === games.filter((g) => g.home && g.away).length + 1, "not an option a game and All games");
  sel.value = gid; sel.onchange();
  assert.ok(app.__rows.length && app.__rows.every((r) => r.p.team === "KC" || r.p.team === "LAC"), "the game filter let another game through");
  sel.value = ""; sel.onchange();
  /* The card. */
  const r = app.__rows.find((x) => x.p.id === "a");
  const bands = app.__bands(r);
  assert.match(bands, new RegExp("^<div class=\"dband head book\">[^]*" + P.betLabel(nfl, "recyds", r.q.side, 60.5) + "[^]*DraftKings −110[^]*gap <b>[+−]\\d+\\.\\d</b> · book 50%"), "the card does not lead with the book's line, price, our chance and the gap");
  assert.doesNotMatch(bands, /over 60\.5 hits/, "two chances for one line on the card");
  const rungs = app.__ladder(r), book = rungs.filter((x) => x.book != null);
  assert.deepEqual(book.map((x) => [x.at, x.book]), [[61, 60.5]], "the book's line is not a rung: over 60.5 is 61 or more");
  assert.ok(Math.abs(book[0].prob - nfl.empiricalOver(r.exp, 60.5, recPool(nfl).recyds)) < 1e-12, "the book's rung is not read off the same games");
  assert.deepEqual(rungs.map((x) => x.at), rungs.map((x) => x.at).slice().sort((x, y) => x - y));
  clickRow(app, app.__rows.indexOf(r));
  const body = () => doc.getElementById("dbody").innerHTML;
  assert.match(body(), /data-logbet="recyds" aria-pressed="false">Log bet<[^]*data-trackbook="recyds" aria-pressed="false">Track</);
  const drawer = doc.getElementById("drawer");
  const clickIn = (attr) => drawer.handlers.click[0]({ target: { closest: (q) => (q.includes(attr) ? { hasAttribute: (a) => a === attr, getAttribute: () => "recyds" } : null) } });
  clickIn("data-logbet");
  const held = B.parse(store.get(B.STORAGE_KEY));
  assert.equal(held.length, 1);
  assert.deepEqual([held[0].legs[0].side, held[0].legs[0].line, held[0].legs[0].price, held[0].legs[0].book, held[0].legs[0].league, held[0].stake], [r.q.side, 60.5, -110, "draftkings", "NFL", 1]);
  assert.match(body(), /data-logbet="recyds" aria-pressed="true">Logged ✓</);
  clickIn("data-trackbook");
  const tracks = W.parseTracks(store.get(W.TRACK_KEY));
  assert.deepEqual(tracks.map((t) => [t.sport, t.prop, t.side, t.line]), [["football", "recyds", r.q.side, 60.5]]);
  clickIn("data-logbet");
  assert.equal(B.parse(store.get(B.STORAGE_KEY)).length, 0, "a second press does not take the bet back");
  /* Low, Projection and High are still the model's own lines. */
  press("lineseg", "Projection");
  const own = app.__rows.find((x) => x.p.id === "a");
  assert.equal(own.atBook, false); assert.equal(own.line, nfl.lineFor(own.exp, 1));
});

/* Every page's own script has to parse. A reworded sentence with a bare apostrophe inside a single-quoted string stopped
   nfl.html mounting on 2026-12-10 with 780 tests green: nothing here had ever run a page's inline script through a parser. */
test("every page's inline scripts parse", () => {
  for (const f of readdirSync(DIR).filter((x) => /\.html$/.test(x) && !/^mock-/.test(x))) {
    for (const m of src(f).matchAll(/<script>([\s\S]*?)<\/script>/g)) {
      // eslint-disable-next-line no-new-func
      assert.doesNotThrow(() => new Function(m[1]), f + ": an inline script does not parse");
    }
  }
});

test("the NBA board prices off packed pools, off a file from before the packing, and tells a cached older model to reload", async () => {
  const chances = (m) => m.app.__rows.filter((r) => r.chance != null).length;
  const packed = await mountNba(), plain = await mountNba({ plainPools: true });
  assert.ok(chances(packed) > 0, "no row has a chance off the packed pools the fetcher writes");
  assert.equal(chances(packed), chances(plain));
  const old = await mountNba({ oldModel: true });
  assert.match(old.app.innerHTML, /newer data file than model script/);
  assert.match(old.app.innerHTML, /hard refresh/i);
});

/* ------------------------------------------------------------------ *
 * A refresh job builds on the branch as it is when the job starts
 * (2026-12-17). Oracle: the bug report, run 50187117097. A props run and
 * an NBA run were queued ten seconds apart on the same commit; the
 * "refresh" group made the second wait, but checkout without a ref takes
 * the commit the run was queued on, so it rebuilt nba-props.js on the
 * tree from before the first one pushed and its rebase conflicted. The
 * same on 2026-12-12 and 2026-12-13.
 * ------------------------------------------------------------------ */
test("every workflow that pushes checks out the branch tip, not the commit it was queued on", () => {
  const dir = ".github/workflows";
  const pushers = readdirSync(resolve(DIR, dir)).filter((f) => /^\s+(git push|bash scripts\/push-main\.sh)\s*$/m.test(src(`${dir}/${f}`)));
  assert.ok(pushers.length >= 4, `expected the refresh workflows, found ${pushers.join(", ")}`);
  for (const f of pushers) {
    assert.match(src(`${dir}/${f}`), /- uses: actions\/checkout@v\d+\n(\s+#.*\n)*\s+with:\n\s+ref: main\n/, `${f} builds on the commit it was queued on`);
  }
});

/* ------------------------------------------------------------------ *
 * A push that loses a race is tried again (2027-01-02). Oracle: the
 * failed runs 51848391260 (12-25), 52196191474 (12-28), 52419000392
 * (12-29) and 53230319457 (01-02), each "Refresh prop lines" ending
 * "! [remote rejected] main -> main (cannot lock ref 'refs/heads/main')":
 * every time, the NBA pregame capture (capture-nba.yml, its own
 * concurrency group) pushed in the second between the props run's pull
 * and its push, and the props run pushed once and gave up, losing that
 * read. The capture already retried; the four refreshes did not. One
 * script now does every bot push (scripts/push-main.sh), so the rule
 * lives once (lessons.md: "Two copies of the same rule will disagree").
 * ------------------------------------------------------------------ */
test("every workflow that pushes to main does it through scripts/push-main.sh, never a bare git push", () => {
  const dir = ".github/workflows";
  const pushers = readdirSync(resolve(DIR, dir)).filter((f) => /git push|push-main\.sh/.test(src(`${dir}/${f}`)));
  assert.ok(pushers.length >= 5, `expected the four refreshes and the capture, found ${pushers.join(", ")}`);
  for (const f of pushers) {
    assert.doesNotMatch(src(`${dir}/${f}`), /git push/, `${f} pushes without the retry`);
    assert.match(src(`${dir}/${f}`), /bash scripts\/push-main\.sh/, `${f} does not push through scripts/push-main.sh`);
  }
});

test("scripts/push-main.sh: a push rejected because main moved is rebased and tried again", () => {
  const script = resolve(DIR, "scripts/push-main.sh");
  assert.ok(existsSync(script), "scripts/push-main.sh is missing");
  const tmp = mkdtempSync(resolve(tmpdir(), "bh-push-"));
  const git = (cwd, ...a) => execFileSync("git", a, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  try {
    const origin = resolve(tmp, "origin.git"), bot = resolve(tmp, "bot"), other = resolve(tmp, "other");
    git(tmp, "init", "-q", "--bare", "-b", "main", origin);
    for (const c of [bot, other]) {
      git(tmp, "clone", "-q", origin, c);
      git(c, "config", "user.name", "t"); git(c, "config", "user.email", "t@t");
      git(c, "checkout", "-q", "-B", "main");
    }
    writeFileSync(resolve(other, "a.txt"), "a\n"); git(other, "add", "."); git(other, "commit", "-qm", "a"); git(other, "push", "-q", "origin", "main");
    git(bot, "pull", "-q", "origin", "main");
    /* The race: another job's commit lands on main between the bot's pull and its push. The hook stands in for it, rejecting the first push as GitHub's "cannot lock ref" did. */
    const hook = resolve(origin, "hooks/pre-receive");
    writeFileSync(hook, `#!/bin/sh\nif [ ! -f "${tmp}/raced" ]; then touch "${tmp}/raced"; echo "cannot lock ref 'refs/heads/main'" >&2; exit 1; fi\nexit 0\n`);
    chmodSync(hook, 0o755);
    writeFileSync(resolve(other, "b.txt"), "b\n"); git(other, "add", "."); git(other, "commit", "-qm", "b");
    rmSync(hook); git(other, "push", "-q", "origin", "main");
    writeFileSync(hook, `#!/bin/sh\nif [ ! -f "${tmp}/raced" ]; then touch "${tmp}/raced"; echo "cannot lock ref 'refs/heads/main'" >&2; exit 1; fi\nexit 0\n`);
    chmodSync(hook, 0o755);
    writeFileSync(resolve(bot, "c.txt"), "c\n"); git(bot, "add", "."); git(bot, "commit", "-qm", "c");
    execFileSync("bash", [script], { cwd: bot, env: { ...process.env, PUSH_WAIT: "0" }, stdio: ["ignore", "pipe", "pipe"] });
    const log = git(origin, "log", "--format=%s", "main").trim().split("\n");
    assert.deepEqual(log, ["c", "b", "a"], "the bot's commit did not land on top of the one that raced it");
  } finally { rmSync(tmp, { recursive: true, force: true }); }
});

/* A league missing from Tonight's picks says why even when the other one
 * has rows (2026-12-17: NBA's price file was empty, the list showed NFL
 * only, and the tile said "1 league" with no word on NBA). One copy of
 * the reasons: props.js quietWhy, not a second list in the page. */
test("index.html: a league with no rows says why beside the list, from props.js quietWhy, not a copy of its rules", () => {
  const html = src("index.html");
  assert.match(html, /P\.quietWhy\(L,/, "the page does not ask props.js why a league is quiet");
  assert.doesNotMatch(html, /nothing left to play clears/, "the page keeps its own copy of the reasons");
  assert.match(html, /class="quiet"/, "no note for a quiet league beside the rows");
});

/* 2026-12-18: the redesign went live and the owner's browser had the new
 * page and scripts with the old board.css from the host's ten-minute cache,
 * so the parlay cards and player cards showed as bare text. Oracle: the
 * lessons.md rule "Three cached files are one page only by luck": a page
 * built from several files checks at mount that what it got has what it
 * needs, and says reload. The stylesheet is one of those files. */
test("index.html: an old board.css under the new page is caught at mount and told to reload", () => {
  const html = src("index.html");
  assert.match(html, /getComputedStyle\(/, "the page never checks that the stylesheet it got has the redesign's rules");
  assert.match(html, /class="stale"/, "no reload line for an old stylesheet");
  assert.match(src("board.css"), /\.stale\{/, "the reload line has no style");
});

/* 2026-12-23: NBA props became a test group. In the default Picks view the
 * NBA rows are hidden, so the page must say why from what is in view, not
 * from every row; and the tile's league count is the leagues with picks. */
test("index.html: a league with nothing in the current view says why, and the tile counts leagues with picks", () => {
  const html = src("index.html");
  assert.match(html, /function inView\(L\)/, "the quiet note is not worked out from the rows in view");
  assert.match(html, /L\.data&&!inView\(L\)/);
  assert.match(html, /var have=LEAGUES\.filter\(function\(L\)\{ return all\.some\(function\(r\)\{ return r\.league===L\.id&&r\.tier==='pick'; \}\); \}\);/);
});

/* Tonight's picks shows the calibrated chance (props.js shownChance) wherever it prints a hit chance, a leg or a slip. */
test("index.html: every chance it prints is the shown chance, not the model's raw one", () => {
  const html = src("index.html");
  assert.doesNotMatch(html, /pct\(r\.q\.site\)|pct\(o\.q\.site\)/, "a raw model chance is still printed");
  assert.match(html, /P\.shownChance\(/);
});

/* ------------------------------------------------------------------ *
 * Tonight v2 (2026-12-27): picks list before suggested parlays, one slim
 * pinned control row, player detail sheet/panel over Tonight, one-tap
 * test-group reveal, calibrated chance in My bets, and Under-aware detail
 * panels on the league boards.
 * Oracle: the owner-approved mockup and requirements.
 * ------------------------------------------------------------------ */
test("index.html v2: picks list precedes suggested parlays, detail panel overlays Tonight, and test-group empty state has one-tap reveal", () => {
  const html = src("index.html"), m = markup("index.html");
  assert.ok(m.indexOf('id="app"') < m.indexOf('id="suggested"'), "picks list does not come before suggested parlays");
  for (const id of ["tpanel", "tscrim", "fltbtn", "fltpop", "sortsel", "howlink"]) {
    assert.match(m, new RegExp('id="' + id + '"'), "index.html missing #" + id);
  }
  assert.match(html, /data-show-test="1"/, "no one-tap button to show test-group props");
  assert.match(html, /function refreshSlate\(\)/, "the slate cache is not refreshed");
  assert.match(html, /if\(slateBuilt && now<slateUntil\) return ALL;/, "a filter or search rebuilds the slate even when no game has started");
  assert.match(html, /var all=refreshSlate\(\);/, "render does not go through the slate cache");
  assert.doesNotMatch(html, /var ALL=build\(\);/, "the slate is frozen at page load");
  assert.match(src("board.css"), /\.tonight \.tcontrols\{position:sticky;top:0/, "control row is not sticky");
});

test("bets.html: loads props.js and displays calibrated shownChance for book bets and parlays", () => {
  const html = src("bets.html");
  assert.match(html, /<script src="props\.js"><\/script>/, "bets.html does not load props.js");
  assert.match(html, /P\.shownChance\(/, "bets.html does not use props.js shownChance");
});

test("football-board.js: an under book pick shows Under the line, u-prefixed line, Stayed under, and calibrated hit chance", async () => {
  const nfl = (await import("./nfl.js")).default;
  const P = (await import("./props.js")).default;
  const soon = new Date(Date.now() + 6 * 3600e3).toISOString();
  const games = [{ ...GAMES[0], date: soon }];
  const gid = String(games[0].id);
  const recent = [
    ["261220", "CLE", 40, 4, 0, 0, 0],
    ["261214", "SEA", 55, 5, 0, 0, 0],
    ["261207", "SF",  120, 8, 0, 0, 0],
  ];
  const players = [{ ...PLAYERS[0], recent }];
  const props = {
    season: 2026, week: 2, fetched: new Date().toISOString(), source: "propline",
    offers: { [players[0].id]: { recyds: { draftkings: { line: 110.5, over: -110, under: -110, g: gid } } } },
  };
  const { app, press } = await mountPlayers({ players, pools: recPool(nfl), props, games, bets: true });
  press("view", "Receiving yards");
  const r = app.__rows[0];
  assert.ok(r && r.atBook && r.q && r.q.side === "under", "fixture did not produce an under book pick");
  const bands = app.__bands(r);
  const over = app.__over(r);
  const detail = app.__detail(r);
  const expectedShown = Math.round(100 * P.shownChance(r.q, "NFL")) + "%";
  assert.match(bands, new RegExp('<b class="fig">' + expectedShown + '</b>'), "bookBand does not show calibrated hit chance");
  assert.match(bands, /Stayed under <b>110\.5<\/b> in <b>2<\/b> of his last <b>3<\/b> games/, "why band does not argue the under");
  assert.match(over, /Stayed under <b>110\.5<\/b> in <b>2<\/b> of his last <b>3<\/b> games\./, "overview does not argue the under");
  assert.match(detail, /<dt>Under the line<\/dt>/, "detail grid still labels an under pick Over the line");
  assert.match(detail, /u110\.5/, "detail grid still labels an under line with o");
});

/* Review of Trading's Tonight v2 diff (2026-12-27). Oracle: docs/PRODUCT.md 1, 3 and 5 (the settled record with its sample size,
   the NBA test group said in plain words, each board's and price file's age on the page). The v2 diff had dropped all three. */
test("index.html v2 keeps the record, the NBA test-group reason and each board's age", () => {
  const html = src("index.html");
  assert.match(html, /picks settled, won /, "How this works lost the settled record");
  assert.match(html, /every NBA prop is in the test group/, "How this works lost why NBA shows no picks");
  assert.match(html, /board built '\+esc\(ago\(L\.data\.generated\)\)/, "the foot lost the board's age");
  assert.match(html, /Nothing here is a guarantee/);
  assert.match(html, /as if they were independent/, "the parlay chance lost its caveat");
});
