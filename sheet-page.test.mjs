/*
 * BetHouse — sheet-page.test.mjs
 * The cheat sheets: for each open game, what the two defences allow most
 * and the two offences do most, from the sheets the fetcher computed. Oracle: the sheet's
 * own ranks (defenceSheet's test) and the page's stated rules: only the
 * top five places, both defences in one list by rank, a one-game split
 * marked, nothing on a game whose defences have no sheet.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import page from "./sheet-page.js";

const SHEET = {
  through: { season: 2026, week: 3 }, field: 32,
  stats: { passYds: { label: "Pass yards", soft: "most", kind: "mean" }, passYdsAway: { label: "Pass yards on the road", soft: "most", kind: "mean" }, passTd: { label: "Passing TD", soft: "most", kind: "total" }, takeaways: { label: "Takeaways", soft: "fewest", kind: "total" }, compPct: { label: "Pass comp %", soft: "most", kind: "pct" } },
  teams: {
    IND: { passYds: { v: 276, n: 3, rank: 3, of: 32 }, passYdsAway: { v: 371, n: 1, rank: 1, of: 16 }, passTd: { v: 4, n: 3, rank: 12, of: 32 }, takeaways: { v: 1, n: 3, rank: 2, of: 32 }, compPct: { v: 70.6, n: 3, rank: 4, of: 32 } },
    WSH: { passYds: { v: 280.3, n: 3, rank: 2, of: 32 }, passTd: { v: 11, n: 3, rank: 1, of: 32 }, takeaways: { v: 5, n: 3, rank: 1, of: 32 }, compPct: { v: 61, n: 3, rank: 15, of: 32 } },
    ZZZ: { passYds: { v: 100, n: 3, rank: 32, of: 32 } },
  },
};
const GAMES = [
  { id: "g1", home: "WSH", away: "IND", date: "2026-10-04T13:30Z", completed: false },
  { id: "g2", home: "ZZZ", away: "QQQ", date: "2026-10-04T17:00Z", completed: false },
  { id: "g0", home: "IND", away: "WSH", date: "2026-09-27T17:00Z", completed: true },
];

test("lines: the top five places for a defence, soft end first, ranks shared across the two defences of a game", () => {
  const ind = page.lines(SHEET, "IND");
  assert.deepEqual(ind.map((l) => [l.rank, l.key]), [[1, "passYdsAway"], [2, "takeaways"], [3, "passYds"], [4, "compPct"]], "not the top five places in rank order");
  assert.equal(ind[0].one, true, "a one-game split is not marked");
  assert.equal(ind[2].one, false);
  assert.deepEqual(page.lines(SHEET, "WSH").map((l) => l.key), ["passTd", "takeaways", "passYds"]);
  assert.equal(ind[0].of, 16, "a line ranked among fewer than the field does not say of how many"); assert.equal(ind[2].of, null, "a line ranked among the whole field says nothing");
  assert.deepEqual(page.lines(SHEET, "QQQ"), [], "a defence with no sheet has no lines");
  const both = page.gameLines(SHEET, GAMES[0]);
  assert.deepEqual(both.map((l) => l.rank + " " + l.team + " " + l.key), ["1 IND passYdsAway", "1 WSH passTd", "1 WSH takeaways", "2 IND takeaways", "2 WSH passYds", "3 IND passYds", "4 IND compPct"], "the game's list is not both defences merged by rank, home after away on a tie");
  assert.deepEqual(page.lines(SHEET, "IND", 2).map((l) => l.key), ["passYdsAway", "takeaways"], "the cut is not the caller's");
});

test("gameHtml: the badge says MOST for first place and the ordinal after, the value prints by its kind, the one-game mark rides the value, every string is escaped", () => {
  const html = page.gameHtml(SHEET, null, GAMES[0], {});
  assert.match(html, /class="scard duo"/);
  assert.match(html, /<span class="rk r1">MOST<\/span>/); assert.match(html, /<span class="rk">2ND<\/span>/); assert.match(html, /<span class="rk">3RD<\/span>/); assert.match(html, /<span class="rk">4TH<\/span>/);
  assert.match(html, /<b class="tm">IND<\/b> <span class="st">Pass yards on the road <small>of 16<\/small><\/span><span class="v"><small>1g<\/small>371\.0<\/span>/, "the one-game split is not marked beside the value, its field not named, or a mean does not print to one place");
  assert.match(html, /<span class="rk r1">FEWEST<\/span><b class="tm">WSH<\/b> <span class="st">Takeaways<\/span>/, "first place on a fewest-is-soft line does not say FEWEST");
  assert.match(html, /<span class="st">Pass yards<\/span>/, "a line ranked among the whole field names a field");
  assert.match(html, /<span class="st">Passing TD<\/span><span class="v">11<\/span>/, "a total does not print whole");
  assert.match(html, /<span class="st">Pass comp %<\/span><span class="v">70\.6%<\/span>/, "a share does not print as a percentage");
  assert.match(html, /IND<\/b>[\s\S]*@[\s\S]*WSH/, "the head is not away at home");
  assert.match(html, /class="gtime"/, "a dated game's card has no kickoff");
  assert.doesNotMatch(html, /undefined|NaN/);
  const hostile = page.gameHtml({ ...SHEET, stats: { ...SHEET.stats, passYds: { label: "<img src=x>", soft: "most", kind: "mean" } } }, null, { id: "g", home: "WSH", away: "IND", date: "2026-10-04T13:30Z" }, {});
  assert.doesNotMatch(hostile, /<img/); assert.match(hostile, /&lt;img src=x&gt;/);
});

/* The teams page's card (2026-12-10): one game, BOTH sheets in the one list listHtml already builds, and whatever the caller hangs under it. */
test("gameHtml: both sheets through listHtml, uncapped and tagged; the caller's extra under the list; a game with neither is no card, with only an extra a card with no list", () => {
  const OFF = { ...SHEET, side: "off", stats: { passYds: { label: "Pass yards", soft: "most", kind: "mean" } }, teams: { IND: { passYds: { v: 290, n: 3, rank: 2, of: 32 } } } };
  const html = page.gameHtml(SHEET, OFF, GAMES[0], {}, '<div id="x">extra</div>');
  assert.ok(html.includes(page.listHtml(SHEET, OFF, GAMES[0]).html), "the card's list is not listHtml's, every line of both sheets");
  assert.match(html, /class="side d">D<[\s\S]*class="side o">O</, "the lines are not tagged by side");
  assert.ok(html.indexOf("</ul>") < html.indexOf('<div id="x">extra</div>'), "the extra is not under the list");
  const bare = { id: "g", home: "QQQ", away: "ZZZ", date: "2026-10-04T13:30Z" };
  assert.equal(page.gameHtml(SHEET, OFF, bare, {}), "", "a game with nothing to show has a card");
  const only = page.gameHtml(SHEET, OFF, bare, {}, '<div id="x">extra</div>');
  assert.match(only, /class="scard duo"[\s\S]*ZZZ[\s\S]*QQQ[\s\S]*<div id="x">extra<\/div>/, "a game with only an extra has no card");
  assert.doesNotMatch(only, /<ul/, "an empty list was drawn");
  assert.equal(page.gameHtml(null, null, GAMES[0], {}), "");
});

