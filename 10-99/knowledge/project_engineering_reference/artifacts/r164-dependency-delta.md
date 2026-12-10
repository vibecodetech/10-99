# R164 — portable locked dependency transfer mapping
| Owner | Contract | Consumers |
|---|---|---|
| [lockedNpmRecovery.py](../../../../scripts/lockedNpmRecovery.py) | Explicit CLI, exact lock inventory, registry acquisition, npm seed; dispatch offline transfer | recovery scripts/tests and engineering operator |
| [lockedNpmPayloadStore.py](../../../../scripts/lockedNpmPayloadStore.py) | SHA512 admission, bounded per-payload stream, atomic per-file publication | recovery CLI, transfer module, tests |
| [lockedNpmTransfer.py](../../../../scripts/lockedNpmTransfer.py) | Versioned partial archive, strict verification, offline full assembly; no network/npm | recovery CLI, transfer regression |
| [test_locked_npm_transfer.py](../../../../tests/native/test_locked_npm_transfer.py) | Portable subset roundtrip and fail-closed negatives; fixture reused from test_locked_npm_payload_store.py | engineering validation |
No package dependency introduced. Python import edges documented manually; static generated map includes 904 authored paths and 3560 literal TS/native edges. Full runtime graph remains incomplete. [Audit](r164-locked-transfer-audit.md) · [R163 delta](r163-dependency-delta.md) · [Evidence](r164-validation-evidence.txt).
