# R202 incremental dependency delta

- constructionCoordinateLru.ts retains exact public API and original dependency/consumer edges; internal Row type, find helper and two eviction representations. 84 physical lines.
- tests/construction-coordinate-lru.ts retains independent oracle and adds representation witnesses; 70 physical lines. No new imports or runner entries.
- Existing R200/R201 changes and 985 static rows preserved. Updated two code rows. Release package/lock only version bump. Full static semantic/native/runtime scan pending. Benchmark/loader archived as evidence .txt, not production code or test runner dependencies.

[R202 release audit](r202-release-audit.md) · [R202 validation evidence](r202-validation-evidence.txt) · [R202 benchmark](r202-archive-cpu-benchmark.txt) · [R202 dependency delta](r202-dependency-delta.md) · [Complete R202 register](milestone-1-master-repair-register-r202.txt).
