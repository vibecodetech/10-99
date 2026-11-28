/**
 * File: src/releaseVersion.ts — game update identity.
 * Purpose/ownership: compile-time game version, immutable and shared by title and HUD.
 * Responsibilities: export semantic prerelease version; no deployment or network IO.
 * Depends on: none. Consumers: src/ui/hudController.ts, scripts/validateReleaseVersion.mjs.
 * Contract: exact equality with package.json, root package-lock entries and latest CHANGELOG.md heading.
 * Units: version string, not coordinates. Deterministic for one build; no runtime mutation.
 * Failure: release preflight rejects disagreement; browser smoke verifies visible text.
 * Tests: tests/browser/run_smoke.py; scripts/validateReleaseVersion.mjs.
 * Knowledge: .aistudio/knowledge/project_engineering_reference/artifacts/operations.md.
 * Status: implemented; deployed identity and browser validation pending.
 */
export const GAME_VERSION = '0.1.22-alpha';
