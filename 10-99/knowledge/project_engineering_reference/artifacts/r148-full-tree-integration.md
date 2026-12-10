# R148 reconciled full-tree handoff (uncommitted 4/5)

The two historical R147 candidates were not the same checkout. This is the standalone integration of the scoped R148 release UI and strict history gate onto the complete R147 catalogue-engine tree, not an R149 round, a release, or milestone acceptance.

## Provenance and integration

- Full R147 Library archive: 86,233,471 bytes; SHA-256 `9a140c504a0db8631d669631ea54daac1de0add9a6cd4d41e18a324a000fbd9d`. Eight outer manifest entries and 1,240 source files verified. Reconstructed Git tree: `bc0bd5c79e25a5ce1a10c6925c543498f67b1437`.
- Scoped R148 Library archive: 108,130 bytes; SHA-256 `6e8dcc87933df61097b5a587e76536e90b0fbb1bdc1ea01d8391687b669941c3`. All 58 manifest entries verified.
- Applied the 12-path UI recipe only after its five existing-file blob checks passed. Kept the full R147 catalogue code and tests intact, including the independent manifest pin and bounded descriptor admission. The scoped byte reader lacks those full-tree safeguards and was not imported. Scoped knowledge records retained without overwriting divergent R147 records; original complete register and distinct scoped appendices remain available.
- Fixed two validation harness issues exposed by the full environment: explicit component fixture root for the lock's TypeScript 7 compiler, and configurable Chromium instead of assuming a system path. Unit tests now use the same Node TSX import entry point as the geometry suite; this avoids the TSX CLI IPC listener without skipping cases.
- [Full R147 catalogue pin audit](r147-catalogue-pin-audit.md) · [Scoped R148 history audit](r148-release-history-audit.md) · [Full R147 register](milestone-1-master-repair-register-r147.txt) · [R148 scoped appendix](milestone-1-master-repair-register-r148-appendix.txt).

## Fresh evidence

- GitHub engineering HEAD and the served engineering `release.json` both identify R144 at `eb672707cdfa2aefc30fe6224df9a17bf7758a4f`, v0.1.132-alpha. The served manifest reports 104 world files; SHA-256 `a1cf73202d364beb3e5824bafd7a06a698b34f42471ac67dc1dba0c5c39b4137`. This verifies the published release identity, not R148 availability or published gameplay.
- Locked npm install (Node 22.23.5, TypeScript 7.0.2), strict application typecheck, unit cases, 5,382 packaged world records, and the Vite production bundle passed. Dedicated R147 canonical catalogue, descriptor, manifest-pin and recovery tests passed. Release-notes tests passed 27 negative and 4 positive controls.
- Local Chromium modal and isolated actual-HUD wiring fixtures passed. The actual built app (no HUD stubs) also mounted its title, opened Changelog, showed both sections and both exact releases, dismissed the dialog, and kept Enter World available. No real-world spawn, GPU performance or player hardware result inferred.
- Fifteen Python cases passed. Strict binary64 remains FAIL/BLOCKED. No provider-source, geometry-physical acceptance, milestone or owner smoke credit. No Git commit, branch mutation or deployment.

## Independent field control

The [Belize Surveys and Mapping Section](https://naturalresources.gov.bz/index.php/surveys-and-mappings-section/) lists offices serving both Belize City and San Ignacio. Request station sheets for a small number of usable marks in both pilots; include point ID and condition, horizontal parameters, height type, vertical datum/geoid, epoch, uncertainty, and reuse terms. Ask separately for reference marks used in the JICA and TaiwanICDF surveys, and distinguish monument-top height from surveyed ground. No contact or acquisition was made. The dated November 30 Geofabrik PBF is no longer listed publicly. Do not substitute a similarly sized file without exact digest, or a different snapshot without treating it as a new source.

## Next gate

Retain the complete candidate and both scopes of evidence. Recheck the engineering HEAD before the next continuation, independently validate any source used for physical reconstruction, and retain the owner's five-round release cadence. No version bump before a release gate. Keep [backend changes](../../../../CHANGELOG_BACKEND.md) distinct from [main-screen changes and playable impacts](../../../../CHANGELOG_FRONTEND.md).
