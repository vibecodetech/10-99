#!/usr/bin/env python3
"""File: scripts/lockedNpmPayloadStore.py — persistent verified npm tarball spool.
Build-time recovery only; owns explicit content-addressed store files, not npm
cache internals, lock resolution, registry transport, installation or deployment.
Depends Python stdlib; consumed by scripts/lockedNpmRecovery.py and
 tests/native/test_locked_npm_payload_store.py. Public PayloadStore, copy_verified;
SHA-512, bytes; names are exact lock digests, not input filenames. Deterministic
inventory; bounded streaming reads; atomic no-clobber publication. No network
inside the store; collector supplies admitted transport. Existing corrupt files
fail explicitly; no deletion or replacement. Assume an owner-controlled local
store, not a directory concurrently mutated by an adversarial process. Atomic
visibility does not guarantee power-loss durability on every filesystem.
Tests test_locked_npm_payload_store.py, test_locked_npm_recovery.py; knowledge
artifacts/r163-locked-payload-audit.md. Status: engineering recovery tooling.
"""
import hashlib
import os
from pathlib import Path
import re
import tempfile

MAX_PACKAGE_BYTES = 512 * 1024 * 1024
PAYLOAD_NAME = re.compile(r'[0-9a-f]{128}\.tgz')


def stream_digest(source, output=None):
    """Hash bounded blocks; optionally copy the exact bytes into staging."""
    digest, count = hashlib.sha512(), 0
    while chunk := source.read(1024 * 1024):
        count += len(chunk)
        if count > MAX_PACKAGE_BYTES:
            raise ValueError('package exceeds transfer byte budget')
        digest.update(chunk)
        if output is not None:
            output.write(chunk)
    if count == 0:
        raise ValueError('empty locked tarball')
    return digest.hexdigest() + '.tgz'


def copy_verified(source, destination, name):
    """Copy and authenticate one expected tarball; caller owns temporary path."""
    with destination.open('xb') as output:
        if stream_digest(source, output) != name:
            raise ValueError('locked tarball integrity mismatch: ' + name)


class PayloadStore:
    """Separate durable package-byte acquisition from complete lock transfer."""

    def __init__(self, directory, payloads):
        # Explicitly allow only admitted content names. A store may serve more
        # than one lock; unrelated existing digests never count toward this lock.
        self.directory = Path(directory)
        self.payloads = dict(payloads)
        if any(not PAYLOAD_NAME.fullmatch(name) for name in self.payloads):
            raise ValueError('invalid admitted payload name')
        if self.directory.is_symlink():
            raise ValueError('symlink payload store')

    def path(self, name):
        """Resolve a single admitted digest, never a caller-supplied relative path."""
        if name not in self.payloads:
            raise ValueError('payload not admitted by lock: ' + name)
        path = self.directory / name
        if self.directory.is_symlink() or path.is_symlink():
            raise ValueError('symlink payload store entry: ' + name)
        return path

    def verified(self, name):
        """Missing is recoverable; present but corrupt is an explicit error."""
        path = self.path(name)
        if not path.exists():
            return None
        if not path.is_file():
            raise ValueError('nonregular payload store entry: ' + name)
        with path.open('rb') as source:
            if stream_digest(source) != name:
                raise ValueError('corrupt payload store entry: ' + name)
        return path

    def audit(self):
        """Return exact verified and missing identities; never initiate acquisition."""
        present, missing = {}, {}
        for name, url in sorted(self.payloads.items()):
            target = present if self.verified(name) is not None else missing
            target[name] = url
        return {'verified': present, 'missing': missing,
                'verified_count': len(present), 'missing_count': len(missing)}

    def import_stream(self, source, expected=None):
        """Admit an exact lock tarball after hashing, irrespective of input name.

        Failed/corrupt input leaves no published entry. Competing publication
        can only be reused after independently validating the existing bytes.
        """
        if expected is not None:
            self.path(expected)
        if self.directory.is_symlink():
            raise ValueError('symlink payload store')
        self.directory.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory(prefix='.payload-', dir=self.directory) as temp:
            staged = Path(temp) / 'bytes'
            with staged.open('xb') as output:
                name = stream_digest(source, output)
                output.flush()
                os.fsync(output.fileno())
            if expected is not None and name != expected:
                raise ValueError('locked tarball integrity mismatch: ' + expected)
            destination = self.path(name)
            if self.verified(name) is None:
                try:
                    os.link(staged, destination)
                except FileExistsError:
                    # A concurrent publisher must have supplied exact bytes.
                    if self.verified(name) is None:
                        raise RuntimeError('competing payload disappeared: ' + name)
            return name

    def import_file(self, path):
        """Read an explicitly provided regular local file; do not follow symlinks."""
        path = Path(path)
        if path.is_symlink() or not path.is_file():
            raise ValueError('nonregular input payload: ' + str(path))
        with path.open('rb') as source:
            return self.import_stream(source)

    def get_or_fetch(self, name, opener):
        """Reuse verified content or admit one exact registry response."""
        present = self.verified(name)
        if present is not None:
            return present
        url = self.payloads[name]
        with opener(url) as response:
            if response.geturl() != url:
                raise ValueError('unexpected registry redirect: ' + url)
            self.import_stream(response, name)
        return self.path(name)
