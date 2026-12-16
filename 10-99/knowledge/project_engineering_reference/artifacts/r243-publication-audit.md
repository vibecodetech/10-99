# R243 — publication contract remediation

Date: 2026-12-16 America/Belize. Frozen baseline cc8ae7c0d11def87f5b39d838e2f23d9ca15ad8c (R242, v0.1.166-alpha candidate). Round 1 of 2 uncommitted rounds. No branch update, no release version change. Prior successfully deployed revision b4b8ee54dc973258e06f1ada7d966816c9867b71 (v0.1.165-alpha).

## Actual hosted evidence
Cloudflare build f0231c51-b001-473d-82f2-103332903bfb, outcome fail, stopped 2026-12-16T14:04:23.513Z. Exact relevant log messages:
```
=== continuous-channel-terrain ===
R242 CONTINUOUS TERRAIN PASS {"scalar":1646,"rays":2176,"qualityModes":2}
TypeError: this.canalMask.bedAt is not a function
FAIL local-patch-publication 1
Geometry regressions: 258/259 passed
Failed: error occurred while running build command
```
The terrain-only coverage and concrete foundation fixture passed in the actual hosted test, but the production build/deployment did not complete. The previous owner recording remains unresolved. No new browser capture or collision acceptance.

## Root cause and correction
R242 localEnvironment.ts invokes LocalCanalMask.bedAt on each terrain sample. The pre-R242 local-patch-publication.ts fixture provided only texture, isMasked and rebuild, not the complete production dependency contract. Correct the fixture at its boundary, rather than weaken production with optional chaining or return-null stubs. Replace the fake mask with the actual CPU LocalCanalMask, preserve the existing injected failures and wrap real rebuild/bedAt with explicit failure injection. Add a bed-query failure case to the existing withdrawal/retry matrix. Add a finite canal published via production LocalEnvironment.update, verify the actual centre bed vertex, wet exclusion from dry physical queries, exact mask texture handoff, failure withdrawal, empty replacement and restored dry support. Independently extend local-canal-mask-transaction.ts to assert actual bed value, rollback identity, empty and repopulated snapshots and disposal. All existing assertions retained. No production renderer, geometry, persistence, collision or test threshold change; do not infer a live gameplay fix.

## Actual local verification
PASS exact existing scalar module Git blob b9830c605864bd8280e7045fd96dcfcc90d14de3; fresh Node v22.16.0 run with 202 centre-bed/sample cases and 2 remote controls, including both fixture stages 0 and .04 and expected elevations -2.09 and -2.05 m. Local integrated fixture execution BLOCKED: git ls-remote could not resolve github.com; authorized raw-byte materialization of previously archived Three.js and BVH packages failed. Exact candidate fixture source created in Git tree. Full integrated R243 validation NOT RUN; no claim that lifecycle test now passes. Do not advance beyond publication repair until complete geometry regression and actual hosted acceptance. Full generated dependency inventory still requires a complete checkout. No additional dependencies or source data requested.

## Dependency delta and historical register
- [tests/local-patch-publication.ts](../../../../tests/local-patch-publication.ts) now directly imports LocalCanalMask.ts, LocalTerrainFrame.ts and ResolvedWaterwaySegment type in addition to the prior real LocalEnvironment prototype, grid and floating origin. Existing consumer scripts/validateGeometry.mjs unchanged. Tests actual lifecycle and mask contract.
- [tests/local-canal-mask-transaction.ts](../../../../tests/local-canal-mask-transaction.ts) keeps all existing imports and adds bedAt rollback/expiry assertions. Same consumer.
- [localEnvironment.ts](../../../../src/planet/localEnvironment.ts) and [localCanalMask.ts](../../../../src/planet/localCanalMask.ts) unchanged; new tests consume their current methods.
- Historical full [R239 register](milestone-1-master-repair-register-r239.txt), [R241 audit](r241-waterway-junction-audit.md), [R242 audit](r242-terrain-integrity-audit.md) and [R242 map delta](r242-terrain-map.md) preserved.
- R243-D1 hosted lifecycle fixture missing bedAt: candidate repaired, integration not run. R242-D1–D7 remain open for runtime/physical acceptance; R241 openings retained. No new gameplay feature, version bump or changelog release entry in this uncommitted round.

[Hub](../README.md) · [Continuation](continuation-state.md) · [Quality](quality-register.md) · [Operations](operations.md).
