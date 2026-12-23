# Security and threat model

What matters here, so Claude neither under- nor over-protects.

## What BetHouse is

A public repository and a static site on GitHub Pages. No server, no
accounts, no logins, no payments, no personal data about anyone but the
owner. Zero npm dependencies and no build step.

## What we protect

- **The API key** (`PROPLINE_API_KEY`): only in GitHub Actions secrets.
  Never in a file, a URL, a log line or an error message (`props.test.mjs`
  checks the key stays in the header and out of errors). Same for any key
  used by hand (`ODDS_API_KEY`).
- **The page against feed data.** Player names, teams and text from ESPN,
  PropLine and nflverse are untrusted: everything rendered goes through
  `esc()` or textContent, never raw into HTML. A broken feed must show an
  honest empty state, not a wrong number.
- **`main`.** Bots push data there with the workflow token; people and
  Claude change code only through pull requests with CI green.
- **The record.** Graded picks are history: never rewritten after the fact
  (a rule change dates itself, as `TEST_ONLY_SINCE` does).

## What we do not need

- Server-side authorization, sessions, tenancy, PHI handling: there is no
  server and no other user's data.
- The bet log lives in the visitor's own browser (`localStorage`). It is not
  secret and not shared; keep it there, and keep it per browser.
- No secrets in the browser at all, so nothing in client code needs hiding.

## Watch for

- A new data source that needs a key: the key goes in Actions secrets and
  the fetch runs in a workflow, never in a page.
- A new dependency: there are none, and adding one needs a reason.
- Workflow changes: least permissions (`contents: write` only where a bot
  commits), actions from GitHub's own publishers, and inputs passed to
  `run:` lines through `env:`, never pasted in (as `capture-nba.yml` does).
