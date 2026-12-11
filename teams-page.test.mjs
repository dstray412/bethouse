/*
 * BetHouse — teams-page.test.mjs
 * The teams page: one row per team out of tendencies-data.js, through the
 * same arithmetic the matchup panel uses (tendencies-core.js). Oracle: the
 * core's rank/matchup/threshold tests, and the matchup panel's wording.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import page from "./teams-page.js";
import core from "./tendencies-core.js";
import sheetPage from "./sheet-page.js";

const prof = (o) => Object.assign({ plays: 100, games: 2, playsPerGame: 60, passRate: 0.6, proe: 0, epaPerPlay: 0, epaPerPass: 0.05, epaPerRush: -0.05,
  deepRate: 0.12, shortRate: 0.88, insideRunShare: 0.8, outsideRunShare: 0.2, playActionRate: 0.24, blitzRate: 0.3,
  deepEpa: 0.4, shortEpa: 0.13, insideRunEpa: -0.1, outsideRunEpa: 0.03, paEpa: 0.13, blitzEpa: 0.01 }, o);
const DATA = {
  K: 6, through: { season: 2026, week: 3 },
  current: {
    off: { KC: prof({ epaPerPlay: 0.2, deepRate: 0.17, playsPerGame: 70 }), LAC: prof({ epaPerPlay: -0.1, deepRate: 0.08 }), DEN: prof({ epaPerPlay: 0.2, passRate: null }) },
    def: { KC: prof({ epaPerPlay: -0.1, deepEpa: 0.9 }), LAC: prof({ epaPerPlay: 0.1, insideRunEpa: -0.3 }), DEN: prof({}) },
    league: prof({}),
  },
};

test("rows: one per team, the offence's numbers, the defence's allowances, ranks that agree with the core, and the family chips at the core's thresholds", () => {
  const rows = page.rows(DATA, core);
  assert.deepEqual(rows.map((r) => r.team), ["DEN", "KC", "LAC"]);
  const kc = rows.find((r) => r.team === "KC");
  assert.equal(kc.epaPerPlay, 0.2); assert.equal(kc.defEpaPerPlay, -0.1); assert.equal(kc.blitzRate, 0.3);
  assert.equal(kc.rank.epaPerPlay, 1); assert.equal(rows.find((r) => r.team === "LAC").rank.epaPerPlay, 3);
  assert.equal(kc.rank.defEpaPerPlay, 1, "the best defence allows the least");
  assert.equal(kc.rank.passRate, undefined, "a style column carries no rank: 'best' means nothing there");
  assert.equal(kc.rank.blitzRate, undefined);
  assert.equal(kc.field.epaPerPlay, 3);
  assert.deepEqual(kc.offLeans, [{ family: "deep pass", dir: "lean" }], "KC throws deep 5 points more than the league");
  assert.deepEqual(rows.find((r) => r.team === "LAC").offLeans, [{ family: "deep pass", dir: "avoid" }]);
  assert.deepEqual(kc.defSpots, [{ family: "deep pass", dir: "soft" }], "KC allows 0.5 EPA more on deep throws");
  assert.deepEqual(rows.find((r) => r.team === "LAC").defSpots, [{ family: "inside run", dir: "stout" }]);
  assert.equal(rows.find((r) => r.team === "DEN").passRate, null, "a null metric stays null");
  const half = { K: 6, current: { off: { KC: prof({ epaPerPass: null }), LAC: prof({}), DEN: prof({}) }, def: DATA.current.def, league: prof({}) } };
  const d = page.rows(half, core).find((r) => r.team === "DEN");
  assert.equal(d.field.epaPerPass, 2, "a rank's field is the teams with a number, not every team");
  assert.equal(page.rows(half, core).find((r) => r.team === "KC").rank.epaPerPass, null, "no number, no rank");
});

test("sorted: best first by the column's own direction, nulls last, the team column alphabetical", () => {
  const rows = page.rows(DATA, core);
  assert.deepEqual(page.sorted(rows, "epaPerPlay").map((r) => r.team), ["DEN", "KC", "LAC"], "a tie on the metric breaks alphabetically");
  assert.deepEqual(page.sorted(rows, "defEpaPerPlay").map((r) => r.team), ["KC", "DEN", "LAC"], "the lowest EPA allowed is the best defence");
  assert.deepEqual(page.sorted(rows, "passRate").map((r) => r.team), ["KC", "LAC", "DEN"], "a null sorts last");
  assert.deepEqual(page.sorted(rows, "team").map((r) => r.team), ["DEN", "KC", "LAC"]);
});

test("tableHtml: every column headed with a sort button, the pressed one marked, every figure with its rank, every chip, every value escaped", () => {
  const rows = page.rows(DATA, core);
  const html = page.tableHtml(rows, "epaPerPlay", {});
  assert.equal((html.match(/<th[ >]/g) || []).length, page.VIEWS.off.length, "the offence table, by default");
  assert.match(html, /data-sort="epaPerPlay" aria-pressed="true"/);
  assert.match(html, /data-sort="passRate" aria-pressed="false"/);
  assert.match(html, /<th><span>Offence leans<\/span><\/th>/, "a chip column's head looks sortable and is not");
  assert.doesNotMatch(html, /data-sort="(offLeans|defSpots)"/);
  assert.match(html, /<td class="r"><b>\+0\.20<\/b><small>1st<\/small>/, "KC's EPA per play with its rank");
  assert.match(html, /<td class="r"><b>70<\/b><\/td>/, "plays a game rounded, and no rank on a style column");
  assert.match(html, /<td class="r"><b>—<\/b><\/td>/, "a null metric prints a dash and no rank");
  assert.match(html, /<span class="tag lean">deep pass · leans in<\/span>/);
  const def = page.tableHtml(rows, "defEpaPerPlay", {}, "def");
  assert.match(def, /<span class="tag soft">deep pass · soft<\/span>/);
  assert.match(def, /<span class="tag tough">inside run · stout<\/span>/);
  const hostile = { K: 6, current: { off: { "<b>": prof({}) }, def: { "<b>": prof({}) }, league: prof({}) } };
  assert.doesNotMatch(page.tableHtml(page.rows(hostile, core), "team", {}), /<b><b>|<td class="tm"><b><b>/);
  assert.match(page.tableHtml(page.rows(hostile, core), "team", {}), /&lt;b&gt;/);
});

test("the team cell carries the mark and the colour edge when the helpers are there, and nothing without them", () => {
  const rows = page.rows(DATA, core);
  const faces = { mark: (league, key) => '<img class="tmark" data-k="' + key + '">' };
  const teams = { paint: (league, key) => (key === "KC" ? "#e31837" : null) };
  const html = page.tableHtml(rows, "team", { faces, teams, league: "NFL" });
  assert.match(html, /<tr><td class="tm" style="border-left-color:#e31837"><img class="tmark" data-k="KC"><b>KC<\/b>/, "the edge rides the team cell, which stays in view while the panel scrolls");
  assert.match(html, /<tr><td class="tm"><img class="tmark" data-k="LAC"><b>LAC<\/b>/, "a team with no colour has no edge");
  assert.doesNotMatch(page.tableHtml(rows, "team", {}), /<img|style=/);
});

test("the caveat names the week, the regression, the core's own thresholds and that nothing here is a price", () => {
  const f = page.footHtml(DATA, core);
  assert.match(f, /through week 3/); assert.match(f, /regressed toward last season by 6 games/);
  assert.match(f, /styles, sorted most first and ranked by nobody/);
  // The thresholds are read off the core, so the sentence follows a change there.
  assert.match(f, new RegExp(Math.round(100 * core.LEAN_SHARE) + " points more than the league"));
  assert.match(f, new RegExp(core.SOFT_EPA + " points a play more than the league"));
  assert.match(page.footHtml(DATA, { LEAN_SHARE: 0.04, SOFT_EPA: 0.07 }), /4 points more than the league[\s\S]*0\.07 points a play/, "the caveat does not follow the thresholds it is handed");
  assert.match(f, /nothing here is in a price yet/);
  const bad = page.footHtml({ K: "six", through: { week: "x" }, current: DATA.current }, core);
  assert.doesNotMatch(bad, /NaN/, "a corrupt week or K prints NaN instead of being left out");
  assert.doesNotMatch(bad, /through week|regressed/);
});

test("render: the table and the caveat land in their slots, a head click re-sorts, and no data says so", () => {
  const slots = {};
  const el = (id) => (slots[id] = slots[id] || { innerHTML: "", handlers: {}, addEventListener(t, f) { (this.handlers[t] = this.handlers[t] || []).push(f); } });
  const doc = { getElementById: el };
  page.render(doc, { data: DATA, core });
  assert.match(slots.teams.innerHTML, /data-sort="epaPerPlay" aria-pressed="true"/, "the default sort is EPA per play");
  assert.match(slots.tfoot.innerHTML, /nothing here is in a price yet/);
  slots.teams.handlers.click[0]({ target: { closest: (sel) => (sel === "[data-sort]" ? { getAttribute: () => "playsPerGame" } : null) } });
  assert.match(slots.teams.innerHTML, /data-sort="playsPerGame" aria-pressed="true"/);
  assert.ok(slots.teams.innerHTML.indexOf("<b>KC</b>") < slots.teams.innerHTML.indexOf("<b>LAC</b>"), "the fastest offence did not come first after the click");
  assert.equal(slots.teams.handlers.click.length, 1);
  page.render(doc, { data: DATA, core });
  assert.equal(slots.teams.handlers.click.length, 1, "a second render stacked a second listener");
  assert.match(slots.teams.innerHTML, /data-sort="playsPerGame" aria-pressed="true"/, "a second render forgot the sort");
  const empty = {};
  page.render({ getElementById: (id) => (empty[id] = empty[id] || { innerHTML: "", addEventListener() {} }) }, { data: null, core });
  assert.match(empty.teams.innerHTML, /No team profiles/);
  assert.match(empty.tfoot.innerHTML, /nothing here is in a price yet/, "the empty page lost its caveat");
});

/* ------------------------------------------------------------------ *
 * Two views (2026-10-17): the one wide table was hard to read, thirteen
 * columns with a stacked rank under every figure and a chip column that
 * wrapped every row to three lines. The page is two tables now, an
 * offence and a defence, one line a team, under a segmented control.
 * ------------------------------------------------------------------ */