test("slate: the open games in kickoff order; a played game, a started one and a row without two teams are not on it", () => {
  const now = Date.parse("2026-10-03T00:00Z"); // pinned: the fixture's kickoffs are dated, and a test that reads the clock goes red on its own
  assert.deepEqual(page.slate(GAMES.slice().reverse(), now).map((g) => g.id), ["g1", "g2"], "not the open games in kickoff order");
  assert.deepEqual(page.slate(GAMES, Date.parse("2026-10-04T15:00Z")).map((g) => g.id), ["g2"], "a game that has kicked off is still on the slate");
  assert.deepEqual(page.slate([null, { id: "x", home: "IND", date: "2026-10-04T13:30Z" }], now), []);
  assert.deepEqual(page.slate(null, now), []);
});

test("footHtml: one caveat for both sheets: the field, the window, which lines rank from the fewest, the one-game mark, and what the model takes from each side", () => {
  const OFF = { ...SHEET, side: "off" };
  const f = page.footHtml(SHEET, OFF);
  assert.match(f, /out of 32/); assert.match(f, /1g/); assert.match(f, /2026 through week 3/);
  assert.match(f, /fewest/, "the caveat does not say some lines rank from the fewest");
  assert.match(f, /ranked a game/, "the caveat does not say a season total is ranked a game");
  assert.match(f, /play-by-play, which can lag/, "the caveat does not say the play lines can lag");
  assert.match(f, /not a price/);
  assert.match(f, /full strength on the touchdown chance and the game line, at half strength on rushing and passing yards, and not at all on the other counting props/, "the caveat does not say what the model takes from a defence");
  assert.match(f, /touchdown rate against the league/, "the caveat does not say what the model takes from an offence");
  assert.doesNotMatch(f, /undefined|NaN/);
  assert.doesNotMatch(page.footHtml(SHEET, { ...OFF, field: 30 }), /out of 3[02]/, "two sheets that disagree on the field still name one");
  assert.match(page.footHtml(SHEET, null), /out of 32/, "one sheet alone has no caveat");
  assert.equal(page.footHtml(null, null), "", "no sheet, no caveat");
});

