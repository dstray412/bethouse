/* tonight-picks.test.mjs — the home page's "most likely" order (by displayed
 * hit chance), its search and filters, one row a player, suggested parlays,
 * and side-aware player detail data.
 *
 * Oracle: the owner's ask (sort by displayed calibrated hit chance highest
 * first, suggest parlays from 70–80% model-chance legs, show side-aware
 * reasoning and counterpoint in the detail sheet) and props.js shownChance.
 */
import test from "node:test";
import assert from "node:assert/strict";
import T from "./tonight-picks.js";
import nfl from "./nfl.js";

const row = (id, site, extra = {}) => ({
  league: extra.league || "NFL", tier: "pick", stat: extra.stat || "recyds",
  model: extra.model || nfl,
  p: { id, name: extra.name || "Player " + id, team: extra.team || "AAA", opp: extra.opp || "BBB", pos: extra.pos || "WR", games: extra.games || 10, passYds: extra.passYds || 0, passAtt: extra.passAtt || 0, recYds: extra.recYds || 0, targets: extra.targets || 0, recs: extra.recs || 0, tds: extra.tds || 0, recent: extra.recentRows || [] },
  game: { id: extra.game || "g" + id, date: "2026-12-20T18:00Z" },
  q: { site, fair: extra.fair, exp: extra.exp, gap: extra.gap == null ? 12 : extra.gap, side: extra.side || "over", line: extra.line == null ? 10.5 : extra.line, recent: extra.recent === undefined ? { hits: 8, n: 10 } : extra.recent },
});

test("most likely: orders by displayed calibrated hit chance highest first; biggest gap keeps gap order", () => {
  /* With no fair on a quote, displayedChance equals site; highest first (no 70–80% band jump). */
  const rows = [row("a", 0.85), row("b", 0.65), row("c", 0.75), row("d", 0.30), row("e", 0.50), row("f", 0.72)];
  assert.deepEqual(T.sortRows(rows, "hit").map((r) => r.p.id), ["a", "c", "f", "b", "e", "d"]);

  /* When fair is present, displayedChance (props.js shownChance) sets the order:
     pWash: fair 0.555, site 0.697 -> shown 0.582
     cRod:  fair 0.513, site 0.820 -> shown 0.571
     tuten: fair 0.502, site 0.745 -> shown 0.548 */
  const cal = [
    row("tuten", 0.745, { fair: 0.502 }),
    row("pWash", 0.697, { fair: 0.555 }),
    row("cRod", 0.820, { fair: 0.513 }),
  ];
  assert.deepEqual(T.sortRows(cal, "hit").map((r) => r.p.id), ["pWash", "cRod", "tuten"]);

  const g = [row("a", 0.6, { gap: 11 }), row("b", 0.6, { gap: 30 }), row("c", 0.6, { gap: 20 })];
  assert.deepEqual(T.sortRows(g, "gap").map((r) => r.p.id), ["b", "c", "a"]);
  assert.deepEqual(rows.map((r) => r.p.id), ["a", "b", "c", "d", "e", "f"], "sortRows changed its input");
});

test("band edges: legacy hitBand stays intact", () => {
  assert.equal(T.hitBand(0.70), 0);
  assert.equal(T.hitBand(0.799), 0);
  assert.equal(T.hitBand(0.80), 2);
  assert.equal(T.hitBand(0.60), 1);
});

test("search matches player, team or opponent; game and prop filters narrow the list", () => {
  const rows = [
    row("1", 0.75, { name: "Kayshon Boutte", team: "HOU", opp: "JAX", stat: "recyds", game: "g1" }),
    row("2", 0.72, { name: "Carnell Tate", team: "TEN", opp: "IND", stat: "recs", game: "g2" }),
    row("3", 0.71, { name: "Rachaad White", team: "WSH", opp: "ATL", stat: "rushyds", game: "g3" }),
  ];
  assert.deepEqual(T.filterRows(rows, { q: "boutte" }).map((r) => r.p.id), ["1"]);
  assert.deepEqual(T.filterRows(rows, { q: "ind" }).map((r) => r.p.id), ["2"]);
  assert.deepEqual(T.filterRows(rows, { game: "ATL|WSH" }).map((r) => r.p.id), ["3"]);
  assert.deepEqual(T.filterRows(rows, { prop: "recs" }).map((r) => r.p.id), ["2"]);
  assert.deepEqual(T.filterRows(rows, { q: "a", prop: "rushyds" }).map((r) => r.p.id), ["3"]);
  assert.equal(T.filterRows(rows, {}).length, 3);
  assert.equal(T.filterRows(rows, { q: "nobody" }).length, 0);
});

