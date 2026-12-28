/*
 * BetHouse — props.test.mjs
 * A book's prop lines beside the site's numbers: the arithmetic and the
 * joins. Oracles are a book's own settlement and the textbook de-vig
 * (each side's implied chance over the two sides' sum); the feed's shape
 * is The Odds API v4's, as documented.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import P from "./props.js";
import nfl from "./nfl.js";

const close = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol, `expected ${a} ≈ ${b}`);

test("decimal: American odds as a decimal price; nothing usable is null", () => {
  close(P.decimal(-110), 1 + 100 / 110);
  close(P.decimal(150), 2.5);
  close(P.decimal(100), 2);
  close(P.decimal("-200"), 1.5);
  for (const bad of [null, undefined, "", 0, NaN, "abc", 50, -99]) assert.equal(P.decimal(bad), null, String(bad));
});

test("noVig: each side's implied chance over the two sides' sum; a missing price is no answer", () => {
  const even = P.noVig(-110, -110);
  close(even.over, 0.5); close(even.under, 0.5);
  close(even.hold, 2 * (110 / 210) - 1);
  const skew = P.noVig(-150, 120);
  close(skew.over + skew.under, 1);
  close(skew.over, (150 / 250) / (150 / 250 + 100 / 220));
  assert.equal(P.noVig(-110, null), null);
  assert.equal(P.noVig(undefined, 120), null);
});

test("normName: two feeds' spellings of one man agree", () => {
  assert.equal(P.normName("Marvin Harrison Jr."), P.normName("marvin harrison"));
  assert.equal(P.normName("A.J. Brown"), "aj brown");
  assert.equal(P.normName("Ja'Marr Chase"), "jamarr chase");
  assert.equal(P.normName("Amon-Ra St. Brown"), "amon ra st brown");
  assert.equal(P.normName("Kenneth Walker III"), "kenneth walker");
  assert.equal(P.normName(null), "");
});

/* The Odds API v4 event-odds shape. */
const outcome = (name, description, price, point, extra) => Object.assign({ name, description, price }, point == null ? {} : { point }, extra || {});
const EVENTS = [{
  id: "ev1", sport_key: "americanfootball_nfl", commence_time: "2026-11-29T21:25:00Z", home_team: "Arizona Cardinals", away_team: "Washington Commanders",
  bookmakers: [
    { key: "draftkings", title: "DraftKings", last_update: "2026-11-25T12:00:00Z", markets: [
      { key: "player_reception_yds", last_update: "2026-11-25T12:00:00Z", outcomes: [
        outcome("Over", "Trey McBride", -115, 68.5, { player_id: "espn:4361307" }), outcome("Under", "Trey McBride", -105, 68.5, { player_id: "espn:4361307" }),
        outcome("Over", "Marvin Harrison Jr.", -110, 55.5), outcome("Under", "Marvin Harrison Jr.", -110, 55.5),
        outcome("Over", "Nobody Known", -110, 20.5), outcome("Under", "Nobody Known", -110, 20.5),
        outcome("Over", "Half Priced", -110, 30.5),
        outcome("Over", "No Price", null, 30.5), outcome("Under", "No Price", 0, 30.5)] },
      { key: "player_anytime_td", outcomes: [outcome("Yes", "Trey McBride", 140), outcome("Yes", "Both Sides", 200), outcome("No", "Both Sides", -260), outcome("No", "Only No", -300)] },
      { key: "player_pass_tds", outcomes: [outcome("Over", "Jayden Daniels", -110, 1.5), outcome("Under", "Jayden Daniels", -110, 1.5)] }] },
    { key: "fanduel", title: "FanDuel", markets: [
      { key: "player_reception_yds", outcomes: [
        /* An alternate-style ladder under the main key: the main line is the one priced nearest even. */
        outcome("Over", "Trey McBride", -300, 49.5), outcome("Under", "Trey McBride", 230, 49.5),
        outcome("Over", "Trey McBride", -112, 70.5), outcome("Under", "Trey McBride", -108, 70.5)] }] },
    { key: "betmgm", title: "BetMGM", markets: [{ key: "player_reception_yds", outcomes: [outcome("Over", "Trey McBride", -110, 66.5), outcome("Under", "Trey McBride", -110, 66.5)] }] },
  ],
}];

/* PropLine's live shape (prop-line.com/odds-api/nfl, read 2026-11-24): several markets under one key, each with a line_type; a yes-only list with the player in `name`; milestone rungs. */
const PROPLINE = [{
  id: "87239", sport_key: "football_nfl", home_team: "Kansas City Chiefs", away_team: "Arizona Cardinals", commence_time: "2026-11-22T18:00:00Z",
  bookmakers: [{ key: "fanduel", title: "FanDuel", last_update: "2026-11-22T17:17:03.987230Z", markets: [
    { key: "player_anytime_td", line_type: "main", last_update: "2026-11-22T17:17:03Z", outcomes: [
      { name: "Andrew Armstrong", description: "Andrew Armstrong", price: 2000, point: null, player_id: "espn:5093923", side: null },
      { name: "Trey McBride", description: "Trey McBride", price: 150, point: null, player_id: null }] },
    { key: "player_reception_yds", description: "Cyrus Allen Receiving Yards", line_type: "milestone", outcomes: [
      { name: "100+ Receiving Yards", description: "Cyrus Allen", price: 1900, point: null, player_id: "espn:4912218" }] },
    { key: "player_reception_yds", description: "Cyrus Allen Receiving Yards", line_type: "alternate", outcomes: [
      { name: "Over", description: "Cyrus Allen", price: -110, point: 9.5, player_id: "espn:4912218" }, { name: "Under", description: "Cyrus Allen", price: -110, point: 9.5 }] },
    { key: "player_reception_yds", description: "Cyrus Allen Receiving Yards", line_type: "main", last_update: "2026-11-22T17:10:00Z", outcomes: [
      { name: "Over", description: "Cyrus Allen", price: -120, point: 24.5, player_id: "espn:4912218" }, { name: "Under", description: "Cyrus Allen", price: -102, point: 24.5, player_id: "espn:4912218" }] },
    { key: "player_reception_yds", description: "Trey McBride Receiving Yards", line_type: "main", outcomes: [
      { name: "Over", description: "Trey McBride", price: -114, point: 61.5 }, { name: "Under", description: "Trey McBride", price: -110, point: 61.5 },
      { name: "60+ Receiving Yards", description: "Trey McBride", price: -130, point: null }] }] }],
}];

test("parseEvents: PropLine's three outcome shapes; only a book's main line, gathered across its markets of one key", () => {
  const offers = P.parseEvents(PROPLINE);
  const of = (stat, player) => offers.filter((o) => o.stat === stat && o.player === player);
  /* Shape 3: the player is the name and the bet is Yes. */
  assert.deepEqual(of("td", "Andrew Armstrong").map((o) => [o.line, o.over, o.under, o.espnId]), [[0.5, 2000, null, "5093923"]]);
  assert.equal(of("td", "Trey McBride")[0].espnId, null, "the feed's null id is not a guess");
  /* One offer a player: the main market's line, never the alternate's or a milestone's. */
  assert.deepEqual(of("recyds", "Cyrus Allen").map((o) => [o.line, o.over, o.under, o.espnId, o.at]), [[24.5, -120, -102, "4912218", "2026-11-22T17:10:00Z"]]);
  assert.deepEqual(of("recyds", "Trey McBride").map((o) => [o.line, o.over, o.under]), [[61.5, -114, -110]], "a milestone rung inside a main market is not a line");
  assert.equal(offers.length, 4);
  /* Two men of one name told apart by the feed's id, whoever issued it (the NBA's are not ESPN's). */
  const twins = [{ id: "1", home_team: "A", away_team: "B", commence_time: "2026-11-25T00:00:00Z", bookmakers: [{ key: "draftkings", markets: [{ key: "player_reception_yds", line_type: "main", outcomes: [
    { name: "Over", description: "Jalen Williams", price: -110, point: 20.5, player_id: "nba:1" }, { name: "Under", description: "Jalen Williams", price: -110, point: 20.5, player_id: "nba:1" },
    { name: "Over", description: "Jalen Williams", price: -110, point: 8.5, player_id: "nba:2" }, { name: "Under", description: "Jalen Williams", price: -110, point: 8.5, player_id: "nba:2" }] }] }] }];
  assert.deepEqual(P.parseEvents(twins).map((o) => o.line).sort((a, b) => a - b), [8.5, 20.5]);
  /* The feed's timestamp is a timestamp or it is nothing. */
  const bad = JSON.parse(JSON.stringify(PROPLINE)); bad[0].bookmakers[0].last_update = "<img src=x>"; bad[0].bookmakers[0].markets.forEach((m) => { m.last_update = "<img src=x>"; });
  assert.ok(P.parseEvents(bad).every((o) => o.at === null));
});

test("parseEvents: one offer a player, market and book, over and under of the main line together; only the books and markets asked for", () => {
  const offers = P.parseEvents(EVENTS);
  const of = (book, stat, player) => offers.find((o) => o.book === book && o.stat === stat && o.player === player);
  const mc = of("draftkings", "recyds", "Trey McBride");
  assert.deepEqual({ line: mc.line, over: mc.over, under: mc.under, espnId: mc.espnId, eventId: mc.eventId, home: mc.home, away: mc.away },
    { line: 68.5, over: -115, under: -105, espnId: "4361307", eventId: "ev1", home: "Arizona Cardinals", away: "Washington Commanders" });
  assert.equal(of("draftkings", "recyds", "Marvin Harrison Jr.").espnId, null, "an offer with no id still parses");
  assert.equal(of("fanduel", "recyds", "Trey McBride").line, 70.5, "the main line is the one priced nearest even, not the first listed");
  assert.equal(offers.some((o) => o.book === "betmgm"), false, "a book nobody asked for");
  assert.equal(offers.some((o) => o.stat === undefined || o.player === "Jayden Daniels"), false, "a market the board has no prop for");
  /* A yardage line with one price has no main line to choose and no cut to take out: not an offer. */
  assert.equal(of("draftkings", "recyds", "Half Priced"), undefined);
  assert.equal(of("draftkings", "recyds", "No Price"), undefined);
  /* Touchdowns: Yes is the over at 0.5; a No alone is not an offer. */
  const td = of("draftkings", "td", "Trey McBride");
  assert.deepEqual({ line: td.line, over: td.over, under: td.under }, { line: 0.5, over: 140, under: null });
  assert.deepEqual({ over: of("draftkings", "td", "Both Sides").over, under: of("draftkings", "td", "Both Sides").under }, { over: 200, under: -260 });
  assert.equal(of("draftkings", "td", "Only No"), undefined);
  assert.deepEqual(P.parseEvents(null), []); assert.deepEqual(P.parseEvents([{ id: "x" }]), []);
  assert.equal(P.parseEvents(EVENTS, { books: ["betmgm"] }).length, 1);
});

/* A board with a levelled pool whose ratios are known, so every chance can be worked by hand. */
const RATIOS = [0.2, 0.4, 0.6, 0.8, 1.0, 1.0, 1.2, 1.4, 1.6, 1.8];
const fakeModel = {
  STATS: { recyds: { label: "Receiving yards" } },
  DEFAULTS: {},
  allowOf: () => 1,
  poolSize: (p) => (p ? p.length : 0),
  statEligible: (stat, p) => (p.exp ? { exp: p.exp } : null),
  empiricalOver: (exp, line, pool) => (pool ? pool.filter((r) => exp * r > line).length / pool.length : null),
  scoreAnytimeTD: (p) => (p.td != null ? { prob: p.td } : null),
  recentValues: (stat, recent) => recent.map((r) => r[2]),
  recentTdHits: (recent) => recent.filter((r) => r[6] >= 1).length,
};
const BOARD = {
  games: [
    { id: "g1", date: "2026-11-29T21:25Z", name: "Washington Commanders at Arizona Cardinals", home: "ARI", away: "WSH" },
    { id: "g2", date: "2026-11-29T18:00Z", name: "Green Bay Packers at Los Angeles Rams", home: "LAR", away: "GB" },
  ],
  players: [
    { id: "4361307", name: "Trey McBride", team: "ARI", opp: "WSH", exp: 70, td: 0.4, recent: [[0, 0, 80, 0, 0, 0, 1], [0, 0, 60, 0, 0, 0, 0], [0, 0, 70, 0, 0, 0, 0]] },
    { id: "77", name: "Marvin Harrison Jr.", team: "ARI", opp: "WSH", exp: 50 },
    { id: "88", name: "Marvin Harrison", team: "GB", opp: "LAR", exp: 10 },
    { id: "99", name: "Not Eligible", team: "WSH", opp: "ARI" },
  ],
  pools: { recyds: RATIOS },
};

