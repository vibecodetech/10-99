# 10-99 audit remediation status

The existing engineering/smoke-remediation branch is the active development branch. Six previous remediation commits were fast-forwarded into it at the owner's direction. Subsequent repairs are directly committed here.

## Actual validation
Node v22.16.0 executed the fixed-step-clock, building-envelope, waterway-dimensions and building-height tests successfully against exact source/test Git blob checksums from b607e4fa76230929373dc0946a894557bc3ca8bc. These four isolated tests do not establish a production build or runtime acceptance.

The execution environment cannot resolve github.com or registry.npmjs.org, so a complete clone and dependency installation, dependency lock generation, production compilation and browser testing were not performed locally. The committed GitHub Actions workflow requests dependency resolution, typecheck, unit and geometry tests and production build; actual workflow outcome is separate evidence, not asserted here.

## Remaining scope
Independent bridge/road traversal, railing and ceiling collision, complete three-dimensional collision, water volume physics, geographically accurate banks and seawalls, building-specific evidence and legacy height migration, Pallotti indexing, authoritative multi-source research, full persisted physical assets and schema migrations, full Always-On decomposition, dependency lock and GPU profiling remain open or not independently verified. No geographic data was invented or regenerated. Existing world assets remain unchanged.

Current bridge sidewalk mesh and collider share endpoint slope; corner joins, exact surface identity and complete bridge coverage require geometry and runtime tests. Hash verification requires browser Web Crypto; HTTPS or localhost is necessary. The previous build remains a valid rollback commit in Git history.
