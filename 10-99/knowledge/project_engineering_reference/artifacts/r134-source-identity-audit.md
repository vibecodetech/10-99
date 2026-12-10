# R134 — Same-byte catalogue admission and acyclic provenance

**Status:** Implemented offline source-admission repair; uncommitted, not deployed. [Current handoff](continuation-state.md) · [Prior R133 audit](r133-catalogue-audit.md) · [Registry](source-registry.md) · [Captured evidence](r134-source-identity-evidence.txt) · [Complete register](milestone-1-master-repair-register-r134.txt).

## Baseline and reproduced failures

R133 tree `0ad777e8a5e5e1b19690c43c08a6c66ad0d55b94`, 49/49 outer and 1,166/1,166 source checksums; previous canonical, extraction and registry tests pass. Published R130 unchanged, exact Cloudflare build success independently checked. A deterministic test replaces a road table when its first read stream ends; R133 parses the substituted canonical name and matching raw tag instead of the verified original. Prior regression exits 1. A second test creates two mutually dependent registry records; R133 exits 1 because no cycle rejection occurs. These are controlled software defects, not observed game geometry errors.

## Root cause and contracts

`catalogueArtifactBytes.mjs` owns metadata, path resolution, byte count and SHA-256. `verifiedArtifactBlocks` hashes each binary block before yielding it; `readCatalogueRows(root, meta)` consumes the same blocks and the final checksum comparison runs at exhaustion. The validator stages records locally and returns only after all streams and semantic gates succeed. Side tables use `readVerifiedArtifact` to verify and parse one resident buffer. Source manifest is parsed from a single buffer; the raw PBF is verified separately and its returned path is not a lease. The change removes the hash-then-reopen window, not every possible concurrent mutation or symlink race. No cross-file atomic snapshot, authenticated external manifest, resource budget for single huge records, nationwide memory benchmark, or later-path immutability is claimed. No data/serialization/geometry change; expected digest must be independently trusted.

`auditSourceRegistry.py` builds the directed source dependency graph, resolves roots using an iterative queue, rejects unknown/self edges and any residual cycle or cycle-dependent chain. Complexity O(V+E) time and storage. It verifies graph consistency, not source truth or independent surveying. Forward references remain supported; original records unchanged.

## Results and scope

R134 reproduces two R133 defects: a canonical road table replaced after its separate checksum read admits an unverified record, and the source registry admits cyclic provenance. Replace the hash/reopen path with shared `catalogueArtifactBytes.mjs`: NDJSON hashes the consumed stream and admits only after complete digest/size validation; membership/overview/search parse their verified resident buffer. `auditSourceRegistry.py` now validates acyclic provenance iteratively. Actual prior failure and repaired raw/zlib integration, four exact-byte mismatch controls, two cycle controls and an acyclic forward-reference control pass. All 21 native configurations, 407,304 orientation permutations, 15 Python methods, 10 source-only geometry and 4 additional dependency-free JS fixtures, 5,382 world records and release identity pass. Registry, 97-pack census and 634 retained-road audit replay byte-for-byte; all five pinned GitHub blobs independently match local identities. Fifteen original-source registry entries remain blocked; renewed Project/Library recovery did not yield original bytes. Strict precision FAIL (26 runtime lexical candidates; 262,144 legacy samples, 821 saturated). Locked offline install FAIL (ENOTCACHED yoga-layout 3.2.1); application typecheck/build/browser/GPU/actor/owner NOT RUN. No new runtime geometry, permanent assets, dependency versions or release changes. No phase advancement or additional milestone credit.

## Source and test map

| Module | Contract / consumers |
|---|---|
| [catalogueArtifactBytes.mjs](../../../../scripts/narco/catalogueArtifactBytes.mjs) | Node fs/crypto, [archive path](../../../../scripts/narco/sourceArchiveSnapshot.mjs); exact provisional stream or verified resident buffer |
| [catalogueJson.mjs](../../../../scripts/narco/catalogueJson.mjs) | Canonical framing, same-stream identity; consumer validator |
| [validateNativeSourceCatalogue.mjs](../../../../scripts/narco/validateNativeSourceCatalogue.mjs) | Detached admission; consumers [import](../../../../scripts/narco/importNativeBelizeSource.mjs), [construction adapter](../../../../scripts/narco/readNativeConstructionSource.mjs) |
| [nativeSourceCatalogue.mjs](../../../../scripts/narco/nativeSourceCatalogue.mjs) | Writer contract, unchanged output |
| [catalogue-json.mjs](../../../../tests/catalogue-json.mjs) | Four exact-byte mismatch controls, prior encoding/framing controls |
| [osm-pbf-extraction.mjs](../../../../tests/osm-pbf-extraction.mjs) | Raw/zlib integration, controlled road/side-table replacement, registered geometry test |
| [auditSourceRegistry.py](../../../../scripts/narco/auditSourceRegistry.py) | Strict JSON via sourceEvidenceJson.py; graph and local identity |
| [test_source_registry.py](../../../../tests/native/test_source_registry.py) | Two cycle controls, acyclic forward reference; existing path/identity tests |

See [static dependency map](generated-file-map.md), [source readiness](corridor-source-readiness.md), [physical roadmap](physical-world-roadmap.md), [governance](governance.md), [decisions](decision-log.md), [validation](validation.md), [operations](operations.md), [changelog](../../../../CHANGELOG.md). The local parser is TypeScript 5.8.3, not prescribed 5.9.3; Node is 22.16.0, not 22.23.5. Exact original sources still inaccessible; no download request without verified link. No changes to paused timers. No commit.
