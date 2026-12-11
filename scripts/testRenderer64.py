#!/usr/bin/env python3
"""File: scripts/testRenderer64.py — native renderer compilation and regression.
Engineering tool; owns temporary executable only, not the game or GPU runtime.
Depends C++20 compiler (CXX or g++), native/spatial64/triangleIndex.cpp and native/renderer64/render.cpp,
tests/native/renderer64_test.cpp, sceneRolePacket64_test.cpp, packet.cpp/main.cpp,
physics64/support.cpp, residency64/residentGeometry.cpp, residentGeometry64_test.cpp,
residentCapacity64_test.cpp (R156 allocation/transaction regression),
persistence64/chunkGeometry.cpp, persistence64/authenticatedChunk.cpp, io64/sha256.cpp,
chunkGeometry64_test.cpp, chunkDigest64_test.cpp, chunkAllocation64_test.cpp (R161), decodedStreamCapacity64_test.cpp (R162),
terrain64/grid.cpp, tests/native/exactStreamEnd64_test.cpp and gridTerminal64_test.cpp (R166), test_renderer64_packet.py; consumed by R113 renderer validation/ADR.
CLI --sanitize; fail immediately on undefined behavior (R115). Doubles in
metres, test timing in ms. No network or permanent
writes. Compile with strict warnings and disabled fast-math/contraction; fails
on compiler/test failure. Sanitizer support compiler/platform dependent.
Tests: self invokes executable fixtures; artifacts/native-renderer64.md.
Status: Experimental reference validation, separate from web release build.
"""
import argparse
import hashlib
import os
from pathlib import Path
import subprocess
import tempfile
import sys


