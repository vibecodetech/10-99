# R220 — cumulative R218–R220 architecture admission release v0.1.155-alpha

[Hub](../README.md) · [R218 audit](r218-collision-record-audit.md) · [R219 audit](r219-metadata-admission-audit.md) · [Evidence](r220-validation-evidence.txt) · [Map](r220-map.md) · [Register](milestone-1-master-repair-register-r220.txt)

## Baseline and repair
R217 d286ab1b723fea80353295fbca6b28d0a83db868; R219 tree 075eef8c25b5655bdea58cb38b6bf41952c97a85. Recovered archive 75/75 SHA256, eight cumulative candidate and four baseline source identities verified; exact collisionQueryInput.ts SHA dd5cba6b9482df375dc8f47ca7803b5301471981. Eight initial suites PASS 529 assertions and 200000 angular comparisons. The door runtime stores changed poses by definition ID, not by chunk. R219 only rejects duplicate IDs inside a single packet. Reproduced duplicate IDs across two incoming owners and across an incoming and retained owner; both baseline tests exit 1. R220 checks all retained and incoming packet door keys before any merge, using architectureResultOwners.ts and architectureStream.ts. Reject the incoming batch atomically and retain the previous owner; missing packets use existing local reconstruction. No geometry, geographic data, checksum formula, dependency or persistent schema change. The gate does not prove identity of synchronous fallback records or complete source uniqueness.

## Validation and remaining scope
Fresh final eight scoped suites 549 assertions (100 owner checks, up from 80), 200000 angular comparisons and strict scoped TypeScript 5.8.3 PASS with isolated adapters. No weakened previous checks. Full pinned app, real builder/archived-data compatibility, geometry, production build, browser/GPU/player NOT RUN locally; DNS prevents full checkout. Existing hosted build must run without bypass before automatic deployment; R217 remains last verified deployed baseline at preparation. No measured loading or FPS gain; new set scan adds linear door-count work. Historical 8/139 partial, 0/139 formal, 118 aliases unchanged. No production promotion. Next R221 uncommitted 1/2: verify hosted result and actual archive compatibility; source ownership of fallback and real entry profiling remain open.

## Changed-file identities
- [src/planet/architectureResultOwners.ts](../../../../src/planet/architectureResultOwners.ts): `d047dd8066e978c905dcd8753b90361e09267adb`
- [src/planet/architectureStream.ts](../../../../src/planet/architectureStream.ts): `35cc17ec9cbaa819f5d4eeb5799bf45cc342a767`
- [tests/architecture-result-owners.ts](../../../../tests/architecture-result-owners.ts): `df424d0e94180583e4cfbb5046c15d4e232f29b6`
- [tests/architecture-stream.ts](../../../../tests/architecture-stream.ts): `3160cdec8632271631e80a1b27484fd626b4ae1c`