/* The home's cheat-sheet strip: one compact card per NFL game on the
   slate, the top lines from BOTH sheets merged by rank, each tagged
   with its side, capped at a few lines, with links to the full pages. */
test("miniHtml: both sheets' lines merged by rank with a side tag, capped, the links to the pages, nothing when neither sheet has a line", () => {
  const OFF = { ...SHEET, side: "off", stats: { passYds: { label: "Pass yards", soft: "most", kind: "mean" }, turnovers: { label: "Turnovers", soft: "fewest", kind: "total" } }, teams: { IND: { passYds: { v: 290, n: 3, rank: 2, of: 32 }, turnovers: { v: 2, n: 3, rank: 1, of: 32 } }, WSH: { passYds: { v: 210, n: 3, rank: 20, of: 32 } } } };
  const html = page.miniHtml(SHEET, OFF, GAMES[0], {}, 4);
  assert.match(html, /class="scard mini"/);
  const lines = [...html.matchAll(/<li><span class="side ([do])">([DO])<\/span><span class="rk[^"]*">([A-Z0-9]+)<\/span><b class="tm">([A-Z]+)<\/b> <span class="st">([^<]+)</g)].map((m) => m[1] + " " + m[3] + " " + m[4] + " " + m[5].trim());
  assert.deepEqual(lines, ["d MOST IND Pass yards on the road", "d MOST WSH Passing TD", "d FEWEST WSH Takeaways", "o FEWEST IND Turnovers"], "each side does not keep its best line and the rest fill by rank: a fifth place displaced a first, or a side fell off");
  assert.match(html, /<div class="smore">\+5 more in the top five on the sheets<\/div>/, "the card does not say how many lines it cut: nine top-five lines across the two sheets, four shown");
  /* With a wider cap the rest fill by rank. */
  const six = [...page.miniHtml(SHEET, OFF, GAMES[0], {}, 6).matchAll(/<span class="side ([do])">[DO]<\/span><span class="rk[^"]*">([A-Z0-9]+)<\/span><b class="tm">([A-Z]+)<\/b> <span class="st">([^<]+)</g)].map((m) => m[1] + " " + m[2] + " " + m[3] + " " + m[4].trim());
  assert.deepEqual(six, ["d MOST IND Pass yards on the road", "d MOST WSH Passing TD", "d FEWEST WSH Takeaways", "o FEWEST IND Turnovers", "d 2ND IND Takeaways", "d 2ND WSH Pass yards"], "the rest do not fill by rank, defence first on a tie and away before home");
  assert.doesNotMatch(html, /<a /, "a card carries links; the section head carries them once");
  /* When one side's best is a fifth place and the other has five firsts, the fifth still shows: a side is never off the card. */
  const lop = page.miniHtml(SHEET, { ...OFF, teams: { IND: { passYds: { v: 1, n: 3, rank: 5, of: 32 } } } }, GAMES[0], {}, 4);
  assert.match(lop, /class="side o"><\/span>|class="side o">O<\/span><span class="rk">5TH<\/span>/, "the offence's one fifth place was pushed off by the defence's firsts");
  /* The same line markup as the sheet card: a line prints identically on both, side pill aside. */
  const full = page.gameHtml(SHEET, OFF, GAMES[0], {});
  for (const li of html.match(/<li>[\s\S]*?<\/li>/g)) assert.ok(full.includes(li), "a home line is not byte-identical to the teams page's: " + li);
  assert.equal(page.miniHtml(SHEET, OFF, { id: "g", home: "QQQ", away: "ZZZ", date: "2026-10-04T13:30Z" }, {}, 4), "", "a game with no top-five line on either sheet has a card");
  const defOnly = page.miniHtml(SHEET, null, GAMES[0], {}, 2);
  assert.match(defOnly, /MOST/); assert.doesNotMatch(defOnly, /class="side o"/, "an offence tag with no offence sheet");
  assert.equal((defOnly.match(/<li>/g) || []).length, 2, "the cap is not the caller's");
});

test("listHtml: the bare list both the home card and the board's drawer use; a limit of nothing shows every line, a cap counts the cut", () => {
  const all = page.listHtml(SHEET, null, GAMES[0]);
  assert.equal((all.html.match(/<li>/g) || []).length, 7, "not every top-five line of both teams");
  assert.equal(all.cut, 0);
  const two = page.listHtml(SHEET, null, GAMES[0], 2);
  assert.equal((two.html.match(/<li>/g) || []).length, 2); assert.equal(two.cut, 5);
  assert.deepEqual(page.listHtml(SHEET, null, { id: "g", home: "QQQ", away: "ZZZ" }), { html: "", cut: 0 });
});