def main():
    """Build the exact source in a temporary directory and run synchronously."""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--sanitize', action='store_true')
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[1]
    compiler = os.environ.get('CXX', 'g++')
    flags = ['-std=c++20', '-Wall', '-Wextra', '-Werror', '-Wconversion',
             '-Wdouble-promotion', '-pedantic', '-fno-fast-math', '-ffp-contract=off']
    # Sanitizers are separate from optimized timing measurements.
    flags += ['-O1', '-g', '-fsanitize=address,undefined', '-fno-sanitize-recover=all', '-fno-omit-frame-pointer', '-no-pie'] if args.sanitize else ['-O3']
    with tempfile.TemporaryDirectory(prefix='renderer64-') as temp:
        executable = Path(temp) / 'renderer64-test'
        sources = ['native/spatial64/triangleIndex.cpp', 'native/renderer64/render.cpp',
                   'tests/native/renderer64_test.cpp']
        subprocess.run([compiler, '--version'], check=True)
        subprocess.run([compiler, *flags, *sources, '-o', str(executable)], cwd=root, check=True)
        subprocess.run([str(executable)], cwd=root, check=True)
        # Role-aware interchange is independently encoded and exercised through
        # the same visible/physical triangle index, including historical v1.
        role_test=Path(temp)/'scene-role-test'
        subprocess.run([compiler,*flags,*sources[:2],'native/renderer64/packet.cpp',
                        'native/physics64/support.cpp','tests/native/sceneRolePacket64_test.cpp',
                        '-o',str(role_test)],cwd=root,check=True)
        subprocess.run([str(role_test)],cwd=root,check=True)
        # Exercise immutable physical/render residency through real decoded roles.
        resident_test=Path(temp)/'resident-geometry-test'
        subprocess.run([compiler,*flags,*sources[:2],'native/renderer64/packet.cpp',
                        'native/physics64/support.cpp','native/residency64/residentGeometry.cpp',
                        'tests/native/residentGeometry64_test.cpp','-o',str(resident_test)],cwd=root,check=True)
        subprocess.run([str(resident_test)],cwd=root,check=True)
        # R156 regression measures rejected staging allocations and real BVH support.
        capacity_test=Path(temp)/'resident-capacity-test'
        subprocess.run([compiler,*flags,sources[0],'native/residency64/residentGeometry.cpp',
                        'tests/native/residentCapacity64_test.cpp','-o',str(capacity_test)],cwd=root,check=True)
        subprocess.run([str(capacity_test)],cwd=root,check=True)
        # Independent SHA-256 oracle covers padding boundaries, high-bit bytes and large messages.
        oracle=Path(temp)/'digest-oracle.txt'
        lengths=[*range(256), 511, 512, 513, 4096, 65536, 1000000]
        oracle.write_text(''.join(f'{n} {hashlib.sha256(bytes((i*131+i//7+19)%256 for i in range(n))).hexdigest()}\n' for n in lengths),encoding='ascii')
        digest_test=Path(temp)/'chunk-digest-test'
        subprocess.run([compiler,*flags,'native/io64/sha256.cpp','tests/native/chunkDigest64_test.cpp','-o',str(digest_test)],cwd=root,check=True)
        subprocess.run([str(digest_test),str(oracle)],cwd=root,check=True)
        # Exercise actual temporary L2 file roundtrip, rejection and L3 reload.
        chunk_test=Path(temp)/'chunk-geometry-test'
        subprocess.run([compiler,*flags,*sources[:2],'native/physics64/support.cpp',
                        'native/residency64/residentGeometry.cpp','native/persistence64/chunkGeometry.cpp','native/persistence64/authenticatedChunk.cpp','native/io64/sha256.cpp',
                        'tests/native/chunkGeometry64_test.cpp','-o',str(chunk_test)],cwd=root,check=True)
        subprocess.run([str(chunk_test),str(Path(temp)/'fixture.r64chk')],cwd=root,check=True)
        # R161 regression bounds speculative allocation from incomplete L2 records.
        chunk_allocation_test=Path(temp)/'chunk-allocation-test'
        subprocess.run([compiler,*flags,sources[0],'native/persistence64/chunkGeometry.cpp',
                        'tests/native/chunkAllocation64_test.cpp','-o',str(chunk_allocation_test)],cwd=root,check=True)
        subprocess.run([str(chunk_allocation_test)],cwd=root,check=True)
        # R162 checks all native stream readers through one non-seekable allocation fixture.
        stream_test=Path(temp)/'decoded-stream-capacity-test'
        subprocess.run([compiler,*flags,sources[0],'native/renderer64/packet.cpp','native/terrain64/grid.cpp',
                        'native/persistence64/chunkGeometry.cpp','native/persistence64/authenticatedChunk.cpp',
                        'native/io64/sha256.cpp','tests/native/decodedStreamCapacity64_test.cpp',
                        '-o',str(stream_test)],cwd=root,check=True)
        subprocess.run([str(stream_test)],cwd=root,check=True)
        # R166 exercises the shared terminal-state boundary independently of geometry.
        end_test=Path(temp)/'exact-stream-end-test'
        subprocess.run([compiler,*flags,'tests/native/exactStreamEnd64_test.cpp','-o',str(end_test)],cwd=root,check=True)
        subprocess.run([str(end_test)],cwd=root,check=True)
        # R166 independently checks a complete real NARE grid and failed terminal probe.
        grid_end_test=Path(temp)/'grid-terminal-test'
        subprocess.run([compiler,*flags,'native/terrain64/grid.cpp','tests/native/gridTerminal64_test.cpp','-o',str(grid_end_test)],cwd=root,check=True)
        subprocess.run([str(grid_end_test)],cwd=root,check=True)
        # The standalone CLI is independently tested through lossless binary packets.
        cli=Path(temp)/'renderer64-cli'
        subprocess.run([compiler,*flags,*sources[:2],'native/renderer64/packet.cpp',
                        'native/renderer64/main.cpp','-o',str(cli)],cwd=root,check=True)
        subprocess.run([sys.executable,'tests/native/test_renderer64_packet.py',str(cli)],cwd=root,check=True)


if __name__ == '__main__':
    main()
