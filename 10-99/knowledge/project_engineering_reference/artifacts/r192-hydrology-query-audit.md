# R192 — global hydrology candidate rejection (staged 2/2)

Base release: f18f21e137dfc307acd5f52ec3aa53bff7e63371 (R190, v0.1.145-alpha). Hosted build 45efa912-807b-4a6e-94f5-fe6ac2ee0d4f failed 233/235 geometry suites. R187 remains deployed. R191 candidate a2e222ffb58f9417c7acc4207406468665f439eb recovered; six source payloads verified, coordinate LRU fresh 69,345 controls PASS. Historical R191 real-constructor fixture fixes passed with pinned Three/BVH; not rerun here.

## Root cause and approach
R191 CPU profiles identify finite chord distance and waterway ranking among major construction hotspots. The metric previously evaluated every candidate fully. A conservative projected east/north square rejection skips chords wholly outside a caller's radius, with 1m roundoff guard; exact final squared-distance thresholds, side, interpolation, source precedence and tie ordering unchanged. Coast uses its search radius, channel uses max(search radius, half-width). No change to source topology, terrain dimensions, permanent assets, dependencies or release version.

## Validation
618,730 deterministic comparisons against exact R190 metric, 323,758 eligible comparisons, 118,450 rejected, no differences in admitted distance/sign/t. Two ranking and two invalid-radius controls. Scoped strict source typecheck PASS. Synthetic 990,000 segment comparisons per run, four paired rounds each: 55m original 29.73–34.04ms, candidate 18.30–20.19ms; 550m original 31.46–34.79ms, candidate 27.26–28.26ms; identical hit counts and checksums. Not archived-world timing. Local geodesy harness uses exact pinned function bodies and constants with structural type excerpts; full application and index integration NOT RUN. Full raw R187 archive/Three/BVH recovery blocked in current container. Do not infer live entry speedup.

## Cross-links
- [metric](../../../../src/world/hydrologySegmentMetric.ts)
- [index](../../../../src/world/narcoHydrology.ts)
- [regression](../../../../tests/hydrology-metric-bounds.ts)
- [runner](../../../../scripts/validateGeometry.mjs)
- [R191 audit](r191-release-audit.md)
- [R191 register](milestone-1-master-repair-register-r191.txt)
- [dependency delta](r192-dependency-delta.md)
- [complete register](milestone-1-master-repair-register-r192.txt)
- [geodesy](geodesy-physics.md)

## Next gate
R193 cumulative commit only after real pinned index/world regression, both R190 failed suites, full geometry, pinned build/typecheck and deployment verification. Full static mapping semantic/runtime gaps remain. World entry remains OPEN, no ETA. Historical 8/139 partial, 0/139 accepted, 118 aliases; source registry last 5/20. No branch change in R192.
