#!/usr/bin/env python3
"""File: tests/native/test_locked_npm_recovery.py — offline transfer regression.
Engineering test; depends scripts/lockedNpmRecovery.py, Python stdlib and npm.
Creates one synthetic npm package/lock, never fetches or executes package code.
Owns temporary ZIP/cache/project only; no real lock, data or shared cache writes.
Validates platform inventory, digest/membership/lock failures, R122 redirect
rejection before a target GET, and actual offline
npm ci from a registry URL seeded solely with authenticated local tarball bytes.
Consumer R121 validation; artifacts/validation.md. Units bytes, digests, counts.
Status: synthetic local integration, not actual network/locked app validation.
"""
import base64
import hashlib
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import importlib.util
import io
import json
from pathlib import Path
import subprocess
import tarfile
import tempfile
from threading import Thread
import zipfile
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location('locked_npm', ROOT / 'scripts/lockedNpmRecovery.py')
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


def fixture(root):
    """Create a tarball with an independently constructed real npm lock entry."""
    package = {'name': 'recovery-fixture', 'version': '1.0.0'}
    payload = io.BytesIO()
    with tarfile.open(fileobj=payload, mode='w:gz') as tar:
        content = json.dumps(package).encode()
        info = tarfile.TarInfo('package/package.json')
        info.size = len(content)
        tar.addfile(info, io.BytesIO(content))
    data = payload.getvalue()
    digest = hashlib.sha512(data).digest()
    root_package = {'name': 'offline-check', 'version': '1.0.0', 'dependencies': {'recovery-fixture': '1.0.0'}}
    entry = {'version': '1.0.0', 'resolved': 'https://registry.npmjs.org/recovery-fixture/-/recovery-fixture-1.0.0.tgz',
             'integrity': 'sha512-' + base64.b64encode(digest).decode()}
    lock = {'name': 'offline-check', 'version': '1.0.0', 'lockfileVersion': 3,
            'requires': True, 'packages': {'': root_package, 'node_modules/recovery-fixture': entry}}
    (root / 'package.json').write_text(json.dumps(root_package))
    lock_path = root / 'package-lock.json'
    lock_path.write_text(json.dumps(lock))
    return lock_path, lock, digest.hex() + '.tgz', data


def write_archive(path, manifest, name, data):
    """Encode a fixture independently of the real acquisition routine."""
    with zipfile.ZipFile(path, 'w') as archive:
        archive.writestr('manifest.json', json.dumps(manifest))
        archive.writestr('payloads/' + name, data)


def rejects(call):
    """Negative fixture must raise instead of populating an invalid cache."""
    try:
        call()
    except ValueError:
        return
    raise AssertionError('invalid transfer accepted')


def redirect_control(root, manifest, name, data):
    """Prove the collector does not contact a non-admitted redirect target.

    A loopback fixture deliberately substitutes the transport URL only here;
    production inventory still admits HTTPS npm registry URLs exclusively.
    """
    requested = []

    class RedirectServer(BaseHTTPRequestHandler):
        """Record both potential GETs without accessing external networks."""
        def do_GET(self):
            requested.append(self.path)
            if self.path == '/admitted':
                self.send_response(302)
                self.send_header('Location', '/unexpected')
                self.end_headers()
            else:
                self.send_response(200)
                self.end_headers()
                self.wfile.write(data)

        def log_message(self, *args):
            # The assertions inspect requests, not incidental HTTP log text.
            pass

    with ThreadingHTTPServer(('127.0.0.1', 0), RedirectServer) as server:
        worker = Thread(target=server.serve_forever, daemon=True)
        worker.start()
        try:
            test_manifest = dict(manifest, payloads={name: f'http://127.0.0.1:{server.server_port}/admitted'})
            target = root / 'redirect.zip'
            rejects(lambda: module.collect(test_manifest, target))
            assert not target.exists(), 'redirect must not publish a transfer'
            assert requested == ['/admitted'], f'unadmitted URL was contacted: {requested}'
        finally:
            server.shutdown()
            worker.join()


def main():
    """Prove the exact registry-URL lock can be installed with no registry access."""
    with tempfile.TemporaryDirectory(prefix='npm-recovery-fixture-') as temp:
        root = Path(temp)
        lock_path, lock, name, data = fixture(root)
        manifest = module.inventory(lock_path)
        assert list(manifest['payloads']) == [name]
        # Test host-independent inclusion, exclusions and negated constraints.
        lock['packages']['node_modules/other'] = dict(lock['packages']['node_modules/recovery-fixture'], os=['win32'], optional=True)
        alt = root / 'platform-lock.json'
        alt.write_text(json.dumps(lock))
        assert module.inventory(alt)['excluded_entries'] == 1
        assert module.matches(['!win32'], 'linux') and not module.matches(['!linux'], 'linux')
        bad = root / 'bad.zip'
        write_archive(bad, manifest, name, data + b'corrupt')
        rejects(lambda: module.seed(manifest, bad, root / 'bad-cache'))
        assert not (root / 'bad-cache').exists()
        valid = root / 'valid.zip'
        write_archive(valid, manifest, name, data)
        rejects(lambda: module.seed(module.inventory(alt), valid, root / 'bad-cache'))
        assert not (root / 'bad-cache').exists()
        redirect_control(root, manifest, name, data)
        # Exercise acquisition without external traffic: controlled registry
        # response bytes must pass the same digest gate before publication.
        class Response(io.BytesIO):
            def geturl(self):
                return manifest['payloads'][name]
        rejected = root / 'rejected-collection.zip'
        with patch.object(module, 'open_registry_payload', return_value=Response(data + b'bad')):
            rejects(lambda: module.collect(manifest, rejected))
        assert not rejected.exists()
        collected = root / 'collected.zip'
        with patch.object(module, 'open_registry_payload', return_value=Response(data)):
            module.collect(manifest, collected)
        with zipfile.ZipFile(collected) as bundle:
            assert bundle.read('payloads/' + name) == data
            assert json.loads(bundle.read('manifest.json')) == manifest
        # Real npm cache import + install, without changing the locked registry URL.
        cache = root / 'cache'
        module.seed(manifest, collected, cache)
        subprocess.run(['npm', 'ci', '--offline', '--ignore-scripts', '--no-audit', '--no-fund', '--cache', str(cache)], cwd=root, check=True)
        assert json.loads((root / 'node_modules/recovery-fixture/package.json').read_text())['version'] == '1.0.0'
        assert hashlib.sha256(lock_path.read_bytes()).hexdigest() == manifest['lock_sha256']
        print('LOCKED NPM RECOVERY PASS: exact offline registry-lock install; corrupt/foreign lock and unexpected redirect rejected')


if __name__ == '__main__':
    main()