test("VIEWS: the offence's columns and the defence's, each a subset of COLUMNS led by the team, neither carrying the other side's figures", () => {
  const keys = page.COLUMNS.map((c) => c.key);
  for (const v of ["off", "def"]) {
    assert.equal(page.VIEWS[v][0], "team");
    for (const k of page.VIEWS[v]) assert.ok(keys.includes(k), v + " names a column that does not exist: " + k);
  }
  assert.deepEqual(page.VIEWS.off, ["team", "playsPerGame", "passRate", "proe", "epaPerPlay", "epaPerPass", "epaPerRush", "offLeans"]);
  assert.deepEqual(page.VIEWS.def, ["team", "defEpaPerPlay", "defEpaPerPass", "defEpaPerRush", "blitzRate", "defSpots"]);
  assert.equal(page.DEFAULT_SORT.off, "epaPerPlay"); assert.equal(page.DEFAULT_SORT.def, "defEpaPerPlay");
});

test("tableHtml takes a view: the offence table has no defence column and the defence table no offence column; the default is the offence", () => {
  const rows = page.rows(DATA, core);
  const off = page.tableHtml(rows, "epaPerPlay", {}, "off"), def = page.tableHtml(rows, "defEpaPerPlay", {}, "def");
  assert.equal((off.match(/<th[ >]/g) || []).length, page.VIEWS.off.length);
  assert.equal((def.match(/<th[ >]/g) || []).length, page.VIEWS.def.length);
  assert.doesNotMatch(off, /Allows\/play|Defence<|tag soft|tag tough/, "the offence table carries the defence");
  assert.doesNotMatch(def, /Points\/play|Offence leans|tag lean/, "the defence table carries the offence");
  assert.match(def, /<th><span>Defence<\/span><\/th>/); assert.match(def, /data-sort="defEpaPerPlay" aria-pressed="true"/);
  assert.equal(page.tableHtml(rows, "epaPerPlay", {}), off, "no view is the offence");
  assert.equal(page.tableHtml(rows, "epaPerPlay", {}, "nonsense"), off, "an unknown view is the offence");
});