test("matchOffers: the feed's ESPN id first, then name within the game's two teams; everyone missed is named with the reason", () => {
  const { matched, unmatched } = P.matchOffers(P.parseEvents(EVENTS), BOARD);
  const mc = matched.find((o) => o.player === "Trey McBride" && o.book === "draftkings" && o.stat === "recyds");
  assert.equal(mc.playerId, "4361307"); assert.equal(mc.gameId, "g1"); assert.equal(mc.kickoff, "2026-11-29T21:25Z");
  /* By name: the suffix does not stop it, and the namesake on a team not in this game does not confuse it. */
  assert.equal(matched.find((o) => o.player === "Marvin Harrison Jr.").playerId, "77");
  assert.ok(unmatched.some((u) => u.player === "Nobody Known" && u.why === "no player"));
  /* An id that points at a player in another game is not trusted over the game. */
  const wrongId = P.matchOffers([{ ...mc, espnId: "88", player: "Trey McBride" }], BOARD).matched[0];
  assert.equal(wrongId.playerId, "4361307");
  /* A neutral site: the feed and the board can disagree about who is home. */
  assert.equal(P.matchOffers([{ ...mc, home: "Washington Commanders", away: "Arizona Cardinals" }], BOARD).matched[0].gameId, "g1");
  /* No game: a team pair the board does not have, or the same pair a week away. */
  assert.equal(P.matchOffers([{ ...mc, home: "Dallas Cowboys" }], BOARD).unmatched[0].why, "no game");
  assert.equal(P.matchOffers([{ ...mc, commence: "2026-12-06T21:25:00Z" }], BOARD).unmatched[0].why, "no game");
  /* The override file names a player the feed spells its own way. */
  const odd = P.matchOffers([{ ...mc, espnId: null, player: "T. McBride" }], BOARD, { [P.normName("T. McBride")]: "4361307" });
  assert.equal(odd.matched[0].playerId, "4361307");
  /* Two men of one name in one game is not a guess. */
  const twins = { ...BOARD, players: BOARD.players.concat([{ id: "78", name: "Marvin Harrison", team: "WSH" }]) };
  assert.match(P.matchOffers([{ ...mc, espnId: null, player: "Marvin Harrison" }], twins).unmatched[0].why, /two players/);
});

test("siteChance: the model's distribution read at the book's line, with the push a whole-number line can land on", () => {
  const mc = BOARD.players[0];
  /* exp 70: values 14, 28, 42, 56, 70, 70, 84, 98, 112, 126. Over 68.5 is six of ten. */
  const half = P.siteChance(fakeModel, BOARD, mc, "recyds", 68.5);
  close(half.over, 0.6); close(half.under, 0.4); close(half.push, 0);
  /* At 70 exactly two land on the line: over four, push two, under four. */
  const whole = P.siteChance(fakeModel, BOARD, mc, "recyds", 70);
  close(whole.over, 0.4); close(whole.push, 0.2); close(whole.under, 0.4);
  const td = P.siteChance(fakeModel, BOARD, mc, "td", 0.5);
  close(td.over, 0.4); close(td.under, 0.6);
  assert.equal(P.siteChance(fakeModel, BOARD, BOARD.players[3], "recyds", 30.5), null, "a player the board would not show has no chance to compare");
  assert.equal(P.siteChance(fakeModel, BOARD, mc, "recyds", null), null);
  assert.equal(P.siteChance(fakeModel, BOARD, mc, "nope", 1.5), null);
  /* A player the board hides because he is ruled out has no chance to compare (nfl.js availability). */
  const avail = { ...fakeModel, availability: (s) => (/out|doubtful/i.test(String(s || "")) ? "out" : "ok") };
  assert.equal(P.siteChance(avail, BOARD, { ...mc, status: "Doubtful" }, "recyds", 68.5), null);
  assert.equal(P.siteChance(avail, BOARD, { ...mc, status: "Out" }, "td", 0.5), null);
  assert.ok(P.siteChance(avail, BOARD, { ...mc, status: "Questionable" }, "recyds", 68.5));
});

test("siteChance: at a whole-number line the model's own rule decides, N+ is the over of N - 0.5", () => {
  /* Oracle: nfl.js LADDERS. The pool's values are continuous, so "4 or more" is everything over 3.5 and "5 or more" everything over 4.5; the push is the band between. Reading the over at 4 itself counted half that band as a win (review, 2026-11-24). */
  const cont = { ...fakeModel, empiricalOver: (exp, line) => Math.max(0, Math.min(1, (10 - line) / 10)) };
  const c = P.siteChance(cont, BOARD, BOARD.players[0], "recyds", 4);
  close(c.over, 0.55); close(c.push, 0.1); close(c.under, 0.35);
});

test("quote: line, prices, no-vig, the site's chance at that line, the gap and the return, for the side the gap favours", () => {
  const mc = BOARD.players[0];
  const q = P.quote(fakeModel, BOARD, mc, { stat: "recyds", book: "draftkings", line: 68.5, over: -110, under: -110 });
  assert.equal(q.side, "over"); close(q.site, 0.6); close(q.fair, 0.5); close(q.gap, 10);
  /* 0.6 x (100/110) - 0.4 */
  close(q.ev, 0.6 * (100 / 110) - 0.4);
  assert.equal(q.log, true); assert.equal(q.oneSided, false); assert.equal(q.price, -110);
  assert.deepEqual(q.recent, { hits: 2, n: 3 }, "recent games over the book's line, with n");
  /* The other side when the model is under the market. */
  const u = P.quote(fakeModel, BOARD, mc, { stat: "recyds", book: "fanduel", line: 90.5, over: -110, under: -110 });
  assert.equal(u.side, "under"); close(u.site, 0.7); close(u.gap, 20);
  /* Inside the noise: shown, not logged. */
  const small = P.quote(fakeModel, BOARD, mc, { stat: "recyds", book: "fanduel", line: 68.5, over: -150, under: 120 });
  assert.ok(small.gap < P.MIN_GAP && small.gap >= 0, String(small.gap)); assert.equal(small.log, false);
  /* A push returns the stake: at 70, over wins 0.4, pushes 0.2, loses 0.4. */
  const w = P.quote(fakeModel, BOARD, mc, { stat: "recyds", book: "draftkings", line: 70, over: 100, under: -120 });
  const over = w.sides.find((s) => s.side === "over");
  close(over.ev, 0.4 * 1 - 0.4); close(w.push, 0.2);
  /* The book's two chances sum to one because a push is refunded, so the site's is compared given no push: 0.4 of the 0.8 that settles. */
  close(over.site, 0.5); close(over.gap, 100 * (0.5 - P.noVig(100, -120).over));
  /* A touchdown with only a Yes price: compared with the raw implied chance, and said to be. */
  const td = P.quote(fakeModel, BOARD, mc, { stat: "td", book: "draftkings", line: 0.5, over: 200, under: null });
  /* Oracle: the request (2026-11-24). A Yes price with no No still holds the book's cut, so it is priced against an estimated one: the raw implied chance over one plus the cut. */
  assert.equal(td.oneSided, true); close(td.cut, P.ONE_SIDED_CUT); close(td.fair, 1 / 3 / (1 + P.ONE_SIDED_CUT)); close(td.gap, 100 * (0.4 - 1 / 3 / (1 + P.ONE_SIDED_CUT))); assert.equal(td.sides.length, 1);
  /* A cut measured off the same book's two-sided touchdown prices replaces the assumed one. */
  close(P.quote(fakeModel, BOARD, mc, { stat: "td", book: "draftkings", line: 0.5, over: 200, under: null, cut: 0.2 }).fair, 1 / 3 / 1.2);
  assert.equal(P.quote(fakeModel, BOARD, mc, { stat: "recyds", book: "draftkings", line: 68.5, over: -110, under: -110 }).cut, null, "a two-sided market has its cut taken out, not estimated");
  assert.deepEqual(td.recent, { hits: 1, n: 3 });
  assert.equal(P.quote(fakeModel, BOARD, BOARD.players[3], { stat: "recyds", book: "draftkings", line: 30.5, over: -110, under: -110 }), null);
  assert.equal(P.quote(fakeModel, BOARD, mc, null), null);
});

test("quote: a market whose live record is off by more than the gap carries that bias, and the others carry none", () => {
  assert.ok(P.BIASED.rushyds > P.MIN_GAP && P.BIASED.passyds < -P.MIN_GAP, "characterization: the two markets record.html showed off on 2026-11-24");
  const q = P.quote(fakeModel, BOARD, BOARD.players[0], { stat: "recyds", book: "draftkings", line: 68.5, over: -110, under: -110 });
  assert.equal(q.bias, null);
});

test("the real model prices a real line: the site's chance falls as the book's line rises", async () => {
  const fs = await import("node:fs");
  const w = {}; new Function("window", fs.readFileSync(new URL("./nfl-data.js", import.meta.url), "utf8"))(w);
  const D = w.BetHouseNFLData;
  const p = D.players.find((x) => nfl.statEligible("recyds", x, null, P.contextFor(nfl, D, x, "recyds")));
  const exp = nfl.statEligible("recyds", p, null, P.contextFor(nfl, D, p, "recyds")).exp;
  const lo = P.siteChance(nfl, D, p, "recyds", Math.floor(exp * 0.6) + 0.5), hi = P.siteChance(nfl, D, p, "recyds", Math.floor(exp * 1.4) + 0.5);
  assert.ok(lo.over > hi.over, `${lo.over} > ${hi.over}`);
  close(lo.over + lo.under + lo.push, 1);
  const td = P.siteChance(nfl, D, D.players.find((x) => x.tds > 2), "td", 0.5);
  assert.ok(td.over > 0 && td.over < 1);
  /* A whole-number line on the real model: the three outcomes sum to one and the push is a real share. */
  const q = D.players.find((x) => nfl.statEligible("recs", x, null, P.contextFor(nfl, D, x, "recs")));
  const e = nfl.statEligible("recs", q, null, P.contextFor(nfl, D, q, "recs")).exp, L = Math.max(1, Math.round(e));
  const whole = P.siteChance(nfl, D, q, "recs", L);
  assert.ok(whole.push > 0, "no push at a whole-number line");
  close(whole.over + whole.push + whole.under, 1);
  close(whole.over, nfl.empiricalOver(e, L + 0.5, D.pools.recs));
});

test("closeMove: the closing no-vig chance against the pick's at the same line, points toward the pick when the line moved", () => {
  const pick = { side: "over", line: 68.5, fair: 0.5 };
  /* Same line, the over shortened to -130 / +110: the market came to the pick. */
  const same = P.closeMove(pick, { line: 68.5, over: -130, under: 110 });
  assert.equal(same.pts, 0); assert.ok(same.prob > 0); close(same.prob, Math.round(1000 * (P.noVig(-130, 110).over - 0.5)) / 10);
  /* An over gains when the line goes up; an under when it goes down. */
  assert.deepEqual(P.closeMove(pick, { line: 71.5, over: -110, under: -110 }), { prob: null, pts: 3 });
  assert.deepEqual(P.closeMove(pick, { line: 66.5, over: -110, under: -110 }), { prob: null, pts: -2 });
  assert.deepEqual(P.closeMove({ side: "under", line: 68.5, fair: 0.5 }, { line: 66.5, over: -110, under: -110 }), { prob: null, pts: 2 });
  assert.ok(P.closeMove({ side: "under", line: 68.5, fair: 0.5 }, { line: 68.5, over: -130, under: 110 }).prob < 0);
  /* A one-sided pick's chance still holds the book's cut, so its close is read the same way: the same side's raw implied chance. */
  const yes = { side: "over", line: 0.5, fair: 1 / 3, oneSided: true };
  close(P.closeMove(yes, { line: 0.5, over: 150, under: -200 }).prob, Math.round(1000 * (1 / 2.5 - 1 / 3)) / 10);
  close(P.closeMove(yes, { line: 0.5, over: 150, under: null }).prob, Math.round(1000 * (1 / 2.5 - 1 / 3)) / 10);
  /* With the pick's estimated cut on file, the close is read through the same cut. */
  close(P.closeMove({ ...yes, fair: 1 / 3 / 1.1, cut: 0.1 }, { line: 0.5, over: 150, under: null }).prob, Math.round(1000 * (1 / 2.5 / 1.1 - 1 / 3 / 1.1)) / 10);
  /* A close with one price says the line held and nothing about the chance. */
  assert.deepEqual(P.closeMove(pick, { line: 68.5, over: -130, under: null }), { prob: null, pts: 0 });
  assert.equal(P.closeMove(pick, null), null); assert.equal(P.closeMove(pick, { line: null }), null);
});

test("grade: settled as a book would, at the pick's line and price; a push on the number, a void with no box-score line", () => {
  assert.deepEqual(P.grade({ side: "over", line: 68.5, price: -110 }, 70), { outcome: "win", units: 0.9091 });
  assert.deepEqual(P.grade({ side: "over", line: 68.5, price: -110 }, 60), { outcome: "loss", units: -1 });
  assert.deepEqual(P.grade({ side: "under", line: 68.5, price: 120 }, 60), { outcome: "win", units: 1.2 });
  assert.deepEqual(P.grade({ side: "under", line: 68.5, price: 120 }, 90), { outcome: "loss", units: -1 });
  assert.deepEqual(P.grade({ side: "over", line: 5, price: -110 }, 5), { outcome: "push", units: 0 });
  assert.deepEqual(P.grade({ side: "over", line: 0.5, price: 140 }, 1), { outcome: "win", units: 1.4 }, "a touchdown is over a half");
  assert.deepEqual(P.grade({ side: "over", line: 0.5, price: 140 }, 0), { outcome: "loss", units: -1 });
  assert.deepEqual(P.grade({ side: "over", line: 68.5, price: -110 }, null), { outcome: "void", units: 0 });
  assert.equal(P.grade(null, 3), null);
});

