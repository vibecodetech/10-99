# R261 — versioned build and validation admission

Date: 2026-12-17 Belize. Parent 154e08eebafc1546c54dd26bba42ba4d7a9d0fcf; owner explicitly requested new build. Cloudflare Workers build 1a8077bd-5df6-4bfe-8904-46ac04936de9 succeeded for exact R260 SHA; owner supplied release.json with 0.1.176-alpha, 104 world files, 196 production files, unchanged manifest a1cf73202d364beb3e5824bafd7a06a698b34f42471ac67dc1dba0c5c39b4137. Version was intentionally not incremented in R259/R260; this is not evidence of failed deployment.

## Implementation and dependency delta

- package.json and package-lock.json root metadata, src/releaseVersion.ts, all three changelog ledgers and src/releaseNotes.json now declare 0.1.177-alpha; existing release history retained. No dependency revisions or world asset changes.
- package.json test:unit now invokes tests/continuousSweep.ts through the existing tsx loader. The test is a consumer of src/geometry/continuousSweep.ts; add a finite-coordinate overflow rejection control. No production renderer consumer, no change to physical world.
- scripts/validateReleaseVersion.mjs validates the metadata and delegates to validateReleaseNotes.mjs and validateReleaseLedgers.mjs; scripts/preparePagesRelease.mjs verifies the same version and actual commit and world-byte parity after build. Existing Cloudflare trigger builds via npm run build:pages and deploys dist from engineering/smoke-remediation.

## Evidence

| Gate | Result |
|---|---|
| Exact R260 Cloudflare hosted build | PASS (prior build UUID above) |
| R261 version preflight | PASS 0.1.177-alpha |
| Release notes | PASS 27 negative, 4 positive, actual baked version |
| Release ledgers | PASS 15 rejection, 2 positive |
| Heading admission | PASS 34 rejection, 4 positive |
| Continuous sweep | PASS 250 assertions (including overflow) |
| Scoped strict TypeScript | PASS |
| Full local application build | NOT RUN; full Git checkout unavailable, direct Git transport certificate validation failed |
| R261 hosted build and deployed identity | PENDING |
| Owner smoke / realistic anatomy | NOT VERIFIED |

The tsx CLI IPC launch was blocked locally; the Node import loader executed the exact tests successfully. No tests weakened. Source map delta is above; full inventory regeneration not run. Do not accept vegetation realism based on isolated topology. Production integration, root/trunk/branch union, mesh/collision parity, habitat and performance remain open; retain existing Master Repair Register and all prior Earth defects. Next: check versioned build, compare manifest, smoke Pocket Dimension and Earth, then integrate validated kernel behind global vegetation acceptance criteria.

[Hub](../README.md) · [R260](r260-recovery.md) · [R259](r259-recovery.md) · [Operations](operations.md) · [Prior full register](milestone-1-master-repair-register-r256.txt) · [Changelog](../../../../CHANGELOG.md) · [Test](../../../../tests/continuousSweep.ts) · [Kernel](../../../../src/geometry/continuousSweep.ts) · [Release gate](../../../../scripts/validateReleaseVersion.mjs)
