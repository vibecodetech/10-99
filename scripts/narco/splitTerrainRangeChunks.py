"""File: scripts/narco/splitTerrainRangeChunks.py — immutable static chunk publication.
L2 construction; consumes buildTerrainRangeManifest.py's exact reviewed v1 descriptor
and unchanged pack. Consumers httpTerrainChunkTransport.ts, tests/terrain-static-chunks.py.
Owns authenticated byte partitioning, no geographical decoding, network, cache or deletion
of existing data. Bytes and SHA-256, exact final partial object; output root is the
terrain-packs directory, manifest SHA names subdirectory. Stage/verify all bytes first,
exclusive directory reservation and hard links, publish exact descriptor last as readiness
marker. A crash can leave an incomplete unpublishable directory; never overwrite it.
Requires local hard-link support and trusted output parent. R61 register,
world-reconstruction.md, CHANGELOG.md. Experimental construction tool, not deployment.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import tempfile


def read_manifest(path: Path, expected: str) -> tuple[dict, bytes]:
    """Admit only a bounded v1 manifest authenticated by an external trust anchor."""
    if not re.fullmatch(r'[0-9a-f]{64}', expected):
        raise ValueError('Expected manifest SHA-256 required')
    with path.open('rb') as stream:
        payload = stream.read(1024 * 1024 + 1)
    if not 0 < len(payload) <= 1024 * 1024 or hashlib.sha256(payload).hexdigest() != expected:
        raise ValueError('Manifest extent or checksum mismatch')
    value = json.loads(payload)
    if not isinstance(value, dict):
        raise ValueError('Invalid manifest object')
    size, chunk = value.get('size'), value.get('chunkBytes')
    pack_hash, hashes = value.get('packSha256'), value.get('chunks')
    # Match the existing authenticated reader's schema and size restrictions.
    if (type(value.get('version')) is not int or value['version'] != 1 or
            type(size) is not int or not 0 < size <= 512 * 1024 * 1024 or
            type(chunk) is not int or not 65536 <= chunk <= 1048576 or chunk & (chunk - 1) or
            not isinstance(pack_hash, str) or not re.fullmatch(r'[0-9a-f]{64}', pack_hash) or
            not isinstance(hashes, list) or len(hashes) != (size + chunk - 1) // chunk or
            any(not isinstance(h, str) or not re.fullmatch(r'[0-9a-f]{64}', h) for h in hashes)):
        raise ValueError('Unsupported manifest contract')
    return value, payload


def split(source: Path, manifest_path: Path, expected: str, root: Path) -> dict:
    """Verify every native chunk, then exclusively publish unchanged bounded objects."""
    manifest, descriptor = read_manifest(manifest_path, expected)
    size, chunk = manifest['size'], manifest['chunkBytes']
    digest = hashlib.sha256()
    target = root / expected  # Different partitions of the same pack have distinct identities.
    if source.stat().st_size != size:
        raise ValueError('Pack extent mismatch')
    if target.exists() or target.is_symlink():
        raise FileExistsError(target)
    root.mkdir(parents=True, exist_ok=True)
    # Stage on the same filesystem. No final object is exposed until all hashes pass.
    with tempfile.TemporaryDirectory(prefix='.terrain-stage-', dir=root) as folder:
        stage = Path(folder)
        with source.open('rb') as stream:
            for index, wanted in enumerate(manifest['chunks']):
                count = min(chunk, size - index * chunk)
                block = stream.read(count)
                if len(block) != count or hashlib.sha256(block).hexdigest() != wanted:
                    raise ValueError(f'Pack chunk {index} checksum or size mismatch')
                digest.update(block)
                (stage / f'{index}.bin').write_bytes(block)
            if stream.read(1) or digest.hexdigest() != manifest['packSha256']:
                raise ValueError('Complete pack checksum mismatch')
        (stage / 'manifest.json').write_bytes(descriptor)
        # Exclusive directory creation prevents replacement, even if another producer races.
        # Publish manifest last; consumers must never treat an incomplete directory as ready.
        target.mkdir()
        installed = []
        try:
            for name in [*(f'{i}.bin' for i in range(len(manifest['chunks']))), 'manifest.json']:
                dest = target / name
                os.link(stage / name, dest)
                installed.append(dest)
        except BaseException:
            # Remove only objects installed by this invocation; no existing pack is modified.
            for dest in reversed(installed):
                dest.unlink()
            target.rmdir()
            raise
    return dict(packSha256=manifest['packSha256'], manifestSha256=expected, size=size,
                objects=len(manifest['chunks']), maximumObjectBytes=min(size, chunk))


if __name__ == '__main__':
    # Explicit destination: never automatically place research packs into public/.
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('manifest', type=Path)
    parser.add_argument('expected_manifest_sha256')
    parser.add_argument('output_root', type=Path)
    args = parser.parse_args()
    print(json.dumps(split(args.source, args.manifest, args.expected_manifest_sha256, args.output_root)))