test("controlsHtml: the two views as a labelled segmented control in the board's style, the pressed one marked", () => {
  const h = page.controlsHtml("def");
  assert.match(h, /<div class="ctl"><label id="lab-tview">Side<\/label><div class="seg" id="tview" role="group" aria-labelledby="lab-tview">/);
  assert.match(h, /<button type="button" data-view="off" aria-pressed="false">Offence<\/button><button type="button" data-view="def" aria-pressed="true">Defence<\/button>/);
  assert.match(page.controlsHtml("off"), /data-view="off" aria-pressed="true"/);
  assert.match(page.controlsHtml(), /data-view="off" aria-pressed="true"/, "no view is the offence");
});

test("render: the controls land in #tcontrols, a view click swaps the table and its default sort, the view and sort survive a second render", () => {
  const slots = {};
  const el = (id) => (slots[id] = slots[id] || { innerHTML: "", hidden: true, handlers: {}, addEventListener(t, f) { (this.handlers[t] = this.handlers[t] || []).push(f); } });
  const doc = { getElementById: el };
  page.render(doc, { data: DATA, core });
  assert.equal(slots.tcontrols.hidden, false, "the controls host stays hidden");
  assert.match(slots.tcontrols.innerHTML, /data-view="off" aria-pressed="true"/);
  assert.match(slots.teams.innerHTML, /Offence leans/);
  slots.tcontrols.handlers.click[0]({ target: { closest: (sel) => (sel === "[data-view]" ? { getAttribute: () => "def" } : null) } });
  assert.match(slots.tcontrols.innerHTML, /data-view="def" aria-pressed="true"/);
  assert.match(slots.teams.innerHTML, /data-sort="defEpaPerPlay" aria-pressed="true"/, "the defence view did not open on its own default sort");
  assert.doesNotMatch(slots.teams.innerHTML, /Offence leans/);
  slots.teams.handlers.click[0]({ target: { closest: (sel) => (sel === "[data-sort]" ? { getAttribute: () => "blitzRate" } : null) } });
  assert.match(slots.teams.innerHTML, /data-sort="blitzRate" aria-pressed="true"/);
  page.render(doc, { data: DATA, core });
  assert.match(slots.teams.innerHTML, /data-sort="blitzRate" aria-pressed="true"/, "a second render forgot the view or the sort");
  assert.equal(slots.tcontrols.handlers.click.length, 1, "a second render stacked a second listener");
  const empty = {};
  page.render({ getElementById: (id) => (empty[id] = empty[id] || { innerHTML: "", hidden: true, addEventListener() {} }) }, { data: null, core });
  assert.equal(empty.tcontrols.hidden, true, "no data, no controls");
});

