"""File: tests/browser/diagnostic_json.py — strict bounded console JSON admission.

Engineering evidence only; owns structural JSON admission, not domain fields,
physical state, raw artifact collection, or smoke case decisions.
Depends on Python standard-library json. Consumers construction_diagnostics.py
and spawn_diagnostics.py; tests test_construction_diagnostics.py and
 test_spawn_diagnostics.py. Public decode_diagnostic_object(message,prefix,limit).
Limits are character counts; caller owns exact marker and domain-specific limits.
Deterministic, no IO or network. Reject duplicate decoded keys at every depth
(including escaped aliases), non-JSON constants and malformed/non-object input.
Rejected records return None; existing raw console artifact handling is unchanged.
Knowledge r201-diagnostic-admission-audit.md; docs/browser-smoke.md. Staged R201.
"""
import json


def _unique_object(pairs):
    # Decode names before comparison: escaped spellings can denote the same key.
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError("Duplicate diagnostic JSON key")
        result[key] = value
    return result


def _reject_constant(_value):
    # Python accepts NaN/Infinity by default; the JS JSON producer never does.
    raise ValueError("Non-JSON diagnostic constant")


def decode_diagnostic_object(message, prefix, limit):
    # Bound input before decoding; do not expose arbitrary console text.
    if not isinstance(message, str) or not message.startswith(prefix) or len(message) > limit:
        return None
    try:
        data = json.loads(message[len(prefix):], object_pairs_hook=_unique_object,
                          parse_constant=_reject_constant)
    except (ValueError, RecursionError):
        return None
    # Only JSON objects can be domain-specific diagnostic records.
    return data if isinstance(data, dict) else None
