/* tonight-picks.js — Tonight's picks, arranged for how likely each one is to hit.
 *
 * The owner reads Tonight for what is most likely to hit, not for the
 * biggest gap, so the home page sorts, groups and suggests by the model's
 * chance. The order of the "Most likely to hit" sort follows the NFL prop
 * record (nfl-props-record/*.json, picks at a gap of 10+): picks the model
 * gave 70–80% hit most often, 80%+ hit less often, so 80%+ comes after
 * 60–70%. The suggested parlays are built from that 70–80% range.
 *
 * Pure functions over the rows props.js slate() returns; nothing here
 * fetches, stores or touches the page.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.BetHouseTonightPicks = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const LEG_LO = 0.70, LEG_HI = 0.80;
  const SLIP_SIZES = [3, 3, 2];
  const SOFT = 10;        /* an over's opponent is a soft spot when it allows the 10th-most or more */
  const STINGY_FROM = 23; /* an under's opponent is stingy when it allows the 10th-fewest or less (rank 23 of 32) */

  /* Which defence-sheet lines a stat reads, by position (the same map the Parlays page uses). */
  const SHEET_KEYS = {
    recyds: { WR: ["recYdsWR"], TE: ["recYdsTE"], RB: ["recYdsRB"], "*": [] },
    recs: { WR: ["recsWR"], TE: ["recsTE"], RB: ["recsRB"], "*": [] },
    rushyds: { "*": ["rushYds"] },
    passyds: { "*": ["passYds"] },
    rushrec: { WR: ["rushYds", "recYdsWR"], TE: ["rushYds", "recYdsTE"], RB: ["rushYds", "recYdsRB"], "*": ["rushYds"] },
  };

  const chance = (r) => (r && r.q && typeof r.q.site === "number" ? r.q.site : 0);

  /** 0 for 70–80%, 1 for 60–70%, 2 for 80%+, 3 for 40–60%, 4 for under 40%. */
  function hitBand(c) {
    if (c >= 0.70 && c < 0.80) return 0;
    if (c >= 0.60 && c < 0.70) return 1;
    if (c >= 0.80) return 2;
    if (c >= 0.40) return 3;
    return 4;
  }

  /* The band order is measured on the NFL record only. The NBA record shows no drop above 80%, so an NBA row is
   * banded by its chance alone: 60%+ shares the top band with the NFL's 70–80% and sorts by chance within it. */
  const bandOf = (r) => {
    const c = chance(r);
    if (r.league === "NFL") return hitBand(c);
    return c >= 0.60 ? 0 : c >= 0.40 ? 3 : 4;
  };
  const byHit = (a, b) => bandOf(a) - bandOf(b) || chance(b) - chance(a) || (b.q.gap || 0) - (a.q.gap || 0);
  const byGap = (a, b) => (b.q.gap || 0) - (a.q.gap || 0);

  /** A copy of the rows in the asked order: "hit" (most likely to hit) or "gap" (biggest gap, the old default). */
  function sortRows(rows, mode) {
    return (rows || []).slice().sort(mode === "gap" ? byGap : byHit);
  }

  const gameKey = (r) => [String(r.p.team), String(r.p.opp || "")].sort().join("|");
  const playerKey = (r) => String(r.league || "") + ":" + String(r.p.id);

  /**
   * Search, game and prop filters. `q` matches the player's name, his team
   * or his opponent, case-insensitively; `game` is a gameKey, `prop` a stat.
   * "all" or "" means no filter.
   */
  function filterRows(rows, f) {
    const o = f || {}, q = String(o.q || "").trim().toLowerCase();
    return (rows || []).filter((r) => {
      if (o.game && o.game !== "all" && gameKey(r) !== o.game) return false;
      if (o.prop && o.prop !== "all" && r.stat !== o.prop) return false;
      if (q && (String(r.p.name) + " " + String(r.p.team) + " " + String(r.p.opp || "")).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
  }

  /**
   * One group a player, each group's rows in the asked order, groups in
   * the order of their first row. A player with five picks is one card.
   */
  function groupByPlayer(rows, mode) {
    const map = new Map();
    for (const r of sortRows(rows, mode)) {
      const k = playerKey(r);
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(r);
    }
    return [...map.values()].map((g) => ({ key: playerKey(g[0]), lead: g[0], others: g.slice(1) }));
  }

  /** The games and prop types present, for the two filter menus. */
  function options(rows) {
    const games = new Map(), props = new Set();
    for (const r of rows || []) {
      const k = gameKey(r);
      if (!games.has(k)) games.set(k, String(r.p.team) + " vs " + String(r.p.opp || ""));
      props.add(r.stat);
    }
    return {
      games: [...games].map(([id, label]) => ({ id, label })).sort((a, b) => a.label.localeCompare(b.label)),
      props: [...props].sort(),
    };
  }

  /** How many of his recent games landed on the picked side; null with no log. */
  function formOf(r) {
    const rec = r && r.q && r.q.recent;
    if (!rec || !(rec.n > 0)) return null;
    const hits = r.q.side === "under" ? rec.n - rec.hits : rec.hits;
    return { hits, n: rec.n, rate: hits / rec.n };
  }

  /**
   * The matchup on the defence sheet, as support for the picked side:
   * for an over, the line where the opponent allows the most (low rank);
   * for an under, the line where it allows the least (high rank).
   * `supports` is true when that is a top-10 soft spot (over) or a
   * bottom-10 stingy defence (under). Null without a sheet line.
   */
  function matchupOf(r, sheet) {
    const t = sheet && sheet.teams && sheet.teams[r.p.opp], stats = sheet && sheet.stats, map = SHEET_KEYS[r.stat];
    if (!t || !stats || !map) return null;
    const keys = (map[r.p.pos] || map["*"]).filter((k) => t[k] && t[k].rank >= 1 && stats[k]);
    if (!keys.length) return null;
    const under = r.q.side === "under";
    const field = (k) => (t[k].of != null ? t[k].of : 32);
    let best = null;
    for (const k of keys) {
      const rank = t[k].rank;
      if (!best || (under ? rank > best.rank : rank < best.rank)) best = { key: k, label: stats[k].label, rank, of: field(k) };
    }
    best.supports = under ? best.rank >= best.of - (32 - STINGY_FROM) : best.rank <= SOFT;
    best.side = under ? "under" : "over";
    return best;
  }

  /** Recent form (0–1) plus 0.25 when the matchup supports the side, plus the model's chance as a small tiebreak. */
  function legScore(r, sheet) {
    const f = formOf(r), m = matchupOf(r, sheet);
    return (f ? f.rate : 0.5) + (m && m.supports ? 0.25 : 0) + 0.1 * chance(r);
  }

  /**
   * Up to three suggested NFL parlays. Legs are picks the model gives
   * 70–80%, touchdowns left out, one prop a player (his best-scoring),
   * ranked by leg score. Slips take 3, 3 and 2 legs in turn from the top,
   * and no player or game is used twice across the slips. A slip that
   * cannot be filled with 2 legs is dropped.
   */
  function suggestSlips(rows, sheet, opts) {
    const o = opts || {}, sizes = o.sizes || SLIP_SIZES;
    const pool = (rows || []).filter((r) => r && r.league === "NFL" && r.tier === "pick" && r.stat !== "td" && r.game &&
      chance(r) >= LEG_LO && chance(r) < LEG_HI);
    const best = new Map();
    for (const r of pool) {
      const k = playerKey(r), s = legScore(r, sheet);
      const cur = best.get(k);
      if (!cur || s > cur.score || (s === cur.score && chance(r) > chance(cur.row))) best.set(k, { row: r, score: s });
    }
    const ranked = [...best.values()].sort((a, b) => b.score - a.score || chance(b.row) - chance(a.row) || String(a.row.p.name).localeCompare(String(b.row.p.name)));
    const usedGames = new Set(), slips = [];
    let at = 0;
    for (const size of sizes) {
      const legs = [];
      const takenGames = new Set();
      while (at < ranked.length && legs.length < size) {
        const c = ranked[at++];
        const g = String(c.row.game.id);
        if (usedGames.has(g) || takenGames.has(g)) continue;
        takenGames.add(g);
        legs.push(c.row);
      }
      if (legs.length < 2) break;
      takenGames.forEach((g) => usedGames.add(g));
      slips.push({ legs, all: legs.reduce((a, r) => a * chance(r), 1) });
    }
    return slips;
  }

  return { LEG_LO, LEG_HI, SLIP_SIZES, SHEET_KEYS, hitBand, sortRows, filterRows, groupByPlayer, options, gameKey, formOf, matchupOf, legScore, suggestSlips };
});
