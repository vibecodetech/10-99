# R209–R211 · 0.1.152-alpha · 14 December 2026

[Hub](../README.md) · [R208 deployment](r208-deployment.md) · [R209 diagnosis](r209-entry-diagnosis.md) · [Ownership and code](r211-map.md) · [Local results](r211-validation-evidence.txt) · [Replay](r211-replay.txt) · [Full register](milestone-1-master-repair-register-r211.txt) · [Changelog](../../../../CHANGELOG.md)

## Decision and acceptance

R209 measured a bottleneck in synchronous construction of every building before control. R210 separates occupied detail from distant shells and reuses water bounds. R211 stages geometry and collision together. No fixed starting area, preset requirement, new control, reduced chunk radius or coordinate substitution. The selected WGS84 location drives the same policy everywhere. Coverage still depends on available native sources.

| CPU replay at 17.4956, −88.1864 | Seconds | Scope |
|---|---:|---|
| R208 archived inputs | 138.687 | 119.119 in buildings |
| Worker construction with no stored packets | 23.953 | 9.565 worker and 14.388 reconciliation |
| Local static archive | 19.979 | 4.765 worker and 15.214 reconciliation |

Single observations on a shared host. Six chunks ready, five with buildings. The archive run used a local file adapter and approximately 1.78 GB process RSS. Source hydration, real browser persistence, network, WebGL, shaders, GPU transfer, responsive input and device constraints remain outside these timings. The under-60-second target is OPEN. The R208 browser could not start WebGL 2.

## Architecture decision R211

Use 0.002° demand cells only for reuse. Include footprints intersecting the half-cell plus 190 m axis margins, wrapped at the seam. Keep distant physical shells. Delay interior, access and decorative work. Reuse candidate subsets for nearby terrain samples only under identical source and radius with a 32 m conservative margin. Exact segment tests remain authoritative. 1,600 parity checks eliminated 85,372 candidates.

Stage detached local-metre packets in a dedicated module worker. Verify source context, mask and checksums. IndexedDB is an evictable mirror. The immutable project archive contains five packets across 18 parts (17,599,482 compressed bytes) for the measured context. A matching key may reuse a packet anywhere. Other contexts build on demand. Extend the index offline with `npm run bake:architecture -- 17.4956 -88.1864` or other covered coordinates. Review and commit generated catalog and files together. Rebuild and version the key for future changes to construction semantics. Runtime eviction leaves project assets intact.

During movement retain physical support while changed chunks prepare. Reversal cancels superseded work. New sources, rapid movement beyond overlap or a failed worker can still force synchronous construction. Worker deadline 35 s. Static reads have a 4.5 s per-fetch timeout and a cutoff for starting further reads. Slow reads, memory pressure and retries can miss the target. Roads, projection and collision indexing still occupy the main thread. No third-party geographic service is required.

## Verification and open work

Local PASS across 246 geometry/source suites, 16 unit checks, 34 Python checks, release and path preflight, six packaged artifacts and 5,382 chunk records. Archive round trips and corruption controls rerun after framing changes. Node 24 type stripping and test adapters substituted for unavailable local tsx and browser capabilities. Reconstruct the [harness](r211-replay.txt) at the indicated relative paths and run `node --import ../adapter3.mjs --import ../thread.mjs --import ../static-worker.mjs tests/r211-static.ts` from the checkout. Exclude the static adapter to exercise a miss. Hosted checks and deployment require independent verification.

Next measure cold, warm and uncatalogued entry through first responsive movement, including an arbitrary non-preset destination. Inspect ARCHITECTURE_READY hits, archives, writes, frame stalls and peak memory. Cross detail boundaries on foot and in flight, reverse mid-job, test door persistence and collision parity, change destinations rapidly and corrupt cache entries. Extend archive coverage and move remaining blocking stages only with equivalent physical evidence. Owner visual and traversal acceptance open. Revert this cumulative change as a unit if required. Do not delete source world data.
