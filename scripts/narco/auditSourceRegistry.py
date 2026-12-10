#!/usr/bin/env python3
"""File: scripts/narco/auditSourceRegistry.py — source recovery inventory gate.
L1 offline engineering; owns registry schema and local byte verification, not
remote reachability, source rights determination, download, publication or
survey accuracy. Depends on sourceEvidenceJson.py and Python stdlib. Consumer
CLI and tests/native/test_source_registry.py. Paths are repository relative;
SHA-256 and sizes in bytes. Deterministic, read-only, no network. Unknown or
historical identity remains explicit; blocked locations never count as verified.
Reject duplicate IDs, invalid identities, path traversal/symlinks, bad links
and circular source provenance.
Docs: source-registry.md, governance.md, continuation-state.md, R134 register,
R159 migration audit. Historical pinned paths may differ only by the approved
Knowledge Base root relocation; local byte identity remains mandatory.
Status: implemented initial scoped inventory; not exhaustive global acquisition.
"""
import argparse
from collections import deque
import hashlib
import json
from pathlib import Path, PurePosixPath
import re
from urllib.parse import urlparse

from sourceEvidenceJson import read_evidence_json

DIGEST = re.compile(r'[0-9a-f]{64}')
FIELDS = {'id', 'filename', 'kind', 'provider', 'acquiredAt', 'bytes', 'sha256',
          'identityBasis', 'access', 'repositoryPath', 'backupUrl', 'locations',
          'rights', 'relatedPaths', 'sourceIds', 'notes'}


def repo_file(root, name):
    """Resolve a regular file inside the repository, never through a symlink."""
    if not isinstance(name, str) or not name or '\\' in name:
        raise ValueError(f'invalid repository path: {name}')
    relative = PurePosixPath(name)
    if relative.is_absolute() or '..' in relative.parts or relative.as_posix() != name:
        raise ValueError(f'invalid repository path: {name}')
    path = root
    for part in relative.parts:
        path = path / part
        if path.is_symlink():
            raise ValueError(f'symlink in registry path: {name}')
    if not path.is_file():
        raise ValueError(f'missing repository file: {name}')
    return path


def file_identity(path):
    """Hash bounded byte blocks; a large source never needs full RAM residency."""
    digest, size = hashlib.sha256(), 0
    with path.open('rb') as handle:
        for block in iter(lambda: handle.read(1024 * 1024), b''):
            digest.update(block)
            size += len(block)
    return size, digest.hexdigest()


def verify_provenance(entries):
    """Verify a directed acyclic source graph without recursion depth limits.

    References point from derived records to their sources. Count unresolved
    sources and remove each dependency only after its own origin is resolved.
    This verifies graph consistency, not source authenticity or independence.
    """
    remaining = {entry['id']: len(entry['sourceIds']) for entry in entries}
    consumers = {key: [] for key in remaining}
    for entry in entries:
        for source in entry['sourceIds']:
            if source == entry['id'] or source not in remaining:
                raise ValueError(f'unresolved source reference: {entry["id"]}')
            consumers[source].append(entry['id'])
    ready = deque(key for key, count in remaining.items() if count == 0)
    resolved = 0
    while ready:
        key = ready.popleft()
        resolved += 1
        # All direct source dependencies must be resolved before admission.
        for consumer in consumers[key]:
            remaining[consumer] -= 1
            if remaining[consumer] == 0:
                ready.append(consumer)
    if resolved != len(remaining):
        unresolved = sorted(key for key, count in remaining.items() if count)
        raise ValueError(f'provenance cycle or dependent chain: {", ".join(unresolved)}')


