#!/usr/bin/env bash
# Tells a release whether CI already passed on the commit it is built from, so deploy.yml need not
# run the same checks on the same commit again. A tag usually lands while CI on main is still
# running, so this waits for that run to finish.
#
#   ci-passed.sh <commit>
#
# Prints passed=true only when the newest push run of ci.yml on that commit succeeded. Anything
# else (no run, a failed or canceled one, no answer in time, an API error) prints passed=false,
# and the caller runs the checks itself. WAIT_TIMEOUT_SECONDS overrides the 15 minute limit.
set -euo pipefail

commit="${1:?usage: ci-passed.sh <commit>}"
deadline=$((SECONDS + ${WAIT_TIMEOUT_SECONDS:-900}))
# How long to wait for a run to appear at all.
appear=$((SECONDS + 60))

while [ "$SECONDS" -lt "$deadline" ]; do
  run=$(gh api "repos/$GITHUB_REPOSITORY/actions/workflows/ci.yml/runs?head_sha=$commit&event=push&per_page=1" \
    --jq '.workflow_runs[0] | select(. != null) | "\(.status) \(.conclusion) \(.html_url)"') || run=""
  echo "CI on $commit: ${run:-no run found}" >&2
  case "$run" in
    "completed success "*)
      echo "passed=true"
      exit 0
      ;;
    "completed "*) break ;;
    "") [ "$SECONDS" -lt "$appear" ] || break ;;
  esac
  sleep 10
done
echo "passed=false"
