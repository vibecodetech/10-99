#!/usr/bin/env python3
"""File: scripts/lockedNpmRecovery.py — transfer exact locked npm payloads.
Engineering tool; owns a new transfer ZIP or explicit destination npm cache.
Resumable payload ownership delegated to lockedNpmPayloadStore.py (R163).
Portable verified partial/full transfer assembly: lockedNpmTransfer.py (R164).
Collect on a networked machine for Linux x64 (the audit runner), regardless of
host OS; seed offline with npm's supported cache CLI. No dependency resolution,
package execution, project/lock mutations, credentials, commits or deployment.
Depends Python 3 stdlib, registry.npmjs.org (collect), npm (seed), package-lock.json
v3 with SHA-512 registry tarballs. Consumers: offline engineering validation,
tests/native/test_locked_npm_recovery.py, knowledge artifacts/validation.md.
Public commands inventory, collect, seed, store-audit, store-import,
store-export, store-import-archive, assemble; bytes/SHA-512.
Inventory and store-audit stdout are strict JSON; status goes to stderr.
An explicit --store preserves verified payloads across failed collections.
Exact lock hash and payload digest gate transfer; reject unknown/missing members,
bad integrity, unexpected URLs, or incompatible lock. R122 rejects redirects
before contacting a non-admitted endpoint. Fail without publishing
an incomplete archive; seed may leave verified content in its explicit cache on
npm failure. Cache population is not an install or production validation.
Status: implemented, synthetic offline integration verified; real acquisition
requires network access. R121/R122/R163/R164 registers, r163-locked-payload-audit.md and
r164-locked-transfer-audit.md; no application dependency.
"""
import argparse
import base64
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import urllib.parse
import urllib.request
import zipfile

TARGET = {'os': 'linux', 'cpu': 'x64', 'libc': 'glibc'}
from lockedNpmPayloadStore import PayloadStore, copy_verified
from lockedNpmTransfer import export_partial, import_partial, assemble_complete


def matches(constraints, value):
    """Respect npm positive and negated platform restrictions, including any."""
    if constraints is None:
        return True
    if not isinstance(constraints, list) or not all(isinstance(x, str) for x in constraints):
        raise ValueError('unsupported platform constraint')
    if '!' + value in constraints or '!any' in constraints:
        return False
    positives = [x for x in constraints if not x.startswith('!')]
    return not positives or value in positives or 'any' in positives


def inventory(lock_path):
    """Derive the exact target payloads; no npm resolver or host filtering."""
    raw = lock_path.read_bytes()
    lock = json.loads(raw)
    if lock.get('lockfileVersion') != 3 or not isinstance(lock.get('packages'), dict):
        raise ValueError('lockfile v3 required')
    payloads = {}
    excluded = 0
    for name, entry in sorted(lock['packages'].items()):
        if not name:
            continue
        if not all(matches(entry.get(key), val) for key, val in TARGET.items()):
            # Never quietly omit a required incompatible dependency.
            if not entry.get('optional') and not entry.get('devOptional'):
                raise ValueError('nonoptional incompatible package: ' + name)
            excluded += 1
            continue
        url = entry.get('resolved', '')
        parsed = urllib.parse.urlsplit(url)
        if parsed.scheme != 'https' or parsed.netloc != 'registry.npmjs.org' or not parsed.path.endswith('.tgz') or parsed.query or parsed.fragment:
            raise ValueError('unsupported registry payload: ' + name)
        algorithm, separator, encoded = entry.get('integrity', '').partition('-')
        if algorithm != 'sha512' or not separator:
            raise ValueError('SHA-512 integrity required: ' + name)
        digest = base64.b64decode(encoded, validate=True)
        if len(digest) != 64:
            raise ValueError('invalid SHA-512 digest: ' + name)
        key = digest.hex() + '.tgz'
        payloads.setdefault(key, url)
    if not payloads:
        raise ValueError('empty target payload inventory')
    return {'lock_sha256': hashlib.sha256(raw).hexdigest(), 'target': TARGET,
            'excluded_entries': excluded, 'payloads': payloads}



class RejectRegistryRedirect(urllib.request.HTTPRedirectHandler):
    """Never follow a response to a URL outside the exact lock admission."""

    def redirect_request(self, req, fp, code, msg, headers, newurl):
        # urllib follows redirects by default. Reject before any target GET,
        # rather than inspecting geturl() after the request has already escaped.
        raise ValueError('unexpected registry redirect: ' + req.full_url)


def open_registry_payload(url):
    """Open the exact admitted URL using normal HTTPS verification, no redirects."""
    opener = urllib.request.build_opener(RejectRegistryRedirect())
    return opener.open(url, timeout=120)


