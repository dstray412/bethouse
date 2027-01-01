#!/usr/bin/env bash
# Push the bot's commit to main, for every workflow that writes data.
#
# Another bot can land on main between this job's pull and its push: the
# game-day clock dispatches the props refresh and the NBA pregame capture in
# the same minute, and they are in different concurrency groups. The push is
# then refused ("cannot lock ref 'refs/heads/main'") and the run's commit is
# lost (runs 51848391260, 52196191474, 52419000392). So rebase onto whatever
# landed and try again, a few times, backing off.
#
#   bash scripts/push-main.sh          # after `git commit`
#
# PUSH_TRIES (default 5) and PUSH_RETRY_SLEEP (seconds, default 10, times the
# try number) are for the test in dom.test.mjs.
set -u
tries="${PUSH_TRIES:-5}"
wait="${PUSH_RETRY_SLEEP:-10}"
for i in $(seq 1 "$tries"); do
  if git pull --rebase --autostash origin main && git push origin HEAD:main; then
    exit 0
  fi
  # A rebase that stopped on a conflict would make every later try fail the same way.
  git rebase --abort 2>/dev/null || true
  if [ "$i" -lt "$tries" ]; then sleep $((i * wait)); fi
done
echo "push-main: could not push to main in $tries tries" >&2
exit 1
