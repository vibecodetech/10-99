/**
 * File: src/releaseVersion.ts — immutable game update identity.
 * Purpose: export GAME_VERSION at module load. Unitless deterministic literal. No deployment state.
 * Depends on none; consumers src/ui/hudController.ts, src/planet/chunkResidencyPlan.ts,
 * src/pocket/pocketSceneSnapshot.ts, scripts/validateReleaseVersion.mjs. Exact equality with package/lock and
 * latest changelog. No network or mutation. Preflight rejects mismatches.
 * Tests tests/release-notes.mjs and tests/browser/run_smoke.py. See r261-versioned-build.md and CHANGELOG.md.
 * Status: v0.1.177-alpha engineering release candidate; hosted validation separate.
 */
export const GAME_VERSION = '0.1.177-alpha';
