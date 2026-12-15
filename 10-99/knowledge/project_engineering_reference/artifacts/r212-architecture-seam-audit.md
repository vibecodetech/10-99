# R212 — global architecture streaming seam correction (candidate)

[Hub](../README.md) · [R211 audit](r211-release-audit.md) · [R209 diagnosis](r209-entry-diagnosis.md) · [Evidence](r212-validation-evidence.txt) · [Dependency delta](r212-map.md) · [Full register](milestone-1-master-repair-register-r212.txt)

## Baseline and decision
Exact R211 branch c45c6584a7f565648b29e0976864335e972b6bd9, v0.1.152-alpha. Cloudflare success and 100% traffic independently verified. Owner reports live entry under 60 seconds; do not promote this to universal hardware/destination acceptance. The public manifest request and GitHub DNS checkout failed in this environment. The local R211 19.979 s CPU replay excludes real GPU/network. Static packet coverage remains five packets and 18 parts for one measured context; no fixed spawn location. No change to source or immutable archive.

## Root cause
architectureDemand already wraps footprint offsets at ±180°, but ArchitectureStream.resolve previously used raw absolute longitude subtraction against a .0024° movement overlap limit. At a nearby seam crossing with changed mask, the worker starts then is immediately terminated, selecting a synchronous fallback. Baseline reproduced eastward and westward; ordinary meridians retained the worker.

## Correction
Use the same signed shortest longitude offset for the footprint and worker guard. Preserve .0024° guard, demand-cell quantization, cancellation rules, source identity, revision, geometry and collision publication. No new dependencies. This is a targeted native global engine repair, not a Belize exception. No observed whole-game performance figure for R212.

## Validation/limits
[Regression source](../../../../tests/architecture-stream.ts) extends the existing mock-worker suite for both seam directions plus six ordinary meridian controls. Connector replay of fetched source bodies with TypeScript-only syntax/import removal, mock Worker, clock and equatorial metric: baseline 6/8, candidate 8/8 retention/worker state checks. Full new test file, pinned typecheck, hosted suite, actual GPU/player movement and source map regeneration NOT RUN. Full checkout DNS unavailable. Review other deferred issues: source-set/revision changes can force synchronous rebuilding, source snapshot clone and packet decompression memory, static coverage and physical seam support, all not resolved by this change. No global under-60 guarantee.

## Acceptance
R212 remains uncommitted round 1/2. R213 must recover the exact overlay, verify current branch, rerun the full registered suite and audit failure/cancellation paths before expanding performance changes. R214 cumulative commit with all release ledgers and full generated map after validation; no destructive or branch promotion operation. Historical repair register preserved verbatim with appended checkpoint.

Second replay of exact staged source blobs: baseline/candidate worker retention 6/8→8/8, worker completion 8/8→8/8, fast-travel fallback 8/8→8/8, reversed movement 6/8→8/8; 100,000 independent modulo-offset comparisons and 10,000 baseline/candidate footprint-mask comparisons PASS; ±180 aliases both zero. Synthetic Worker, clock, terrain and WGS84 differential metric adapters; explicit TS-only syntax removal. Full application suite still NOT RUN. Cloudflare R211 build logs independently confirm tsc --noEmit, test:unit command, 246/246 geometry, 5382 world records failures=0, architecture stream/archive tests, production build and exact release identity; 104 world files, 176 production files, largest asset 13,239,074 bytes. User-reported Python count and live entry not independently measured. Bundle-size warning remains.
