#!/usr/bin/env node
/*
 * BetHouse — experiment-nba-absent.mjs
 * What is the teammate-out term worth with what the board KNEW, against
 * what the replay knows?
 *
 *   node experiment-nba-absent.mjs
 *
 * WHY THIS EXISTS
 * ---------------
 * backtest-nba.mjs measures the term (nba.js, "A TEAMMATE OUT") with
 * hindsight: who sat is read off each game's own box score. The board
 * has the injury report, and ESPN serves no dated history of one. But
 * every board build is committed, and each row of nba-data.js carries
 * the status the report gave that player at that hour. So git is the
 * archive: this reads every committed build, takes for each game the
 * first build that listed it and the last one before its tip, and
 * prices the same player-games three ways:
 *
 *   hindsight     who is in the rotation and not in the box score
 *   last build    who that build's report ruled out (Out, doubtful,
 *                 suspended: nba.js availability)
 *   first build   the same, at the first build that had the game
 *
 * each against the model with the term off, on fixed lines, every prop
 * together, with whole games resampled for the interval. It also prints
 * how much of what sat the report had named.
 *
 * A LITTLE LESS THAN THE BOARD KNEW. A build's rows are the players the
 * board listed, so a rotation player the report ruled out who had no
 * row (under five games on file) is missing here and was not missing to
 * the board. The two report figures are a floor.
 *
 * ONE WINDOW. The builds start 2026-11-24. Until they span a second
 * season's worth this is a check on the replay, not a fit: the strength
 * is the replay's, chosen with hindsight under the rule. Rerun it as the
 * history grows. It makes no requests.
 */
import { readFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import nba from "./nba.js";
import { walk, contextFor, poolEntries, HISTORY_FILE, NBA } from "./fetch-nba.mjs";

if (!existsSync(HISTORY_FILE)) { console.error(`No ${HISTORY_FILE}. Run: node fetch-nba.mjs --history --seasons 2024,2025,2026,2027`); process.exit(1); }
const games = JSON.parse(readFileSync(HISTORY_FILE, "utf8")).games;
const STATS = Object.keys(nba.STATS), MULTS = [0.6, 0.8, 1.0, 1.25, 1.6];
const OFF = Object.fromEntries(STATS.map((s) => [nba.STATS[s].vacKey, 0]));
const PLAIN = { minDecay: null, ...OFF };
for (const s of STATS) { PLAIN[nba.STATS[s].decayKey] = 1; PLAIN[nba.STATS[s].oppShrinkKey] = 0; PLAIN[nba.STATS[s].homeKey] = 0; }
const REF = nba.bind(PLAIN);

/* Every committed build: when it was made, the games on it, and who the report ruled out. */
const git = (args) => execFileSync("git", args, { encoding: "utf8", maxBuffer: 64e6 });
const builds = [];
for (const sha of git(["log", "--format=%H", "--", NBA.dataFile]).trim().split("\n").filter(Boolean)) {
  let D;
  try { D = JSON.parse(git(["show", `${sha}:${NBA.dataFile}`]).match(/=\s*(\{[\s\S]*\});?\s*$/)[1]); } catch { continue; }
  if (!D || !Array.isArray(D.players) || !D.injuriesAt) continue;
  builds.push({ at: D.generated, games: new Set((D.games || []).map((g) => String(g.id))), out: new Set(D.players.filter((p) => nba.availability(p.status) === "out").map((p) => String(p.id))) });
}
builds.sort((a, b) => String(a.at).localeCompare(String(b.at)));
if (!builds.length) { console.error("No committed build of the board carries an injury report."); process.exit(1); }
const knownFor = (g) => { const b = builds.filter((x) => x.games.has(String(g.id)) && x.at < g.date); return b.length ? { first: b[0], last: b[b.length - 1] } : null; };

const SOURCES = ["hindsight", "last build before the tip", "first build with the game"];
const rows = [], lead = [];
const cover = { sat: 0, first: 0, last: 0, listed: 0, listedPlayed: 0 };
const held = Object.fromEntries(STATS.map((s) => [s, []]));
const FROM = String(builds[0].at).slice(0, 10).replace(/-/g, "");
/* The pools want a season behind them; the absences are fed from the first cached game either way. */
for (const d of walk(games, nba, { from: `${Number(FROM.slice(0, 4)) - 1}1001` })) {
  if (d.day >= FROM) {
    const tonight = new Map();
    for (const g of d.games) {
      const kn = knownFor(g);
      if (!kn) continue;
      lead.push((Date.parse(g.date) - Date.parse(kn.last.at)) / 3600e3);
      for (const team of [g.home.team, g.away.team]) {
        const played = new Set(g.players.filter((p) => p.team === team).map((p) => String(p.id)));
        for (const m of d.absent.group(team)) {
          const sat = !played.has(m.id), listed = kn.last.out.has(m.id);
          if (sat) { cover.sat += m.min; if (listed) cover.last += m.min; if (kn.first.out.has(m.id)) cover.first += m.min; }
          if (listed) { cover.listed += m.min; if (!sat) cover.listedPlayed += m.min; }
        }
        tonight.set(`${g.id}|${team}`, [d.absent.ratio(team, (id) => !played.has(id)), d.absent.ratio(team, (id) => kn.last.out.has(id)), d.absent.ratio(team, (id) => kn.first.out.has(id))]);
      }
    }
    for (const stat of STATS) {
      const e = held[stat].slice(-nba.DEFAULTS.poolKeep), pool = nba.sortedPool(e.map((x) => x.exp), e.map((x) => x.ratio), stat);
      if (!nba.poolSize(pool)) continue;
      for (const g of d.games) for (const p of g.players) {
        const r = tonight.get(`${g.id}|${p.team}`), rec = d.lines.players.get(p.id);
        if (!r || !rec) continue;
        const ctx = (vac) => contextFor(nba, d.lines.teamFactors, g, p, stat, vac);
        const ref = REF.statEligible(stat, rec, null, ctx());
        if (!ref) continue;
        /* Variant 0 is the term off; then one per source. */
        const exps = [nba.projectedStat(stat, rec, OFF, ctx())].concat(r.map((x) => nba.projectedStat(stat, rec, null, ctx(d.absent.change(String(p.id), x))))).map((y) => y.exp);
        const reads = exps.map((x) => nba.poolReads(pool, x)), actual = nba.gameValue(stat, p);
        for (const m of MULTS) {
          const line = nba.lineFor(ref.exp, m), probs = exps.map((x, i) => nba.empiricalOver(x, line, reads[i]));
          /* Like the replay: a line nothing can be read off for is not graded, for any variant. */
          if (probs.every((q) => q != null)) rows.push({ g: g.id, a: actual > line ? 1 : 0, p: probs });
        }
      }
    }
  }
  for (const stat of STATS) for (const g of d.games) for (const en of poolEntries(stat, g, d.lines, nba)) held[stat].push(en);
}

/* Game-resampled interval: a player's five props and five lines are one night, not twenty-five witnesses. */
let seed = 11;
const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) / 4294967296; };
const byGame = new Map();
for (const r of rows) { if (!byGame.has(r.g)) byGame.set(r.g, []); byGame.get(r.g).push(r); }
const clusters = [...byGame.values()];
const delta = (rs, i) => rs.reduce((t, r) => t + (r.p[i] - r.a) ** 2 - (r.p[0] - r.a) ** 2, 0) / rs.length;
const pct = (a, b) => (b > 0 ? (100 * a / b).toFixed(0) + "%" : "n/a");
lead.sort((a, b) => a - b);