def collect(manifest, output, store_path=None):
    """Publish a complete ZIP; optional persistent verified spool survives failure."""
    if output.exists():
        raise FileExistsError(output)
    with tempfile.TemporaryDirectory(prefix='10-99-npm-', dir=output.parent) as directory:
        staging = Path(directory)
        store = PayloadStore(store_path if store_path is not None else staging / 'payload-store',
                             manifest['payloads'])
        archive = staging / 'transfer.zip'
        with zipfile.ZipFile(archive, 'w', compression=zipfile.ZIP_STORED) as bundle:
            for i, (name, url) in enumerate(manifest['payloads'].items(), 1):
                print(f"[{i}/{len(manifest['payloads'])}] {url}", flush=True)
                local = store.get_or_fetch(name, open_registry_payload)
                # Revalidate copied bytes before exposing the complete transfer.
                # This also avoids trusting the name of a mutable store entry.
                verified = staging / name
                with local.open('rb') as source:
                    copy_verified(source, verified, name)
                bundle.write(verified, 'payloads/' + name)
                verified.unlink()
            bundle.writestr('manifest.json', json.dumps(manifest, indent=2, sort_keys=True))
        # The complete transfer remains atomic even when the partial spool persists.
        os.link(archive, output)


def seed(manifest, archive, cache):
    """Verify the entire transfer before invoking npm's offline cache-add CLI."""
    npm = shutil.which('npm')
    if not npm:
        raise RuntimeError('npm executable not found')
    with tempfile.TemporaryDirectory(prefix='10-99-npm-seed-') as directory:
        staging = Path(directory)
        with zipfile.ZipFile(archive) as bundle:
            expected = {'manifest.json', *('payloads/' + n for n in manifest['payloads'])}
            names = bundle.namelist()
            if len(names) != len(expected) or set(names) != expected:
                raise ValueError('unexpected or missing transfer members')
            if bundle.getinfo('manifest.json').file_size > 1024 * 1024:
                raise ValueError('oversized transfer manifest')
            if json.loads(bundle.read('manifest.json')) != manifest:
                raise ValueError('transfer does not match exact lock and target')
            for name in manifest['payloads']:
                with bundle.open('payloads/' + name) as source:
                    copy_verified(source, staging / name, name)
        # Only authenticated files are imported; no tarball lifecycle scripts run.
        for name in manifest['payloads']:
            subprocess.run([npm, 'cache', 'add', str(staging / name), '--cache', str(cache.resolve()),
                            '--offline', '--ignore-scripts', '--no-audit', '--no-fund'], check=True)


def main():
    """Explicit CLI; never defaults to downloading or altering a shared cache."""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('command', choices=['inventory', 'collect', 'seed', 'store-audit', 'store-import',
                                            'store-export', 'store-import-archive', 'assemble'])
    parser.add_argument('--lock', required=True, type=Path)
    parser.add_argument('--archive', type=Path)
    parser.add_argument('--cache', type=Path)
    parser.add_argument('--store', type=Path)
    parser.add_argument('--payload', action='append', type=Path, default=[])
    args = parser.parse_args()
    manifest = inventory(args.lock)
    if args.command == 'inventory' and not (args.archive or args.cache or args.store or args.payload):
        print(json.dumps(manifest, indent=2, sort_keys=True))
    elif args.command == 'collect' and args.archive and not (args.cache or args.payload):
        collect(manifest, args.archive.resolve(), args.store)
    elif args.command == 'seed' and args.archive and args.cache and not (args.store or args.payload):
        seed(manifest, args.archive, args.cache)
    elif args.command == 'store-audit' and args.store and not (args.archive or args.cache or args.payload):
        store = PayloadStore(args.store, manifest['payloads'])
        print(json.dumps({'lock_sha256': manifest['lock_sha256'], 'target': manifest['target'],
                          **store.audit()}, indent=2, sort_keys=True))
    elif args.command == 'store-import' and args.store and args.payload and not (args.archive or args.cache):
        store = PayloadStore(args.store, manifest['payloads'])
        for payload in args.payload:
            print('IMPORTED ' + store.import_file(payload), flush=True)
    elif args.command in ('store-export', 'store-import-archive', 'assemble') and args.store and args.archive and not (args.cache or args.payload):
        # These explicit commands never invoke registry transport or npm.
        operation = {'store-export': export_partial, 'store-import-archive': import_partial,
                     'assemble': assemble_complete}[args.command]
        count = (operation(manifest, args.archive, args.store) if args.command == 'store-import-archive'
                 else operation(manifest, args.store, args.archive))
        print(f'{args.command.upper()} transferred {count} verified payloads', flush=True)
    else:
        parser.error('inventory: --lock; collect: --archive [--store]; seed: --archive --cache; '
                     'store-audit: --store; store-import: --store --payload (repeatable); '
                     'store-export/store-import-archive/assemble: --store --archive')
    print(f"{args.command.upper()} PASS: {len(manifest['payloads'])} admitted Linux x64 payloads",
          file=sys.stderr, flush=True)


if __name__ == '__main__':
    main()