test("one row a player: his props are grouped, and the lead is the one first in the sort", () => {
  const rows = [row("1", 0.62, { stat: "recs" }), row("2", 0.75), row("1", 0.74, { stat: "recyds" })];
  const groups = T.groupByPlayer(rows, "hit");
  assert.equal(groups.length, 2);
  assert.deepEqual(groups.map((g) => g.lead.p.id), ["2", "1"], "groups are not in the order of their best prop");
  assert.equal(groups[1].lead.stat, "recyds");
  assert.deepEqual(groups[1].others.map((r) => r.stat), ["recs"]);
  const ids = groups.flatMap((g) => [g.lead, ...g.others]).map((r) => r.p.id + r.stat).sort();
  assert.deepEqual(ids, ["1recs", "1recyds", "2recyds"], "a prop was lost or repeated by grouping");
});

const sheet = {
  stats: { recYdsWR: { label: "Rec yards to WR" }, recsWR: { label: "Rec to WR" }, rushYds: { label: "Rush yards" } },
  teams: {
    SOFT: { recYdsWR: { rank: 3, of: 32 }, recsWR: { rank: 4, of: 32 }, rushYds: { rank: 5, of: 32 } },
    HARD: { recYdsWR: { rank: 30, of: 32 }, recsWR: { rank: 29, of: 32 }, rushYds: { rank: 28, of: 32 } },
    MID: { recYdsWR: { rank: 16, of: 32 }, recsWR: { rank: 16, of: 32 }, rushYds: { rank: 16, of: 32 } },
  },
};

test("suggested parlays: only 70–80% NFL picks, no touchdowns, one leg a player and one a game, no repeats across slips", () => {
  const rows = [];
  for (let i = 0; i < 10; i++) rows.push(row("p" + i, 0.71 + i * 0.008, { game: "game" + i, opp: "SOFT", recent: { hits: 9, n: 10 } }));
  rows.push(row("p0", 0.79, { stat: "recs", game: "game0", opp: "SOFT" }));
  rows.push(row("td", 0.75, { stat: "td", game: "gtd" }));
  rows.push(row("hi", 0.85, { game: "ghi" }));
  rows.push(row("lo", 0.65, { game: "glo" }));
  rows.push(row("test", 0.75, { game: "gtest" })); rows[rows.length - 1].tier = "test";
  rows.push(row("nba", 0.75, { game: "gnba", league: "NBA" }));
  const slips = T.suggestSlips(rows, sheet);
  assert.deepEqual(slips.map((s) => s.legs.length), [3, 3, 2]);
  const legs = slips.flatMap((s) => s.legs);
  for (const r of legs) {
    assert.ok(r.q.site >= 0.70 && r.q.site < 0.80, "a leg outside 70–80%");
    assert.notEqual(r.stat, "td");
    assert.equal(r.tier, "pick");
    assert.equal(r.league, "NFL");
  }
  assert.equal(new Set(legs.map((r) => r.p.id)).size, legs.length, "a player repeats");
  assert.equal(new Set(legs.map((r) => r.game.id)).size, legs.length, "a game repeats");
  for (const s of slips) assert.ok(Math.abs(s.all - s.legs.reduce((a, r) => a * r.q.site, 1)) < 1e-12);
});

test("suggested parlays prefer recent form on the picked side and a matchup that backs it", () => {
  const cold = row("cold", 0.79, { game: "g1", opp: "MID", recent: { hits: 4, n: 10 } });
  const hot = row("hot", 0.71, { game: "g2", opp: "SOFT", recent: { hits: 9, n: 10 } });
  const underHot = row("uh", 0.72, { game: "g3", opp: "HARD", side: "under", stat: "recs", recent: { hits: 1, n: 10 } });
  assert.ok(T.legScore(hot, sheet) > T.legScore(cold, sheet), "form and a soft defence did not beat a higher chance with poor form");
  assert.equal(T.formOf(underHot).hits, 9, "an under's form counts games over the line");
  assert.equal(T.matchupOf(underHot, sheet).supports, true, "a stingy defence does not back an under");
  assert.equal(T.matchupOf(row("x", 0.75, { opp: "HARD" }), sheet).supports, false, "a stingy defence backs an over");
});