test("summarise: n, win rate, return with its interval and what the close did; a void is in none of it, a push in n and not the win rate", () => {
  const picks = [
    { outcome: "win", units: 1, clvPts: 0, clvProb: 2 }, { outcome: "win", units: 1, clvPts: 1.5, clvProb: null },
    { outcome: "loss", units: -1, clvPts: -1, clvProb: null }, { outcome: "push", units: 0, clvPts: 0, clvProb: -1 },
    { outcome: "void", units: 0, clvPts: 3 }, { outcome: "loss", units: -1 }, null, {},
  ];
  const s = P.summarise(picks);
  assert.equal(s.n, 5); assert.equal(s.won, 2); assert.equal(s.pushes, 1); assert.equal(s.rate, 50);
  assert.equal(s.roi, 0);
  assert.ok(s.roiLo < 0 && s.roiHi > 0);
  assert.equal(s.closed, 4); assert.equal(s.movedToward, 50); assert.equal(s.lineMoved, 2); assert.equal(s.clvProb, 0.5);
  /* A close that held its line and offered no chance to compare is not a close that moved away. */
  const blind = P.summarise([{ outcome: "win", units: 1, clvPts: 0, clvProb: null }, { outcome: "win", units: 1, clvPts: 2, clvProb: null }]);
  assert.equal(blind.closed, 1); assert.equal(blind.movedToward, 100);
  /* The median minutes between the close and the start, over the picks that have one. */
  assert.equal(P.summarise([{ outcome: "win", units: 1, clvPts: 1, closeLead: 30 }, { outcome: "loss", units: -1, clvPts: -1, closeLead: 50 }, { outcome: "loss", units: -1, clvPts: 1, closeLead: 240 }, { outcome: "win", units: 1 }]).closeLead, 50);
  assert.equal(s.closeLead, null);
  /* Only a close read near the start is the closing line: the same figures again over those alone (NEAR_CLOSE minutes). */
  const near = P.summarise([
    { outcome: "win", units: 1, clvPts: 1, closeLead: 20 }, { outcome: "loss", units: -1, clvPts: 0, clvProb: -2, closeLead: 30 },
    { outcome: "loss", units: -1, clvPts: 3, closeLead: 31 }, { outcome: "win", units: 1, clvPts: 2, closeLead: 400 }, { outcome: "win", units: 1, clvPts: 1 }]);
  assert.equal(P.NEAR_CLOSE, 30);
  assert.equal(near.closed, 5); assert.equal(near.movedToward, 80);
  assert.equal(near.nearClosed, 2); assert.equal(near.nearToward, 50); assert.equal(near.nearClvProb, -2);
  assert.equal(P.summarise([{ outcome: "win", units: 1, clvPts: 1, closeLead: 90 }]).nearClosed, 0);
  assert.equal(P.priceSide({ fair: 0.371 }), "underdog"); assert.equal(P.priceSide({ fair: 0.5 }), "favourite"); assert.equal(P.priceSide({ fair: 0.61 }), "favourite"); assert.equal(P.priceSide({}), null);
  assert.equal(P.summarise([]), null); assert.equal(P.summarise([{ outcome: "void" }]), null);
});

/* ------------------------------------------------------------------ *
 * The fetcher's payload and the pick record
 * ------------------------------------------------------------------ */
import { buildPayload, underFloor, fetchPropLine, fetchOddsApi, PROPLINE as PL_BASE, ODDS_API } from "./fetch-props.mjs";
import { logPicks, gradeGame, reportOf, valueOf, pickKey, weekFile, serialise, boxComplete } from "./track-props.mjs";

const NOW = Date.parse("2026-11-25T12:00:00Z");

test("buildPayload: today's offers by player, prop and book for games not yet started; a live or started game's prices never reach the page", () => {
  const { payload, unmatched } = buildPayload({ events: EVENTS, D: { ...BOARD, season: 2026, week: 12 }, source: "propline", fetched: "2026-11-25T12:00:00Z", remaining: 987, now: NOW });
  assert.deepEqual(payload.offers["4361307"].recyds.draftkings, { line: 68.5, over: -115, under: -105, at: "2026-11-25T12:00:00Z", g: "g1" });
  assert.equal(payload.offers["4361307"].recyds.fanduel.line, 70.5);
  assert.equal(payload.offers["4361307"].td.draftkings.over, 140);
  assert.deepEqual([payload.source, payload.season, payload.week, payload.remaining], ["propline", 2026, 12, 987]);
  assert.ok(unmatched.some((u) => u.player === "Nobody Known"));
  assert.equal(JSON.stringify(payload).includes("Nobody Known"), false, "an offer nobody on the board owns is not published");
  const live = buildPayload({ events: [{ ...EVENTS[0], live: true }], D: BOARD, source: "propline", fetched: "x", now: NOW });
  assert.equal(live.payload.count, 0);
  const started = buildPayload({ events: EVENTS, D: BOARD, source: "propline", fetched: "x", now: Date.parse("2026-11-29T22:00:00Z") });
  assert.equal(started.payload.count, 0);
});

test("underFloor: the last run's balance stops the next one, until the provider's own reset", () => {
  const last = { source: "propline", fetched: "2026-11-25T08:00:00Z", remaining: 60 };
  assert.equal(underFloor(last, "propline", NOW), true);
  assert.equal(underFloor({ ...last, remaining: 500 }, "propline", NOW), false);
  assert.equal(underFloor(last, "propline", Date.parse("2026-11-26T00:05:00Z")), false, "PropLine resets at 00:00 UTC");
  assert.equal(underFloor({ source: "the-odds-api", fetched: "2026-11-02T08:00:00Z", remaining: 12 }, "the-odds-api", NOW), true, "The Odds API's credits are monthly");
  assert.equal(underFloor({ source: "the-odds-api", fetched: "2026-10-30T08:00:00Z", remaining: 12 }, "the-odds-api", NOW), false);
  assert.equal(underFloor(null, "propline", NOW), false); assert.equal(underFloor({ ...last, remaining: null }, "propline", NOW), false);
  assert.equal(underFloor(last, "the-odds-api", NOW), false, "another provider's balance is not this one's");
});

/* Oracle: each provider's own docs (read 2026-11-24). The key must never be in a PropLine URL, and an error must never carry it. */
test("fetchPropLine: one request for the slate, the key in a header and never in the URL", async () => {
  const calls = [];
  const fake = async (url, init) => { calls.push({ url, init }); return { ok: true, json: async () => EVENTS, headers: new Map([["x-daily-remaining", "987"]]) }; };
  const got = await fetchPropLine("SECRETKEY", fake);
  assert.equal(calls.length, 1);
  assert.ok(calls[0].url.startsWith(PL_BASE + "/v1/sports/football_nfl/odds?"));
  assert.equal(calls[0].url.includes("SECRETKEY"), false);
  assert.equal(calls[0].init.headers["X-API-Key"], "SECRETKEY");
  assert.equal(calls[0].init.redirect, "error", "a redirect would carry the key header to another host");
  await assert.rejects(fetchPropLine("SECRETKEY", async () => ({ ok: true, status: 200, json: async () => { throw new SyntaxError("Unexpected token '<', \"<html>SECRETKEY\"... is not valid JSON"); }, headers: new Map() })), (e) => !/SECRETKEY/.test(e.message) && /not JSON/.test(e.message));
  for (const m of Object.keys(P.MARKETS)) assert.ok(calls[0].url.includes(m), m);
  assert.ok(calls[0].url.includes("bookmakers=draftkings,fanduel"));
  assert.equal(got.remaining, 987); assert.equal(got.events.length, 1);
  await assert.rejects(fetchPropLine("SECRETKEY", async () => ({ ok: false, status: 401, json: async () => ({ message: "bad key SECRETKEY" }), headers: new Map() })), (e) => !/SECRETKEY/.test(e.message) && /401/.test(e.message));
});

