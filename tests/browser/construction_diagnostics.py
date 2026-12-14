"""File: tests/browser/construction_diagnostics.py — allowlisted CPU phase evidence.

Engineering-only parser for CHUNK_CONSTRUCTION_PROFILE emitted by localEnvironment.ts.
Depends on json/math; consumer evidence.py; tests test_construction_diagnostics.py.
Units: milliseconds, completed CPU chunk counts. No browser control, source IO,
raw strings or actor readiness claim. Malformed input returns None; invalid clock
reports remain explicit. Fixed phase keys, bounded input.
R199: returned transactions require complete ready/retained/built/indexed counts;
failed transactions retain partial evidence. Knowledge r197-entry-profile-audit.md,
r199-release-audit.md; tests test_construction_diagnostics.py; staged.
"""
import json
import math

PREFIX = "CHUNK_CONSTRUCTION_PROFILE "
PHASES = ("prefetch", "demand", "context", "topology", "signature", "retention",
          "mesh", "accounting", "index", "attachment", "publication", "cleanup")
COUNTS = ("readyChunks", "retainedChunks", "builtChunks", "indexedChunks")


def _duration(value):
    # Check bounds before math on untrusted large Python integers.
    return type(value) in (int, float) and 0 <= value <= 86400000


def parse_construction_profile(message):
    # Exact marker, bounded JSON and fixed numeric projection; no arbitrary fields.
    if not isinstance(message, str) or not message.startswith(PREFIX) or len(message) > 2048:
        return None
    try:
        data = json.loads(message[len(PREFIX):])
    except (ValueError, RecursionError):
        return None
    if not isinstance(data, dict) or data.get("outcome") not in ("returned", "failed"):
        return None
    if type(data.get("timingValid")) is not bool or not _duration(data.get("elapsedMs")):
        return None
    phases = data.get("phaseMs")
    if not isinstance(phases, dict) or set(phases) != set(PHASES):
        return None
    if not all(_duration(phases[p]) for p in PHASES):
        return None
    # Valid timings cover one continuous, non-overlapping CPU interval.
    if data["timingValid"] and not math.isclose(sum(phases.values()), data["elapsedMs"], rel_tol=1e-9, abs_tol=1e-6):
        return None
    counts = {key: data.get(key) for key in COUNTS}
    if any(type(v) is not int or not 0 <= v <= 1000000 for v in counts.values()):
        return None
    if counts["retainedChunks"] + counts["builtChunks"] > counts["readyChunks"] or counts["indexedChunks"] > counts["builtChunks"]:
        return None
    # A returned reconciliation has completed every ready chunk and every new index.
    # Partial counts are legitimate only when the transaction failed. This is not
    # a player admission claim, and remains independent of timing validity.
    if data["outcome"] == "returned" and (
            counts["retainedChunks"] + counts["builtChunks"] != counts["readyChunks"]
            or counts["indexedChunks"] != counts["builtChunks"]):
        return None
    return {"outcome": data["outcome"], "timingValid": data["timingValid"],
            "elapsedMs": data["elapsedMs"], **counts,
            "phaseMs": {p: phases[p] for p in PHASES}}
