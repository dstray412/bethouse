/* tonight-picks.js — Tonight's picks, arranged for how likely each one is to hit.
 *
 * The owner reads Tonight for what is most likely to hit, not for the
 * biggest gap, so the home page sorts, groups and suggests by hit chance.
 * "Most likely" orders by the displayed calibrated hit chance (props.js
 * shownChance), highest first, so the numbers on screen are in order.
 * The suggested parlays keep their 70–80% model-chance pool.
 *
 * Pure functions over the rows props.js slate() returns; nothing here
 * fetches, stores or touches the page.
 */
(function (root, factory) {
  const props = root.BetHouseProps || (typeof require === "function" ? require("./props.js") : null);
  const api = factory(props);
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.BetHouseTonightPicks = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (P) {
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

  const UNIT_SHORT = {
    recyds: "yds", rushyds: "yds", passyds: "yds", rushrec: "yds",
    recs: "rec", pts: "pts", reb: "reb", ast: "ast", tpm: "3pm", pra: "pra", pr: "pr", pa: "pa", td: "",
  };
  const UNIT_WORD = {
    recyds: "yards", rushyds: "yards", passyds: "yards", rushrec: "yards",
    recs: "receptions", pts: "points", reb: "rebounds", ast: "assists", tpm: "threes",
  };

  const chance = (r) => (r && r.q && typeof r.q.site === "number" ? r.q.site : 0);

  /** The calibrated hit chance Tonight displays, via props.js shownChance (falls back to raw model chance). */
  function displayedChance(r) {
    if (!r || !r.q) return 0;
    if (P && typeof P.shownChance === "function") {
      const s = P.shownChance(r.q, r.league);
      if (typeof s === "number" && isFinite(s)) return s;
    }
    return chance(r);
  }

  /** Legacy band helper kept exported: 0 for 70–80%, 1 for 60–70%, 2 for 80%+, 3 for 40–60%, 4 for under 40%. */
  function hitBand(c) {
    if (c >= 0.70 && c < 0.80) return 0;
    if (c >= 0.60 && c < 0.70) return 1;
    if (c >= 0.80) return 2;
    if (c >= 0.40) return 3;
    return 4;
  }

  const byHit = (a, b) => displayedChance(b) - displayedChance(a) || chance(b) - chance(a) || ((b.q && b.q.gap) || 0) - ((a.q && a.q.gap) || 0);
  const byGap = (a, b) => ((b.q && b.q.gap) || 0) - ((a.q && a.q.gap) || 0);

  /** A copy of the rows in the asked order: "hit" (most likely to hit, by displayed chance) or "gap" (biggest gap). */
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
   * the order of their first row. A player with five picks is one row.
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

  /** The games and prop types present, for the filter menus. */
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

  function fmtStat(stat, v, M) {
    if (v == null || !isFinite(v)) return "—";
    const st = M && M.STATS && M.STATS[stat];
    const dp = st && st.decimals != null ? st.decimals : (stat === "recs" || stat === "tpm" ? 1 : 0);
    return dp ? Number(v).toFixed(dp) : String(Math.round(v));
  }

  /**
   * Detail view data for one Tonight pick: side-aware reasoning, counterpoint,
   * projection/line/book summary, and up to 10 recent games oldest to newest.
   */
  function detailOf(r, data) {
    const q = r.q, p = r.p, M = r.model || null, stat = r.stat;
    const isTd = stat === "td", under = q.side === "under";
    const ST = M && M.STATS && M.STATS[stat] ? M.STATS[stat] : null;
    const statLabel = isTd ? "touchdowns" : String((ST && ST.label) || stat).toLowerCase();
    const unitShort = UNIT_SHORT[stat] != null ? UNIT_SHORT[stat] : (ST && ST.unit ? ST.unit : "");
    const unitWord = UNIT_WORD[stat] || (ST && ST.unit) || statLabel;

    /* Last 10 games, oldest to newest, with hit flag for the picked side. */
    const rec = Array.isArray(p && p.recent) ? p.recent.slice(0, 10).reverse() : [];
    const vals = isTd
      ? rec.map((row) => Number(row[6]) || 0)
      : (M && typeof M.recentValues === "function" ? M.recentValues(stat, rec) : []);
    const games10 = rec.map((row, i) => {
      const val = Number(vals[i]) || 0;
      const hit = isTd ? (under ? val < 1 : val >= 1) : (under ? val < q.line : val > q.line);
      return { opp: String(row[1] || ""), val, hit };
    });

    const reasons = [];
    let counterpoint = null;

    if (isTd) {
      if (p && p.games > 0 && p.tds != null) {
        reasons.push("Scored " + p.tds + " touchdown" + (p.tds === 1 ? "" : "s") + " in " + p.games + " games.");
      }
      const tdHits = games10.filter((g) => g.hit).length;
      if (games10.length >= 2 && tdHits >= 2 && !under) {
        reasons.push("Scored in " + tdHits + " of his last " + games10.length + " games.");
      }
      if (isFinite(q.site) && isFinite(q.fair)) {
        reasons.push("Model rate " + Math.round(100 * q.site) + "% against the book's " + Math.round(100 * q.fair) + "%.");
      }
    } else {
      if (isFinite(q.exp) && isFinite(q.line)) {
        const diff = Math.abs(q.exp - q.line);
        const fDiff = diff >= 10 ? (Math.round(diff * 10) / 10).toFixed(1).replace(/\.0$/, "") : diff.toFixed(1);
        if (under && q.exp < q.line) {
          reasons.push("Projected " + fmtStat(stat, q.exp, M) + " " + statLabel + ", " + fDiff + " below the " + q.line + " line.");
        } else if (!under && q.exp > q.line) {
          reasons.push("Projected " + fmtStat(stat, q.exp, M) + " " + statLabel + ", " + fDiff + " above the " + q.line + " line.");
        }
      }
      if (M && typeof M.statTotal === "function" && p && p.games > 0) {
        const avg = M.statTotal(stat, p) / p.games;
        const opps = (stat === "recs" && M.DEFAULTS && M.DEFAULTS.receivingStat === "recs")
          ? null
          : (typeof M.statOpportunity === "function" ? M.statOpportunity(stat, p) : null);
        const oppWord = (ST && ST.opportunityWord) || (ST && ST.opportunity === "receiving" ? "targets"
          : ST && ST.opportunity === "carries" ? "carries"
          : ST && ST.opportunity === "touches" ? "touches" : "attempts");
        reasons.push("Averages " + fmtStat(stat, avg, M) + " " + unitWord + " a game" +
          (opps != null && isFinite(opps) ? " on " + (opps / p.games).toFixed(1) + " " + oppWord : "") +
          " over " + p.games + " games.");
      }
      const hits = games10.filter((g) => g.hit).length;
      if (games10.length >= 4 && hits / games10.length >= 0.6) {
        reasons.push((under ? "Stayed under " : "Cleared ") + q.line + " in " + hits + " of his last " + games10.length + " games.");
      } else if (games10.length >= 2 && games10[games10.length - 1].hit && games10[games10.length - 2].hit) {
        const a = games10[games10.length - 2].val, b = games10[games10.length - 1].val;
        reasons.push("Last two games: " + fmtStat(stat, a, M) + " and " + fmtStat(stat, b, M) + " " + statLabel + ".");
      }
      const allow = M && typeof M.allowOf === "function" && data && data.teamFactors && p && p.opp
        ? M.allowOf(data.teamFactors, p.opp, stat) : null;
      if (allow != null && isFinite(allow)) {
        const pctDiff = Math.round(Math.abs(allow - 1) * 100);
        if (pctDiff >= 5) {
          const line = p.opp + " gives up " + pctDiff + "% " + (allow > 1 ? "more" : "fewer") + " " + statLabel + " than average.";
          if ((under && allow < 1) || (!under && allow > 1)) reasons.push(line);
          else counterpoint = line;
        }
      }
    }

    return {
      side: q.side,
      isTd,
      heading: isTd ? (under ? "Why not to score" : "Why to score") : (under ? "Why the under" : "Why the over"),
      shownChance: displayedChance(r),
      bookChance: q.fair,
      modelChance: q.site,
      line: q.line,
      exp: q.exp,
      statLabel,
      unitShort,
      projLabel: isTd ? "Model chance" : "Projection",
      projText: isTd ? Math.round(100 * q.site) + "%" : (fmtStat(stat, q.exp, M) + (unitShort ? " " + unitShort : "")),
      reasons,
      counterpoint,
      games10,
    };
  }

  return { LEG_LO, LEG_HI, SLIP_SIZES, SHEET_KEYS, displayedChance, hitBand, sortRows, filterRows, groupByPlayer, options, gameKey, formOf, matchupOf, legScore, suggestSlips, detailOf };
});