console.log(`NBA, a teammate out: ${builds.length} committed builds with a report, ${String(builds[0].at).slice(0, 10)} to ${String(builds[builds.length - 1].at).slice(0, 10)}; ${clusters.length} games with a build before the tip.`);
console.log(`Strength ${STATS.map((s) => nba.DEFAULTS[nba.STATS[s].vacKey]).join("/")}, rotation ${nba.DEFAULTS.vacMinutes}+ minutes in the team's last ${nba.DEFAULTS.vacRecent} games.`);
if (!rows.length) { console.log("No graded rows: the cache holds no finished game a build listed."); process.exit(0); }
console.log(`\nThe last build before a tip was ${lead[Math.floor(lead.length / 2)].toFixed(1)} hours ahead of it at the median, ${lead[Math.floor(lead.length * 0.9)].toFixed(1)} at the 90th percentile.`);
console.log(`Of the rotation minutes that sat, the report had ruled out ${pct(cover.first, cover.sat)} at the first build and ${pct(cover.last, cover.sat)} at the last.`);
console.log(`Of the rotation minutes it had ruled out at the last build, ${pct(cover.listedPlayed, cover.listed)} played.`);
console.log(`\n${rows.length} graded lines, every prop, fixed lines. Brier against the term off, in ten-thousandths (negative is better), 95% by whole games:`);
SOURCES.forEach((name, k) => {
  const i = k + 1, boot = [];
  for (let b = 0; b < 1000; b++) { const sample = []; for (let j = 0; j < clusters.length; j++) sample.push(...clusters[Math.floor(rnd() * clusters.length)]); boot.push(delta(sample, i)); }
  boot.sort((x, y) => x - y);
  console.log(`  ${name.padEnd(28)}${(1e4 * delta(rows, i)).toFixed(1).padStart(7)}   [${(1e4 * boot[25]).toFixed(1)}, ${(1e4 * boot[975]).toFixed(1)}]`);
});
console.log(`\nThe record keeps a player's first prediction, so the first build is what the record will show. One window: a check on the replay, not a fit.\n`);