test("render: a sort key from the other view falls back to the view's own default", () => {
  const slots = {};
  const el = (id) => (slots[id] = slots[id] || { innerHTML: "", hidden: true, addEventListener() {} });
  page.render({ getElementById: el }, { data: DATA, core, view: "def", sort: "playsPerGame" });
  assert.match(slots.teams.innerHTML, /data-sort="defEpaPerPlay" aria-pressed="true"/, "the defence table opened sorted by an offence column it does not show");
});

/* ------------------------------------------------------------------ *
 * One Teams page (2026-12-10): the defence and offence cheat-sheet
 * pages fold into this one behind a two-button switch. "By game" (the
 * default) is a card a game on the slate: both sheets in one list
 * (sheet-page.js), a line or two on how each offence meets the defence
 * it faces, and a link to the game's preview. "All teams" is the two
 * sortable tables, as before. Oracles: sheet-page.js's own list for the
 * lines, the core's thresholds for the chips (the game preview's
 * matchup test), rows() for the figures and their ranks.
 * ------------------------------------------------------------------ */

const SHEET = {
  through: { season: 2026, week: 3 }, field: 32,
  stats: { passYds: { label: "Pass yards", soft: "most", kind: "mean" } },
  teams: { KC: { passYds: { v: 276, n: 3, rank: 3, of: 32 } }, LAC: { passYds: { v: 280, n: 3, rank: 2, of: 32 } } },
};
const NFL = {
  defence: SHEET, offence: { ...SHEET, side: "off" },
  games: [
    { id: "g3", home: "DEN", away: "ZZZ", date: "2026-10-05T17:00Z", completed: false },
    { id: "g1", home: "LAC", away: "KC", date: "2026-10-04T13:30Z", completed: false },
    { id: "g0", home: "KC", away: "LAC", date: "2026-09-27T17:00Z", completed: true },
  ],
};
const NOW = Date.parse("2026-10-03T00:00Z"); // pinned: the fixture's kickoffs are dated
const OPTS = { data: DATA, core, nfl: NFL, sheetPage, now: NOW, league: "NFL" };
/* What a reader sees: the text between the tags, and the tooltips. */
const visible = (html) => html.replace(/<[^>]*\btitle="([^"]*)"[^>]*>/g, " $1 ").replace(/<[^>]+>/g, " ");

