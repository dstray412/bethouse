#!/usr/bin/env node
/*
 * BetHouse — capture-nba-pregame.mjs
 * ESPN's pregame view of an NBA game, saved as it stood before the tip.
 *
 *   node capture-nba-pregame.mjs --games 401910172,401910173 --why early
 *
 * WHY (2026-12-23, README "The NBA's unders, measured at the books'
 * lines" and handoff). A player's minutes miss is where the books beat
 * the model: with his true minutes the model would beat them, and every
 * free pre-game term on file explained under 1% of the miss. Whether the
 * free pregame sources can predict minutes is the question, and nobody
 * kept them: the injury report is read at board time and thrown away,
 * the depth chart never. For two weeks the game-day clock starts this
 * twice a game (clock.mjs pregameDue): about 45 minutes and about 15
 * minutes before the tip.
 *
 * WHAT IS KEPT, a file a game, nba-pregame/<slate day>/<game id>.json:
 * per snapshot the depth chart of both teams (athlete ids by position,
 * ESPN's order), the injury report for both (id, status, since, return
 * date) and the game's total and spread. ESPN's summary has no starters
 * before the tip; its depth chart's first name per position is its
 * projected lineup. Who actually started and played is the box score,
 * already in nba-history.json.
 *
 * It fetches, writes and does nothing else: no model, no board.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const SITE = "https://site.api.espn.com/apis/site/v2/sports/basketball/nba";
export const OUT_DIR = "nba-pregame";

/** The parts of ESPN's game summary the study needs. Pure; an empty or odd payload gives empty parts, not an error. */
export function parseSummary(d) {
  const comp = d && d.header && Array.isArray(d.header.competitions) ? d.header.competitions[0] : null;
  const teams = comp && Array.isArray(comp.competitors) ? comp.competitors.map((c) => ({ id: String(c.id), team: c.team && c.team.abbreviation, home: c.homeAway === "home" })) : [];
  const injuries = {};
  for (const t of (d && d.injuries) || []) {
    const team = t && t.team && t.team.abbreviation;
    if (!team) continue;
    injuries[team] = (t.injuries || []).filter((i) => i && i.athlete && i.athlete.id).map((i) => ({
      id: String(i.athlete.id), status: i.status || null, since: i.date || null, ret: (i.details && i.details.returnDate) || null,
    }));
  }
  const pc = d && Array.isArray(d.pickcenter) ? d.pickcenter[0] : null;
  return {
    start: comp && comp.date ? comp.date : null,
    teams,
    injuries,
    odds: pc ? { total: pc.overUnder ?? null, spread: pc.spread ?? null, details: pc.details ?? null } : null,
  };
}

/** A team's depth chart as athlete ids by position, ESPN's order. Pure. */
export function parseDepth(d) {
  const chart = d && Array.isArray(d.depthchart) ? d.depthchart[0] : null;
  const out = {};
  for (const [pos, v] of Object.entries((chart && chart.positions) || {})) out[pos] = ((v && v.athletes) || []).map((a) => String(a.id));
  return out;
}

/** The game's file with one more snapshot: `toTip` is the minutes from the snapshot to the start. Pure. */
export function addSnapshot(file, gameId, s, { at, why, depth }) {
  const f = file && file.gameId === String(gameId) ? file : { gameId: String(gameId), start: s.start, teams: s.teams, snapshots: [] };
  const toTip = s.start ? Math.round((Date.parse(s.start) - Date.parse(at)) / 60000) : null;
  f.snapshots.push({ at, why, toTip, depth, injuries: s.injuries, odds: s.odds });
  return f;
}

/** The slate day a start belongs to: the US day, eight hours behind UTC, as the boards name it. */
const slateDay = (iso) => new Date(Date.parse(iso) - 8 * 3600e3).toISOString().slice(0, 10);

async function getJSON(url) {
  const r = await fetch(url, { headers: { "user-agent": "bethouse" } });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.json();
}

async function main() {
  const args = process.argv.slice(2);
  const flag = (f) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : null; };
  const ids = String(flag("--games") || "").split(",").map((x) => x.trim()).filter(Boolean);
  const why = flag("--why") || "manual";
  if (!ids.length) { console.log("no games given"); return; }
  for (const id of ids) {
    try {
      const at = new Date().toISOString();
      const s = parseSummary(await getJSON(`${SITE}/summary?event=${encodeURIComponent(id)}`));
      if (!s.start || !s.teams.length) { console.log(`${id}: no summary yet`); continue; }
      const depth = {};
      for (const t of s.teams) {
        try { depth[t.team] = parseDepth(await getJSON(`${SITE}/teams/${encodeURIComponent(t.id)}/depthcharts`)); }
        catch (e) { console.log(`${id}: no depth chart for ${t.team} (${e.message})`); }
      }
      const file = path.join(DIR, OUT_DIR, slateDay(s.start), `${id}.json`);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      const prev = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : null;
      fs.writeFileSync(file, JSON.stringify(addSnapshot(prev, id, s, { at, why, depth })) + "\n");
      console.log(`${id}: ${why} snapshot, ${[...s.teams].sort((x, y) => x.home - y.home).map((t) => t.team).join(" @ ")}`);
    } catch (e) { console.log(`${id}: failed (${e.message})`); }
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => { console.error(e.message); process.exit(1); });
}
