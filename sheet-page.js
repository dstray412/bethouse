/* sheet-page.js — the cheat sheets: for each open NFL game, what its two
 * defences allow most and what its two offences do most. They were a
 * page a side until 2026-12-10; now they are the teams page's By game
 * view (teams-page.js draws a `gameHtml` card a game), the home's strip
 * (`miniHtml`) and the list on a game's drawer and preview (`listHtml`).
 *
 * The sheet itself is computed by the fetcher (fetch-football.mjs,
 * teamSheet) from this season's box scores and ships in nfl-data.js as
 * `defence` and `offence`: per team, each stat's value, how many games
 * it covers and its rank among the teams from the top end (1 the most,
 * or for takeaways, turnovers and a defence's sacks the fewest). This page lists, per
 * game, the lines ranked in the top five, both sides merged by rank, so
 * a reader sees at once where each is most generous, or most prolific.
 * The caveat says what the model takes from a defence and from an
 * offence. A line from a single game is marked
 * "1g"; a line ranked among fewer than the field says of how many.
 * Descriptive, like the teams page: the model prices a defence through
 * its own fitted allowances (full strength on the touchdown chance and
 * the game line, half strength on rushing and passing yards, none on
 * the other counting props), and the caveat says so.
 *
 * Pure in the way record-page.js is: `lines`/`gameLines`/`slate` are
 * arithmetic over the data, the *Html functions are markup, and the
 * pages that show them do the writing.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.BetHouseSheetPage = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const SHOWN = 5;
  const ord = (n) => { const s = ["TH", "ST", "ND", "RD"], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };

  /** One side's lines ranked in the top `max` places, in rank order then by label. */
  function lines(sheet, team, max) {
    const cut = max || SHOWN;
    const t = sheet && sheet.teams && sheet.teams[team], stats = sheet && sheet.stats;
    if (!t || !stats) return [];
    const out = [];
    for (const key of Object.keys(stats)) {
      const c = t[key];
      if (!c || !(c.rank >= 1) || c.rank > cut) continue;
      out.push({ rank: c.rank, team, key, label: stats[key].label, kind: stats[key].kind, soft: stats[key].soft, v: c.v, n: c.n, one: c.n === 1, of: c.of != null && sheet.field != null && c.of !== sheet.field ? c.of : null });
    }
    return out.sort((a, b) => a.rank - b.rank || a.label.localeCompare(b.label));
  }

  /** Both teams' lines, merged by rank; on a tie the away team first, as the head reads. */
  function gameLines(sheet, game, max) {
    const away = lines(sheet, game.away, max).map((l, i) => ({ ...l, where: 0, i })), home = lines(sheet, game.home, max).map((l, i) => ({ ...l, where: 1, i }));
    return away.concat(home).sort((a, b) => a.rank - b.rank || a.where - b.where || a.i - b.i);
  }

  /* A value that is not a number prints as a dash rather than throwing the whole page to "Loading…". */
  /** One line's markup, shared by the sheet cards and the home's strip: a side pill only when asked for. */
  function lineHtml(l, sideTag) {
    return "<li>" + (sideTag ? '<span class="side ' + sideTag + '">' + (sideTag === "d" ? "D" : "O") + "</span>" : "") +
      '<span class="rk' + (l.rank === 1 ? " r1" : "") + '">' + (l.rank === 1 ? (l.soft === "fewest" ? "FEWEST" : "MOST") : ord(l.rank)) + "</span>" +
      '<b class="tm">' + esc(l.team) + '</b> <span class="st">' + esc(l.label) + (l.of ? ' <small>of ' + esc(l.of) + "</small>" : "") + '</span><span class="v">' + (l.one ? "<small>1g</small>" : "") + esc(fmt(l)) + "</span></li>";
  }
  /** A card's head: the two marks and codes, away at home, and the kickoff when the caller has one. */
  function headHtml(game, helpers, when) {
    const h = helpers || {}, F = h.faces || null, league = h.league || "NFL";
    const mark = (t) => (F ? F.mark(league, t, 22) : "");
    return '<header class="shead"><span class="sat">' + mark(game.away) + "<b>" + esc(game.away) + '</b><span class="at">@</span>' + mark(game.home) + "<b>" + esc(game.home) + "</b></span>" + (when ? '<span class="gtime">' + esc(when) + "</span>" : "") + "</header>";
  }
  const stripeOf = (game, helpers) => { const T = helpers && helpers.teams; const s = T ? T.stripe((helpers && helpers.league) || "NFL", game.away, game.home) : ""; return s ? '<span class="gstripe" style="background:' + esc(s) + '"></span>' : ""; };

  const fmt = (l) => { const v = Number(l.v); if (!isFinite(v)) return "—"; return l.kind === "total" ? String(Math.round(v)) : l.kind === "pct" ? v.toFixed(1) + "%" : l.kind === "rate" ? v.toFixed(2) : v.toFixed(1); };

  /** The open games in kickoff order: two teams, not played, not yet kicked off. */
  function slate(games, now) {
    const t = now || Date.now();
    return (Array.isArray(games) ? games : []).filter((g) => g && g.home && g.away && !g.completed && Date.parse(g.date) > t).sort((a, b) => String(a.date).localeCompare(String(b.date)));
  }

  /**
   * The bare list for one game from BOTH sheets (a defence's and an
   * offence's side by side, each tagged D or O), the home card's and
   * the board drawer's one renderer. With no `limit` every top-five line
   * shows; with one, each side keeps its single best line, so one
   * side's run of first places cannot push the other off, and the rest
   * fill by rank, the defence first on a tie, so a fifth place never
   * displaces a first except to keep a side on. A `limit` of 0 or none
   * is no cap. Returns the markup and how many lines the cap cut; "" and
   * 0 when neither sheet has a line.
   */
  function listHtml(defSheet, offSheet, game, limit) {
    const tag = (sheet, side) => (sheet ? gameLines(sheet, game).map((l, i) => ({ ...l, sideTag: side, order: side === "d" ? 0 : 1, i })) : []);
    const byRank = (a, b) => a.rank - b.rank || a.order - b.order || a.where - b.where || a.i - b.i;
    const d = tag(defSheet, "d"), o = tag(offSheet, "o");
    const all = d.concat(o);
    let list;
    if (limit && limit < all.length) {
      const first = d.slice(0, 1).concat(o.slice(0, 1));
      const rest = d.slice(1).concat(o.slice(1)).sort(byRank);
      list = first.concat(rest).slice(0, limit).sort(byRank);
    } else list = all.sort(byRank);
    if (!list.length) return { html: "", cut: 0 };
    return { html: '<ul class="slines">' + list.map((l) => lineHtml(l, l.sideTag)).join("") + "</ul>", cut: all.length - list.length };
  }

  /**
   * The teams page's card for one game: the head with the kickoff, every
   * top-five line of both sheets (listHtml, uncapped), then `extra`, the
   * caller's own markup (the matchup lines, the link to the preview),
   * printed as given. "" when there is neither a line nor an extra.
   * `helpers`: faces, teams, league.
   */
  function gameHtml(defSheet, offSheet, game, helpers, extra) {
    const list = listHtml(defSheet, offSheet, game);
    if (!list.html && !extra) return "";
    const when = game.date && isFinite(Date.parse(game.date)) ? new Date(game.date).toLocaleString(undefined, { weekday: "short", hour: "numeric", minute: "2-digit" }) : "";
    return '<section class="scard duo">' + stripeOf(game, helpers) + headHtml(game, helpers, when) + list.html + (extra || "") + "</section>";
  }

  /**
   * The home's compact card for one game: listHtml at `limit` (four by
   * default) under the card's head, with a count of the lines cut, since
   * the card shows fewer than the pages; "" when there is nothing.
   */
  function miniHtml(defSheet, offSheet, game, helpers, limit) {
    const cap = limit || 4;
    const list = listHtml(defSheet, offSheet, game, cap);
    if (!list.html) return "";
    return '<section class="scard mini">' + stripeOf(game, helpers) + headHtml(game, helpers, "") + list.html +
      (list.cut > 0 ? '<div class="smore">+' + esc(list.cut) + " more in the top five on the sheets</div>" : "") + "</section>";
  }

  /** The caveat for both sheets: what a place is, what a one-game line is, the window, and what the model takes from either side. "" with neither sheet. */
  function footHtml(defSheet, offSheet) {
    const d = defSheet || null, o = offSheet || null;
    if (!d && !o) return "";
    /* The field when the sheets agree on it; a line ranked among fewer says so itself. */
    const fd = d && d.field, fo = o && o.field, field = fd && fo ? (fd === fo ? fd : null) : fd || fo || null;
    const thr = (d && d.through) || (o && o.through) || null, when = thr && thr.season != null && thr.week ? ", " + esc(thr.season) + " through week " + esc(thr.week) : "";
    return "<p>The cheat sheet: what each defence has allowed (<b>D</b>) and each offence has done (<b>O</b>) most this season, from the box scores and the play-by-play" + when +
      ". A place is " + (field != null ? "out of " + esc(field) : "among the league") + ", 1 the most (for takeaways, turnovers and a defence's sacks, the fewest), ties sharing it; only the top five places are listed, and a line ranked among fewer (a split not every team has yet) says of how many. " +
      "Yardage and red-zone trips are a game; touchdowns, sacks, takeaways and turnovers are the season's count, ranked a game so an extra game played is not an extra touchdown; the home and road splits count that side's games; <b>1g</b> marks a line from a single game. The position splits come from the roster, so a catcher on none is in none; sacks, red-zone trips and third downs come from the play-by-play, which can lag the box scores by a week, and count only the games it covered. " +
      "Descriptive: a soft spot or a tendency is a place to look, not a price. The model prices a defence through its own fitted allowances: at full strength on the touchdown chance and the game line, at half strength on rushing and passing yards, and not at all on the other counting props. " +
      "From an offence it takes its team factor, its touchdown rate against the league, at full strength on the touchdown chance, and its rating on the game line; a counting prop takes nothing from the offence's own production, only the opponent's allowance and the share its injured teammates leave behind.</p>";
  }

  return { SHOWN, lines, gameLines, slate, listHtml, gameHtml, miniHtml, footHtml };
});
