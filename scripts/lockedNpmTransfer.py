#!/usr/bin/env python3
"""File: scripts/lockedNpmTransfer.py — authenticated portable npm transfers.
Build-time engineering; owns temporary verification/assembly and atomic ZIP
publication, not registry transport, package resolution, npm cache or install.
Depends lockedNpmPayloadStore.py and Python stdlib; consumed by
lockedNpmRecovery.py and tests/native/test_locked_npm_transfer.py.
Public export_partial, import_partial, assemble_complete; exact lock manifest,
SHA-512 tarball identities, bytes. Partial format explicitly distinct from full
legacy transfer; verify all supplied bytes before importing any. No network.
No clobber; owner-controlled local filesystem, per-entry atomic store import.
An I/O failure during import may leave only authenticated entries; rerun safe.
Temporary staging uses disk proportional to supplied bytes; no global disk cap.
Tests and knowledge artifacts/r164-locked-transfer-audit.md. Implemented tooling;
not evidence of actual complete application installation or runtime validation.
"""
import json
import os
from pathlib import Path
import tempfile
import zipfile

from lockedNpmPayloadStore import PayloadStore, copy_verified

PARTIAL_FORMAT = '10-99-locked-npm-partial-v1'
MAX_MANIFEST_BYTES = 1024 * 1024


def _publish(manifest, store, output, names, partial):
    """Verify copied bytes and publish a complete ZIP with no overwrite."""
    output = Path(output).resolve()
    if output.exists():
        raise FileExistsError(output)
    if not names:
        raise ValueError('no verified payloads to export')
    with tempfile.TemporaryDirectory(prefix='10-99-npm-transfer-', dir=output.parent) as temp:
        staging = Path(temp)
        archive = staging / 'transfer.zip'
        with zipfile.ZipFile(archive, 'w', compression=zipfile.ZIP_STORED) as bundle:
            for name in names:
                path = store.verified(name)
                if path is None:
                    raise ValueError('missing locked payload: ' + name)
                verified = staging / name
                # Check the actual copied bytes, not only a prior store audit.
                with path.open('rb') as source:
                    copy_verified(source, verified, name)
                bundle.write(verified, 'payloads/' + name)
                verified.unlink()
            record = ({'format': PARTIAL_FORMAT, 'lock': manifest, 'included': names}
                      if partial else manifest)
            bundle.writestr('manifest.json', json.dumps(record, indent=2, sort_keys=True))
        os.link(archive, output)


def export_partial(manifest, store_path, output):
    """Export exactly the current verified subset, including its lock identity."""
    store = PayloadStore(store_path, manifest['payloads'])
    names = sorted(store.audit()['verified'])
    _publish(manifest, store, output, names, partial=True)
    return len(names)


def assemble_complete(manifest, store_path, output):
    """Require complete verified coverage before assembly; never fetch bytes."""
    store = PayloadStore(store_path, manifest['payloads'])
    report = store.audit()
    if report['missing_count']:
        raise ValueError(f"incomplete payload store: {report['missing_count']} missing")
    _publish(manifest, store, output, sorted(manifest['payloads']), partial=False)
    return report['verified_count']


def import_partial(manifest, archive, store_path):
    """Authenticate the full supplied subset before admitting any store entry."""
    store = PayloadStore(store_path, manifest['payloads'])
    with tempfile.TemporaryDirectory(prefix='10-99-npm-partial-') as temp:
        staging = Path(temp)
        with zipfile.ZipFile(archive) as bundle:
            names = bundle.namelist()
            if len(names) != len(set(names)) or 'manifest.json' not in names:
                raise ValueError('duplicate members or missing partial manifest')
            if bundle.getinfo('manifest.json').file_size > MAX_MANIFEST_BYTES:
                raise ValueError('oversized partial manifest')
            record = json.loads(bundle.read('manifest.json'))
            if not isinstance(record, dict) or set(record) != {'format', 'lock', 'included'} or record['format'] != PARTIAL_FORMAT or record['lock'] != manifest:
                raise ValueError('partial transfer does not match exact lock and format')
            included = record['included']
            if (not isinstance(included, list) or not included or
                    any(not isinstance(name, str) or name not in manifest['payloads'] for name in included) or
                    included != sorted(set(included))):
                raise ValueError('invalid partial payload inventory')
            if set(names) != {'manifest.json', *('payloads/' + name for name in included)}:
                raise ValueError('unexpected or missing partial transfer members')
            for name in included:
                # Refuse existing corrupt destinations before importing anything.
                store.verified(name)
                with bundle.open('payloads/' + name) as source:
                    copy_verified(source, staging / name, name)
        # All archive members verified. Store rehashes at its publication boundary.
        for name in included:
            store.import_file(staging / name)
        return len(included)
