#!/usr/bin/env python3
"""File: scripts/testRenderer64.py — native renderer compilation and regression.
Engineering tool; owns temporary executable only, not the game or GPU runtime.
Depends C++20 compiler (CXX or g++), native/spatial64/triangleIndex.cpp and native/renderer64/render.cpp,
tests/native/renderer64_test.cpp, packet.cpp/main.cpp, test_renderer64_packet.py; consumed by R113 renderer validation/ADR.
CLI --sanitize; fail immediately on undefined behavior (R115). Doubles in
metres, test timing in ms. No network or permanent
writes. Compile with strict warnings and disabled fast-math/contraction; fails
on compiler/test failure. Sanitizer support compiler/platform dependent.
Tests: self invokes executable fixtures; artifacts/native-renderer64.md.
Status: Experimental reference validation, separate from web release build.
"""
import argparse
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
        # The standalone CLI is independently tested through lossless binary packets.
        cli=Path(temp)/'renderer64-cli'
        subprocess.run([compiler,*flags,*sources[:2],'native/renderer64/packet.cpp',
                        'native/renderer64/main.cpp','-o',str(cli)],cwd=root,check=True)
        subprocess.run([sys.executable,'tests/native/test_renderer64_packet.py',str(cli)],cwd=root,check=True)


if __name__ == '__main__':
    main()
