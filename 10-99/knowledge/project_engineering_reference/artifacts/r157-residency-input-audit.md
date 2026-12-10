# R157 — native residency borrowed-input admission

**Status: Experimental native reference; staged attempt 2/5. Focused validation PASS; full integration NOT RUN.** 2026-12-10 America/Belize.

## Prior task audit

Published R155 v0.1.135-alpha engineering 5efdebf6d33ad74933d4ced2336bc37d7adc8563, main fa3412587663cabc3890fa2d7784714122d4f45f, exact identical tree f41e3c5690131508542ef63dd93ef4a78c246af3. Cloudflare exact primary build 4fcd7354-3cbd-4686-92b8-bb1726cdb8a0 remains SUCCESS; engineering automatic builds true, Workers Builds previews false, workers.dev enabled and previews false. No fresh hosted source change or independent served HTTP. Prior hosted 211/211 geometry, 5382 chunk records and static release preflight remain historical to R157.

Exact R156 staged tree 8c84b3c69b7c68b6e9e5575f8e75f9fa63646aa2 recovered, 1307 blobs nontruncated. Scoped archive 15/15 SHA-256 checks passed. R156 residentGeometry.cpp/.hpp and residentCapacity64_test.cpp matched recorded Git blob hashes; original focused GCC optimized test rerun PASS, moved oversized batch 1 ordinary allocation. Existing R156 runner registration independently confirmed.

## Defect and root cause

R156 limits candidate allocations inside apply, but the public by-value std::vector<ChunkGeometry> parameter still copies an entire borrowed lvalue before entering the function. Exact R156 baseline plus extended fixture: 4096 distinct replacement chunks, owner cap 2 chunks/3 faces, 4098 ordinary allocations on rejected borrowed request; abort exit 134 from regression threshold. This is a controlled synthetic defect, not an observed player OOM. A moved request remains cheap, so the original R156 fixture alone did not detect it.

Replace by-value apply with const-reference and rvalue-reference overloads. Both call one read-only preflight (same revision/rounding, operation and aggregate capacity checks), then one private publication routine; borrowed input is copied only after admission, moved faces are transferred after admission. Both preserve prior published snapshot on failure; borrowed input remains unchanged. Rvalue caller input may be partially consumed if later publication fails, and its outer vector need not be empty. Callers must not rely on moved-from contents; external serialization remains mandatory. This is a source API signature change; rebuild consumers, full caller compatibility NOT VERIFIED. No new source dependency, format, geometry policy or external library.

## Actual validation

GCC 14.2 and Clang 17 optimized builds plus GCC ASan/UBSan nonrecovering run PASS with real TriangleIndex. Borrowed batch now 1 allocation, original moved batch 1; stale borrowed rejection bounded, accepted borrowed rebalance unchanged, nine inherited rollback controls, explicit eviction/addition, old lease and actual visible/solid hit identities pass. Three tested local Git blob identities exactly match remote staged source. No new runner because the existing R156 fixture is extended and already registered. Count excludes caller input, aligned allocations, allocator internals, total bytes and BVH construction/retained leases. No claim of total RAM or game fps improvement.

## Remaining gates

Direct Git and public Worker DNS lookups yield no address in local container; complete repository/locked environment not recovered. Full native suite, source-call inventory regeneration, full application, strict precision rerun and browser acceptance NOT RUN. Original geographical data qualification, actor solver, GPU, production streaming, physical reconstruction remain open. No permanent world asset or legacy browser source change. 139 historical requirements, 118 aliases, 8/139 partial, 0/139 formal preserved; no new milestone credit. Stage only; two attempts accumulated, zero fully eligible rounds until applicable complete validation. No new release, no owner smoke request for undeployed reference. ETA unavailable. Next recover full candidate/locked environment, run full native and application checks and return to qualified physical reconstruction.

[Evidence](r157-residency-input-evidence.txt) · [Dependency delta](r157-dependency-delta.md) · [Complete register](milestone-1-master-repair-register-r157.txt) · [R156 audit](r156-residency-capacity-audit.md) · [Handoff](continuation-state.md) · [Native physical](native-physical64.md) · [Persistence](persistence.md).
