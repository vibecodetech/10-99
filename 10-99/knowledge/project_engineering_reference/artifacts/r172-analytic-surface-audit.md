# R172 — Analytic physical surface admission

## Baseline and reproduced defect

Recovered exact R171 tree d015ac4b5494889690f52fe790760e1d60230fec; all six scoped source identities matched and 528/528 replay passed. R171 validated coordinates and selection, but analytic disk/strip branches consumed unchecked metre scales, centre/endpoints, radius/width and elevations. NaN comparisons could admit support or miss without rejecting input. Infinite projected distances could become a miss. New 420-control fixture (393 negative, 27 positive, three charts) produced 252 failures against R171. No evidence of production source corruption or attribution to every historical visual defect.

## Repair and decision

Extend shared pure collisionQueryInput.ts with requireCollisionMetricScale (finite positive metres per degree); reuse position, radius and height guards only for analytic paths in surfaceTopElevation.ts. Reject inverted annuli and nonfinite computed distance, projection, station and evaluated elevation. Preserve valid formulas, short strip exclusion, endpoint slack, signed heights and triangle authority. Unused analytic fields are not direct triangle operands; index admission still owns padding metadata. No new dependency, location-specific patch or geometry change. Explicit RangeError, no silent fallback. Physically incorrect tiny positive scales/underflow, malformed triangle/slab/building/barrier data, bounded cell allocation and caller recovery remain open. Extra checks not performance benchmarked.

## Validation and scope

R172 420/420; R171 528/528; R169 1247/1247; R168 378/378; six adjacent fixtures PASS, ten suites total with pinned tsx 4.20.6. 52 exact R171 baseline paths and three tested R172 blobs; current exact lock/package/tsconfig and all 105 required dependency payloads independently restored, offline npm ci PASS. Scoped strict TypeScript 7.0.2 bundler PASS; local Node22.16 vs hosted 22.23.5. Exact geometry runner syntax PASS; all 105 public files and 12 validator paths matched remote fingerprints, fresh world integrity 5382/5382. Full exact application/geometry/build/native matrix NOT RUN; GPU/browser/owner NOT VERIFIED. R170 exact hosted build successful, active Worker 100%. Geography registry last 5/20, strict precision historical FAIL/BLOCKED, 8/139 partial, 0/139 formal, 118 aliases. No release or branch movement. R172 2/4, R175 fifth-round release conditional. Next R173 publication/index admission, atomic replacement and bounded enumeration; preserve all outstanding physical/visual reconstruction work.

[R172 audit](r172-analytic-surface-audit.md) · [Evidence](r172-validation-evidence.txt) · [Dependency delta](r172-dependency-delta.md) · [Complete register](milestone-1-master-repair-register-r172.txt) · [Static map](generated-file-map.md) · [Prior R171 audit](r171-direct-query-audit.md).
