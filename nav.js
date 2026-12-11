/* nav.js — the one nav, written here and nowhere else.
 *
 * One row on every page (2026-12-10): Tonight, the boards, My bets,
 * Record, and a More menu for the pages a reader opens less often.
 * Until then the row was static markup copied onto every page, thirteen
 * copies to edit for one new link; a page now carries an empty
 * <nav class="mnav"> and this fills it, so the row cannot drift between
 * pages. Every page already needs its scripts to show anything.
 *
 * Baseball sits in the row while it is in season and under More while
 * it is not, by the calendar: a data file is one day's slate, and an
 * off day is not an off season. A board in season carries a small green
 * dot. The More menu is a native <details>; it closes on a click
 * outside it or on Escape, as a menu should. */

(function (root, factory) {
  var api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.BetHouseNav = api;
  if (typeof document !== "undefined") api.mount(document, typeof location !== "undefined" ? location : null);
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  /* True while the league is in season, false out of it, null for a page
     that is not a board. The NFL's first game is the Thursday after Labor
     Day, so September 4 at the earliest, through the Super Bowl in mid
     February; the NBA from opening night in the third week of October
     (the 20th, 21st and 22nd in the three seasons on file) through a
     Finals that has ended as late as June 22; MLB from late March
     through a World Series that can run into the second week of November.
     A window that wraps the new year is the one that starts after it ends. */
  var WINDOWS = { "nfl.html": [[9, 4], [2, 15]], "nba.html": [[10, 20], [6, 25]], "baseball.html": [[3, 20], [11, 10]] };
  function inSeason(page, now) {
    var w = WINDOWS[page];
    if (!w) return null;
    var d = now || new Date(), k = (d.getMonth() + 1) * 100 + d.getDate();
    var a = w[0][0] * 100 + w[0][1], b = w[1][0] * 100 + w[1][1];
    return a <= b ? (k >= a && k <= b) : (k >= a || k <= b);
  }

  var MAIN = [["index.html", "Tonight"], ["nfl.html", "NFL"], ["nba.html", "NBA"], ["baseball.html", "Baseball"], ["bets.html", "My bets"], ["record.html", "Record"]];
  var MORE = [["parlays.html", "Parlays"], ["teams.html", "Teams"], ["consistency.html", "Consistency"], ["slate.html", "Slate"], ["baseball.html", "Baseball"]];

  /** The row and the menu on a given day: baseball in one or the other, never both. */
  function links(now) {
    var ball = inSeason("baseball.html", now);
    return {
      main: MAIN.filter(function (x) { return x[0] !== "baseball.html" || ball; }),
      more: MORE.filter(function (x) { return x[0] !== "baseball.html" || !ball; }),
    };
  }

  /** The nav's markup for a page (its file name; anything else marks nothing current). Every string here is a literal. */
  function html(page, now) {
    var l = links(now);
    var a = function (x) {
      var on = inSeason(x[0], now);
      return '<a href="' + x[0] + '"' + (x[0] === page ? ' aria-current="page"' : "") + (on != null ? ' title="' + x[1] + " · " + (on ? "in season" : "off season") + '"' : "") + ">" + x[1] +
        (on ? '<i class="dot" role="img" aria-label="in season"></i>' : "") + "</a>";
    };
    var inMore = l.more.some(function (x) { return x[0] === page; });
    return l.main.map(a).join("") + '<details class="navmore"><summary' + (inMore ? ' class="cur"' : "") + ">More</summary><div>" + l.more.map(a).join("") + "</div></details>";
  }

  function mount(document, location) {
    var page = String((location && location.pathname) || "").split("/").pop() || "index.html";
    var navs = document.querySelectorAll("nav.mnav");
    navs.forEach(function (n) { n.innerHTML = html(page); });
    var menus = document.querySelectorAll(".mnav details.navmore");
    if (!menus.length) return;
    var closeAll = function (except) { menus.forEach(function (d) { if (d !== except && d.open) d.open = false; }); };
    document.addEventListener("click", function (e) {
      var inside = e.target && e.target.closest ? e.target.closest(".mnav details.navmore") : null;
      closeAll(inside);
    });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeAll(null); });
  }

  return { inSeason: inSeason, WINDOWS: WINDOWS, MAIN: MAIN, MORE: MORE, links: links, html: html, mount: mount };
});
