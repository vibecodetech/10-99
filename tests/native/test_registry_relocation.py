"""File: tests/native/test_registry_relocation.py — R159 relocation regression.
Owns disposable registry and source fixtures, not real acquisition or runtime state.
Depends scripts/narco/auditSourceRegistry.py and Python stdlib; unittest discovery.
Exact byte sizes, SHA-256 and repository-relative paths; deterministic, offline.
Reject wrong path, prefix, repository, ref, queries, fragments and altered bytes.
Knowledge: 10-99/knowledge/project_engineering_reference/artifacts/r159-migration-audit.md.
Status: staged regression; no remote reachability or survey claims.
"""
import hashlib
import json
from pathlib import Path
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'scripts/narco'))
from auditSourceRegistry import audit_registry


class RegistryRelocationTests(unittest.TestCase):
    """Exercise the actual registry gate with a relocated byte-identical asset."""
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.registry = self.root / 'registry.json'
        self.current = '10-99/knowledge/topic/artifacts/evidence.json'
        self.legacy = '.' + 'aistudio/knowledge/topic/artifacts/evidence.json'
        self.asset = self.root / self.current
        self.asset.parent.mkdir(parents=True)
        self.asset.write_bytes(b'original')
        self.prefix = 'https://github.com/vibecodetech/10-99/blob/' + 'a' * 40 + '/'
        self.entry = dict(id='a', filename='evidence.json', kind='fixture', provider='synthetic', acquiredAt=None,
                          bytes=8, sha256=hashlib.sha256(b'original').hexdigest(), identityBasis='repository-verified',
                          access='repository-bytes', repositoryPath=self.current, backupUrl=self.prefix + self.legacy,
                          locations=[], rights='fixture', relatedPaths=[self.current], sourceIds=[], notes='synthetic')

    def audit(self, **changes):
        """Use exact JSON and the actual local byte-identity check for each case."""
        self.registry.write_text(json.dumps(dict(schema=1, scope='fixture', entries=[dict(self.entry, **changes)])))
        return audit_registry(self.root, self.registry)

    def test_historical_and_current_paths(self):
        """Both exact historical and current pinned paths identify the same asset."""
        self.assertEqual(self.audit()['repositoryBytesVerified'], 1)
        self.assertEqual(self.audit(backupUrl=self.prefix + self.current)['repositoryBytesVerified'], 1)

    def test_invalid_backup_links(self):
        """Relocation must not relax identity or immutable URL requirements."""
        for url in [self.prefix + self.legacy + '.other', self.prefix + self.legacy.replace('topic/', 'other/'),
                    self.prefix + self.current + '?raw=1', self.prefix + self.current + '#L1',
                    self.prefix.replace('a' * 40, 'main') + self.legacy,
                    self.prefix.replace('vibecodetech/10-99', 'other/repo') + self.legacy,
                    self.prefix + 'other/' + self.legacy, self.prefix + self.legacy.replace('topic/', '../topic/')]:
            with self.subTest(url=url), self.assertRaisesRegex(ValueError, 'invalid pinned GitHub backup URL'):
                self.audit(backupUrl=url)

    def test_changed_bytes(self):
        """A historical link cannot excuse different current bytes."""
        self.asset.write_bytes(b'changed!')
        with self.assertRaisesRegex(ValueError, 'repository byte identity mismatch'):
            self.audit()


if __name__ == '__main__':
    unittest.main()
