"""File: tests/browser/construction_diagnostics.py — allowlisted CPU phase evidence.

Engineering-only parser for CHUNK_CONSTRUCTION_PROFILE emitted by localEnvironment.ts.
Depends on diagnostic_json.py/math; consumer evidence.py; tests test_construction_diagnostics.py.
Units: milliseconds, completed CPU chunk counts. No browser control, source IO,
raw strings or actor readiness claim. Malformed input returns None; invalid clock
reports remain explicit. Fixed phase keys, bounded input.
R199: returned transactions require complete ready/retained/built/indexed counts;
failed transactions retain partial evidence. Knowledge r197-entry-profile-audit.md,
r199-release-audit.md; tests test_construction_diagnostics.py.
R200: retain historical aggregate-only reports; admit a complete mesh partition
only when its finite nonnegative durations reconcile to the aggregate.
R201: strict shared JSON admission and consistent measured partial totals;
no builder/index interval on successful zero-build reports. Knowledge
r201-diagnostic-admission-audit.md; staged.
"""
import math
from diagnostic_json import decode_diagnostic_object

PREFIX = "CHUNK_CONSTRUCTION_PROFILE "
PHASES = ("prefetch", "demand", "context", "topology", "signature", "retention",
          "mesh", "accounting", "index", "attachment", "publication", "cleanup")
MESH_PHASES = ("setup", "roads", "nativeGround", "roadProjection", "buildings",
               "buildingProjection", "signs", "props", "propProjection", "landmarks",
               "landmarkProjection", "instances", "support", "finalize", "cleanup")
COUNTS = ("readyChunks", "retainedChunks", "builtChunks", "indexedChunks")


def _duration(value):
    # Check bounds before math on untrusted large Python integers.
    return type(value) in (int, float) and 0 <= value <= 86400000


def parse_construction_profile(message):
    # Exact marker, bounded JSON and fixed numeric projection; no arbitrary fields.
    data = decode_diagnostic_object(message, PREFIX, 2048)
    if data is None or data.get("outcome") not in ("returned", "failed"):
        return None
    if type(data.get("timingValid")) is not bool or not _duration(data.get("elapsedMs")):
        return None
    phases = data.get("phaseMs")
    if not isinstance(phases, dict) or set(phases) != set(PHASES):
        return None
    if not all(_duration(phases[p]) for p in PHASES):
        return None
    # Invalid clocks stop accrual; the producer still sums the measured partial
    # intervals. The flag is not permission to admit contradictory totals.
    if not math.isclose(sum(phases.values()), data["elapsedMs"], rel_tol=1e-9, abs_tol=1e-6):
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
    # A successful retained-only or outside-coverage return never enters a
    # builder or index. Failed builds may record partial work before completion.
    if data["outcome"] == "returned" and counts["builtChunks"] == 0 and (
            phases["mesh"] != 0 or phases["index"] != 0):
        return None
    result = {"outcome": data["outcome"], "timingValid": data["timingValid"],
              "elapsedMs": data["elapsedMs"], **counts,
              "phaseMs": {p: phases[p] for p in PHASES}}
    # Older archived reports intentionally lack the partition; never invent one.
    if "meshPhaseMs" in data:
        mesh = data["meshPhaseMs"]
        if not isinstance(mesh, dict) or set(mesh) != set(MESH_PHASES):
            return None
        if not all(_duration(mesh[p]) for p in MESH_PHASES):
            return None
        # Even an invalid clock must preserve the measured partial partition.
        if not math.isclose(sum(mesh.values()), phases["mesh"], rel_tol=1e-9, abs_tol=1e-6):
            return None
        result["meshPhaseMs"] = {p: mesh[p] for p in MESH_PHASES}
    return result
