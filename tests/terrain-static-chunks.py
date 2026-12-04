"""File: tests/terrain-static-chunks.py — independent offline static object regression.
L2 tests; depends on splitTerrainRangeChunks.py and buildTerrainRangeManifest.py.
Bytes, exact ordering, per-chunk and complete SHA-256, exclusive publication and failure cleanup.
Temporary fixtures only, no production/source writes. R61 register, world-reconstruction.md.
Experimental; execute directly with Python 3, not registered in JS geometry runner.
"""
import hashlib
import json
from pathlib import Path
import sys
import tempfile

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts/narco'))
from buildTerrainRangeManifest import build
from splitTerrainRangeChunks import split

with tempfile.TemporaryDirectory() as temp:
    root = Path(temp)
    source, descriptor, output = root/'native.pack', root/'range.json', root/'terrain-packs'
    payload = bytes(range(256)) * 512 + b'last17-byte-tail!'
    source.write_bytes(payload)
    pack_hash = hashlib.sha256(payload).hexdigest()
    expected = build(source, descriptor, pack_hash, 65536)['manifestSha256']
    info = split(source, descriptor, expected, output)
    dest = output/expected
    # Compare every object and its exact ordered reconstruction independently.
    assert info['objects'] == 3
    assert b''.join((dest/f'{i}.bin').read_bytes() for i in range(3)) == payload
    assert (dest/'manifest.json').read_bytes() == descriptor.read_bytes()
    assert sorted(p.name for p in dest.iterdir()) == ['0.bin', '1.bin', '2.bin', 'manifest.json']
    assert (dest/'2.bin').stat().st_size == len(payload)-131072
    corrupted = root/'corrupt.pack'; corrupted.write_bytes(payload[:-1]+b'x')
    short = root/'short.pack'; short.write_bytes(payload[:-1])
    bad = root/'bad.json'; bad.write_text(json.dumps({'version': 1}))
    wrong = root/'wrong.json'; m = json.loads(descriptor.read_bytes()); m['packSha256'] = 'a'*64; wrong.write_text(json.dumps(m))
    # Each negative case must produce no newly admitted final directory or overwrite.
    for src, desc, trust, target in [(source, descriptor, expected, output),
            (source, descriptor, '0'*64, root/'bad-anchor'),
            (corrupted, descriptor, expected, root/'bad-chunk'),
            (short, descriptor, expected, root/'bad-size'),
            (source, bad, hashlib.sha256(bad.read_bytes()).hexdigest(), root/'bad-schema'),
            (source, wrong, hashlib.sha256(wrong.read_bytes()).hexdigest(), root/'bad-pack')]:
        try:
            split(src, desc, trust, target)
        except (ValueError, FileExistsError):
            pass
        else:
            raise AssertionError('Invalid or duplicate static chunk publication admitted')
        if target != output:
            assert not target.exists() or not list(target.iterdir())
    assert source.read_bytes() == payload
    assert b''.join((dest/f'{i}.bin').read_bytes() for i in range(3)) == payload
    assert split(source, descriptor, expected, root/'repeat') == info
    # Same pack, different verified partition: coexist without URL aliasing or overwrite.
    alternate = root/'alternate.json'
    alternate_sha = build(source, alternate, pack_hash, 131072)['manifestSha256']
    assert alternate_sha != expected
    second = split(source, alternate, alternate_sha, output)
    assert second['objects'] == 2
    assert b''.join((output/alternate_sha/f'{i}.bin').read_bytes() for i in range(2)) == payload
    assert (dest/'manifest.json').read_bytes() == descriptor.read_bytes()
    print(json.dumps(dict(objects=3, alternateObjects=2, negative=6, exactReconstruction=True, deterministic=True, partitionCoexistence=True)))
