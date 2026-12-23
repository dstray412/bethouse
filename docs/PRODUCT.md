# Product principles

BetHouse helps one person decide which sports bets are worth making. It
earns trust only by being right about itself.

1. **A number on the page is a measured number.** A chance, an edge or a
   hit rate is shown only once it has been checked against what happened,
   with its sample size. Where the model runs hot, the page shows the
   calibrated number (`props.js shownChance`), not the model's.
2. **The bar is the book's price, not a good-looking chance.** A pick is
   worth showing only if it beats the sportsbook's no-vig price on the
   settled record. A model that cannot beat the books in a market logs that
   market as a test group (NBA props since 2026-12-23) until it can.
3. **Say what is not known.** Small samples, failed checks, stale data and
   missing leagues are said on the page in plain words, not hidden.
4. **Free sources only.** ESPN, nflverse, MLB's feeds, PropLine's free tier.
   No paid data or tools.
5. **Data is kept fresh by bots, and the page says when it is not.** Never
   hand-edit a data file; a page shows when its prices or board are old.
6. **Phone first.** The first screen on a 390-pixel phone shows a pick, not
   controls.
7. **Plain language.** "Hit chance", "the book's price", "test group": no
   jargon a bettor would not use.
8. **Every model change is earned.** Fit on one window, validated on
   another, at the books' lines (README, "The rule for every model change").