test("core.notable: the families of a matchup past either threshold, softest first; the game preview and this page read the one list", () => {
  const { off, def, league } = DATA.current;
  const kc = core.notable(off.KC, def.LAC, league);
  assert.deepEqual(kc.map((e) => e.family), ["deep pass", "inside run"], "KC leans into the deep pass and LAC is stout inside: those two, the softer edge first");
  for (const e of kc) assert.ok((e.edge != null && Math.abs(e.edge) >= core.SOFT_EPA) || (e.lean != null && Math.abs(e.lean) >= core.LEAN_SHARE), e.family + " is past neither threshold");
  const all = core.matchup(off.KC, def.LAC, league);
  assert.ok(all.length > kc.length, "the fixture has no family inside both thresholds, so the filter is untested");
  assert.deepEqual(core.notable(off.DEN, def.DEN, league), [], "an even matchup has a notable family");
});

test("pageOf: #all is the tables, anything else the games; the switch is the board's segmented control with the pressed one marked", () => {
  assert.equal(page.pageOf("#all"), "all"); assert.equal(page.pageOf("all"), "all");
  assert.equal(page.pageOf("#games"), "games"); assert.equal(page.pageOf(""), "games"); assert.equal(page.pageOf(undefined), "games");
  assert.equal(page.pageOf("#nonsense"), "games", "an unknown hash is not the default view");
  const h = page.pageControlsHtml("all");
  assert.match(h, /class="seg"[^>]*role="group"[^>]*aria-labelledby="([^"]+)"/, "not a labelled .seg group");
  assert.match(h, /<button type="button" data-page="games" aria-pressed="false">[^<]+<\/button><button type="button" data-page="all" aria-pressed="true">[^<]+<\/button>/, "two buttons, By game first, the pressed one marked");
  assert.match(page.pageControlsHtml(), /data-page="games" aria-pressed="true"/, "no view is By game");
});

test("matchHtml: each offence against the defence it faces, the figures and ranks rows() already has, the core's chips, in plain words", () => {
  const list = page.rows(DATA, core);
  const h = page.matchHtml(list, DATA, core, { away: "KC", home: "LAC" });
  assert.ok(h.indexOf("KC</b> offence") >= 0 && h.indexOf("KC</b> offence") < h.indexOf("LAC</b> offence"), "both directions, the away offence first");
  /* rows(): KC's offence +0.20 a play, 1st; LAC's defence allows +0.10, 3rd. */
  assert.match(h, /KC<\/b> offence[\s\S]*?\+0\.20<\/b>\s*<span class="rk">1st<\/span>[\s\S]*?LAC<\/b> defence[\s\S]*?\+0\.10<\/b>\s*<span class="rk">3rd<\/span>/, "the figures or their ranks are not the table's");
  /* The core's thresholds: KC throws deep 5 points over the league (leans in); LAC allows 0.2 less inside (stout). The other way LAC avoids the deep pass and KC is soft against it. */
  const [first, second] = h.split("LAC</b> offence");
  assert.match(first, /<span class="tag lean">deep pass · leans in<\/span>/); assert.match(first, /<span class="tag tough">inside run · stout<\/span>/);
  assert.match(second, /<span class="tag soft">deep pass · soft<\/span>/); assert.match(second, /<span class="tag lean">deep pass · avoids<\/span>/);
  assert.match(visible(h), /points added per play/); assert.match(visible(h), /passes more than expected/);
  assert.doesNotMatch(visible(h), /\bEPA\b|\bPROE\b/, "jargon in a visible label");
  assert.doesNotMatch(h, /undefined|NaN|null/);
  const one = page.matchHtml(list, DATA, core, { away: "KC", home: "ZZZ" });
  assert.equal(one, "", "a side with no profile still has a matchup line");
  assert.equal(page.matchHtml([], DATA, core, { away: "KC", home: "LAC" }), ""); assert.equal(page.matchHtml(list, DATA, null, { away: "KC", home: "LAC" }), "");
  const hostile = { K: 6, current: { off: { "<i>": prof({}), KC: prof({}) }, def: { "<i>": prof({}), KC: prof({}) }, league: prof({}) } };
  assert.doesNotMatch(page.matchHtml(page.rows(hostile, core), hostile, core, { away: "<i>", home: "KC" }), /<i>/, "a team code is not escaped");
});

