"""File: scripts/ci/verifyMigration.py | immutable migration evidence.
Purpose: independently compare every original ZIP file with imported Git blobs.
Responsibilities: checksum, exact paths and byte parity; report mismatch explicitly.
Non-responsibilities: current gameplay validation, archive deletion or repository writes.
Layer/ownership: engineering; immutable archive and baseline commit; job-local JSON.
Depends on: Git CLI, Python stdlib, uploaded ZIP, migration commit c31c794.
Consumers: .gitlab/ci/engineering.yml migration_source_audit.
Contract: 418 unique source files, two bootstrap files, identical Git blob bytes.
Units: bytes, SHA-256, full Git SHA; no world coordinates.
Determinism/lifecycle: read immutable Git objects, write migration-audit.json.
Failure: malformed paths, missing blob, count or hash mismatch fail explicitly.
Tests: CI byte comparison against preserved archive; no gameplay claims.
Knowledge/ADR: .aistudio/knowledge/project_engineering_reference/artifacts/operations.md.
Status: implemented; first GitLab run pending.
"""
import hashlib
import json
import subprocess
import zipfile
from pathlib import Path, PurePosixPath

BASELINE = "c31c79408fb3aa932f2a5ab765d87886aa620478"
ARCHIVE = Path("10-99-engineering-smoke-remediation.zip")
ARCHIVE_HASH = "a1c4776968c805e162ba1d9d830157a5f267256eb3f09eea1ee90656b0bb91d5"
PREFIX = "10-99-engineering-smoke-remediation"
REPORT = Path("migration-audit.json")


def git(*args):
    """Read exact immutable Git object bytes without remote access."""
    return subprocess.check_output(["git", *args])


def verify(report):
    """Check the preserved archive, then compare baseline paths and contents."""
    actual = hashlib.sha256(ARCHIVE.read_bytes()).hexdigest()
    report["archive_sha256"] = actual
    if actual != ARCHIVE_HASH:
        raise ValueError("Archive checksum mismatch")
    expected = set()
    with zipfile.ZipFile(ARCHIVE) as archive:
        # Reject unexpected or ambiguous paths before reading immutable objects.
        for entry in archive.infolist():
            if entry.is_dir():
                continue
            parts = PurePosixPath(entry.filename).parts
            if len(parts) < 2 or parts[0] != PREFIX or ".." in parts:
                raise ValueError(f"Unexpected archive entry: {entry.filename}")
            path = "/".join(parts[1:])
            if path in expected:
                raise ValueError(f"Duplicate path: {path}")
            expected.add(path)
            if git("show", f"{BASELINE}:{path}") != archive.read(entry):
                raise ValueError(f"Imported blob differs: {path}")
            report["verified_files"] += 1
    # Verify the complete tree rather than just a selection of source files.
    tracked = set(git("ls-tree", "-r", "--name-only", "-z", BASELINE).decode().split("\0"))
    tracked.discard("")
    if len(expected) != 418 or tracked != expected | {ARCHIVE.name, ".gitlab-ci.yml"}:
        raise ValueError("Baseline file count or paths differ")
    report["status"] = "PASS"


if __name__ == "__main__":
    # Preserve partial evidence on every ordinary Python failure.
    report = {"baseline": BASELINE, "verified_files": 0, "status": "FAIL"}
    try:
        verify(report)
    except Exception as exc:
        report["error"] = str(exc)
        raise
    finally:
        REPORT.write_text(json.dumps(report, indent=2) + "\n")
        print("MIGRATION_AUDIT", json.dumps(report), flush=True)
