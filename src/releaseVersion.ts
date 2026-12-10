/**
 * File: src/releaseVersion.ts — immutable game update identity.
 * Purpose: compile-time version shared by title/HUD and residency signatures.
 * Depends on none; consumers hudController.ts, chunkResidencyPlan.ts,
 * scripts/validateReleaseVersion.mjs. Exact equality with package/lock and
 * latest changelog. No network or mutation. Preflight rejects mismatches.
 * Tests release preflight and browser smoke; knowledge operations.md.
 * Status: v0.1.133-alpha candidate; deployment validation pending; specialized ledgers gated.
 */
export const GAME_VERSION = '0.1.133-alpha';
