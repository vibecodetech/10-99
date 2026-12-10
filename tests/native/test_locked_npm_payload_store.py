#!/usr/bin/env python3
"""File: tests/native/test_locked_npm_payload_store.py — resumable transfer regression.
Engineering test owns temporary synthetic locked tarballs, explicit spool and
archive; depends lockedNpmRecovery.py, lockedNpmPayloadStore.py, Python stdlib.
Consumer offline recovery validation; R163 audit and validation.md. Units bytes,
SHA-512, count. No live registry or real package execution. Checks interrupted
collection, no re-fetch, corruption, explicit import, no-clobber and JSON CLI.
Status: synthetic integration; does not claim actual dependency acquisition.
"""
import base64
import hashlib
import io
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import zipfile
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'scripts'))
import lockedNpmRecovery as recovery
from lockedNpmPayloadStore import PayloadStore


def rejects(call, error=ValueError):
    """Require an explicit error rather than a silent admission."""
    try:
        call()
    except error:
        return
    raise AssertionError('invalid operation accepted')


def fixture(root):
    """Independent lock identity and arbitrary stand-in bytes for transport only."""
    payloads = {f'fixture-{i}': bytes([i]) * (i + 2) for i in (1, 2)}
    lock = {'lockfileVersion': 3, 'packages': {'': {}}}
    by_url = {}
    for name, data in payloads.items():
        url = f'https://registry.npmjs.org/{name}/-/{name}-1.0.0.tgz'
        lock['packages']['node_modules/' + name] = {
            'resolved': url, 'integrity': 'sha512-' + base64.b64encode(hashlib.sha512(data).digest()).decode()}
        by_url[url] = data
    path = root / 'package-lock.json'
    path.write_text(json.dumps(lock))
    return path, by_url


def main():
    """Exercise failed acquisition, process-independent resume and strict import."""
    with tempfile.TemporaryDirectory(prefix='locked-payload-store-') as temp:
        root = Path(temp)
        lock, by_url = fixture(root)
        manifest = recovery.inventory(lock)
        first, second = list(manifest['payloads'])
        first_url, second_url = (manifest['payloads'][key] for key in (first, second))
        spool = root / 'spool'
        archive = root / 'complete.zip'
        requests = []

        class Response(io.BytesIO):
            """Independent response double reports the exact requested URL."""
            def __init__(self, url):
                super().__init__(by_url[url])
                self.url = url

            def geturl(self):
                return self.url

        def interrupted(url):
            requests.append(url)
            if url == second_url:
                raise OSError('simulated network loss')
            return Response(url)

        # A complete archive is never exposed after a partial collection.
        with patch.object(recovery, 'open_registry_payload', side_effect=interrupted):
            rejects(lambda: recovery.collect(manifest, archive, spool), OSError)
        assert requests == [first_url, second_url] and not archive.exists()
        store = PayloadStore(spool, manifest['payloads'])
        assert store.audit()['verified'] == {first: first_url}
        assert store.audit()['missing'] == {second: second_url}
        assert store.verified(first).read_bytes() == by_url[first_url]

        def resumed(url):
            requests.append(url)
            return Response(url)

        # Reopening the explicit store simulates an independent invocation.
        requests.clear()
        with patch.object(recovery, 'open_registry_payload', side_effect=resumed):
            recovery.collect(manifest, archive, spool)
        assert requests == [second_url] and store.audit()['missing_count'] == 0
        with zipfile.ZipFile(archive) as bundle:
            assert json.loads(bundle.read('manifest.json')) == manifest
            for name, url in manifest['payloads'].items():
                assert bundle.read('payloads/' + name) == by_url[url]
        rejects(lambda: recovery.collect(manifest, archive, spool), FileExistsError)

        # Corrupt content is neither silently skipped nor overwritten.
        path = store.verified(first)
        path.write_bytes(b'corrupt')
        rejects(store.audit)
        requests.clear()
        with patch.object(recovery, 'open_registry_payload', side_effect=resumed):
            rejects(lambda: recovery.collect(manifest, root / 'corrupt.zip', spool))
        assert requests == [] and path.read_bytes() == b'corrupt'
        assert not (root / 'corrupt.zip').exists()

        # Import a file with an unrelated filename, admit only its exact digest.
        imported = PayloadStore(root / 'imported', manifest['payloads'])
        file = root / 'downloaded-with-renamed-extension'
        file.write_bytes(by_url[first_url])
        assert imported.import_file(file) == first
        assert imported.import_file(file) == first
        rejects(lambda: imported.import_stream(io.BytesIO(by_url[first_url]), second))
        rejects(lambda: imported.import_stream(io.BytesIO(b'foreign')))
        rejects(lambda: imported.import_stream(io.BytesIO(b'')))
        assert imported.audit()['verified_count'] == 1
        target = imported.path(second)
        target.symlink_to(file)
        rejects(imported.audit)
        target.unlink()
        # Both machine-facing commands must be strict JSON, with no status trailer.
        cli = [sys.executable, str(ROOT / 'scripts/lockedNpmRecovery.py')]
        args = ['--lock', str(lock)]
        inventory = subprocess.run([*cli, 'inventory', *args], check=True, capture_output=True, text=True)
        assert json.loads(inventory.stdout) == manifest
        assert 'INVENTORY PASS' in inventory.stderr
        subprocess.run([*cli, 'store-import', *args, '--store', str(root / 'cli-store'),
                        '--payload', str(file)], check=True, capture_output=True)
        report = subprocess.run([*cli, 'store-audit', *args, '--store', str(root / 'cli-store')],
                                check=True, capture_output=True, text=True)
        result = json.loads(report.stdout)
        assert result['verified_count'] == 1 and result['missing_count'] == 1
        assert result['lock_sha256'] == manifest['lock_sha256']
        assert 'STORE-AUDIT PASS' in report.stderr
        assert hashlib.sha256(lock.read_bytes()).hexdigest() == manifest['lock_sha256']
        print('LOCKED PAYLOAD STORE PASS: interruption retained 1/2; resume fetched 1/2; exact archive; corrupt/foreign/empty/symlink/no-clobber; strict JSON CLI')


if __name__ == '__main__':
    main()
