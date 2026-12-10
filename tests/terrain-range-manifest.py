"""File: tests/terrain-range-manifest.py — offline descriptor producer regression.
L2 test; imports scripts/narco/buildTerrainRangeManifest.py; independent SHA-256 and
partial-tail comparisons. Bytes. Ensures no replacement and hash mismatch rejection.
Temporary fixture only, no production/source data mutation. R59 register, CHANGELOG.md.
Status: experimental; run directly with Python 3, not registered in JS geometry runner.
"""
import hashlib
import json
from pathlib import Path
import sys
import tempfile

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts/narco'))
from buildTerrainRangeManifest import build

with tempfile.TemporaryDirectory() as temp:
    root = Path(temp)
    source, output = root / 'native.pack', root / 'range.json'
    payload = bytes(range(256)) * 700 + b'end'
    source.write_bytes(payload)
    expected = hashlib.sha256(payload).hexdigest()
    info = build(source, output, expected, 65536)
    descriptor = json.loads(output.read_bytes())
    assert descriptor['packSha256'] == expected
    assert descriptor['size'] == len(payload)
    assert descriptor['chunks'] == [hashlib.sha256(payload[i:i+65536]).hexdigest()
                                    for i in range(0, len(payload), 65536)]
    assert info['manifestSha256'] == hashlib.sha256(output.read_bytes()).hexdigest()
    before = output.read_bytes()
    # Reject replacement, false trust anchor, invalid extent and non-power-of-two chunks.
    controls = [(source, output, expected, 65536),
                (source, root/'wrong.json', 'a'*64, 65536),
                (source, root/'bad.json', 'not-a-sha', 65536),
                (source, root/'chunk.json', expected, 65537)]
    empty = root/'empty.pack'; empty.write_bytes(b'')
    controls.append((empty, root/'empty.json', hashlib.sha256(b'').hexdigest(), 65536))
    for args in controls:
        try:
            build(*args)
        except (ValueError, FileExistsError):
            pass
        else:
            raise AssertionError('invalid manifest was produced')
    assert output.read_bytes() == before and source.read_bytes() == payload
    assert sorted(p.name for p in root.iterdir()) == ['empty.pack', 'native.pack', 'range.json']
    assert build(source, root/'repeat.json', expected, 65536) == info
    assert (root/'repeat.json').read_bytes() == before
    print(json.dumps(dict(chunks=len(descriptor['chunks']), negatives=len(controls), deterministic=True, sourceUnchanged=True)))