test("gamesHtml: a card a game on the slate in kickoff order, each the sheet module's card with both sheets, the matchup where profiles exist, and a link to its preview", () => {
  const h = page.gamesHtml(OPTS);
  const cards = h.split('<section class="scard').slice(1);
  assert.equal(cards.length, 2, "not one card per open game: the played game is on the slate, or an open one is off it");
  assert.match(cards[0], /KC[\s\S]*@[\s\S]*LAC/); assert.match(cards[1], /ZZZ[\s\S]*@[\s\S]*DEN/, "not in kickoff order");
  assert.ok(cards[0].includes(sheetPage.listHtml(NFL.defence, NFL.offence, NFL.games[1]).html), "the lines are not sheet-page.js's own list of both sheets");
  assert.ok(cards[0].includes(page.matchHtml(page.rows(DATA, core), DATA, core, NFL.games[1])), "the card has no matchup lines");
  assert.match(cards[0], /<a [^>]*href="game\.html\?id=g1"/, "no link to the game's preview");
  assert.match(cards[1], /<a [^>]*href="game\.html\?id=g3"/, "a game with nothing else still links its preview");
  assert.doesNotMatch(cards[1], /offence/, "a game with an unprofiled side has a matchup line");
  assert.doesNotMatch(h, /game\.html\?id=g0/, "a played game has a card");
  assert.doesNotMatch(visible(h), /\bEPA\b|\bPROE\b/, "jargon in a visible label");
  /* Without the profiles the cards are the sheets alone; without the sheets or a slate the view says why. */
  const bare = page.gamesHtml({ ...OPTS, data: null });
  assert.equal(bare.split('<section class="scard').length - 1, 2); assert.doesNotMatch(bare, /offence<|leans in/);
  assert.match(page.gamesHtml({ ...OPTS, nfl: { ...NFL, games: [] } }), /class="empty"/);
  assert.match(page.gamesHtml({ ...OPTS, nfl: null }), /class="empty"/);
  assert.match(page.gamesHtml({ ...OPTS, sheetPage: null }), /class="empty"/, "a page whose sheet module did not load is blank");
  assert.match(page.gamesHtml({ ...OPTS, nfl: { ...NFL, games: [{ id: 'x"><b>', home: "LAC", away: "KC", date: "2026-10-04T13:30Z" }] } }), /game\.html\?id=x%22%3E%3Cb%3E"/, "a game id is not encoded into the link");
});

test("no jargon in a visible label: the tables' heads and tooltips say points added and passes more than expected", () => {
  const rows = page.rows(DATA, core);
  for (const v of ["off", "def"]) assert.doesNotMatch(visible(page.tableHtml(rows, page.DEFAULT_SORT[v], {}, v)), /\bEPA\b|\bPROE\b/, "the " + v + " table");
  const off = visible(page.tableHtml(rows, "epaPerPlay", {}, "off"));
  assert.match(off, /[Pp]oints added per/); assert.match(off, /[Pp]asses more than expected/);
  /* The keys the data file and the sort use are unchanged. */
  assert.ok(page.VIEWS.off.includes("proe") && page.VIEWS.off.includes("epaPerPlay"));
  /* The fold may use the terms, to define them. */
  assert.match(page.footHtml(DATA, core), /points added/i);
});

const fakeDoc = () => {
  const slots = {};
  const el = (id) => (slots[id] = slots[id] || { innerHTML: "", hidden: false, handlers: {}, addEventListener(t, f) { (this.handlers[t] = this.handlers[t] || []).push(f); } });
  return { slots, doc: { getElementById: el } };
};
const clickOn = (slot, attr, value) => slot.handlers.click[0]({ target: { closest: (sel) => (sel === "[" + attr + "]" ? { getAttribute: () => value } : null) } });

test("renderPage: By game by default, the cards in #sheet, the tables still drawn but hidden with their Side control, the method in the fold's slot", () => {
  const { slots, doc } = fakeDoc();
  page.renderPage(doc, OPTS);
  assert.match(slots.pcontrols.innerHTML, /data-page="games" aria-pressed="true"/);
  assert.equal(slots.bygame.hidden, false); assert.equal(slots.allteams.hidden, true);
  assert.equal(slots.tcontrols.hidden, true, "the tables' Side control shows over the game cards");
  assert.equal(slots.sheet.innerHTML, page.gamesHtml(OPTS));
  assert.match(slots.teams.innerHTML, /<table class="teams">/, "the tables are not ready behind the switch");
  assert.ok(slots.tfoot.innerHTML.includes(page.footHtml(DATA, core)) && slots.tfoot.innerHTML.includes(sheetPage.footHtml(NFL.defence, NFL.offence)), "the fold does not carry both methods");
});

test("renderPage: the hash picks the view, a press swaps it and tells the page, and a second render neither stacks listeners nor forgets", () => {
  const { slots, doc } = fakeDoc();
  const said = [];
  const o = { ...OPTS, hash: "#all", onPage: (p) => said.push(p) };
  page.renderPage(doc, o);
  assert.match(slots.pcontrols.innerHTML, /data-page="all" aria-pressed="true"/, "#all did not open the tables");
  assert.equal(slots.bygame.hidden, true); assert.equal(slots.allteams.hidden, false); assert.equal(slots.tcontrols.hidden, false);
  assert.deepEqual(said, [], "reading the hash wrote it back");
  clickOn(slots.pcontrols, "data-page", "games");
  assert.equal(slots.bygame.hidden, false); assert.equal(slots.allteams.hidden, true); assert.equal(slots.tcontrols.hidden, true);
  assert.match(slots.pcontrols.innerHTML, /data-page="games" aria-pressed="true"/);
  assert.deepEqual(said, ["games"], "the page was not told, so the link would not follow the view");
  clickOn(slots.pcontrols, "data-page", "games");
  assert.deepEqual(said, ["games"], "pressing the pressed button is a change");
  /* The tables' own Side switch still works inside All teams. */
  clickOn(slots.pcontrols, "data-page", "all"); clickOn(slots.tcontrols, "data-view", "def");
  assert.match(slots.teams.innerHTML, /data-sort="defEpaPerPlay" aria-pressed="true"/);
  assert.equal(slots.tcontrols.hidden, false);
  /* A render with no hash (a data refresh) keeps the view; one with a hash (hashchange) follows it. */
  page.renderPage(doc, { ...OPTS, onPage: o.onPage });
  assert.equal(slots.allteams.hidden, false, "a second render forgot the view");
  assert.equal(slots.pcontrols.handlers.click.length, 1, "a second render stacked a second listener");
  page.renderPage(doc, { ...o, hash: "#games" });
  assert.equal(slots.bygame.hidden, false, "a hash change did not move the view");
});

test("renderPage: no profiles leaves All teams saying so with no Side control, and the game cards still draw from the sheets", () => {
  const { slots, doc } = fakeDoc();
  page.renderPage(doc, { ...OPTS, data: null, hash: "#all" });
  assert.match(slots.teams.innerHTML, /No team profiles/);
  assert.equal(slots.tcontrols.hidden, true, "a Side control over no table");
  assert.match(slots.sheet.innerHTML, /class="scard/);
});
