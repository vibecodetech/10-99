# R177 — Scoped dependency map delta

[Flight policy](../../../../src/character/characterFlight.ts) retains exports and owns speed/velocity policy, no new dependencies. [Character controller](../../../../src/character/characterController.ts) supplies existing sampled support/bed/stage; no new imports. New [fixture](../../../../tests/player-flight-altitude.ts) imports existing policy and node:assert/strict; [geometry runner](../../../../scripts/validateGeometry.mjs) runs via existing list. [Actor fixture](../../../../tests/character-flight.ts) and [registry fixture](../../../../tests/collision-index-admission.ts) retain import edges. Incremental map 918 rows/3597 literal edges, full regeneration not run. Controller approximate governed LOC 476 (line-based screen); no new oversized file. No dependency versions changed.

[R177 audit](r177-player-flight-audit.md) · [Evidence](r177-validation-evidence.txt) · [Map](generated-file-map.md).