test("fetchOddsApi: a game at a time, three markets, and it stops under the credit floor", async () => {
  const urls = [];
  let left = 45;
  const list = [1, 2, 3].map((i) => ({ id: "e" + i, commence_time: "2026-11-29T18:00:00Z" })).concat([{ id: "old", commence_time: "2026-11-20T18:00:00Z" }]);
  const fake = async (url) => {
    urls.push(url);
    if (/\/events\?/.test(url)) return { ok: true, json: async () => list, headers: new Map([["x-requests-remaining", String(left)]]) };
    left -= 3;
    return { ok: true, json: async () => ({ ...EVENTS[0], id: url.match(/events\/(\w+)\//)[1] }), headers: new Map([["x-requests-remaining", String(left)]]) };
  };
  const got = await fetchOddsApi("K", fake, NOW);
  /* 45 -> 42 -> 39: the third game is not bought, and a game already played never is. */
  assert.deepEqual(got.events.map((e) => e.id), ["e1", "e2"]);
  assert.equal(got.remaining, 39);
  assert.ok(urls[1].startsWith(ODDS_API + "/v4/sports/americanfootball_nfl/events/e1/odds?"));
  assert.ok(/markets=player_reception_yds,player_rush_yds,player_receptions(&|$)/.test(urls[1]) && /regions=us/.test(urls[1]) && /oddsFormat=american/.test(urls[1]));
  assert.equal(urls.some((u) => u.includes("/old/")), false);
});

const PAYLOAD = () => buildPayload({ events: EVENTS, D: { ...BOARD, season: 2026, week: 12 }, source: "propline", fetched: "2026-11-25T12:00:00Z", remaining: 900, now: NOW }).payload;

test("logPicks: the side the gap favours at five points or more, once a player, prop and book, pregame only, with its price", () => {
  const rec = { picks: [] }, payload = PAYLOAD();
  const first = logPicks(rec, payload, BOARD, fakeModel, NOW);
  /* McBride exp 70. DK 68.5 at -115/-105: site over 0.6, a unit expects 0.6 x 0.87 - 0.4 = +0.12. FD 70.5 at -112/-108: site under 0.6, a unit expects 0.6 x 0.93 - 0.4 = +0.16. ONE pick a player and prop, the better-priced book (2026-11-24): FanDuel's under. TD: under five points, not logged. Harrison exp 50 at 55.5: under 0.6 against 0.5, logged. */
  assert.deepEqual(rec.picks.map((p) => [p.name, p.stat, p.book, p.side, p.line, p.price]).sort(), [
    ["Marvin Harrison Jr.", "recyds", "draftkings", "under", 55.5, -110],
    ["Trey McBride", "recyds", "fanduel", "under", 70.5, -108],
  ]);
  assert.equal(first.added, 2);
  const mc = rec.picks.find((p) => p.name === "Trey McBride");
  close(mc.site, 0.6); close(mc.fair, P.noVig(-112, -108).under, 1e-4); close(mc.gap, Math.round(1000 * (0.6 - P.noVig(-112, -108).under)) / 10);
  close(mc.decimal, P.decimal(-108), 1e-4);
  assert.deepEqual([mc.at, mc.source, mc.kickoff, mc.gameId, mc.playerId], ["2026-11-25T12:00:00Z", "propline", "2026-11-29T21:25Z", "g1", "4361307"]);
  assert.deepEqual(mc.close, { line: 70.5, over: -112, under: -108, at: "2026-11-25T12:00:00Z" }, "a pick starts with its own look as the close");
  /* Rule 1: a later run with a moved line refreshes the close at the pick's own book and never the pick, and the other book does not become a second pick. */
  const later = PAYLOAD(); later.fetched = "2026-11-29T20:55:00Z";
  later.offers["4361307"].recyds.fanduel = { line: 71.5, over: -110, under: -110, at: "x", g: "g1" };
  const second = logPicks(rec, later, BOARD, fakeModel, Date.parse("2026-11-29T20:55:00Z"));
  assert.equal(second.added, 0); assert.equal(second.closed, 2); assert.equal(rec.picks.length, 2);
  assert.equal(mc.line, 70.5); assert.equal(mc.price, -108);
  assert.deepEqual(mc.close, { line: 71.5, over: -110, under: -110, at: "2026-11-29T20:55:00Z" });
  /* Rule 3: after kickoff nothing is logged and the close is left alone. */
  const after = PAYLOAD(); after.fetched = "2026-11-29T22:00:00Z"; after.offers["4361307"].recyds.fanduel.line = 99.5;
  assert.deepEqual(logPicks(rec, after, BOARD, fakeModel, Date.parse("2026-11-29T22:00:00Z")), { added: 0, closed: 0, merged: 0 });
  assert.equal(mc.close.line, 71.5);
  assert.deepEqual(logPicks({ picks: [] }, null, BOARD, fakeModel, NOW), { added: 0, closed: 0, merged: 0 });
});

test("logPicks: two books' picks on one player and prop from before the rule are merged to the better-priced one while the game is still to come", () => {
  /* Oracle: the request (2026-11-24): one pick a player prop, so the count matches real bets. The first live run logged both books. */
  const pick = (book, price, extra) => ({ gameId: "g1", playerId: "4361307", name: "Trey McBride", stat: "recyds", side: "over", book, line: 68.5, price, decimal: P.decimal(price), fair: 0.5, site: 0.6, gap: 10, kickoff: "2026-11-29T21:25Z", ...extra });
  const rec = { picks: [pick("draftkings", -115), pick("fanduel", -105), { ...pick("draftkings", -115), gameId: "g0", kickoff: "2026-11-20T18:00Z" }, { ...pick("fanduel", -105), gameId: "g0", kickoff: "2026-11-20T18:00Z" },
    { ...pick("draftkings", -115), playerId: "77", outcome: "win" }, { ...pick("fanduel", -105), playerId: "77", outcome: "loss" }] };
  const r = logPicks(rec, PAYLOAD(), BOARD, fakeModel, NOW);
  assert.equal(r.merged, 1);
  assert.deepEqual(rec.picks.filter((p) => p.gameId === "g1" && p.playerId === "4361307").map((p) => p.book), ["fanduel"], "the better price is the one kept");
  assert.equal(rec.picks.filter((p) => p.gameId === "g0").length, 2, "a game already kicked off is history and is left as it was recorded");
  assert.equal(rec.picks.filter((p) => p.playerId === "77").length, 2, "a settled pick is never removed");
});

test("logPicks: every pick is tagged with the player's role, season against recent, so the record can say where the losses come from", () => {
  const roleOf = (p) => (p.id === "4361307" ? { season: 0.8, recent: 0.5 } : p.id === "77" ? { season: 0.6, recent: 0.62 } : null);
  const rec = { picks: [] };
  logPicks(rec, PAYLOAD(), BOARD, fakeModel, NOW, { roleOf });
  assert.deepEqual(rec.picks.find((p) => p.name === "Trey McBride").role, { season: 0.8, recent: 0.5, moved: true });
  assert.deepEqual(rec.picks.find((p) => p.name === "Marvin Harrison Jr.").role, { season: 0.6, recent: 0.62, moved: false });
  /* A pick logged before the tag existed gets it on the next run before kickoff. */
  const old = { picks: [{ gameId: "g1", playerId: "4361307", stat: "recyds", book: "fanduel", side: "under", line: 70.5, price: -108, kickoff: "2026-11-29T21:25Z" }] };
  logPicks(old, PAYLOAD(), BOARD, fakeModel, NOW, { roleOf });
  assert.equal(old.picks[0].role.moved, true);
  assert.equal(P.roleMoved({ season: 0.4, recent: 0.31 }), false); assert.equal(P.roleMoved({ season: 0.4, recent: 0.29 }), true);
  assert.equal(P.roleMoved({ season: 0.4, recent: 0.54 }), true); assert.equal(P.roleMoved(null), null); assert.equal(P.roleMoved({ season: 0, recent: 0.2 }), null);
  assert.equal(P.gapBucket(5), "5-10"); assert.equal(P.gapBucket(9.9), "5-10"); assert.equal(P.gapBucket(10), "10-20"); assert.equal(P.gapBucket(20), "20+"); assert.equal(P.gapBucket(44.2), "20+");
});

test("the leagues' role: an NFL player's snap share, an NBA player's minutes, the season's against the last few games", () => {
  assert.deepEqual(PROPS_LEAGUES.nfl.roleOf({ usage: { snap: 0.417, n: 20 }, usage3: { snap: 0.123, n: 3 } }), { season: 0.417, recent: 0.123 });
  assert.equal(PROPS_LEAGUES.nfl.roleOf({ usage: { snap: 0.4, n: 20 }, usage3: { snap: 0.1, n: 1 } }), null, "one game is not a role");
  assert.equal(PROPS_LEAGUES.nfl.roleOf({}), null);
  assert.deepEqual(PROPS_LEAGUES.nba.roleOf({ games: 100, min: 2473, w: { min: { pts: 11.1 } } }), { season: 24.73, recent: 11.1 });
  assert.equal(PROPS_LEAGUES.nba.roleOf({ games: 0, min: 0 }), null);
});

test("cutsOf: a book's cut on yes-only prices, measured off its own two-sided ones when it posts enough of them", () => {
  const offers = {};
  for (let i = 0; i < 12; i++) offers["p" + i] = { td: { draftkings: { line: 0.5, over: 200, under: -280, g: "g1" }, fanduel: { line: 0.5, over: 200, under: null, g: "g1" } } };
  const cuts = P.cutsOf({ offers });
  /* Yes at +200 is a raw 33.3%; with No at -280 the two sum to 107.0%, so the no-vig Yes is 31.1% and the cut on it 7.0%. */
  close(cuts.draftkings, (1 / 3 + 280 / 380) - 1, 1e-9);
  assert.equal(cuts.fanduel, undefined, "a book with no two-sided price has no measured cut");
  assert.deepEqual(P.cutsOf({ offers: { p0: offers.p0 } }), {}, "a handful of prices is not a measurement");
  assert.deepEqual(P.cutsOf(null), {});
});

test("logPicks: prices older than the last hour and a half, or older than the board they are compared with, log nothing and close nothing", () => {
  /* Oracle: the review's scenario (2026-11-24). A fetch fails, the board re-projects a player after news, and the old price beside the new projection reads as a gap that is not there. */
  const old = logPicks({ picks: [] }, PAYLOAD(), BOARD, fakeModel, NOW + 91 * 60e3);
  assert.deepEqual(old, { added: 0, closed: 0, stale: "prices" });
  assert.equal(logPicks({ picks: [] }, PAYLOAD(), BOARD, fakeModel, NOW + 89 * 60e3).added, 2);
  const rebuilt = logPicks({ picks: [] }, PAYLOAD(), { ...BOARD, generated: "2026-11-25T12:20:00Z" }, fakeModel, NOW + 30 * 60e3);
  assert.deepEqual(rebuilt, { added: 0, closed: 0, stale: "board" });
  assert.equal(logPicks({ picks: [] }, PAYLOAD(), { ...BOARD, generated: "2026-11-25T11:00:00Z" }, fakeModel, NOW + 30 * 60e3).added, 2);
  /* An existing pick's close is not refreshed from a stale file either. */
  const rec = { picks: [] }; logPicks(rec, PAYLOAD(), BOARD, fakeModel, NOW);
  const stale = PAYLOAD(); stale.offers["4361307"].recyds.fanduel.line = 99.5;
  logPicks(rec, stale, BOARD, fakeModel, NOW + 5 * 3600e3);
  assert.equal(rec.picks.find((p) => p.name === "Trey McBride").close.line, 70.5);
});

test("boxComplete: a final game's box score with a side missing settles nothing", () => {
  const side = (n) => ({ statistics: [{ name: "receiving", athletes: Array.from({ length: n }, (_, i) => ({ athlete: { id: String(i) } })) }] });
  assert.equal(boxComplete({ boxscore: { players: [side(3), side(2)] } }), true);
  assert.equal(boxComplete({ boxscore: { players: [side(3), side(0)] } }), false);
  assert.equal(boxComplete({ boxscore: { players: [side(3)] } }), false);
  assert.equal(boxComplete({}), false); assert.equal(boxComplete(null), false);
});

test("gradeGame: settled at the pick's line and price, with what the close did; no box-score line is a void", () => {
  const rec = { picks: [] };
  logPicks(rec, PAYLOAD(), BOARD, fakeModel, NOW);
  const mc = rec.picks.find((p) => p.name === "Trey McBride");
  mc.close = { line: 67.5, over: -110, under: -110, at: "x" };
  const model = { STATS: { recyds: {} }, statTotal: (stat, line) => line.recYds };
  const lines = new Map([["4361307", { played: true, recYds: 70, td: 1 }]]);
  assert.equal(gradeGame(rec, "g1", lines, model), 2);
  /* The under 70.5 at -108: 70 is under it, and the line closing at 67.5 moved three points toward an under. */
  assert.deepEqual([mc.outcome, mc.units, mc.result, mc.clvPts, mc.clvProb], ["win", r4t(P.decimal(-108) - 1), 70, 3, null]);
  /* characterization: a void is "no line for him in the box score". A player who dressed and recorded nothing is voided too, where a book would settle him at zero, and that leans the record toward overs. README says so; change it when there is a way to tell the two apart. */
  assert.deepEqual([rec.picks.find((p) => p.name === "Marvin Harrison Jr.").outcome], ["void"], "nobody in the box score by that id");
  assert.equal(gradeGame(rec, "g1", lines, model), 0, "a settled pick is never settled twice");
  /* How long before the start the close was taken, so a "close" from hours out is not read as the closing line. */
  const lead = { picks: [{ gameId: "g9", playerId: "4361307", stat: "recyds", side: "over", line: 60.5, price: -110, fair: 0.5, kickoff: "2026-11-29T21:25Z", close: { line: 60.5, over: -120, under: 100, at: "2026-11-29T20:40:00Z" } }] };
  gradeGame(lead, "g9", lines, model);
  assert.equal(lead.picks[0].closeLead, 45);
  assert.equal(valueOf("td", { played: true, td: 2 }), 1); assert.equal(valueOf("td", { played: true, td: 0 }), 0);
  assert.equal(valueOf("recyds", { played: false, recYds: 0 }), null); assert.equal(valueOf("recyds", undefined), null);
  assert.equal(valueOf("rushrec", { played: true, recYds: 30, rushYds: 12 }), 42, "the model's own summation");
});
function r4t(v) { return Math.round(v * 1e4) / 1e4; }

test("reportOf: one summary a market and all of them together, settled picks only", () => {
  const records = [{ picks: [
    { stat: "recyds", outcome: "win", units: 0.9, at: "2026-11-25T12:00:00Z", clvPts: 1, clvProb: null },
    { stat: "recyds", outcome: "loss", units: -1, at: "2026-11-26T12:00:00Z" },
    { stat: "td", outcome: "win", units: 1.4, at: "2026-11-25T12:00:00Z" },
    { stat: "rushyds", outcome: "void", units: 0, at: "2026-11-25T12:00:00Z" },
    { stat: "rushyds", at: "2026-11-27T12:00:00Z" }] }];
  const R = reportOf(records);
  assert.equal(R.total, 3); assert.equal(R.open, 1); assert.equal(R.since, "2026-11-25"); assert.equal(R.minGap, P.MIN_GAP);
  assert.deepEqual(Object.keys(R.markets), ["td", "recyds"], "a market with nothing settled has no row");
  assert.equal(R.markets.recyds.label, "Receiving yards"); assert.equal(R.markets.recyds.n, 2); assert.equal(R.markets.recyds.rate, 50);
  assert.equal(R.all.n, 3);
  assert.deepEqual(reportOf([]), { total: 0, open: 0, since: null, minGap: P.MIN_GAP, pickGap: P.PICK_GAP, all: null, markets: {}, gaps: {}, roles: {}, prices: {} });
  assert.equal(pickKey({ gameId: "g", playerId: "p", stat: "td", book: "fanduel" }), "g|p|td", "one pick a player and prop, whichever book");
  /* The record by gap size and by role, so a cap can be set from data. */
  const tagged = reportOf([{ picks: [
    { stat: "recyds", outcome: "win", units: 0.9, gap: 6, role: { moved: false }, at: "2026-11-25T12:00:00Z" },
    { stat: "recyds", outcome: "loss", units: -1, gap: 12, role: { moved: true }, at: "2026-11-25T12:00:00Z" },
    { stat: "recyds", outcome: "loss", units: -1, gap: 31, role: { moved: true }, at: "2026-11-25T12:00:00Z" },
    { stat: "recyds", outcome: "win", units: 1, gap: 25, at: "2026-11-25T12:00:00Z" }] }]);
  assert.deepEqual(Object.keys(tagged.gaps), ["5-10", "10-20", "20+"]);
  assert.deepEqual([tagged.gaps["5-10"].n, tagged.gaps["10-20"].n, tagged.gaps["20+"].n], [1, 1, 2]);
  assert.deepEqual([tagged.roles.moved.n, tagged.roles.steady.n, tagged.roles.unknown.n], [2, 1, 1]);
  /* By price (2026-11-24): the side the book makes the underdog is where it most often knows something the model does not. */
  const priced = reportOf([{ picks: [
    { stat: "recyds", outcome: "loss", units: -1, gap: 10, fair: 0.371, at: "2026-11-25T12:00:00Z" }, { stat: "recyds", outcome: "win", units: 1.5, gap: 10, fair: 0.383, at: "2026-11-25T12:00:00Z" },
    { stat: "recyds", outcome: "win", units: 0.9, gap: 6, fair: 0.52, at: "2026-11-25T12:00:00Z" }] }]);
  assert.deepEqual([priced.prices.underdog.n, priced.prices.favourite.n], [2, 1]);
  assert.equal(priced.prices.underdog.roi, 25);
  assert.equal(tagged.roles.moved.roi, -100);
  assert.equal(weekFile(2026, 7), "2026-w07.json");
  /* The week file reads back as what was saved, a pick a line. */
  const rec = { season: 2026, week: 7, picks: [{ a: 1, name: "O'Neil \"Q\"" }, { b: 2 }] };
  assert.deepEqual(JSON.parse(serialise(rec)), rec);
  assert.equal(serialise(rec).split("\n").length, 5);
  assert.deepEqual(JSON.parse(serialise({ season: 2026, week: 7, picks: [] })), { season: 2026, week: 7, picks: [] });
});

/* ------------------------------------------------------------------ *
 * The page's blocks
 * ------------------------------------------------------------------ */
const D12 = { ...BOARD, season: 2026, week: 12 };

test("offersFor: only this board's week, only a game that has not kicked off", () => {
  const payload = PAYLOAD(), mc = D12.players[0];
  assert.deepEqual(Object.keys(P.offersFor(payload, D12, mc, "recyds", NOW)), ["draftkings", "fanduel"]);
  assert.equal(P.offersFor(payload, { ...D12, week: 13 }, mc, "recyds", NOW), null, "last week's prices beside this week's projection");
  assert.equal(P.offersFor(payload, D12, mc, "recyds", Date.parse("2026-11-29T22:00:00Z")), null, "a pregame price after kickoff");
  assert.equal(P.offersFor(payload, D12, mc, "rushyds", NOW), null);
  assert.equal(P.offersFor(null, D12, mc, "recyds", NOW), null);
  /* A price half a day old is not shown as today's. */
  assert.equal(P.offersFor(payload, D12, mc, "recyds", NOW + 13 * 3600e3), null);
  assert.ok(P.offersFor(payload, D12, mc, "recyds", NOW + 11 * 3600e3));
  assert.equal(P.rowTag(P.offersFor(payload, D12, mc, "recyds", NOW)), "DK 68.5 · FD 70.5");
  assert.equal(P.rowTag({ draftkings: { line: 68.5 }, fanduel: { line: 68.5 } }), "DK/FD 68.5");
  assert.equal(P.rowTag(null), "");
});

test("bookHtml: each book's line, both prices, the no-vig chance, the site's chance at that line, the gap, the return and the recent count with its n", () => {
  const h = P.bookHtml(fakeModel, D12, D12.players[0], "recyds", PAYLOAD(), NOW);
  assert.match(h, /At the book/);
  assert.match(h, /<b>DraftKings<\/b><\/td><td>−115 \/ −105<\/td><td>over <b>68\.5<\/b><\/td>/);
  assert.ok(h.includes((100 * P.noVig(-115, -105).over).toFixed(1) + "%"), "the no-vig chance");
  assert.match(h, /<b>60\.0%<\/b>/, "the site's chance at the book's line");
  assert.match(h, /2 of 3/, "recent games over the book's line, with n");
  assert.match(h, /<b>FanDuel<\/b><\/td><td>[^<]*<\/td><td>under <b>70\.5<\/b>/);
  assert.match(h, /as of 2026-11-25 12:00 UTC/);
  assert.doesNotMatch(h, /Read this gap with care/, "a market with no measured bias carries no warning");
  /* A gap inside the noise is greyed and said to be. */
  const td = P.bookHtml(fakeModel, D12, D12.players[0], "td", PAYLOAD(), NOW);
  assert.match(td, /class="dimrow"/); assert.match(td, /inside the noise/);
  assert.match(td, /One-sided[^<]*estimated cut of 10%/, "a yes-only price says what cut it was read through");
  /* Two books, the yes-only one first and a two-sided one last: the note still quotes the yes-only book's cut. */
  const mixed = PAYLOAD(); mixed.offers["4361307"].td = { draftkings: { line: 0.5, over: 140, under: null, g: "g1" }, fanduel: { line: 0.5, over: 140, under: -180, g: "g1" } };
  assert.match(P.bookHtml(fakeModel, D12, D12.players[0], "td", mixed, NOW), /estimated cut of 10%/);
  assert.equal(P.bookHtml(fakeModel, D12, D12.players[3], "recyds", PAYLOAD(), NOW), "");
  assert.equal(P.bookHtml(fakeModel, D12, D12.players[0], "recyds", null, NOW), "");
  /* The two markets the record has off say so beside the gap. */
  const rush = { ...fakeModel, STATS: { rushyds: { label: "Rushing yards" } } };
  const pay = PAYLOAD(); pay.offers["4361307"].rushyds = { draftkings: { line: 68.5, over: -110, under: -110, g: "g1" } };
  assert.match(P.bookHtml(rush, { ...D12, pools: { rushyds: RATIOS } }, D12.players[0], "rushyds", pay, NOW), /Read this gap with care.*off by 6\.7 points/);
  /* A hostile name from the feed's side of the file cannot become markup. */
  const evil = PAYLOAD(); evil.offers["4361307"].recyds = { "<img src=x>": { line: 68.5, over: -110, under: -110, g: "g1" } };
  assert.doesNotMatch(P.bookHtml(fakeModel, D12, D12.players[0], "recyds", evil, NOW), /<img/);
});

test("gameHtml: a game's props at a gap of five or more, biggest first, and nothing for a game with none", () => {
  const h = P.gameHtml(fakeModel, D12, D12.games[0], PAYLOAD(), NOW);
  assert.match(h, /^<div class="game tscroll"><table class="booktbl">/);
  const names = [...h.matchAll(/<tr><td><b>([^<]+)<\/b>/g)].map((m) => m[1]);
  assert.deepEqual(names.sort(), ["Marvin Harrison Jr.", "Trey McBride", "Trey McBride"]);
  assert.doesNotMatch(h, /to score/, "a touchdown gap under five points is not on the list");
  assert.equal(P.gameHtml(fakeModel, D12, D12.games[1], PAYLOAD(), NOW), "");
  /* A two-sided touchdown market whose gap favours No says so. */
  const no = PAYLOAD(); no.offers["4361307"].td = { draftkings: { line: 0.5, over: -150, under: 120, g: "g1" } };
  assert.match(P.gameHtml(fakeModel, D12, D12.games[0], no, NOW), /not to score/);
  assert.equal(P.gameHtml(fakeModel, D12, D12.games[0], null, NOW), "");
});

test("recordHtml: a row a market with n, the win rate, the return and its interval, and what the close did", () => {
  const R = reportOf([{ picks: [
    { stat: "recyds", outcome: "win", units: 0.9, at: "2026-11-25T12:00:00Z", clvPts: 1, clvProb: null },
    { stat: "recyds", outcome: "loss", units: -1, at: "2026-11-26T12:00:00Z", clvPts: 0, clvProb: -1.5 },
    { stat: "td", outcome: "win", units: 1.4, at: "2026-11-25T12:00:00Z" }] }]);
  const h = P.recordHtml(R);
  assert.match(h, /<b>3<\/b> prop picks settled since 2026-11-25/);
  assert.match(h, /<td>Receiving yards<\/td><td>n <b>2<\/b> · won <b>50%<\/b> · a unit on each returned <b>−5%<\/b> of stake \(/);
  assert.match(h, /the close moved toward the pick <b>50%<\/b> of 2, <b>−1\.5<\/b> points of no-vig chance/);
  const led = reportOf([{ picks: [{ stat: "recyds", outcome: "win", units: 0.9, at: "2026-11-25T12:00:00Z", clvPts: 1, clvProb: null, closeLead: 42 }] }]);
  assert.match(P.recordHtml(led), /closes read a median <b>42<\/b> minutes before the start/);
  assert.match(P.recordHtml(led), /none read within 30 minutes of it/, "a record with no close near the start does not say so");
  const tight = P.recordHtml(reportOf([{ picks: [
    { stat: "recyds", outcome: "win", units: 0.9, fair: 0.4, at: "2026-11-25T12:00:00Z", clvPts: 1, closeLead: 20 },
    { stat: "recyds", outcome: "loss", units: -1, fair: 0.55, at: "2026-11-25T12:00:00Z", clvPts: -1, closeLead: 25 }] }]));
  assert.match(tight, /of the <b>2<\/b> read within 30 minutes of it, <b>50%<\/b> moved toward the pick/);
  assert.match(tight, /By the price[^]*<td>the book&#39;s underdog side[^<]*<\/td><td>n <b>1<\/b>[^]*<td>the book&#39;s favourite side[^<]*<\/td><td>n <b>1<\/b>/);
  assert.match(h, /<td>All props<\/td>/);
  /* The same picks cut by gap size and by role, under their own headings. */
  const cut = P.recordHtml(reportOf([{ picks: [
    { stat: "recyds", outcome: "win", units: 0.9, gap: 6, role: { moved: false }, at: "2026-11-25T12:00:00Z" },
    { stat: "recyds", outcome: "loss", units: -1, gap: 31, role: { moved: true }, at: "2026-11-25T12:00:00Z" }] }]));
  assert.match(cut, /By the size of the gap[^]*<td>5 to 10 points<\/td><td>n <b>1<\/b>[^]*<td>over 20 points<\/td><td>n <b>1<\/b>/);
  assert.match(cut, /By the player's role[^]*<td>role moved[^<]*<\/td><td>n <b>1<\/b>[^]*<td>role steady<\/td><td>n <b>1<\/b>/);
  assert.equal(P.recordHtml(null), ""); assert.equal(P.recordHtml(reportOf([])), "");
});

/* ------------------------------------------------------------------ *
 * The NBA (2026-11-24): the same module, another league's markets
 *
 * Oracle: PropLine's docs. Sport key basketball_nba; market keys
 * player_points, _rebounds, _assists, _threes and
 * _points_rebounds_assists; an NBA outcome's player_id is the league's
 * own ("nba:1629029"), not ESPN's, so the join is by name in the game.
 * ------------------------------------------------------------------ */
import { PROPS_LEAGUES, propsLeague } from "./props-leagues.mjs";
import nba from "./nba.js";

const NBA_EVENTS = [{
  id: "412345", sport_key: "basketball_nba", home_team: "Orlando Magic", away_team: "Detroit Pistons", commence_time: "2026-11-25T00:00:00Z",
  bookmakers: [{ key: "draftkings", title: "DraftKings", markets: [
    { key: "player_points", line_type: "main", last_update: "2026-11-24T22:00:00Z", outcomes: [
      { name: "Over", description: "Cade Cunningham", price: -112, point: 26.5, player_id: "nba:1630595" }, { name: "Under", description: "Cade Cunningham", price: -108, point: 26.5, player_id: "nba:1630595" }] },
    { key: "player_points_rebounds_assists", line_type: "main", outcomes: [
      { name: "Over", description: "Cade Cunningham", price: -110, point: 41.5 }, { name: "Under", description: "Cade Cunningham", price: -110, point: 41.5 }] },
    { key: "player_threes", line_type: "main", outcomes: [
      { name: "Over", description: "Cade Cunningham", price: 120, point: 2.5 }, { name: "Under", description: "Cade Cunningham", price: -150, point: 2.5 }] },
    { key: "player_reception_yds", line_type: "main", outcomes: [{ name: "Over", description: "Cade Cunningham", price: -110, point: 9.5 }, { name: "Under", description: "Cade Cunningham", price: -110, point: 9.5 }] }] }],
}];
const NBA_BOARD = { season: 2027, date: "2026-11-24", games: [{ id: "401909314", date: "2026-11-25T00:00Z", name: "Detroit Pistons at Orlando Magic", home: "ORL", away: "DET" }],
  players: [{ id: "4432166", name: "Cade Cunningham", team: "DET", opp: "ORL" }] };

test("the leagues: each names its sport key, its markets, its files and its model, and an unknown one is refused", () => {
  const L = PROPS_LEAGUES;
  assert.equal(L.nfl.sport, "football_nfl"); assert.equal(L.nba.sport, "basketball_nba");
  assert.deepEqual(L.nba.markets, { player_points: "pts", player_rebounds: "reb", player_assists: "ast", player_threes: "tpm", player_points_rebounds_assists: "pra", player_points_rebounds: "pr", player_points_assists: "pa" });
  assert.deepEqual(Object.values(L.nba.markets).sort(), Object.keys(nba.STATS).sort(), "an NBA market the board has no prop for, or a prop with no market");
  assert.equal(L.nfl.markets, P.MARKETS);
  assert.deepEqual([L.nfl.out, L.nfl.recDir, L.nfl.recFile], ["nfl-props.js", "nfl-props-record", "nfl-props-record.js"], "the NFL's files must not move: a record is already in them");
  assert.deepEqual([L.nba.out, L.nba.global, L.nba.recDir, L.nba.recFile, L.nba.recGlobal], ["nba-props.js", "BetHouseNBAProps", "nba-props-record", "nba-props-record.js", "BetHouseNBAPropsRecord"]);
  assert.equal(L.nba.model, nba);
  assert.equal(propsLeague(["log", "--league", "nba"]), L.nba); assert.equal(propsLeague(["log"]), L.nfl);
  assert.throws(() => propsLeague(["--league", "curling"]), /unknown league/);
  /* A slate's record file: the NFL's week, the NBA's day. */
  assert.equal(L.nfl.recName({ season: 2026, week: 12 }), "2026-w12.json");
  assert.equal(L.nba.recName({ season: 2027, date: "2026-11-24" }), "2026-11-24.json");
});

test("slateOf: the board a file of prices belongs to, a week of football or a night of basketball", () => {
  assert.equal(P.slateOf({ season: 2026, week: 12 }), "2026-w12");
  assert.equal(P.slateOf({ season: 2027, date: "2026-11-24" }), "2026-11-24");
  assert.equal(P.slateOf({ slate: "x", season: 1, week: 2 }), "x");
  assert.equal(P.slateOf(null), null); assert.equal(P.slateOf({}), null);
});

test("an NBA slate: only the NBA's markets, joined by name because the feed's id is not ESPN's, onto the night's board", () => {
  const offers = P.parseEvents(NBA_EVENTS, { markets: PROPS_LEAGUES.nba.markets });
  assert.deepEqual(offers.map((o) => [o.stat, o.line, o.over, o.under, o.espnId]).sort(), [["pra", 41.5, -110, -110, null], ["pts", 26.5, -112, -108, null], ["tpm", 2.5, 120, -150, null]]);
  const now = Date.parse("2026-11-24T22:10:00Z");
  const { payload } = buildPayload({ events: NBA_EVENTS, D: NBA_BOARD, source: "propline", fetched: "2026-11-24T22:10:00Z", now, markets: PROPS_LEAGUES.nba.markets });
  assert.equal(payload.slate, "2026-11-24");
  assert.deepEqual(Object.keys(payload.offers["4432166"]).sort(), ["pra", "pts", "tpm"]);
  assert.equal(payload.offers["4432166"].pts.draftkings.g, "401909314");
  /* The page shows it for tonight's board and not for tomorrow's. */
  assert.ok(P.offersFor(payload, NBA_BOARD, NBA_BOARD.players[0], "pts", now));
  assert.equal(P.offersFor(payload, { ...NBA_BOARD, date: "2026-11-25" }, NBA_BOARD.players[0], "pts", now), null);
});

test("the NBA model prices a book's line and its picks settle off an NBA box-score line", async () => {
  const fs = await import("node:fs");
  const w = {}; new Function("window", fs.readFileSync(new URL("./nba-data.js", import.meta.url), "utf8"))(w);
  const D = w.BetHouseNBAData;
  /* A player ruled out is still on the board's list but is not priced (siteChance), so he cannot stand in for "somebody to price".
     2026-12-24: the board's first player was a 9.9-point center, and at 30% under him the pulled read (nba.js marketPull) clears the book by 3.9 points, under the bar,
     so nothing logged and the NBA refresh failed. The test takes the first player whose line 30% under his projection clears the bar, which any slate with a scorer has. */
  const lineOf = (x) => Math.floor(nba.statEligible("pts", x, null, P.contextFor(nba, D, x, "pts")).exp * 0.7) + 0.5;
  const p = D.players.find((x) => nba.availability(x.status) !== "out" && nba.statEligible("pts", x, null, P.contextFor(nba, D, x, "pts"))
    && (P.bestQuote(nba, D, x, "pts", { draftkings: { line: lineOf(x), over: -110, under: -110 } }) || { q: {} }).q.log);
  if (!p) return; // an empty slate (the All-Star break, the summer) has nobody to price
  const exp = nba.statEligible("pts", p, null, P.contextFor(nba, D, p, "pts")).exp;
  const lo = P.siteChance(nba, D, p, "pts", Math.floor(exp * 0.7) + 0.5), hi = P.siteChance(nba, D, p, "pts", Math.floor(exp * 1.3) + 0.5);
  assert.ok(lo.over > hi.over, `${lo.over} > ${hi.over}`);
  const g = D.games.find((x) => x.home === p.team || x.away === p.team);
  const now = Date.parse(g.date) - 3600e3;
  const payload = { fetched: new Date(now).toISOString(), source: "propline", slate: P.slateOf(D),
    offers: { [p.id]: { pts: { draftkings: { line: Math.floor(exp * 0.7) + 0.5, over: -110, under: -110, g: g.id } } } } };
  const rec = { picks: [] };
  const r = logPicks(rec, payload, { ...D, generated: new Date(now - 60e3).toISOString() }, nba, now);
  assert.equal(r.added, 1); assert.equal(rec.picks[0].side, "over"); assert.equal(rec.picks[0].stat, "pts");
  assert.equal(valueOf("pra", { played: true, pts: 20, reb: 7, ast: 5, tpm: 2 }, nba), 32);
  assert.equal(valueOf("pr", { played: true, pts: 20, reb: 7, ast: 5, tpm: 2 }, nba), 27);
  assert.equal(valueOf("pa", { played: true, pts: 20, reb: 7, ast: 5, tpm: 2 }, nba), 25);
  assert.equal(valueOf("tpm", { played: true, pts: 20, reb: 7, ast: 5, tpm: 2 }, nba), 2);
  gradeGame(rec, g.id, new Map([[String(p.id), { played: true, pts: 99, reb: 0, ast: 0, tpm: 0 }]]), nba);
  assert.equal(rec.picks[0].outcome, "win");
  /* NBA props logged from 2026-12-23 are the test group (nba.js TEST_ONLY_SINCE): settled and reported there, out of the picks' markets. */
  const R = reportOf([rec], nba);
  assert.equal(R.test.n, 1); assert.equal("pts" in R.markets, false);
  assert.equal("td" in R.markets, false);
});

test("fetchPropLine: the league's sport key and markets", async () => {
  const urls = [];
  await fetchPropLine("K", async (url) => { urls.push(url); return { ok: true, json: async () => [], headers: new Map() }; }, PROPS_LEAGUES.nba);
  assert.ok(urls[0].startsWith(PL_BASE + "/v1/sports/basketball_nba/odds?markets=player_points,player_rebounds,player_assists,player_threes,player_points_rebounds_assists,player_points_rebounds,player_points_assists&"));
});

/* ------------------------------------------------------------------ *
 * The pick bar (2026-12-10). Oracle: the owner's rule, set off the live
 * record's gap table (5 to 10 points lost 6.5% over 445): 10 points or
 * more is a pick, 5 to 10 is logged as a test group and kept out of the
 * headline.
 * ------------------------------------------------------------------ */

test("tierOf: ten points or more is a pick, five to ten a test, under five nothing; a record row with no gap on it is a pick", () => {
  assert.equal(P.PICK_GAP, 10);
  assert.deepEqual([4.9, 5, 9.9, 10, 31].map(P.tierOf), [null, "test", "test", "pick", "pick"]);
  assert.equal(P.tierOf(undefined), "pick", "a row from before gaps were kept stays in the record it was in");
});

test("reportOf: the headline is the picks; the five-to-ten group is reported beside it and never inside it", () => {
  const R = reportOf([{ picks: [
    { stat: "recyds", outcome: "win", units: 0.9, gap: 12, at: "2026-11-25T12:00:00Z", kickoff: "2026-11-29T18:00Z" },
    { stat: "recyds", outcome: "loss", units: -1, gap: 15, at: "2026-11-25T12:00:00Z", kickoff: "2026-11-30T18:00Z" },
    { stat: "recyds", outcome: "loss", units: -1, gap: 6, at: "2026-11-25T12:00:00Z", kickoff: "2026-11-29T18:00Z" },
    { stat: "recyds", outcome: "win", units: 1, gap: 22, at: "2026-12-01T12:00:00Z", kickoff: "2026-12-06T18:00Z" },
    { stat: "recyds", gap: 7, at: "2026-12-01T12:00:00Z", kickoff: "2026-12-13T18:00Z" },
    { stat: "recyds", gap: 17, at: "2026-12-01T12:00:00Z", kickoff: "2026-12-13T18:00Z" }] }]);
  assert.equal(R.pickGap, 10);
  assert.equal(R.total, 3); assert.equal(R.all.n, 3); assert.equal(R.markets.recyds.n, 3);
  assert.equal(R.open, 1); assert.equal(R.testOpen, 1);
  assert.equal(R.test.n, 1); assert.equal(R.test.roi, -100);
  /* The gap table still covers everything logged: it is what the bar was set from. */
  assert.deepEqual([R.gaps["5-10"].n, R.gaps["10-20"].n, R.gaps["20+"].n], [1, 2, 1]);
  /* Week by week, a week running Tuesday to Monday as the NFL's does, named for its Tuesday; picks only, by the day the game started. */
  assert.deepEqual(R.weeks.map((w) => [w.week, w.n, w.won, w.units]), [["2026-11-24", 2, 1, -0.1], ["2026-12-01", 1, 1, 1]]);
  assert.equal(R.weeks[0].roi, -5);
});

test("weekOf: the Tuesday a day's week starts on", () => {
  /* By the day in America, eight hours behind UTC: a Tuesday night tip is Wednesday in UTC, and Monday night football kicks off on Tuesday's. */
  assert.equal(P.weekOf("2026-11-25T00:30:00Z"), "2026-11-24");
  assert.equal(P.weekOf("2026-12-01T01:15:00Z"), "2026-11-24", "Monday night belongs to the week before it");
  assert.equal(P.weekOf("2026-12-02T00:30:00Z"), "2026-12-01");
  assert.equal(P.weekOf("nonsense"), null);
});

test("slate: every prop with a book's line, one row a player and prop at the book a unit expects most from, biggest gap first", () => {
  const payload = PAYLOAD();
  const rows = P.slate(fakeModel, D12, payload, NOW);
  /* McBride recyds: DK over 68.5 and FD under 70.5 both clear five; FanDuel's is the better return (the tracker's rule). */
  const mc = rows.find((r) => r.p.name === "Trey McBride" && r.stat === "recyds");
  assert.equal(mc.book, "fanduel"); assert.equal(mc.q.side, "under"); assert.equal(mc.q.line, 70.5);
  assert.equal(mc.game.id, "g1");
  assert.equal(mc.tier, P.tierOf(mc.q.gap));
  assert.equal(rows.filter((r) => r.p.name === "Trey McBride" && r.stat === "recyds").length, 1, "one row a player and prop");
  for (let i = 1; i < rows.length; i++) assert.ok(rows[i - 1].q.gap >= rows[i].q.gap, "not sorted by gap");
  /* What the tracker logs is exactly the rows with a tier. */
  const rec = { picks: [] }; logPicks(rec, payload, D12, fakeModel, NOW);
  assert.deepEqual(rows.filter((r) => r.tier).map((r) => [r.p.name, r.stat, r.book, r.q.side].join("|")).sort(), rec.picks.map((p) => [p.name, p.stat, p.book, p.side].join("|")).sort());
  /* A file from another slate, or none: no rows. */
  assert.deepEqual(P.slate(fakeModel, { ...D12, week: 13 }, payload, NOW), []);
  assert.deepEqual(P.slate(fakeModel, D12, null, NOW), []);
});

/* ------------------------------------------------------------------ *
 * Tonight's picks (2026-12-10): the rows of slate() as a bet a reader
 * can log or track. Oracle: the owner's spec for a row (player, team vs
 * opponent, start, the bet in words, book and price, our chance against
 * the book's, the gap) and bets.js / watchlist.js for what a logged bet
 * and a track are.
 * ------------------------------------------------------------------ */
import bets from "./bets.js";
import W from "./watchlist.js";

test("betLabel: the bet in the words a book uses", () => {
  assert.equal(P.betLabel(fakeModel, "recyds", "over", 68.5), "Over 68.5 receiving yards");
  assert.equal(P.betLabel(fakeModel, "recyds", "under", 70.5), "Under 70.5 receiving yards");
  assert.equal(P.betLabel(fakeModel, "td", "over", 0.5), "To score a touchdown");
  assert.equal(P.betLabel(fakeModel, "td", "under", 0.5), "Not to score a touchdown");
});

test("legOf and trackOf: a row as the bet the log keeps and the prop the live page counts", () => {
  const r = P.slate(fakeModel, D12, PAYLOAD(), NOW).find((x) => x.p.name === "Trey McBride" && x.stat === "recyds");
  const leg = P.legOf("NFL", fakeModel, r);
  assert.deepEqual([leg.gamePk, leg.playerId, leg.prop, leg.side, leg.line, leg.price, leg.book, leg.league, leg.kickoff, leg.propLabel],
    ["g1", "4361307", "recyds", "under", 70.5, -108, "fanduel", "NFL", "2026-11-29T21:25Z", "Under 70.5 receiving yards"]);
  close(leg.prob, r.q.site); close(leg.fair, r.q.fair);
  const bet = bets.single(leg, "2026-11-29", { stake: 5 });
  assert.equal(bet.key, "g1|4361307|recyds|under70.5"); assert.equal(bet.stake, 5); assert.equal(bet.legs[0].price, -108);
  const t = P.trackOf("NFL", "football", r);
  assert.equal(W.trackKey(t), "NFL|g1|4361307|recyds|under70.5");
  assert.deepEqual([t.sport, t.name, t.team, t.opp], ["football", "Trey McBride", "ARI", "WSH"]);
});

test("tonightHtml: a row a pick with the bet, the book and price, both chances and the gap, a Log bet and a Track button; a test-group row is marked; a name is escaped", () => {
  const rows = P.slate(fakeModel, D12, PAYLOAD(), NOW).filter((r) => r.tier).map((r) => ({ ...r, league: "NFL", model: fakeModel, href: "nfl.html" }));
  const other = rows.findIndex((r) => r.p.name !== "Trey McBride");
  rows[other] = { ...rows[other], p: { ...rows[other].p, name: "<img src=x>" } };
  const h = P.tonightHtml(rows, { logged: () => false, tracked: () => false });
  assert.equal((h.match(/class="pk[ "]/g) || []).length, rows.length);
  assert.equal((h.match(/data-log="/g) || []).length, rows.length);
  assert.equal((h.match(/data-track="/g) || []).length, rows.length);
  assert.doesNotMatch(h, /<img src=x>/); assert.match(h, /&lt;img src=x&gt;/);
  const mc = rows.find((r) => r.p.name === "Trey McBride");
  assert.match(h, /Under 70\.5 receiving yards/);
  assert.match(h, /FanDuel[\s\S]{0,20}−108/);
  assert.ok(h.includes((100 * mc.q.site).toFixed(0) + "%") && h.includes((100 * mc.q.fair).toFixed(0) + "%"), "both chances");
  assert.ok(h.includes("+" + mc.q.gap.toFixed(1)), "the gap");
  assert.match(h, /ARI vs WSH/);
  for (const r of rows) assert.equal(h.includes('class="pk test"'), rows.some((x) => x.tier === "test"));
  assert.match(P.tonightHtml(rows, { logged: () => true, tracked: () => true }), /aria-pressed="true"[^>]*>Logged/);
  assert.equal(P.tonightHtml([], {}), "");
});

test("moneyHtml: money first, a short table: the picks, then a row a week, the test group apart, the sides when a league has them", () => {
  const sum = (n, rate, roi) => ({ n, won: Math.round(n * rate / 100), rate, roi, roiLo: roi - 10, roiHi: roi + 10, nearClosed: 0 });
  const R = { total: 403, open: 181, since: "2026-11-24", minGap: 5, pickGap: 10, all: sum(403, 48.1, 5), test: sum(445, 37.8, -6.5),
    weeks: [{ week: "2026-11-24", n: 214, won: 100, rate: 46.7, roi: 11.8, units: 25.2 }, { week: "2026-12-01", n: 189, won: 94, rate: 49.7, roi: -2.7, units: -5.09 }] };
  const h = P.moneyHtml(R, { sides: { spread: { n: 186, won: 91, rate: 48.9, roi: -8.4, roiN: 103, weeks: [{ week: "2026-11-20", n: 9, won: 4, rate: 44.4, roi: -10, roiN: 9 }, { week: "2026-11-26", n: 16, won: 8, rate: 50, roi: -4.5, roiN: 16 }] } } });
  const rows = [...h.matchAll(/<tr[^>]*>(.*?)<\/tr>/g)].map((m) => m[1].replace(/<[^>]+>/g, "|").replace(/\|+/g, "|"));
  assert.match(rows[0], /Picks\|Won\|Return/);
  assert.match(rows[1], /Prop picks.*\|403\|48\.1%\|\+5%/);
  assert.match(rows[2], /Week of Nov 24\|214\|46\.7%\|\+11\.8%/);
  assert.match(rows[3], /Week of Dec 1\|189\|49\.7%\|−2\.7%/);
  assert.ok(rows.some((r) => /Test group.*\|445\|37\.8%\|−6\.5%/.test(r)), "the test group has no row of its own");
  /* The lead row is the weeks under it, not the season (code review, 2026-12-10): one week since the props began, 16 picks, 8 won, -4.5%. */
  assert.ok(rows.some((r) => /Spread picks\|16\|50%\|−4\.5%/.test(r)), "the sides' lead row does not match its weeks: " + rows.join(" / "));
  assert.ok(rows.some((r) => /Week of Nov 26\|16\|50%\|−4\.5%/.test(r)), "a side's week since the props began is missing");
  assert.ok(!rows.some((r) => /Nov 20/.test(r)), "a week from before the props record began is in a table that says since Nov 24");
  assert.match(h, /none of the closing prices was read within 30 minutes/, "the closing-line caveat is not said");
  assert.match(P.moneyHtml({ ...R, all: { ...R.all, nearClosed: 40, nearToward: 55, nearClvProb: 0.9 } }, {}), /40<\/b> closing prices read within 30 minutes[^]*55%/);
  assert.equal(P.moneyHtml(null, {}), "");
  assert.match(P.moneyHtml({ total: 0, open: 3, all: null, markets: {} }, {}), /3<\/b> open/);
});

/* ------------------------------------------------------------------ *
 * The game-day clock (2026-12-10). GitHub ran the "hourly" schedules two
 * to five times a day (props.yml: 30 runs in 14 days), so no NFL close
 * was ever read within 30 minutes of a kickoff. One long job keeps time
 * instead and dispatches the refresh workflows. Oracle: the rules in
 * clock.mjs's header, which are the owner's two asks (closing prices
 * within 30 minutes of a start; the NFL board rebuilt more often on game
 * days) and the tracker's rule that prices are read after the board.
 * ------------------------------------------------------------------ */
import { plan, startsOf, CLOCK } from "./clock.mjs";

test("startsOf: the starts still ahead, from a board's games", () => {
  const now = Date.parse("2026-12-13T17:00:00Z");
  assert.deepEqual(startsOf({ games: [{ date: "2026-12-13T18:00Z" }, { date: "2026-12-13T16:00Z" }, { date: "2026-12-14T01:20Z", completed: true }, { date: "nonsense" }] }, now), [Date.parse("2026-12-13T18:00Z")]);
  assert.deepEqual(startsOf(null, now), []);
});

test("plan: a closing read inside the half hour before a start, an hourly read on a game day, the NFL board every two hours, and nothing when nothing is near", () => {
  const t = (s) => Date.parse(s), kick = t("2026-12-13T18:00:00Z");
  const last = { nflProps: 0, nbaProps: 0, nflBoard: 0, nbaBoard: 0 };
  /* 20 minutes before a kickoff: the closing read, and no board rebuild in its way. */
  let p = plan(t("2026-12-13T17:40:00Z"), { nfl: [kick], nba: [] }, { ...last, nflBoard: t("2026-12-13T14:00:00Z"), nflProps: t("2026-12-13T17:10:00Z") });
  assert.deepEqual(p.dispatch, [{ workflow: "props.yml", league: "nfl", why: "close" }]);
  /* ...once: a read ten minutes ago is the close already. */
  p = plan(t("2026-12-13T17:45:00Z"), { nfl: [kick], nba: [] }, { ...last, nflBoard: t("2026-12-13T16:00:00Z"), nflProps: t("2026-12-13T17:40:00Z") });
  assert.deepEqual(p.dispatch, []);
  /* Four hours out with an old board: rebuild it, and read prices after it, not beside it. */
  p = plan(t("2026-12-13T14:00:00Z"), { nfl: [kick], nba: [] }, { ...last, nflBoard: t("2026-12-13T11:00:00Z"), nflProps: t("2026-12-13T13:50:00Z") });
  assert.deepEqual(p.dispatch, [{ workflow: "refresh-nfl.yml", league: "nfl", why: "board" }]);
  p = plan(t("2026-12-13T14:15:00Z"), { nfl: [kick], nba: [] }, { ...last, nflBoard: t("2026-12-13T14:00:00Z"), nflProps: t("2026-12-13T13:10:00Z") });
  assert.deepEqual(p.dispatch, [{ workflow: "props.yml", league: "nfl", why: "hourly" }], "prices are read once the board has had time to build");
  p = plan(t("2026-12-13T14:05:00Z"), { nfl: [kick], nba: [] }, { ...last, nflBoard: t("2026-12-13T14:00:00Z"), nflProps: t("2026-12-13T13:00:00Z") });
  assert.deepEqual(p.dispatch, [], "prices read while the board is still building would be older than the board they are compared with");
  /* The NBA: its board workflow reads its own prices, so the hourly read is the board's; the close is a prices-only run. */
  const tip = t("2026-12-14T00:10:00Z");
  p = plan(t("2026-12-13T21:00:00Z"), { nfl: [], nba: [tip] }, { ...last, nbaBoard: t("2026-12-13T19:50:00Z") });
  assert.deepEqual(p.dispatch, [{ workflow: "refresh-nba.yml", league: "nba", why: "board" }]);
  p = plan(t("2026-12-13T23:50:00Z"), { nfl: [], nba: [tip] }, { ...last, nbaBoard: t("2026-12-13T23:20:00Z"), nbaProps: t("2026-12-13T23:20:00Z") });
  assert.deepEqual(p.dispatch, [{ workflow: "props.yml", league: "nba", why: "close" }]);
  /* One dispatch a tick: the refresh workflows share a queue that keeps one waiting run, so two at once would drop one. A close outranks everything. */
  p = plan(t("2026-12-13T23:50:00Z"), { nfl: [t("2026-12-14T01:20:00Z")], nba: [tip] }, last);
  assert.equal(p.dispatch.length, 1); assert.equal(p.dispatch[0].why, "close");
  /* Nothing within the horizon: stop, and do not start another clock. */
  p = plan(t("2026-12-15T12:00:00Z"), { nfl: [t("2026-12-18T01:15:00Z")], nba: [] }, last);
  assert.deepEqual([p.dispatch, p.alive], [[], false]);
  assert.equal(plan(t("2026-12-13T14:00:00Z"), { nfl: [kick], nba: [] }, last).alive, true);
  assert.ok(CLOCK.closeFrom > CLOCK.closeTo && CLOCK.closeFrom <= 30, "the closing read is not inside the record's 30 minutes (props.js NEAR_CLOSE)");
  assert.equal(P.NEAR_CLOSE, 30);
});

/* A parlay leg's price (2026-12-10). A leg is "N or more", which is the over of N - 0.5, so it has a price on file only when that is
   the book's main line, or it is an anytime touchdown; anything else is unpriced and says so. Oracle: the price file's own rows. */
test("legPrice: a leg is priced when its line is the book's main line, or it is a touchdown; the better of two books; nothing invented", () => {
  const payload = { ...PAYLOAD() };
  const mc = BOARD.players[0];
  /* McBride: DK 68.5 at -115/-105, FD 70.5 at -112/-108; TD +140 at DK. */
  assert.deepEqual(P.legPrice(payload, D12, mc, "recyds", 69, NOW), { book: "draftkings", price: -115 });
  assert.deepEqual(P.legPrice(payload, D12, mc, "recyds", 71, NOW), { book: "fanduel", price: -112 });
  assert.equal(P.legPrice(payload, D12, mc, "recyds", 60, NOW), null, "60+ is not a line either book has on file");
  assert.deepEqual(P.legPrice(payload, D12, mc, "td", null, NOW), { book: "draftkings", price: 140 });
  assert.equal(P.legPrice(payload, { ...D12, week: 13 }, mc, "recyds", 69, NOW), null, "another week's prices");
  assert.equal(P.legPrice(null, D12, mc, "td", null, NOW), null);
});

/* From the code review of 2026-12-10. Oracle: the clock's own purpose (exactly one clock alive, and one that can start a day whose board is not on file yet). */
import { standDown } from "./clock.mjs";
test("standDown: of two clocks that start together exactly one stops, the later one; a clock past its life is not a clock", () => {
  const t0 = Date.parse("2026-12-13T12:07:00Z"), iso = (ms) => new Date(ms).toISOString();
  const runs = [{ databaseId: 11, createdAt: iso(t0) }, { databaseId: 12, createdAt: iso(t0 + 20e3) }];
  assert.equal(standDown(runs, 11, t0 + 60e3), null, "the earlier of two stood down as well: no clock left");
  assert.equal(standDown(runs, 12, t0 + 60e3).databaseId, 11);
  /* Same second: the lower run id is the clock. */
  const tie = [{ databaseId: 21, createdAt: iso(t0) }, { databaseId: 22, createdAt: iso(t0) }];
  assert.equal(standDown(tie, 21, t0), null); assert.equal(standDown(tie, 22, t0).databaseId, 21);
  /* A run older than a clock's life is finishing its handover, not keeping time. */
  assert.equal(standDown([{ databaseId: 5, createdAt: iso(t0 - 320 * 60e3) }, { databaseId: 6, createdAt: iso(t0) }], 6, t0), null);
  assert.equal(standDown([], 1, t0), null);
});

test("plan: a league in season whose board lists no game still to start gets its board rebuilt, so the clock can see tomorrow; out of season it is left alone", () => {
  const t = (s) => Date.parse(s), now = t("2026-12-11T15:00:00Z");
  const last = { nflProps: 0, nbaProps: 0, nflBoard: now - 30 * 60e3, nbaBoard: t("2026-12-10T23:47:00Z") };
  /* The NBA file still holds last night's slate: nothing ahead on it, and it is fifteen hours old. */
  let p = plan(now, { nfl: [t("2026-12-14T18:00:00Z")], nba: [] }, last, { nfl: true, nba: true });
  assert.deepEqual(p.dispatch, [{ workflow: "refresh-nba.yml", league: "nba", why: "empty" }]);
  /* Asked for a moment ago: not again until the gap has passed. */
  p = plan(now, { nfl: [], nba: [] }, { ...last, nbaBoard: now - 20 * 60e3 }, { nfl: true, nba: true });
  assert.deepEqual(p.dispatch, []);
  p = plan(now, { nfl: [], nba: [] }, last, { nfl: true, nba: false });
  assert.deepEqual(p.dispatch, [], "a league out of season is rebuilt for nothing");
  assert.deepEqual(plan(now, { nfl: [], nba: [] }, last).dispatch, [], "with no calendar given nothing is assumed to be in season");
});

/* quietWhy: why a league has no rows on Tonight's picks. Oracle: the
 * empty-list reasons index.html already printed (the first four and the
 * last are those rules, moved), plus the case the owner's bot found on
 * 2026-12-17: a price file read for tonight with no lines in it at all,
 * which the old rules called "nothing clears the bar". */
test("quietWhy: a league with no rows says why, and an empty price file is not 'nothing clears the bar'", () => {
  const now = Date.parse("2026-12-18T03:10:00Z");
  const ago = () => "1 hours ago";
  const data = { date: "2026-12-17" };
  const props = (o) => ({ fetched: "2026-12-18T02:09:57Z", slate: "2026-12-17", count: 1, offers: { 1: {} }, ...o });
  const why = (L) => P.quietWhy({ id: "NBA", ...L }, now, ago);
  assert.match(why({}), /^NBA: no board on file/);
  assert.match(why({ data }), /no sportsbook prices on file/);
  assert.match(why({ data, props: props({ slate: "2026-12-16" }) }), /another slate/);
  assert.match(why({ data, props: props({ fetched: "2026-12-17T00:00:00Z" }) }), /too old to show/);
  const empty = why({ data, props: props({ count: 0, offers: {} }) });
  assert.doesNotMatch(empty, /clears/, "an empty file is not a bar nobody cleared");
  assert.match(empty, /no NBA player lines/);
  assert.match(why({ data, props: props() }), /nothing left to play clears 10 points/);
});

/* 2026-12-18: at 20:02 UTC a runner could not reach github.com for a minute.
 * The NBA refresh had pushed, but the Pages deploy of that push failed at its
 * checkout, so the live site stayed an hour behind until the deploy was
 * re-run by hand. Oracle: that incident. The clock re-runs the newest Pages
 * deploy when it failed, a couple of times, and leaves a deploy that keeps
 * failing to a person. Only the newest counts: a later deploy carries
 * everything an earlier failed one would have. */
import { redeploy } from "./clock.mjs";
test("redeploy: the newest Pages deploy that failed is re-run, up to three attempts; a newer deploy or one still running is left alone", () => {
  const P = "pages build and deployment";
  const run = (id, o) => Object.assign({ databaseId: id, name: P, status: "completed", conclusion: "success", attempt: 1 }, o);
  const other = { databaseId: 9, name: "Refresh NBA board", status: "completed", conclusion: "failure", attempt: 1 };
  assert.equal(redeploy([other, run(8, { conclusion: "failure" }), run(7)]), 8, "the newest deploy failed: re-run it");
  assert.equal(redeploy([run(8, { conclusion: "failure", attempt: 2 })]), 8);
  assert.equal(redeploy([run(8, { conclusion: "failure", attempt: 3 })]), null, "three tries: a person looks");
  assert.equal(redeploy([run(8), run(7, { conclusion: "failure" })]), null, "a newer deploy went out");
  assert.equal(redeploy([run(8, { status: "in_progress", conclusion: "" })]), null);
  assert.equal(redeploy([other]), null, "a failed refresh is not a deploy");
  assert.equal(redeploy([]), null); assert.equal(redeploy(null), null);
});

/* 2026-12-23: NBA picks were 82% unders. Measured on every NBA prop the
 * books offered from 2026-11-24 to 2026-12-22 (8,843, not only the logged
 * ones): the model gave the over 46.3% against 48.7% actual, and where its
 * projection sat far below a book's line the book was right (model 32%,
 * actual 47%). Oracle: that measurement, under the README's rule for a model
 * change (fit to 2026-12-09, validated from 2026-12-10). The chance at a
 * book's line is read at a projection pulled toward that line,
 * lift x line^(1-pull) x projection^pull; a model without the constants is
 * read at its own projection, as before. */
test("siteChance: an NBA chance is read at the projection pulled toward the book's line; a model without the pull reads its own", () => {
  const seen = [];
  const stub = (defaults) => ({ STATS: { pts: {} }, DEFAULTS: defaults, statEligible: () => ({ exp: 16 }), poolSize: () => 1, empiricalOver: (e) => { seen.push(e); return 0.5; } });
  const D = { pools: { pts: [1] } };
  const s = P.siteChance(stub({ marketPull: 0.5, marketLift: 1.02 }), D, { id: 1 }, "pts", 25.5);
  assert.ok(Math.abs(seen[0] - 1.02 * Math.sqrt(25.5 * 16)) < 1e-9, "not read at the pulled projection");
  assert.equal(s.exp, 16, "the projection shown is the model's own, not the pulled one");
  seen.length = 0;
  P.siteChance(stub({}), D, { id: 1 }, "pts", 25.5);
  assert.equal(seen[0], 16, "a model without the pull moved");
  /* The shipped constants, and the NFL model untouched. */
  assert.equal(nba.DEFAULTS.marketPull, 0.5); assert.equal(nba.DEFAULTS.marketLift, 1.02);
  assert.ok(!("marketPull" in nfl.DEFAULTS));
});

/* 2026-12-23: on the same 8,843 props the books' prices beat the model on all
 * seven NBA props, and the 10-point gaps that were left lost (41% hit where the
 * model said 57%, 2026-12-10 to 12-22). Oracle: the owner's decision that day,
 * NBA props logged as a test group until the record shows an edge. A pick logged
 * before the day stays a pick, so the record's past is not rewritten. */
test("tierOf: from the day a model is test-only, its picks are logged as the test group; before it, and for other models, a pick is a pick", () => {
  assert.equal(nba.TEST_ONLY_SINCE, "2026-12-23T19:00:00Z");
  assert.equal(P.tierOf(12, nba, "2026-12-24T01:00:00Z"), "test");
  assert.equal(P.tierOf(12, nba, "2026-12-22T01:00:00Z"), "pick", "a pick from before the day was rewritten");
  assert.equal(P.tierOf(7, nba, "2026-12-24T01:00:00Z"), "test");
  assert.equal(P.tierOf(2, nba, "2026-12-24T01:00:00Z"), null);
  assert.equal(P.tierOf(12, nfl, "2026-12-24T01:00:00Z"), "pick");
  assert.equal(P.tierOf(12), "pick", "the one-argument form changed");
});

/* The NBA record page says why its picks stopped on 2026-12-23 (owner's decision that day). */
test("record: a test-only league's report carries the day, and the page says the props after it are the test group", () => {
  const rec = { picks: [{ gameId: "g", playerId: "1", stat: "pts", side: "under", line: 20.5, price: -110, decimal: 1.909, fair: 0.5, site: 0.62, gap: 12, at: "2026-12-20T18:00:00Z", kickoff: "2026-12-21T00:00Z", outcome: "win", units: 0.909, result: 15 }] };
  const R = reportOf([rec], nba);
  assert.equal(R.testOnlySince, nba.TEST_ONLY_SINCE);
  assert.match(P.recordHtml(R), /test group/);
  assert.ok(!("testOnlySince" in reportOf([rec], nfl)));
});

/* A test-only league on Tonight's picks says so, not "nothing clears the bar" (2026-12-23). */
test("quietWhy: a league whose model is test-only says its props are the test group", () => {
  const now = Date.parse("2026-12-24T01:00:00Z");
  const L = { id: "NBA", model: nba, data: { date: "2026-12-23" }, props: { fetched: "2026-12-24T00:30:00Z", slate: "2026-12-23", count: 1, offers: { 1: {} } } };
  assert.match(P.quietWhy(L, now, () => "30 minutes ago"), /test group/);
  assert.doesNotMatch(P.quietWhy(L, now, () => "30 minutes ago"), /clears/);
  assert.match(P.quietWhy({ ...L, model: nfl }, now, () => "x"), /clears/);
});

/* 2026-12-23, NBA Phase 1: a player's minutes miss is where the books beat
 * the model (with the true minutes it would beat them; every free pre-game
 * term on file explained under 1% of the miss). For two weeks the clock has
 * ESPN's pregame view saved before each NBA tip, twice: the depth chart, the
 * injury report and the game's total and spread. Oracle: that plan, as the
 * owner approved it. */
import { pregameDue, CAPTURE } from "./clock.mjs";
test("pregameDue: each NBA game is captured once early and once late before its tip, and not after the capture ends", () => {
  const now = Date.parse("2026-12-24T00:00:00Z"), at = (m) => new Date(now + m * 60e3).toISOString();
  const games = [{ id: "a", date: at(40) }, { id: "b", date: at(12) }, { id: "c", date: at(90) }, { id: "d", date: at(-5) }, { id: "e", date: at(30), completed: true }];
  assert.deepEqual(pregameDue(now, games, new Set()), [{ id: "a", why: "early" }, { id: "b", why: "late" }]);
  assert.deepEqual(pregameDue(now, games, new Set(["a|early"])), [{ id: "b", why: "late" }], "a capture taken is not taken again");
  assert.deepEqual(pregameDue(Date.parse(CAPTURE.until) + 60e3, [{ id: "z", date: new Date(Date.parse(CAPTURE.until) + 40 * 60e3).toISOString() }], new Set()), []);
  assert.deepEqual(pregameDue(now, null, new Set()), []);
});

import { parseSummary, parseDepth, addSnapshot } from "./capture-nba-pregame.mjs";
test("capture: ESPN's summary and depth chart are kept as ids, statuses and numbers; snapshots of a game add up in one file", () => {
  const summary = {
    header: { competitions: [{ date: "2026-12-24T00:00Z", competitors: [{ id: "1", homeAway: "home", team: { abbreviation: "ATL" } }, { id: "8", homeAway: "away", team: { abbreviation: "DET" } }] }] },
    injuries: [{ team: { id: "1", abbreviation: "ATL" }, injuries: [{ status: "Out", date: "2026-12-19T21:43Z", athlete: { id: "4397183", displayName: "Aaron Wiggins" }, details: { type: "Achilles", detail: "Tendinitis", returnDate: "2027-01-10" } }] }],
    pickcenter: [{ overUnder: 219.5, spread: -2.5, details: "ATL -2.5" }],
  };
  const s = parseSummary(summary);
  assert.equal(s.start, "2026-12-24T00:00Z");
  assert.deepEqual(s.teams, [{ id: "1", team: "ATL", home: true }, { id: "8", team: "DET", home: false }]);
  assert.deepEqual(s.injuries.ATL, [{ id: "4397183", status: "Out", since: "2026-12-19T21:43Z", ret: "2027-01-10" }]);
  assert.deepEqual(s.odds, { total: 219.5, spread: -2.5, details: "ATL -2.5" });
  assert.equal(parseSummary({}).start, null, "an empty summary is not an error");
  const depth = { depthchart: [{ positions: { pg: { athletes: [{ id: "5" }, { id: "6" }] }, c: { athletes: [{ id: "9" }] } } }] };
  assert.deepEqual(parseDepth(depth), { pg: ["5", "6"], c: ["9"] });
  assert.deepEqual(parseDepth({}), {});
  let file = addSnapshot(null, "g1", s, { at: "2026-12-23T23:20:00Z", why: "early", depth: { ATL: { pg: ["5"] } } });
  file = addSnapshot(file, "g1", s, { at: "2026-12-23T23:48:00Z", why: "late", depth: { ATL: { pg: ["6"] } } });
  assert.equal(file.gameId, "g1"); assert.equal(file.snapshots.length, 2);
  assert.deepEqual(file.snapshots.map((x) => [x.why, x.toTip]), [["early", 40], ["late", 12]]);
});

/* 2026-12-23: shown chances overstated. On the settled record the model's
 * own chance ran far over what hit, more so the bigger the gap (NFL, no
 * touchdowns, gap 15+: said 71%, hit 51-55%; NBA 15+: said 68%, hit 53%).
 * The calibrated reading is the book's chance plus a share of the model's
 * difference from it: fitted on the record, NFL 0.21 to 2026-12-09 and 0.17
 * after (0.19 on all of it); for NBA's model as shipped today (pulled toward
 * the line) the best share on every offered prop is 0, the book's own. The
 * gap that makes a pick is unchanged; only the number shown changes.
 * 2026-12-28, weekly re-measure: oracle is what hit on the settled NBA
 * record logged since the pull shipped (2026-12-23T19:00Z). Fitted by log
 * loss on the props logged to 2026-12-25 (379): 0.58. Validated on those
 * logged 12-26 to 12-28 (765): Brier 0.24853 at 0 (the book's own) against
 * 0.24465 at 0.58. NFL re-measured the same week: 0.12 to 0.14, Brier
 * within 0.0001 of 0.19, so NFL stays. */
test("shownChance: the book's chance plus the league's share of the model's difference; a quote with no book chance shows the model's", () => {
  assert.deepEqual(P.SHOWN_SHRINK, { NFL: 0.19, NBA: 0.58 });
  assert.ok(Math.abs(P.shownChance({ site: 0.71, fair: 0.49 }, "NFL") - (0.49 + 0.19 * 0.22)) < 1e-12);
  assert.ok(Math.abs(P.shownChance({ site: 0.68, fair: 0.49 }, "NBA") - (0.49 + 0.58 * 0.19)) < 1e-12);
  assert.equal(P.shownChance({ site: 0.6 }, "NFL"), 0.6);
  assert.equal(P.shownChance({ site: 0.6, fair: 0.5 }, "MLB"), 0.6, "a league with no measured share shows the model's");
});

/* 2026-12-23: the record kept only the chosen book's price, so it could not
 * say how much of a pick's return came from shopping between DraftKings and
 * FanDuel and how much from the model. Oracle: the owner's ask that day,
 * "save both books' prices at logging time"; and the close of each, so the
 * same question can be asked at the start. Books the payload does not hold
 * for that prop are simply absent. */
test("logPicks: a pick keeps every book's line and prices when it is logged, and every book's at each close", () => {
  const rec = { picks: [] };
  logPicks(rec, PAYLOAD(), BOARD, fakeModel, NOW);
  const mc = rec.picks.find((p) => p.name === "Trey McBride");
  assert.deepEqual(mc.books, { draftkings: { line: 68.5, over: -115, under: -105 }, fanduel: { line: 70.5, over: -112, under: -108 } });
  const later = PAYLOAD(); later.fetched = "2026-11-29T20:55:00Z";
  later.offers["4361307"].recyds.fanduel = { line: 71.5, over: -110, under: -110, at: "x", g: "g1" };
  logPicks(rec, later, BOARD, fakeModel, Date.parse("2026-11-29T20:55:00Z"));
  assert.deepEqual(mc.books.fanduel, { line: 70.5, over: -112, under: -108 }, "the logged look was overwritten");
  assert.deepEqual(mc.closeBooks, { draftkings: { line: 68.5, over: -115, under: -105 }, fanduel: { line: 71.5, over: -110, under: -110 }, at: "2026-11-29T20:55:00Z" });
  const hb = rec.picks.find((p) => p.name === "Marvin Harrison Jr.");
  assert.ok(hb.books && hb.books.draftkings, "a one-book prop keeps that book");
});

import { watchAction, watcherNeeded, WATCH } from "./clock.mjs";
/* Oracle: GitHub's own record of 2026-12-23. Clock run 51445297643 lost its runner ("The hosted runner lost communication with the server") and ended in failure at 23:28:46Z; no scheduled clock started until a person dispatched one at 23:41Z, so the 5:00 PM MT tips missed their early pregame capture. Runs are in `gh run list` shape, newest first; `alive` is the clock's own plan() word that a game starts inside its horizon. */
test("watchAction: a clock that died while games are due is restarted; one running, queued, not needed or cancelled by a person is left alone; one that keeps failing is left for a person", () => {
  const t = (iso) => Date.parse(iso);
  const run = (id, created, status, conclusion) => ({ databaseId: id, createdAt: created, status, conclusion });
  const died = run(51445297643, "2026-12-23T21:44:34Z", "completed", "failure");
  /* The 21:52 scheduled clock stood down because the other was still running: a clean finish that says nothing about whether a clock is needed. */
  const stoodDown = run(51446735418, "2026-12-23T21:52:00Z", "completed", "success");
  const at = t("2026-12-23T23:30:00Z");
  assert.equal(watchAction([stoodDown, died], at, true), "restart", "the clock died at 23:28 with tips at 00:00 and nothing replaced it");
  assert.equal(watchAction([stoodDown, died], at, false), "stop", "no game inside the horizon: no clock is needed");
  assert.equal(watchAction([run(3, "2026-12-23T23:41:25Z", "in_progress", null), died], at, true), "wait", "a clock is running");
  assert.equal(watchAction([run(3, "2026-12-23T23:41:25Z", "queued", null), died], at, true), "wait", "a clock is about to start");
  assert.equal(watchAction([run(5, "2026-12-23T23:00:00Z", "completed", "cancelled"), died], at, true), "stop", "a person cancelled the newest clock");
  const three = [3, 2, 1].map((i) => run(i, `2026-12-23T23:${String(i * 8).padStart(2, "0")}:00Z`, "completed", "failure"));
  assert.equal(watchAction(three, at, true), "stop", `${WATCH.maxFailures} failures inside an hour: a bug, not a lost runner`);
  assert.equal(watchAction([], at, true), "restart", "no clock on record and games due");
});
test("watcherNeeded: the clock starts a watcher only when none is running or queued", () => {
  assert.equal(watcherNeeded([]), true);
  assert.equal(watcherNeeded([{ status: "completed", conclusion: "success" }]), true);
  assert.equal(watcherNeeded([{ status: "in_progress" }]), false);
  assert.equal(watcherNeeded([{ status: "queued" }]), false);
});