def audit_registry(root, registry):
    """Validate all records, verify available repository bytes and report gaps."""
    root = Path(root).resolve()
    data, digest = read_evidence_json(registry)
    if not isinstance(data, dict) or set(data) != {'schema', 'scope', 'entries'} or type(data['schema']) is not int or data['schema'] != 1 or not isinstance(data['scope'], str) or not data['scope'] or not isinstance(data['entries'], list) or not data['entries']:
        raise ValueError('invalid source registry schema')
    ids, results, paths = set(), [], set()
    for entry in data['entries']:
        # Shape, identity basis and status are separate: a known historical hash
        # does not make inaccessible bytes an available or backed-up resource.
        if not isinstance(entry, dict) or set(entry) != FIELDS:
            raise ValueError('invalid registry entry fields')
        key = entry['id']
        if not isinstance(key, str) or not key or key in ids:
            raise ValueError(f'duplicate/invalid registry ID: {key}')
        ids.add(key)
        for field in ('filename', 'kind', 'provider', 'rights', 'notes'):
            if not isinstance(entry[field], str) or not entry[field].strip():
                raise ValueError(f'invalid {field}: {key}')
        date = entry['acquiredAt']
        if date is not None:
            from datetime import date as calendar_date
            if not isinstance(date, str) or not re.fullmatch(r'\d{4}-\d{2}-\d{2}', date):
                raise ValueError(f'invalid acquisition date: {key}')
            calendar_date.fromisoformat(date)
        size, sha = entry['bytes'], entry['sha256']
        if size is not None and (type(size) is not int or size <= 0):
            raise ValueError(f'invalid byte size: {key}')
        if sha is not None and (not isinstance(sha, str) or not DIGEST.fullmatch(sha)):
            raise ValueError(f'invalid SHA-256: {key}')
        basis = entry['identityBasis']
        if basis not in ('repository-verified', 'historical-manifest', 'listed-size-only', 'unknown'):
            raise ValueError(f'invalid identity basis: {key}')
        if ((basis in ('repository-verified', 'historical-manifest') and (size is None or sha is None))
                or (basis == 'listed-size-only' and (size is None or sha is not None))
                or (basis == 'unknown' and (size is not None or sha is not None))):
            raise ValueError(f'inconsistent identity basis: {key}')
        for field in ('locations', 'relatedPaths', 'sourceIds'):
            items = entry[field]
            if not isinstance(items, list) or any(not isinstance(item, str) or not item for item in items) or len(set(items)) != len(items):
                raise ValueError(f'invalid {field}: {key}')
        for path in entry['relatedPaths']:
            repo_file(root, path)
        access, path, url = entry['access'], entry['repositoryPath'], entry['backupUrl']
        if access == 'repository-bytes':
            if basis != 'repository-verified' or not isinstance(path, str) or path in paths:
                raise ValueError(f'invalid repository identity: {key}')
            paths.add(path)
            if file_identity(repo_file(root, path)) != (size, sha):
                raise ValueError(f'repository byte identity mismatch: {key}')
            # Link is a recorded publication location, not a live HTTP probe.
            parsed = urlparse(url) if isinstance(url, str) else None
            # Preserve the exact old pinned location after the R158 root move.
            # Admit only the same suffix at either approved root, never arbitrary aliases.
            allowed_paths = [path]
            canonical_root = '10-99/knowledge/'
            if path.startswith(canonical_root):
                allowed_paths.append('.' + 'aistudio/knowledge/' + path[len(canonical_root):])
            pattern = r'/vibecodetech/10-99/blob/[0-9a-f]{40}/(?:' + '|'.join(map(re.escape, allowed_paths)) + ')'
            if not parsed or parsed.scheme != 'https' or parsed.netloc != 'github.com' or not re.fullmatch(pattern, parsed.path) or parsed.query or parsed.fragment:
                raise ValueError(f'invalid pinned GitHub backup URL: {key}')
        elif access in ('blocked', 'not-verified'):
            if path is not None or url is not None or basis == 'repository-verified':
                raise ValueError(f'unverified backup claimed: {key}')
        else:
            raise ValueError(f'invalid access status: {key}')
        results.append({'id': key, 'access': access, 'identityBasis': basis})
    # Forward references are legal; circular provenance is not.
    verify_provenance(data['entries'])
    return {'registrySha256': digest, 'entries': len(results),
            'repositoryBytesVerified': sum(r['access'] == 'repository-bytes' for r in results),
            'blocked': sum(r['access'] == 'blocked' for r in results),
            'notVerified': sum(r['access'] == 'not-verified' for r in results), 'records': results}


def main():
    """Run from any directory without modifying the archive or registry."""
    root = Path(__file__).resolve().parents[2]
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('registry', nargs='?', type=Path, default=root / '10-99/knowledge/project_engineering_reference/artifacts/source-registry.json')
    args = parser.parse_args()
    print(json.dumps(audit_registry(root, args.registry), indent=2))


if __name__ == '__main__':
    main()
