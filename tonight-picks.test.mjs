/* tonight-picks.test.mjs — the home page's "most likely to hit" order, its
 * search and filters, one card a player, and the suggested parlays.
 *
 * Oracle: the owner's ask (sort by what is most likely to hit, suggest a few
 * parlays from legs in the 70–80% range) and the rules written in
 * tonight-picks.js. The band order itself comes from the NFL prop record:
 * 70–80% picks hit 66.7% of 108, 60–70% hit 53.1% of 339, 80%+ hit 51.5% of 33.
 */
import test from "node:test";
import assert from "node:assert/strict";
import T from "./tonight-picks.js";

const row = (id, site, extra = {}) => ({
  league: "NFL", tier: "pick", stat: extra.stat || "recyds",
  p: { id, name: extra.name || "Player " + id, team: extra.team || "AAA", opp: extra.opp || "BBB", pos: extra.pos || "WR" },
  game: { id: extra.game || "g" + id, date: "2026-12-20T18:00Z" },
  q: { site, gap: extra.gap == null ? 12 : extra.gap, side: extra.side || "over", line: extra.line == null ? 10.5 : extra.line, recent: extra.recent === undefined ? { hits: 8, n: 10 } : extra.recent },
});

test("most likely to hit: 70–80% first, then 60–70%, then 80%+, then the rest; biggest gap keeps gap order", () => {
  const rows = [row("a", 0.85), row("b", 0.65), row("c", 0.75), row("d", 0.30), row("e", 0.50), row("f", 0.72)];
  assert.deepEqual(T.sortRows(rows, "hit").map((r) => r.p.id), ["c", "f", "b", "a", "e", "d"]);
  const g = [row("a", 0.6, { gap: 11 }), row("b", 0.6, { gap: 30 }), row("c", 0.6, { gap: 20 })];
  assert.deepEqual(T.sortRows(g, "gap").map((r) => r.p.id), ["b", "c", "a"]);
  assert.deepEqual(rows.map((r) => r.p.id), ["a", "b", "c", "d", "e", "f"], "sortRows changed its input");
});

test("band edges: 70% is in the top band, 80% is in the 80%+ band", () => {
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

test("one card a player: his props are grouped, and the lead is the one first in the sort", () => {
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
  rows.push(row("p0", 0.79, { stat: "recs", game: "game0", opp: "SOFT" }));          // same player again
  rows.push(row("td", 0.75, { stat: "td", game: "gtd" }));                           // touchdown
  rows.push(row("hi", 0.85, { game: "ghi" }));                                       // 80%+
  rows.push(row("lo", 0.65, { game: "glo" }));                                       // under 70%
  rows.push(row("test", 0.75, { game: "gtest" })); rows[rows.length - 1].tier = "test";
  rows.push(Object.assign(row("nba", 0.75, { game: "gnba" }), { league: "NBA" }));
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

/* Review fix (2026-12-18). Oracle: the NBA prop record (nba-props-record,
 * gap 10+), where 80%+ picks hit 10 of 17, 70–80% 111 of 205 and 60–70%
 * 646 of 1,151: no drop above 80%, so the NFL band order is not the NBA's. */
test("most likely to hit: the NFL band order is not applied to NBA rows, which go by chance", () => {
  const nba = (id, site) => Object.assign(row(id, site), { league: "NBA" });
  assert.deepEqual(T.sortRows([nba("m", 0.65), nba("h", 0.85), nba("t", 0.75)], "hit").map((r) => r.p.id), ["h", "t", "m"]);
});

