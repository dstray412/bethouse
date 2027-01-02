#!/usr/bin/env bash
# Push the bot's commit to main, and try again when another job's push got
# there first (2027-01-02). The refresh workflows share one concurrency
# group, but the NBA pregame capture (capture-nba.yml) has its own, so its
# push can land in the second between a refresh's pull and its push. GitHub
# then rejects the push ("cannot lock ref 'refs/heads/main'") and a single
# try loses the whole run: four "Refresh prop lines" runs failed this way
# between 2026-12-25 and 2027-01-02. The jobs write different files, so a
# rebase onto the newer main is always clean; a conflict is a real problem
# and stops the job.
#
#   bash scripts/push-main.sh        # from a workflow, after `git commit`
#
# PUSH_WAIT (seconds, default 10) scales the wait between tries; the test
# sets it to 0.
set -uo pipefail
wait_s="${PUSH_WAIT:-10}"
for i in 1 2 3 4 5; do
  if ! git pull --rebase --autostash origin main; then
    git rebase --abort 2>/dev/null || true
    echo "push-main: rebase onto origin/main conflicted; not pushing." >&2
    exit 1
  fi
  if git push origin HEAD:main; then
    exit 0
  fi
  echo "push-main: push $i of 5 was rejected (main moved); trying again." >&2
  sleep $((i * wait_s))
done
echo "push-main: gave up after 5 tries." >&2
exit 1
