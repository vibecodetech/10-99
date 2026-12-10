"""File: tests/browser/route_failure_evidence.py — bounded route-failure checkpoint.
Engineering layer; owns diagnostic records only, never movement or game state.
Depends on the Evidence and GameUI duck-typed interfaces. Consumer world_route_smoke.py.
Public capture_route_failure. WGS84 degrees and HUD metres; deterministic record shape,
browser observation and file IO are best effort. Capture errors cannot replace the
original traversal failure. Tests test_route_failure_evidence.py. Knowledge browser-smoke.md.
No collider identity is inferred from the nearest-building inspector.
"""
def capture_route_failure(ui, evidence, target, samples):
    record = {"target": dict(target), "last": dict(samples[-1]) if samples else None,
              "sample_count": len(samples), "diagnostics": None, "errors": []}
    evidence.report.setdefault("route_failures", []).append(record)
    try:
        evidence.screenshot("route_failure_" + str(len(evidence.report["route_failures"])))
    except Exception as exc:
        record["errors"].append("screenshot: " + str(exc)[:500])
    try:
        record["diagnostics"] = ui.diagnostics()
    except Exception as exc:
        record["errors"].append("diagnostics: " + str(exc)[:500])
    finally:
        try:
            ui.close_dev()
        except Exception as exc:
            record["errors"].append("close_dev: " + str(exc)[:500])
    try:
        evidence.save()
    except Exception as exc:
        record["errors"].append("save: " + str(exc)[:500])
    return record
