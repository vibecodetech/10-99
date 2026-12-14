"""File: tests/browser/spawn_diagnostics.py — allowlisted spawn trace bridge.

Purpose: expose bounded structured timing from spawnPreparation.ts in CI logs.
Responsibilities: parse exact marker, validate types/enums, project safe fields.
Non-responsibilities: raw console forwarding, player control, failure decisions.
Layer: engineering evidence; no persistent state, IO or network.
Depends on diagnostic_json.py; consumer evidence.py; test_spawn_diagnostics.py.
Units: integer generation, chunk count, elapsed milliseconds.
Contract: never return arbitrary strings, extra keys or invalid numerics.
Failures: invalid record returns None; underlying raw artifact stays unchanged.
Knowledge: docs/browser-smoke.md, continuous-repair-loop.md,
r201-diagnostic-admission-audit.md. R201 shared strict JSON admission; staged.
"""
from diagnostic_json import decode_diagnostic_object

PREFIX = "SPAWN_PREPARATION_PHASE "
EVENTS = {"begin", "load_ready", "construct_begin", "construct_end", "failure", "cancelled"}
PHASES = {"reserve", "load", "construct"}
REASONS = {"none", "deadline", "chunk_unavailable", "exception", "superseded"}

def parse_spawn_phase(message):
    # Only exact structured records qualify; unrelated console text is never printed.
    data = decode_diagnostic_object(message, PREFIX, 1024)
    if data is None:
        return None
    fields = {"event": EVENTS, "phase": PHASES, "reason": REASONS}
    result = {}
    for key, allowed in fields.items():
        value = data.get(key)
        if not isinstance(value, str) or value not in allowed:
            return None
        result[key] = value
    # Reject booleans, arbitrary payloads and implausibly large numbers.
    for key, upper in (("generation", 1000000), ("chunkCount", 1000000), ("elapsedMs", 86400000)):
        value = data.get(key)
        if type(value) is not int or not 0 <= value <= upper:
            return None
        result[key] = value
    return result
