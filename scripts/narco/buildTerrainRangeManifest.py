"""File: scripts/narco/buildTerrainRangeManifest.py — immutable pack range manifest.
L2 construction; owns chunk digests and exact source checksum validation. Consumer
src/world/authenticatedTerrainManifest.ts, scripts/narco/splitTerrainRangeChunks.py;
tests/authenticated-terrain-range.ts, tests/terrain-static-chunks.py and
R59 real pack replay. Bytes and SHA-256; native pack remains unchanged. No runtime
network/storage writes or geographical processing. Stream once using bounded chunks;
reject invalid size/hash, preexisting output and inconsistent source. Atomic exclusive
publication in the same directory; source trusted expected SHA provided by reviewer.
R59 register, world-reconstruction.md, CHANGELOG.md. Experimental research tool.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import tempfile


def build(source: Path, output: Path, expected: str, chunk_bytes: int) -> dict:
    """Bind exact immutable source bytes to fixed-size ranges without resampling."""
    if not re.fullmatch(r'[0-9a-f]{64}', expected):
        raise ValueError('Expected pack SHA-256 required')
    if chunk_bytes < 65536 or chunk_bytes > 1048576 or chunk_bytes & (chunk_bytes - 1):
        raise ValueError('Unsupported chunk size')
    if output.exists():
        raise FileExistsError(output)
    size = source.stat().st_size
    if not 0 < size <= 512 * 1024 * 1024:
        raise ValueError('Unsupported pack extent')
    digest, chunks, count = hashlib.sha256(), [], 0
    # Digest precisely the bytes used for the range descriptor, including final partial chunk.
    with source.open('rb') as stream:
        while block := stream.read(chunk_bytes):
            count += len(block)
            if count > size:
                raise ValueError('Source changed during read')
            digest.update(block)
            chunks.append(hashlib.sha256(block).hexdigest())
    if count != size or digest.hexdigest() != expected:
        raise ValueError('Source checksum or size mismatch')
    manifest = dict(version=1, size=size, chunkBytes=chunk_bytes, packSha256=expected, chunks=chunks)
    payload = (json.dumps(manifest, separators=(',', ':')) + '\n').encode()
    if len(payload) > 1024 * 1024:
        raise ValueError('Descriptor exceeds budget')
    # Publish only after validation; hard link is exclusive, so existing assets cannot be replaced.
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=output.parent, delete=False) as tmp:
        path = Path(tmp.name)
        try:
            tmp.write(payload)
            tmp.flush()
            os.fsync(tmp.fileno())
            os.link(path, output)
        finally:
            path.unlink(missing_ok=True)
    return dict(size=size, chunks=len(chunks), manifestSha256=hashlib.sha256(payload).hexdigest())


if __name__ == '__main__':
    # CLI reports the trust anchor for external review; no authority is inferred from transport.
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('output', type=Path)
    parser.add_argument('expected_sha256')
    parser.add_argument('--chunk-bytes', type=int, default=262144)
    args = parser.parse_args()
    print(json.dumps(build(args.source, args.output, args.expected_sha256, args.chunk_bytes)))
