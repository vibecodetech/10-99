# R150 — affected bidirectional dependency map

| Authored path | Dependencies | Consumers / evidence |
|---|---|---|
| `scripts/validateReleaseLedgers.mjs` | node:fs; three canonical changelogs | `scripts/validateReleaseVersion.mjs`; `tests/release-ledgers.mjs` |
| `scripts/validateReleaseVersion.mjs` | `validateReleaseLedgers.mjs`, `validateReleaseNotes.mjs`, version, package, lock and changelogs | package.json validate; `preparePagesRelease.mjs` |
| `tests/release-ledgers.mjs` | new validator, node assert/fs/os/path | package.json test:unit; 15 negative and 2 positive |
| `src/releaseVersion.ts` | none | HUD, residency, release gate, browser tests |
| `src/releaseNotes.json` | curated release ledger | `src/ui/hudController.ts`, `titleChangelogView.ts`, validation; title browser tests |

R145–R149 source-admission edges retained: [R149 dependency delta](r149-dependency-delta.md), [static map](generated-file-map.md). Runtime/semantic graph remains incomplete. [Audit](r150-release-audit.md).
