#!/usr/bin/env python3
"""File: tests/native/test_locked_npm_transfer.py — portable offline transfer tests.
Engineering test; owns temporary synthetic payloads, ZIPs and stores only.
Depends scripts/lockedNpmRecovery.py, lockedNpmTransfer.py, lockedNpmPayloadStore.py,
fixture from test_locked_npm_payload_store.py, Python stdlib. No network or npm
installation. Units bytes and SHA-512. Controls: partial export/import, wrong
lock, corruption, duplicate/foreign members, offline incomplete/complete assembly,
no-clobber, repeat import and CLI. Evidence artifacts/r164-locked-transfer-audit.md.
Status: synthetic regression, not real dependency acquisition.
"""
import io
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import warnings
import zipfile

from test_locked_npm_payload_store import fixture, rejects, recovery, PayloadStore
from lockedNpmTransfer import export_partial, import_partial, assemble_complete


def main():
    """Verify portable subsets and fail-closed assembly independently of transport."""
    with tempfile.TemporaryDirectory(prefix='locked-transfer-') as temp:
        root = Path(temp)
        lock, data = fixture(root)
        manifest = recovery.inventory(lock)
        first, second = sorted(manifest['payloads'])
        store = PayloadStore(root / 'source', manifest['payloads'])
        store.import_stream(io.BytesIO(data[manifest['payloads'][first]]), first)
        partial = root / 'partial.zip'
        assert export_partial(manifest, store.directory, partial) == 1
        rejects(lambda: export_partial(manifest, store.directory, partial), FileExistsError)
        target = root / 'target'
        assert import_partial(manifest, partial, target) == 1
        assert import_partial(manifest, partial, target) == 1
        imported = PayloadStore(target, manifest['payloads'])
        assert imported.audit()['verified_count'] == 1
        complete = root / 'complete.zip'
        rejects(lambda: assemble_complete(manifest, target, complete))
        assert not complete.exists()
        wrong = dict(manifest, lock_sha256='0' * 64)
        rejects(lambda: import_partial(wrong, partial, root / 'wrong'))
        assert not (root / 'wrong').exists()
        # Build a full subset, then independently damage its last payload/member set.
        store.import_stream(io.BytesIO(data[manifest['payloads'][second]]), second)
        all_partial = root / 'all-partial.zip'
        assert export_partial(manifest, store.directory, all_partial) == 2
        for kind in ('corrupt', 'duplicate', 'foreign', 'missing'):
            damaged = root / (kind + '.zip')
            with zipfile.ZipFile(all_partial) as source, zipfile.ZipFile(damaged, 'w') as output:
                for name in source.namelist():
                    if kind == 'missing' and name == 'payloads/' + second:
                        continue
                    payload = source.read(name)
                    if kind == 'corrupt' and name == 'payloads/' + second:
                        payload += b'corrupt'
                    output.writestr(name, payload)
                if kind == 'duplicate':
                    with warnings.catch_warnings():
                        warnings.simplefilter('ignore', UserWarning)
                        output.writestr('manifest.json', source.read('manifest.json'))
                if kind == 'foreign':
                    output.writestr('../foreign', b'x')
            destination = root / (kind + '-target')
            rejects(lambda: import_partial(manifest, damaged, destination))
            assert not destination.exists(), 'invalid archive partially admitted'
        # Transfer a complete subset via CLI and assemble a legacy-compatible archive offline.
        cli = [sys.executable, str(Path(recovery.__file__)), 'store-import-archive', '--lock', str(lock),
               '--archive', str(all_partial), '--store', str(target)]
        subprocess.run(cli, check=True)
        assert assemble_complete(manifest, target, complete) == 2
        with zipfile.ZipFile(complete) as bundle:
            assert json.loads(bundle.read('manifest.json')) == manifest
            for name, url in manifest['payloads'].items():
                assert bundle.read('payloads/' + name) == data[url]
        rejects(lambda: assemble_complete(manifest, target, complete), FileExistsError)
        print('LOCKED TRANSFER PASS: portable exact subsets, repeat import, wrong lock, corrupt/duplicate/foreign/missing members, offline assembly, no clobber')


if __name__ == '__main__':
    main()
