#!/usr/bin/env python3
"""File: scripts/testSupport64.py — native static physical probe validation.
Engineering CLI; depends C++20 compiler, native/spatial64/triangleIndex.cpp,
physics64/support.cpp, renderer64/render.cpp, tests/native/support64_test.cpp. Temporary executable,
no persistent assets or network. Binary64 metres, uint64 identity; fail on any
compiler/test error. --sanitize nonrecovering ASan/UBSan; CXX compiler choice.
Knowledge artifacts/native-physical64.md. Experimental native validation.
"""
import argparse
import os
from pathlib import Path
import subprocess
import tempfile


def main():
    """Compile shared production-reference sources and execute strict fixtures."""
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--sanitize',action='store_true')
    args=parser.parse_args()
    root=Path(__file__).resolve().parents[1]
    flags=['-std=c++20','-Wall','-Wextra','-Werror','-Wconversion','-Wdouble-promotion','-pedantic','-fno-fast-math','-ffp-contract=off']
    flags+=['-O1','-g','-fsanitize=address,undefined','-fno-sanitize-recover=all','-fno-omit-frame-pointer','-no-pie'] if args.sanitize else ['-O3']
    sources=['native/spatial64/triangleIndex.cpp','native/physics64/support.cpp','native/renderer64/render.cpp','tests/native/support64_test.cpp']
    with tempfile.TemporaryDirectory(prefix='support64-') as temp:
        executable=Path(temp)/'support64-test'
        subprocess.run([os.environ.get('CXX','g++'),*flags,*sources,'-o',str(executable)],cwd=root,check=True)
        subprocess.run([str(executable)],cwd=root,check=True)


if __name__=='__main__':
    main()