test("suggested parlays: fewer slips when there are not enough legs, none when there are fewer than two", () => {
  const three = [row("a", 0.75, { game: "1" }), row("b", 0.74, { game: "2" }), row("c", 0.73, { game: "3" })];
  assert.deepEqual(T.suggestSlips(three, sheet).map((s) => s.legs.length), [3]);
  assert.deepEqual(T.suggestSlips([row("a", 0.75)], sheet), []);
  const sameGame = [row("a", 0.75, { game: "1" }), row("b", 0.74, { game: "1" })];
  assert.deepEqual(T.suggestSlips(sameGame, sheet), [], "two legs from one game made a slip");
});

/* Oracle: detailOf writes reasoning for the picked side, omits a 5-of-10
 * split that does not support the side, surfaces a contrary opponent allowance
 * as counterpoint, and marks games10 hits for the picked side. */
test("detailOf: under pick argues the under, flags contrary defence as counterpoint, and marks under games as hits", () => {
  /* newest-first recent rows: [YYMMDD, opp, recYds, recs, rushYds, passYds, tds] */
  const recentRows = [
    ["261220", "CLE", 0, 0, 0, 133, 0],
    ["261214", "SEA", 0, 0, 0, 166, 0],
    ["261207", "SF",  0, 0, 0, 238, 0],
    ["261130", "IND", 0, 0, 0, 268, 0],
    ["261123", "JAX", 0, 0, 0, 173, 0],
    ["261116", "WSH", 0, 0, 0, 293, 0],
    ["261109", "PHI", 0, 0, 0, 127, 0],
    ["261102", "HOU", 0, 0, 0, 252, 0],
    ["261026", "NO",  0, 0, 0, 243, 0],
    ["261019", "WSH", 0, 0, 0, 0,   0],
  ];
  const r = row("4433970", 0.706, {
    name: "J.J. McCarthy", team: "NYG", opp: "DET", pos: "QB", stat: "passyds",
    side: "under", line: 224.5, fair: 0.498, exp: 181, games: 20, passYds: 3520, passAtt: 488, recentRows,
  });
  const d = T.detailOf(r, { teamFactors: { DET: { allow: { passyds: 1.08 } } } });
  assert.equal(d.side, "under");
  assert.equal(d.heading, "Why the under");
  assert.equal(d.projText, "181 yds");
  assert.ok(Math.abs(d.shownChance - (0.498 + 0.19 * (0.706 - 0.498))) < 1e-12);
  assert.ok(d.reasons.some((s) => /181 passing yards, 43.5 below the 224.5 line/.test(s)), "missing projection-below-line reason");
  assert.ok(d.reasons.some((s) => /Averages 176 yards a game on 24.4 attempts over 20 games/.test(s)), "missing average reason");
  assert.ok(d.reasons.some((s) => /Last two games: 166 and 133 passing yards/.test(s)), "missing last-two-games reason");
  assert.ok(!d.reasons.some((s) => /5 of his last 10/.test(s)), "5 of 10 should not be listed as supporting the under");
  assert.match(d.counterpoint || "", /DET gives up 8% more passing yards than average/);
  assert.equal(d.games10.length, 10);
  assert.equal(d.games10[0].opp, "WSH");
  assert.equal(d.games10[9].opp, "CLE");
  assert.equal(d.games10[9].hit, true);
  assert.equal(d.games10[4].hit, false); // 293 vs WSH is over 224.5
});

test("detailOf: over pick argues the over and includes strong recent form", () => {
  const recentRows = Array.from({ length: 10 }, (_, i) => ["2612" + String(10 + i), "OPP", 30, i < 8 ? 3 : 1, 0, 0, 0]);
  const r = row("4879194", 0.728, {
    name: "Josh Cameron", team: "JAX", opp: "DAL", pos: "WR", stat: "recs",
    side: "over", line: 1.5, fair: 0.506, exp: 3.1, games: 12, recs: 30, targets: 48, recentRows,
  });
  const d = T.detailOf(r, { teamFactors: { DAL: { allow: { recs: 1.07 } } } });
  assert.equal(d.heading, "Why the over");
  assert.ok(d.reasons.some((s) => /above the 1.5 line/.test(s)));
  assert.ok(d.reasons.some((s) => /Cleared 1.5 in 8 of his last 10 games/.test(s)));
  assert.ok(d.reasons.some((s) => /DAL gives up 7% more receptions than average/.test(s)));
  assert.equal(d.counterpoint, null);
});
