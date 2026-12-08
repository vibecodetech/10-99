"""File: tests/native/test_source_registry.py — offline registry admission tests.
Depends on scripts/narco/auditSourceRegistry.py, Python stdlib unittest/tempfile.
Engineering controls only; owns disposable files, no real source writes.
Contract: exact bytes/hash, explicit gaps, no invented publication links;
reject traversal, symlinks, conflicting identity, missing references and provenance cycles.
Docs: source-registry.md, R134 register. Status: implemented tests.
"""
import copy
import hashlib
import json
from pathlib import Path
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'scripts/narco'))
from auditSourceRegistry import audit_registry


class RegistryTests(unittest.TestCase):
    """Keep controls independent from the live repository and its sources."""
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.registry = self.root / 'registry.json'
        (self.root / 'evidence').write_bytes(b'original')
        self.entry = dict(id='a', filename='evidence', kind='fixture', provider='synthetic', acquiredAt=None,
                          bytes=8, sha256=hashlib.sha256(b'original').hexdigest(), identityBasis='repository-verified',
                          access='repository-bytes', repositoryPath='evidence', backupUrl='https://github.com/vibecodetech/10-99/blob/'+'a'*40+'/evidence',
                          locations=[], rights='fixture', relatedPaths=['evidence'], sourceIds=[], notes='synthetic')

    def run_entries(self, entries):
        """Encode exact controlled input and exercise the actual audit."""
        self.registry.write_text(json.dumps(dict(schema=1, scope='fixture', entries=entries)))
        return audit_registry(self.root, self.registry)

    def test_verified_and_blocked(self):
        """Historical bytes must not inflate verified backup counts."""
        gap = dict(self.entry, id='b', identityBasis='historical-manifest', access='blocked', repositoryPath=None, backupUrl=None, sourceIds=['a'])
        result = self.run_entries([self.entry,gap])
        self.assertEqual((result['repositoryBytesVerified'],result['blocked']),(1,1))

    def test_identity_and_links(self):
        """Reject contradictory claims without normalizing them away."""
        for changes in [dict(bytes=9),dict(sha256='0'*64),dict(bytes=True),dict(backupUrl='https://github.com/other/repo/blob/'+'a'*40+'/evidence'),dict(access='blocked'),dict(sourceIds=['missing']),dict(sourceIds=['a']),dict(acquiredAt='2026-02-30')]:
            with self.subTest(changes=changes), self.assertRaises(ValueError):
                self.run_entries([dict(self.entry,**changes)])
        with self.assertRaises(ValueError):
            self.run_entries([self.entry,copy.deepcopy(self.entry)])

    def test_traversal_and_symlink(self):
        """A registry path cannot silently resolve beyond the repository."""
        (self.root/'alias').symlink_to(self.root/'evidence')
        for path in ['../evidence','./evidence','alias','missing']:
            with self.subTest(path=path), self.assertRaises(ValueError):
                self.run_entries([dict(self.entry,repositoryPath=path)])

    def test_circular_provenance(self):
        """Mutually dependent sources cannot establish independent origin."""
        gap = dict(self.entry, id='b', identityBasis='historical-manifest', access='blocked', repositoryPath=None, backupUrl=None, sourceIds=['a'])
        with self.assertRaisesRegex(ValueError, 'cycle'):
            self.run_entries([dict(self.entry, sourceIds=['b']), gap])
        third = dict(gap, id='c', sourceIds=['b'])
        with self.assertRaisesRegex(ValueError, 'cycle'):
            self.run_entries([dict(self.entry, sourceIds=['c']), gap, third])
        self.assertEqual(self.run_entries([third, gap, self.entry])['entries'], 3)

    def test_duplicate_json(self):
        """Strict evidence parsing applies to the inventory itself."""
        self.registry.write_text('{"schema":0,"schema":1,"scope":"fixture","entries":[]}')
        with self.assertRaisesRegex(ValueError,'duplicate JSON key'):
            audit_registry(self.root,self.registry)


if __name__ == '__main__':
    unittest.main()
