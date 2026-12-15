# R218 — Shared architecture collision record admission

Baseline: R217 `d286ab1b723fea80353295fbca6b28d0a83db868`, v0.1.154-alpha. Uncommitted 1/2; R220 cumulative release target. [Prior audit](r217-release-audit.md), [prior register](milestone-1-master-repair-register-r217.txt).

## Defect and root cause

The R217 gates validate packet shape and finite mesh arrays, but physical record members bypassed the collision registry's R173/R176 admission until later. Baseline experiment: worker owner gate accepted a packet containing NaN latitude; checkedPacket accepted its matching legacy digest; validateCollisionBundle rejected the record. Reject earlier rather than let invalid support enter a cache or batch. Shared scope: all architecture owners, not a location-specific workaround.

## Decision and implementation

Extract record-only checks as validateCollisionRecords in collisionIndexAdmission.ts; retain the existing bundle bounds, culvert and index budget checks and original record-check order. architectureCollisionRecords.ts adapts the three existing record arrays and rejects holes, primitive and non-record elements. Both worker batch owner admission and persistent checksum admission call it after existing mesh gates. No geometry mutation, new library, cache version bump, digest formula change or fabricated chunk envelope. New test is registered by architecture-stream.ts. Unexpected errors propagate; known invalid record data returns rejection. This verifies the existing physical field contract, not full semantic record validity, owner equivalence, all flag/string fields, door/sign/inspection validation, geometry coverage or site accuracy.

## Validation

77 new assertions across 18 malformed cases plus valid and empty controls. Six previous scoped suites: 321 checks and 200000 angular comparisons. Strict TypeScript 5.8.3 with structural adapters passed. Test-only replay adapters are excluded from source overlay. Collision query helper text fetched from connector has a local blob hash different from connector-reported blob SHA; scoped result is not an exact full-repository replay. Production build, real worker/IndexedDB/GPU, actual player/road/collision acceptance and latency NOT RUN for R218. Existing hosted R217 validation separate; no runtime improvement claimed. Preserve historical 8/139 partial, 0/139 formal, 118 aliases.

## Next

R219 re-audit and verify full pinned dependencies and exact source identities; audit remaining door/sign/inspection metadata and archive compatibility. R220 cumulative commit and changelogs, only after gates. Full inventory re-scan outstanding. [Evidence](r218-validation-evidence.txt) · [Dependency delta](r218-map.md).
