/* teams-page.js — the teams page, two views behind one switch (2026-12-10).
 *
 * BY GAME, the default: a card a game on the week's slate, in kickoff
 * order. Each is the cheat sheet for that game (sheet-page.js draws the
 * card and ranks the lines; nothing of that is repeated here), a line or
 * two on how each offence meets the defence it faces (the tables' own
 * rows and the core's notable families), and a link to the game's
 * preview. A team with no game this week is simply not in this view.
 *
 * ALL TEAMS: one row per team from tendencies-data.js.
 *
 * What each offence does and what each defence allows, as the matchup
 * panel already shows for one game, laid out for the whole league and
 * sortable by any column: pace, pass rate, pass rate over expectation,
 * EPA per play, pass and rush, and the six play families as chips (the
 * offence's leans, the defence's soft spots), every one from the same
 * arithmetic the board uses (tendencies-core.js). Descriptive, like the
 * panel: nothing here is in a price, and the page says so.
 *
 * Pure in the same way record-page.js is: `rows()` is arithmetic over
 * the data file, `render()` writes the tables, `renderPage()` the whole
 * page around them, and a page passes in the document, the data and the
 * helpers it has.
 *
 * The words a reader sees say "points added per play" and "passes more
 * than expected"; the data keys (`epaPerPlay`, `proe`) are the file's and
 * stay, and the fold defines the terms once.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.BetHouseTeamsPage = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const pct = (v) => (v == null ? "—" : Math.round(100 * v) + "%");
  const epa = (v) => (v == null ? "—" : (v >= 0 ? "+" : "−") + Math.abs(v).toFixed(2));
  const pts = (v) => (v == null ? "—" : (v >= 0 ? "+" : "−") + Math.abs(v).toFixed(1));

  /* The columns, in order: key, head, the side it reads, how to print it,
     and which way the sort runs. A RANK ("3rd") is printed only where a
     direction is better: the EPA columns, and for a defence the less it
     allows. Pace, pass rate, PROE and blitz rate are styles, not scores;
     they sort (most first) and carry no rank, since "1st" would say
     "best" of a thing that is neither better nor worse. */
  const COLUMNS = [
    { key: "team", head: "Team", side: null, sort: true },
    { key: "playsPerGame", head: "Plays/g", side: "off", fmt: (v) => (v == null ? "—" : Math.round(v)), hi: true, sort: true, title: "Offensive plays a game" },
    { key: "passRate", head: "Pass", side: "off", fmt: pct, hi: true, sort: true, title: "Share of plays that are dropbacks" },
    { key: "proe", head: "Over expected", side: "off", fmt: pts, hi: true, sort: true, title: "Passes more than expected: its pass rate above what the down, distance and score call for, in points" },
    { key: "epaPerPlay", head: "Points/play", side: "off", fmt: epa, hi: true, sort: true, rank: true, title: "Points added per play on offence" },
    { key: "epaPerPass", head: "Points/pass", side: "off", fmt: epa, hi: true, sort: true, rank: true, title: "Points added per pass play" },
    { key: "epaPerRush", head: "Points/rush", side: "off", fmt: epa, hi: true, sort: true, rank: true, title: "Points added per rush" },
    { key: "offLeans", head: "Offence leans", side: null },
    { key: "defEpaPerPlay", head: "Allows/play", side: "def", metric: "epaPerPlay", fmt: epa, hi: false, sort: true, rank: true, title: "Points added per play that the defence allows; lower is the better defence" },
    { key: "defEpaPerPass", head: "Allows/pass", side: "def", metric: "epaPerPass", fmt: epa, hi: false, sort: true, rank: true },
    { key: "defEpaPerRush", head: "Allows/rush", side: "def", metric: "epaPerRush", fmt: epa, hi: false, sort: true, rank: true },
    { key: "blitzRate", head: "Blitz", side: "def", metric: "blitzRate", fmt: pct, hi: true, sort: true, title: "How often the defence blitzes" },
    { key: "defSpots", head: "Defence", side: null },
  ];

  /* Two views (2026-10-17): the one wide table was hard to read, so the page is two tables, an offence and a
     defence, one line a team, under a segmented control. Each names its columns in order; the sort a view opens on
     is its EPA figure. */
  const VIEWS = {
    off: ["team", "playsPerGame", "passRate", "proe", "epaPerPlay", "epaPerPass", "epaPerRush", "offLeans"],
    def: ["team", "defEpaPerPlay", "defEpaPerPass", "defEpaPerRush", "blitzRate", "defSpots"],
  };
  const DEFAULT_SORT = { off: "epaPerPlay", def: "defEpaPerPlay" };
  const viewOf = (v) => (VIEWS[v] ? v : "off");

  /** One row per team: the numbers, their ranks, and the family tags. */
  function rows(data, core) {
    if (!data || !data.current || !data.current.off || !data.current.def || !data.current.league || !core) return [];
    const off = data.current.off, def = data.current.def, lg = data.current.league;
    const teams = Object.keys(off).filter((t) => off[t] && def[t]).sort();
    const ranks = {};
    for (const c of COLUMNS) if (c.rank) ranks[c.key] = core.rank(c.side === "off" ? off : def, c.metric || c.key, { higherIsBetter: !!c.hi });
    return teams.map((t) => {
      /* `field` is how many teams a rank is out of: the core ranks only those with a number. */
      const r = { team: t, rank: {}, field: {}, offLeans: [], defSpots: [] };
      for (const c of COLUMNS) if (c.side) {
        r[c.key] = (c.side === "off" ? off[t] : def[t])[c.metric || c.key];
        if (r[c.key] == null) r[c.key] = null;
        if (c.rank) { r.rank[c.key] = ranks[c.key][t] || null; r.field[c.key] = Object.keys(ranks[c.key]).length; }
      }
      /* The offence against the league's defence profile is its own leans; the
         defence against the league's offence is its own soft spots. */
      for (const e of core.matchup(off[t], null, lg)) if (!e.defsCall && e.lean != null) {
        if (e.lean >= core.LEAN_SHARE) r.offLeans.push({ family: e.family, dir: "lean" });
        else if (e.lean <= -core.LEAN_SHARE) r.offLeans.push({ family: e.family, dir: "avoid" });
      }
      for (const e of core.matchup(null, def[t], lg)) if (e.edge != null) {
        if (e.edge >= core.SOFT_EPA) r.defSpots.push({ family: e.family, dir: "soft" });
        else if (e.edge <= -core.SOFT_EPA) r.defSpots.push({ family: e.family, dir: "stout" });
      }
      return r;
    });
  }

  /** The rows sorted by a column: best first by the column's own direction; a null value last; the team column alphabetical. */
  function sorted(list, key) {
    const c = COLUMNS.find((x) => x.key === key) || COLUMNS[0];
    const out = list.slice();
    if (!c.side) return out.sort((a, b) => a.team.localeCompare(b.team));
    return out.sort((a, b) => {
      const va = a[key], vb = b[key];
      if (va == null && vb == null) return a.team.localeCompare(b.team);
      if (va == null) return 1; if (vb == null) return -1;
      return (c.hi ? vb - va : va - vb) || a.team.localeCompare(b.team);
    });
  }

  const ord = (n) => { const s = ["th", "st", "nd", "rd"], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };
  /* A family chip, the tables' and the game cards': soft and stout in the board's colours, a lean plain. */
  const chip = (x) => '<span class="tag ' + (x.dir === "soft" ? "soft" : x.dir === "stout" ? "tough" : "lean") + '">' + esc(x.family) + " · " + esc(x.dir === "lean" ? "leans in" : x.dir === "avoid" ? "avoids" : x.dir) + "</span>";

  /** The table's markup for a sort key. `helpers`: faces/teams modules and the league, all optional. */
  function tableHtml(list, key, helpers, view) {
    const h = helpers || {}, F = h.faces || null, T = h.teams || null, league = h.league || "NFL";
    const cols = VIEWS[viewOf(view)].map((k) => COLUMNS.find((c) => c.key === k));
    const mark = (t) => (F ? F.mark(league, t, 22) : "");
    const edge = (t) => { const c = T ? T.paint(league, t) : null; return c ? ' style="border-left-color:' + esc(c) + '"' : ""; };
    let html = '<table class="teams"><thead><tr>';
    /* A sortable column's head is a button; the chip columns' heads are plain text, since there is nothing to sort them by. */
    for (const c of cols) html += '<th' + (c.side ? ' class="r"' : "") + (c.title ? ' title="' + esc(c.title) + '"' : "") + '>' +
      (c.sort ? '<button type="button" data-sort="' + c.key + '" aria-pressed="' + (c.key === key) + '">' + esc(c.head) + "</button>" : '<span>' + esc(c.head) + "</span>") + "</th>";
    html += "</tr></thead><tbody>";
    for (const r of sorted(list, key)) {
      /* The colour edge and the stickiness ride the team cell, which stays in view while the panel scrolls sideways. */
      html += '<tr><td class="tm"' + edge(r.team) + '>' + mark(r.team) + "<b>" + esc(r.team) + "</b></td>";
      for (const c of cols) {
        if (c.key === "team") continue;
        if (c.key === "offLeans" || c.key === "defSpots") { html += '<td class="chips">' + (r[c.key].length ? r[c.key].map(chip).join("") : '<span class="none">—</span>') + "</td>"; continue; }
        const rk = c.rank ? r.rank[c.key] : null;
        html += '<td class="r"><b>' + esc(c.fmt(r[c.key])) + "</b>" + (rk ? '<small>' + ord(rk) + (r.field[c.key] && r.field[c.key] !== list.length ? " of " + r.field[c.key] : "") + "</small>" : "") + "</td>";
      }
      html += "</tr>";
    }
    return html + "</tbody></table>";
  }

  /** The two views as a labelled segmented control in the board's style; the pressed one marked. */
  function controlsHtml(view) {
    const v = viewOf(view);
    return '<div class="ctl"><label id="lab-tview">Side</label><div class="seg" id="tview" role="group" aria-labelledby="lab-tview">' +
      [["off", "Offence"], ["def", "Defence"]].map(([id, label]) => '<button type="button" data-view="' + id + '" aria-pressed="' + (id === v) + '">' + label + "</button>").join("") + "</div></div>";
  }

  /** The caveat under the table: what the numbers are and are not. The thresholds are the core's, never re-typed. */
  function footHtml(data, core) {
    /* A bad week or K is left out like a missing one, never printed as NaN. */
    const num = (v) => (v != null && Number.isFinite(Number(v)) ? Number(v) : null);
    const w = num(data && data.through && data.through.week), K = num(data && data.K);
    const lean = core ? Math.round(100 * core.LEAN_SHARE) : null, soft = core ? core.SOFT_EPA : null;
    return "<p>What each offence does and what each defence gives up, from nflverse play-by-play" + (w != null ? " through week " + w : "") +
      (K != null ? ", each rate regressed toward last season by " + K + " games" : "") +
      ". <b>Points added per play</b> is expected points added (EPA): how far a play moved the points a team could expect from its down, distance and place on the field, averaged over its plays. <b>Passes more than expected</b> is pass rate over expectation (PROE): how often a team throws, less how often the down, distance and score call for a throw, in points. " +
      "A rank under a points-added figure is the team's place among the teams with one, 1 the best (and \"of N\" when fewer than all have one); pace, pass rate, passes more than expected and blitz rate are styles, sorted most first and ranked by nobody. " +
      (core ? "The chips are the matchup panel's: an offence <b>leans in</b> to a family it uses " + lean + " points more than the league and <b>avoids</b> one it uses less; a defence is <b>soft</b> where it allows " + soft + " points a play more than the league and <b>stout</b> where it allows less. On a game's card each offence is set against the defence it faces: the offence's own leans, and where that defence is soft or stout. " : "") +
      "Descriptive: nothing here is in a price yet.</p>";
  }

  /* Render into the page: the controls into #tcontrols, the table into #teams, the caveat into #tfoot;
     a click on a view swaps the table (opening on that view's own sort), a click on a column head re-sorts. */
  function render(doc, opts) {
    const o = opts || {}, host = doc.getElementById("teams"), foot = doc.getElementById("tfoot"), ctl = doc.getElementById("tcontrols");
    if (!host) return;
    const core = o.core || null, data = o.data || null;
    const list = rows(data, core);
    if (foot) foot.innerHTML = footHtml(data, core);
    if (!list.length) { host.innerHTML = '<div class="empty"><div class="big">No team profiles</div><div>Run <code>node tendencies.mjs</code> to build them.</div></div>'; if (ctl) ctl.hidden = true; return; }
    /* One listener per host however often render runs; the view and the sort key live on the host. */
    host.__view = viewOf(o.view || host.__view);
    host.__sort = o.sort || host.__sort || DEFAULT_SORT[host.__view];
    /* A sort key from another view (a caller's opts after a view change) would order the table by a column it does not show. */
    if (!VIEWS[host.__view].includes(host.__sort)) host.__sort = DEFAULT_SORT[host.__view];
    const draw = () => {
      host.innerHTML = tableHtml(list, host.__sort, o, host.__view);
      if (ctl) { ctl.innerHTML = controlsHtml(host.__view); ctl.hidden = false; }
    };
    draw();
    if (host.addEventListener && !host.__sorting) {
      host.__sorting = true;
      host.addEventListener("click", (e) => {
        const b = e.target && e.target.closest ? e.target.closest("[data-sort]") : null;
        if (!b) return;
        host.__sort = b.getAttribute("data-sort"); draw();
      });
    }
    if (ctl && ctl.addEventListener && !ctl.__viewing) {
      ctl.__viewing = true;
      ctl.addEventListener("click", (e) => {
        const b = e.target && e.target.closest ? e.target.closest("[data-view]") : null;
        if (!b) return;
        const v = viewOf(b.getAttribute("data-view"));
        if (v === host.__view) return;
        host.__view = v; host.__sort = DEFAULT_SORT[v]; draw();
      });
    }
  }

  /* ---------------------------------------------------------------- *
   * The page's two views. The hash names one (teams.html#games,
   * teams.html#all), so a view can be linked; anything else is By game.
   * ---------------------------------------------------------------- */
  const pageOf = (hash) => (String(hash == null ? "" : hash).replace(/^#/, "") === "all" ? "all" : "games");

  /** The view switch, the board's segmented control; the pressed one marked. */
  function pageControlsHtml(page) {
    const p = pageOf(page);
    return '<div class="ctl"><label id="lab-pview">View</label><div class="seg" id="pview" role="group" aria-labelledby="lab-pview">' +
      [["games", "By game"], ["all", "All teams"]].map(([id, label]) => '<button type="button" data-page="' + id + '" aria-pressed="' + (id === p) + '">' + label + "</button>").join("") + "</div></div>";
  }

  /**
   * A game card's matchup lines: each offence against the defence it
   * faces, away first. The figures and ranks are the tables' own rows
   * (`list` is rows()), the chips the core's notable families for that
   * pairing. "" unless both teams have a profile.
   */
  function matchHtml(list, data, core, game) {
    if (!core || typeof core.notable !== "function" || !game || !data || !data.current) return "";
    const cur = data.current, by = (t) => (list || []).find((r) => r.team === t);
    const rk = (r, key) => (r.rank[key] ? ' <span class="rk">' + ord(r.rank[key]) + "</span>" : "");
    const side = (offTeam, defTeam) => {
      const o = by(offTeam), d = by(defTeam);
      if (!o || !d) return "";
      const chips = [];
      for (const e of core.notable(cur.off[offTeam], cur.def[defTeam], cur.league)) {
        if (e.edge != null && Math.abs(e.edge) >= core.SOFT_EPA) chips.push({ family: e.family, dir: e.edge > 0 ? "soft" : "stout" });
        if (e.lean != null && Math.abs(e.lean) >= core.LEAN_SHARE) chips.push({ family: e.family, dir: e.lean > 0 ? "lean" : "avoid" });
      }
      return '<div class="smside"><div class="mline"><b>' + esc(offTeam) + "</b> offence · points added per play <b>" + esc(epa(o.epaPerPlay)) + "</b>" + rk(o, "epaPerPlay") +
        (o.proe != null ? " · passes more than expected <b>" + esc(pts(o.proe)) + "</b>" : "") + "</div>" +
        '<div class="mline">vs <b>' + esc(defTeam) + "</b> defence · points allowed per play <b>" + esc(epa(d.defEpaPerPlay)) + "</b>" + rk(d, "defEpaPerPlay") + "</div>" +
        (chips.length ? '<div class="mchips">' + chips.map(chip).join("") + "</div>" : "") + "</div>";
    };
    const a = side(game.away, game.home), h = side(game.home, game.away);
    return a && h ? '<div class="smatch">' + a + h + "</div>" : "";
  }

  /**
   * The By game view: a card a game on the slate, in kickoff order. The
   * slate, the card and the ranked lines are sheet-page.js's; this hands
   * it the matchup lines and the link to the game's preview. opts: nfl
   * (the NFL data file), sheetPage, data and core (the profiles), now,
   * faces, teams, league.
   */
  function gamesHtml(opts) {
    const o = opts || {}, SP = o.sheetPage || null, nfl = o.nfl || null;
    const none = (big, why) => '<div class="empty"><div class="big">' + big + "</div><div>" + why + "</div></div>";
    /* Guarded on shape: a cached sheet module from before the merge is a view that says so, never a thrown page. */
    if (!SP || typeof SP.gameHtml !== "function" || typeof SP.slate !== "function") return none("No game cards", "The cheat-sheet module did not load; reload the page.");
    const games = SP.slate(nfl && nfl.games, o.now);
    if (!games.length) return none("No games", "Nothing is scheduled in the NFL file.");
    const list = rows(o.data, o.core);
    return games.map((g) => SP.gameHtml(nfl.defence || null, nfl.offence || null, g, o, matchHtml(list, o.data, o.core, g) +
      (g.id != null ? '<div class="smore"><a class="open" href="game.html?id=' + encodeURIComponent(g.id) + '">Game preview →</a></div>' : ""))).join("");
  }

  /* Render the whole page: the switch into #pcontrols, the game cards
     into #sheet (inside #bygame), the tables as render() draws them
     (inside #allteams, their Side control in #tcontrols), and both
     methods into #tfoot, the fold. One view shows at a time. opts adds to
     render()'s: nfl, sheetPage, now, hash (the view to open; without one
     a second render keeps the view) and onPage(view), called on a press
     so the page can put the view in its URL. */
  function renderPage(doc, opts) {
    const o = opts || {}, get = (id) => doc.getElementById(id);
    const pc = get("pcontrols"), by = get("bygame"), all = get("allteams"), sheet = get("sheet"), foot = get("tfoot"), ctl = get("tcontrols");
    render(doc, o);
    const SP = o.sheetPage || null, nfl = o.nfl || null;
    if (foot && SP && typeof SP.footHtml === "function" && nfl) foot.innerHTML += SP.footHtml(nfl.defence || null, nfl.offence || null);
    if (sheet) sheet.innerHTML = gamesHtml(o);
    if (!pc) return;
    if (o.hash != null || !pc.__page) pc.__page = pageOf(o.hash);
    pc.__opts = o;
    pc.__show = () => {
      pc.innerHTML = pageControlsHtml(pc.__page);
      if (by) by.hidden = pc.__page !== "games";
      if (all) all.hidden = pc.__page !== "all";
      /* The tables' Side control belongs to All teams, and to a page that has tables. */
      if (ctl) ctl.hidden = pc.__page !== "all" || !ctl.innerHTML;
    };
    pc.__show();
    if (pc.addEventListener && !pc.__paging) {
      pc.__paging = true;
      pc.addEventListener("click", (e) => {
        const b = e.target && e.target.closest ? e.target.closest("[data-page]") : null;
        if (!b) return;
        const p = pageOf(b.getAttribute("data-page"));
        if (p === pc.__page) return;
        pc.__page = p; pc.__show();
        /* The switch was redrawn under the press: hand the keyboard back to the button now pressed. */
        const on = pc.querySelector ? pc.querySelector('[aria-pressed="true"]') : null;
        if (on && on.focus) on.focus();
        if (typeof pc.__opts.onPage === "function") pc.__opts.onPage(p);
      });
    }
  }

  return { COLUMNS, VIEWS, DEFAULT_SORT, rows, sorted, tableHtml, controlsHtml, footHtml, render, pageOf, pageControlsHtml, matchHtml, gamesHtml, renderPage };
});
