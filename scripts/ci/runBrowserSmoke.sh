#!/usr/bin/env bash
# File: scripts/ci/runBrowserSmoke.sh | GitLab browser evidence runner
# Purpose/responsibility: execute one existing exact-SHA smoke suite and triage.
# Non-responsibilities: install dependencies, publish issues, change game or deploy.
# Layer/ownership: CI; job-local evidence and loopback server only.
# Depends on: dist/; tests/browser/run_smoke.py, video_evidence.py,
# smoke_triage.py, test_smoke_triage.py, test_smoke_issue_queue.py; Node/tsx.
# Consumers: .gitlab/ci/browser.yml.
# Contract: preserve original failing status; missing evidence stays blocked.
# Units: SHA, URL, seconds, suite status; fixture coordinates come from tests.
# Lifecycle: start/stop only own server; output under smoke-evidence.
# Failure: strict shell; final triage cannot erase original failure.
# Tests: existing smoke triage tests and core/flight/world cases;
# test_spawn_diagnostics.py checks allowlisted console timing projection.
# R188 test_game_ui_startup_timing.py checks independent entry clocks.
# Knowledge/ADR: docs/browser-smoke.md; operations.md.
# Status: implemented; first GitLab execution pending.
set -euo pipefail

# Bind the test to the exact checked-out release and unique artifact path.
export SMOKE_EXPECTED_COMMIT="${CI_COMMIT_SHA:?Missing GitLab commit}"
export SMOKE_OUTPUT="smoke-evidence/$SMOKE_TARGET/$SMOKE_SUITE"
mkdir -p "$SMOKE_OUTPUT"
server=""
finish() {
  # Preserve the smoke failure and independently fail on triage tool errors.
  local result=$? evidence_result=0
  trap - EXIT
  set +e
  if [ -n "$server" ]; then kill "$server" 2>/dev/null || true; fi
  python tests/browser/video_evidence.py "$SMOKE_OUTPUT" || evidence_result=1
  python tests/browser/test_smoke_triage.py || evidence_result=1
  python tests/browser/test_smoke_issue_queue.py || evidence_result=1
  python tests/browser/smoke_triage.py --output "$SMOKE_OUTPUT" --expected "$SMOKE_EXPECTED_COMMIT" --suite "$SMOKE_SUITE" || evidence_result=1
  if [ "$result" -ne 0 ]; then exit "$result"; fi
  exit "$evidence_result"
}
trap finish EXIT

# Capture environment before driving real UI; world fixtures use production geometry.
python -m compileall -q tests/browser
python tests/browser/test_spawn_diagnostics.py
python tests/browser/test_game_ui_startup_timing.py
cat /etc/os-release > "$SMOKE_OUTPUT/runner.txt"
python --version >> "$SMOKE_OUTPUT/runner.txt"
if [ "$SMOKE_SUITE" = world ]; then
  test "$(node -p 'process.versions.node')" = "$(cat .node-version)"
  npm ci --no-audit --no-fund
  SMOKE_CROSSING_ROUTE="$SMOKE_OUTPUT/crossing-route.json" node --import tsx tests/albert-frontage-repair.ts
  SMOKE_HOTEL_ROUTE="$SMOKE_OUTPUT/hotel-route.json" node --import tsx tests/hotel-crossings.ts
fi

# Serve the validated artifact on loopback, never a different source build.
if [ "$SMOKE_TARGET" = local ]; then
  python -m http.server 4173 --bind 127.0.0.1 --directory dist > "$SMOKE_OUTPUT/server.log" 2>&1 &
  server=$!
elif [ "$SMOKE_TARGET" != deployed ]; then
  echo "Unknown smoke target: $SMOKE_TARGET" >&2
  exit 1
fi
python tests/browser/run_smoke.py
